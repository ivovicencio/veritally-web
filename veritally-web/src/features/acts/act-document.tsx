"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Download, FileCheck2 } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";

export function ActDocument() {
  const { activeRental, findings, baselineHash, getBundle, verifyRental } = useInspection();
  const [bundle, setBundle] = useState<Record<string, unknown> | null>(null);
  const [verification, setVerification] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actHash = activeRental?.settlement?.checkin_hash_hex ?? null;

  async function download() {
    if (!activeRental) return;
    setBusy(true); setError(null);
    try {
      const result = await getBundle(activeRental.id);
      setBundle(result);
      const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = `acta-${activeRental.id}.json`; link.click(); URL.revokeObjectURL(url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo descargar el acta del backend."); }
    finally { setBusy(false); }
  }

  async function verify() {
    if (!activeRental) return;
    setBusy(true); setError(null);
    try { const result = await verifyRental(activeRental.id); setBundle(result.bundle); setVerification(result.is_valid ? result.demo_mode ? "Acta verificada localmente: el bundle coincide con el hash canónico. Sin escritura on-chain en modo demo." : "Acta verificada: el hash coincide con el estado on-chain." : "La verificación del acta no coincide con el registro disponible."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo verificar el acta."); }
    finally { setBusy(false); }
  }

  return <div className="page">
    <PageHeading index="07 / Actas" title="Acta digital" lede={activeRental ? `Documento canónico del alquiler ${activeRental.id} · ${activeRental.vehicle} · ${activeRental.plate}.` : "Seleccioná un alquiler para consultar su acta canónica."} note={activeRental?.settlement ? `${activeRental.id} · liquidado` : "Se genera al liquidar el Check-In"} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Identificación</p><h2 className="panel-title">Datos del acta</h2></div><FileCheck2 size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      {activeRental ? <div className="doc-grid">
        <div className="doc-value"><span className="label">Alquiler</span><strong className="mono">{activeRental.id}</strong></div>
        <div className="doc-value"><span className="label">Vehículo</span><strong>{activeRental.vehicle} · {activeRental.plate}</strong></div>
        <div className="doc-value"><span className="label">Check-Out</span><strong className="mono">{activeRental.createdAt}</strong></div>
        <div className="doc-value"><span className="label">Check-In</span><strong className="mono">{activeRental.settlement ? "Liquidado" : "Pendiente"}</strong></div>
        <div className="doc-value"><span className="label">Hallazgos</span><strong className="mono">{findings.length}</strong></div>
        <div className="doc-value"><span className="label">Hash T0</span><strong className="mono">{baselineHash ?? activeRental.checkoutHash}</strong></div>
      </div> : <p className="processing">No hay un alquiler seleccionado.</p>}
    </section>
    <section className="panel panel-pad" aria-live="polite"><div className="panel-head"><div><p className="label">Acta final</p><h2 className="panel-title">Hash SHA-256 registrado</h2></div>{actHash && <span className="tag tag-success mono">Liquidada</span>}</div>
      <div className="hash-line mono"><code>{actHash ?? "Disponible al liquidar el Check-In"}</code><CopyButton value={actHash ?? "—"} label="hash del acta" /></div>
      {activeRental?.settlement?.explorer_url && <p className="result-note"><Check size={13} aria-hidden="true" /><a href={activeRental.settlement.explorer_url} target="_blank" rel="noreferrer">Ver transacción en Explorer</a></p>}
      <div className="action-row"><button type="button" className="btn btn-primary" onClick={verify} disabled={!activeRental?.settlement || busy}>Verificar acta</button><button type="button" className="btn" onClick={download} disabled={!activeRental?.settlement || busy}><Download size={15} strokeWidth={1.8} aria-hidden="true" />{busy ? "Consultando…" : "Descargar bundle canónico"}</button>{!activeRental?.settlement && <Link className="btn" href="/checkin">Ir a Check-In</Link>}</div>
      {verification && <p className="result-note" role="status">{verification}</p>}{error && <p className="form-error" role="alert">{error}</p>}
    </section>
    {bundle && <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Bundle recibido del backend</p><h2 className="panel-title">Payload canónico</h2></div></div><pre className="code-block">{JSON.stringify(bundle, null, 2)}</pre></section>}
  </div>;
}
