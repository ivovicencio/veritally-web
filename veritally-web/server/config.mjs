import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(serverDir, "..");

function loadLocalEnv() {
  const envFile = path.join(projectDir, ".env.local");
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[2].startsWith("#") || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}

loadLocalEnv();

export const config = {
  port: Number(process.env.VERITALLY_API_PORT ?? 3001),
  host: process.env.VERITALLY_API_HOST ?? "127.0.0.1",
  solanaRpcUrl: process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com",
  programId: process.env.SOLANA_PROGRAM_ID ?? "",
  feePayerPubkey: process.env.SOLANA_FEE_PAYER_PUBKEY ?? "",
  feePayerSecretConfigured: Boolean(process.env.SOLANA_FEE_PAYER_SECRET_KEY),
  idlPath: process.env.SOLANA_IDL_PATH ?? "",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  dataDir: path.resolve(process.env.VERITALLY_DATA_DIR ?? path.join(serverDir, "data")),
  bodyLimitBytes: 50 * 1024 * 1024,
};

export const solanaTransactionReady =
  Boolean(config.programId && config.feePayerPubkey && config.feePayerSecretConfigured && config.idlPath);
