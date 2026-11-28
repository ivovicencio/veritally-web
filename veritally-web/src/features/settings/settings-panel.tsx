"use client";

import { RotateCcw, Settings2 } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";

export function SettingsPanel() {
  const { resetInspection } = useInspection();

  return (
    <div className="page">
      <PageHeading
        index="11 / Configuración"
        title="Configuración de la sesión"
        lede="Preferencias operativas de la demo. No hay credenciales ni conexiones reales configuradas."
        note="Modo local"
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Entorno</p>
            <h2 className="panel-title">Parámetros activos</h2>
          </div>
          <Settings2 size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="doc-grid">
          <div className="doc-value">
            <span className="label">Red</span>
            <strong className="mono">Solana Devnet · demo</strong>
          </div>
          <div className="doc-value">
            <span className="label">Persistencia</span>
            <strong className="mono">sessionStorage</strong>
          </div>
          <div className="doc-value">
            <span className="label">Tema</span>
            <strong>Oscuro fijo</strong>
          </div>
          <div className="doc-value">
            <span className="label">Movimiento</span>
            <strong>Respeta prefers-reduced-motion</strong>
          </div>
        </div>
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Sesión</p>
            <h2 className="panel-title">Reiniciar demo</h2>
          </div>
        </div>
        <p className="field-hint">
          Borra capturas, notas, hashes y liquidación guardada en este navegador.
        </p>
        <button type="button" className="btn" onClick={resetInspection}>
          <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
          Restablecer datos de ejemplo
        </button>
      </section>
    </div>
  );
}
