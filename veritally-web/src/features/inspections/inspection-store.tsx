"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  demoFinding,
  demoRental,
  demoTelemetry,
  demoVehicle,
  type InspectionFinding,
} from "@/features/dashboard/dashboard-data";
import { canonicalJson, sha256Hex } from "@/lib/hash";

export const CAPTURE_KEYS = ["front", "left", "right", "rear", "dashboard"] as const;
export type CaptureKey = (typeof CAPTURE_KEYS)[number];
export type CapturePhase = "checkout" | "checkin";

export const CAPTURE_LABELS: Record<CaptureKey, string> = {
  front: "Frente",
  left: "Lateral izquierdo",
  right: "Lateral derecho",
  rear: "Trasera",
  dashboard: "Tablero / horómetro",
};

export type CaptureRecord = {
  key: CaptureKey;
  dataUrl: string | null;
  capturedAt: string | null;
};

export type Telemetry = {
  odometerStart: number;
  fuelStartPct: number;
  odometerEnd: number;
  fuelEndPct: number;
  confidence: number;
};

export type InspectionState = {
  checkout: CaptureRecord[];
  checkin: CaptureRecord[];
  telemetry: Telemetry;
  note: string;
  audioNote: string | null;
  findings: InspectionFinding[];
  baselineHash: string | null;
  actHash: string | null;
  analysisDone: boolean;
  ocrDone: boolean;
  settlementConfirmed: boolean;
};

type InspectionContextValue = InspectionState & {
  setCapture: (phase: CapturePhase, key: CaptureKey, dataUrl: string) => void;
  clearCapture: (phase: CapturePhase, key: CaptureKey) => void;
  setTelemetry: (field: keyof Telemetry, value: number) => void;
  setNote: (value: string) => void;
  setAudioNote: (value: string | null) => void;
  setFindingState: (id: string, state: InspectionFinding["state"]) => void;
  setAnalysisDone: (value: boolean) => void;
  setOcrDone: (value: boolean) => void;
  finalizeCheckout: () => Promise<string>;
  finalizeAct: () => Promise<string>;
  confirmSettlement: () => void;
  resetInspection: () => void;
};

const STORAGE_KEY = "veritally-mvp-inspection";

function emptyCaptures(): CaptureRecord[] {
  return CAPTURE_KEYS.map((key) => ({ key, dataUrl: null, capturedAt: null }));
}

const initialState: InspectionState = {
  checkout: emptyCaptures(),
  checkin: emptyCaptures(),
  telemetry: {
    odometerStart: demoTelemetry.odometerStart,
    fuelStartPct: demoTelemetry.fuelStartPct,
    odometerEnd: demoTelemetry.odometerEnd,
    fuelEndPct: demoTelemetry.fuelEndPct,
    confidence: demoTelemetry.confidence,
  },
  note: "",
  audioNote: null,
  findings: [{ ...demoFinding }],
  baselineHash: null,
  actHash: null,
  analysisDone: false,
  ocrDone: false,
  settlementConfirmed: false,
};

/** Estructura canónica del acta. Se comparte entre el generador y la vista. */
export function buildActPayload(state: InspectionState) {
  const approved = state.findings.filter((finding) => finding.state === "aprobado");
  const retained = approved.reduce((total, finding) => total + finding.amount, 0);

  return {
    rental_id: demoRental.id,
    vehicle: {
      id: demoVehicle.id,
      plate: demoVehicle.plate,
      model: demoVehicle.model,
    },
    timestamps: {
      check_out: demoRental.checkOut,
      check_in: demoRental.checkIn,
    },
    telemetry_ocr: {
      odometer_start: state.telemetry.odometerStart,
      odometer_end: state.telemetry.odometerEnd,
      fuel_start_pct: state.telemetry.fuelStartPct,
      fuel_end_pct: state.telemetry.fuelEndPct,
    },
    ai_inspection: {
      status: approved.length > 0 ? "DAMAGES_DETECTED" : "NO_DAMAGES",
      confidence: state.telemetry.confidence,
      findings: approved.map((finding) => ({
        zone: finding.zone,
        type: finding.type,
        description: finding.description,
        tariff_code: finding.tariffCode,
        estimated_cost_usdc: finding.amount,
      })),
      observation: state.note.trim() || null,
      audio_observation: state.audioNote ? "incluida" : null,
    },
    financial_settlement: {
      initial_deposit_usdc: demoRental.deposit,
      retained_usdc: retained,
      refunded_usdc: demoRental.deposit - retained,
    },
    evidence: {
      checkout_views: state.checkout.map((capture) => capture.key),
      checkin_views: state.checkin.map((capture) => capture.key),
    },
    baseline_hash: state.baselineHash,
  };
}

const InspectionContext = createContext<InspectionContextValue | null>(null);

export function InspectionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InspectionState>(initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<InspectionState>;
        // Hidratación única desde almacenamiento externo; no es un render en cascada.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState({ ...initialState, ...parsed });
      }
    } catch {
      // Estado inválido: se conserva el inicial sin interrumpir la operación.
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Una foto muy grande puede exceder la cuota; la app sigue funcionando en memoria.
    }
  }, [state, hydrated]);

  const value = useMemo<InspectionContextValue>(() => {
    function updateCaptures(
      phase: CapturePhase,
      update: (records: CaptureRecord[]) => CaptureRecord[],
    ) {
      setState((current) => ({
        ...current,
        [phase]: update(current[phase]),
      }));
    }

    return {
      ...state,

      setCapture(phase, key, dataUrl) {
        updateCaptures(phase, (records) =>
          records.map((record) =>
            record.key === key
              ? { ...record, dataUrl, capturedAt: new Date().toISOString() }
              : record,
          ),
        );
      },

      clearCapture(phase, key) {
        updateCaptures(phase, (records) =>
          records.map((record) =>
            record.key === key ? { ...record, dataUrl: null, capturedAt: null } : record,
          ),
        );
      },

      setTelemetry(field, fieldValue) {
        setState((current) => ({
          ...current,
          telemetry: { ...current.telemetry, [field]: fieldValue },
        }));
      },

      setNote(note) {
        setState((current) => ({ ...current, note }));
      },

      setAudioNote(audioNote) {
        setState((current) => ({ ...current, audioNote }));
      },

      setFindingState(id, findingState) {
        setState((current) => ({
          ...current,
          findings: current.findings.map((finding) =>
            finding.id === id ? { ...finding, state: findingState } : finding,
          ),
        }));
      },

      setAnalysisDone(analysisDone) {
        setState((current) => ({ ...current, analysisDone }));
      },

      setOcrDone(ocrDone) {
        setState((current) => ({ ...current, ocrDone }));
      },

      async finalizeCheckout() {
        const payload = canonicalJson({
          rentalId: demoRental.id,
          vehicleId: demoVehicle.id,
          plate: demoVehicle.plate,
          capturedAt: demoRental.checkOut,
          captures: state.checkout.map((capture) => ({
            view: capture.key,
            capturedAt: capture.capturedAt,
          })),
          telemetry: {
            odometerStart: state.telemetry.odometerStart,
            fuelStartPct: state.telemetry.fuelStartPct,
          },
        });
        const hash = await sha256Hex(payload);
        setState((current) => ({ ...current, baselineHash: hash }));
        return hash;
      },

      async finalizeAct() {
        const hash = await sha256Hex(canonicalJson(buildActPayload(state)));
        setState((current) => ({ ...current, actHash: hash }));
        return hash;
      },

      confirmSettlement() {
        setState((current) => ({ ...current, settlementConfirmed: true }));
      },

      resetInspection() {
        setState({ ...initialState, checkout: emptyCaptures(), checkin: emptyCaptures() });
      },
    };
  }, [state]);

  return <InspectionContext.Provider value={value}>{children}</InspectionContext.Provider>;
}

export function useInspection() {
  const context = useContext(InspectionContext);
  if (!context) {
    throw new Error("useInspection debe usarse dentro de InspectionProvider");
  }
  return context;
}
