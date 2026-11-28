"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";

export function OperationState() {
  const { checkout, baselineHash } = useInspection();
  const { t } = useI18n();
  const captured = baselineHash ? 5 : checkout.filter((capture) => capture.dataUrl).length;

  return (
    <div className="state-panel panel">
      <p className="label">{t("T0 baseline", "Línea base T0")}</p>
      <p className="metric-value mono">
        {captured}
        <span className="metric-unit">/ 5 {t("views", "vistas")}</span>
      </p>
      <div className="progress-track" aria-hidden="true">
        <i style={{ width: `${(captured / 5) * 100}%` }} />
      </div>
      <p className="state-line">
        <span>{t("Backend hash", "Hash del backend")}</span>
        <CopyButton value={baselineHash ?? "—"} label={t("baseline hash", "hash de línea base")} />
      </p>
      <p className="hash-line mono">
        {baselineHash ? `${baselineHash.slice(0, 12)}…${baselineHash.slice(-8)}` : t("Pending closure", "Pendiente de cierre")}
      </p>
      <Link className="btn btn-primary state-cta" href="/checkout">
        {captured === 5 ? t("Close Check-Out", "Cerrar Check-Out") : t("Complete Check-Out", "Completar Check-Out")}
        <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
      </Link>
    </div>
  );
}
