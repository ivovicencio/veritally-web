import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import BN from "bn.js";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { expect } from "chai";
import crypto from "node:crypto";
import type { VeritallyEscrow } from "../target/types/veritally_escrow";

function sha256Array(input: string): number[] {
  return Array.from(crypto.createHash("sha256").update(input, "utf8").digest());
}

describe("veritally_escrow", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.VeritallyEscrow as Program<VeritallyEscrow>;
  const connection = provider.connection;
  const feePayer = (provider.wallet as anchor.Wallet).payer;

  async function fundAccounts(targets: Array<{ pubkey: PublicKey; lamports: number }>) {
    const tx = new Transaction();
    for (const t of targets) {
      tx.add(
        SystemProgram.transfer({
          fromPubkey: feePayer.publicKey,
          toPubkey: t.pubkey,
          lamports: t.lamports,
        })
      );
    }
    await provider.sendAndConfirm(tx, [feePayer]);
  }

  function deriveRentalPda(landlord: PublicKey, rentalId: string): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [Buffer.from("rental"), landlord.toBuffer(), Buffer.from(rentalId)],
      program.programId
    );
  }

  it("1. Zero-damage flow: refunds 100% of deposit to renter, preserves PDA rent-exempt, and records checkin_hash", async () => {
    const landlord = Keypair.generate();
    const renter = Keypair.generate();
    const authority = Keypair.generate();
    const rentalId = `clean-${Date.now().toString(36)}`;
    const depositLamports = 50_000_000; // 0.05 SOL

    // Fund renter with deposit + rent-exempt cushion so renter pays 0 gas fee (fee_payer sponsors)
    await fundAccounts([
      { pubkey: renter.publicKey, lamports: depositLamports + 2_000_000 },
      { pubkey: landlord.publicKey, lamports: 2_000_000 },
    ]);

    const [rentalEscrowPda, expectedBump] = deriveRentalPda(landlord.publicKey, rentalId);
    const checkoutHash = sha256Array(JSON.stringify({ rentalId, stage: "checkout" }));
    const checkinHash = sha256Array(JSON.stringify({ rentalId, stage: "checkin", damages: [] }));

    await program.methods
      .initializeRental(rentalId, new BN(depositLamports), checkoutHash)
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: authority.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([feePayer, renter])
      .rpc();

    const activeState = await program.account.rentalEscrow.fetch(rentalEscrowPda);
    expect(activeState.landlord.toBase58()).to.equal(landlord.publicKey.toBase58());
    expect(activeState.renter.toBase58()).to.equal(renter.publicKey.toBase58());
    expect(activeState.authority.toBase58()).to.equal(authority.publicKey.toBase58());
    expect(activeState.rentalId).to.equal(rentalId);
    expect(activeState.depositLamports.toNumber()).to.equal(depositLamports);
    expect(activeState.deductionLamports.toNumber()).to.equal(0);
    expect(activeState.checkoutHash).to.deep.equal(checkoutHash);
    expect(activeState.checkinHash).to.deep.equal(new Array(32).fill(0));
    expect(activeState.status).to.have.property("active");
    expect(activeState.bump).to.equal(expectedBump);

    const landlordBefore = await connection.getBalance(landlord.publicKey);
    const renterBefore = await connection.getBalance(renter.publicKey);

    await program.methods
      .settleRental(checkinHash, new BN(0))
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: authority.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
      })
      .signers([feePayer, authority])
      .rpc();

    const settledState = await program.account.rentalEscrow.fetch(rentalEscrowPda);
    expect(settledState.status).to.have.property("settled");
    expect(settledState.deductionLamports.toNumber()).to.equal(0);
    expect(settledState.checkinHash).to.deep.equal(checkinHash);

    const landlordAfter = await connection.getBalance(landlord.publicKey);
    const renterAfter = await connection.getBalance(renter.publicKey);
    const pdaInfo = await connection.getAccountInfo(rentalEscrowPda);
    const minRent = await connection.getMinimumBalanceForRentExemption(pdaInfo!.data.length);

    expect(landlordAfter - landlordBefore).to.equal(0);
    expect(renterAfter - renterBefore).to.equal(depositLamports);
    expect(pdaInfo!.lamports).to.be.at.least(minRent);
  });

  it("2. Partial-damage flow: splits deduction to landlord and remaining refund to renter", async () => {
    const landlord = Keypair.generate();
    const renter = Keypair.generate();
    const rentalId = `dmg-${Date.now().toString(36)}`;
    const depositLamports = 100_000_000; // 0.1 SOL
    const deductionLamports = 35_000_000; // 0.035 SOL
    const expectedRefund = depositLamports - deductionLamports;

    await fundAccounts([
      { pubkey: renter.publicKey, lamports: depositLamports + 2_000_000 },
      { pubkey: landlord.publicKey, lamports: 2_000_000 },
    ]);

    const [rentalEscrowPda] = deriveRentalPda(landlord.publicKey, rentalId);
    const checkoutHash = sha256Array(`checkout:${rentalId}`);
    const checkinHash = sha256Array(`checkin:${rentalId}:deduction=${deductionLamports}`);

    // Here fee_payer also acts as operational authority (MVP pattern)
    await program.methods
      .initializeRental(rentalId, new BN(depositLamports), checkoutHash)
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: feePayer.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([feePayer, renter])
      .rpc();

    const landlordBefore = await connection.getBalance(landlord.publicKey);
    const renterBefore = await connection.getBalance(renter.publicKey);

    await program.methods
      .settleRental(checkinHash, new BN(deductionLamports))
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: feePayer.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
      })
      .signers([feePayer])
      .rpc();

    const settledState = await program.account.rentalEscrow.fetch(rentalEscrowPda);
    expect(settledState.status).to.have.property("settled");
    expect(settledState.deductionLamports.toNumber()).to.equal(deductionLamports);
    expect(settledState.checkinHash).to.deep.equal(checkinHash);

    const landlordAfter = await connection.getBalance(landlord.publicKey);
    const renterAfter = await connection.getBalance(renter.publicKey);

    expect(landlordAfter - landlordBefore).to.equal(deductionLamports);
    expect(renterAfter - renterBefore).to.equal(expectedRefund);
  });

  it("3. Rejects double settlement with RentalNotActive", async () => {
    const landlord = Keypair.generate();
    const renter = Keypair.generate();
    const rentalId = `dbl-${Date.now().toString(36)}`;
    const depositLamports = 20_000_000;

    await fundAccounts([
      { pubkey: renter.publicKey, lamports: depositLamports + 2_000_000 },
      { pubkey: landlord.publicKey, lamports: 2_000_000 },
    ]);

    const [rentalEscrowPda] = deriveRentalPda(landlord.publicKey, rentalId);
    const checkoutHash = sha256Array(`checkout:${rentalId}`);
    const checkinHash = sha256Array(`checkin:${rentalId}`);

    await program.methods
      .initializeRental(rentalId, new BN(depositLamports), checkoutHash)
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: feePayer.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([feePayer, renter])
      .rpc();

    await program.methods
      .settleRental(checkinHash, new BN(5_000_000))
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: feePayer.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
      })
      .signers([feePayer])
      .rpc();

    let rejected = false;
    try {
      await program.methods
        .settleRental(checkinHash, new BN(0))
        .accounts({
          rentalEscrow: rentalEscrowPda,
          feePayer: feePayer.publicKey,
          authority: feePayer.publicKey,
          landlord: landlord.publicKey,
          renter: renter.publicKey,
        })
        .signers([feePayer])
        .rpc();
    } catch (err: any) {
      rejected = true;
      const errStr = String(err?.error?.errorCode?.code || err?.message || err);
      expect(errStr).to.include("RentalNotActive");
    }

    expect(rejected).to.equal(true, "Second settle_rental call must fail");
  });

  it("4. Rejects deduction exceeding deposit and unauthorized authority", async () => {
    const landlord = Keypair.generate();
    const renter = Keypair.generate();
    const rogueAuthority = Keypair.generate();
    const rentalId = `edge-${Date.now().toString(36)}`;
    const depositLamports = 20_000_000;

    await fundAccounts([
      { pubkey: renter.publicKey, lamports: depositLamports + 2_000_000 },
      { pubkey: landlord.publicKey, lamports: 2_000_000 },
    ]);

    const [rentalEscrowPda] = deriveRentalPda(landlord.publicKey, rentalId);
    const checkoutHash = sha256Array(`checkout:${rentalId}`);
    const checkinHash = sha256Array(`checkin:${rentalId}`);

    await program.methods
      .initializeRental(rentalId, new BN(depositLamports), checkoutHash)
      .accounts({
        rentalEscrow: rentalEscrowPda,
        feePayer: feePayer.publicKey,
        authority: feePayer.publicKey,
        landlord: landlord.publicKey,
        renter: renter.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([feePayer, renter])
      .rpc();

    // Unauthorized authority check
    let rogueRejected = false;
    try {
      await program.methods
        .settleRental(checkinHash, new BN(1_000_000))
        .accounts({
          rentalEscrow: rentalEscrowPda,
          feePayer: feePayer.publicKey,
          authority: rogueAuthority.publicKey,
          landlord: landlord.publicKey,
          renter: renter.publicKey,
        })
        .signers([feePayer, rogueAuthority])
        .rpc();
    } catch (err: any) {
      rogueRejected = true;
      expect(String(err)).to.include("ConstraintHasOne");
    }
    expect(rogueRejected).to.equal(true);

    // Deduction > deposit check
    let excessiveRejected = false;
    try {
      await program.methods
        .settleRental(checkinHash, new BN(depositLamports + 1))
        .accounts({
          rentalEscrow: rentalEscrowPda,
          feePayer: feePayer.publicKey,
          authority: feePayer.publicKey,
          landlord: landlord.publicKey,
          renter: renter.publicKey,
        })
        .signers([feePayer])
        .rpc();
    } catch (err: any) {
      excessiveRejected = true;
      const errStr = String(err?.error?.errorCode?.code || err?.message || err);
      expect(errStr).to.include("DeductionExceedsDeposit");
    }
    expect(excessiveRejected).to.equal(true);
  });
});
