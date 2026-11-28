"use client";

import { useState, type ChangeEvent } from "react";
import { Camera, Check, Gauge, RotateCcw, Upload } from "lucide-react";
import {
  CAPTURE_KEYS,
  CAPTURE_LABELS,
  useInspection,
  type CaptureKey,
  type CapturePhase,
} from "@/features/inspections/inspection-store";
import { fileToDataUrl } from "@/lib/image";

type CaptureGridProps = {
  phase: CapturePhase;
};

export function CaptureGrid({ phase }: CaptureGridProps) {
  const { [phase]: captures, setCapture, clearCapture } = useInspection();
  const [error, setError] = useState<string | null>(null);
  const done = captures.filter((capture) => capture.dataUrl).length;

  async function handleFile(key: CaptureKey, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      setError(null);
      setCapture(phase, key, await fileToDataUrl(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la captura");
    }
  }

  return (
    <div className="capture-section">
      <div className="capture-summary">
        <span>
          {done} de {CAPTURE_KEYS.length} vistas registradas
        </span>
        <span className="mono">{phase === "checkout" ? "T0" : "T1"}</span>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="capture-grid">
        {CAPTURE_KEYS.map((key) => {
          const capture = captures.find((item) => item.key === key);
          const recorded = Boolean(capture?.dataUrl);
          const Icon = key === "dashboard" ? Gauge : Camera;

          return (
            <article className={recorded ? "capture-card recorded" : "capture-card"} key={key}>
              <div
                className={recorded ? "capture-frame" : "capture-frame empty"}
                role="img"
                aria-label={
                  recorded
                    ? `${CAPTURE_LABELS[key]} capturada`
                    : `${CAPTURE_LABELS[key]} sin capturar`
                }
                style={
                  recorded && capture?.dataUrl
                    ? { backgroundImage: `url(${capture.dataUrl})` }
                    : undefined
                }
              >
                {!recorded && (
                  <span className="capture-icon">
                    <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                    Sin captura
                  </span>
                )}
              </div>
              <div className="capture-body">
                <strong>{CAPTURE_LABELS[key]}</strong>
                <small>
                  {recorded && capture?.capturedAt
                    ? new Date(capture.capturedAt).toLocaleTimeString("es-AR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Pendiente"}
                </small>
                <div className="capture-actions">
                  <label className="btn mini-button file-trigger">
                    <Upload size={12} aria-hidden="true" />
                    Capturar
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(event) => handleFile(key, event)}
                      aria-label={`Capturar ${CAPTURE_LABELS[key]}`}
                    />
                  </label>
                  {recorded && (
                    <button
                      type="button"
                      className="mini-button"
                      onClick={() => clearCapture(phase, key)}
                    >
                      <RotateCcw size={11} aria-hidden="true" />
                      Quitar
                    </button>
                  )}
                  {recorded && <Check size={13} className="capture-ok" aria-label="Registrada" />}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
