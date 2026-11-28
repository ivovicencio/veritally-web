"use client";

import Link from "next/link";
import { ArrowRight, FileCheck2, ScanLine } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { useInspection } from "@/features/inspections/inspection-store";
import { demoFinding, demoRental } from "@/features/dashboard/dashboard-data";

export function InspectionOverview() {
  const {
    checkout,
    checkin,
    baselineHash,
    analysisDone,
    actHash,
    findings,
  } = useInspection();

  const t0 = checkout.filter((capture) => capture.dataUrl).length;
  const t1 = checkin.filter((capture) => capture.dataUrl).length;
  const finding = findings[0] ?? demoFinding;

  const rows = [
    { label: "Check-Out · línea base T0", detail: `${t0}/5 vistas`, href: "/checkout", ready: Boolean(baselineHash) },
    { label: "Check-In · capturas T1", detail: `${t1}/5 vistas`, href: "/checkin", ready: t1 === 5 },
    { label: "Comparación y OCR", detail: analysisDone ? "Confirmada" : "Pendiente", href: "/checkin", ready: analysisDone },
    { label: "Acta digital", detail: actHash ? "Hash local generado" : "Pendiente", href: "/acts", ready: Boolean(actHash) },
  ];

  return (
    <div className="page">
      <PageHeading
        index="06 / Inspecciones"
        title="Inspección asistida"
        lede={`Evidencia T0 vs T1 del alquiler ${demoRental.id}. La validación humana controla la retención.`}
        note={`Hallazgo ${finding.confidence} de confianza`}
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Secuencia</p>
            <h2 className="panel-title">Estado del caso</h2>
          </div>
          <ScanLine size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <ul className="mini-list process-list">
          {rows.map((row) => (
            <li key={row.label}>
              <StatusDot tone={row.ready ? "green" : "yellow"} />
              <span className="activity-text">
                <strong>{row.label}</strong>
                <small>{row.detail}</small>
              </span>
              <Link className="mini-button" href={row.href}>
                Abrir
                <ArrowRight size={11} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Resultado asistido</p>
            <h2 className="panel-title">Hallazgo pendiente de dictamen</h2>
          </div>
          <FileCheck2 size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="finding-row">
          <div>
            <strong>{finding.zoneLabel}</strong>
            <small className="mono">
              {finding.zone} · {finding.type} · {finding.tariffCode}
            </small>
            <small>Confianza {finding.confidence}</small>
          </div>
          <span className="finding-amount mono">{finding.amount} USDC</span>
          <span className="finding-state mono">{finding.state}</span>
        </div>
        <div className="action-row">
          <Link className="btn btn-primary" href="/checkin">
            Revisar hallazgo
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
