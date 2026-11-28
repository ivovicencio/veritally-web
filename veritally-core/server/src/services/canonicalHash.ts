import crypto from "node:crypto";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/**
 * Recursively sorts object keys lexicographically so JSON serialization is
 * 100% deterministic across runs and platforms.
 */
export function sortKeysDeep(value: unknown): JsonValue {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Non-finite numbers are not allowed in canonical JSON.");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sortKeysDeep(item));
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: { [key: string]: JsonValue } = {};
    for (const key of Object.keys(record).sort()) {
      if (record[key] !== undefined) {
        sorted[key] = sortKeysDeep(record[key]);
      }
    }
    return sorted;
  }
  throw new Error(`Unsupported value type in canonical JSON: ${typeof value}`);
}

export function canonicalizeJson(payload: unknown): string {
  return JSON.stringify(sortKeysDeep(payload));
}

export interface CanonicalHashResult {
  canonicalJson: string;
  hashHex: string;
  hashBytes: number[]; // Exact 32-byte array for Anchor `[u8; 32]`
  hashBuffer: Buffer;
}

export function computeCanonicalSha256(payload: unknown): CanonicalHashResult {
  const canonicalJson = canonicalizeJson(payload);
  const hashBuffer = crypto.createHash("sha256").update(canonicalJson, "utf8").digest();
  return {
    canonicalJson,
    hashHex: hashBuffer.toString("hex"),
    hashBytes: Array.from(hashBuffer),
    hashBuffer,
  };
}

export function sha256Buffer(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}
