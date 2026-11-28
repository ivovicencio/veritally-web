<div align="center">

<img src="veritally-web/public/images/02_logo_icon_transparent.png" width="92" alt="VeriTally mark" />

# VeriTally

**Verified vehicle handovers. Documented deposits. No arguments.**

An AI-assisted operating layer for vehicle and equipment rentals: guided inspections, canonical evidence, human-approved charges, and a settlement record built to be anchored on Solana.

<br />

| | | |
| :---: | :---: | :---: |
| **MVP shipped** | **Next.js 16 + local Core** | **Solana Devnet adapter pending** |
| End-to-end flow validated | Two-process local setup | Honest demo mode, no fake receipts |

</div>

---

## The problem

A rental return should take five minutes. Instead, photos live in chat threads, checklists are paper, and the deposit depends on who remembers the condition of the asset better.

For fleets in **mining, construction and logistics** — especially in **Jujuy and Northwest Argentina** — that friction is expensive. A disputed handover blocks a deposit, delays the next dispatch, and damages the relationship between the company and the driver.

VeriTally turns that moment into a documented close.

---

## What the MVP does

| Stage | What happens | Who decides |
| --- | --- | --- |
| **Check-Out** | Operator captures five guided views plus odometer and fuel. The Core computes the canonical SHA-256 of the T0 baseline. | System records |
| **Check-In** | Operator captures the same views at return. The analyzer compares T0 against T1 and proposes findings against an agreed tariff. | AI proposes |
| **Review** | Every finding can be approved or rejected. The charge is never applied automatically. | Human approves |
| **Act** | The approved outcome is assembled into a canonical JSON bundle with telemetry, findings, notes, hash and financial breakdown. | System records |
| **Verify** | Anyone can recompute the bundle hash and confirm the evidence has not been altered. | Anyone |
| **Settle** | Deposit is split into a documented deduction and refund. The receipt is local today; Devnet anchoring is the next integration step. | Core records |

**Business model:** monthly subscription per active asset, plus a fee for each completed rental.

---

## Flow

```mermaid
flowchart LR
    A[Check-Out<br/>5 views + odometer + fuel] --> B[Canonical T0 hash]
    B --> C[Check-In<br/>T1 evidence]
    C --> D[AI proposal<br/>+ agreed tariff]
    D --> E[Human approval]
    E --> F[Canonical act<br/>+ SHA-256]
    F --> G[Local verification<br/>bundle integrity]
    G -. next integration .-> H[Solana Devnet<br/>escrow + anchor<br/>+ gasless split]
```

---

## Where Solana enters

Solana is not a decorative badge in this product. It is the layer that turns an internal record into a receipt both sides can trust.

Once the Anchor adapter is configured, the intended Devnet flow is:

1. **Escrow at checkout** — the renter's deposit is locked in a rental account instead of living in a spreadsheet.
2. **Canonical hash anchor** — the SHA-256 of the approved act is written on-chain, so the evidence cannot be silently rewritten.
3. **Gasless settlement** — the backend sponsors the transaction. The driver does not need SOL or a wallet to return a vehicle.
4. **Automatic split** — the documented deduction goes to the lessor and the remainder returns to the renter.
5. **Verifiable receipt** — a real signature and Explorer link appear only when a transaction actually exists.

What that solves:

- **Faster handovers** — fewer arguments about pre-existing damage.
- **Predictable refunds** — the split follows the approved act, not a conversation.
- **Shared source of truth** — both parties verify the same bundle and the same hash.
- **No new user friction** — gas sponsorship keeps the operator and driver experience simple.

> **Current build status:** the Core already computes canonical hashes, verifies the downloaded bundle, and keeps `tx_signature`, `explorer_url` and `pda_address` as `null`. The UI shows `MODO DEMO · SIN ON-CHAIN` and never renders an Explorer link without a real transaction. Writing hashes on-chain requires the Anchor adapter and the `SOLANA_*` variables.

---

## Run it locally

The app lives in [`veritally-web/`](veritally-web/). It runs as two processes: the Next.js UI and the local Core REST API.

### Requirements

- Node.js 20+
- npm

### Setup

```bash
cd veritally-web
npm ci
copy .env.example .env.local   # Windows PowerShell
# cp .env.example .env.local   # macOS / Linux
```

The `.env.local` file is optional for the demo — the defaults work out of the box.

### Terminal 1 — Core API on port 3001

```bash
npm run api
```

### Terminal 2 — Frontend on port 3000

```bash
npm run dev
```

Open **http://localhost:3000**. Keep both terminals running.

```bash
# Optional: point the frontend at a different Core
NEXT_PUBLIC_VERITALLY_API_URL=http://localhost:3001
```

---

## REST contract

Implemented in [`server/index.mjs`](veritally-web/server/index.mjs), with a typed client in [`src/services/veritally-api.ts`](veritally-web/src/services/veritally-api.ts).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service, AI and Solana configuration status |
| `POST` | `/api/rentals/checkout` | Open a rental and compute the T0 hash |
| `POST` | `/api/rentals/:rentalId/inspect` | Analyze T1 and produce an approval draft |
| `POST` | `/api/rentals/:rentalId/settle` | Approve findings, build the act, split the deposit |
| `GET` | `/api/rentals/:rentalId/verify` | Recompute hashes and return the verification result |
| `GET` | `/api/rentals/:rentalId/bundle` | Download the canonical audit bundle |

The Core validates payloads, enforces a 50 MB body limit, handles CORS, and persists rentals and bundles under `server/data/` — ignored by Git.

---

## Verified before handoff

The MVP was closed and exercised end to end:

- `npm run lint` — clean
- `npx tsc --noEmit` — clean
- `npm run build` — 14 pages generated
- Smoke test: `health = ok`, `demo = true`, `transactions = false`
- Check-Out → `Active`
- Inspect → 1 tariffable finding, `80,000,000` lamports
- Settle → `Settled`, deduction `80,000,000`, refund `420,000,000`
- Verify → `is_valid = true`, bundle hash match
- Bundle download confirmed
- All 11 product routes returned `200`

Product routes: `/`, `/fleet`, `/rentals`, `/checkout`, `/checkin`, `/inspections`, `/acts`, `/settlements`, `/blockchain`, `/reports`, `/settings`.

---

## Design system

The interface is deliberately dark, technical and calm — built to read like an operations console, not a consumer crypto app.

| Token | Value |
| --- | --- |
| Background | `#080B12` |
| Surface | `#111827` |
| Deep surface | `#0D1420` |
| Navy | `#092B63` |
| Blue | `#1456A0` |
| Accent | `#FFC400` |
| Text | `#FFFFFF` |
| Muted | `#8B95A7` |
| Success | `#4AC7A4` |
| Danger | `#FF7A6B` |

- **Display:** Space Grotesk
- **UI:** Inter
- **Code / hashes:** IBM Plex Mono
- **Icons:** `lucide-react`
- **Brand asset:** the VeriTally mark is the only raster image in the product UI
- **Startup overlay:** server-rendered logo with a halo animation, visible before the page; respects `prefers-reduced-motion`

---

## Repository layout

```text
.
├── README.md                 # this file
└── veritally-web/
    ├── src/
    │   ├── app/              # routes and layout
    │   ├── components/       # shared UI and startup overlay
    │   ├── features/         # checkout, inspection, acts, settlement, ledger, reports, settings
    │   ├── services/         # typed Core client
    │   ├── styles/           # design tokens and global styles
    │   └── types/
    ├── server/               # local Core REST API
    │   ├── index.mjs
    │   └── data/             # generated during use, ignored by Git
    ├── public/images/        # VeriTally mark and product imagery
    ├── .env.example
    └── package.json
```

---

## Collaborators

- **Ivo Vicencio**
- **Facundo Vilca**
- **Nicolás Gaspar**
- **Emanuel Vilte**

---

**VeriTally** — less friction, faster returns, more trust.
