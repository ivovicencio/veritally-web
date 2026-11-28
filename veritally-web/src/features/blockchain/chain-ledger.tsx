"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";

export function ChainLedger() {
  const { activeRental, verifyRental, getBundle } = useInspection();
  const { t } = useI18n();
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
    catch (cause) { setError(cause instanceof Error ? cause.message : t("Could not verify the rental.", "No se pudo verificar el alquiler.")); }
    finally { setBusy(false); }
  }

  async function downloadBundle() {
    if (!activeRental) return;
    setBusy(true); setError(null);
    try { const data = await getBundle(activeRental.id); const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); const link = document.createElement("a"); link.href = url; link.download = `veritally-${activeRental.id}-bundle.json`; link.click(); URL.revokeObjectURL(url); setBundleReady(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t("Could not fetch the bundle.", "No se pudo obtener el bundle.")); }
    finally { setBusy(false); }
  }

  return <div className="page">
    <PageHeading index="09 / Blockchain" title={t("Blockchain record", "Registro blockchain")} lede={activeRental ? t(`Status and verification of the canonical act for rental ${activeRental.id}.`, `Estado y verificación del acta canónica del alquiler ${activeRental.id}.`) : t("Select a rental to view its verifiable act.", "Seleccioná un alquiler para consultar su acta verificable.")} note={activeRental?.settlement ? activeRental.settlement.status : activeRental?.status ?? t("No rental", "Sin alquiler")} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Backend hashes", "Hashes del backend")}</p><h2 className="panel-title">{t("Registered evidence", "Evidencia registrada")}</h2></div><ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      <div className="hash-line mono"><code>Check-Out {checkoutHash ?? t("pending", "pendiente")}</code><CopyButton value={checkoutHash ?? "—"} label={t("check-out hash", "hash de check-out")} /></div>
      <div className="hash-line mono"><code>Check-In {checkinHash ?? t("pending settlement", "pendiente de liquidación")}</code><CopyButton value={checkinHash ?? "—"} label={t("check-in hash", "hash de check-in")} /></div>
      {activeRental?.explorerUrl && <p className="result-note"><a href={activeRental.explorerUrl} target="_blank" rel="noreferrer">{t("View Check-Out transaction in Explorer", "Ver transacción de Check-Out en Explorer")}</a></p>}
      {activeRental?.settlement?.explorer_url && <p className="result-note"><a href={activeRental.settlement.explorer_url} target="_blank" rel="noreferrer">{t("View settlement in Explorer", "Ver liquidación en Explorer")}</a></p>}
    </section>
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Verification", "Verificación")}</p><h2 className="panel-title">{t("Act verification", "Verificación del acta")}</h2></div><span className={verification?.is_valid ? "tag tag-success mono" : "tag tag-warning mono"}>{verification ? verification.is_valid ? t("VALID", "VÁLIDO") : t("INVALID", "NO VÁLIDO") : t("PENDING", "PENDIENTE")}</span></div>
      <ul className="activity-list chain-activity">{activeRental && <><li><StatusDot tone="green" /><span className="activity-text"><strong>Check-Out · {activeRental.status}</strong><small className="mono">{activeRental.pdaAddress ? `PDA ${activeRental.pdaAddress}` : t("No on-chain PDA · demo mode", "Sin PDA on-chain · modo demo")}</small><small className="mono">{activeRental.txSignature ? t(`Signature ${activeRental.txSignature}`, `Firma ${activeRental.txSignature}`) : t("No transaction signature", "Sin firma de transacción")}</small></span></li>{activeRental.settlement && <li><StatusDot tone={verification?.is_valid ? "green" : "yellow"} /><span className="activity-text"><strong>Check-In · {activeRental.settlement.status}</strong><small className="mono">Hash {checkinHash}</small><small className="mono">{activeRental.settlement.tx_signature ? t(`Signature ${activeRental.settlement.tx_signature}`, `Firma ${activeRental.settlement.tx_signature}`) : t("Local settlement · no on-chain signature", "Liquidación local · sin firma on-chain")}</small></span></li>}</>}</ul>
      {!activeRental && <p className="processing">{t("No rental selected.", "No hay un alquiler seleccionado.")}</p>}
      {verification && <div className="doc-grid"><div className="doc-value"><span className="label">{t("Act hash", "Hash del acta")}</span><strong className="mono">{checkinHash ?? verification.computed_file_hash}</strong></div><div className="doc-value"><span className="label">{t("Computed bundle hash", "Hash calculado del bundle")}</span><strong className="mono">{verification.computed_file_hash}</strong></div><div className="doc-value"><span className="label">{t("Check-Out matches", "Check-Out coincide")}</span><strong>{verification.checkout_hash_matches ? t("Yes", "Sí") : t("No", "No")}</strong></div><div className="doc-value"><span className="label">{t("Bundle integrity", "Integridad del bundle")}</span><strong>{verification.checkin_hash_matches ? t("Matches", "Coincide") : t("Does not match", "No coincide")}</strong></div><div className="doc-value"><span className="label">{t("Record status", "Estado del registro")}</span><strong>{verification.onchain_state.status}</strong></div></div>}
      {verification && <div className="state-banner"><span className={verification.is_valid ? "tag tag-success mono" : "tag tag-warning mono"}>{verification.is_valid ? t("VALID", "VÁLIDO") : t("REVIEW", "REVISAR")}</span><div><strong>{verification.is_valid ? t("Bundle verified", "Bundle verificado") : t("Verification reported differences", "La verificación reportó diferencias")}</strong><p>{verification.demo_mode ? t("Local verification of the canonical act. No on-chain write in demo mode.", "Verificación local del acta canónica. Sin escritura on-chain en modo demo.") : verification.receipt.tx_signature}</p></div></div>}
      {error && <p className="form-error" role="alert">{error}</p>}{bundleReady && <p className="result-note" role="status">{t("Canonical bundle downloaded.", "Bundle canónico descargado.")}</p>}
      <div className="action-row"><button className="btn btn-primary" type="button" onClick={verify} disabled={!activeRental?.settlement || busy}>{busy ? t("Checking…", "Consultando…") : t("Verify act", "Verificar acta")}</button><button className="btn" type="button" onClick={downloadBundle} disabled={!activeRental?.settlement || busy}>{t("Download canonical bundle", "Descargar bundle canónico")}</button><Link className="btn" href="/acts">{t("View act", "Ver acta")}</Link><Link className="btn" href="/settlements">{t("View settlement", "Ver liquidación")}<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>
    </section>
  </div>;
}
