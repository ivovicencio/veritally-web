import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Keypair } from "@solana/web3.js";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..");
const BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

/**
 * Generates a minimal valid RGB PNG in memory (no external fixtures needed)
 * so both SHA-256 hashing and Gemini multimodal `image/png` accept it cleanly.
 */
function createSolidPngDataUrl(r: number, g: number, b: number, width = 32, height = 32): string {
  const crcTable = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  const crc32 = (buf: Buffer): number => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const chunk = (type: string, data: Buffer): Buffer => {
    const typeBuf = Buffer.from(type, "ascii");
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
    }
  }

  const idat = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);

  return `data:image/png;base64,${png.toString("base64")}`;
}

async function isServerHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureServerRunning(): Promise<ChildProcess | null> {
  if (await isServerHealthy()) {
    return null;
  }

  console.log("[e2e] Backend not detected on", BASE_URL, "— starting temporary server...");
  const child = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["tsx", "src/index.ts"],
    {
      cwd: serverRoot,
      stdio: "inherit",
      shell: process.platform === "win32",
    }
  );

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isServerHealthy()) {
      console.log("[e2e] Backend ready.");
      return child;
    }
  }

  child.kill();
  throw new Error("Timed out waiting for VeriTally backend to start.");
}

async function postJson<T>(endpoint: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`POST ${endpoint} failed (${res.status}): ${text}`);
  }
  return JSON.parse(text) as T;
}

async function getJson<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`GET ${endpoint} failed (${res.status}): ${text}`);
  }
  return JSON.parse(text) as T;
}

async function main() {
  const spawnedServer = await ensureServerRunning();

  try {
    const health = await getJson<{
      program_id: string;
      fee_payer_pubkey: string;
      fee_payer_balance_lamports: number | null;
      gemini_configured: boolean;
    }>("/api/health");

    console.log("\n=== 0. HEALTH CHECK ===");
    console.log(health);

    const rentalId = `vt-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`;
    const demoLandlord = Keypair.generate().publicKey.toBase58();
    const depositLamports = 30_000_000; // 0.03 SOL

    const checkoutPayload = {
      rental_id: rentalId,
      vehicle_meta: {
        unit_name: "Toyota Hilux 4x4 DX Double Cab",
        plate_or_serial: "AF-842-VT",
        category: "Pickup Fleet",
        year: 2025,
      },
      landlord_pubkey: demoLandlord,
      renter_secret_or_demo_keypair: "demo",
      deposit_lamports: depositLamports,
      tariff: [
        {
          code: "DENT_BUMPER",
          label: "Abolladura o roce en paragolpes",
          cost_lamports: 10_000_000,
        },
        {
          code: "FUEL_DEFICIT_QUARTER",
          label: "Faltante de combustible (>=25%)",
          cost_lamports: 5_000_000,
        },
        {
          code: "CRACKED_WINDSHIELD",
          label: "Fisura o rotura de parabrisas",
          cost_lamports: 15_000_000,
        },
      ],
      checkout_photos: [createSolidPngDataUrl(40, 140, 220)],
      dashboard_photo_start: createSolidPngDataUrl(30, 30, 30),
      odometer_start: 42150,
      fuel_start_pct: 100,
      notes: "Entrega sin novedades en patio central.",
    };

    console.log("\n=== 1. CHECK-OUT (initialize_rental on Solana Devnet) ===");
    const checkoutRes = await postJson<{
      rental_id: string;
      pda_address: string;
      checkout_hash_hex: string;
      tx_signature: string;
      explorer_url: string;
      status: string;
    }>("/api/rentals/checkout", checkoutPayload);
    console.log(checkoutRes);

    console.log("\n=== 2. CHECK-IN AI INSPECTION ===");
    const inspectRes = await postJson<{
      rental_id: string;
      draft_id: string;
      model_used: string;
      used_mock: boolean;
      odometer_end: number;
      fuel_end_pct: number;
      damages_detected: Array<{
        zone: string;
        matched_tariff_code: string;
        estimated_cost_lamports: number;
      }>;
      confidence_score: number;
      total_deduction_lamports: number;
      refund_lamports: number;
      summary: string;
    }>(`/api/rentals/${encodeURIComponent(rentalId)}/inspect`, {
      checkin_photos: [createSolidPngDataUrl(200, 60, 40)],
      dashboard_photo_end: createSolidPngDataUrl(50, 50, 50),
      voice_or_text_notes:
        "Se observa abolladura en paragolpes delantero derecho y combustible al 50%.",
      mock_scenario: "damaged",
    });
    console.log(inspectRes);

    console.log("\n=== 3. SETTLEMENT (settle_rental on Solana Devnet) ===");
    const settleRes = await postJson<{
      rental_id: string;
      status: string;
      checkout_hash_hex: string;
      checkin_hash_hex: string;
      deduction_lamports: number;
      refund_lamports: number;
      tx_signature: string;
      explorer_url: string;
      audit_bundle_url: string;
    }>(`/api/rentals/${encodeURIComponent(rentalId)}/settle`, {
      draft_id: inspectRes.draft_id,
      inspector_notes: "Dictamen revisado y aprobado en plataforma.",
    });
    console.log(settleRes);

    console.log("\n=== 4. ON-CHAIN CRYPTOGRAPHIC VERIFICATION ===");
    const verifyRes = await getJson<{
      is_valid: boolean;
      onchain_checkin_hash: string;
      computed_file_hash: string;
      checkout_hash_matches: boolean;
      onchain_state: {
        pda_address: string;
        status: string;
        deposit_lamports: number;
        deduction_lamports: number;
      };
    }>(`/api/rentals/${encodeURIComponent(rentalId)}/verify`);
    console.log({
      is_valid: verifyRes.is_valid,
      checkout_hash_matches: verifyRes.checkout_hash_matches,
      onchain_checkin_hash: verifyRes.onchain_checkin_hash,
      computed_file_hash: verifyRes.computed_file_hash,
      onchain_state: verifyRes.onchain_state,
    });

    if (!verifyRes.is_valid) {
      throw new Error("Cryptographic verification failed (is_valid !== true)!");
    }

    console.log("\n========================================================");
    console.log("VERITALLY E2E DEVNET DEMO PASSED!");
    console.log("Program ID:         ", health.program_id);
    console.log("Rental ID:          ", rentalId);
    console.log("Escrow PDA:         ", `https://explorer.solana.com/address/${checkoutRes.pda_address}?cluster=devnet`);
    console.log("initialize_rental:  ", checkoutRes.explorer_url);
    console.log("settle_rental:      ", settleRes.explorer_url);
    console.log("========================================================\n");
  } finally {
    if (spawnedServer) {
      spawnedServer.kill();
    }
  }
}

main().catch((err) => {
  console.error("E2E DEMO FAILED:", err);
  process.exit(1);
});
