"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navGroups, navigation, quickNav } from "@/components/layout/navigation";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const revealActiveLink = () => {
      const nav = navRef.current;
      if (!nav || nav.getClientRects().length === 0) return;

      const activeLink = nav.querySelector<HTMLElement>('.nav-link[aria-current="page"]');
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      activeLink?.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    };

    revealActiveLink();
    window.addEventListener("resize", revealActiveLink);
    return () => window.removeEventListener("resize", revealActiveLink);
  }, [pathname]);

  return (
    <nav ref={navRef} className="side-nav" aria-label="Navegación principal">
      {navGroups.map((group) => (
        <div className="nav-group" key={group}>
          <p className="nav-group-title">{group}</p>
          <ul>
            {navigation
              .filter((item) => item.group === group)
              .map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={active ? "nav-link active" : "nav-link"}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                    >
                      <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                      <span>{item.label}</span>
                      {item.badge && <em className="mono">{item.badge}</em>}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="bottom-nav" aria-label="Navegación rápida">
      {quickNav.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? "bottom-link active" : "bottom-link"}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
            <span>{item.short}</span>
          </Link>
        );
      })}
    </nav>
  );
}
