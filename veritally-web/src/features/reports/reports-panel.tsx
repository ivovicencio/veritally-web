"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Download } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";
import { lamportsToSol } from "@/services/veritally-api";

export function ReportsPanel() {
  const { activeRental, findings, telemetry, getBundle } = useInspection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const distance = telemetry.odometerEnd !== null && telemetry.odometerStart !== null ? telemetry.odometerEnd - telemetry.odometerStart : null;
  const retained = activeRental?.settlement?.deduction_lamports ?? findings.filter((item) => item.state === "aprobado").reduce((sum, item) => sum + item.estimated_cost_lamports, 0);
  const deposit = activeRental?.depositLamports ?? 0;
  const metrics = [
    { label: "Alquiler", value: activeRental?.id ?? "—" },
    { label: "Vehículo", value: activeRental ? `${activeRental.vehicle} · ${activeRental.plate}` : "—" },
    { label: "Recorrido", value: distance === null ? "—" : `${distance.toLocaleString("es-AR")} km` },
    { label: "Combustible", value: telemetry.fuelStartPct === null || telemetry.fuelEndPct === null ? "—" : `${telemetry.fuelStartPct}% → ${telemetry.fuelEndPct}%` },
    { label: "Retención", value: `${lamportsToSol(retained)} SOL` },
    { label: "Reembolso", value: `${lamportsToSol(activeRental?.settlement?.refund_lamports ?? Math.max(0, deposit - retained))} SOL` },
    { label: "Confianza del análisis", value: telemetry.confidence === null ? "—" : String(telemetry.confidence) },
    { label: "Acta", value: activeRental?.settlement?.checkin_hash_hex ?? "Pendiente" },
  ];

  async function download() {
    if (!activeRental?.settlement) return;
    setBusy(true); setError(null);
    try { const payload = await getBundle(activeRental.id); const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })); const link = document.createElement("a"); link.href = url; link.download = `reporte-${activeRental.id}.json`; link.click(); URL.revokeObjectURL(url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo exportar el bundle del backend."); }
    finally { setBusy(false); }
  }

  return <div className="page"><PageHeading index="10 / Reportes" title="Reporte del caso" lede={activeRental ? `Resumen del alquiler ${activeRental.id} con datos del servicio.` : "Seleccioná un alquiler para consultar su reporte."} note={activeRental?.settlement?.status ?? "Operación en curso"} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Datos del MVP</p><h2 className="panel-title">Resumen verificable</h2></div><BarChart3 size={17} strokeWidth={1.7} aria-hidden="true" /></div><div className="doc-grid">{metrics.map((metric) => <div className="doc-value" key={metric.label}><span className="label">{metric.label}</span><strong>{metric.value}</strong></div>)}</div>
      <div className="action-row"><button type="button" className="btn btn-primary" onClick={download} disabled={!activeRental?.settlement || busy}><Download size={15} strokeWidth={1.8} aria-hidden="true" />{busy ? "Descargando…" : "Exportar bundle canónico"}</button><Link className="btn" href="/acts">Ver documento<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>{error && <p className="form-error" role="alert">{error}</p>}
    </section>
  </div>;
}
