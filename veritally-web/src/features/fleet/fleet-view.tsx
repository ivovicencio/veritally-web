import Link from "next/link";
import { ArrowRight, Camera, ScanLine, Truck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { demoFleet, demoRental, demoVehicle } from "@/features/dashboard/dashboard-data";

export function FleetView() {
  const asset = demoFleet[0];

  return (
    <div className="page">
      <PageHeading
        index="04 / Flota"
        title="Unidad asignada"
        lede={`${demoVehicle.kind} ${demoVehicle.id} · ${demoVehicle.model} · ${demoVehicle.plate}. Estado operativo: ${demoVehicle.state}.`}
        note={`Alquiler ${demoRental.id}`}
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Patio central</p>
            <h2 className="panel-title">Ficha de vehículo</h2>
          </div>
          <span className="fleet-thumb yellow" aria-hidden="true">
            <Truck size={17} strokeWidth={1.7} />
          </span>
        </div>

        <div className="doc-grid">
          <div className="doc-value">
            <span className="label">ID</span>
            <strong className="mono">{demoVehicle.id}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Patente</span>
            <strong className="mono">{demoVehicle.plate}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Modelo</span>
            <strong>{demoVehicle.model}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Ubicación</span>
            <strong className="fleet-state yellow">
              <StatusDot tone="yellow" />
              {asset.state}
            </strong>
          </div>
        </div>

        <div className="action-row">
          <Link className="btn btn-primary" href="/checkout">
            <Camera size={15} strokeWidth={1.8} aria-hidden="true" />
            Ver Check-Out
          </Link>
          <Link className="btn" href="/checkin">
            <ScanLine size={15} strokeWidth={1.8} aria-hidden="true" />
            Ver Check-In
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
