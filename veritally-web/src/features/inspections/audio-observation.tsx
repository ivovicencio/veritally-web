"use client";

import { useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { useInspection } from "@/features/inspections/inspection-store";

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo guardar el audio"));
    reader.readAsDataURL(blob);
  });
}

export function AudioObservation() {
  const { audioNote, setAudioNote } = useInspection();
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Este navegador no permite grabar audio.");
      return;
    }

    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      const instance = new MediaRecorder(media);
      const chunks: Blob[] = [];

      instance.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      instance.onstop = async () => {
        stream.current?.getTracks().forEach((track) => track.stop());
        stream.current = null;
        recorder.current = null;
        setRecording(false);
        if (chunks.length === 0) return;
        try {
          setAudioNote(await blobToDataUrl(new Blob(chunks, { type: instance.mimeType })));
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "No se pudo guardar el audio");
        }
      };

      stream.current = media;
      recorder.current = instance;
      instance.start();
      setRecording(true);
    } catch {
      setError("No se pudo acceder al micrófono. Revisá los permisos.");
    }
  }

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  return (
    <div className="recorder">
      <div className="recorder-actions">
        <button
          type="button"
          className={recording ? "btn recorder-live" : "btn"}
          onClick={recording ? stop : start}
        >
          {recording ? (
            <>
              <Square size={14} aria-hidden="true" />
              Detener
            </>
          ) : (
            <>
              <Mic size={14} aria-hidden="true" />
              Grabar observación
            </>
          )}
        </button>
        {recording && <span className="recorder-state mono">Grabando…</span>}
        {audioNote && !recording && <span className="tag tag-success mono">Audio adjunto</span>}
      </div>
      {audioNote && !recording && (
        <audio className="recorder-audio" controls src={audioNote} aria-label="Observación grabada" />
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
