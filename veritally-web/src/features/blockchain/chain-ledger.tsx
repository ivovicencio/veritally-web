"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";

export function ChainLedger() {
  const { activeRental, verifyRental, getBundle } = useInspection();
  const [busy, setBusy] = useState(false);
  const [verification, setVerification] = useState<Awaited<ReturnType<typeof verifyRental>> | null>(activeRental?.verification ?? null);
  const [error, setError] = useState<string | null>(null);
  const [bundleReady, setBundleReady] = useState(false);
  const checkoutHash = activeRental?.checkoutHash ?? null;
  const checkinHash = activeRental?.settlement?.checkin_hash_hex ?? null;

  async function verify() {
    if (!activeRental) return;
    setBusy(true); setError(null);
    try { setVerification(await verifyRental(activeRental.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo verificar el alquiler."); }
    finally { setBusy(false); }
  }

  async function downloadBundle() {
    if (!activeRental) return;
    setBusy(true); setError(null);
    try { const data = await getBundle(activeRental.id); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); const link = document.createElement("a"); link.href = url; link.download = `veritally-${activeRental.id}-bundle.json`; link.click(); URL.revokeObjectURL(url); setBundleReady(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo obtener el bundle."); }
    finally { setBusy(false); }
  }

  return <div className="page">
    <PageHeading index="09 / Blockchain" title="Registro blockchain" lede={activeRental ? `Estado y verificación del acta canónica del alquiler ${activeRental.id}.` : "Seleccioná un alquiler para consultar su acta verificable."} note={activeRental?.settlement ? activeRental.settlement.status : activeRental?.status ?? "Sin alquiler"} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Hashes del backend</p><h2 className="panel-title">Evidencia registrada</h2></div><ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      <div className="hash-line mono"><code>Check-Out {checkoutHash ?? "pendiente"}</code><CopyButton value={checkoutHash ?? "—"} label="hash de check-out" /></div>
      <div className="hash-line mono"><code>Check-In {checkinHash ?? "pendiente de liquidación"}</code><CopyButton value={checkinHash ?? "—"} label="hash de check-in" /></div>
      {activeRental?.explorerUrl && <p className="result-note"><a href={activeRental.explorerUrl} target="_blank" rel="noreferrer">Ver transacción de Check-Out en Explorer</a></p>}
      {activeRental?.settlement?.explorer_url && <p className="result-note"><a href={activeRental.settlement.explorer_url} target="_blank" rel="noreferrer">Ver liquidación en Explorer</a></p>}
    </section>
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Verificación</p><h2 className="panel-title">Verificación del acta</h2></div><span className={verification?.is_valid ? "tag tag-success mono" : "tag tag-warning mono"}>{verification ? verification.is_valid ? "VÁLIDO" : "NO VÁLIDO" : "PENDIENTE"}</span></div>
      <ul className="activity-list chain-activity">{activeRental && <><li><StatusDot tone="green" /><span className="activity-text"><strong>Check-Out · {activeRental.status}</strong><small className="mono">{activeRental.pdaAddress ? `PDA ${activeRental.pdaAddress}` : "Sin PDA on-chain · modo demo"}</small><small className="mono">{activeRental.txSignature ? `Firma ${activeRental.txSignature}` : "Sin firma de transacción"}</small></span></li>{activeRental.settlement && <li><StatusDot tone={verification?.is_valid ? "green" : "yellow"} /><span className="activity-text"><strong>Check-In · {activeRental.settlement.status}</strong><small className="mono">Hash {checkinHash}</small><small className="mono">{activeRental.settlement.tx_signature ? `Firma ${activeRental.settlement.tx_signature}` : "Liquidación local · sin firma on-chain"}</small></span></li>}</>}</ul>
      {!activeRental && <p className="processing">No hay un alquiler seleccionado.</p>}
      {verification && <div className="doc-grid"><div className="doc-value"><span className="label">Hash del acta</span><strong className="mono">{checkinHash ?? verification.computed_file_hash}</strong></div><div className="doc-value"><span className="label">Hash calculado del bundle</span><strong className="mono">{verification.computed_file_hash}</strong></div><div className="doc-value"><span className="label">Check-Out coincide</span><strong>{verification.checkout_hash_matches ? "Sí" : "No"}</strong></div><div className="doc-value"><span className="label">Integridad del bundle</span><strong>{verification.checkin_hash_matches ? "Coincide" : "No coincide"}</strong></div><div className="doc-value"><span className="label">Estado del registro</span><strong>{verification.onchain_state.status}</strong></div></div>}
      {verification && <div className="state-banner"><span className={verification.is_valid ? "tag tag-success mono" : "tag tag-warning mono"}>{verification.is_valid ? "VÁLIDO" : "REVISAR"}</span><div><strong>{verification.is_valid ? "Bundle verificado" : "La verificación reportó diferencias"}</strong><p>{verification.demo_mode ? "Verificación local del acta canónica. Sin escritura on-chain en modo demo." : verification.receipt.tx_signature}</p></div></div>}
      {error && <p className="form-error" role="alert">{error}</p>}{bundleReady && <p className="result-note" role="status">Bundle canónico descargado.</p>}
      <div className="action-row"><button className="btn btn-primary" type="button" onClick={verify} disabled={!activeRental?.settlement || busy}>{busy ? "Consultando…" : "Verificar acta"}</button><button className="btn" type="button" onClick={downloadBundle} disabled={!activeRental?.settlement || busy}>Descargar bundle canónico</button><Link className="btn" href="/acts">Ver acta</Link><Link className="btn" href="/settlements">Ver liquidación<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>
    </section>
  </div>;
}
