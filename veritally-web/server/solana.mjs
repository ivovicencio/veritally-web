import { config } from "./config.mjs";

let requestId = 0;

async function rpc(method, params = []) {
  const response = await fetch(config.solanaRpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++requestId, method, params }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Solana RPC respondió HTTP ${response.status}.`);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message ?? "Solana RPC devolvió un error.");
  return payload.result;
}

export async function getSolanaHealth() {
  let rpcStatus = "unavailable";
  let feePayerBalanceLamports = 0;
  try {
    await rpc("getVersion");
    rpcStatus = "connected";
    if (config.feePayerPubkey) {
      const result = await rpc("getBalance", [config.feePayerPubkey, { commitment: "confirmed" }]);
      feePayerBalanceLamports = Number(result.value ?? 0);
    }
  } catch {
    rpcStatus = "unavailable";
  }
  const missing = [];
  if (!config.programId) missing.push("SOLANA_PROGRAM_ID");
  if (!config.feePayerPubkey) missing.push("SOLANA_FEE_PAYER_PUBKEY");
  if (!config.feePayerSecretConfigured) missing.push("SOLANA_FEE_PAYER_SECRET_KEY");
  if (!config.idlPath) missing.push("SOLANA_IDL_PATH");
  if (rpcStatus !== "connected") missing.push("SOLANA_RPC_URL");
  return { rpcStatus, feePayerBalanceLamports, missing, transactionsAvailable: false };
}

export async function requireTransactionAdapter() {
  const health = await getSolanaHealth();
  const error = new Error(
    health.missing.length
      ? `Solana no está lista. Configurá: ${health.missing.join(", ")}.`
      : "Falta el adaptador Anchor del programa VeriTally para firmar initialize_rental y settle_rental. No se creó ninguna transacción.",
  );
  error.statusCode = 503;
  error.code = "SOLANA_TRANSACTION_ADAPTER_UNAVAILABLE";
  throw error;
}
