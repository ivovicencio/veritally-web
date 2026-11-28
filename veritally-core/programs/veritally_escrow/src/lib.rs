use anchor_lang::prelude::*;
use anchor_lang::system_program::{self, Transfer};

declare_id!("9XHTA8o7YRSkDSJwyrLhm3uUDsT54ZRDAbj53hcpFsVL");

pub const MAX_RENTAL_ID_LEN: usize = 32;

#[program]
pub mod veritally_escrow {
    use super::*;

    /// Initializes a `RentalEscrow` PDA, records the deterministic Check-Out SHA-256 hash,
    /// and transfers `deposit_lamports` from `renter` into the PDA.
    /// `fee_payer` sponsors account rent & network fees (gasless UX for operators).
    pub fn initialize_rental(
        ctx: Context<InitializeRental>,
        rental_id: String,
        deposit_lamports: u64,
        checkout_hash: [u8; 32],
    ) -> Result<()> {
        require!(
            !rental_id.is_empty() && rental_id.len() <= MAX_RENTAL_ID_LEN && rental_id.is_ascii(),
            VeriTallyError::InvalidRentalId
        );
        require!(deposit_lamports > 0, VeriTallyError::InvalidDepositAmount);

        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            Transfer {
                from: ctx.accounts.renter.to_account_info(),
                to: ctx.accounts.rental_escrow.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, deposit_lamports)?;

        let escrow = &mut ctx.accounts.rental_escrow;
        escrow.landlord = ctx.accounts.landlord.key();
        escrow.renter = ctx.accounts.renter.key();
        escrow.authority = ctx.accounts.authority.key();
        escrow.rental_id = rental_id.clone();
        escrow.deposit_lamports = deposit_lamports;
        escrow.deduction_lamports = 0;
        escrow.checkout_hash = checkout_hash;
        escrow.checkin_hash = [0u8; 32];
        escrow.status = RentalStatus::Active;
        escrow.bump = ctx.bumps.rental_escrow;

        emit!(RentalInitialized {
            escrow: escrow.key(),
            landlord: escrow.landlord,
            renter: escrow.renter,
            authority: escrow.authority,
            rental_id,
            deposit_lamports,
            checkout_hash,
        });

        Ok(())
    }

    /// Settles an active `RentalEscrow` PDA:
    /// - Validates `status == Active` and `deduction_lamports <= deposit_lamports`
    /// - Moves `deduction_lamports` to `landlord` and `refund_lamports` to `renter`
    /// - Preserves the PDA's minimum rent-exempt lamports (funded by `fee_payer` at init)
    ///   instead of closing the account so `GET /api/rentals/:rentalId/verify` can audit
    ///   `checkin_hash`, `deduction_lamports`, and `status = Settled` permanently on-chain.
    pub fn settle_rental(
        ctx: Context<SettleRental>,
        checkin_hash: [u8; 32],
        deduction_lamports: u64,
    ) -> Result<()> {
        let escrow = &mut ctx.accounts.rental_escrow;

        require!(
            escrow.status == RentalStatus::Active,
            VeriTallyError::RentalNotActive
        );
        require!(
            deduction_lamports <= escrow.deposit_lamports,
            VeriTallyError::DeductionExceedsDeposit
        );

        let deposit = escrow.deposit_lamports;
        let refund_lamports = deposit
            .checked_sub(deduction_lamports)
            .ok_or(VeriTallyError::MathOverflow)?;

        let escrow_info = escrow.to_account_info();
        let rent_min = Rent::get()?.minimum_balance(escrow_info.data_len());
        let current_lamports = escrow_info.lamports();
        let remaining_lamports = current_lamports
            .checked_sub(deposit)
            .ok_or(VeriTallyError::InsufficientEscrowBalance)?;

        // Rent-exempt guarantee: `fee_payer` funded `rent_min` on PDA creation,
        // and `renter` funded `deposit`. Subtracting only `deposit` leaves >= `rent_min`.
        require!(
            remaining_lamports >= rent_min,
            VeriTallyError::InsufficientEscrowBalance
        );

        **escrow_info.try_borrow_mut_lamports()? = remaining_lamports;

        if deduction_lamports > 0 {
            let landlord_info = ctx.accounts.landlord.to_account_info();
            let new_landlord_lamports = landlord_info
                .lamports()
                .checked_add(deduction_lamports)
                .ok_or(VeriTallyError::MathOverflow)?;
            **landlord_info.try_borrow_mut_lamports()? = new_landlord_lamports;
        }

        if refund_lamports > 0 {
            let renter_info = ctx.accounts.renter.to_account_info();
            let new_renter_lamports = renter_info
                .lamports()
                .checked_add(refund_lamports)
                .ok_or(VeriTallyError::MathOverflow)?;
            **renter_info.try_borrow_mut_lamports()? = new_renter_lamports;
        }

        escrow.checkin_hash = checkin_hash;
        escrow.deduction_lamports = deduction_lamports;
        escrow.status = RentalStatus::Settled;

        emit!(RentalSettled {
            escrow: escrow.key(),
            landlord: escrow.landlord,
            renter: escrow.renter,
            rental_id: escrow.rental_id.clone(),
            deduction_lamports,
            refund_lamports,
            checkin_hash,
        });

        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(rental_id: String)]
pub struct InitializeRental<'info> {
    #[account(
        init,
        payer = fee_payer,
        space = RentalEscrow::SPACE,
        seeds = [b"rental", landlord.key().as_ref(), rental_id.as_bytes()],
        bump
    )]
    pub rental_escrow: Account<'info, RentalEscrow>,

    /// Backend sponsor that pays PDA rent-exemption and transaction fees.
    #[account(mut)]
    pub fee_payer: Signer<'info>,

    /// CHECK: Operational identity authorized to sign rental settlement.
    pub authority: UncheckedAccount<'info>,

    /// CHECK: Fleet owner / lessor receiving damage deductions and anchoring PDA seeds.
    pub landlord: UncheckedAccount<'info>,

    /// Corporate renter depositing the security guarantee into the escrow PDA.
    #[account(mut)]
    pub renter: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleRental<'info> {
    #[account(
        mut,
        seeds = [b"rental", landlord.key().as_ref(), rental_escrow.rental_id.as_bytes()],
        bump = rental_escrow.bump,
        has_one = landlord,
        has_one = renter,
        has_one = authority,
    )]
    pub rental_escrow: Account<'info, RentalEscrow>,

    /// Backend sponsor paying transaction fees (gasless UX).
    #[account(mut)]
    pub fee_payer: Signer<'info>,

    /// Operational signer approving rental settlement (can match `fee_payer` in MVP).
    pub authority: Signer<'info>,

    /// CHECK: Validated via `has_one = landlord` on `rental_escrow`.
    #[account(mut)]
    pub landlord: UncheckedAccount<'info>,

    /// CHECK: Validated via `has_one = renter` on `rental_escrow`.
    #[account(mut)]
    pub renter: UncheckedAccount<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct RentalEscrow {
    pub landlord: Pubkey,
    pub renter: Pubkey,
    pub authority: Pubkey,
    #[max_len(32)]
    pub rental_id: String,
    pub deposit_lamports: u64,
    pub deduction_lamports: u64,
    pub checkout_hash: [u8; 32],
    pub checkin_hash: [u8; 32],
    pub status: RentalStatus,
    pub bump: u8,
}

impl RentalEscrow {
    /// 8 (discriminator) + 32 (landlord) + 32 (renter) + 32 (authority)
    /// + 36 (String 4 + 32) + 8 (deposit) + 8 (deduction)
    /// + 32 (checkout_hash) + 32 (checkin_hash) + 1 (status) + 1 (bump) = 222 bytes.
    pub const SPACE: usize = 8 + Self::INIT_SPACE;
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
#[repr(u8)]
pub enum RentalStatus {
    Active = 0,
    Settled = 1,
}

#[event]
pub struct RentalInitialized {
    pub escrow: Pubkey,
    pub landlord: Pubkey,
    pub renter: Pubkey,
    pub authority: Pubkey,
    pub rental_id: String,
    pub deposit_lamports: u64,
    pub checkout_hash: [u8; 32],
}

#[event]
pub struct RentalSettled {
    pub escrow: Pubkey,
    pub landlord: Pubkey,
    pub renter: Pubkey,
    pub rental_id: String,
    pub deduction_lamports: u64,
    pub refund_lamports: u64,
    pub checkin_hash: [u8; 32],
}

#[error_code]
pub enum VeriTallyError {
    #[msg("rental_id must be 1 to 32 ASCII characters.")]
    InvalidRentalId,
    #[msg("deposit_lamports must be greater than zero.")]
    InvalidDepositAmount,
    #[msg("Rental escrow is not active (already settled).")]
    RentalNotActive,
    #[msg("deduction_lamports cannot exceed deposit_lamports.")]
    DeductionExceedsDeposit,
    #[msg("Escrow PDA lacks sufficient lamports to preserve rent exemption.")]
    InsufficientEscrowBalance,
    #[msg("Arithmetic overflow or underflow.")]
    MathOverflow,
}
