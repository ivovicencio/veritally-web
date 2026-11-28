"use client";

import Link from "next/link";
import { ArrowRight, FileCheck2, ScanLine } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { FINDING_STATE_LABELS, useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { lamportsToSol } from "@/services/veritally-api";

export function InspectionOverview() {
  const { checkout, checkin, baselineHash, analysisDone, actHash, findings, activeRental } = useInspection();
  const { lang, t } = useI18n();
  const t0 = checkout.filter((capture) => capture.dataUrl).length;
  const t1 = checkin.filter((capture) => capture.dataUrl).length;
  const rows = [
    { label: t("Check-Out · T0 baseline", "Check-Out · línea base T0"), detail: baselineHash ? t("Confirmed by backend", "Confirmado por backend") : t(`${t0}/5 captures`, `${t0}/5 capturas`), href: "/checkout", ready: Boolean(baselineHash) },
    { label: t("Check-In · T1 captures", "Check-In · capturas T1"), detail: t(`${t1}/5 views`, `${t1}/5 vistas`), href: "/checkin", ready: t1 === 5 },
    { label: t("Comparison and OCR", "Comparación y OCR"), detail: analysisDone ? t("Confirmed by backend", "Confirmada por backend") : t("Pending", "Pendiente"), href: "/checkin", ready: analysisDone },
    { label: t("Digital act", "Acta digital"), detail: actHash ? t("Hash confirmed by backend", "Hash confirmado por backend") : t("Pending", "Pendiente"), href: "/acts", ready: Boolean(actHash) },
  ];

  return <div className="page">
    <PageHeading index={t("06 / Inspections", "06 / Inspecciones")} title={t("Assisted inspection", "Inspección asistida")} lede={activeRental ? t(`T0 vs T1 evidence for rental ${activeRental.id}. Human validation controls retention.`, `Evidencia T0 vs T1 del alquiler ${activeRental.id}. La validación humana controla la retención.`) : t("Select a rental to view or start an inspection.", "Seleccioná un alquiler para consultar o iniciar una inspección.")} note={activeRental ? t(`${findings.length} findings received from the backend`, `${findings.length} hallazgos recibidos del backend`) : t("No rental selected", "Sin alquiler seleccionado")} />
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Sequence", "Secuencia")}</p><h2 className="panel-title">{t("Case status", "Estado del caso")}</h2></div><ScanLine size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      <ul className="mini-list process-list">{rows.map((row) => <li key={row.label}><StatusDot tone={row.ready ? "green" : "yellow"} /><span className="activity-text"><strong>{row.label}</strong><small>{row.detail}</small></span><Link className="mini-button" href={row.href}>{t("Open", "Abrir")}<ArrowRight size={11} aria-hidden="true" /></Link></li>)}</ul>
    </section>
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Assisted result", "Resultado asistido")}</p><h2 className="panel-title">{t("Backend findings", "Hallazgos del backend")}</h2></div><FileCheck2 size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      {findings.length ? findings.map((finding) => <div className="finding-row" key={finding.id}><div><strong>{finding.zoneLabel}</strong><small className="mono">{finding.zone} · {finding.damage_type} · {finding.matched_tariff_code ?? t("No tariff", "Sin tarifa")}</small><small>{finding.description} · {t("confidence", "confianza")} {finding.confidence}</small></div><span className="finding-amount mono">{lamportsToSol(finding.estimated_cost_lamports)} SOL</span><span className="finding-state mono">{FINDING_STATE_LABELS[finding.state][lang]}</span></div>) : <p className="processing">{analysisDone ? t("The backend found no billable damages.", "El backend no detectó daños tarifables.") : t("No inspection results yet.", "Todavía no hay resultados de inspección.")}</p>}
      {activeRental && <div className="action-row"><Link className="btn btn-primary" href="/checkin">{t("Review inspection", "Revisar inspección")}<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>}
    </section>
  </div>;
}
