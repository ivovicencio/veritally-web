"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useI18n } from "@/lib/i18n";

const STARTUP_DURATION_MS = 1000;

export function StartupDialog() {
  const [visible, setVisible] = useState(true);
  const { t } = useI18n();

  useEffect(() => {
    if (!visible) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timeoutId = window.setTimeout(() => setVisible(false), STARTUP_DURATION_MS);

    return () => {
      window.clearTimeout(timeoutId);
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className="startup-veil"
      role="dialog"
      aria-modal="true"
      aria-busy="true"
      aria-label={t("Loading VeriTally", "Cargando VeriTally")}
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
