"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";

export function OperationState() {
  const { checkout, baselineHash } = useInspection();
  const captured = baselineHash ? 5 : checkout.filter((capture) => capture.dataUrl).length;

  return (
    <div className="state-panel panel">
      <p className="label">Línea base T0</p>
      <p className="metric-value mono">
        {captured}
        <span className="metric-unit">/ 5 vistas</span>
      </p>
      <div className="progress-track" aria-hidden="true">
        <i style={{ width: `${(captured / 5) * 100}%` }} />
      </div>
      <p className="state-line">
        <span>Hash del backend</span>
        <CopyButton value={baselineHash ?? "—"} label="hash de línea base" />
      </p>
      <p className="hash-line mono">
        {baselineHash ? `${baselineHash.slice(0, 12)}…${baselineHash.slice(-8)}` : "Pendiente de cierre"}
      </p>
      <Link className="btn btn-primary state-cta" href="/checkout">
        {captured === 5 ? "Cerrar Check-Out" : "Completar Check-Out"}
        <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden="true" />
      </Link>
    </div>
  );
}
