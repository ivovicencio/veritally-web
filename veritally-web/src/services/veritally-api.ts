import { tr } from "@/lib/i18n";

export const apiBaseUrl =
  process.env.NEXT_PUBLIC_VERITALLY_API_URL?.replace(/\/$/, "") ??
  "http://localhost:3001";

export type ApiHealth = {
  status: string;
  service: string;
  port: number;
  solana_rpc_url: string;
  program_id: string;
  fee_payer_pubkey: string;
  fee_payer_balance_lamports: number;
  gemini_configured: boolean;
  gemini_model: string | null;
  demo_mock_ai: boolean;
  demo_mode?: boolean;
  transactions_available?: boolean;
  solana_status?: string;
  solana_missing?: string[];
};

export type TariffRule = {
  code: string;
  label: string;
  cost_lamports: number;
};

export type DamageFinding = {
  zone: string;
  damage_type: string;
  description: string;
  matched_tariff_code: string | null;
  estimated_cost_lamports: number;
  confidence: number;
};

export type CheckoutRequest = {
  rental_id: string;
  vehicle_meta: {
    unit_name: string;
    plate_or_serial: string;
    category?: string;
    year?: number;
  };
  landlord_pubkey: string;
  renter_secret_or_demo_keypair?: string | number[] | { secret_key: number[] };
  deposit_lamports: number;
  tariff: TariffRule[];
  checkout_photos: string[];
  dashboard_photo_start?: string;
  odometer_start?: number;
  fuel_start_pct?: number;
  notes?: string;
};

export type CheckoutResponse = {
  rental_id: string;
  pda_address: string | null;
  checkout_hash_hex: string;
  tx_signature: string | null;
  explorer_url: string | null;
  status: string;
  telemetry_start?: {
    odometer_start?: number;
    fuel_start_pct?: number;
    extracted_by?: string;
  };
  landlord_pubkey: string;
  renter_pubkey: string;
  demo_mode?: boolean;
};

export type InspectResponse = {
  rental_id: string;
  draft_id: string;
  model_used: string;
  used_mock: boolean;
  odometer_end: number | null;
  fuel_end_pct: number | null;
  damages_detected: DamageFinding[];
  confidence_score: number;
  total_deduction_lamports: number;
  refund_lamports: number;
  summary: string;
};

export type SettleRequest = {
  draft_id?: string;
  approved_deduction_lamports?: number;
  approved_damages?: DamageFinding[];
  odometer_end?: number;
  fuel_end_pct?: number;
  inspector_notes?: string;
  summary?: string;
};

export type SettleResponse = {
  rental_id: string;
  status: string;
  checkout_hash_hex: string;
  checkin_hash_hex: string;
  deduction_lamports: number;
  refund_lamports: number;
  tx_signature: string | null;
  explorer_url: string | null;
  audit_bundle_url: string;
  demo_mode?: boolean;
};

export type VerifyResponse = {
  is_valid: boolean;
  onchain_checkin_hash: string | null;
  computed_file_hash: string;
  checkout_hash_matches: boolean;
  checkin_hash_matches?: boolean;
  onchain_state: {
    pda_address: string | null;
    landlord: string;
    renter: string;
    rental_id: string;
    deposit_lamports: number;
    deduction_lamports: number;
    checkout_hash_hex: string;
    checkin_hash_hex: string | null;
    status: string;
  };
  bundle: Record<string, unknown>;
  receipt: {
    tx_signature: string | null;
    explorer_url: string | null;
    settled_at: string | null;
  };
  demo_mode?: boolean;
};

type ErrorPayload = { error?: string; message?: string; details?: unknown };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(tr(`Could not reach VeriTally Core at ${apiBaseUrl}.`, `No se pudo conectar con VeriTally Core en ${apiBaseUrl}.`));
  }

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const error = payload as ErrorPayload;
    const detail = Array.isArray(error.details) ? ` ${error.details.join(" ")}` : "";
    throw new Error(error.message ?? error.error ?? `Error ${response.status}.${detail}`);
  }

  return payload as T;
}

export const veritallyApi = {
  health: () => request<ApiHealth>("/api/health"),
  checkout: (body: CheckoutRequest) => request<CheckoutResponse>("/api/rentals/checkout", { method: "POST", body: JSON.stringify(body) }),
  inspect: (rentalId: string, body: { checkin_photos: string[]; dashboard_photo_end?: string; voice_or_text_notes?: string; voice_or_text_audio_base64?: { data: string; mime_type?: string } }) => request<InspectResponse>(`/api/rentals/${encodeURIComponent(rentalId)}/inspect`, { method: "POST", body: JSON.stringify(body) }),
  settle: (rentalId: string, body: SettleRequest) => request<SettleResponse>(`/api/rentals/${encodeURIComponent(rentalId)}/settle`, { method: "POST", body: JSON.stringify(body) }),
  verify: (rentalId: string) => request<VerifyResponse>(`/api/rentals/${encodeURIComponent(rentalId)}/verify`),
  bundle: (rentalId: string) => request<Record<string, unknown>>(`/api/rentals/${encodeURIComponent(rentalId)}/bundle`),
};

export function lamportsToSol(lamports: number) {
  return lamports / 1_000_000_000;
}

export function solToLamports(sol: number) {
  return Math.round(sol * 1_000_000_000);
}
