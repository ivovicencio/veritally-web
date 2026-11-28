/**
 * Datos de ejemplo para el Check-Out.
 *
 * Se usan para precargar el formulario y poder demostrar el flujo sin tipear
 * todo a mano. Son valores editables: el operador puede cambiarlos y las
 * imágenes siempre las sube el usuario desde el panel de capturas.
 */
export type CheckoutTemplate = {
  unitName: string;
  plate: string;
  category: string;
  landlordPubkey: string;
  depositSol: string;
  tariffCode: string;
  tariffLabel: { en: string; es: string };
  tariffSol: string;
  odometerStart: number;
  fuelStartPct: number;
};

export const CHECKOUT_TEMPLATES: CheckoutTemplate[] = [
  {
    unitName: "Toyota Hilux 4x4 SRV",
    plate: "AB123CD",
    category: "Pickup 4x4",
    landlordPubkey: "62PLH4scxgCwaKLdhVx88aRDbSE1nazhpMDxUWE5CYQ7",
    depositSol: "0.5",
    tariffCode: "DMG-PANEL",
    tariffLabel: { en: "Body panel or sheet damage", es: "Daño de chapa o panel" },
    tariffSol: "0.05",
    odometerStart: 48210,
    fuelStartPct: 87,
  },
  {
    unitName: "Ford Ranger XLT 4x4",
    plate: "AC456DE",
    category: "Pickup 4x4",
    landlordPubkey: "Hc3nqv78gffnQ2gjGwUVpnTGXhHUJpaS6BrHuDXp6yRL",
    depositSol: "0.45",
    tariffCode: "DMG-GLASS",
    tariffLabel: { en: "Glass or windshield", es: "Cristal o parabrisas" },
    tariffSol: "0.08",
    odometerStart: 31540,
    fuelStartPct: 72,
  },
  {
    unitName: "Volkswagen Amarok V6",
    plate: "AD789FG",
    category: "Pickup 4x4",
    landlordPubkey: "NUwSqHr3YjCQWQFV5rjFsMWrkYgmmRdPdFJoeuRwpFoe",
    depositSol: "0.6",
    tariffCode: "DMG-TIRE",
    tariffLabel: { en: "Tire or wheel", es: "Cubierta o llanta" },
    tariffSol: "0.06",
    odometerStart: 62480,
    fuelStartPct: 64,
  },
];

export const DEFAULT_CHECKOUT_TEMPLATE = CHECKOUT_TEMPLATES[0];
