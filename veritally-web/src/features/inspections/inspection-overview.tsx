"use client";

import Link from "next/link";
import { ArrowRight, FileCheck2, ScanLine } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { useInspection } from "@/features/inspections/inspection-store";
import { lamportsToSol } from "@/services/veritally-api";

export function InspectionOverview() {
  const { checkout, checkin, baselineHash, analysisDone, actHash, findings, activeRental } = useInspection();
  const t0 = checkout.filter((capture) => capture.dataUrl).length;
  const t1 = checkin.filter((capture) => capture.dataUrl).length;
  const rows = [
    { label: "Check-Out · línea base T0", detail: baselineHash ? "Confirmado por backend" : `${t0}/5 capturas`, href: "/checkout", ready: Boolean(baselineHash) },
    { label: "Check-In · capturas T1", detail: `${t1}/5 vistas`, href: "/checkin", ready: t1 === 5 },
    { label: "Comparación y OCR", detail: analysisDone ? "Confirmada por backend" : "Pendiente", href: "/checkin", ready: analysisDone },
    { label: "Acta digital", detail: actHash ? "Hash confirmado por backend" : "Pendiente", href: "/acts", ready: Boolean(actHash) },
  ];

  return <div className="page">
    <PageHeading index="06 / Inspecciones" title="Inspección asistida" lede={activeRental ? `Evidencia T0 vs T1 del alquiler ${activeRental.id}. La validación humana controla la retención.` : "Seleccioná un alquiler para consultar o iniciar una inspección."} note={activeRental ? `${findings.length} hallazgos recibidos del backend` : "Sin alquiler seleccionado"} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Secuencia</p><h2 className="panel-title">Estado del caso</h2></div><ScanLine size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      <ul className="mini-list process-list">{rows.map((row) => <li key={row.label}><StatusDot tone={row.ready ? "green" : "yellow"} /><span className="activity-text"><strong>{row.label}</strong><small>{row.detail}</small></span><Link className="mini-button" href={row.href}>Abrir<ArrowRight size={11} aria-hidden="true" /></Link></li>)}</ul>
    </section>
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">Resultado asistido</p><h2 className="panel-title">Hallazgos del backend</h2></div><FileCheck2 size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      {findings.length ? findings.map((finding) => <div className="finding-row" key={finding.id}><div><strong>{finding.zoneLabel}</strong><small className="mono">{finding.zone} · {finding.damage_type} · {finding.matched_tariff_code ?? "Sin tarifa"}</small><small>{finding.description} · confianza {finding.confidence}</small></div><span className="finding-amount mono">{lamportsToSol(finding.estimated_cost_lamports)} SOL</span><span className="finding-state mono">{finding.state}</span></div>) : <p className="processing">{analysisDone ? "El backend no detectó daños tarifables." : "Todavía no hay resultados de inspección."}</p>}
      {activeRental && <div className="action-row"><Link className="btn btn-primary" href="/checkin">Revisar inspección<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>}
    </section>
  </div>;
}
