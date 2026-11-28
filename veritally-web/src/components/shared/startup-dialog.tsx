"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";

const STARTUP_DURATION_MS = 1000;

export function StartupDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    const timeoutId = window.setTimeout(() => dialog.close(), STARTUP_DURATION_MS);

    return () => {
      window.clearTimeout(timeoutId);
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="startup-dialog"
      aria-labelledby="startup-title"
      aria-describedby="startup-description"
      aria-busy="true"
      onCancel={(event) => event.preventDefault()}
    >
      <div className="startup-dialog-content">
        <div className="startup-brand">
          <Image
            src="/images/01_logo_icon_white.png"
            alt=""
            width={40}
            height={40}
            className="startup-logo"
          />
          <span>
            <strong>VeriTally</strong>
            <small>OPERATIONS PLATFORM</small>
          </span>
          <span className="startup-demo">DEMO · LOCAL</span>
        </div>

        <p className="startup-overline">
          <span className="status-dot green" aria-hidden="true" />
          INICIANDO SISTEMA
        </p>
        <h2 id="startup-title">Preparando el espacio de trabajo</h2>
        <p id="startup-description">
          Cargando el tablero de Norte Flotas en el entorno de demostración.
        </p>

        <div
          className="startup-progress"
          role="progressbar"
          aria-label="Preparando VeriTally"
        >
          <span />
        </div>

        <div className="startup-foot">
          <span>SESIÓN LOCAL</span>
          <span>SIN ESCRITURAS ON-CHAIN</span>
        </div>
      </div>
    </dialog>
  );
}
