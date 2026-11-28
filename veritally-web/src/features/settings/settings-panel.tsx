"use client";

import { RotateCcw, Settings2 } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";
import { apiBaseUrl } from "@/services/veritally-api";

export function SettingsPanel() {
  const { resetInspection, health, healthError } = useInspection();

  return (
    <div className="page">
      <PageHeading
        index="11 / Configuración"
        title="Configuración de la sesión"
        lede="Estado del servicio y datos operativos guardados en este navegador."
        note={health?.status ?? (healthError ? "Servicio sin conexión" : "Consultando servicio")}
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
            <span className="label">API Core</span>
            <strong className="mono">{apiBaseUrl}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Red</span>
            <strong className="mono">{health?.solana_rpc_url ?? "Sin conexión"}</strong>
          </div>
          <div className="doc-value">
            <span className="label">Persistencia</span>
            <strong className="mono">API Core + almacenamiento del navegador</strong>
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
        {healthError && <p className="form-error" role="alert">{healthError}</p>}
        {health && <div className="doc-grid"><div className="doc-value"><span className="label">Servicio</span><strong>{health.service} · {health.status}</strong></div><div className="doc-value"><span className="label">Program ID</span><strong className="mono">{health.program_id}</strong></div><div className="doc-value"><span className="label">Sponsor</span><strong className="mono">{health.fee_payer_pubkey}</strong></div><div className="doc-value"><span className="label">Saldo sponsor</span><strong className="mono">{health.fee_payer_balance_lamports} lamports</strong></div><div className="doc-value"><span className="label">Gemini</span><strong>{health.gemini_configured ? health.gemini_model ?? "Configurado" : "No configurado"}</strong></div></div>}
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">Sesión</p>
            <h2 className="panel-title">Limpiar sesión local</h2>
          </div>
        </div>
        <p className="field-hint">
          Limpia las capturas y notas de la sesión. Los alquileres confirmados en el backend se conservan.
        </p>
        <button type="button" className="btn" onClick={resetInspection}>
          <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
          Limpiar sesión
        </button>
      </section>
    </div>
  );
}
