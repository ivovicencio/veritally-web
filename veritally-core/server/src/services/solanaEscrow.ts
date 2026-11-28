import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import * as anchor from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  WORKSPACE_ROOT,
  getAuthorityKeypair,
  getFeePayerKeypair,
  loadConfig,
} from "../config.js";

export function getConnection(): Connection {
  const cfg = loadConfig();
  return new Connection(cfg.solanaRpcUrl, "confirmed");
}

export function loadIdl(): anchor.Idl {
  const idlPath = path.join(WORKSPACE_ROOT, "target", "idl", "veritally_escrow.json");
  if (!fs.existsSync(idlPath)) {
    throw new Error(`Anchor IDL not found at ${idlPath}. Run anchor build first.`);
  }
  const cfg = loadConfig();
  const idl = JSON.parse(fs.readFileSync(idlPath, "utf8")) as anchor.Idl & {
    address?: string;
  };
  idl.address = cfg.programId.toBase58();
  return idl;
}

function createWalletAdapter(keypair: Keypair): anchor.Wallet {
  return {
    payer: keypair,
    publicKey: keypair.publicKey,
    async signTransaction<T extends Transaction | anchor.web3.VersionedTransaction>(
      tx: T
    ): Promise<T> {
      if ("version" in tx) tx.sign([keypair]);
      else tx.partialSign(keypair);
      return tx;
    },
    async signAllTransactions<T extends Transaction | anchor.web3.VersionedTransaction>(
      txs: T[]
    ): Promise<T[]> {
      return txs.map((tx) => {
        if ("version" in tx) tx.sign([keypair]);
        else tx.partialSign(keypair);
        return tx;
      });
    },
  };
}

export function getProgram(connection: Connection, signer: Keypair) {
  const idl = loadIdl();
  const provider = new anchor.AnchorProvider(connection, createWalletAdapter(signer), {
    commitment: "confirmed",
  });
  return new anchor.Program(idl, provider);
}

export function deriveRentalEscrowPda(
  programId: PublicKey,
  landlord: PublicKey,
  rentalId: string
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("rental"), landlord.toBuffer(), Buffer.from(rentalId)],
    programId
  );
}

export function resolveRenterKeypair(
  input: "demo" | string | number[] | { secret_key: number[] },
  feePayer: Keypair
): { keypair: Keypair; isDemo: boolean } {
  if (Array.isArray(input)) {
    return { keypair: Keypair.fromSecretKey(Uint8Array.from(input)), isDemo: false };
  }
  if (typeof input === "object" && input !== null && Array.isArray(input.secret_key)) {
    return { keypair: Keypair.fromSecretKey(Uint8Array.from(input.secret_key)), isDemo: false };
  }
  if (typeof input === "string" && input !== "demo") {
    const trimmed = input.trim();
    if (trimmed.startsWith("[")) {
      const arr = JSON.parse(trimmed) as number[];
      return { keypair: Keypair.fromSecretKey(Uint8Array.from(arr)), isDemo: false };
    }
    throw new Error(
      "renter_secret_or_demo_keypair must be 'demo' or a 64-byte JSON secret key array."
    );
  }

  const envDemo = process.env.SOLANA_DEMO_RENTER_SECRET_KEY;
  if (envDemo && envDemo.trim().startsWith("[")) {
    const arr = JSON.parse(envDemo) as number[];
    return { keypair: Keypair.fromSecretKey(Uint8Array.from(arr)), isDemo: true };
  }

  const seed = crypto
    .createHash("sha256")
    .update(Buffer.concat([Buffer.from("veritally:demo-renter:"), feePayer.secretKey]))
    .digest()
    .subarray(0, 32);
  return { keypair: Keypair.fromSeed(seed), isDemo: true };
}

export async function ensureAccountsReadyForEscrow(params: {
  connection: Connection;
  feePayer: Keypair;
  renter: PublicKey;
  landlord: PublicKey;
  depositLamports: number;
  fundRenterIfDemo: boolean;
}): Promise<void> {
  const [renterBal, landlordBal] = await Promise.all([
    params.connection.getBalance(params.renter),
    params.connection.getBalance(params.landlord),
  ]);

  const tx = new Transaction();
  // Ensure renter retains >= 1_000_000 lamports (above 0-byte rent-exempt minimum ~890,880)
  const targetRenterMin = params.depositLamports + 1_200_000;
  if (params.fundRenterIfDemo && renterBal < targetRenterMin) {
    tx.add(
      SystemProgram.transfer({
        fromPubkey: params.feePayer.publicKey,
        toPubkey: params.renter,
        lamports: targetRenterMin - renterBal,
      })
    );
  }

  // Ensure landlord exists above 0-byte rent-exempt threshold so small deductions never fail
  if (landlordBal < 1_000_000) {
    tx.add(
      SystemProgram.transfer({
        fromPubkey: params.feePayer.publicKey,
        toPubkey: params.landlord,
        lamports: 1_000_000 - landlordBal,
      })
    );
  }

  if (tx.instructions.length > 0) {
    await sendAndConfirmTransaction(params.connection, tx, [params.feePayer]);
  }
}

export async function submitInitializeRental(params: {
  rentalId: string;
  landlordPubkey: PublicKey;
  renterKeypair: Keypair;
  depositLamports: number;
  checkoutHashBytes: number[];
  isDemoRenter: boolean;
}): Promise<{
  pdaAddress: string;
  txSignature: string;
  explorerUrl: string;
  authorityPubkey: string;
  feePayerPubkey: string;
}> {
  const cfg = loadConfig();
  const connection = getConnection();
  const feePayer = getFeePayerKeypair();
  const authority = getAuthorityKeypair();
  const program = getProgram(connection, feePayer);

  await ensureAccountsReadyForEscrow({
    connection,
    feePayer,
    renter: params.renterKeypair.publicKey,
    landlord: params.landlordPubkey,
    depositLamports: params.depositLamports,
    fundRenterIfDemo: params.isDemoRenter,
  });

  const [rentalEscrowPda] = deriveRentalEscrowPda(
    cfg.programId,
    params.landlordPubkey,
    params.rentalId
  );

  const signers =
    params.renterKeypair.publicKey.equals(feePayer.publicKey)
      ? [feePayer]
      : [feePayer, params.renterKeypair];

  const txSignature = await program.methods
    .initializeRental(
      params.rentalId,
      new anchor.BN(params.depositLamports),
      params.checkoutHashBytes
    )
    .accounts({
      rentalEscrow: rentalEscrowPda,
      feePayer: feePayer.publicKey,
      authority: authority.publicKey,
      landlord: params.landlordPubkey,
      renter: params.renterKeypair.publicKey,
      systemProgram: SystemProgram.programId,
    })
    .signers(signers)
    .rpc();

  return {
    pdaAddress: rentalEscrowPda.toBase58(),
    txSignature,
    explorerUrl: `https://explorer.solana.com/tx/${txSignature}?cluster=devnet`,
    authorityPubkey: authority.publicKey.toBase58(),
    feePayerPubkey: feePayer.publicKey.toBase58(),
  };
}

export async function submitSettleRental(params: {
  pdaAddress: string;
  landlordPubkey: string;
  renterPubkey: string;
  checkinHashBytes: number[];
  deductionLamports: number;
}): Promise<{ txSignature: string; explorerUrl: string }> {
  const connection = getConnection();
  const feePayer = getFeePayerKeypair();
  const authority = getAuthorityKeypair();
  const program = getProgram(connection, feePayer);

  const signers = authority.publicKey.equals(feePayer.publicKey)
    ? [feePayer]
    : [feePayer, authority];

  const txSignature = await program.methods
    .settleRental(params.checkinHashBytes, new anchor.BN(params.deductionLamports))
    .accounts({
      rentalEscrow: new PublicKey(params.pdaAddress),
      feePayer: feePayer.publicKey,
      authority: authority.publicKey,
      landlord: new PublicKey(params.landlordPubkey),
      renter: new PublicKey(params.renterPubkey),
    })
    .signers(signers)
    .rpc();

  return {
    txSignature,
    explorerUrl: `https://explorer.solana.com/tx/${txSignature}?cluster=devnet`,
  };
}

export interface OnChainEscrowState {
  pda_address: string;
  landlord: string;
  renter: string;
  authority: string;
  rental_id: string;
  deposit_lamports: number;
  deduction_lamports: number;
  checkout_hash_hex: string;
  checkin_hash_hex: string;
  status: "Active" | "Settled";
  bump: number;
  lamports_balance: number;
}

export async function fetchOnChainEscrow(
  pdaAddress: string
): Promise<OnChainEscrowState> {
  const connection = getConnection();
  const feePayer = getFeePayerKeypair();
  const program = getProgram(connection, feePayer);
  const pda = new PublicKey(pdaAddress);

  const [accountData, accountInfo] = await Promise.all([
    (program.account as unknown as {
      rentalEscrow: {
        fetch: (addr: PublicKey) => Promise<{
          landlord: PublicKey;
          renter: PublicKey;
          authority: PublicKey;
          rentalId: string;
          depositLamports: anchor.BN;
          deductionLamports: anchor.BN;
          checkoutHash: number[];
          checkinHash: number[];
          status: { active?: Record<string, never>; settled?: Record<string, never> };
          bump: number;
        }>;
      };
    }).rentalEscrow.fetch(pda),
    connection.getAccountInfo(pda),
  ]);

  const status = accountData.status.settled ? "Settled" : "Active";

  return {
    pda_address: pda.toBase58(),
    landlord: accountData.landlord.toBase58(),
    renter: accountData.renter.toBase58(),
    authority: accountData.authority.toBase58(),
    rental_id: accountData.rentalId,
    deposit_lamports: accountData.depositLamports.toNumber(),
    deduction_lamports: accountData.deductionLamports.toNumber(),
    checkout_hash_hex: Buffer.from(accountData.checkoutHash).toString("hex"),
    checkin_hash_hex: Buffer.from(accountData.checkinHash).toString("hex"),
    status,
    bump: accountData.bump,
    lamports_balance: accountInfo?.lamports ?? 0,
  };
}
