"use client";

import Link from "next/link";
import { ArrowRight, Check, CircleDollarSign, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";
import {
  demoRental,
  demoSettlement,
  demoTariff,
} from "@/features/dashboard/dashboard-data";

export function SettlementPanel() {
  const { findings, actHash, settlementConfirmed, confirmSettlement } = useInspection();
  const finding = findings[0];
  const validated = finding.state !== "propuesto";
  const retained = findings
    .filter((item) => item.state === "aprobado")
    .reduce((total, item) => total + item.amount, 0);
  const refund = demoRental.deposit - retained;
  const ready = Boolean(actHash) && validated && !settlementConfirmed;

  return (
    <div className="page">
      <PageHeading
        index="08 / Liquidaciones"
        title="Liquidación en escrow"
        lede={`Depósito de ${demoRental.deposit} ${demoRental.currency} del alquiler ${demoRental.id}. La retención final depende del dictamen humano y del acta.`}
        note="Sin transferencia on-chain en la demo"
      />

      <section className="panel panel-pad" aria-live="polite">
        <div className="panel-head">
          <div>
            <p className="label">Desglose</p>
            <h2 className="panel-title">Resultado de la sesión</h2>
          </div>
          <CircleDollarSign size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>

        <div className="financial-line">
          <span>Depósito inicial</span>
          <strong className="mono">{demoRental.deposit} USDC</strong>
        </div>
        <div className="financial-line">
          <span>
            Retención {finding.state === "aprobado" ? "aprobada" : finding.state === "rechazado" ? "rechazada" : "propuesta"}
            {finding.state === "aprobado" ? " · DENT_MINOR" : ""}
          </span>
          <strong className="retained mono">{retained} USDC</strong>
        </div>
        <div className="financial-line">
          <span>Reembolso al conductor</span>
          <strong className="refund mono">{refund} USDC</strong>
        </div>

        <div className="state-banner">
          <StatusIcon settled={settlementConfirmed} />
          <div>
            <strong>
              {settlementConfirmed ? "Liquidación confirmada (demo)" : demoSettlement.state}
            </strong>
            <p>
              {settlementConfirmed
                ? "La confirmación queda registrada en la sesión local. No se envía ninguna transacción."
                : "Falta el acta y la validación humana antes de confirmar."}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary state-cta"
          onClick={confirmSettlement}
          disabled={!ready}
        >
          <Check size={15} strokeWidth={1.9} aria-hidden="true" />
          Confirmar liquidación en escrow
        </button>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Tarifario aplicado</p>
            <h2 className="panel-title">Conceptos disponibles</h2>
          </div>
          <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="tariff-list">
          {demoTariff.map((item) => (
            <div className="tariff-row" key={item.code}>
              <div>
                <strong>{item.label}</strong>
                <small className="mono">{item.code}</small>
              </div>
              <span className="mono">{item.amount} USDC</span>
            </div>
          ))}
        </div>
        <div className="action-row">
          <Link className="btn" href="/acts">
            Ver acta
          </Link>
          <Link className="btn btn-primary" href="/blockchain">
            Ver registro blockchain
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function StatusIcon({ settled }: { settled: boolean }) {
  return settled ? (
    <span className="tag tag-success mono">OK</span>
  ) : (
    <span className="tag tag-warning mono">PENDIENTE</span>
  );
}
