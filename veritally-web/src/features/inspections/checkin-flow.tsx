"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileCheck2,
  ScanLine,
  ShieldCheck,
  X,
} from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { AudioObservation } from "@/features/inspections/audio-observation";
import { CaptureGrid } from "@/features/inspections/capture-grid";
import {
  useInspection,
  CAPTURE_LABELS,
  CAPTURE_KEYS,
} from "@/features/inspections/inspection-store";
import {
  demoRental,
  demoTariff,
  demoTelemetry,
  demoVehicle,
} from "@/features/dashboard/dashboard-data";

export function CheckinFlow() {
  const {
    checkout,
    checkin,
    telemetry,
    note,
    setNote,
    findings,
    setFindingState,
    baselineHash,
    analysisDone,
    setAnalysisDone,
    ocrDone,
    setOcrDone,
    actHash,
    finalizeAct,
  } = useInspection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finding = findings[0];
  const checkoutCaptured = checkout.filter((capture) => capture.dataUrl).length;
  const checkinCaptured = checkin.filter((capture) => capture.dataUrl).length;
  const distance = telemetry.odometerEnd - telemetry.odometerStart;
  const fuelDelta = telemetry.fuelEndPct - telemetry.fuelStartPct;
  const retained = findings
    .filter((item) => item.state === "aprobado")
    .reduce((total, item) => total + item.amount, 0);
  const refund = demoRental.deposit - retained;
  const canAnalyze = ocrDone && checkinCaptured === CAPTURE_KEYS.length;
  const canIssue = analysisDone && finding.state !== "propuesto" && Boolean(baselineHash);

  async function issueAct() {
    setBusy(true);
    setError(null);
    try {
      await finalizeAct();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo generar el acta");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        index="03 / Check-In"
        title="Devolución asistida"
        lede={`Comparación T0 vs T1 de ${demoVehicle.model} · ${demoVehicle.plate}. La retención depende de validación humana.`}
        note={`${demoRental.id} · depósito ${demoRental.deposit} ${demoRental.currency}`}
      />

      <div className="case-grid">
        <section className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Referencia</p>
              <h2 className="panel-title">Línea base T0</h2>
            </div>
            <span className="tag mono">{checkoutCaptured}/5 vistas</span>
          </div>
          <p className="hash-line mono">
            {baselineHash ? `${baselineHash.slice(0, 16)}…${baselineHash.slice(-12)}` : "Sin línea base"}
          </p>
          <ul className="reference-list">
            {CAPTURE_KEYS.map((key) => (
              <li key={key}>
                <StatusDot tone={checkoutCaptured === 5 ? "green" : "yellow"} />
                {CAPTURE_LABELS[key]}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Capturas actuales</p>
              <h2 className="panel-title">Evidencia T1</h2>
            </div>
            <ScanLine size={17} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="field-hint">
            Las cinco vistas guiadas se comparan contra la línea base del Check-Out.
          </p>
          <CaptureGrid phase="checkin" />
        </section>
      </div>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Observación</p>
            <h2 className="panel-title">Novedades declaradas por el operador</h2>
          </div>
        </div>
        <div className="field">
          <label htmlFor="observation">Descripción</label>
          <textarea
            id="observation"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ej.: daño detectado en puerta trasera derecha"
          />
        </div>
        <AudioObservation />
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Comparación y OCR</p>
            <h2 className="panel-title">Telemetría verificada</h2>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => setOcrDone(true)}
            disabled={ocrDone}
          >
            {ocrDone ? "Lectura confirmada" : "Leer tablero (OCR demo)"}
          </button>
        </div>

        {ocrDone ? (
          <div className="compare-grid">
            <div>
              <p className="label">Odómetro</p>
              <div className="compare-shot readout mono">
                {telemetry.odometerStart.toLocaleString("es-AR")} → {telemetry.odometerEnd.toLocaleString("es-AR")} km
              </div>
              <p className="compare-label">
                <span>T0</span>
                <span>T1</span>
              </p>
            </div>
            <div>
              <p className="label">Combustible</p>
              <div className="compare-shot readout mono">
                {telemetry.fuelStartPct}% → {telemetry.fuelEndPct}%
              </div>
              <p className="compare-label">
                <span>Δ {fuelDelta}%</span>
                <span>recorrido {distance} km</span>
              </p>
            </div>
          </div>
        ) : (
          <p className="processing" role="status">
            <ScanLine size={15} strokeWidth={1.8} aria-hidden="true" />
            Falta confirmar la lectura OCR del tablero.
          </p>
        )}

        <div className="action-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAnalysisDone(true)}
            disabled={!canAnalyze || analysisDone}
          >
            {analysisDone ? "Comparación confirmada" : "Confirmar comparación"}
            {!analysisDone && <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />}
          </button>
          <span className="field-hint">
            Confianza del modelo: <span className="mono">{finding.confidence}</span>
          </span>
        </div>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Daños detectados</p>
            <h2 className="panel-title">Tarifario aplicable</h2>
          </div>
          <span className="tag tag-warning mono">{demoRental.tariffId}</span>
        </div>

        <div className={finding.state === "rechazado" ? "finding-row rejected" : "finding-row"}>
          <div>
            <strong>{finding.zoneLabel}</strong>
            <small className="mono">
              {finding.zone} · {finding.type} · {finding.tariffCode}
            </small>
            <small>Confianza {finding.confidence}</small>
          </div>
          <span className="finding-amount mono">{finding.amount} USDC</span>
          <div className="capture-actions">
            <button
              type="button"
              className={finding.state === "aprobado" ? "btn btn-primary" : "btn"}
              onClick={() => setFindingState(finding.id, "aprobado")}
              disabled={finding.state === "aprobado"}
            >
              <Check size={13} aria-hidden="true" />
              Aprobar
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setFindingState(finding.id, "rechazado")}
              disabled={finding.state === "rechazado"}
            >
              <X size={13} aria-hidden="true" />
              Rechazar
            </button>
          </div>
          <span className="finding-state mono">{finding.state}</span>
        </div>

        <div className="tariff-list">
          {demoTariff.map((item) => (
            <div className="tariff-row" key={item.code}>
              <div>
                <strong>{item.label}</strong>
                <small className="mono">{item.code}</small>
              </div>
              <span className="mono">{item.amount} USDC</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel panel-pad" aria-live="polite">
        <div className="panel-head">
          <div>
            <p className="label">Validación humana</p>
            <h2 className="panel-title">Acta y liquidación</h2>
          </div>
          <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>

        <div className="financial-line">
          <span>Depósito inicial</span>
          <strong className="mono">{demoRental.deposit} USDC</strong>
        </div>
        <div className="financial-line">
          <span>Retención {finding.state === "aprobado" ? "aprobada" : "propuesta"}</span>
          <strong className="retained mono">{retained} USDC</strong>
        </div>
        <div className="financial-line">
          <span>Reembolso estimado</span>
          <strong className="refund mono">{refund} USDC</strong>
        </div>
        <p className="field-hint">
          {finding.state === "propuesto"
            ? "El dictamen humano define la retención final."
            : dictamenText(finding.state)}
        </p>

        <button
          type="button"
          className="btn btn-primary state-cta"
          onClick={issueAct}
          disabled={!canIssue || busy}
        >
          {busy ? "Generando acta…" : actHash ? "Regenerar acta" : "Generar acta y hash local"}
          {!busy && <FileCheck2 size={15} strokeWidth={1.8} aria-hidden="true" />}
        </button>

        {actHash && (
          <>
            <p className="hash-line mono">
              {actHash.slice(0, 16)}…{actHash.slice(-12)}
            </p>
            <p className="result-note">
              <Check size={13} aria-hidden="true" />
              Acta lista. El hash es local y no equivale a una transacción.
            </p>
            <div className="action-row">
              <Link className="btn" href="/acts">
                Ver acta
              </Link>
              <Link className="btn btn-primary" href="/settlements">
                Ir a liquidación
                <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="page-footer">
        <span>VeriTally · Check-In</span>
        <span className="mono">{demoTelemetry.confidence} · confianza del hallazgo</span>
      </footer>
    </div>
  );
}

function dictamenText(state: "propuesto" | "aprobado" | "rechazado") {
  if (state === "aprobado") return "Daño aprobado por operador: 80 USDC retenidos.";
  return "Daño rechazado por operador: sin retención sobre este hallazgo.";
}
