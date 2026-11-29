"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { veritallyApi, type ApiHealth, type CheckoutRequest, type CheckoutResponse, type DamageFinding, type InspectResponse, type SettleResponse, type VerifyResponse } from "@/services/veritally-api";
import { tr } from "@/lib/i18n";

export const CAPTURE_KEYS = ["front", "left", "right", "rear", "dashboard"] as const;
export type CaptureKey = (typeof CAPTURE_KEYS)[number];
export type CapturePhase = "checkout" | "checkin";
export const CAPTURE_LABELS: Record<CaptureKey, { en: string; es: string }> = {
  front: { en: "Front", es: "Frente" },
  left: { en: "Left side", es: "Lateral izquierdo" },
  right: { en: "Right side", es: "Lateral derecho" },
  rear: { en: "Rear", es: "Trasera" },
  dashboard: { en: "Dashboard / odometer", es: "Tablero / horómetro" },
};

export type FindingState = "propuesto" | "aprobado" | "rechazado";
export const FINDING_STATE_LABELS: Record<FindingState, { en: string; es: string }> = {
  propuesto: { en: "proposed", es: "propuesto" },
  aprobado: { en: "approved", es: "aprobado" },
  rechazado: { en: "rejected", es: "rechazado" },
};

export type CaptureRecord = { key: CaptureKey; dataUrl: string | null; capturedAt: string | null };
export type Telemetry = { odometerStart: number | null; fuelStartPct: number | null; odometerEnd: number | null; fuelEndPct: number | null; confidence: number | null };
export type InspectionFinding = DamageFinding & { id: string; zoneLabel: string; typeLabel: string; state: FindingState };
export type RentalRecord = { id: string; vehicle: string; plate: string; landlordPubkey: string; depositLamports: number; tariff: CheckoutRequest["tariff"]; status: string; checkoutHash: string; explorerUrl: string | null; pdaAddress: string | null; txSignature: string | null; createdAt: string; checkoutResponse?: CheckoutResponse; inspection?: InspectResponse; settlement?: SettleResponse; verification?: VerifyResponse };

export type InspectionState = {
  rentals: RentalRecord[];
  activeRentalId: string | null;
  checkout: CaptureRecord[];
  checkin: CaptureRecord[];
  telemetry: Telemetry;
  note: string;
  audioNote: string | null;
  findings: InspectionFinding[];
  baselineHash: string | null;
  actHash: string | null;
  draftId: string | null;
  analysisDone: boolean;
  ocrDone: boolean;
  settlementConfirmed: boolean;
  health: ApiHealth | null;
  healthError: string | null;
};

type InspectionContextValue = InspectionState & {
  activeRental: RentalRecord | null;
  /** Indica si el estado ya se restauró desde el almacenamiento del navegador. */
  hydrated: boolean;
  setActiveRentalId: (id: string) => void;
  setCapture: (phase: CapturePhase, key: CaptureKey, dataUrl: string) => void;
  clearCapture: (phase: CapturePhase, key: CaptureKey) => void;
  setTelemetry: (field: keyof Telemetry, value: number | null) => void;
  setNote: (value: string) => void;
  setAudioNote: (value: string | null) => void;
  setFindingState: (id: string, state: InspectionFinding["state"]) => void;
  createCheckout: (body: CheckoutRequest) => Promise<CheckoutResponse>;
  analyzeCheckin: () => Promise<InspectResponse>;
  settleRental: () => Promise<SettleResponse>;
  verifyRental: (rentalId?: string) => Promise<VerifyResponse>;
  getBundle: (rentalId?: string) => Promise<Record<string, unknown>>;
  resetInspection: () => void;
  resetCheckout: () => void;
};

const STORAGE_KEY = "veritally-mvp-inspection-v2";
const RENTALS_KEY = "veritally-rentals-v1";
function emptyCaptures(): CaptureRecord[] { return CAPTURE_KEYS.map((key) => ({ key, dataUrl: null, capturedAt: null })); }
const initialState: InspectionState = {
  rentals: [], activeRentalId: null, checkout: emptyCaptures(), checkin: emptyCaptures(),
  telemetry: { odometerStart: null, fuelStartPct: null, odometerEnd: null, fuelEndPct: null, confidence: null },
  note: "", audioNote: null, findings: [], baselineHash: null, actHash: null, draftId: null,
  analysisDone: false, ocrDone: false, settlementConfirmed: false, health: null, healthError: null,
};

function toFinding(damage: DamageFinding, index: number): InspectionFinding {
  return { ...damage, id: `${damage.matched_tariff_code ?? "damage"}-${index}`, zoneLabel: damage.zone, typeLabel: damage.damage_type, state: "propuesto" };
}
function audioPayload(dataUrl: string | null) {
  if (!dataUrl) return undefined;
  const comma = dataUrl.indexOf(",");
  const header = comma >= 0 ? dataUrl.slice(0, comma) : "";
  const data = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const mime = header.match(/^data:([^;]+)/)?.[1];
  return { data, ...(mime ? { mime_type: mime } : {}) };
}

const InspectionContext = createContext<InspectionContextValue | null>(null);

export function InspectionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InspectionState>(initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      const rentalIndex = localStorage.getItem(RENTALS_KEY);
      const parsed = stored ? JSON.parse(stored) as Partial<InspectionState> : {};
      const rentals = rentalIndex ? JSON.parse(rentalIndex) as RentalRecord[] : parsed.rentals ?? [];
      const activeId = parsed.activeRentalId ?? rentals[0]?.id ?? null;
      const activeRental = rentals.find((rental) => rental.id === activeId);
      // Recover the baseline hash from the persisted rental when session state is stale or missing.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({
        ...initialState,
        ...parsed,
        rentals,
        activeRentalId: activeId,
        baselineHash: activeRental?.checkoutHash || parsed.baselineHash || null,
      });
    } catch {
      setState(initialState);
    }
    setHydrated(true);
    void veritallyApi.health().then((health) => setState((current) => ({ ...current, health, healthError: null }))).catch((cause: unknown) => setState((current) => ({ ...current, healthError: cause instanceof Error ? cause.message : tr("Could not query the service status.", "No se pudo consultar el estado del servicio.") })));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(RENTALS_KEY, JSON.stringify(state.rentals));
    } catch {
      // Capturas grandes pueden exceder el almacenamiento del navegador; la sesión sigue en memoria.
    }
  }, [state, hydrated]);

  const value = useMemo<InspectionContextValue>(() => {
    const activeRental = state.rentals.find((rental) => rental.id === state.activeRentalId) ?? null;
    const updateRental = (id: string, update: (rental: RentalRecord) => RentalRecord) => setState((current) => ({
      ...current,
      rentals: current.rentals.map((rental) => rental.id === id ? update(rental) : rental),
    }));

    return {
      ...state, activeRental, hydrated,
      setActiveRentalId(id) { setState((current) => { const rental = current.rentals.find((item) => item.id === id); return { ...current, activeRentalId: id, checkout: emptyCaptures(), checkin: emptyCaptures(), note: "", audioNote: null, findings: rental?.inspection?.damages_detected.map(toFinding) ?? [], baselineHash: rental?.checkoutHash ?? null, actHash: rental?.settlement?.checkin_hash_hex ?? null, draftId: rental?.inspection?.draft_id ?? null, analysisDone: Boolean(rental?.inspection), ocrDone: Boolean(rental?.inspection), settlementConfirmed: Boolean(rental?.settlement), telemetry: { odometerStart: rental?.checkoutResponse?.telemetry_start?.odometer_start ?? null, fuelStartPct: rental?.checkoutResponse?.telemetry_start?.fuel_start_pct ?? null, odometerEnd: rental?.inspection?.odometer_end ?? null, fuelEndPct: rental?.inspection?.fuel_end_pct ?? null, confidence: rental?.inspection?.confidence_score ?? null } }; }); },
      setCapture(phase, key, dataUrl) { setState((current) => ({ ...current, [phase]: current[phase].map((capture) => capture.key === key ? { ...capture, dataUrl, capturedAt: new Date().toISOString() } : capture) })); },
      clearCapture(phase, key) { setState((current) => ({ ...current, [phase]: current[phase].map((capture) => capture.key === key ? { ...capture, dataUrl: null, capturedAt: null } : capture) })); },
      setTelemetry(field, fieldValue) { setState((current) => ({ ...current, telemetry: { ...current.telemetry, [field]: fieldValue } })); },
      setNote(note) { setState((current) => ({ ...current, note })); },
      setAudioNote(audioNote) { setState((current) => ({ ...current, audioNote })); },
      setFindingState(id, findingState) { setState((current) => ({ ...current, findings: current.findings.map((finding) => finding.id === id ? { ...finding, state: findingState } : finding) })); },
      async createCheckout(body) {
        const response = await veritallyApi.checkout(body);
        const rental: RentalRecord = { id: response.rental_id, vehicle: body.vehicle_meta.unit_name, plate: body.vehicle_meta.plate_or_serial, landlordPubkey: response.landlord_pubkey, depositLamports: body.deposit_lamports, tariff: body.tariff, status: response.status, checkoutHash: response.checkout_hash_hex, explorerUrl: response.explorer_url, pdaAddress: response.pda_address, txSignature: response.tx_signature, createdAt: new Date().toISOString(), checkoutResponse: response };
        setState((current) => ({ ...current, rentals: [rental, ...current.rentals.filter((item) => item.id !== rental.id)], activeRentalId: rental.id, baselineHash: response.checkout_hash_hex, telemetry: { ...current.telemetry, odometerStart: response.telemetry_start?.odometer_start ?? body.odometer_start ?? null, fuelStartPct: response.telemetry_start?.fuel_start_pct ?? body.fuel_start_pct ?? null } }));
        return response;
      },
      async analyzeCheckin() {
        if (!activeRental) throw new Error(tr("Select an active rental before analyzing the return.", "Seleccioná un alquiler activo antes de analizar la devolución."));
        const data = state.checkin.filter((capture) => capture.key !== "dashboard").flatMap((capture) => capture.dataUrl ? [capture.dataUrl] : []);
        const dashboardPhoto = state.checkin.find((capture) => capture.key === "dashboard")?.dataUrl ?? undefined;
        const response = await veritallyApi.inspect(activeRental.id, { checkin_photos: data, ...(dashboardPhoto ? { dashboard_photo_end: dashboardPhoto } : {}), ...(state.note.trim() ? { voice_or_text_notes: state.note.trim() } : {}), ...(state.audioNote ? { voice_or_text_audio_base64: audioPayload(state.audioNote) } : {}) });
        updateRental(activeRental.id, (rental) => ({ ...rental, inspection: response }));
        setState((current) => ({ ...current, draftId: response.draft_id, findings: response.damages_detected.map(toFinding), telemetry: { ...current.telemetry, odometerEnd: response.odometer_end, fuelEndPct: response.fuel_end_pct, confidence: response.confidence_score }, analysisDone: true, ocrDone: true }));
        return response;
      },
      async settleRental() {
        if (!activeRental) throw new Error(tr("No rental selected.", "No hay un alquiler seleccionado."));
        const approved = state.findings.filter((finding) => finding.state === "aprobado");
        const damages = approved.map(({ zone, damage_type, description, matched_tariff_code, estimated_cost_lamports, confidence }) => ({ zone, damage_type, description, matched_tariff_code, estimated_cost_lamports, confidence }));
        const response = await veritallyApi.settle(activeRental.id, { ...(state.draftId ? { draft_id: state.draftId } : {}), approved_deduction_lamports: damages.reduce((sum, finding) => sum + finding.estimated_cost_lamports, 0), approved_damages: damages, ...(state.telemetry.odometerEnd !== null ? { odometer_end: state.telemetry.odometerEnd } : {}), ...(state.telemetry.fuelEndPct !== null ? { fuel_end_pct: state.telemetry.fuelEndPct } : {}), ...(state.note.trim() ? { inspector_notes: state.note.trim() } : {}), ...(activeRental.inspection?.summary ? { summary: activeRental.inspection.summary } : {}) });
        updateRental(activeRental.id, (rental) => ({ ...rental, status: response.status, settlement: response }));
        setState((current) => ({ ...current, settlementConfirmed: true, actHash: response.checkin_hash_hex }));
        return response;
      },
      async verifyRental(rentalId = activeRental?.id) {
        if (!rentalId) throw new Error(tr("No rental selected.", "No hay un alquiler seleccionado."));
        const verification = await veritallyApi.verify(rentalId);
        updateRental(rentalId, (rental) => ({ ...rental, verification }));
        return verification;
      },
      async getBundle(rentalId = activeRental?.id) {
        if (!rentalId) throw new Error(tr("No rental selected.", "No hay un alquiler seleccionado."));
        return veritallyApi.bundle(rentalId);
      },
      resetInspection() { setState((current) => ({ ...initialState, rentals: current.rentals, activeRentalId: null })); },
      resetCheckout() { setState((current) => ({ ...current, activeRentalId: null, checkout: emptyCaptures(), checkin: emptyCaptures(), telemetry: { odometerStart: null, fuelStartPct: null, odometerEnd: null, fuelEndPct: null, confidence: null }, note: "", audioNote: null, findings: [], baselineHash: null, actHash: null, draftId: null, analysisDone: false, ocrDone: false, settlementConfirmed: false })); },
    };
  }, [state, hydrated]);

  return <InspectionContext.Provider value={value}>{children}</InspectionContext.Provider>;
}

export function useInspection() {
  const context = useContext(InspectionContext);
  if (!context) throw new Error("useInspection debe usarse dentro de InspectionProvider");
  return context;
}
