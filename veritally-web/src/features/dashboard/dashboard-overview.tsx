"use client";

import Link from "next/link";
import { ArrowRight, Camera, CircleDollarSign, FileCheck2, ShieldCheck, Truck } from "lucide-react";
import { StatusDot } from "@/components/shared/status-dot";
import { PageHeading } from "@/components/shared/page-heading";
import { OperationState } from "@/features/dashboard/operation-state";
import { RentalLedger } from "@/features/dashboard/rental-ledger";
import { StepFlow } from "@/features/dashboard/step-flow";
import { VehiclePlate } from "@/features/dashboard/vehicle-plate";
import { useInspection } from "@/features/inspections/inspection-store";
import { lamportsToSol } from "@/services/veritally-api";

export default function DashboardOverview() {
  const { activeRental, rentals, findings, checkout, health } = useInspection();
  const retained = activeRental?.settlement?.deduction_lamports ?? 0;
  const deposit = activeRental?.depositLamports ?? 0;
  const refund = activeRental?.settlement?.refund_lamports ?? Math.max(0, deposit - retained);
  const events = activeRental ? [
    { title: "Check-Out registrado", detail: `${activeRental.id} · ${activeRental.vehicle}`, type: "verified", hash: activeRental.checkoutHash },
    ...(activeRental.inspection ? [{ title: "Inspección recibida", detail: `${activeRental.inspection.damages_detected.length} hallazgos · ${activeRental.inspection.model_used}`, type: "check", hash: activeRental.inspection.draft_id }] : []),
    ...(activeRental.settlement ? [{ title: "Liquidación confirmada", detail: activeRental.settlement.tx_signature ?? "Sin firma on-chain · modo demo", type: "deposit", hash: activeRental.settlement.checkin_hash_hex }] : []),
  ] : [];

  return <div className="page" id="resumen">
    <PageHeading index="01 / Resumen" title="Operación en curso" lede={activeRental ? `${activeRental.vehicle} · ${activeRental.plate}. Alquiler ${activeRental.id} con depósito de ${lamportsToSol(deposit)} SOL.` : "Creá un Check-Out para iniciar y registrar una operación con el backend."} note={health ? `Servicio ${health.status} · ${health.service}` : "Esperando conexión con VeriTally Core"} />
    <div className="command-grid">
      <section className="command-hero" aria-labelledby="rental-heading"><div className="command-top"><span className="demo-badge mono">VERITALLY CORE</span><span className="tag tag-warning mono">{activeRental?.status ?? "SIN ALQUILER"}</span></div><p className="page-index" id="rental-heading">Alquiler seleccionado</p><p className="command-id mono">{activeRental?.id ?? "—"}</p><p className="command-vehicle">{activeRental?.vehicle ?? "Sin unidad asignada"}</p>
        {activeRental && <dl className="command-meta"><div><dt>Patente / serie</dt><dd className="mono">{activeRental.plate}</dd></div><div><dt>Depósito</dt><dd>{lamportsToSol(deposit)} SOL</dd></div><div><dt>Transacción</dt><dd className="mono">{activeRental.txSignature ?? "Sin transacción · modo demo"}</dd></div></dl>}
        <div className="command-actions"><Link className="btn btn-primary" href={activeRental ? "/checkin" : "/checkout"}><Camera size={15} strokeWidth={1.9} aria-hidden="true" />{activeRental ? "Iniciar Check-In" : "Crear Check-Out"}</Link><Link className="btn btn-quiet" href="/acts"><FileCheck2 size={15} strokeWidth={1.8} aria-hidden="true" />Ver acta</Link></div>
      </section>
      <div className="command-side"><OperationState /><div className="state-panel panel-deep panel-pad"><p className="label">Depósito</p><p className="metric-value mono">{lamportsToSol(deposit)}<span className="metric-unit">SOL</span></p><div className="financial-line"><span>Retención liquidada</span><strong className="retained">{lamportsToSol(retained)} SOL</strong></div><div className="financial-line"><span>Reembolso</span><strong className="refund">{lamportsToSol(refund)} SOL</strong></div><Link className="state-cta btn" href="/settlements"><CircleDollarSign size={15} strokeWidth={1.8} aria-hidden="true" />Liquidación</Link></div></div>
    </div>
    <section className="section-block" aria-labelledby="flow-title"><div className="section-head"><div><p className="kicker">Secuencia del MVP</p><h2 id="flow-title" className="section-title">Del Check-Out al escrow</h2></div><p className="section-aside">Etapas actualizadas con las respuestas del servicio.</p></div><StepFlow /></section>
    <section className="split-grid" id="evidencia" aria-labelledby="evidence-title"><div className="panel panel-pad"><div className="panel-head"><div><p className="label">Evidencia</p><h2 className="panel-title" id="evidence-title">Capturas guiadas T0</h2></div><span className="tag mono">{checkout.filter((capture) => capture.dataUrl).length}/5 vistas</span></div><VehiclePlate /></div>
      <div className="side-stack"><div className="panel panel-pad"><div className="panel-head"><div><p className="label">Patio</p><h2 className="panel-title">Unidades registradas</h2></div><Truck size={17} strokeWidth={1.7} aria-hidden="true" /></div><ul className="mini-list">{rentals.length ? rentals.map((rental) => <li key={rental.id}><span className="fleet-thumb yellow" aria-hidden="true"><Truck size={16} strokeWidth={1.7} /></span><span className="fleet-identity"><strong>{rental.vehicle}</strong><small className="mono">{rental.plate}</small></span><span className="fleet-state yellow"><StatusDot tone="yellow" />{rental.status}</span></li>) : <li className="processing">Sin unidades registradas.</li>}</ul></div>
      <div className="panel panel-pad"><div className="panel-head"><div><p className="label">Trazabilidad</p><h2 className="panel-title">Movimientos del alquiler</h2></div></div>{events.length ? <ol className="activity-list">{events.map((event) => <li key={event.title}><span className={`activity-mark ${event.type}`} aria-hidden="true">✓</span><span className="activity-text"><strong>{event.title}</strong><small>{event.detail}</small><small className="mono">{event.hash}</small></span></li>)}</ol> : <p className="processing">Todavía no hay movimientos.</p>}<div className="integrity-note"><StatusDot tone={health?.status === "ok" ? "green" : "yellow"} /><p>{health ? `${health.service} · ${health.solana_rpc_url}` : "Servicio de API sin confirmar"}</p><span className="mono">{health?.status ?? "—"}</span></div></div></div>
    </section>
    <section className="section-block" id="alquileres" aria-labelledby="rentals-title"><div className="section-head"><div><p className="kicker">Operación</p><h2 id="rentals-title" className="section-title">Alquileres registrados</h2></div><p className="section-aside">Registros confirmados por el backend en este navegador.</p></div><div className="panel panel-pad"><RentalLedger /></div></section>
    <section className="split-grid" id="liquidaciones" aria-labelledby="settlement-title"><div className="panel panel-pad"><div className="panel-head"><div><p className="label">Escrow</p><h2 className="panel-title" id="settlement-title">Liquidación</h2></div><span className="tag tag-warning">{activeRental?.settlement?.status ?? "Pendiente"}</span></div><div className="financial-line"><span>Depósito inicial</span><strong>{lamportsToSol(deposit)} SOL</strong></div><div className="financial-line"><span>Deducción confirmada</span><strong className="retained">{lamportsToSol(retained)} SOL</strong></div><div className="financial-line"><span>Reembolso</span><strong className="refund">{lamportsToSol(refund)} SOL</strong></div><p className="field-hint">Hallazgos recibidos: {findings.length}. La liquidación se envía desde Check-In tras la aprobación humana.</p></div>
      <div className="panel panel-pad"><div className="panel-head"><div><p className="label">Registro</p><h2 className="panel-title">Estado de anclaje</h2></div><ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" /></div>{activeRental ? <ul className="mini-list chain-mini"><li><span className="activity-text"><strong>Check-Out</strong><small className="mono">{activeRental.checkoutHash}</small></span><span className="chain-state pending"><StatusDot tone="green" />Confirmado</span></li>{activeRental.settlement && <li><span className="activity-text"><strong>Acta final</strong><small className="mono">{activeRental.settlement.checkin_hash_hex}</small></span><span className="chain-state pending"><StatusDot tone="green" />Liquidado</span></li>}</ul> : <p className="processing">Sin registros on-chain.</p>}<Link className="btn state-cta" href="/blockchain">Ver registro blockchain<ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" /></Link></div></section>
    <footer className="page-footer"><span>VeriTally · Inspection OS</span><span>{activeRental?.id ?? "Sin alquiler seleccionado"}</span></footer>
  </div>;
}
