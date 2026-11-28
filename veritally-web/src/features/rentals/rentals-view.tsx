"use client";

import Link from "next/link";
import { ArrowRight, CircleDollarSign } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { RentalLedger } from "@/features/dashboard/rental-ledger";
import { useInspection } from "@/features/inspections/inspection-store";
import { lamportsToSol } from "@/services/veritally-api";

export function RentalsView() {
  const { activeRental } = useInspection();
  return <div className="page">
    <PageHeading index="05 / Alquileres" title="Alquileres del sistema" lede="Registros confirmados por el backend y guardados en este navegador. La API compartida no expone un endpoint de listado global." note={activeRental ? `${activeRental.id} · ${activeRental.status}` : "Sin alquiler seleccionado"} />
    <section className="panel panel-pad"><RentalLedger /></section>
    <section className="panel panel-pad">
      <div className="panel-head"><div><p className="label">Detalle seleccionado</p><h2 className="panel-title">Contrato y escrow</h2></div><CircleDollarSign size={17} strokeWidth={1.7} aria-hidden="true" /></div>
      {activeRental ? <><div className="doc-grid">
        <div className="doc-value"><span className="label">Unidad</span><strong>{activeRental.vehicle}</strong></div>
        <div className="doc-value"><span className="label">Patente / serie</span><strong className="mono">{activeRental.plate}</strong></div>
        <div className="doc-value"><span className="label">Depósito</span><strong className="mono">{lamportsToSol(activeRental.depositLamports)} SOL</strong></div>
        <div className="doc-value"><span className="label">PDA</span><strong className="mono">{activeRental.pdaAddress ?? "Sin PDA on-chain · modo demo"}</strong></div>
        <div className="doc-value"><span className="label">Estado on-chain</span><strong className="mono">{activeRental.status}</strong></div>
        <div className="doc-value"><span className="label">Tarifas</span><strong className="mono">{activeRental.tariff.length}</strong></div>
      </div><div className="action-row"><Link className="btn btn-primary" href="/checkin">Abrir devolución <ArrowRight size={15} /></Link><Link className="btn" href="/settlements">Ver liquidación</Link></div></> : <p className="processing">Seleccioná un alquiler de la tabla o creá uno desde Check-Out.</p>}
    </section>
  </div>;
}
