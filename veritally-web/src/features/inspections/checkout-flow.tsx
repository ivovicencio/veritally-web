"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { CaptureGrid } from "@/features/inspections/capture-grid";
import { CHECKOUT_TEMPLATES, DEFAULT_CHECKOUT_TEMPLATE } from "@/features/inspections/checkout-template";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { solToLamports } from "@/services/veritally-api";

export function CheckoutFlow() {
  const {
    checkout,
    baselineHash,
    telemetry,
    setTelemetry,
    createCheckout,
    activeRental,
    resetCheckout,
    hydrated,
  } = useInspection();
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templateIndex, setTemplateIndex] = useState(0);
  const [rentalId, setRentalId] = useState("");
  const [unitName, setUnitName] = useState(DEFAULT_CHECKOUT_TEMPLATE.unitName);
  const [plate, setPlate] = useState(DEFAULT_CHECKOUT_TEMPLATE.plate);
  const [category, setCategory] = useState(DEFAULT_CHECKOUT_TEMPLATE.category);
  const [landlordPubkey, setLandlordPubkey] = useState(DEFAULT_CHECKOUT_TEMPLATE.landlordPubkey);
  const [depositSol, setDepositSol] = useState(DEFAULT_CHECKOUT_TEMPLATE.depositSol);
  const [tariffCode, setTariffCode] = useState(DEFAULT_CHECKOUT_TEMPLATE.tariffCode);
  const [tariffLabel, setTariffLabel] = useState(DEFAULT_CHECKOUT_TEMPLATE.tariffLabel.en);
  const [tariffSol, setTariffSol] = useState(DEFAULT_CHECKOUT_TEMPLATE.tariffSol);
  const templateApplied = useRef(false);

  // Completa la telemetría T0 con los valores de ejemplo solo en el primer
  // Check-Out de una sesión vacía; si ya hay datos reales, no los pisa.
  useEffect(() => {
    if (!hydrated || templateApplied.current) return;
    templateApplied.current = true;
    if (baselineHash || telemetry.odometerStart !== null || telemetry.fuelStartPct !== null) return;
    setTelemetry("odometerStart", DEFAULT_CHECKOUT_TEMPLATE.odometerStart);
    setTelemetry("fuelStartPct", DEFAULT_CHECKOUT_TEMPLATE.fuelStartPct);
  }, [hydrated, baselineHash, telemetry.odometerStart, telemetry.fuelStartPct, setTelemetry]);

  function applyTemplate(step: number) {
    const nextIndex = (templateIndex + step + CHECKOUT_TEMPLATES.length) % CHECKOUT_TEMPLATES.length;
    const template = CHECKOUT_TEMPLATES[nextIndex];
    setTemplateIndex(nextIndex);
    setRentalId("");
    setUnitName(template.unitName);
    setPlate(template.plate);
    setCategory(template.category);
    setLandlordPubkey(template.landlordPubkey);
    setDepositSol(template.depositSol);
    setTariffCode(template.tariffCode);
    setTariffLabel(template.tariffLabel[lang]);
    setTariffSol(template.tariffSol);
    setTelemetry("odometerStart", template.odometerStart);
    setTelemetry("fuelStartPct", template.fuelStartPct);
    setError(null);
  }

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
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(finalRentalId)) throw new Error(t("The ID must be up to 32 ASCII characters, without spaces.", "El ID debe tener hasta 32 caracteres ASCII, sin espacios."));
      if (!landlordPubkey.trim()) throw new Error(t("Enter the landlord company public key.", "Ingresá la clave pública de la empresa arrendadora."));
      const deposit = Number(depositSol);
      const tariffCost = Number(tariffSol);
      if (!Number.isFinite(deposit) || deposit <= 0) throw new Error(t("Enter a deposit in SOL greater than zero.", "Ingresá un depósito en SOL mayor a cero."));
      if (!tariffCode.trim() || !tariffLabel.trim() || !Number.isFinite(tariffCost) || tariffCost < 0) throw new Error(t("Complete the tariff concept and amount.", "Completá el concepto y el monto del tarifario."));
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
      setError(cause instanceof Error ? cause.message : t("Could not register the Check-Out.", "No se pudo registrar el Check-Out."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        index="02 / Check-Out"
        title={t("T0 baseline", "Línea base T0")}
        lede={t(
          "Register a unit, the deposit, the tariff and the five evidence shots to open a rental on Solana Devnet.",
          "Registrá una unidad, el depósito, el tarifario y las cinco evidencias para abrir un alquiler en Solana Devnet.",
        )}
        note={activeRental ? `${activeRental.id} · ${activeRental.status}` : t("New rental", "Nuevo alquiler")}
      />

      <form id="checkout-submit" className="panel panel-pad" onSubmit={closeBaseline}>
        <div className="panel-head">
          <div>
            <p className="label">{t("Rental contract", "Contrato de alquiler")}</p>
            <h2 className="panel-title">{t("Unit and escrow details", "Datos de la unidad y escrow")}</h2>
          </div>
          <div className="capture-actions">
            {baselineHash && (
              <button
                type="button"
                className="mini-button"
                onClick={() => {
                  resetCheckout();
                  setRentalId("");
                  setTemplateIndex(0);
                  applyTemplate(0);
                }}
              >
                <Sparkles size={12} aria-hidden="true" />
                {t("New Check-Out", "Nuevo Check-Out")}
              </button>
            )}
            <button type="button" className="mini-button" onClick={() => applyTemplate(1)} title={t("Load another sample data set", "Cargar otro conjunto de datos de ejemplo")}>
              <Sparkles size={12} aria-hidden="true" />
              {t("Sample data", "Datos de ejemplo")}
            </button>
          </div>
        </div>
        <div className="field-grid">
          <div className="field"><label htmlFor="rental-id">{t("Rental ID", "ID del alquiler")}</label><input id="rental-id" maxLength={32} pattern="[A-Za-z0-9_-]+" value={rentalId} onChange={(event) => setRentalId(event.target.value)} placeholder={t("Generated automatically", "Se genera automáticamente")} /></div>
          <div className="field"><label htmlFor="unit-name">{t("Unit / model", "Unidad / modelo")}</label><input id="unit-name" required value={unitName} onChange={(event) => setUnitName(event.target.value)} placeholder="Toyota Hilux 4x4" /></div>
          <div className="field"><label htmlFor="plate">{t("Plate or serial", "Patente o serie")}</label><input id="plate" required value={plate} onChange={(event) => setPlate(event.target.value)} /></div>
          <div className="field"><label htmlFor="category">{t("Category", "Categoría")}</label><input id="category" value={category} onChange={(event) => setCategory(event.target.value)} /></div>
          <div className="field"><label htmlFor="landlord">{t("Landlord public key", "Clave pública arrendadora")}</label><input id="landlord" required autoComplete="off" value={landlordPubkey} onChange={(event) => setLandlordPubkey(event.target.value)} /></div>
          <div className="field"><label htmlFor="deposit">{t("Deposit (SOL)", "Depósito (SOL)")}</label><input id="deposit" required type="number" min="0.000000001" step="0.000000001" value={depositSol} onChange={(event) => setDepositSol(event.target.value)} /></div>
          <div className="field"><label htmlFor="tariff-code">{t("Tariff code", "Código tarifario")}</label><input id="tariff-code" required value={tariffCode} onChange={(event) => setTariffCode(event.target.value)} /></div>
          <div className="field"><label htmlFor="tariff-label">{t("Damage concept", "Concepto de daño")}</label><input id="tariff-label" required value={tariffLabel} onChange={(event) => setTariffLabel(event.target.value)} /></div>
          <div className="field"><label htmlFor="tariff-cost">{t("Tariff cost (SOL)", "Costo tarifario (SOL)")}</label><input id="tariff-cost" required type="number" min="0" step="0.000000001" value={tariffSol} onChange={(event) => setTariffSol(event.target.value)} /></div>
        </div>
        <p className="field-hint">{t("The preloaded data is sample data and you can edit it. The backend creates the gasless escrow; the public key field never asks for private keys.", "Los datos precargados son de ejemplo y podés editarlos. El backend crea el escrow gasless y el campo de clave pública no solicita claves privadas.")}</p>
      </form>

      <div className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">{t("Guided captures", "Capturas guiadas")}</p>
            <h2 className="panel-title">{t("Departure record", "Registro de salida")}</h2>
          </div>
          <span className={complete ? "tag tag-success mono" : "tag tag-warning mono"}>
            {complete ? t("Ready to close", "Listo para cerrar") : t("Pending", "Pendiente")}
          </span>
        </div>
        <CaptureGrid phase="checkout" />
      </div>

      <div className="case-grid">
        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">{t("Initial reading", "Lectura inicial")}</p>
              <h2 className="panel-title">{t("Odometer and fuel", "Odómetro y combustible")}</h2>
            </div>
          </div>
          <div className="field-grid">
            <div className="field">
              <span className="label">{t("Odometer T0", "Odómetro T0")}</span>
              <input className="readout mono" aria-label={t("Initial odometer", "Odómetro inicial")} type="number" min="0" value={telemetry.odometerStart ?? ""} onChange={(event) => setTelemetry("odometerStart", event.target.value === "" ? null : Number(event.target.value))} placeholder={t("Pending reading", "Pendiente de lectura")} />
            </div>
            <div className="field">
              <span className="label">{t("Fuel T0", "Combustible T0")}</span>
              <input className="readout mono" aria-label={t("Initial fuel percentage", "Combustible inicial porcentual")} type="number" min="0" max="100" value={telemetry.fuelStartPct ?? ""} onChange={(event) => setTelemetry("fuelStartPct", event.target.value === "" ? null : Number(event.target.value))} placeholder={t("Pending reading", "Pendiente de lectura")} />
            </div>
          </div>
          <p className="field-hint">
            {t("The reading is returned when the backend processes the dashboard photo.", "La lectura se devuelve cuando el backend procesa la foto del tablero.")}
          </p>
        </div>

        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">{t("Closing", "Cierre")}</p>
              <h2 className="panel-title">{t("Hash and status", "Hash y estado")}</h2>
            </div>
            <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="hash-line mono">
            {baselineHash ? `${baselineHash.slice(0, 16)}…${baselineHash.slice(-12)}` : t("No hash generated", "Sin hash generado")}
          </p>
          <div className="financial-line">
            <span>{t("Rental status", "Estado del alquiler")}</span>
            <strong className="mono">{activeRental?.status ?? t("No rental created", "Sin alquiler creado")}</strong>
          </div>
          <button
            type="submit"
            className="btn btn-primary state-cta"
            form="checkout-submit"
            disabled={!complete || busy || Boolean(baselineHash)}
          >
            {busy ? t("Sending to backend…", "Enviando al backend…") : baselineHash ? t("Check-Out registered", "Check-Out registrado") : t("Create escrow and register Check-Out", "Crear escrow y registrar Check-Out")}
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
              {t("Check-Out confirmed by backend. Hash:", "Check-Out confirmado por backend. Hash:")} {baselineHash.slice(0, 20)}…
            </p>
          )}
        </div>
      </div>

      <div className="action-row">
        <Link className="btn" href="/">
          {t("Back to overview", "Volver al resumen")}
        </Link>
        {baselineHash ? (
          <Link className="btn btn-primary" href="/checkin">
            {t("Continue to Check-In", "Continuar al Check-In")}
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        ) : (
          <span className="btn is-disabled" aria-disabled="true">
            {t("Continue to Check-In", "Continuar al Check-In")}
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </span>
        )}
      </div>

      <footer className="page-footer">
        <span>VeriTally · Check-Out</span>
        <span className="mono">{activeRental?.explorerUrl ? <a href={activeRental.explorerUrl} target="_blank" rel="noreferrer">{t("View Check-Out transaction", "Ver transacción Check-Out")}</a> : t("No transaction", "Sin transacción")}</span>
      </footer>
    </div>
  );
}
