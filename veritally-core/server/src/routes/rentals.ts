import crypto from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import { PublicKey } from "@solana/web3.js";
import { getAuthorityKeypair, getFeePayerKeypair, loadConfig } from "../config.js";
import {
  extractInitialTelemetry,
  normalizeInspectionTotals,
  resolveMediaInput,
  runMultimodalInspection,
  type InlineMedia,
} from "../services/aiInspector.js";
import { computeCanonicalSha256, sha256Buffer } from "../services/canonicalHash.js";
import {
  deriveRentalEscrowPda,
  fetchOnChainEscrow,
  resolveRenterKeypair,
  submitInitializeRental,
  submitSettleRental,
} from "../services/solanaEscrow.js";
import {
  loadCheckoutBundle,
  loadInspectionDraft,
  loadSettledBundle,
  saveCheckoutBundle,
  saveInspectionDraft,
  saveSettledBundle,
} from "../services/storage.js";
import {
  CheckoutRequestSchema,
  InspectRequestSchema,
  SettleRequestSchema,
  type CheckoutBundle,
  type InspectionDraft,
  type SettledCanonicalBundle,
} from "../types.js";

export const rentalsRouter = Router();

/**
 * POST /api/rentals/checkout
 * Extracts initial telemetry, computes canonical checkout_hash, persists bundle,
 * and sponsors `initialize_rental` on Solana Devnet.
 */
rentalsRouter.post(
  "/checkout",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = CheckoutRequestSchema.parse(req.body);
      const existing = loadCheckoutBundle(input.rental_id);
      if (existing) {
        res.status(409).json({
          error: `Rental '${input.rental_id}' already exists locally. Use a unique rental_id.`,
        });
        return;
      }

      const cfg = loadConfig();
      const feePayer = getFeePayerKeypair();
      const authority = getAuthorityKeypair();
      const landlordPubkey = new PublicKey(input.landlord_pubkey);
      const { keypair: renterKeypair, isDemo: isDemoRenter } = resolveRenterKeypair(
        input.renter_secret_or_demo_keypair,
        feePayer
      );

      const checkoutMediaList = await Promise.all(
        input.checkout_photos.map((p) => resolveMediaInput(p))
      );
      const dashboardStartMedia = input.dashboard_photo_start
        ? await resolveMediaInput(input.dashboard_photo_start)
        : null;

      const telemetryStart = await extractInitialTelemetry({
        dashboardMedia: dashboardStartMedia,
        providedOdometer: input.odometer_start,
        providedFuelPct: input.fuel_start_pct,
      });

      const [pdaAddress] = deriveRentalEscrowPda(
        cfg.programId,
        landlordPubkey,
        input.rental_id
      );

      const checkoutBundle: CheckoutBundle = {
        schema_version: "1.0",
        rental_id: input.rental_id,
        created_at: new Date().toISOString(),
        pda_address: pdaAddress.toBase58(),
        landlord_pubkey: landlordPubkey.toBase58(),
        renter_pubkey: renterKeypair.publicKey.toBase58(),
        authority_pubkey: authority.publicKey.toBase58(),
        fee_payer_pubkey: feePayer.publicKey.toBase58(),
        deposit_lamports: input.deposit_lamports,
        vehicle_meta: input.vehicle_meta,
        telemetry_start: telemetryStart,
        tariff: input.tariff,
        evidence_hashes: {
          checkout_photos: checkoutMediaList.map((m) => m.sha256),
          dashboard_photo_start: dashboardStartMedia?.sha256 ?? null,
        },
        notes: input.notes ?? "",
      };

      const { hashHex, hashBytes } = computeCanonicalSha256(checkoutBundle);

      const chainRes = await submitInitializeRental({
        rentalId: input.rental_id,
        landlordPubkey,
        renterKeypair,
        depositLamports: input.deposit_lamports,
        checkoutHashBytes: hashBytes,
        isDemoRenter,
      });

      saveCheckoutBundle(checkoutBundle, {
        tx_signature: chainRes.txSignature,
        explorer_url: chainRes.explorerUrl,
        checkout_hash_hex: hashHex,
        checkout_photos_base64: checkoutMediaList.map(
          (m) => `data:${m.mimeType};base64,${m.data}`
        ),
        dashboard_photo_start_base64: dashboardStartMedia
          ? `data:${dashboardStartMedia.mimeType};base64,${dashboardStartMedia.data}`
          : null,
      });

      res.status(201).json({
        rental_id: input.rental_id,
        pda_address: chainRes.pdaAddress,
        checkout_hash_hex: hashHex,
        tx_signature: chainRes.txSignature,
        explorer_url: chainRes.explorerUrl,
        status: "Active",
        telemetry_start: telemetryStart,
        landlord_pubkey: landlordPubkey.toBase58(),
        renter_pubkey: renterKeypair.publicKey.toBase58(),
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/rentals/:rentalId/inspect
 * Multimodal AI comparison (Check-Out vs Check-In) + dashboard OCR + tariff matching.
 */
rentalsRouter.post(
  "/:rentalId/inspect",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rentalId = String(req.params.rentalId);
      const checkoutRecord = loadCheckoutBundle(rentalId);
      if (!checkoutRecord) {
        res.status(404).json({ error: `Checkout bundle not found for rental '${rentalId}'.` });
        return;
      }

      const input = InspectRequestSchema.parse(req.body);

      const checkoutMedia: InlineMedia[] = [];
      if (checkoutRecord.receipt?.checkout_photos_base64) {
        for (const item of checkoutRecord.receipt.checkout_photos_base64) {
          checkoutMedia.push(await resolveMediaInput(item));
        }
      }

      const checkinMedia = await Promise.all(
        input.checkin_photos.map((p) => resolveMediaInput(p))
      );
      const dashboardEndMedia = input.dashboard_photo_end
        ? await resolveMediaInput(input.dashboard_photo_end)
        : null;
      const audioMedia = input.voice_or_text_audio_base64
        ? await resolveMediaInput(
            input.voice_or_text_audio_base64.data,
            input.voice_or_text_audio_base64.mime_type
          )
        : null;

      const { report, modelUsed, usedMock } = await runMultimodalInspection({
        checkoutMedia,
        checkinMedia,
        dashboardEndMedia,
        audioMedia,
        notes: input.voice_or_text_notes ?? "",
        tariff: checkoutRecord.bundle.tariff,
        depositLamports: checkoutRecord.bundle.deposit_lamports,
        odometerStart: checkoutRecord.bundle.telemetry_start.odometer_start,
        fuelStartPct: checkoutRecord.bundle.telemetry_start.fuel_start_pct,
        mockScenario: input.mock_scenario,
      });

      const draftId = `drf_${crypto.randomBytes(6).toString("hex")}`;
      const draft: InspectionDraft = {
        draft_id: draftId,
        rental_id: rentalId,
        created_at: new Date().toISOString(),
        model_used: modelUsed,
        used_mock: usedMock,
        notes_input: input.voice_or_text_notes ?? "",
        evidence_hashes: {
          checkin_photos: checkinMedia.map((m) => m.sha256),
          dashboard_photo_end: dashboardEndMedia?.sha256 ?? null,
        },
        report,
      };

      saveInspectionDraft(draft);

      res.status(200).json({
        rental_id: rentalId,
        draft_id: draftId,
        model_used: modelUsed,
        used_mock: usedMock,
        odometer_end: report.odometer_end,
        fuel_end_pct: report.fuel_end_pct,
        damages_detected: report.damages_detected,
        confidence_score: report.confidence_score,
        total_deduction_lamports: report.total_deduction_lamports,
        refund_lamports: report.refund_lamports,
        summary: report.summary,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/rentals/:rentalId/settle
 * Assembles the final canonical Acta JSON, calculates SHA-256 `checkin_hash`,
 * persists `/data/bundles/<rental_id>_settled.json`, and executes gasless `settle_rental` on Devnet.
 */
rentalsRouter.post(
  "/:rentalId/settle",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rentalId = String(req.params.rentalId);
      const checkoutRecord = loadCheckoutBundle(rentalId);
      if (!checkoutRecord) {
        res.status(404).json({ error: `Checkout bundle not found for rental '${rentalId}'.` });
        return;
      }

      if (loadSettledBundle(rentalId)) {
        res.status(409).json({
          error: `Rental '${rentalId}' is already settled locally. Use GET /api/rentals/${rentalId}/verify.`,
        });
        return;
      }

      const input = SettleRequestSchema.parse(req.body);
      const draft = loadInspectionDraft(rentalId, input.draft_id);

      if (!draft && input.approved_deduction_lamports === undefined) {
        res.status(400).json({
          error: "Provide a valid draft_id (from /inspect) or approved_deduction_lamports.",
        });
        return;
      }

      const depositLamports = checkoutRecord.bundle.deposit_lamports;
      const baseReport = draft?.report ?? {
        odometer_end:
          input.odometer_end ?? checkoutRecord.bundle.telemetry_start.odometer_start,
        fuel_end_pct:
          input.fuel_end_pct ?? checkoutRecord.bundle.telemetry_start.fuel_start_pct,
        damages_detected: input.approved_damages ?? [],
        confidence_score: 1,
        total_deduction_lamports: input.approved_deduction_lamports ?? 0,
        refund_lamports: depositLamports - (input.approved_deduction_lamports ?? 0),
        summary: input.summary ?? "Liquidación directa aprobada por inspector.",
      };

      let finalDeduction =
        input.approved_deduction_lamports !== undefined
          ? input.approved_deduction_lamports
          : baseReport.total_deduction_lamports;

      let finalDamages = input.approved_damages ?? baseReport.damages_detected;
      if (input.approved_damages && input.approved_deduction_lamports === undefined) {
        const normalized = normalizeInspectionTotals(
          { ...baseReport, damages_detected: input.approved_damages },
          depositLamports,
          checkoutRecord.bundle.tariff
        );
        finalDeduction = normalized.total_deduction_lamports;
        finalDamages = normalized.damages_detected;
      }

      if (finalDeduction < 0 || finalDeduction > depositLamports) {
        res.status(400).json({
          error: `Deduction (${finalDeduction}) cannot exceed deposit_lamports (${depositLamports}).`,
        });
        return;
      }

      const finalRefund = depositLamports - finalDeduction;
      const checkoutHashHex = computeCanonicalSha256(checkoutRecord.bundle).hashHex;
      const settledTimestamp = new Date().toISOString();

      const settledCanonicalBundle: SettledCanonicalBundle = {
        schema_version: "1.0",
        rental_id: rentalId,
        checkout_timestamp: checkoutRecord.bundle.created_at,
        settled_timestamp: settledTimestamp,
        pda_address: checkoutRecord.bundle.pda_address,
        landlord_pubkey: checkoutRecord.bundle.landlord_pubkey,
        renter_pubkey: checkoutRecord.bundle.renter_pubkey,
        authority_pubkey: checkoutRecord.bundle.authority_pubkey,
        checkout_hash_hex: checkoutHashHex,
        vehicle_meta: checkoutRecord.bundle.vehicle_meta,
        telemetry_start: {
          odometer_start: checkoutRecord.bundle.telemetry_start.odometer_start,
          fuel_start_pct: checkoutRecord.bundle.telemetry_start.fuel_start_pct,
        },
        telemetry_end: {
          odometer_end: input.odometer_end ?? baseReport.odometer_end,
          fuel_end_pct: input.fuel_end_pct ?? baseReport.fuel_end_pct,
        },
        inspection_approved: {
          draft_id: draft?.draft_id ?? null,
          model_used: draft?.model_used ?? "manual-inspector",
          used_mock: draft?.used_mock ?? false,
          confidence_score: baseReport.confidence_score,
          damages_detected: finalDamages,
          summary: input.summary ?? baseReport.summary,
          inspector_notes: input.inspector_notes ?? draft?.notes_input ?? "",
        },
        financial_breakdown: {
          deposit_lamports: depositLamports,
          deduction_lamports: finalDeduction,
          refund_lamports: finalRefund,
        },
        evidence_references: {
          checkout_photo_hashes: checkoutRecord.bundle.evidence_hashes.checkout_photos,
          dashboard_start_hash: checkoutRecord.bundle.evidence_hashes.dashboard_photo_start,
          checkin_photo_hashes: draft?.evidence_hashes.checkin_photos ?? [],
          dashboard_end_hash: draft?.evidence_hashes.dashboard_photo_end ?? null,
        },
      };

      const { hashHex: checkinHashHex, hashBytes: checkinHashBytes } =
        computeCanonicalSha256(settledCanonicalBundle);

      const chainRes = await submitSettleRental({
        pdaAddress: checkoutRecord.bundle.pda_address,
        landlordPubkey: checkoutRecord.bundle.landlord_pubkey,
        renterPubkey: checkoutRecord.bundle.renter_pubkey,
        checkinHashBytes,
        deductionLamports: finalDeduction,
      });

      const receipt = {
        rental_id: rentalId,
        pda_address: checkoutRecord.bundle.pda_address,
        checkout_hash_hex: checkoutHashHex,
        checkin_hash_hex: checkinHashHex,
        deduction_lamports: finalDeduction,
        refund_lamports: finalRefund,
        tx_signature: chainRes.txSignature,
        explorer_url: chainRes.explorerUrl,
        settled_at: settledTimestamp,
      };

      saveSettledBundle(settledCanonicalBundle, receipt);

      const baseUrl = `${req.protocol}://${req.get("host") || "localhost:3001"}`;
      res.status(200).json({
        rental_id: rentalId,
        status: "Settled",
        checkout_hash_hex: checkoutHashHex,
        checkin_hash_hex: checkinHashHex,
        deduction_lamports: finalDeduction,
        refund_lamports: finalRefund,
        tx_signature: chainRes.txSignature,
        explorer_url: chainRes.explorerUrl,
        audit_bundle_url: `${baseUrl}/api/rentals/${encodeURIComponent(rentalId)}/bundle`,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/rentals/:rentalId/bundle
 * Returns the raw canonical settled JSON bundle stored on disk.
 */
rentalsRouter.get(
  "/:rentalId/bundle",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rentalId = String(req.params.rentalId);
      const settled = loadSettledBundle(rentalId);
      if (!settled) {
        res.status(404).json({ error: `Settled bundle not found for rental '${rentalId}'.` });
        return;
      }
      res.type("application/json").send(settled.rawCanonicalBytes);
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/rentals/:rentalId/verify
 * Reads RentalEscrow directly from Solana Devnet, recomputes SHA-256 of
 * `/data/bundles/<rental_id>_settled.json`, and performs byte-by-byte verification.
 */
rentalsRouter.get(
  "/:rentalId/verify",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rentalId = String(req.params.rentalId);
      const checkoutRecord = loadCheckoutBundle(rentalId);
      const settledRecord = loadSettledBundle(rentalId);

      if (!checkoutRecord || !settledRecord) {
        res.status(404).json({
          error: `Settled audit bundle not found for rental '${rentalId}'.`,
        });
        return;
      }

      const onchainState = await fetchOnChainEscrow(checkoutRecord.bundle.pda_address);

      // Byte-by-byte SHA-256 verification against exact file stored on disk
      const computedFileBuf = Buffer.from(
        sha256Buffer(settledRecord.rawCanonicalBytes),
        "hex"
      );
      const onchainCheckinBuf = Buffer.from(onchainState.checkin_hash_hex, "hex");
      const checkinBytesMatch =
        computedFileBuf.length === 32 &&
        onchainCheckinBuf.length === 32 &&
        Buffer.compare(computedFileBuf, onchainCheckinBuf) === 0;

      const computedCheckoutBuf = Buffer.from(
        sha256Buffer(checkoutRecord.rawCanonicalBytes),
        "hex"
      );
      const onchainCheckoutBuf = Buffer.from(onchainState.checkout_hash_hex, "hex");
      const checkoutBytesMatch =
        Buffer.compare(computedCheckoutBuf, onchainCheckoutBuf) === 0;

      const isValid =
        checkinBytesMatch &&
        checkoutBytesMatch &&
        onchainState.status === "Settled";

      res.status(200).json({
        is_valid: isValid,
        onchain_checkin_hash: onchainState.checkin_hash_hex,
        computed_file_hash: computedFileBuf.toString("hex"),
        checkout_hash_matches: checkoutBytesMatch,
        onchain_state: onchainState,
        bundle: settledRecord.bundle,
        receipt: settledRecord.receipt,
      });
    } catch (err) {
      next(err);
    }
  }
);
