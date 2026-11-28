"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { CaptureGrid } from "@/features/inspections/capture-grid";
import { useInspection } from "@/features/inspections/inspection-store";
import { demoRental, demoTelemetry, demoVehicle } from "@/features/dashboard/dashboard-data";

export function CheckoutFlow() {
  const {
    checkout,
    baselineHash,
    telemetry,
    finalizeCheckout,
  } = useInspection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const captured = checkout.filter((capture) => capture.dataUrl).length;
  const complete = captured === 5;

  async function closeBaseline() {
    setBusy(true);
    setError(null);
    try {
      await finalizeCheckout();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo generar el hash");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        index="02 / Check-Out"
        title="Línea base T0"
        lede={`${demoVehicle.model} · ${demoVehicle.plate}. Cinco vistas guiadas antes de entregar el vehículo a ${demoRental.driver}.`}
        note={`${demoRental.id} · ${demoRental.deposit} ${demoRental.currency}`}
      />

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
              <output className="readout mono">
                {telemetry.odometerStart.toLocaleString("es-AR")} km
              </output>
            </div>
            <div className="field">
              <span className="label">Combustible T0</span>
              <output className="readout mono">{telemetry.fuelStartPct}%</output>
            </div>
          </div>
          <p className="field-hint">
            Valores de la documentación funcional. No se editan en la demo.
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
            <strong className="mono">{demoRental.chainStatus}</strong>
          </div>
          <button
            type="button"
            className="btn btn-primary state-cta"
            onClick={closeBaseline}
            disabled={!complete || busy}
          >
            {busy ? "Generando hash…" : baselineHash ? "Regenerar línea base" : "Cerrar línea base T0"}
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
              Hash SHA-256 local. No constituye una transacción de Solana.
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
        <span className="mono">demoTelemetry · {demoTelemetry.odometerStart} → {demoTelemetry.odometerEnd} km</span>
      </footer>
    </div>
  );
}
