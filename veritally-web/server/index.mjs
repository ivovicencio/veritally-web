import http from "node:http";
import { randomBytes } from "node:crypto";
import { config } from "./config.mjs";
import { getSolanaHealth } from "./solana.mjs";
import { analyzeRental } from "./gemini.mjs";
import { getRental, saveRental, saveBundle, getBundle } from "./storage.mjs";
import { sha256Hex } from "./canonical.mjs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function httpError(statusCode, message, code, details) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}

function send(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...corsHeaders,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > config.bodyLimitBytes) throw httpError(413, "El payload supera el límite de 50 MB.", "PAYLOAD_TOO_LARGE");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw httpError(400, "El cuerpo debe ser JSON válido.", "INVALID_JSON");
  }
}

function requireString(value, field, maxLength = 200) {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw httpError(400, `El campo ${field} es obligatorio y no puede superar ${maxLength} caracteres.`, "VALIDATION_ERROR", [field]);
  }
  return value.trim();
}

function requireInt(value, field, { min = 0 } = {}) {
  if (!Number.isInteger(value) || value < min) {
    throw httpError(400, `El campo ${field} debe ser un entero >= ${min}.`, "VALIDATION_ERROR", [field]);
  }
  return value;
}

function validatePhotos(value, field) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((photo) => typeof photo !== "string")) {
    throw httpError(400, `El campo ${field} debe ser un arreglo de cadenas.`, "VALIDATION_ERROR", [field]);
  }
  return value;
}

function mockAnalyze(rental, input) {
  const scenario = input.mock_scenario;
  const notes = String(input.voice_or_text_notes ?? "").toLowerCase();
  const hasDamage = scenario === "damaged" || (scenario !== "clean" && /aboll|rayon|rasp|golpe|daño|dano|dent/.test(notes));
  const tariff = rental.tariff[0];
  const damages = hasDamage && tariff ? [{
    zone: "puerta trasera derecha",
    damage_type: "Abolladura menor",
    description: "Daño informado por el operario durante la devolución (análisis demo local).",
    matched_tariff_code: tariff.code,
    estimated_cost_lamports: tariff.cost_lamports,
    confidence: 0.94,
  }] : [];
  const deduction = damages.reduce((total, item) => total + item.estimated_cost_lamports, 0);
  return {
    odometer_end: null,
    fuel_end_pct: null,
    confidence_score: damages.length ? 0.94 : 0.98,
    damages_detected: damages,
    summary: damages.length
      ? "Se registró un hallazgo tarifable en modo demo; requiere validación humana."
      : "Sin daños tarifables detectados en modo demo.",
    model_used: "local-mock",
    used_mock: true,
    total_deduction_lamports: deduction,
    refund_lamports: Math.max(0, rental.deposit_lamports - deduction),
  };
}

function normalizeAnalysis(rental, raw) {
  const damages = (raw.damages_detected ?? []).map((damage) => {
    const tariff = rental.tariff.find((item) => item.code === damage.matched_tariff_code);
    return {
      zone: String(damage.zone ?? ""),
      damage_type: String(damage.damage_type ?? ""),
      description: String(damage.description ?? ""),
      matched_tariff_code: damage.matched_tariff_code ?? null,
      estimated_cost_lamports: tariff?.cost_lamports ?? 0,
      confidence: Number(damage.confidence ?? 0),
    };
  });
  const deduction = damages.reduce((total, item) => total + item.estimated_cost_lamports, 0);
  return {
    odometer_end: typeof raw.odometer_end === "number" ? raw.odometer_end : null,
    fuel_end_pct: typeof raw.fuel_end_pct === "number" ? raw.fuel_end_pct : null,
    confidence_score: Number(raw.confidence_score ?? 0),
    damages_detected: damages,
    summary: String(raw.summary ?? ""),
    model_used: raw.model_used ?? config.geminiModel,
    used_mock: Boolean(raw.used_mock),
    total_deduction_lamports: deduction,
    refund_lamports: Math.max(0, rental.deposit_lamports - deduction),
  };
}

async function handleHealth(res) {
  const solana = await getSolanaHealth();
  send(res, 200, {
    status: "ok",
    service: "veritally-core-backend",
    port: config.port,
    solana_rpc_url: config.solanaRpcUrl,
    program_id: config.programId,
    fee_payer_pubkey: config.feePayerPubkey,
    fee_payer_balance_lamports: solana.feePayerBalanceLamports,
    gemini_configured: Boolean(config.geminiApiKey),
    gemini_model: config.geminiApiKey ? config.geminiModel : null,
    demo_mock_ai: !config.geminiApiKey,
    demo_mode: true,
    transactions_available: solana.transactionsAvailable,
    solana_status: solana.rpcStatus,
    solana_missing: solana.missing,
  });
}

async function handleCheckout(req, res) {
  const body = await readJson(req);
  const rentalId = requireString(body.rental_id, "rental_id", 32);
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(rentalId)) throw httpError(400, "rental_id solo admite ASCII, guiones y guiones bajos.", "VALIDATION_ERROR", ["rental_id"]);
  if (!body.vehicle_meta || typeof body.vehicle_meta !== "object") throw httpError(400, "vehicle_meta es obligatorio.", "VALIDATION_ERROR", ["vehicle_meta"]);
  const unitName = requireString(body.vehicle_meta.unit_name, "vehicle_meta.unit_name");
  const plate = requireString(body.vehicle_meta.plate_or_serial, "vehicle_meta.plate_or_serial");
  requireString(body.landlord_pubkey, "landlord_pubkey");
  const deposit = requireInt(body.deposit_lamports, "deposit_lamports", { min: 1 });
  if (!Array.isArray(body.tariff) || body.tariff.length === 0) throw httpError(400, "tariff debe incluir al menos una regla.", "VALIDATION_ERROR", ["tariff"]);
  const tariff = body.tariff.map((rule, index) => {
    if (!rule || typeof rule !== "object") throw httpError(400, `tariff[${index}] no es válida.`, "VALIDATION_ERROR", [`tariff[${index}]`]);
    return {
      code: requireString(rule.code, `tariff[${index}].code`, 64),
      label: requireString(rule.label, `tariff[${index}].label`),
      cost_lamports: requireInt(rule.cost_lamports, `tariff[${index}].cost_lamports`),
    };
  });
  if (await getRental(rentalId)) throw httpError(409, "El rental_id ya existe.", "RENTAL_EXISTS");

  const checkout_photos = validatePhotos(body.checkout_photos, "checkout_photos");
  if (body.dashboard_photo_start !== undefined && typeof body.dashboard_photo_start !== "string") throw httpError(400, "dashboard_photo_start debe ser una cadena.", "VALIDATION_ERROR", ["dashboard_photo_start"]);
  if (body.odometer_start !== undefined && (typeof body.odometer_start !== "number" || body.odometer_start < 0)) throw httpError(400, "odometer_start debe ser >= 0.", "VALIDATION_ERROR", ["odometer_start"]);
  if (body.fuel_start_pct !== undefined && (typeof body.fuel_start_pct !== "number" || body.fuel_start_pct < 0 || body.fuel_start_pct > 100)) throw httpError(400, "fuel_start_pct debe estar entre 0 y 100.", "VALIDATION_ERROR", ["fuel_start_pct"]);

  const checkoutPayload = {
    rental_id: rentalId,
    vehicle_meta: { unit_name: unitName, plate_or_serial: plate, ...(body.vehicle_meta.category ? { category: String(body.vehicle_meta.category) } : {}) },
    landlord_pubkey: String(body.landlord_pubkey).trim(),
    deposit_lamports: deposit,
    tariff,
    checkout_photos,
    ...(body.dashboard_photo_start ? { dashboard_photo_start: body.dashboard_photo_start } : {}),
    ...(body.odometer_start !== undefined ? { odometer_start: body.odometer_start } : {}),
    ...(body.fuel_start_pct !== undefined ? { fuel_start_pct: body.fuel_start_pct } : {}),
  };
  const checkoutHash = sha256Hex(checkoutPayload);
  const response = {
    rental_id: rentalId,
    pda_address: null,
    checkout_hash_hex: checkoutHash,
    tx_signature: null,
    explorer_url: null,
    status: "Active",
    telemetry_start: {
      odometer_start: body.odometer_start ?? null,
      fuel_start_pct: body.fuel_start_pct ?? null,
      extracted_by: body.odometer_start !== undefined || body.fuel_start_pct !== undefined ? "provided" : "pending",
    },
    landlord_pubkey: checkoutPayload.landlord_pubkey,
    renter_pubkey: "demo-renter",
    demo_mode: true,
  };
  await saveRental({
    id: rentalId,
    ...checkoutPayload,
    notes: typeof body.notes === "string" ? body.notes : "",
    checkout_hash_hex: checkoutHash,
    status: "Active",
    created_at: new Date().toISOString(),
    drafts: {},
    latest_draft_id: null,
    checkout_response: response,
  });
  send(res, 201, response);
}

async function handleInspect(req, res, rentalId) {
  const rental = await getRental(rentalId);
  if (!rental) throw httpError(404, "No existe el Check-Out de ese alquiler.", "RENTAL_NOT_FOUND");
  const body = await readJson(req);
  const input = {
    checkin_photos: validatePhotos(body.checkin_photos, "checkin_photos"),
    dashboard_photo_end: typeof body.dashboard_photo_end === "string" ? body.dashboard_photo_end : undefined,
    voice_or_text_notes: typeof body.voice_or_text_notes === "string" ? body.voice_or_text_notes : "",
    voice_or_text_audio_base64: body.voice_or_text_audio_base64,
    mock_scenario: body.mock_scenario === "clean" || body.mock_scenario === "damaged" ? body.mock_scenario : undefined,
  };
  const raw = config.geminiApiKey ? await analyzeRental(rental, input) : mockAnalyze(rental, input);
  const analysis = normalizeAnalysis(rental, raw);
  const draftId = `drf_${randomBytes(6).toString("hex")}`;
  const response = { rental_id: rentalId, draft_id: draftId, ...analysis };
  rental.drafts = { ...(rental.drafts ?? {}), [draftId]: response };
  rental.latest_draft_id = draftId;
  rental.inspection = response;
  await saveRental(rental);
  send(res, 200, response);
}

async function handleSettle(req, res, rentalId) {
  const rental = await getRental(rentalId);
  if (!rental) throw httpError(404, "No existe el alquiler.", "RENTAL_NOT_FOUND");
  if (rental.status === "Settled") throw httpError(409, "El alquiler ya fue liquidado.", "ALREADY_SETTLED");
  const body = await readJson(req);
  const draftId = body.draft_id ?? rental.latest_draft_id;
  const draft = draftId ? rental.drafts?.[draftId] : null;
  if (!draft && body.approved_deduction_lamports === undefined) {
    throw httpError(400, "Falta draft_id o approved_deduction_lamports.", "MISSING_DRAFT_OR_AMOUNT");
  }
  const approvedDamages = Array.isArray(body.approved_damages) ? body.approved_damages : draft?.damages_detected ?? [];
  const deduction = body.approved_deduction_lamports !== undefined
    ? requireInt(body.approved_deduction_lamports, "approved_deduction_lamports")
    : approvedDamages.reduce((total, item) => total + (Number(item.estimated_cost_lamports) || 0), 0);
  if (deduction > rental.deposit_lamports) throw httpError(400, "La deducción supera el depósito.", "DEDUCTION_EXCEEDS_DEPOSIT");
  const refund = rental.deposit_lamports - deduction;
  const bundle = {
    schema_version: "1.0",
    rental_id: rentalId,
    vehicle_meta: rental.vehicle_meta,
    landlord_pubkey: rental.landlord_pubkey,
    financial_breakdown: {
      deposit_lamports: rental.deposit_lamports,
      deduction_lamports: deduction,
      refund_lamports: refund,
    },
    telemetry: {
      odometer_start: rental.odometer_start ?? null,
      fuel_start_pct: rental.fuel_start_pct ?? null,
      odometer_end: body.odometer_end ?? draft?.odometer_end ?? null,
      fuel_end_pct: body.fuel_end_pct ?? draft?.fuel_end_pct ?? null,
    },
    findings: approvedDamages,
    inspector_notes: typeof body.inspector_notes === "string" ? body.inspector_notes : rental.notes ?? "",
    summary: typeof body.summary === "string" ? body.summary : draft?.summary ?? "",
    checkout_hash_hex: rental.checkout_hash_hex,
    status: "Settled",
    demo_mode: true,
  };
  const checkinHash = sha256Hex(bundle);
  await saveBundle(rentalId, bundle);
  const settledAt = new Date().toISOString();
  const response = {
    rental_id: rentalId,
    status: "Settled",
    checkout_hash_hex: rental.checkout_hash_hex,
    checkin_hash_hex: checkinHash,
    deduction_lamports: deduction,
    refund_lamports: refund,
    tx_signature: null,
    explorer_url: null,
    audit_bundle_url: `${config.host === "0.0.0.0" ? "http://localhost" : `http://${config.host}`}:${config.port}/api/rentals/${encodeURIComponent(rentalId)}/bundle`,
    demo_mode: true,
  };
  rental.status = "Settled";
  rental.settlement = response;
  rental.checkin_hash_hex = checkinHash;
  rental.settled_at = settledAt;
  await saveRental(rental);
  send(res, 200, response);
}

async function handleVerify(res, rentalId) {
  const rental = await getRental(rentalId);
  if (!rental) throw httpError(404, "No existe el alquiler.", "RENTAL_NOT_FOUND");
  const bundle = await getBundle(rentalId);
  if (!bundle) throw httpError(404, "Todavía no hay acta liquidada para verificar.", "BUNDLE_NOT_FOUND");
  const computedFileHash = sha256Hex(bundle);
  const checkinHashMatches = computedFileHash === rental.checkin_hash_hex;
  const checkoutHashMatches = rental.checkout_hash_hex === bundle.checkout_hash_hex;
  send(res, 200, {
    is_valid: Boolean(checkinHashMatches && checkoutHashMatches && rental.status === "Settled"),
    onchain_checkin_hash: null,
    computed_file_hash: computedFileHash,
    checkout_hash_matches: checkoutHashMatches,
    checkin_hash_matches: checkinHashMatches,
    onchain_state: {
      pda_address: null,
      landlord: rental.landlord_pubkey,
      renter: "demo-renter",
      rental_id: rentalId,
      deposit_lamports: rental.deposit_lamports,
      deduction_lamports: rental.settlement?.deduction_lamports ?? 0,
      checkout_hash_hex: rental.checkout_hash_hex,
      checkin_hash_hex: rental.checkin_hash_hex ?? null,
      status: rental.status,
    },
    bundle,
    receipt: {
      tx_signature: null,
      explorer_url: null,
      settled_at: rental.settled_at ?? null,
    },
    demo_mode: true,
  });
}

async function handleBundle(res, rentalId) {
  const bundle = await getBundle(rentalId);
  if (!bundle) throw httpError(404, "No hay bundle canónico para ese alquiler.", "BUNDLE_NOT_FOUND");
  send(res, 200, bundle);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }
    const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
    const parts = url.pathname.split("/").filter(Boolean);

    if (parts[0] !== "api") throw httpError(404, "Ruta no encontrada.", "NOT_FOUND");

    if (parts[1] === "health" && parts.length === 2) {
      if (req.method !== "GET") throw httpError(405, "Método no permitido.", "METHOD_NOT_ALLOWED");
      await handleHealth(res);
      return;
    }

    if (parts[1] === "rentals") {
      if (parts.length === 3 && parts[2] === "checkout") {
        if (req.method !== "POST") throw httpError(405, "Método no permitido.", "METHOD_NOT_ALLOWED");
        await handleCheckout(req, res);
        return;
      }
      if (parts.length >= 3) {
        const rentalId = decodeURIComponent(parts[2]);
        if (parts.length === 4 && parts[3] === "inspect" && req.method === "POST") return await handleInspect(req, res, rentalId);
        if (parts.length === 4 && parts[3] === "settle" && req.method === "POST") return await handleSettle(req, res, rentalId);
        if (parts.length === 4 && parts[3] === "verify" && req.method === "GET") return await handleVerify(res, rentalId);
        if (parts.length === 4 && parts[3] === "bundle" && req.method === "GET") return await handleBundle(res, rentalId);
      }
    }
    throw httpError(404, "Ruta no encontrada.", "NOT_FOUND");
  } catch (error) {
    const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    send(res, status, {
      error: error instanceof Error ? error.message : "Error interno del servidor.",
      ...(error.code ? { code: error.code } : {}),
      ...(error.details ? { details: error.details } : {}),
    });
  }
});

server.listen(config.port, config.host, () => {
  console.log(`VeriTally Core (demo local, sin transacciones on-chain) en http://${config.host}:${config.port}`);
});
