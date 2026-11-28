"use client";

import { useState } from "react";
import { Check, Download, FileCheck2 } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { CopyButton } from "@/features/dashboard/copy-button";
import {
  buildActPayload,
  useInspection,
} from "@/features/inspections/inspection-store";
import { canonicalJson } from "@/lib/hash";
import { demoRental, demoVehicle } from "@/features/dashboard/dashboard-data";

export function ActDocument() {
  const state = useInspection();
  const { actHash, baselineHash, findings, finalizeAct } = state;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payload = canonicalJson(buildActPayload(state));

  async function issue() {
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

  function download() {
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `acta-${demoRental.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <PageHeading
        index="07 / Actas"
        title="Acta digital"
        lede={`Documento verificable de ${demoVehicle.model} · ${demoVehicle.plate}. El contenido se deriva de la inspección guardada en la sesión.`}
        note={`${demoRental.id} · local`}
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Identificación</p>
            <h2 className="panel-title">Datos del acta</h2>
          </div>
          <FileCheck2 size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="doc-grid">
          <div className="doc-value">
            <span className="label">Alquiler</span>
            <strong className="mono">{demoRental.id}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Vehículo</span>
            <strong className="mono">{demoVehicle.id}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Check-Out</span>
            <strong className="mono">{demoRental.checkOut}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Check-In</span>
            <strong className="mono">{demoRental.checkIn}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Hallazgos</span>
            <strong className="mono">{findings.length}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Hash T0</span>
            <strong className="mono">{baselineHash ? "generado" : "pendiente"}</strong>
          </div>
        </div>
      </section>

      <section className="panel panel-pad" aria-live="polite">
        <div className="panel-head">
          <div>
            <p className="label">Firma local</p>
            <h2 className="panel-title">Hash SHA-256 del acta</h2>
          </div>
          {actHash && <span className="tag tag-success mono">Generado</span>}
        </div>

        <div className="hash-line mono">
          <code>{actHash ?? "Pendiente de generación"}</code>
          <CopyButton value={actHash ?? "—"} label="hash del acta" />
        </div>

        {actHash && (
          <p className="result-note">
            <Check size={13} aria-hidden="true" />
            Hash local. No hay transacción ni enlace a Explorer.
          </p>
        )}

        <div className="action-row">
          <button type="button" className="btn btn-primary" onClick={issue} disabled={busy}>
            {busy ? "Generando…" : actHash ? "Regenerar acta" : "Generar acta"}
          </button>
          <button type="button" className="btn" onClick={download}>
            <Download size={15} strokeWidth={1.8} aria-hidden="true" />
            Descargar JSON
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Contenido canónico</p>
            <h2 className="panel-title">Payload del documento</h2>
          </div>
        </div>
        <pre className="code-block">{payload}</pre>
      </section>
    </div>
  );
}
