"use client";

import { Camera, Check, Gauge } from "lucide-react";
import {
  CAPTURE_KEYS,
  CAPTURE_LABELS,
  useInspection,
} from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";

/** Evidencia T0 real de la sesión: nunca usa imágenes decorativas. */
export function VehiclePlate() {
  const { checkout, baselineHash } = useInspection();
  const { lang, t } = useI18n();
  const captured = checkout.filter((capture) => capture.dataUrl).length;

  return (
    <div className="capture-board">
      <div className="capture-summary">
        <span>{t("T0 baseline", "Línea base T0")}</span>
        <span className="mono">{captured}/{CAPTURE_KEYS.length} {t("views", "vistas")}</span>
      </div>

      <div className="capture-grid">
        {CAPTURE_KEYS.map((key) => {
          const capture = checkout.find((item) => item.key === key);
          const recorded = Boolean(capture?.dataUrl);
          const Icon = key === "dashboard" ? Gauge : Camera;
          const label = CAPTURE_LABELS[key][lang];

          return (
            <div className={recorded ? "capture-card recorded" : "capture-card"} key={key}>
              <div
                className={recorded ? "capture-frame" : "capture-frame empty"}
                role="img"
                aria-label={
                  recorded ? t(`${label} recorded`, `${label} registrada`) : t(`${label} pending`, `${label} pendiente`)
                }
                style={
                  recorded && capture?.dataUrl
                    ? { backgroundImage: `url(${capture.dataUrl})` }
                    : undefined
                }
              >
                {!recorded && (
                  <span className="capture-icon">
                    <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                    {t("Pending", "Pendiente")}
                  </span>
                )}
              </div>
              <div className="capture-body">
                <strong>{label}</strong>
                <small>{recorded ? t("T0 · recorded", "T0 · registrada") : t("Not recorded", "Sin registrar")}</small>
                {recorded && <Check size={13} className="capture-ok" aria-label={t("Recorded", "Registrada")} />}
              </div>
            </div>
          );
        })}
      </div>

      <p className="hash-line mono">
        {t("T0 hash:", "Hash T0:")} {baselineHash ?? t("Pending closure", "Pendiente de cierre")}
      </p>
    </div>
  );
}
