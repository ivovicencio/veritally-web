"use client";

import { RotateCcw, Settings2 } from "lucide-react";
import { PageHeading } from "@/components/shared/page-heading";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";
import { apiBaseUrl } from "@/services/veritally-api";

export function SettingsPanel() {
  const { resetInspection, health, healthError } = useInspection();
  const { t } = useI18n();

  return (
    <div className="page">
      <PageHeading
        index={t("11 / Settings", "11 / Configuración")}
        title={t("Session settings", "Configuración de la sesión")}
        lede={t("Service status and operational data stored in this browser.", "Estado del servicio y datos operativos guardados en este navegador.")}
        note={health?.status ?? (healthError ? t("Service offline", "Servicio sin conexión") : t("Checking service", "Consultando servicio"))}
      />

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">{t("Environment", "Entorno")}</p>
            <h2 className="panel-title">{t("Active parameters", "Parámetros activos")}</h2>
          </div>
          <Settings2 size={17} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="doc-grid">
          <div className="doc-value">
            <span className="label">{t("API Core", "API Core")}</span>
            <strong className="mono">{apiBaseUrl}</strong>
          </div>
          <div className="doc-value">
            <span className="label">{t("Network", "Red")}</span>
            <strong className="mono">{health?.solana_rpc_url ?? t("Offline", "Sin conexión")}</strong>
          </div>
          <div className="doc-value">
            <span className="label">{t("Persistence", "Persistencia")}</span>
            <strong className="mono">{t("API Core + browser storage", "API Core + almacenamiento del navegador")}</strong>
          </div>
          <div className="doc-value">
            <span className="label">{t("Theme", "Tema")}</span>
            <strong>{t("Dark (fixed)", "Oscuro fijo")}</strong>
          </div>
          <div className="doc-value">
            <span className="label">{t("Motion", "Movimiento")}</span>
            <strong>{t("Respects prefers-reduced-motion", "Respeta prefers-reduced-motion")}</strong>
          </div>
        </div>
        {healthError && <p className="form-error" role="alert">{healthError}</p>}
        {health && <div className="doc-grid"><div className="doc-value"><span className="label">{t("Service", "Servicio")}</span><strong>{health.service} · {health.status}</strong></div><div className="doc-value"><span className="label">Program ID</span><strong className="mono">{health.program_id}</strong></div><div className="doc-value"><span className="label">{t("Sponsor", "Sponsor")}</span><strong className="mono">{health.fee_payer_pubkey}</strong></div><div className="doc-value"><span className="label">{t("Sponsor balance", "Saldo sponsor")}</span><strong className="mono">{health.fee_payer_balance_lamports} lamports</strong></div><div className="doc-value"><span className="label">Gemini</span><strong>{health.gemini_configured ? health.gemini_model ?? t("Configured", "Configurado") : t("Not configured", "No configurado")}</strong></div></div>}
      </section>

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <p className="label">{t("Session", "Sesión")}</p>
            <h2 className="panel-title">{t("Clear local session", "Limpiar sesión local")}</h2>
          </div>
        </div>
        <p className="field-hint">
          {t("Clears the session captures and notes. Rentals confirmed in the backend are kept.", "Limpia las capturas y notas de la sesión. Los alquileres confirmados en el backend se conservan.")}
        </p>
        <button type="button" className="btn" onClick={resetInspection}>
          <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
          {t("Clear session", "Limpiar sesión")}
        </button>
      </section>
    </div>
  );
}
