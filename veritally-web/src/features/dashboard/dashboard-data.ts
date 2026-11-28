/**
 * Datos de demostración del MVP VeriTally.
 * Los valores coinciden con la documentación funcional; nada de esto se
 * presenta como una operación real en chain.
 */

export type RentalRow = {
  id: string;
  vehicle: string;
  plate: string;
  driver: string;
  due: string;
  state: "Devolución" | "En curso";
  tone: "warning" | "blue";
  deposit: number;
  chainStatus: string;
};

export type ActivityEvent = {
  time: string;
  title: string;
  detail: string;
  type: "check" | "verified" | "deposit";
};

export type CaptureStep = {
  view: string;
  detail: string;
  done: boolean;
};

export type FleetAsset = {
  id: string;
  vehicle: string;
  state: "En patio" | "En ruta" | "Disponible" | "Mantenimiento";
  tone: "blue" | "green" | "yellow" | "muted";
  updated: string;
};

export type DamageFinding = {
  zone: string;
  type: string;
  severity: "Leve" | "Media" | "Alta";
  confidence: number;
  amount: number;
  state: "Propuesto" | "Aprobado";
};

export type ChainRecord = {
  label: string;
  rentalId: string;
  hash: string;
  amount: string;
  state: "Confirmado" | "Pendiente";
  when: string;
};

export type TariffItem = {
  code: string;
  label: string;
  amount: number;
};

export type InspectionFinding = {
  id: string;
  zone: string;
  zoneLabel: string;
  type: string;
  typeLabel: string;
  description: string;
  tariffCode: string;
  amount: number;
  confidence: number;
  state: "propuesto" | "aprobado" | "rechazado";
};

export const demoVehicle = {
  id: "VH-HILUX-01",
  model: "Toyota Hilux 4x4",
  plate: "AA123BB",
  kind: "Vehículo",
  state: "Alquilada",
} as const;

export const demoRental = {
  id: "VT-2026-0042",
  vehicleId: demoVehicle.id,
  driver: "Martín Ríos",
  deposit: 500,
  currency: "USDC",
  tariffId: "TAR-HILUX-01",
  chainStatus: "ACTIVE_RENTAL",
  checkOut: "2026-11-28T09:00:00Z",
  checkIn: "2026-11-28T15:30:00Z",
} as const;

export const demoTariff: TariffItem[] = [
  { code: "DENT_MINOR", label: "Abolladura leve", amount: 80 },
  { code: "SCRATCH_DEEP", label: "Rayón profundo", amount: 50 },
  { code: "SAFETY_KIT_MISSING", label: "Faltante kit de seguridad", amount: 30 },
  { code: "FUEL_DIFF", label: "Diferencia de combustible", amount: 25 },
];

export const demoTelemetry = {
  odometerStart: 48100,
  odometerEnd: 48320,
  fuelStartPct: 100,
  fuelEndPct: 100,
  confidence: 0.94,
} as const;

export const demoFinding: InspectionFinding = {
  id: "find-01",
  zone: "right_rear_door",
  zoneLabel: "Puerta trasera derecha",
  type: "dent",
  typeLabel: "Abolladura",
  description:
    "Abolladura nueva detectada en puerta trasera derecha respecto al Check-Out.",
  tariffCode: "DENT_MINOR",
  amount: 80,
  confidence: 0.94,
  state: "propuesto",
};

export const demoCaptures: CaptureStep[] = [
  { view: "Frente", detail: "T0 · 09:00", done: true },
  { view: "Lateral izquierdo", detail: "T0 · 09:00", done: true },
  { view: "Lateral derecho", detail: "T0 · 09:00", done: true },
  { view: "Trasera", detail: "T0 · 09:00", done: true },
  { view: "Tablero / horómetro", detail: "T0 · 09:00", done: true },
];

export const demoRentals: RentalRow[] = [
  {
    id: demoRental.id,
    vehicle: demoVehicle.model,
    plate: demoVehicle.plate,
    driver: demoRental.driver,
    due: "Hoy · 15:30",
    state: "Devolución",
    tone: "warning",
    deposit: 500,
    chainStatus: demoRental.chainStatus,
  },
];

export const demoFleet: FleetAsset[] = [
  {
    id: demoVehicle.id,
    vehicle: demoVehicle.model,
    state: "En patio",
    tone: "yellow",
    updated: "15:30",
  },
];

export const demoActivity: ActivityEvent[] = [
  {
    time: "15:30",
    title: "Devolución registrada",
    detail: "VT-2026-0042 · Toyota Hilux 4x4",
    type: "check",
  },
  {
    time: "09:00",
    title: "Línea base T0 registrada",
    detail: "VT-2026-0042 · 5 vistas guiadas",
    type: "verified",
  },
  {
    time: "09:00",
    title: "Depósito en escrow",
    detail: "VT-2026-0042 · 500 USDC · demo",
    type: "deposit",
  },
];

export const demoFindings: DamageFinding[] = [
  {
    zone: demoFinding.zoneLabel,
    type: demoFinding.typeLabel,
    severity: "Leve",
    confidence: 94,
    amount: 80,
    state: "Propuesto",
  },
];

export const demoSettlement = {
  deposit: 500,
  proposed: 80,
  refund: 420,
  currency: "USDC",
  state: "Revisión humana",
} as const;

export const demoChain: ChainRecord[] = [
  {
    label: "Depósito en escrow",
    rentalId: demoRental.id,
    hash: "—",
    amount: "500 USDC",
    state: "Pendiente",
    when: "09:00",
  },
  {
    label: "Acta final",
    rentalId: demoRental.id,
    hash: "—",
    amount: "80 USDC",
    state: "Pendiente",
    when: "15:30",
  },
];

export const demoEvidence = {
  rentalId: demoRental.id,
  vehicle: demoVehicle.model,
  plate: demoVehicle.plate,
  driver: demoRental.driver,
  deposit: "500 USDC",
  capturedAt: "09:00",
  coordinates: "—",
  baselineHash: "—",
} as const;
