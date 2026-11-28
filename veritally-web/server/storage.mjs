import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "./config.mjs";

function rentalFile(rentalId) {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(rentalId)) return null;
  return path.join(config.dataDir, "rentals", `${rentalId}.json`);
}

export async function getRental(rentalId) {
  const file = rentalFile(rentalId);
  if (!file) return null;
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

export async function saveRental(rental) {
  const file = rentalFile(rental.id);
  if (!file) throw new Error("ID de alquiler inválido.");
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(rental), { encoding: "utf8", flag: "wx" });
  await fs.rename(temporary, file);
}

export async function saveBundle(rentalId, bundle) {
  const file = rentalFile(rentalId);
  if (!file) throw new Error("ID de alquiler inválido.");
  const bundleDir = path.join(config.dataDir, "bundles");
  await fs.mkdir(bundleDir, { recursive: true });
  const destination = path.join(bundleDir, `${rentalId}_settled.json`);
  const temporary = `${destination}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(bundle), { encoding: "utf8", flag: "wx" });
  await fs.rename(temporary, destination);
  return destination;
}

export async function getBundle(rentalId) {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(rentalId)) return null;
  try {
    const file = path.join(config.dataDir, "bundles", `${rentalId}_settled.json`);
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
