import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI, Type } from "@google/genai";
import { loadConfig } from "../config.js";
import { sha256Buffer } from "./canonicalHash.js";
import type { AiInspectionOutput, DamageFinding, TariffRule } from "../types.js";

export interface InlineMedia {
  mimeType: string;
  data: string; // pure base64
  sha256: string;
}

export interface TelemetryReading {
  odometer_start: number;
  fuel_start_pct: number;
  extracted_by: "gemini" | "fallback" | "provided";
}

const GEMINI_INSPECTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    odometer_end: {
      type: Type.NUMBER,
      description: "Numeric odometer or hour-meter reading read from the final dashboard photo.",
    },
    fuel_end_pct: {
      type: Type.NUMBER,
      description: "Fuel or charge level percentage (0 to 100) at Check-In.",
    },
    damages_detected: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          zone: { type: Type.STRING },
          damage_type: { type: Type.STRING },
          description: { type: Type.STRING },
          matched_tariff_code: { type: Type.STRING },
          estimated_cost_lamports: { type: Type.INTEGER },
          confidence: { type: Type.NUMBER },
        },
        required: [
          "zone",
          "damage_type",
          "description",
          "matched_tariff_code",
          "estimated_cost_lamports",
          "confidence",
        ],
      },
    },
    confidence_score: {
      type: Type.NUMBER,
      description: "Overall confidence score between 0 and 1 for the inspection verdict.",
    },
    total_deduction_lamports: {
      type: Type.INTEGER,
      description: "Total deduction in lamports, capped at deposit_lamports.",
    },
    refund_lamports: {
      type: Type.INTEGER,
      description: "Remaining lamports refunded to renter (deposit_lamports - total_deduction_lamports).",
    },
    summary: {
      type: Type.STRING,
      description: "Concise executive audit summary in Spanish.",
    },
  },
  required: [
    "odometer_end",
    "fuel_end_pct",
    "damages_detected",
    "confidence_score",
    "total_deduction_lamports",
    "refund_lamports",
    "summary",
  ],
};

const GEMINI_TELEMETRY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    odometer_start: { type: Type.NUMBER },
    fuel_start_pct: { type: Type.NUMBER },
  },
  required: ["odometer_start", "fuel_start_pct"],
};

function guessMimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export async function resolveMediaInput(
  input: string,
  fallbackMime = "image/jpeg"
): Promise<InlineMedia> {
  const trimmed = input.trim();

  // 1. data:<mime>;base64,<data>
  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
  if (dataUrlMatch) {
    const cleanB64 = dataUrlMatch[2].replace(/\s+/g, "");
    const buf = Buffer.from(cleanB64, "base64");
    return { mimeType: dataUrlMatch[1], data: cleanB64, sha256: sha256Buffer(buf) };
  }

  // 2. HTTP(S) URL
  if (/^https?:\/\//i.test(trimmed)) {
    const res = await fetch(trimmed);
    if (!res.ok) {
      throw new Error(`Failed to fetch media URL (${res.status}): ${trimmed}`);
    }
    const contentType = res.headers.get("content-type")?.split(";")[0] || fallbackMime;
    const buf = Buffer.from(await res.arrayBuffer());
    return { mimeType: contentType, data: buf.toString("base64"), sha256: sha256Buffer(buf) };
  }

  // 3. Local file path (if exists on disk)
  if (fs.existsSync(trimmed) && fs.statSync(trimmed).isFile()) {
    const buf = fs.readFileSync(trimmed);
    return {
      mimeType: guessMimeFromExt(trimmed),
      data: buf.toString("base64"),
      sha256: sha256Buffer(buf),
    };
  }

  // 4. Raw base64 string
  const cleanB64 = trimmed.replace(/\s+/g, "");
  const buf = Buffer.from(cleanB64, "base64");
  return { mimeType: fallbackMime, data: cleanB64, sha256: sha256Buffer(buf) };
}

export function normalizeInspectionTotals(
  raw: AiInspectionOutput,
  depositLamports: number,
  tariff: TariffRule[]
): AiInspectionOutput {
  const tariffMap = new Map(tariff.map((t) => [t.code, t]));

  const normalizedDamages: DamageFinding[] = raw.damages_detected.map((d) => {
    const matched = tariffMap.get(d.matched_tariff_code);
    const cost = matched ? matched.cost_lamports : Math.max(0, Math.round(d.estimated_cost_lamports));
    return {
      ...d,
      estimated_cost_lamports: cost,
      confidence: Math.min(1, Math.max(0, d.confidence)),
    };
  });

  const sumDamages = normalizedDamages.reduce((acc, d) => acc + d.estimated_cost_lamports, 0);
  const deduction = Math.min(depositLamports, Math.max(0, sumDamages));
  const refund = depositLamports - deduction;

  return {
    odometer_end: Math.max(0, Math.round(raw.odometer_end)),
    fuel_end_pct: Math.min(100, Math.max(0, Math.round(raw.fuel_end_pct))),
    damages_detected: normalizedDamages,
    confidence_score: Math.min(1, Math.max(0, Number(raw.confidence_score.toFixed(4)))),
    total_deduction_lamports: deduction,
    refund_lamports: refund,
    summary: raw.summary.trim(),
  };
}

export async function extractInitialTelemetry(params: {
  dashboardMedia: InlineMedia | null;
  providedOdometer?: number;
  providedFuelPct?: number;
}): Promise<TelemetryReading> {
  if (params.providedOdometer !== undefined && params.providedFuelPct !== undefined) {
    return {
      odometer_start: params.providedOdometer,
      fuel_start_pct: params.providedFuelPct,
      extracted_by: "provided",
    };
  }

  const cfg = loadConfig();
  const canCallGemini =
    !cfg.demoMockAi &&
    Boolean(cfg.geminiApiKey) &&
    cfg.geminiApiKey !== "your_gemini_api_key_here" &&
    params.dashboardMedia !== null;

  if (canCallGemini && params.dashboardMedia) {
    try {
      const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey! });
      const response = await ai.models.generateContent({
        model: cfg.geminiModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "Read the numeric odometer/hour-meter (odometer_start) and fuel percentage 0-100 (fuel_start_pct) from this dashboard photo. If unreadable, return 0 for odometer and 100 for fuel.",
              },
              {
                inlineData: {
                  mimeType: params.dashboardMedia.mimeType,
                  data: params.dashboardMedia.data,
                },
              },
            ],
          },
        ],
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseJsonSchema: GEMINI_TELEMETRY_SCHEMA,
        },
      });
      if (response.text) {
        const parsed = JSON.parse(response.text) as {
          odometer_start: number;
          fuel_start_pct: number;
        };
        return {
          odometer_start: params.providedOdometer ?? Math.max(0, Math.round(parsed.odometer_start)),
          fuel_start_pct:
            params.providedFuelPct ??
            Math.min(100, Math.max(0, Math.round(parsed.fuel_start_pct))),
          extracted_by: "gemini",
        };
      }
    } catch (err) {
      if (!cfg.allowAiMockFallback) throw err;
      console.warn("[aiInspector] Gemini initial telemetry failed, using fallback:", (err as Error).message);
    }
  }

  return {
    odometer_start: params.providedOdometer ?? 42150,
    fuel_start_pct: params.providedFuelPct ?? 100,
    extracted_by: "fallback",
  };
}

function buildFallbackInspection(params: {
  depositLamports: number;
  tariff: TariffRule[];
  odometerStart: number;
  fuelStartPct: number;
  notes: string;
  mockScenario?: "clean" | "damaged";
}): AiInspectionOutput {
  const lower = params.notes.toLowerCase();
  const isDamaged =
    params.mockScenario === "damaged" ||
    (params.mockScenario !== "clean" &&
      /aboll|ray|golpe|roce|faro|rotura|vidrio|parabris|combustible|medio tanque|50%|dañ|damage|dent|scratch|fuel/.test(
        lower
      ));

  if (!isDamaged) {
    return normalizeInspectionTotals(
      {
        odometer_end: params.odometerStart + 320,
        fuel_end_pct: params.fuelStartPct,
        damages_detected: [],
        confidence_score: 0.96,
        total_deduction_lamports: 0,
        refund_lamports: params.depositLamports,
        summary:
          "Sin daños nuevos detectados al comparar Check-Out vs Check-In. Nivel de combustible conforme. Corresponde reembolso íntegro de la garantía.",
      },
      params.depositLamports,
      params.tariff
    );
  }

  const primaryRule =
    params.tariff.find((t) => /DENT|BUMPER|SCRATCH|DAMAGE/i.test(t.code)) ?? params.tariff[0];
  const fuelRule = params.tariff.find((t) => /FUEL/i.test(t.code));

  const findings: DamageFinding[] = [
    {
      zone: "Paragolpes delantero derecho",
      damage_type: primaryRule.label,
      description:
        "Deformación y roce detectado en comparación con las fotografías de entrega (Check-Out).",
      matched_tariff_code: primaryRule.code,
      estimated_cost_lamports: primaryRule.cost_lamports,
      confidence: 0.93,
    },
  ];

  if (fuelRule && /50%|medio|combustible|fuel/i.test(lower)) {
    findings.push({
      zone: "Tablero / Tanque de combustible",
      damage_type: fuelRule.label,
      description: "Nivel de combustible al 50% frente al 100% registrado en Check-Out.",
      matched_tariff_code: fuelRule.code,
      estimated_cost_lamports: fuelRule.cost_lamports,
      confidence: 0.95,
    });
  }

  return normalizeInspectionTotals(
    {
      odometer_end: params.odometerStart + 540,
      fuel_end_pct: findings.some((f) => f.matched_tariff_code === fuelRule?.code)
        ? 50
        : params.fuelStartPct,
      damages_detected: findings,
      confidence_score: 0.94,
      total_deduction_lamports: 0,
      refund_lamports: 0,
      summary:
        "Se detectaron novedades en la inspección multimodal Check-In vs Check-Out; se aplica retención según tarifario contractual y reembolso del saldo restante.",
    },
    params.depositLamports,
    params.tariff
  );
}

export async function runMultimodalInspection(params: {
  checkoutMedia: InlineMedia[];
  checkinMedia: InlineMedia[];
  dashboardEndMedia: InlineMedia | null;
  audioMedia: InlineMedia | null;
  notes: string;
  tariff: TariffRule[];
  depositLamports: number;
  odometerStart: number;
  fuelStartPct: number;
  mockScenario?: "clean" | "damaged";
}): Promise<{ report: AiInspectionOutput; modelUsed: string; usedMock: boolean }> {
  const cfg = loadConfig();
  const shouldUseMock =
    cfg.demoMockAi ||
    !cfg.geminiApiKey ||
    cfg.geminiApiKey === "your_gemini_api_key_here";

  if (shouldUseMock) {
    return {
      report: buildFallbackInspection({
        depositLamports: params.depositLamports,
        tariff: params.tariff,
        odometerStart: params.odometerStart,
        fuelStartPct: params.fuelStartPct,
        notes: params.notes,
        mockScenario: params.mockScenario,
      }),
      modelUsed: "deterministic-local-fallback",
      usedMock: true,
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey! });
    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    parts.push({
      text: [
        "Eres el perito multimodal B2B de VeriTally para inspección de flotas y maquinaria.",
        "Compara las fotos de Check-Out contra las fotos de Check-In, lee el tablero final por OCR si está disponible, evalúa las notas del operador y mapea ÚNICAMENTE daños nuevos contra el tarifario provisto.",
        `deposit_lamports: ${params.depositLamports}`,
        `telemetry_start: ${JSON.stringify({
          odometer_start: params.odometerStart,
          fuel_start_pct: params.fuelStartPct,
        })}`,
        `voice_or_text_notes: ${params.notes || "(none)"}`,
        `tariff_rules: ${JSON.stringify(params.tariff)}`,
      ].join("\n"),
    });

    if (params.checkoutMedia.length > 0) {
      parts.push({ text: "--- CHECK-OUT BASELINE PHOTOS ---" });
      for (const m of params.checkoutMedia) {
        parts.push({ inlineData: { mimeType: m.mimeType, data: m.data } });
      }
    }

    if (params.checkinMedia.length > 0) {
      parts.push({ text: "--- CHECK-IN RETURN PHOTOS ---" });
      for (const m of params.checkinMedia) {
        parts.push({ inlineData: { mimeType: m.mimeType, data: m.data } });
      }
    }

    if (params.dashboardEndMedia) {
      parts.push({ text: "--- FINAL DASHBOARD PHOTO (OCR ODOMETER & FUEL) ---" });
      parts.push({
        inlineData: {
          mimeType: params.dashboardEndMedia.mimeType,
          data: params.dashboardEndMedia.data,
        },
      });
    }

    if (params.audioMedia) {
      parts.push({ text: "--- OPERATOR AUDIO NOTE ---" });
      parts.push({
        inlineData: {
          mimeType: params.audioMedia.mimeType,
          data: params.audioMedia.data,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: cfg.geminiModel,
      contents: [{ role: "user", parts }],
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseJsonSchema: GEMINI_INSPECTION_SCHEMA,
      },
    });

    if (!response.text) {
      throw new Error("Gemini returned an empty response.");
    }

    const parsed = JSON.parse(response.text) as AiInspectionOutput;
    const normalized = normalizeInspectionTotals(parsed, params.depositLamports, params.tariff);
    return { report: normalized, modelUsed: cfg.geminiModel, usedMock: false };
  } catch (err) {
    if (!cfg.allowAiMockFallback) {
      throw err;
    }
    console.warn("[aiInspector] Gemini inspection failed, falling back to local mock:", (err as Error).message);
    return {
      report: buildFallbackInspection({
        depositLamports: params.depositLamports,
        tariff: params.tariff,
        odometerStart: params.odometerStart,
        fuelStartPct: params.fuelStartPct,
        notes: params.notes,
        mockScenario: params.mockScenario,
      }),
      modelUsed: "deterministic-local-fallback",
      usedMock: true,
    };
  }
}
