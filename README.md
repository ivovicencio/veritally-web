<div align="center">

<img src="veritally-web/public/images/veritally-banner.svg" alt="VeriTally — verified handovers" width="900" />

<br /><br />

![MVP shipped](https://img.shields.io/badge/MVP-SHIPPED-FFC400?style=for-the-badge&labelColor=080B12)
![Next.js 16](https://img.shields.io/badge/NEXT-16.4.6-1456A0?style=for-the-badge&labelColor=080B12)
![Rust + Anchor](https://img.shields.io/badge/RUST-ANCHOR-FFC400?style=for-the-badge&labelColor=080B12)
![Solana Devnet](https://img.shields.io/badge/SOLANA-DEVNET-1456A0?style=for-the-badge&labelColor=080B12)
![Demo mode](https://img.shields.io/badge/MODE-DEMO-8B95A7?style=for-the-badge&labelColor=080B12)

<br />

**Verified vehicle handovers. Documented deposits. No arguments.**

</div>

---

## 🔥 The pain we killed

A rental return used to take five minutes. Now try to do it when the photos are in a chat thread, the checklist is paper, and the deposit depends on who remembers the vehicle better.

> Photos in chat. Paper checklists. Deposits on hold. Trust gone.

For fleets in **mining, construction and logistics** — especially in **Jujuy and Northwest Argentina** — that friction is expensive. A disputed handover blocks a deposit, delays the next dispatch, and puts the company and the driver on opposite sides.

We built VeriTally to turn the most disputed moment of a rental into a documented close.

---

## ⚡ What we actually built

| Stage | What happens | Who decides |
| --- | --- | --- |
| **Check-Out** 🔵 | Operator captures five guided views plus odometer and fuel. The Core computes the canonical SHA-256 of the T0 baseline. | System records |
| **Check-In** 🔵 | Operator captures the same views at return. The analyzer compares T0 against T1 and proposes findings against an agreed tariff. | AI proposes |
| **Review** 🟡 | Every finding can be approved or rejected. The charge is never applied automatically. | Human approves |
| **Act** 🟡 | The approved outcome becomes a canonical JSON bundle with telemetry, findings, notes, hash and financial breakdown. | System records |
| **Verify** 🟢 | Anyone can recompute the bundle hash and confirm the evidence was not altered. | Anyone |
| **Settle** ⚪ | Deposit is split into a documented deduction and refund. The receipt is local today; Devnet anchoring is the next integration step. | Core records |

**Business model:** monthly subscription per active asset, plus a fee for each completed rental.

---

## 🧭 The flow

<img src="veritally-web/public/images/veritally-flow.svg" alt="VeriTally settlement flow" width="100%" />

1. **Check-Out** → 5 views + odometer + fuel → canonical T0 hash.
2. **Check-In** → the same views at return (T1).
3. **AI proposal** → findings mapped to the agreed tariff.
4. **Human approval** → approve or reject every finding.
5. **Canonical act** → bundle + SHA-256.
6. **Local verify** → recompute and compare the bundle hash.
7. **Rust / Anchor on Devnet** → escrow, hash anchor, gasless split.

The last node is dashed on purpose: the Core is demo-ready today, the on-chain program is the anchoring step.

---

## 🔵🟡 Where Solana enters

This is the part that changes the economics. Solana is not a decorative badge here — it turns an internal record into a receipt both sides can trust.

The on-chain side is a **Rust program built with Anchor**. It lives in the team's separate program repo, so it is not in this tree — this repository owns the UI, the Core and the integration points (`SOLANA_PROGRAM_ID`, `SOLANA_IDL_PATH`, fee payer).

Once the Anchor adapter is configured, the intended Devnet flow is:

1. **Escrow at checkout** — the renter's deposit is locked in a rental account instead of living in a spreadsheet.
2. **Canonical hash anchor** — the SHA-256 of the approved act is written on-chain, so the evidence cannot be silently rewritten.
3. **Gasless settlement** — the backend sponsors the transaction. The driver does not need SOL or a wallet to return a vehicle.
4. **Automatic split** — the documented deduction goes to the lessor and the remainder goes back to the renter.
5. **Verifiable receipt** — a real signature and Explorer link appear only when a transaction actually exists.

**What that solves:**

- **Faster handovers** — fewer arguments about damage that was already there.
- **Predictable refunds** — the split follows the approved act, not a conversation.
- **One source of truth** — both parties verify the same bundle and the same hash.
- **Zero new friction** — gas sponsorship keeps the operator and driver experience simple.

> **Straight talk:** today the Core already computes canonical hashes, verifies the downloaded bundle, and keeps `tx_signature`, `explorer_url` and `pda_address` as `null`. The UI shows `MODO DEMO · SIN ON-CHAIN` and never renders an Explorer link without a real transaction. Writing hashes on-chain needs the Anchor adapter and the `SOLANA_*` variables.

---

## 🛠️ Run it locally

The frontend lives in [`veritally-web/`](veritally-web/) and the Devnet Core API in [`veritally-core/server/`](veritally-core/server/). Run both processes to use the on-chain integration.

### Requirements

- Node.js 20+
- npm
- A funded Solana Devnet fee-payer keypair (the backend sponsors transaction fees)
- Optional: a Gemini API key for live multimodal inspection; otherwise the Core can use its deterministic fallback

### Setup

From the repository root, copy the example environment files:

```powershell
Copy-Item veritally-core/.env.example veritally-core/.env
Copy-Item veritally-web/.env.example veritally-web/.env.local
```

Configure `SOLANA_RPC_URL` and `SOLANA_FEE_PAYER_PATH` in `veritally-core/.env`. The example keypair path is `../.keys/deployer.json`. Each tester needs their own fee-payer keypair, funded with Devnet SOL for the test deposit, account rent and transaction fees. From the repository root in PowerShell, create one with the Solana CLI:

```powershell
New-Item -ItemType Directory -Force .\veritally-core\.keys
solana-keygen new --no-bip39-passphrase -o .\veritally-core\.keys\deployer.json
solana-keygen pubkey .\veritally-core\.keys\deployer.json
```

If the Solana CLI is not installed but Docker is available, generate the keypair with the Anchor image instead:

```powershell
$corePath = (Resolve-Path .\veritally-core).Path.Replace('\','/')
docker run --rm -v "${corePath}:/workspace" solanafoundation/anchor:v0.31.1 bash -c "mkdir -p /workspace/.keys && solana-keygen new --no-bip39-passphrase -o /workspace/.keys/deployer.json"
```

Fund the displayed public address using the [Solana Devnet faucet](https://faucet.solana.com). Do not share the generated `deployer.json` or its secret key. Set `GEMINI_API_KEY` if you want live Gemini inspection; it is optional because the Core has a deterministic fallback. Keep `.env`, `.env.local`, `.keys/` and all secret keypairs out of Git.

Install dependencies:

```bash
cd veritally-core/server
npm install

cd ../../veritally-web
npm ci
```

The frontend example points to `http://localhost:3001` via `NEXT_PUBLIC_VERITALLY_API_URL`.

### Terminal 1 — Devnet Core API on port 3001

```bash
cd veritally-core/server
npm run dev
```

### Terminal 2 — Frontend on port 3000

```bash
cd veritally-web
npm run dev
```

Open **http://localhost:3000** and keep both terminals running. For the Devnet end-to-end script, run `npm run e2e` from `veritally-core/server/` while the Core API is running. The legacy `npm run api` command in `veritally-web/` starts the local/demo adapter, not the Devnet Core.

---
## Solana Devnet deployment

- **Program:** `veritally_escrow`
- **Program ID:** `9XHTA8o7YRSkDSJwyrLhm3uUDsT54ZRDAbj53hcpFsVL`
- **Cluster:** Devnet
- **Explorer:** [View program](https://explorer.solana.com/address/9XHTA8o7YRSkDSJwyrLhm3uUDsT54ZRDAbj53hcpFsVL?cluster=devnet)
- **Deployed in slot:** `527317918`

- [Check-Out transaction](https://explorer.solana.com/tx/5eZ12dLFNMY16yn9pBd584NECvCDKTDmiVLZDrUkbrrE13vbaBo?cluster=devnet)
- [Settlement transaction](https://explorer.solana.com/tx/QegkuJB94EbjxG7dx1w1Wzom7pFuBF9whB7VZyM?cluster=devnet)


## 📡 REST contract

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

## ✅ Receipts from the handoff

We did not just ship it. We ran it.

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

## 🧱 Stack at a glance

| Layer | What runs it |
| --- | --- |
| **UI** | Next.js 16, React 19, TypeScript, Tailwind 4, shadcn-style primitives, Recharts, `lucide-react` |
| **Core** | Node.js REST service, canonical SHA-256, JSON persistence, optional Gemini analysis with local mock fallback |
| **On-chain** | **Rust + Anchor** on Solana Devnet — deposit escrow, hash anchor, gasless settlement (separate program repo) |
| **Verification** | Canonical bundle hash in this repo; on-chain state check once the adapter is configured |

---

## 🎨 Look & feel

Dark, technical and calm — an operations console, not a crypto toy.

<table align="center">
  <tr>
    <td align="center"><b>⬛ BLACK</b><br /><code>#080B12</code></td>
    <td align="center"><b>🔵 BLUE</b><br /><code>#1456A0</code></td>
    <td align="center"><b>🟡 YELLOW</b><br /><code>#FFC400</code></td>
  </tr>
</table>

- **Surface:** `#111827` · **Deep surface:** `#0D1420` · **Navy:** `#092B63`
- **Text:** `#FFFFFF` · **Muted:** `#8B95A7` · **Success:** `#4AC7A4` · **Danger:** `#FF7A6B`
- **Display:** Space Grotesk · **UI:** Inter · **Code / hashes:** IBM Plex Mono
- **Icons:** `lucide-react`
- **Brand asset:** the VeriTally mark is the only raster image in the product UI
- **Startup overlay:** server-rendered logo with a halo animation, visible before the page, respecting `prefers-reduced-motion`

---

## 📁 Repo layout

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
    ├── public/images/        # banner, flow diagram, VeriTally mark and product imagery
    ├── .env.example
    └── package.json
```

> The **Rust/Anchor program is not in this tree** — it lives in the on-chain repo. This app consumes it through the `SOLANA_*` variables and the typed Core client.

---

## 👊 The crew

Built in Jujuy. Built for the NOA. Built by four people who got tired of watching deposits get stuck in arguments.

<div align="center">

![Ivo Vicencio](https://img.shields.io/badge/Ivo_Vicencio-FFC400?style=for-the-badge&labelColor=080B12)
![Facundo Vilca](https://img.shields.io/badge/Facundo_Vilca-1456A0?style=for-the-badge&labelColor=080B12)
![Nicolás Gaspar](https://img.shields.io/badge/Nicol%C3%A1s_Gaspar-FFC400?style=for-the-badge&labelColor=080B12)
![Emanuel Vilte](https://img.shields.io/badge/Emanuel_Vilte-1456A0?style=for-the-badge&labelColor=080B12)

</div>

---

## License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">

### **Less friction. Faster returns. More trust.**

</div>
