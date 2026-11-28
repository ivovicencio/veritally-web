import { createHash } from "node:crypto";

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
  }
  return value;
}

export function canonicalJson(value) {
  return JSON.stringify(sortKeys(value));
}

export function sha256Hex(value) {
  return createHash("sha256").update(typeof value === "string" ? value : canonicalJson(value)).digest("hex");
}

export function imagePart(value) {
  if (typeof value !== "string" || !value.trim()) throw new Error("La evidencia debe ser una cadena Base64 o data URL.");
  const dataUrl = value.match(/^data:(image\/[A-Za-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (dataUrl) return { mimeType: dataUrl[1], data: dataUrl[2].replace(/\s/g, "") };
  if (/^https?:\/\//i.test(value)) throw new Error("Para evitar solicitar URLs internas o privadas, enviá las fotos como data URL o Base64.");
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(value)) throw new Error("La evidencia Base64 no tiene un formato válido.");
  return { mimeType: "image/jpeg", data: value.replace(/\s/g, "") };
}

export function audioPart(value) {
  if (!value || typeof value.data !== "string") throw new Error("El audio debe incluir data Base64.");
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(value.data)) throw new Error("El audio Base64 no tiene un formato válido.");
  return { mimeType: value.mime_type ?? "audio/webm", data: value.data.replace(/\s/g, "") };
}
