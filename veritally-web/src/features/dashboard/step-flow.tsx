"use client";

import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { useInspection } from "@/features/inspections/inspection-store";

const stages = [
  { label: "Alta", href: "/rentals", done: () => true },
  { label: "Check-Out", href: "/checkout", done: (s: ReturnType<typeof useInspection>) => Boolean(s.baselineHash) },
  { label: "Check-In", href: "/checkin", done: (s: ReturnType<typeof useInspection>) => s.analysisDone },
  { label: "Acta", href: "/acts", done: (s: ReturnType<typeof useInspection>) => Boolean(s.actHash) },
  { label: "Liquidación", href: "/settlements", done: (s: ReturnType<typeof useInspection>) => s.settlementConfirmed },
];

export function StepFlow() {
  const state = useInspection();
  const currentIndex = stages.findIndex((stage) => !stage.done(state));

  return (
    <ol className="flow-rail" aria-label="Etapas del alquiler VT-2026-0042">
      {stages.map((stage, index) => {
        const done = stage.done(state);
        const current = index === currentIndex;

        return (
          <li className={done ? "done" : current ? "current" : undefined} key={stage.label}>
            <small className="mono">{String(index + 1).padStart(2, "0")}</small>
            <Link href={stage.href}>
              {stage.label}
              {done ? (
                <Check size={13} strokeWidth={2.4} aria-label="Completado" />
              ) : current ? (
                <ArrowUpRight size={13} strokeWidth={1.9} aria-label="Etapa actual" />
              ) : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
