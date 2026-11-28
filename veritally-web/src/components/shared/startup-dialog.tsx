"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const STARTUP_DURATION_MS = 1000;

export function StartupDialog() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timeoutId = window.setTimeout(() => setVisible(false), STARTUP_DURATION_MS);

    return () => {
      window.clearTimeout(timeoutId);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="startup-veil"
      role="dialog"
      aria-modal="true"
      aria-busy="true"
      aria-label="Cargando VeriTally"
    >
      <div className="startup-mark">
        <Image
          src="/images/01_logo_icon_white.png"
          alt=""
          width={64}
          height={64}
          priority
          className="startup-logo"
        />
      </div>
    </div>
  );
}
