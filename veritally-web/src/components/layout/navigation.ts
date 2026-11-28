import {
  ArrowLeftRight,
  BarChart3,
  Camera,
  CircleDollarSign,
  ClipboardCheck,
  FileCheck2,
  LayoutDashboard,
  ScanLine,
  Settings2,
  ShieldCheck,
  Truck,
} from "lucide-react";

export type Bilingual = { en: string; es: string };

export type NavGroupId = "ops" | "certification" | "system";

export type NavItem = {
  label: Bilingual;
  short: Bilingual;
  href: string;
  icon: typeof LayoutDashboard;
  group: NavGroupId;
  badge?: string;
};

export const navigation: NavItem[] = [
  { label: { en: "Overview", es: "Resumen" }, short: { en: "Overview", es: "Resumen" }, href: "/", icon: LayoutDashboard, group: "ops" },
  { label: { en: "Fleet", es: "Flota" }, short: { en: "Fleet", es: "Flota" }, href: "/fleet", icon: Truck, group: "ops", badge: "2" },
  { label: { en: "Rentals", es: "Alquileres" }, short: { en: "Rental", es: "Alquiler" }, href: "/rentals", icon: ArrowLeftRight, group: "ops", badge: "1" },
  { label: { en: "Check-Out", es: "Check-Out" }, short: { en: "Check-Out", es: "Salida" }, href: "/checkout", icon: Camera, group: "ops" },
  { label: { en: "Check-In", es: "Check-In" }, short: { en: "Check-In", es: "Devol." }, href: "/checkin", icon: ScanLine, group: "ops", badge: "1" },
  { label: { en: "Inspections", es: "Inspecciones" }, short: { en: "Inspections", es: "Inspec." }, href: "/inspections", icon: ClipboardCheck, group: "ops" },
  { label: { en: "Acts", es: "Actas" }, short: { en: "Acts", es: "Actas" }, href: "/acts", icon: FileCheck2, group: "certification" },
  { label: { en: "Settlements", es: "Liquidaciones" }, short: { en: "Settlements", es: "Liquid." }, href: "/settlements", icon: CircleDollarSign, group: "certification" },
  { label: { en: "Blockchain", es: "Blockchain" }, short: { en: "Chain", es: "Chain" }, href: "/blockchain", icon: ShieldCheck, group: "certification" },
  { label: { en: "Reports", es: "Reportes" }, short: { en: "Reports", es: "Reportes" }, href: "/reports", icon: BarChart3, group: "system" },
  { label: { en: "Settings", es: "Configuración" }, short: { en: "Settings", es: "Config." }, href: "/settings", icon: Settings2, group: "system" },
];

export const navGroups: { id: NavGroupId; label: Bilingual }[] = [
  { id: "ops", label: { en: "Operations", es: "Operación" } },
  { id: "certification", label: { en: "Certification", es: "Certificación" } },
  { id: "system", label: { en: "System", es: "Sistema" } },
];

export const quickNav = [
  navigation[0],
  navigation[2],
  navigation[3],
  navigation[4],
  navigation[6],
];
