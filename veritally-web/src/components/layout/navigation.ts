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

export type NavGroup = "Operación" | "Certificación" | "Sistema";

export type NavItem = {
  label: string;
  short: string;
  href: string;
  icon: typeof LayoutDashboard;
  group: NavGroup;
  badge?: string;
};

export const navigation: NavItem[] = [
  { label: "Resumen", short: "Resumen", href: "/", icon: LayoutDashboard, group: "Operación" },
  { label: "Flota", short: "Flota", href: "/fleet", icon: Truck, group: "Operación", badge: "2" },
  { label: "Alquileres", short: "Alquiler", href: "/rentals", icon: ArrowLeftRight, group: "Operación", badge: "1" },
  { label: "Check-Out", short: "Salida", href: "/checkout", icon: Camera, group: "Operación" },
  { label: "Check-In", short: "Devol.", href: "/checkin", icon: ScanLine, group: "Operación", badge: "1" },
  { label: "Inspecciones", short: "Inspec.", href: "/inspections", icon: ClipboardCheck, group: "Operación" },
  { label: "Actas", short: "Actas", href: "/acts", icon: FileCheck2, group: "Certificación" },
  { label: "Liquidaciones", short: "Liquid.", href: "/settlements", icon: CircleDollarSign, group: "Certificación" },
  { label: "Blockchain", short: "Chain", href: "/blockchain", icon: ShieldCheck, group: "Certificación" },
  { label: "Reportes", short: "Reportes", href: "/reports", icon: BarChart3, group: "Sistema" },
  { label: "Configuración", short: "Config.", href: "/settings", icon: Settings2, group: "Sistema" },
];

export const navGroups: NavGroup[] = ["Operación", "Certificación", "Sistema"];

export const quickNav = [
  navigation[0],
  navigation[2],
  navigation[3],
  navigation[4],
  navigation[6],
];
