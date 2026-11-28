"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Download } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import {
  buildActPayload,
  useInspection,
} from "@/features/inspections/inspection-store";
import { canonicalJson } from "@/lib/hash";
import { demoRental, demoTelemetry, demoVehicle } from "@/features/dashboard/dashboard-data";

export function ReportsPanel() {
  const state = useInspection();
  const { findings, actHash, settlementConfirmed } = state;
  const retained = findings
    .filter((item) => item.state === "aprobado")
    .reduce((total, item) => total + item.amount, 0);
  const distance = state.telemetry.odometerEnd - state.telemetry.odometerStart;

  const metrics = [
    { label: "Alquiler", value: demoRental.id },
    { label: "Vehículo", value: `${demoVehicle.model} · ${demoVehicle.plate}` },
    { label: "Recorrido", value: `${distance.toLocaleString("es-AR")} km` },
    { label: "Combustible", value: `${demoTelemetry.fuelStartPct}% → ${demoTelemetry.fuelEndPct}%` },
    { label: "Retención", value: `${retained} USDC` },
    { label: "Reembolso", value: `${demoRental.deposit - retained} USDC` },
    { label: "Confianza del hallazgo", value: String(demoTelemetry.confidence) },
    { label: "Acta", value: actHash ? "hash local generado" : "pendiente" },
  ];

  function download() {
    const payload = canonicalJson(buildActPayload(state));
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte-${demoRental.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <PageHeading
        index="10 / Reportes"
        title="Reporte del caso"
        lede={`Resumen derivado del alquiler ${demoRental.id}. No se muestran indicadores que no surjan de la documentación funcional.`}
        note={settlementConfirmed ? "Liquidación confirmada en sesión" : "Sesión en curso"}
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Datos del MVP</p>
            <h2 className="panel-title">Resumen verificable</h2>
          </div>
          <BarChart3 size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="doc-grid">
          {metrics.map((metric) => (
            <div className="doc-value" key={metric.label}>
              <span className="label">{metric.label}</span>
              <strong>{metric.value}</strong>
            </div>
          ))}
        </div>
        <div className="action-row">
          <button type="button" className="btn btn-primary" onClick={download}>
            <Download size={15} strokeWidth={1.8} aria-hidden="true" />
            Exportar acta JSON
          </button>
          <Link className="btn" href="/acts">
            Ver documento
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
