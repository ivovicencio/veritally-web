"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { StatusDot } from "@/components/shared/status-dot";
import { SidebarNav } from "@/components/layout/nav-links";
import { useI18n } from "@/lib/i18n";

const DESKTOP_NAV_MIN_WIDTH = 1081;

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;

    const menuButton = menuButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth >= DESKTOP_NAV_MIN_WIDTH) setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = previousOverflow;
      const focusTarget =
        window.innerWidth >= DESKTOP_NAV_MIN_WIDTH
          ? document.querySelector<HTMLElement>(".sidebar .nav-link[aria-current='page']")
          : menuButton;
      focusTarget?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={menuButtonRef}
        type="button"
        className="menu-button"
        onClick={() => setOpen(true)}
        aria-label={t("Open menu", "Abrir menú")}
        aria-controls="mobile-drawer"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Menu size={19} strokeWidth={1.8} aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <button
              type="button"
              className="drawer-scrim"
              onClick={() => setOpen(false)}
              aria-label={t("Close menu", "Cerrar menú")}
            />
            <aside
              ref={drawerRef}
              id="mobile-drawer"
              className="mobile-drawer open"
              aria-label={t("Main navigation", "Navegación principal")}
              role="dialog"
              aria-modal="true"
            >
              <div className="drawer-head">
                <Link
                  href="/"
                  className="sidebar-brand"
                  onClick={() => setOpen(false)}
                >
                  <Image
                    src="/images/01_logo_icon_white.png"
                    alt=""
                    width={144}
                    height={144}
                    className="brand-image"
                    priority
                  />
                  <span className="brand-copy">
                    <strong>VeriTally</strong>
                    <small>{t("Inspection OS", "Inspección OS")}</small>
                  </span>
                </Link>
                <button
                  ref={closeButtonRef}
                  type="button"
                  className="icon-button"
                  onClick={() => setOpen(false)}
                  aria-label={t("Close menu", "Cerrar menú")}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <SidebarNav onNavigate={() => setOpen(false)} />

              <div className="drawer-foot">
                <StatusDot tone="green" />
                <span>Solana Devnet</span>
              </div>
            </aside>
          </>,
          document.body,
        )}
    </>
  );
}
