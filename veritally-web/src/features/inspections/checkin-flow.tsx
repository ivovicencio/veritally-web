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
  FINDING_STATE_LABELS,
} from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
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
  const { lang, t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finding = findings[0] ?? null;
  const checkoutCaptured = checkout.filter((capture) => capture.dataUrl).length;
  const baselineHashHex = baselineHash || activeRental?.checkoutHash || null;
  const checkoutEvidenceCount = checkoutCaptured || (baselineHashHex ? CAPTURE_KEYS.length : 0);
  const checkinCaptured = checkin.filter((capture) => capture.dataUrl).length;
  const distance = telemetry.odometerEnd !== null && telemetry.odometerStart !== null ? telemetry.odometerEnd - telemetry.odometerStart : null;
  const fuelDelta = telemetry.fuelEndPct !== null && telemetry.fuelStartPct !== null ? telemetry.fuelEndPct - telemetry.fuelStartPct : null;
  const retained = findings
    .filter((item) => item.state === "aprobado")
    .reduce((total, item) => total + item.estimated_cost_lamports, 0);
  const refund = (activeRental?.depositLamports ?? 0) - retained;
  const canAnalyze = checkinCaptured === CAPTURE_KEYS.length && Boolean(activeRental);
  const canIssue = analysisDone && findings.every((item) => item.state !== "propuesto") && Boolean(baselineHashHex);

  async function issueAct() {
    setBusy(true);
    setError(null);
    try {
      await settleRental();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Could not generate the act.", "No se pudo generar el acta."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        index="03 / Check-In"
        title={t("Assisted return", "Devolución asistida")}
        lede={activeRental ? t(`T0 vs T1 comparison for ${activeRental.vehicle} · ${activeRental.plate}. Retention depends on human validation.`, `Comparación T0 vs T1 de ${activeRental.vehicle} · ${activeRental.plate}. La retención depende de validación humana.`) : t("Select or create a rental before starting the return.", "Seleccioná o creá un alquiler antes de iniciar la devolución.")}
        note={activeRental ? `${activeRental.id} · ${t("status", "estado")} ${activeRental.status}` : t("No rental selected", "Sin alquiler seleccionado")}
      />

      <div className="case-grid">
        <section className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">{t("Reference", "Referencia")}</p>
              <h2 className="panel-title">{t("T0 baseline", "Línea base T0")}</h2>
            </div>
            <span className="tag mono">{checkoutEvidenceCount}/5 {t("views", "vistas")}</span>
          </div>
          <p className="hash-line mono">
            {baselineHashHex ? `${baselineHashHex.slice(0, 16)}…${baselineHashHex.slice(-12)}` : t("No baseline", "Sin línea base")}
          </p>
          <ul className="reference-list">
            {CAPTURE_KEYS.map((key) => (
              <li key={key}>
                <StatusDot tone={checkoutEvidenceCount === 5 ? "green" : "yellow"} />
                {CAPTURE_LABELS[key][lang]}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">{t("Current captures", "Capturas actuales")}</p>
              <h2 className="panel-title">{t("T1 evidence", "Evidencia T1")}</h2>
            </div>
            <ScanLine size={17} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="field-hint">
            {t("The five guided views are compared against the Check-Out baseline.", "Las cinco vistas guiadas se comparan contra la línea base del Check-Out.")}
          </p>
          <CaptureGrid phase="checkin" />
        </section>
      </div>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">{t("Observation", "Observación")}</p>
            <h2 className="panel-title">{t("Issues reported by the operator", "Novedades declaradas por el operador")}</h2>
          </div>
        </div>
        <div className="field">
          <label htmlFor="observation">{t("Description", "Descripción")}</label>
          <textarea
            id="observation"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("E.g.: damage found on the rear right door", "Ej.: daño detectado en puerta trasera derecha")}
          />
        </div>
        <AudioObservation />
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">{t("Comparison and OCR", "Comparación y OCR")}</p>
            <h2 className="panel-title">{t("Verified telemetry", "Telemetría verificada")}</h2>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => { setBusy(true); setError(null); void analyzeCheckin().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : t("Could not analyze the return.", "No se pudo analizar la devolución."))).finally(() => setBusy(false)); }}
            disabled={!canAnalyze || busy || analysisDone}
          >
            {busy ? t("Analyzing evidence…", "Analizando evidencia…") : analysisDone ? t("Analysis complete", "Análisis completado") : t("Analyze Check-In", "Analizar Check-In")}
          </button>
        </div>

        <div className="compare-grid">
            <div>
              <p className="label">{t("Odometer", "Odómetro")}</p>
              <div className="compare-shot readout mono">
                {telemetry.odometerStart?.toLocaleString(lang === "es" ? "es-AR" : "en-US") ?? "—"} → {telemetry.odometerEnd?.toLocaleString(lang === "es" ? "es-AR" : "en-US") ?? "—"} km
              </div>
              <input className="readout mono" aria-label={t("Final odometer, editable", "Odómetro final, editable")} type="number" min="0" value={telemetry.odometerEnd ?? ""} onChange={(event) => setTelemetry("odometerEnd", event.target.value === "" ? null : Number(event.target.value))} placeholder={t("Enter final reading", "Ingresar lectura final")} />
              <p className="compare-label">
                <span>T0</span>
                <span>T1</span>
              </p>
            </div>
            <div>
              <p className="label">{t("Fuel", "Combustible")}</p>
              <div className="compare-shot readout mono">
                {telemetry.fuelStartPct ?? "—"}% → {telemetry.fuelEndPct ?? "—"}%
              </div>
              <input className="readout mono" aria-label={t("Final fuel percentage, editable", "Combustible final porcentual, editable")} type="number" min="0" max="100" value={telemetry.fuelEndPct ?? ""} onChange={(event) => setTelemetry("fuelEndPct", event.target.value === "" ? null : Number(event.target.value))} placeholder={t("Enter final percentage", "Ingresar porcentaje final")} />
              <p className="compare-label">
              <span>Δ {fuelDelta ?? "—"}%</span>
              <span>{t("distance", "recorrido")} {distance ?? "—"} km</span>
              </p>
            </div>
        </div>
        {!ocrDone && (
          <p className="processing" role="status">
            <ScanLine size={15} strokeWidth={1.8} aria-hidden="true" />
            {t("The dashboard reading can be corrected manually before settling.", "La lectura del tablero puede corregirse manualmente antes de liquidar.")}
          </p>
        )}

        <div className="action-row">
          <span className="field-hint">{t("Model confidence:", "Confianza del modelo:")} <span className="mono">{telemetry.confidence ?? "—"}</span>{activeRental?.inspection?.used_mock ? t(" · service fallback engine", " · motor alternativo del servicio") : ""}</span>
        </div>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">{t("Detected damages", "Daños detectados")}</p>
            <h2 className="panel-title">{t("Applicable tariff", "Tarifario aplicable")}</h2>
          </div>
          <span className="tag tag-warning mono">{activeRental ? t("Rental tariff", "Tarifario del alquiler") : t("No rental", "Sin alquiler")}</span>
        </div>

        {findings.length === 0 ? <p className="processing">{t("The analysis found no billable damages.", "El análisis no detectó daños tarifables.")}</p> : findings.map((finding) => <div className={finding.state === "rechazado" ? "finding-row rejected" : "finding-row"} key={finding.id}>
          <div>
            <strong>{finding.zoneLabel}</strong>
            <small className="mono">
              {finding.zone} · {finding.damage_type} · {finding.matched_tariff_code ?? t("No tariff match", "Sin coincidencia tarifaria")}
            </small>
            <small>{t("Confidence", "Confianza")} {finding.confidence}</small>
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
              {t("Approve", "Aprobar")}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setFindingState(finding.id, "rechazado")}
              disabled={finding.state === "rechazado"}
            >
              <X size={13} aria-hidden="true" />
              {t("Reject", "Rechazar")}
            </button>
          </div>
          <span className="finding-state mono">{FINDING_STATE_LABELS[finding.state][lang]}</span>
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
            <p className="label">{t("Human validation", "Validación humana")}</p>
            <h2 className="panel-title">{t("Act and settlement", "Acta y liquidación")}</h2>
          </div>
          <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>

        <div className="financial-line">
          <span>{t("Initial deposit", "Depósito inicial")}</span>
          <strong className="mono">{lamportsToSol(activeRental?.depositLamports ?? 0)} SOL</strong>
        </div>
        <div className="financial-line">
          <span>{t("Retention", "Retención")} {finding?.state === "aprobado" ? t("approved", "aprobada") : t("proposed", "propuesta")}</span>
          <strong className="retained mono">{lamportsToSol(retained)} SOL</strong>
        </div>
        <div className="financial-line">
          <span>{t("Estimated refund", "Reembolso estimado")}</span>
          <strong className="refund mono">{lamportsToSol(refund)} SOL</strong>
        </div>
        <p className="field-hint">
          {findings.length === 0 ? t("No billable damages; closing returns the full deposit.", "Sin daños tarifables; el cierre devuelve el depósito completo.") : findings.some((item) => item.state === "propuesto") ? t("Review and confirm each finding before settling.", "Revisá y confirmá cada hallazgo antes de liquidar.") : t("Human judgment defines the final retention.", "El dictamen humano define la retención final.")}
        </p>

        <button
          type="button"
          className="btn btn-primary state-cta"
          onClick={issueAct}
          disabled={!canIssue || busy}
        >
          {busy ? t("Settling on Devnet…", "Liquidando en Devnet…") : actHash ? t("Settlement confirmed", "Liquidación confirmada") : t("Confirm and settle on Devnet", "Confirmar y liquidar en Devnet")}
          {!busy && <FileCheck2 size={15} strokeWidth={1.8} aria-hidden="true" />}
        </button>

        {actHash && (
          <>
            <p className="hash-line mono">
              {actHash.slice(0, 16)}…{actHash.slice(-12)}
            </p>
            <p className="result-note">
              <Check size={13} aria-hidden="true" />
              {t("Act hashed and settled by the backend.", "Acta hasheada y liquidada por el backend.")}
            </p>
            <div className="action-row">
              <Link className="btn" href="/acts">
                {t("View act", "Ver acta")}
              </Link>
              <Link className="btn btn-primary" href="/settlements">
                {t("Go to settlement", "Ir a liquidación")}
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
        <span className="mono">{activeRental?.settlement?.explorer_url ? <a href={activeRental.settlement.explorer_url} target="_blank" rel="noreferrer">{t("View settlement transaction", "Ver transacción de liquidación")}</a> : t("Awaiting settlement", "Esperando liquidación")}</span>
      </footer>
    </div>
  );
}
