"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { CopyButton } from "@/features/dashboard/copy-button";
import { useInspection } from "@/features/inspections/inspection-store";
import { demoChain, demoRental } from "@/features/dashboard/dashboard-data";

export function ChainLedger() {
  const { baselineHash, actHash, settlementConfirmed } = useInspection();

  return (
    <div className="page">
      <PageHeading
        index="09 / Blockchain"
        title="Registro blockchain"
        lede={`Trazabilidad local del alquiler ${demoRental.id}. Los hashes se calculan en el navegador y no se anclan en Solana.`}
        note="Devnet · modo demostración"
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Hashes locales</p>
            <h2 className="panel-title">Evidencia calculada</h2>
          </div>
          <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="hash-line mono">
          <code>T0 {baselineHash ?? "pendiente"}</code>
          <CopyButton value={baselineHash ?? "—"} label="hash de línea base" />
        </div>
        <div className="hash-line mono">
          <code>Acta {actHash ?? "pendiente"}</code>
          <CopyButton value={actHash ?? "—"} label="hash del acta" />
        </div>
        <p className="result-note">
          Son SHA-256 locales. No son IDs de transacción y no tienen enlace a Explorer.
        </p>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Asientos previstos</p>
            <h2 className="panel-title">Estado de anclaje</h2>
          </div>
          <span className="tag tag-warning mono">Sin tx</span>
        </div>
        <ul className="activity-list chain-activity">
          {demoChain.map((record) => (
            <li key={record.label}>
              <time className="mono">{record.when}</time>
              <span className="activity-text">
                <strong>{record.label}</strong>
                <small className="mono">
                  {record.rentalId} · {record.amount} · hash {record.hash}
                </small>
              </span>
              <span className="chain-state pending">
                <StatusDot tone="yellow" />
                Pendiente
              </span>
            </li>
          ))}
        </ul>
        <div className="state-banner">
          <span className="tag tag-warning mono">LOCAL</span>
          <div>
            <strong>{settlementConfirmed ? "Liquidación confirmada en sesión" : "Operación en revisión"}</strong>
            <p>
              No se genera una firma, wallet ni transacción. Cuando exista una tx real, se mostrará su ID y enlace a Explorer.
            </p>
          </div>
        </div>
        <div className="action-row">
          <Link className="btn" href="/acts">
            Ver acta
          </Link>
          <Link className="btn btn-primary" href="/settlements">
            Ver liquidación
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
