"use client";

import Link from "next/link";
import { ArrowRight, Camera, ScanLine, Truck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { useInspection } from "@/features/inspections/inspection-store";

export function FleetView() {
  const { rentals } = useInspection();
  const units = [...new Map(rentals.map((rental) => [rental.plate, rental])).values()];
  return <div className="page">
    <PageHeading index="04 / Flota" title="Unidades conocidas" lede="Unidades obtenidas de alquileres creados mediante el backend en este navegador." note={`${units.length} unidades`} />
    <section className="panel panel-pad">
      <div className="panel-head"><div><p className="label">Flota registrada</p><h2 className="panel-title">Unidades</h2></div><span className="fleet-thumb yellow" aria-hidden="true"><Truck size={17} strokeWidth={1.7} /></span></div>
      {units.length ? <ul className="mini-list">{units.map((unit) => <li key={unit.plate}><span className="fleet-identity"><strong>{unit.vehicle}</strong><small className="mono">{unit.plate} · {unit.id}</small></span><span className="fleet-state"><StatusDot tone={unit.status.toLowerCase() === "active" ? "blue" : "green"} />{unit.status}</span><Link className="mini-button" href="/rentals">Alquiler</Link></li>)}</ul> : <p className="processing">No hay unidades registradas por el backend en este navegador. Iniciá un Check-Out para registrar la primera.</p>}
      <div className="action-row"><Link className="btn btn-primary" href="/checkout"><Camera size={15} aria-hidden="true" /> Registrar unidad y Check-Out</Link><Link className="btn" href="/checkin">Abrir Check-In <ScanLine size={15} aria-hidden="true" /><ArrowRight size={15} aria-hidden="true" /></Link></div>
    </section>
  </div>;
}
