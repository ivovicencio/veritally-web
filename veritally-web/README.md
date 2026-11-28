# VeriTally Web — MVP

Frontend Next.js + Core REST local para inspección vehicular, acta canónica y liquidación.

## Arranque en otra máquina

```bash
npm install
copy .env.example .env.local   # PowerShell / Windows
# cp .env.example .env.local   # macOS / Linux
```

Terminal 1 — Core (puerto 3001):

```bash
npm run api
```

Terminal 2 — Frontend (puerto 3000):

```bash
npm run dev
```

Abrir `http://localhost:3000`.

## Modo demo

El Core incluido funciona **sin secrets** y no escribe en Solana:

- Calcula hashes SHA-256 canónicos de Check-Out y acta.
- Guarda los alquileres y bundles en `server/data/` (ignorado por Git).
- Usa el analizador local si no hay `GEMINI_API_KEY`; podés forzar escenario con `mock_scenario: "clean" | "damaged"` en `/inspect`.
- Devuelve `tx_signature`, `explorer_url` y `pda_address` en `null`. La UI **no muestra links a Explorer** mientras no haya transacción real.
- La verificación valida la integridad del bundle canónico, no un estado on-chain.

Para pasar a transacciones reales hace falta configurar el adaptador Anchor del programa y las variables `SOLANA_*`. Hasta entonces la UI muestra `MODO DEMO · SIN ON-CHAIN`.

## Endpoints del Core

| Método | Ruta |
| --- | --- |
| `GET` | `/api/health` |
| `POST` | `/api/rentals/checkout` |
| `POST` | `/api/rentals/:rentalId/inspect` |
| `POST` | `/api/rentals/:rentalId/settle` |
| `GET` | `/api/rentals/:rentalId/verify` |
| `GET` | `/api/rentals/:rentalId/bundle` |

El contrato completo está en `C:\Users\hp\Downloads\endpoints.txt` (fuente externa, no incluida en el repo).

## Verificación antes de subir

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Rutas del frontend: `/`, `/fleet`, `/rentals`, `/checkout`, `/checkin`, `/inspections`, `/acts`, `/settlements`, `/blockchain`, `/reports`, `/settings`.
