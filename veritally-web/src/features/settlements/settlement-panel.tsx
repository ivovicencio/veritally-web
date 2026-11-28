"use client";

import Link from "next/link";
import { ArrowRight, CircleDollarSign, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { lamportsToSol } from "@/services/veritally-api";

export function SettlementPanel() {
  const { activeRental, findings } = useInspection();
  const { t } = useI18n();
  const deposit = activeRental?.depositLamports ?? 0;
  const settlement = activeRental?.settlement;
  const deduction = settlement?.deduction_lamports ?? findings.filter((item) => item.state === "aprobado").reduce((sum, item) => sum + item.estimated_cost_lamports, 0);
  const refund = settlement?.refund_lamports ?? Math.max(0, deposit - deduction);

  return <div className="page">
    <PageHeading index={t("08 / Settlements", "08 / Liquidaciones")} title={t("Escrow settlement", "Liquidación en escrow")} lede={activeRental ? t(`Deposit of ${lamportsToSol(deposit)} SOL for rental ${activeRental.id}. Settlement is confirmed at Check-In.`, `Depósito de ${lamportsToSol(deposit)} SOL del alquiler ${activeRental.id}. La liquidación se confirma en el Check-In.`) : t("Select a rental to view its settlement.", "Seleccioná un alquiler para consultar su liquidación.")} note={settlement ? settlement.status : t("Pending approval and settlement", "Pendiente de aprobación y liquidación")} />
    <section className="panel panel-pad" aria-live="polite"><div className="panel-head"><div><p className="label">{t("Breakdown", "Desglose")}</p><h2 className="panel-title">{t("Rental result", "Resultado del alquiler")}</h2></div><CircleDollarSign size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      <div className="financial-line"><span>{t("Initial deposit", "Depósito inicial")}</span><strong className="mono">{lamportsToSol(deposit)} SOL</strong></div>
      <div className="financial-line"><span>{t("Deduction", "Deducción")} {settlement ? t("confirmed", "confirmada") : t("approved", "aprobada")}</span><strong className="retained mono">{lamportsToSol(deduction)} SOL</strong></div>
      <div className="financial-line"><span>{t("Refund to driver", "Reembolso al conductor")}</span><strong className="refund mono">{lamportsToSol(refund)} SOL</strong></div>
      <div className="state-banner"><span className={settlement ? "tag tag-success mono" : "tag tag-warning mono"}>{settlement ? "OK" : t("PENDING", "PENDIENTE")}</span><div><strong>{settlement ? t(`Settlement ${settlement.status}`, `Liquidación ${settlement.status}`) : t("Settlement pending", "Liquidación pendiente")}</strong><p>{settlement ? settlement.tx_signature ? t(`Transaction ${settlement.tx_signature}`, `Transacción ${settlement.tx_signature}`) : t("Local settlement verified · no on-chain transaction in demo mode", "Liquidación local verificada · sin transacción on-chain en modo demo") : t("Review the findings and confirm the settlement from Check-In.", "Revisá los hallazgos y confirmá la liquidación desde el Check-In.")}</p></div></div>
      {settlement?.explorer_url && <p className="result-note"><a href={settlement.explorer_url} target="_blank" rel="noreferrer">{t("View transaction in Explorer", "Ver transacción en Explorer")}</a></p>}
      {!settlement && activeRental && <div className="action-row"><Link className="btn btn-primary" href="/checkin">{t("Continue Check-In", "Continuar Check-In")}<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>}
    </section>
    <section className="panel panel-pad"><div className="panel-head"><div><p className="label">{t("Applied tariff", "Tarifario aplicado")}</p><h2 className="panel-title">{t("Rental concepts", "Conceptos del alquiler")}</h2></div><ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      <div className="tariff-list">{(activeRental?.tariff ?? []).map((item) => <div className="tariff-row" key={item.code}><div><strong>{item.label}</strong><small className="mono">{item.code}</small></div><span className="mono">{lamportsToSol(item.cost_lamports)} SOL</span></div>)}</div>
      {!activeRental && <p className="processing">{t("No rental selected.", "No hay un alquiler seleccionado.")}</p>}
      <div className="action-row"><Link className="btn" href="/acts">{t("View act", "Ver acta")}</Link><Link className="btn btn-primary" href="/blockchain">{t("View blockchain record", "Ver registro blockchain")}<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div>
    </section>
  </div>;
}
