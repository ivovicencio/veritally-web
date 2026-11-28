import { config } from "./config.mjs";
import { imagePart, audioPart } from "./canonical.mjs";

const resultSchema = {
  type: "OBJECT",
  properties: {
    odometer_end: { type: "NUMBER", nullable: true },
    fuel_end_pct: { type: "NUMBER", nullable: true },
    confidence_score: { type: "NUMBER" },
    damages_detected: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          zone: { type: "STRING" },
          damage_type: { type: "STRING" },
          description: { type: "STRING" },
          matched_tariff_code: { type: "STRING", nullable: true },
          confidence: { type: "NUMBER" },
        },
        required: ["zone", "damage_type", "description", "matched_tariff_code", "confidence"],
      },
    },
    summary: { type: "STRING" },
  },
  required: ["odometer_end", "fuel_end_pct", "confidence_score", "damages_detected", "summary"],
};

export async function analyzeRental(rental, input) {
  if (!config.geminiApiKey) {
    const error = new Error("GEMINI_API_KEY no está configurada en .env.local.");
    error.statusCode = 503;
    error.code = "AI_NOT_CONFIGURED";
    throw error;
  }

  const parts = [{ text: [
    "Compará evidencia de Check-Out (T0) con Check-In (T1) del mismo vehículo.",
    "Las imágenes T0 se envían primero en su orden original; después las T1; por último la foto del tablero final si existe.",
    "Informá solo daños nuevos atribuibles al intervalo. No infieras daños por oclusión o diferencias de iluminación.",
    "Usá matched_tariff_code solo si coincide exactamente con una tarifa provista; si no coincide, devolvé null.",
    "Leé odómetro y combustible final solo cuando sean visibles; de lo contrario devolvé null.",
    `Tarifario: ${JSON.stringify(rental.tariff)}.`,
    `Notas: ${input.voice_or_text_notes ?? "Sin notas."}`,
    "La confianza debe ser un número entre 0 y 1.",
  ].join("\n") }];

  for (const photo of rental.checkout_photos ?? []) parts.push({ inline_data: imagePart(photo) });
  for (const photo of input.checkin_photos ?? []) parts.push({ inline_data: imagePart(photo) });
  if (input.dashboard_photo_end) parts.push({ inline_data: imagePart(input.dashboard_photo_end) });
  if (input.voice_or_text_audio_base64) parts.push({ inline_data: audioPart(input.voice_or_text_audio_base64) });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`;
  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.geminiApiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: resultSchema },
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    const error = new Error("No se pudo conectar con Gemini para analizar la inspección.");
    error.statusCode = 502;
    error.code = "AI_UPSTREAM_UNAVAILABLE";
    throw error;
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error?.message ?? `Gemini respondió HTTP ${response.status}.`);
    error.statusCode = 502;
    error.code = "AI_UPSTREAM_ERROR";
    throw error;
  }

  const text = result.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text;
  if (!text) {
    const error = new Error("Gemini no devolvió un resultado estructurado.");
    error.statusCode = 502;
    error.code = "AI_INVALID_RESPONSE";
    throw error;
  }

  let parsed;
  try { parsed = JSON.parse(text); }
  catch {
    const error = new Error("Gemini devolvió JSON inválido.");
    error.statusCode = 502;
    error.code = "AI_INVALID_RESPONSE";
    throw error;
  }
  return { ...parsed, model_used: config.geminiModel, used_mock: false };
}
