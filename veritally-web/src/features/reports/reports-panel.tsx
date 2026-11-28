"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Download } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { lamportsToSol } from "@/services/veritally-api";

export function ReportsPanel() {
  const { activeRental, findings, telemetry, getBundle } = useInspection();
  const { locale, t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const distance = telemetry.odometerEnd !== null && telemetry.odometerStart !== null ? telemetry.odometerEnd - telemetry.odometerStart : null;
  const retained = activeRental?.settlement?.deduction_lamports ?? findings.filter((item) => item.state === "aprobado").reduce((sum, item) => sum + item.estimated_cost_lamports, 0);
  const deposit = activeRental?.depositLamports ?? 0;
  const metrics = [
    { label: t("Rental", "Alquiler"), value: activeRental?.id ?? "—" },
    { label: t("Vehicle", "Vehículo"), value: activeRental ? `${activeRental.vehicle} · ${activeRental.plate}` : "—" },
    { label: t("Distance", "Recorrido"), value: distance === null ? "—" : `${distance.toLocaleString(locale)} km` },
    { label: t("Fuel", "Combustible"), value: telemetry.fuelStartPct === null || telemetry.fuelEndPct === null ? "—" : `${telemetry.fuelStartPct}% → ${telemetry.fuelEndPct}%` },
    { label: t("Retention", "Retención"), value: `${lamportsToSol(retained)} SOL` },
    { label: t("Refund", "Reembolso"), value: `${lamportsToSol(activeRental?.settlement?.refund_lamports ?? Math.max(0, deposit - retained))} SOL` },
    { label: t("Analysis confidence", "Confianza del análisis"), value: telemetry.confidence === null ? "—" : String(telemetry.confidence) },
    { label: t("Act", "Acta"), value: activeRental?.settlement?.checkin_hash_hex ?? t("Pending", "Pendiente") },
  ];

  async function download() {
    if (!activeRental?.settlement) return;
    setBusy(true); setError(null);
    try { const payload = await getBundle(activeRental.id); const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })); const link = document.createElement("a"); link.href = url; link.download = `reporte-${activeRental.id}.json`; link.click(); URL.revokeObjectURL(url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t("Could not export the backend bundle.", "No se pudo exportar el bundle del backend.")); }
    finally { setBusy(false); }
  }

  return <div className="page"><PageHeading index={t("10 / Reports", "10 / Reportes")} title={t("Case report", "Reporte del caso")} lede={activeRental ? t(`Summary of rental ${activeRental.id} with service data.`, `Resumen del alquiler ${activeRental.id} con datos del servicio.`) : t("Select a rental to view its report.", "Seleccioná un alquiler para consultar su reporte.")} note={activeRental?.settlement?.status ?? t("Operation in progress", "Operación en curso")} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("MVP data", "Datos del MVP")}</p><h2 className="panel-title">{t("Verifiable summary", "Resumen verificable")}</h2></div><BarChart3 size={17} strokeWidth={1.7} aria-hidden="true" /></div><div className="doc-grid">{metrics.map((metric) => <div className="doc-value" key={metric.label}><span className="label">{metric.label}</span><strong>{metric.value}</strong></div>)}</div>
      <div className="action-row"><button type="button" className="btn btn-primary" onClick={download} disabled={!activeRental?.settlement || busy}><Download size={15} strokeWidth={1.8} aria-hidden="true" />{busy ? t("Downloading…", "Descargando…") : t("Export canonical bundle", "Exportar bundle canónico")}</button><Link className="btn" href="/acts">{t("View document", "Ver documento")}<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>{error && <p className="form-error" role="alert">{error}</p>}
    </section>
  </div>;
}
