import type { MoneyAmount } from '../../types/api';

export type BankProvider = 'SEPAY';

export interface BankAccountMappingResponse {
  id: number;
  userId: number;
  accountId: number;
  accountName: string;
  accountCurrencyCode: string;
  accountCurrentBalance: MoneyAmount;
  provider: BankProvider;
  gateway: string | null;
  accountNumber: string;
  subAccount: string | null;
  autoSyncEnabled: boolean;
  sepayBankAccountId: string | null;
  lastSyncedAt: string | null;
  lastApiTransactionId: string | null;
  lastReportedBalance: MoneyAmount | null;
  lastReportedBalanceAt: string | null;
  balanceDiscrepancy: MoneyAmount | null;
  apiSyncConfigured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBankAccountMappingRequest {
  accountId: number;
  provider?: BankProvider;
  gateway?: string;
  accountNumber: string;
  subAccount?: string;
  autoSyncEnabled?: boolean;
  sepayBankAccountId?: string;
}

export interface UpdateBankAccountMappingRequest {
  gateway?: string;
  accountNumber?: string;
  subAccount?: string;
  autoSyncEnabled?: boolean;
  sepayBankAccountId?: string;
}

export interface ReconcileBalanceRequest {
  actualBalance?: MoneyAmount;
}

export interface RemoteSepayAccountResponse {
  sepayBankAccountId: string;
  bankBrandName: string;
  accountNumber: string;
  accountHolderName: string | null;
  accumulated: MoneyAmount | null;
  active: boolean;
}

export interface BankSyncResponse {
  mappingId: number;
  fetchedCount: number;
  importedCount: number;
  matchedExistingCount: number;
  skippedCount: number;
  lastApiTransactionId: string | null;
  lastSyncedAt: string | null;
  currentBalance: MoneyAmount;
  lastReportedBalance: MoneyAmount | null;
  balanceDiscrepancy: MoneyAmount | null;
}
