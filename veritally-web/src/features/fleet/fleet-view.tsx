"use client";

import Link from "next/link";
import { ArrowRight, Camera, ScanLine, Truck } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { StatusDot } from "@/components/shared/status-dot";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";

export function FleetView() {
  const { rentals } = useInspection();
  const { t } = useI18n();
  const units = [...new Map(rentals.map((rental) => [rental.plate, rental])).values()];
  return <div className="page">
    <PageHeading index={t("04 / Fleet", "04 / Flota")} title={t("Known units", "Unidades conocidas")} lede={t("Units from rentals created through the backend in this browser.", "Unidades obtenidas de alquileres creados mediante el backend en este navegador.")} note={t(`${units.length} units`, `${units.length} unidades`)} />
    <section className="panel panel-pad">
      <div className="panel-head"><div><p className="label">{t("Registered fleet", "Flota registrada")}</p><h2 className="panel-title">{t("Units", "Unidades")}</h2></div><span className="fleet-thumb yellow" aria-hidden="true"><Truck size={17} strokeWidth={1.7} /></span></div>
      {units.length ? <ul className="mini-list">{units.map((unit) => <li key={unit.plate}><span className="fleet-identity"><strong>{unit.vehicle}</strong><small className="mono">{unit.plate} · {unit.id}</small></span><span className="fleet-state"><StatusDot tone={unit.status.toLowerCase() === "active" ? "blue" : "green"} />{unit.status}</span><Link className="mini-button" href="/rentals">{t("Rental", "Alquiler")}</Link></li>)}</ul> : <p className="processing">{t("No units registered by the backend in this browser. Start a Check-Out to register the first one.", "No hay unidades registradas por el backend en este navegador. Iniciá un Check-Out para registrar la primera.")}</p>}
      <div className="action-row"><Link className="btn btn-primary" href="/checkout"><Camera size={15} aria-hidden="true" />{t("Register unit and Check-Out", "Registrar unidad y Check-Out")}</Link><Link className="btn" href="/checkin">{t("Open Check-In", "Abrir Check-In")} <ScanLine size={15} aria-hidden="true" /><ArrowRight size={15} aria-hidden="true" /></Link></div>
    </section>
  </div>;
}
