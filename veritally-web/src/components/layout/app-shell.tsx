"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell, Wallet } from "lucide-react";
import { StatusDot } from "@/components/shared/status-dot";
import { BottomNav, SidebarNav } from "@/components/layout/nav-links";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { MobileNav } from "@/components/layout/mobile-nav";
import { useInspection } from "@/features/inspections/inspection-store";
import { useI18n } from "@/lib/i18n";

function Sidebar() {
  const { health } = useInspection();
  const { t } = useI18n();
  return (
    <aside className="sidebar" aria-label={t("Main navigation", "Navegación principal")}>
      <Link href="/" className="sidebar-brand">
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

      <SidebarNav />

      <div className="sidebar-foot">
        <div className="network-card">
          <StatusDot tone={health?.status === "ok" ? "green" : "yellow"} />
          <span>
            Solana Devnet
            <small className="mono">RPC · {health?.status ?? t("offline", "sin conexión")}</small>
          </span>
        </div>
        <div className="operator">
          <span className="avatar mono">CR</span>
          <span>
            <strong>Camila Roldán</strong>
            <small>{t("Yard operator", "Operadora de patio")}</small>
          </span>
        </div>
      </div>
    </aside>
  );
}

function Topbar() {
  const { health } = useInspection();
  const { t } = useI18n();
  return (
    <header className="topbar">
      <div className="topbar-left">
        <MobileNav />
        <div className="context">
          <strong>Norte Flotas</strong>
          <span aria-hidden="true">/</span>
          <span>Patio Central</span>
        </div>
      </div>

      <div className="topbar-right">
        <LanguageSwitch />
        <span className="demo-badge mono">{health?.demo_mode ? t("DEMO MODE · NO ON-CHAIN", "MODO DEMO · SIN ON-CHAIN") : "SOLANA DEVNET"}</span>
        <span className="system-state">
          <StatusDot tone={health?.status === "ok" ? "green" : "yellow"} />
          {health?.status === "ok" ? t("System operational", "Sistema operativo") : t("API offline", "API desconectada")}
        </span>
        <span className="topbar-wallet mono" title={t("Backend sponsorship wallet", "Wallet de patrocinio del backend")}>
          <Wallet size={14} aria-hidden="true" />
          {health?.fee_payer_pubkey ? `${health.fee_payer_pubkey.slice(0, 6)}…${health.fee_payer_pubkey.slice(-5)}` : "Wallet API"}
        </span>
        <button type="button" className="icon-button" aria-label={t("Notifications", "Notificaciones")}>
          <Bell size={17} aria-hidden="true" />
          <i aria-hidden="true" />
        </button>
        <span className="avatar avatar-top mono" aria-label="Camila Roldán">
          CR
        </span>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-body">
        <Topbar />
        <main className="app-main">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
