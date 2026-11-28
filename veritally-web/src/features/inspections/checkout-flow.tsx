"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { CaptureGrid } from "@/features/inspections/capture-grid";
import { useInspection } from "@/features/inspections/inspection-store";
import { solToLamports } from "@/services/veritally-api";

export function CheckoutFlow() {
  const {
    checkout,
    baselineHash,
    telemetry,
    setTelemetry,
    createCheckout,
    activeRental,
  } = useInspection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rentalId, setRentalId] = useState("");
  const [unitName, setUnitName] = useState("");
  const [plate, setPlate] = useState("");
  const [category, setCategory] = useState("");
  const [landlordPubkey, setLandlordPubkey] = useState("");
  const [depositSol, setDepositSol] = useState("");
  const [tariffCode, setTariffCode] = useState("");
  const [tariffLabel, setTariffLabel] = useState("");
  const [tariffSol, setTariffSol] = useState("");

  const captured = checkout.filter((capture) => capture.dataUrl).length;
  const complete = captured === 5;

  async function closeBaseline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const exterior = checkout.filter((capture) => capture.key !== "dashboard").flatMap((capture) => capture.dataUrl ? [capture.dataUrl] : []);
      const dashboard = checkout.find((capture) => capture.key === "dashboard")?.dataUrl;
      const finalRentalId = rentalId.trim() || `vt-${Date.now().toString(36)}`;
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(finalRentalId)) throw new Error("El ID debe tener hasta 32 caracteres ASCII, sin espacios.");
      if (!landlordPubkey.trim()) throw new Error("Ingresá la clave pública de la empresa arrendadora.");
      const deposit = Number(depositSol);
      const tariffCost = Number(tariffSol);
      if (!Number.isFinite(deposit) || deposit <= 0) throw new Error("Ingresá un depósito en SOL mayor a cero.");
      if (!tariffCode.trim() || !tariffLabel.trim() || !Number.isFinite(tariffCost) || tariffCost < 0) throw new Error("Completá el concepto y el monto del tarifario.");
      const response = await createCheckout({
        rental_id: finalRentalId,
        vehicle_meta: { unit_name: unitName.trim(), plate_or_serial: plate.trim(), ...(category.trim() ? { category: category.trim() } : {}) },
        landlord_pubkey: landlordPubkey.trim(),
        deposit_lamports: solToLamports(deposit),
        tariff: [{ code: tariffCode.trim(), label: tariffLabel.trim(), cost_lamports: solToLamports(tariffCost) }],
        checkout_photos: exterior,
        ...(dashboard ? { dashboard_photo_start: dashboard } : {}),
        ...(telemetry.odometerStart !== null ? { odometer_start: telemetry.odometerStart } : {}),
        ...(telemetry.fuelStartPct !== null ? { fuel_start_pct: telemetry.fuelStartPct } : {}),
      });
      setError(null);
      setRentalId(response.rental_id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo registrar el Check-Out.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        index="02 / Check-Out"
        title="Línea base T0"
        lede="Registrá una unidad, el depósito, el tarifario y las cinco evidencias para abrir un alquiler en Solana Devnet."
        note={activeRental ? `${activeRental.id} · ${activeRental.status}` : "Nuevo alquiler"}
      />

      <form id="checkout-submit" className="panel panel-pad" onSubmit={closeBaseline}>
        <div className="panel-head"><div><p className="label">Contrato de alquiler</p><h2 className="panel-title">Datos de la unidad y escrow</h2></div></div>
        <div className="field-grid">
          <div className="field"><label htmlFor="rental-id">ID del alquiler</label><input id="rental-id" maxLength={32} pattern="[A-Za-z0-9_-]+" value={rentalId} onChange={(event) => setRentalId(event.target.value)} placeholder="Se genera automáticamente" /></div>
          <div className="field"><label htmlFor="unit-name">Unidad / modelo</label><input id="unit-name" required value={unitName} onChange={(event) => setUnitName(event.target.value)} placeholder="Toyota Hilux 4x4" /></div>
          <div className="field"><label htmlFor="plate">Patente o serie</label><input id="plate" required value={plate} onChange={(event) => setPlate(event.target.value)} /></div>
          <div className="field"><label htmlFor="category">Categoría</label><input id="category" value={category} onChange={(event) => setCategory(event.target.value)} /></div>
          <div className="field"><label htmlFor="landlord">Clave pública arrendadora</label><input id="landlord" required autoComplete="off" value={landlordPubkey} onChange={(event) => setLandlordPubkey(event.target.value)} /></div>
          <div className="field"><label htmlFor="deposit">Depósito (SOL)</label><input id="deposit" required type="number" min="0.000000001" step="0.000000001" value={depositSol} onChange={(event) => setDepositSol(event.target.value)} /></div>
          <div className="field"><label htmlFor="tariff-code">Código tarifario</label><input id="tariff-code" required value={tariffCode} onChange={(event) => setTariffCode(event.target.value)} /></div>
          <div className="field"><label htmlFor="tariff-label">Concepto de daño</label><input id="tariff-label" required value={tariffLabel} onChange={(event) => setTariffLabel(event.target.value)} /></div>
          <div className="field"><label htmlFor="tariff-cost">Costo tarifario (SOL)</label><input id="tariff-cost" required type="number" min="0" step="0.000000001" value={tariffSol} onChange={(event) => setTariffSol(event.target.value)} /></div>
        </div>
        <p className="field-hint">El backend crea el escrow gasless. El campo de clave pública no solicita claves privadas.</p>
      </form>

      <div className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Capturas guiadas</p>
            <h2 className="panel-title">Registro de salida</h2>
          </div>
          <span className={complete ? "tag tag-success mono" : "tag tag-warning mono"}>
            {complete ? "Listo para cerrar" : "Pendiente"}
          </span>
        </div>
        <CaptureGrid phase="checkout" />
      </div>

      <div className="case-grid">
        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Lectura inicial</p>
              <h2 className="panel-title">Odómetro y combustible</h2>
            </div>
          </div>
          <div className="field-grid">
            <div className="field">
              <span className="label">Odómetro T0</span>
              <input className="readout mono" aria-label="Odómetro inicial" type="number" min="0" value={telemetry.odometerStart ?? ""} onChange={(event) => setTelemetry("odometerStart", event.target.value === "" ? null : Number(event.target.value))} placeholder="Pendiente de lectura" />
            </div>
            <div className="field">
              <span className="label">Combustible T0</span>
              <input className="readout mono" aria-label="Combustible inicial porcentual" type="number" min="0" max="100" value={telemetry.fuelStartPct ?? ""} onChange={(event) => setTelemetry("fuelStartPct", event.target.value === "" ? null : Number(event.target.value))} placeholder="Pendiente de lectura" />
            </div>
          </div>
          <p className="field-hint">
            La lectura se devuelve cuando el backend procesa la foto del tablero.
          </p>
        </div>

        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Cierre</p>
              <h2 className="panel-title">Hash y estado</h2>
            </div>
            <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="hash-line mono">
            {baselineHash ? `${baselineHash.slice(0, 16)}…${baselineHash.slice(-12)}` : "Sin hash generado"}
          </p>
          <div className="financial-line">
            <span>Estado del alquiler</span>
            <strong className="mono">{activeRental?.status ?? "Sin alquiler creado"}</strong>
          </div>
          <button
            type="submit"
            className="btn btn-primary state-cta"
            form="checkout-submit"
            disabled={!complete || busy || Boolean(baselineHash)}
          >
            {busy ? "Enviando al backend…" : baselineHash ? "Check-Out registrado" : "Crear escrow y registrar Check-Out"}
            {!busy && <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />}
          </button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {baselineHash && (
            <p className="result-note">
              <Check size={13} aria-hidden="true" />
              Check-Out confirmado por backend. Hash: {baselineHash.slice(0, 20)}…
            </p>
          )}
        </div>
      </div>

      <div className="action-row">
        <Link className="btn" href="/">
          Volver al resumen
        </Link>
        {baselineHash ? (
          <Link className="btn btn-primary" href="/checkin">
            Continuar al Check-In
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        ) : (
          <span className="btn is-disabled" aria-disabled="true">
            Continuar al Check-In
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </span>
        )}
      </div>

      <footer className="page-footer">
        <span>VeriTally · Check-Out</span>
        <span className="mono">{activeRental?.explorerUrl ? <a href={activeRental.explorerUrl} target="_blank" rel="noreferrer">Ver transacción Check-Out</a> : "Sin transacción"}</span>
      </footer>
    </div>
  );
}
