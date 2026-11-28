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
import { lamportsToSol } from "@/services/veritally-api";

export function CheckinFlow() {
  const {
    checkout,
    checkin,
    telemetry,
    setTelemetry,
    note,
    setNote,
    findings,
    setFindingState,
    baselineHash,
    analysisDone,
    ocrDone,
    actHash,
    activeRental,
    analyzeCheckin,
    settleRental,
  } = useInspection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finding = findings[0] ?? null;
  const checkoutCaptured = checkout.filter((capture) => capture.dataUrl).length;
  const checkinCaptured = checkin.filter((capture) => capture.dataUrl).length;
  const distance = telemetry.odometerEnd !== null && telemetry.odometerStart !== null ? telemetry.odometerEnd - telemetry.odometerStart : null;
  const fuelDelta = telemetry.fuelEndPct !== null && telemetry.fuelStartPct !== null ? telemetry.fuelEndPct - telemetry.fuelStartPct : null;
  const retained = findings
    .filter((item) => item.state === "aprobado")
    .reduce((total, item) => total + item.estimated_cost_lamports, 0);
  const refund = (activeRental?.depositLamports ?? 0) - retained;
  const canAnalyze = checkinCaptured === CAPTURE_KEYS.length && Boolean(activeRental);
  const canIssue = analysisDone && findings.every((item) => item.state !== "propuesto") && Boolean(baselineHash);

  async function issueAct() {
    setBusy(true);
    setError(null);
    try {
      await settleRental();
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
        lede={activeRental ? `Comparación T0 vs T1 de ${activeRental.vehicle} · ${activeRental.plate}. La retención depende de validación humana.` : "Seleccioná o creá un alquiler antes de iniciar la devolución."}
        note={activeRental ? `${activeRental.id} · estado ${activeRental.status}` : "Sin alquiler seleccionado"}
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
            onClick={() => { setBusy(true); setError(null); void analyzeCheckin().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "No se pudo analizar la devolución.")).finally(() => setBusy(false)); }}
            disabled={!canAnalyze || busy || analysisDone}
          >
            {busy ? "Analizando evidencia…" : analysisDone ? "Análisis completado" : "Analizar Check-In"}
          </button>
        </div>

        <div className="compare-grid">
            <div>
              <p className="label">Odómetro</p>
              <div className="compare-shot readout mono">
                {telemetry.odometerStart?.toLocaleString("es-AR") ?? "—"} → {telemetry.odometerEnd?.toLocaleString("es-AR") ?? "—"} km
              </div>
              <input className="readout mono" aria-label="Odómetro final, editable" type="number" min="0" value={telemetry.odometerEnd ?? ""} onChange={(event) => setTelemetry("odometerEnd", event.target.value === "" ? null : Number(event.target.value))} placeholder="Ingresar lectura final" />
              <p className="compare-label">
                <span>T0</span>
                <span>T1</span>
              </p>
            </div>
            <div>
              <p className="label">Combustible</p>
              <div className="compare-shot readout mono">
                {telemetry.fuelStartPct ?? "—"}% → {telemetry.fuelEndPct ?? "—"}%
              </div>
              <input className="readout mono" aria-label="Combustible final porcentual, editable" type="number" min="0" max="100" value={telemetry.fuelEndPct ?? ""} onChange={(event) => setTelemetry("fuelEndPct", event.target.value === "" ? null : Number(event.target.value))} placeholder="Ingresar porcentaje final" />
              <p className="compare-label">
              <span>Δ {fuelDelta ?? "—"}%</span>
              <span>recorrido {distance ?? "—"} km</span>
              </p>
            </div>
        </div>
        {!ocrDone && (
          <p className="processing" role="status">
            <ScanLine size={15} strokeWidth={1.8} aria-hidden="true" />
            La lectura del tablero puede corregirse manualmente antes de liquidar.
          </p>
        )}

        <div className="action-row">
          <span className="field-hint">Confianza del modelo: <span className="mono">{telemetry.confidence ?? "—"}</span>{activeRental?.inspection?.used_mock ? " · motor alternativo del servicio" : ""}</span>
        </div>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Daños detectados</p>
            <h2 className="panel-title">Tarifario aplicable</h2>
          </div>
          <span className="tag tag-warning mono">{activeRental ? "Tarifario del alquiler" : "Sin alquiler"}</span>
        </div>

        {findings.length === 0 ? <p className="processing">El análisis no detectó daños tarifables.</p> : findings.map((finding) => <div className={finding.state === "rechazado" ? "finding-row rejected" : "finding-row"} key={finding.id}>
          <div>
            <strong>{finding.zoneLabel}</strong>
            <small className="mono">
              {finding.zone} · {finding.damage_type} · {finding.matched_tariff_code ?? "Sin coincidencia tarifaria"}
            </small>
            <small>Confianza {finding.confidence}</small>
          </div>
          <span className="finding-amount mono">{lamportsToSol(finding.estimated_cost_lamports)} SOL</span>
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
        </div>)}

        <div className="tariff-list">
          {(activeRental?.tariff ?? []).map((item) => (
            <div className="tariff-row" key={item.code}>
              <div>
                <strong>{item.label}</strong>
                <small className="mono">{item.code}</small>
              </div>
              <span className="mono">{lamportsToSol(item.cost_lamports)} SOL</span>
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
          <strong className="mono">{lamportsToSol(activeRental?.depositLamports ?? 0)} SOL</strong>
        </div>
        <div className="financial-line">
          <span>Retención {finding?.state === "aprobado" ? "aprobada" : "propuesta"}</span>
          <strong className="retained mono">{lamportsToSol(retained)} SOL</strong>
        </div>
        <div className="financial-line">
          <span>Reembolso estimado</span>
          <strong className="refund mono">{lamportsToSol(refund)} SOL</strong>
        </div>
        <p className="field-hint">
          {findings.length === 0 ? "Sin daños tarifables; el cierre devuelve el depósito completo." : findings.some((item) => item.state === "propuesto") ? "Revisá y confirmá cada hallazgo antes de liquidar." : "El dictamen humano define la retención final."}
        </p>

        <button
          type="button"
          className="btn btn-primary state-cta"
          onClick={issueAct}
          disabled={!canIssue || busy}
        >
          {busy ? "Liquidando en Devnet…" : actHash ? "Liquidación confirmada" : "Confirmar y liquidar en Devnet"}
          {!busy && <FileCheck2 size={15} strokeWidth={1.8} aria-hidden="true" />}
        </button>

        {actHash && (
          <>
            <p className="hash-line mono">
              {actHash.slice(0, 16)}…{actHash.slice(-12)}
            </p>
            <p className="result-note">
              <Check size={13} aria-hidden="true" />
              Acta hasheada y liquidada por el backend.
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
        <span className="mono">{activeRental?.settlement?.explorer_url ? <a href={activeRental.settlement.explorer_url} target="_blank" rel="noreferrer">Ver transacción de liquidación</a> : "Esperando liquidación"}</span>
      </footer>
    </div>
  );
}

