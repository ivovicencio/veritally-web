import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { getFeePayerKeypair, loadConfig } from "./config.js";
import { rentalsRouter } from "./routes/rentals.js";
import { getConnection } from "./services/solanaEscrow.js";

const cfg = loadConfig();
const app = express();

app.use(cors());
app.use(express.json({ limit: "50mb" }));

app.get("/api/health", async (_req: Request, res: Response) => {
  try {
    const feePayer = getFeePayerKeypair();
    const connection = getConnection();
    const balanceLamports = await connection.getBalance(feePayer.publicKey).catch(() => null);

    res.status(200).json({
      status: "ok",
      service: "veritally-core-backend",
      port: cfg.port,
      solana_rpc_url: cfg.solanaRpcUrl,
      program_id: cfg.programId.toBase58(),
      fee_payer_pubkey: feePayer.publicKey.toBase58(),
      fee_payer_balance_lamports: balanceLamports,
      gemini_configured: Boolean(
        cfg.geminiApiKey && cfg.geminiApiKey !== "your_gemini_api_key_here"
      ),
      gemini_model: cfg.geminiModel,
      demo_mock_ai: cfg.demoMockAi,
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      error: (err as Error).message,
    });
  }
});

app.use("/api/rentals", rentalsRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: err.errors.map((e) => ({
        path: e.path.join("."),
        message: e.message,
      })),
    });
    return;
  }

  const message = err instanceof Error ? err.message : "Internal server error";
  console.error("[veritally-server] Error:", err);
  res.status(500).json({ error: message });
});

app.listen(cfg.port, cfg.host, () => {
  console.log(`VeriTally Core API listening on http://localhost:${cfg.port}`);
});
