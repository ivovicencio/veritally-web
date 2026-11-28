import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CircleDollarSign,
  FileCheck2,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { StatusDot } from "@/components/shared/status-dot";
import { PageHeading } from "@/components/shared/page-heading";
import {
  demoActivity,
  demoChain,
  demoEvidence,
  demoFleet,
  demoRental,
  demoSettlement,
  demoVehicle,
} from "@/features/dashboard/dashboard-data";
import { OperationState } from "@/features/dashboard/operation-state";
import { RentalLedger } from "@/features/dashboard/rental-ledger";
import { StepFlow } from "@/features/dashboard/step-flow";
import { VehiclePlate } from "@/features/dashboard/vehicle-plate";

export default function DashboardOverview() {
  return (
    <div className="page" id="resumen">
      <PageHeading
        index="01 / Resumen"
        title="Operación en curso"
        lede={`${demoVehicle.model} · ${demoVehicle.plate}. Devolución pendiente con ${demoRental.deposit} ${demoRental.currency} retenidos en escrow.`}
        note="Demo · sin escritura on-chain"
      />

      <div className="command-grid">
        <section className="command-hero" aria-labelledby="rental-heading">
          <div className="command-top">
            <span className="demo-badge mono">DEMO · DEVNET</span>
            <span className="tag tag-warning mono">{demoRental.chainStatus}</span>
          </div>
          <p className="page-index" id="rental-heading">
            Alquiler activo
          </p>
          <p className="command-id mono">{demoRental.id}</p>
          <p className="command-vehicle">{demoVehicle.model}</p>

          <dl className="command-meta">
            <div>
              <dt>Vehículo</dt>
              <dd className="mono">{demoVehicle.id}</dd>
            </div>
            <div>
              <dt>Patente</dt>
              <dd className="mono">{demoVehicle.plate}</dd>
            </div>
            <div>
              <dt>Conductor</dt>
              <dd>{demoRental.driver}</dd>
            </div>
          </dl>

          <div className="command-actions">
            <Link className="btn btn-primary" href="/checkin">
              <Camera size={15} strokeWidth={1.9} aria-hidden="true" />
              Iniciar Check-In
            </Link>
            <Link className="btn btn-quiet" href="/acts">
              <FileCheck2 size={15} strokeWidth={1.8} aria-hidden="true" />
              Ver acta
            </Link>
          </div>
        </section>

        <div className="command-side">
          <OperationState />
          <div className="state-panel panel-deep panel-pad">
            <p className="label">Depósito</p>
            <p className="metric-value mono">
              {demoSettlement.deposit}
              <span className="metric-unit">{demoSettlement.currency}</span>
            </p>
            <div className="financial-line">
              <span>Retención propuesta</span>
              <strong className="retained">{demoSettlement.proposed} USDC</strong>
            </div>
            <div className="financial-line">
              <span>Reembolso estimado</span>
              <strong className="refund">{demoSettlement.refund} USDC</strong>
            </div>
            <Link className="state-cta btn" href="/settlements">
              <CircleDollarSign size={15} strokeWidth={1.8} aria-hidden="true" />
              Liquidación
            </Link>
          </div>
        </div>
      </div>

      <section className="section-block" aria-labelledby="flow-title">
        <div className="section-head">
          <div>
            <p className="kicker">Secuencia del MVP</p>
            <h2 id="flow-title" className="section-title">
              Del Check-Out al escrow
            </h2>
          </div>
          <p className="section-aside">El estado se deriva de la sesión local.</p>
        </div>
        <StepFlow />
      </section>

      <section className="split-grid" id="evidencia" aria-labelledby="evidence-title">
        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Evidencia</p>
              <h2 className="panel-title" id="evidence-title">
                Capturas guiadas T0
              </h2>
            </div>
            <span className="tag mono">5 vistas</span>
          </div>
          <VehiclePlate />
        </div>

        <div className="side-stack">
          <div className="panel panel-pad">
            <div className="panel-head">
              <div>
                <p className="label">Patio</p>
                <h2 className="panel-title">Unidad asignada</h2>
              </div>
              <Truck size={17} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <ul className="mini-list">
              {demoFleet.map((asset) => (
                <li key={asset.id}>
                  <span className="fleet-thumb yellow" aria-hidden="true">
                    <Truck size={16} strokeWidth={1.7} />
                  </span>
                  <span className="fleet-identity">
                    <strong>{asset.vehicle}</strong>
                    <small className="mono">{asset.id}</small>
                  </span>
                  <span className="fleet-state yellow">
                    <StatusDot tone="yellow" />
                    {asset.state}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel panel-pad">
            <div className="panel-head">
              <div>
                <p className="label">Trazabilidad</p>
                <h2 className="panel-title">Bitácora de la sesión</h2>
              </div>
            </div>
            <ol className="activity-list">
              {demoActivity.map((event) => (
                <li key={`${event.time}-${event.title}`}>
                  <time className="mono">{event.time}</time>
                  <span className={`activity-mark ${event.type}`} aria-hidden="true">
                    {event.type === "check" ? "↗" : event.type === "verified" ? "✓" : "$"}
                  </span>
                  <span className="activity-text">
                    <strong>{event.title}</strong>
                    <small>{event.detail}</small>
                  </span>
                </li>
              ))}
            </ol>
            <div className="integrity-note">
              <StatusDot tone="yellow" />
              <p>Hashes locales. No hay transacciones de Solana registradas.</p>
              <span className="mono">LOCAL</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section-block" id="alquileres" aria-labelledby="rentals-title">
        <div className="section-head">
          <div>
            <p className="kicker">Operación</p>
            <h2 id="rentals-title" className="section-title">
              Alquileres activos
            </h2>
          </div>
          <p className="section-aside">Filtrá o buscá por unidad, patente o conductor.</p>
        </div>
        <div className="panel panel-pad">
          <RentalLedger />
        </div>
      </section>

      <section className="split-grid" id="liquidaciones" aria-labelledby="settlement-title">
        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Escrow</p>
              <h2 className="panel-title" id="settlement-title">
                Liquidación propuesta
              </h2>
            </div>
            <span className="tag tag-warning">{demoSettlement.state}</span>
          </div>
          <div className="financial-line">
            <span>Depósito inicial</span>
            <strong>{demoSettlement.deposit} USDC</strong>
          </div>
          <div className="financial-line">
            <span>Daño aprobado · DENT_MINOR</span>
            <strong className="retained">80 USDC</strong>
          </div>
          <div className="financial-line">
            <span>Reembolso</span>
            <strong className="refund">420 USDC</strong>
          </div>
          <p className="field-hint">
            La retención requiere validación humana antes de generar el acta.
          </p>
        </div>

        <div className="panel panel-pad">
          <div className="panel-head">
            <div>
              <p className="label">Registro</p>
              <h2 className="panel-title">Estado de anclaje</h2>
            </div>
            <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <ul className="mini-list chain-mini">
            {demoChain.map((record) => (
              <li key={record.label}>
                <span className="chain-time mono">{record.when}</span>
                <span className="activity-text">
                  <strong>{record.label}</strong>
                  <small className="mono">hash {record.hash}</small>
                </span>
                <span className="chain-state pending">
                  <StatusDot tone="yellow" />
                  Sin anclar
                </span>
              </li>
            ))}
          </ul>
          <Link className="btn state-cta" href="/blockchain">
            Ver registro blockchain
            <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <footer className="page-footer">
        <span>VeriTally · Inspection OS</span>
        <span>{demoEvidence.rentalId} · demo local</span>
      </footer>
    </div>
  );
}
