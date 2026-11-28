"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Download, FileCheck2 } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";

export function ActDocument() {
  const { activeRental, findings, baselineHash, getBundle, verifyRental } = useInspection();
  const { t } = useI18n();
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
    } catch (cause) { setError(cause instanceof Error ? cause.message : t("Could not download the act from the backend.", "No se pudo descargar el acta del backend.")); }
    finally { setBusy(false); }
  }

  async function verify() {
    if (!activeRental) return;
    setBusy(true); setError(null);
    try { const result = await verifyRental(activeRental.id); setBundle(result.bundle); setVerification(result.is_valid ? result.demo_mode ? t("Act verified locally: the bundle matches the canonical hash. No on-chain write in demo mode.", "Acta verificada localmente: el bundle coincide con el hash canónico. Sin escritura on-chain en modo demo.") : t("Act verified: the hash matches the on-chain state.", "Acta verificada: el hash coincide con el estado on-chain.") : t("The act verification does not match the available record.", "La verificación del acta no coincide con el registro disponible.")); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t("Could not verify the act.", "No se pudo verificar el acta.")); }
    finally { setBusy(false); }
  }

  return <div className="page">
    <PageHeading index={t("07 / Acts", "07 / Actas")} title={t("Digital act", "Acta digital")} lede={activeRental ? t(`Canonical document for rental ${activeRental.id} · ${activeRental.vehicle} · ${activeRental.plate}.`, `Documento canónico del alquiler ${activeRental.id} · ${activeRental.vehicle} · ${activeRental.plate}.`) : t("Select a rental to view its canonical act.", "Seleccioná un alquiler para consultar su acta canónica.")} note={activeRental?.settlement ? `${activeRental.id} · ${t("settled", "liquidado")}` : t("Generated when the Check-In is settled", "Se genera al liquidar el Check-In")} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Identification", "Identificación")}</p><h2 className="panel-title">{t("Act details", "Datos del acta")}</h2></div><FileCheck2 size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      {activeRental ? <div className="doc-grid">
        <div className="doc-value"><span className="label">{t("Rental", "Alquiler")}</span><strong className="mono">{activeRental.id}</strong></div>
        <div className="doc-value"><span className="label">{t("Vehicle", "Vehículo")}</span><strong>{activeRental.vehicle} · {activeRental.plate}</strong></div>
        <div className="doc-value"><span className="label">Check-Out</span><strong className="mono">{activeRental.createdAt}</strong></div>
        <div className="doc-value"><span className="label">Check-In</span><strong className="mono">{activeRental.settlement ? t("Settled", "Liquidado") : t("Pending", "Pendiente")}</strong></div>
        <div className="doc-value"><span className="label">{t("Findings", "Hallazgos")}</span><strong className="mono">{findings.length}</strong></div>
        <div className="doc-value"><span className="label">Hash T0</span><strong className="mono">{baselineHash ?? activeRental.checkoutHash}</strong></div>
      </div> : <p className="processing">{t("No rental selected.", "No hay un alquiler seleccionado.")}</p>}
    </section>
    <section className="panel panel-pad" aria-live="polite"><div className="panel-head"><div><p className="label">{t("Final act", "Acta final")}</p><h2 className="panel-title">{t("Registered SHA-256 hash", "Hash SHA-256 registrado")}</h2></div>{actHash && <span className="tag tag-success mono">{t("Settled", "Liquidada")}</span>}</div>
      <div className="hash-line mono"><code>{actHash ?? t("Available after the Check-In is settled", "Disponible al liquidar el Check-In")}</code><CopyButton value={actHash ?? "—"} label={t("act hash", "hash del acta")} /></div>
      {activeRental?.settlement?.explorer_url && <p className="result-note"><Check size={13} aria-hidden="true" /><a href={activeRental.settlement.explorer_url} target="_blank" rel="noreferrer">{t("View transaction in Explorer", "Ver transacción en Explorer")}</a></p>}
      <div className="action-row"><button type="button" className="btn btn-primary" onClick={verify} disabled={!activeRental?.settlement || busy}>{t("Verify act", "Verificar acta")}</button><button type="button" className="btn" onClick={download} disabled={!activeRental?.settlement || busy}><Download size={15} strokeWidth={1.8} aria-hidden="true" />{busy ? t("Checking…", "Consultando…") : t("Download canonical bundle", "Descargar bundle canónico")}</button>{!activeRental?.settlement && <Link className="btn" href="/checkin">{t("Go to Check-In", "Ir a Check-In")}</Link>}</div>
      {verification && <p className="result-note" role="status">{verification}</p>}{error && <p className="form-error" role="alert">{error}</p>}
    </section>
    {bundle && <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Bundle received from the backend", "Bundle recibido del backend")}</p><h2 className="panel-title">{t("Canonical payload", "Payload canónico")}</h2></div></div><pre className="code-block">{JSON.stringify(bundle, null, 2)}</pre></section>}
  </div>;
}
