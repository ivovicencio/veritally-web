import Link from "next/link";
import { ArrowRight, CircleDollarSign } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { RentalLedger } from "@/features/dashboard/rental-ledger";
import {
  demoRental,
  demoSettlement,
  demoVehicle,
} from "@/features/dashboard/dashboard-data";

export function RentalsView() {
  return (
    <div className="page">
      <PageHeading
        index="05 / Alquileres"
        title="Alquileres activos"
        lede={`Operación ${demoRental.id} de ${demoVehicle.model} · ${demoVehicle.plate}. Estado ${demoRental.chainStatus}.`}
        note={`Depósito ${demoRental.deposit} ${demoRental.currency}`}
      />

      <section className="panel panel-pad">
        <RentalLedger />
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Detalle</p>
            <h2 className="panel-title">Contrato de la sesión</h2>
          </div>
          <CircleDollarSign size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="doc-grid">
          <div className="doc-value">
            <span className="label">Conductor</span>
            <strong>{demoRental.driver}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Vehículo</span>
            <strong className="mono">{demoRental.vehicleId}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Tarifario</span>
            <strong className="mono">{demoRental.tariffId}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Retención propuesta</span>
            <strong className="mono">{demoSettlement.proposed} USDC</strong>
          </div>
        </div>
        <div className="action-row">
          <Link className="btn btn-primary" href="/checkin">
            Abrir devolución
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
          <Link className="btn" href="/settlements">
            Ver liquidación
          </Link>
        </div>
      </section>
    </div>
  );
}
