# VeriTally Core — Solana Escrow + Multimodal AI Inspection Backend

Núcleo backend y on-chain para **VeriTally** (inspección B2B de flotas/maquinaria y liquidación automática *gasless* de depósitos de garantía en Solana Devnet).

## Estructura del Proyecto

```text
veritally-core/
├── Anchor.toml
├── Cargo.toml
├── .env.example
├── programs/veritally_escrow/
│   ├── Cargo.toml
│   └── src/lib.rs               # Smart contract Anchor (initialize_rental, settle_rental)
├── tests/
│   └── veritally_escrow.ts      # Suite anchor test (sin daños, daños parciales, rechazo doble liquidación)
├── scripts/
│   └── docker-anchor.sh         # Runner Linux Docker para keys sync / build / test / deploy
├── data/bundles/                # Actas canónicas (<rental_id>_checkout.json, drafts, _settled.json)
└── server/
    ├── package.json
    ├── tsconfig.json
    ├── src/
    │   ├── index.ts             # API REST Express (puerto 3001)
    │   ├── config.ts
    │   ├── types.ts             # Validación estricta Zod
    │   ├── routes/rentals.ts    # /checkout, /:rentalId/inspect, /:rentalId/settle, /:rentalId/verify
    │   └── services/
    │       ├── canonicalHash.ts # Serialización determinista + SHA-256
    │       ├── storage.ts       # Persistencia local de actas canónicas y recibos
    │       ├── aiInspector.ts   # Agente multimodal @google/genai (Structured Output)
    │       └── solanaEscrow.ts  # Cliente Anchor + fee-sponsoring
    └── scripts/
        └── e2e-demo.ts          # Script E2E automatizado en Solana Devnet
```

## Estrategia Rent-Exempt del PDA `RentalEscrow`

En `initialize_rental`, la cuenta `fee_payer` (sponsor del backend) financia el mínimo *rent-exempt* (`Rent::get()?.minimum_balance(RentalEscrow::SPACE)`, 222 bytes) al crear el PDA `RentalEscrow`, mientras que `renter` transfiere exactamente `deposit_lamports` mediante CPI `system_program::transfer`. De este modo:

`lamports(PDA) = rent_min + deposit_lamports`

Al ejecutar `settle_rental`, **no cerramos el PDA con `close = fee_payer`** porque el endpoint de auditoría `GET /api/rentals/:rentalId/verify` necesita leer directamente desde Solana Devnet el estado final (`status = Settled`, `deduction_lamports` y `checkin_hash`) después de liquidar. En su lugar, `settle_rental` deduce exactamente `deposit_lamports` (`deduction_lamports` → `landlord` y `refund_lamports` → `renter` mediante `try_borrow_mut_lamports()?`), verificando explícitamente `remaining_lamports >= rent_min`. Así el PDA conserva su *rent-exempt* mínimo sin violar `InsufficientFundsForRent` y permanece auditable on-chain de forma permanente.

## Variables de Entorno (`.env`)

Copiar `.env.example` a `.env`:

- `PORT`: Puerto de la API REST (`3001`).
- `SOLANA_RPC_URL`: RPC de Solana (`https://api.devnet.solana.com`).
- `VERITALLY_PROGRAM_ID`: Program ID desplegado en Devnet.
- `SOLANA_FEE_PAYER_PATH` / `SOLANA_FEE_PAYER_SECRET_KEY`: Keypair sponsor que paga rent y gas fees.
- `GEMINI_API_KEY`: API key para `@google/genai`.
- `GEMINI_MODEL`: Modelo multimodal (`gemini-3.8-flash`).
- `DEMO_MOCK_AI` / `ALLOW_AI_MOCK_FALLBACK`: Control de fallback determinista local.

## Comandos

### Compilar, Testear y Desplegar Anchor (Docker Linux)
```bash
docker run --rm -v "d:/Hackaton/veritally-core:/workspace" solanafoundation/anchor:v0.31.1 bash -c "sed 's/\r$//' /workspace/scripts/docker-anchor.sh > /tmp/run.sh && chmod +x /tmp/run.sh && /tmp/run.sh build"
docker run --rm -v "d:/Hackaton/veritally-core:/workspace" solanafoundation/anchor:v0.31.1 bash -c "sed 's/\r$//' /workspace/scripts/docker-anchor.sh > /tmp/run.sh && chmod +x /tmp/run.sh && /tmp/run.sh test"
docker run --rm -v "d:/Hackaton/veritally-core:/workspace" solanafoundation/anchor:v0.31.1 bash -c "sed 's/\r$//' /workspace/scripts/docker-anchor.sh > /tmp/run.sh && chmod +x /tmp/run.sh && /tmp/run.sh deploy"
```

### Levantar API Backend (Puerto 3001)
```bash
cd server
npm install
npm run dev
```

### Correr Flujo E2E en Solana Devnet
```bash
cd server
npm run e2e
```
