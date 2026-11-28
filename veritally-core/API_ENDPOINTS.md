# VeriTally Core — Guía de Endpoints REST para el Frontend

**Base URL local:** `http://localhost:3001`  
**Content-Type:** `application/json` (límite de payload: `50mb` para imágenes en Base64)  
**CORS:** Habilitado (`*`)

---

## Flujo Recomendado en el Frontend

1. **`GET /api/health`** → Verificar conexión con Solana Devnet, Program ID, saldo del sponsor y disponibilidad de Gemini.
2. **`POST /api/rentals/checkout`** → Registrar Check-Out, calcular `checkout_hash` canónico y bloquear garantía en Solana Devnet (`Active`).
3. **`POST /api/rentals/:rentalId/inspect`** → Enviar fotos de devolución + tablero + notas/audio para obtener el dictamen estructurado de la IA y un `draft_id`.
4. **`POST /api/rentals/:rentalId/settle`** → Confirmar (o ajustar manualmente) el dictamen del `draft_id`, generar el Acta Final Canónica y liquidar *gasless* on-chain (`Settled`).
5. **`GET /api/rentals/:rentalId/verify`** → Auditar criptográficamente el acta contra el estado real on-chain en Solana Devnet (`is_valid: true`).
6. **`GET /api/rentals/:rentalId/bundle`** *(opcional)* → Descargar el JSON canónico exacto cuyo SHA-256 vive on-chain.

---

## 1. `GET /api/health`

Comprueba estado del servidor, RPC de Solana, balance de la wallet sponsor (`fee_payer`) y configuración de Gemini.

### Request
Sin parámetros.

```bash
curl -s http://localhost:3001/api/health
```

### Response `200 OK`
```json
{
  "status": "ok",
  "service": "veritally-core-backend",
  "port": 3001,
  "solana_rpc_url": "https://api.devnet.solana.com",
  "program_id": "9XHTA8o7YRSkDSJwyrLhm3uUDsT54ZRDAbj53hcpFsVL",
  "fee_payer_pubkey": "L9JNv79rodAjq1zBGLPba7k26CNew2asv5TNADgvmLF",
  "fee_payer_balance_lamports": 5000000000,
  "gemini_configured": true,
  "gemini_model": "gemini-3.8-flash",
  "demo_mock_ai": false
}
```

---

## 2. `POST /api/rentals/checkout`

Registra la entrega del vehículo/maquinaria (T0), extrae telemetría inicial si se envía foto de tablero, calcula el `checkout_hash` determinista (SHA-256), persiste `<rental_id>_checkout.json` y ejecuta `initialize_rental` en Solana Devnet con gas patrocinado por el backend.

### Parámetros del Body (`application/json`)

| Campo | Tipo | Requerido | Descripción |
| --- | --- | --- | --- |
| `rental_id` | `string` | **Sí** | Identificador único ASCII (1 a 32 caracteres). |
| `vehicle_meta` | `object` | **Sí** | Metadatos de la unidad (`unit_name`, `plate_or_serial`, opcionales `category`, `year`, etc.). |
| `landlord_pubkey` | `string` | **Sí** | Clave pública Solana (Base58) de la empresa arrendadora que recibe deducciones. |
| `renter_secret_or_demo_keypair` | `string \| number[] \| object` | No | Default `"demo"` (usa wallet demo determinista fondeada por el sponsor). También acepta array JSON `[...64 bytes]` o `{ "secret_key": [...] }`. |
| `deposit_lamports` | `number` (int > 0) | **Sí** | Monto de garantía en lamports (`1 SOL = 1_000_000_000 lamports`). |
| `tariff` | `TariffRule[]` | **Sí** | Mínimo 1 regla: `{ "code": string, "label": string, "cost_lamports": int >= 0 }`. |
| `checkout_photos` | `string[]` | No (default `[]`) | Fotos iniciales en `data:image/...;base64,...`, Base64 puro o URL HTTP(S). |
| `dashboard_photo_start` | `string` | No | Foto del tablero inicial para OCR automático de odómetro y combustible. |
| `odometer_start` | `number` (>= 0) | No | Odómetro/horómetro inicial manual (si se omite y hay foto, intenta leerlo con IA). |
| `fuel_start_pct` | `number` (0–100) | No | Combustible inicial % (si se omite y hay foto, intenta leerlo con IA). |
| `notes` | `string` | No | Observaciones iniciales de entrega. |

### Ejemplo `curl`
```bash
curl -X POST http://localhost:3001/api/rentals/checkout \
  -H "Content-Type: application/json" \
  -d '{
    "rental_id": "vt-hilux-001",
    "vehicle_meta": {
      "unit_name": "Toyota Hilux 4x4 DX",
      "plate_or_serial": "AF-842-VT",
      "category": "Pickup Fleet",
      "year": 2025
    },
    "landlord_pubkey": "6xExampleLandlordPubkey111111111111111111111",
    "renter_secret_or_demo_keypair": "demo",
    "deposit_lamports": 30000000,
    "tariff": [
      { "code": "DENT_BUMPER", "label": "Abolladura en paragolpes", "cost_lamports": 10000000 },
      { "code": "FUEL_DEFICIT_QUARTER", "label": "Faltante combustible >=25%", "cost_lamports": 5000000 }
    ],
    "checkout_photos": ["data:image/png;base64,iVBORw0KGgo..."],
    "dashboard_photo_start": "data:image/png;base64,iVBORw0KGgo...",
    "odometer_start": 42150,
    "fuel_start_pct": 100,
    "notes": "Unidad entregada limpia y sin daños."
  }'
```

### Response `201 Created`
```json
{
  "rental_id": "vt-hilux-001",
  "pda_address": "8k9...PDA",
  "checkout_hash_hex": "3f9a...64hex",
  "tx_signature": "5sX...sig",
  "explorer_url": "https://explorer.solana.com/tx/5sX...sig?cluster=devnet",
  "status": "Active",
  "telemetry_start": {
    "odometer_start": 42150,
    "fuel_start_pct": 100,
    "extracted_by": "provided"
  },
  "landlord_pubkey": "6xExampleLandlordPubkey111111111111111111111",
  "renter_pubkey": "9yDemoRenterPubkey1111111111111111111111111"
}
```

### Errores posibles
- `400 Bad Request`: Error de validación Zod (`details[]`).
- `409 Conflict`: El `rental_id` ya existe localmente.

---

## 3. `POST /api/rentals/:rentalId/inspect`

Compara fotos de Check-Out vs Check-In con IA multimodal (`@google/genai`, *Structured Output*), lee el tablero final por OCR, cruza daños contra el `tariff` guardado y genera un borrador preliminar (`draft_id`) listo para revisar/aprobar en pantalla.

### Path Parameter
- `:rentalId` — ID del alquiler creado en `/checkout`.

### Parámetros del Body (`application/json`)

| Campo | Tipo | Requerido | Descripción |
| --- | --- | --- | --- |
| `checkin_photos` | `string[]` | No (default `[]`) | Fotos de devolución (`data:image/...;base64,...`, Base64 o URL). |
| `dashboard_photo_end` | `string` | No | Foto de tablero final para OCR de `odometer_end` y `fuel_end_pct`. |
| `voice_or_text_notes` | `string` | No | Notas del operario o transcripción de voz. |
| `voice_or_text_audio_base64` | `{ data: string, mime_type?: string }` | No | Audio crudo Base64 (default `mime_type`: `"audio/webm"`). |
| `mock_scenario` | `"clean" \| "damaged"` | No | Útil en demos/testing si se usa fallback local para forzar escenario sin daños o con daños. |

### Ejemplo `curl`
```bash
curl -X POST http://localhost:3001/api/rentals/vt-hilux-001/inspect \
  -H "Content-Type: application/json" \
  -d '{
    "checkin_photos": ["data:image/png;base64,iVBORw0KGgo..."],
    "dashboard_photo_end": "data:image/png;base64,iVBORw0KGgo...",
    "voice_or_text_notes": "Abolladura en paragolpes delantero derecho y combustible al 50%."
  }'
```

### Response `200 OK`
```json
{
  "rental_id": "vt-hilux-001",
  "draft_id": "drf_a1b2c3d4e5f6",
  "model_used": "gemini-3.8-flash",
  "used_mock": false,
  "odometer_end": 42690,
  "fuel_end_pct": 50,
  "damages_detected": [
    {
      "zone": "Paragolpes delantero derecho",
      "damage_type": "Abolladura en paragolpes",
      "description": "Deformación visible respecto a Check-Out.",
      "matched_tariff_code": "DENT_BUMPER",
      "estimated_cost_lamports": 10000000,
      "confidence": 0.94
    }
  ],
  "confidence_score": 0.94,
  "total_deduction_lamports": 10000000,
  "refund_lamports": 20000000,
  "summary": "Se detectó abolladura en paragolpes delantero derecho; corresponde retención parcial y reembolso del remanente."
}
```

### Errores posibles
- `404 Not Found`: No existe el Check-Out de `:rentalId`.
- `400 Bad Request`: Payload inválido.

---

## 4. `POST /api/rentals/:rentalId/settle`

Ensambla el **Acta Final Canónica** con el dictamen aprobado (permitiendo al inspector ajustar deducción, daños o notas desde el frontend), calcula el `checkin_hash` (SHA-256 de 32 bytes), guarda `<rental_id>_settled.json` y ejecuta `settle_rental` en Solana Devnet de forma *gasless* (`fee_payer` paga el fee).

### Path Parameter
- `:rentalId` — ID del alquiler activo.

### Parámetros del Body (`application/json`)

| Campo | Tipo | Requerido | Descripción |
| --- | --- | --- | --- |
| `draft_id` | `string` | Condicional* | ID del borrador devuelto por `/inspect` (si se omite, toma el último borrador o requiere `approved_deduction_lamports`). |
| `approved_deduction_lamports` | `number` (int >= 0) | Condicional* | Monto final aprobado a retener (`<= deposit_lamports`). Permite override manual del supervisor. |
| `approved_damages` | `DamageFinding[]` | No | Lista editada/confirmada de daños; si se envía sin `approved_deduction_lamports`, recalcula el total desde `tariff`. |
| `odometer_end` | `number` (>= 0) | No | Override manual del odómetro final. |
| `fuel_end_pct` | `number` (0–100) | No | Override manual del % de combustible final. |
| `inspector_notes` | `string` | No | Comentarios finales del supervisor/inspector. |
| `summary` | `string` | No | Resumen final editado para el acta. |

### Ejemplo `curl`
```bash
curl -X POST http://localhost:3001/api/rentals/vt-hilux-001/settle \
  -H "Content-Type: application/json" \
  -d '{
    "draft_id": "drf_a1b2c3d4e5f6",
    "inspector_notes": "Dictamen confirmado por jefe de flota."
  }'
```

### Response `200 OK`
```json
{
  "rental_id": "vt-hilux-001",
  "status": "Settled",
  "checkout_hash_hex": "3f9a...64hex",
  "checkin_hash_hex": "8c1d...64hex",
  "deduction_lamports": 10000000,
  "refund_lamports": 20000000,
  "tx_signature": "3kZ...sig",
  "explorer_url": "https://explorer.solana.com/tx/3kZ...sig?cluster=devnet",
  "audit_bundle_url": "http://localhost:3001/api/rentals/vt-hilux-001/bundle"
}
```

### Errores posibles
- `404 Not Found`: No existe el alquiler.
- `409 Conflict`: El alquiler ya fue liquidado previamente.
- `400 Bad Request`: Falta `draft_id`/`approved_deduction_lamports` o la deducción supera `deposit_lamports`.

---

## 5. `GET /api/rentals/:rentalId/verify`

Consulta el estado real de la cuenta `RentalEscrow` en **Solana Devnet**, lee `/data/bundles/<rental_id>_settled.json`, recalcula el `SHA-256` byte a byte y verifica que coincida tanto `checkin_hash` como `checkout_hash` contra lo guardado on-chain.

### Ejemplo `curl`
```bash
curl -s http://localhost:3001/api/rentals/vt-hilux-001/verify
```

### Response `200 OK`
```json
{
  "is_valid": true,
  "onchain_checkin_hash": "8c1d...64hex",
  "computed_file_hash": "8c1d...64hex",
  "checkout_hash_matches": true,
  "onchain_state": {
    "pda_address": "8k9...PDA",
    "landlord": "6xExample...",
    "renter": "9yDemo...",
    "authority": "L9JNv79r...",
    "rental_id": "vt-hilux-001",
    "deposit_lamports": 30000000,
    "deduction_lamports": 10000000,
    "checkout_hash_hex": "3f9a...64hex",
    "checkin_hash_hex": "8c1d...64hex",
    "status": "Settled",
    "bump": 254,
    "lamports_balance": 2436000
  },
  "bundle": {
    "schema_version": "1.0",
    "rental_id": "vt-hilux-001",
    "financial_breakdown": {
      "deposit_lamports": 30000000,
      "deduction_lamports": 10000000,
      "refund_lamports": 20000000
    }
  },
  "receipt": {
    "tx_signature": "3kZ...sig",
    "explorer_url": "https://explorer.solana.com/tx/3kZ...sig?cluster=devnet",
    "settled_at": "2026-11-28T17:30:00.000Z"
  }
}
```

---

## 6. `GET /api/rentals/:rentalId/bundle`

Descarga el archivo JSON canónico exacto (`<rental_id>_settled.json`) para auditoría externa o descarga desde el botón "Descargar Acta Verificable" del frontend.

### Ejemplo `curl`
```bash
curl -s http://localhost:3001/api/rentals/vt-hilux-001/bundle
```
