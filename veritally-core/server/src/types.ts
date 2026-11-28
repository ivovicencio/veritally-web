import { z } from "zod";

export const TariffRuleSchema = z.object({
  code: z.string().min(1).max(64),
  label: z.string().min(1).max(200),
  cost_lamports: z.number().int().nonnegative(),
});
export type TariffRule = z.infer<typeof TariffRuleSchema>;

export const VehicleMetaSchema = z
  .object({
    unit_name: z.string().min(1),
    plate_or_serial: z.string().min(1),
    category: z.string().optional(),
    year: z.number().int().optional(),
  })
  .passthrough();
export type VehicleMeta = z.infer<typeof VehicleMetaSchema>;

export const RenterKeypairInputSchema = z
  .union([
    z.literal("demo"),
    z.string().min(2),
    z.array(z.number().int().min(0).max(255)).length(64),
    z.object({ secret_key: z.array(z.number().int().min(0).max(255)).length(64) }),
  ])
  .optional()
  .default("demo");

export const CheckoutRequestSchema = z.object({
  rental_id: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[\x20-\x7E]+$/, "rental_id must be ASCII and <= 32 chars"),
  vehicle_meta: VehicleMetaSchema,
  landlord_pubkey: z.string().min(32).max(64),
  renter_secret_or_demo_keypair: RenterKeypairInputSchema,
  deposit_lamports: z.number().int().positive(),
  tariff: z.array(TariffRuleSchema).min(1),
  checkout_photos: z.array(z.string().min(1)).default([]),
  dashboard_photo_start: z.string().min(1).optional(),
  odometer_start: z.number().nonnegative().optional(),
  fuel_start_pct: z.number().min(0).max(100).optional(),
  notes: z.string().optional(),
});
export type CheckoutRequest = z.infer<typeof CheckoutRequestSchema>;

export const InspectRequestSchema = z.object({
  checkin_photos: z.array(z.string().min(1)).default([]),
  dashboard_photo_end: z.string().min(1).optional(),
  voice_or_text_notes: z.string().optional(),
  voice_or_text_audio_base64: z
    .object({
      data: z.string().min(1),
      mime_type: z.string().default("audio/webm"),
    })
    .optional(),
  mock_scenario: z.enum(["clean", "damaged"]).optional(),
});
export type InspectRequest = z.infer<typeof InspectRequestSchema>;

export const DamageFindingSchema = z.object({
  zone: z.string().min(1),
  damage_type: z.string().min(1),
  description: z.string().min(1),
  matched_tariff_code: z.string().min(1),
  estimated_cost_lamports: z.number().int().nonnegative(),
  confidence: z.number().min(0).max(1),
});
export type DamageFinding = z.infer<typeof DamageFindingSchema>;

export const AiInspectionOutputSchema = z.object({
  odometer_end: z.number().nonnegative(),
  fuel_end_pct: z.number().min(0).max(100),
  damages_detected: z.array(DamageFindingSchema),
  confidence_score: z.number().min(0).max(1),
  total_deduction_lamports: z.number().int().nonnegative(),
  refund_lamports: z.number().int().nonnegative(),
  summary: z.string().min(1),
});
export type AiInspectionOutput = z.infer<typeof AiInspectionOutputSchema>;

export const SettleRequestSchema = z.object({
  draft_id: z.string().min(1).optional(),
  approved_deduction_lamports: z.number().int().nonnegative().optional(),
  approved_damages: z.array(DamageFindingSchema).optional(),
  odometer_end: z.number().nonnegative().optional(),
  fuel_end_pct: z.number().min(0).max(100).optional(),
  inspector_notes: z.string().optional(),
  summary: z.string().optional(),
});
export type SettleRequest = z.infer<typeof SettleRequestSchema>;

export interface CheckoutBundle {
  schema_version: "1.0";
  rental_id: string;
  created_at: string;
  pda_address: string;
  landlord_pubkey: string;
  renter_pubkey: string;
  authority_pubkey: string;
  fee_payer_pubkey: string;
  deposit_lamports: number;
  vehicle_meta: VehicleMeta;
  telemetry_start: {
    odometer_start: number;
    fuel_start_pct: number;
    extracted_by: "gemini" | "fallback" | "provided";
  };
  tariff: TariffRule[];
  evidence_hashes: {
    checkout_photos: string[];
    dashboard_photo_start: string | null;
  };
  notes: string;
}

export interface InspectionDraft {
  draft_id: string;
  rental_id: string;
  created_at: string;
  model_used: string;
  used_mock: boolean;
  notes_input: string;
  evidence_hashes: {
    checkin_photos: string[];
    dashboard_photo_end: string | null;
  };
  report: AiInspectionOutput;
}

export interface SettledCanonicalBundle {
  schema_version: "1.0";
  rental_id: string;
  checkout_timestamp: string;
  settled_timestamp: string;
  pda_address: string;
  landlord_pubkey: string;
  renter_pubkey: string;
  authority_pubkey: string;
  checkout_hash_hex: string;
  vehicle_meta: VehicleMeta;
  telemetry_start: {
    odometer_start: number;
    fuel_start_pct: number;
  };
  telemetry_end: {
    odometer_end: number;
    fuel_end_pct: number;
  };
  inspection_approved: {
    draft_id: string | null;
    model_used: string;
    used_mock: boolean;
    confidence_score: number;
    damages_detected: DamageFinding[];
    summary: string;
    inspector_notes: string;
  };
  financial_breakdown: {
    deposit_lamports: number;
    deduction_lamports: number;
    refund_lamports: number;
  };
  evidence_references: {
    checkout_photo_hashes: string[];
    dashboard_start_hash: string | null;
    checkin_photo_hashes: string[];
    dashboard_end_hash: string | null;
  };
}

export interface SettlementReceipt {
  rental_id: string;
  pda_address: string;
  checkout_hash_hex: string;
  checkin_hash_hex: string;
  deduction_lamports: number;
  refund_lamports: number;
  tx_signature: string;
  explorer_url: string;
  settled_at: string;
}
