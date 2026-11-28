import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { Keypair, PublicKey } from "@solana/web3.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, "..");
export const WORKSPACE_ROOT = path.resolve(SERVER_ROOT, "..");

dotenv.config({ path: path.join(WORKSPACE_ROOT, ".env") });

export const DATA_BUNDLES_DIR = path.join(WORKSPACE_ROOT, "data", "bundles");
fs.mkdirSync(DATA_BUNDLES_DIR, { recursive: true });

export interface AppConfig {
  port: number;
  host: string;
  solanaRpcUrl: string;
  programId: PublicKey;
  geminiApiKey: string | undefined;
  geminiModel: string;
  demoMockAi: boolean;
  allowAiMockFallback: boolean;
}

export function loadConfig(): AppConfig {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || "0.0.0.0";
  const solanaRpcUrl = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
  const programIdStr =
    process.env.VERITALLY_PROGRAM_ID || "9XHTA8o7YRSkDSJwyrLhm3uUDsT54ZRDAbj53hcpFsVL";

  return {
    port,
    host,
    solanaRpcUrl,
    programId: new PublicKey(programIdStr),
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
    demoMockAi: process.env.DEMO_MOCK_AI === "true",
    allowAiMockFallback: process.env.ALLOW_AI_MOCK_FALLBACK !== "false",
  };
}

function loadKeypairFromEnvOrPath(
  inlineSecret: string | undefined,
  relativeOrAbsPath: string | undefined,
  defaultRelativePath: string
): Keypair {
  if (inlineSecret && inlineSecret.trim().startsWith("[")) {
    const arr = JSON.parse(inlineSecret) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  }

  const candidatePath = relativeOrAbsPath
    ? path.isAbsolute(relativeOrAbsPath)
      ? relativeOrAbsPath
      : path.resolve(SERVER_ROOT, relativeOrAbsPath)
    : path.resolve(SERVER_ROOT, defaultRelativePath);

  if (fs.existsSync(candidatePath)) {
    const arr = JSON.parse(fs.readFileSync(candidatePath, "utf8")) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  }

  throw new Error(`Keypair not found at ${candidatePath} and no inline secret env var set.`);
}

export function getFeePayerKeypair(): Keypair {
  return loadKeypairFromEnvOrPath(
    process.env.SOLANA_FEE_PAYER_SECRET_KEY,
    process.env.SOLANA_FEE_PAYER_PATH,
    "../.keys/deployer.json"
  );
}

export function getAuthorityKeypair(): Keypair {
  const inlineAuth = process.env.SOLANA_AUTHORITY_SECRET_KEY;
  if (inlineAuth && inlineAuth.trim().startsWith("[")) {
    const arr = JSON.parse(inlineAuth) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  }
  return getFeePayerKeypair();
}
