import fs from "node:fs";
import path from "node:path";
import { DATA_BUNDLES_DIR } from "../config.js";
import { canonicalizeJson } from "./canonicalHash.js";
import type {
  CheckoutBundle,
  InspectionDraft,
  SettledCanonicalBundle,
  SettlementReceipt,
} from "../types.js";

function sanitizeRentalId(rentalId: string): string {
  return rentalId.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function getCheckoutBundlePath(rentalId: string): string {
  return path.join(DATA_BUNDLES_DIR, `${sanitizeRentalId(rentalId)}_checkout.json`);
}

export function getCheckoutReceiptPath(rentalId: string): string {
  return path.join(DATA_BUNDLES_DIR, `${sanitizeRentalId(rentalId)}_checkout_receipt.json`);
}

export function getDraftPath(rentalId: string, draftId: string): string {
  return path.join(
    DATA_BUNDLES_DIR,
    `${sanitizeRentalId(rentalId)}_draft_${sanitizeRentalId(draftId)}.json`
  );
}

export function getSettledBundlePath(rentalId: string): string {
  return path.join(DATA_BUNDLES_DIR, `${sanitizeRentalId(rentalId)}_settled.json`);
}

export function getSettlementReceiptPath(rentalId: string): string {
  return path.join(DATA_BUNDLES_DIR, `${sanitizeRentalId(rentalId)}_settlement_receipt.json`);
}

export function saveCheckoutBundle(
  bundle: CheckoutBundle,
  receipt: { tx_signature: string; explorer_url: string; checkout_hash_hex: string; checkout_photos_base64?: string[]; dashboard_photo_start_base64?: string | null }
): void {
  // Store pure canonical JSON in <rental_id>_checkout.json so file SHA-256 == on-chain checkout_hash
  fs.writeFileSync(getCheckoutBundlePath(bundle.rental_id), canonicalizeJson(bundle), "utf8");
  fs.writeFileSync(
    getCheckoutReceiptPath(bundle.rental_id),
    JSON.stringify(receipt, null, 2),
    "utf8"
  );
}

export function loadCheckoutBundle(rentalId: string): {
  bundle: CheckoutBundle;
  rawCanonicalBytes: Buffer;
  receipt: {
    tx_signature: string;
    explorer_url: string;
    checkout_hash_hex: string;
    checkout_photos_base64?: string[];
    dashboard_photo_start_base64?: string | null;
  } | null;
} | null {
  const bundlePath = getCheckoutBundlePath(rentalId);
  if (!fs.existsSync(bundlePath)) {
    return null;
  }
  const rawCanonicalBytes = fs.readFileSync(bundlePath);
  const bundle = JSON.parse(rawCanonicalBytes.toString("utf8")) as CheckoutBundle;
  const receiptPath = getCheckoutReceiptPath(rentalId);
  const receipt = fs.existsSync(receiptPath)
    ? JSON.parse(fs.readFileSync(receiptPath, "utf8"))
    : null;
  return { bundle, rawCanonicalBytes, receipt };
}

export function saveInspectionDraft(draft: InspectionDraft): void {
  fs.writeFileSync(
    getDraftPath(draft.rental_id, draft.draft_id),
    JSON.stringify(draft, null, 2),
    "utf8"
  );
}

export function loadInspectionDraft(
  rentalId: string,
  draftId?: string
): InspectionDraft | null {
  if (draftId) {
    const p = getDraftPath(rentalId, draftId);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, "utf8")) as InspectionDraft;
  }

  // Fallback to latest draft for rentalId if draft_id was omitted
  const prefix = `${sanitizeRentalId(rentalId)}_draft_`;
  const candidates = fs
    .readdirSync(DATA_BUNDLES_DIR)
    .filter((f) => f.startsWith(prefix) && f.endsWith(".json"))
    .map((f) => ({
      file: f,
      mtimeMs: fs.statSync(path.join(DATA_BUNDLES_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  if (candidates.length === 0) return null;
  return JSON.parse(
    fs.readFileSync(path.join(DATA_BUNDLES_DIR, candidates[0].file), "utf8")
  ) as InspectionDraft;
}

export function saveSettledBundle(
  bundle: SettledCanonicalBundle,
  receipt: SettlementReceipt
): void {
  // Store exact canonical UTF-8 JSON bytes in <rental_id>_settled.json so raw SHA-256 == on-chain checkin_hash
  fs.writeFileSync(getSettledBundlePath(bundle.rental_id), canonicalizeJson(bundle), "utf8");
  fs.writeFileSync(
    getSettlementReceiptPath(bundle.rental_id),
    JSON.stringify(receipt, null, 2),
    "utf8"
  );
}

export function loadSettledBundle(rentalId: string): {
  bundle: SettledCanonicalBundle;
  rawCanonicalBytes: Buffer;
  receipt: SettlementReceipt | null;
} | null {
  const bundlePath = getSettledBundlePath(rentalId);
  if (!fs.existsSync(bundlePath)) {
    return null;
  }
  const rawCanonicalBytes = fs.readFileSync(bundlePath);
  const bundle = JSON.parse(rawCanonicalBytes.toString("utf8")) as SettledCanonicalBundle;
  const receiptPath = getSettlementReceiptPath(rentalId);
  const receipt = fs.existsSync(receiptPath)
    ? (JSON.parse(fs.readFileSync(receiptPath, "utf8")) as SettlementReceipt)
    : null;
  return { bundle, rawCanonicalBytes, receipt };
}
