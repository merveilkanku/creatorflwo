import { CreditTransaction, CreditWallet } from '@creatorflow/shared';
import { v4 as uuidv4 } from 'uuid';

/**
 * In-memory ledger storage for development, backed by Postgres credit_wallets & transactions in prod
 */
const wallets = new Map<string, CreditWallet>();
const transactionLedger: CreditTransaction[] = [];
const seenIdempotencyKeys = new Set<string>();

// Initialize default wallet
wallets.set('11111111-1111-1111-1111-111111111111', {
  id: 'wallet-default-1',
  workspaceId: '11111111-1111-1111-1111-111111111111',
  balance: 640,
  reservedBalance: 25,
  updatedAt: new Date().toISOString()
});

export class CreditService {
  /**
   * Get wallet balance for a workspace
   */
  static getWallet(workspaceId: string): CreditWallet {
    let wallet = wallets.get(workspaceId);
    if (!wallet) {
      wallet = {
        id: uuidv4(),
        workspaceId,
        balance: 100,
        reservedBalance: 0,
        updatedAt: new Date().toISOString()
      };
      wallets.set(workspaceId, wallet);
    }
    return wallet;
  }

  /**
   * Atomically reserve credits before a job starts
   */
  static reserveCredits(workspaceId: string, amount: number, jobId: string, idempotencyKey: string): boolean {
    if (seenIdempotencyKeys.has(idempotencyKey)) {
      return true; // Already processed idempotent call
    }

    const wallet = this.getWallet(workspaceId);
    if (wallet.balance < amount) {
      return false; // Insufficient funds
    }

    wallet.balance -= amount;
    wallet.reservedBalance += amount;
    wallet.updatedAt = new Date().toISOString();
    seenIdempotencyKeys.add(idempotencyKey);

    transactionLedger.push({
      id: uuidv4(),
      walletId: wallet.id,
      amount: -amount,
      reason: 'ai_generation',
      relatedJobId: jobId,
      idempotencyKey,
      metadata: { status: 'reserved' },
      createdAt: new Date().toISOString()
    });

    return true;
  }

  /**
   * Settle reserved credits once the job completes successfully
   */
  static settleCredits(workspaceId: string, amount: number, _jobId: string) {
    const wallet = this.getWallet(workspaceId);
    wallet.reservedBalance = Math.max(0, wallet.reservedBalance - amount);
    wallet.updatedAt = new Date().toISOString();
  }

  /**
   * Refund credits in case of pipeline failure
   */
  static refundCredits(workspaceId: string, amount: number, jobId: string, reason: string) {
    const wallet = this.getWallet(workspaceId);
    wallet.reservedBalance = Math.max(0, wallet.reservedBalance - amount);
    wallet.balance += amount;
    wallet.updatedAt = new Date().toISOString();

    transactionLedger.push({
      id: uuidv4(),
      walletId: wallet.id,
      amount: amount,
      reason: 'refund',
      relatedJobId: jobId,
      idempotencyKey: `refund-${jobId}-${Date.now()}`,
      metadata: { refundReason: reason },
      createdAt: new Date().toISOString()
    });
  }

  /**
   * Get transaction history for workspace audit
   */
  static getTransactions(workspaceId: string): CreditTransaction[] {
    const wallet = this.getWallet(workspaceId);
    return transactionLedger.filter((t) => t.walletId === wallet.id);
  }
}
