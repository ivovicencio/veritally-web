"use client";

import { Camera, Check, Gauge } from "lucide-react";
import {
  CAPTURE_KEYS,
  CAPTURE_LABELS,
  useInspection,
} from "@/features/inspections/inspection-store";

/** Evidencia T0 real de la sesión: nunca usa imágenes decorativas. */
export function VehiclePlate() {
  const { checkout, baselineHash } = useInspection();
  const captured = checkout.filter((capture) => capture.dataUrl).length;

  return (
    <div className="capture-board">
      <div className="capture-summary">
        <span>Línea base T0</span>
        <span className="mono">{captured}/{CAPTURE_KEYS.length} vistas</span>
      </div>

      <div className="capture-grid">
        {CAPTURE_KEYS.map((key) => {
          const capture = checkout.find((item) => item.key === key);
          const recorded = Boolean(capture?.dataUrl);
          const Icon = key === "dashboard" ? Gauge : Camera;

          return (
            <div className={recorded ? "capture-card recorded" : "capture-card"} key={key}>
              <div
                className={recorded ? "capture-frame" : "capture-frame empty"}
                role="img"
                aria-label={
                  recorded ? `${CAPTURE_LABELS[key]} registrada` : `${CAPTURE_LABELS[key]} pendiente`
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
                    Pendiente
                  </span>
                )}
              </div>
              <div className="capture-body">
                <strong>{CAPTURE_LABELS[key]}</strong>
                <small>{recorded ? "T0 · registrada" : "Sin registrar"}</small>
                {recorded && <Check size={13} className="capture-ok" aria-label="Registrada" />}
              </div>
            </div>
          );
        })}
      </div>

      <p className="hash-line mono">
        Hash T0: {baselineHash ?? "Pendiente de cierre"}
      </p>
    </div>
  );
}
