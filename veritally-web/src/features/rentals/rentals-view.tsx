"use client";

import Link from "next/link";
import { ArrowRight, CircleDollarSign } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { RentalLedger } from "@/features/dashboard/rental-ledger";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { lamportsToSol } from "@/services/veritally-api";

export function RentalsView() {
  const { activeRental } = useInspection();
  const { t } = useI18n();
  return <div className="page">
    <PageHeading index={t("05 / Rentals", "05 / Alquileres")} title={t("System rentals", "Alquileres del sistema")} lede={t("Records confirmed by the backend and saved in this browser. The shared API does not expose a global listing endpoint.", "Registros confirmados por el backend y guardados en este navegador. La API compartida no expone un endpoint de listado global.")} note={activeRental ? `${activeRental.id} · ${activeRental.status}` : t("No rental selected", "Sin alquiler seleccionado")} />
    <section className="panel panel-pad"><RentalLedger /></section>
    <section className="panel panel-pad">
      <div className="panel-head"><div><p className="label">{t("Selected detail", "Detalle seleccionado")}</p><h2 className="panel-title">{t("Contract and escrow", "Contrato y escrow")}</h2></div><CircleDollarSign size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      {activeRental ? <><div className="doc-grid">
        <div className="doc-value"><span className="label">{t("Unit", "Unidad")}</span><strong>{activeRental.vehicle}</strong></div>
        <div className="doc-value"><span className="label">{t("Plate / serial", "Patente / serie")}</span><strong className="mono">{activeRental.plate}</strong></div>
        <div className="doc-value"><span className="label">{t("Deposit", "Depósito")}</span><strong className="mono">{lamportsToSol(activeRental.depositLamports)} SOL</strong></div>
        <div className="doc-value"><span className="label">PDA</span><strong className="mono">{activeRental.pdaAddress ?? t("No on-chain PDA · demo mode", "Sin PDA on-chain · modo demo")}</strong></div>
        <div className="doc-value"><span className="label">{t("On-chain status", "Estado on-chain")}</span><strong className="mono">{activeRental.status}</strong></div>
        <div className="doc-value"><span className="label">{t("Tariffs", "Tarifas")}</span><strong className="mono">{activeRental.tariff.length}</strong></div>
      </div><div className="action-row"><Link className="btn btn-primary" href="/checkin">{t("Open return", "Abrir devolución")} <ArrowRight size={15} /></Link><Link className="btn" href="/settlements">{t("View settlement", "Ver liquidación")}</Link></div></> : <p className="processing">{t("Select a rental from the table or create one from Check-Out.", "Seleccioná un alquiler de la tabla o creá uno desde Check-Out.")}</p>}
    </section>
  </div>;
}
