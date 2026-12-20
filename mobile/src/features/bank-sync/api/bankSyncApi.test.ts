import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  BankAccountMappingResponse,
  BankSyncResponse,
  RemoteSepayAccountResponse,
} from '../types.ts';
import {
  createBankSyncApi,
  type BankSyncHttpClient,
} from './bankSyncApiCore.ts';

interface CapturedCall {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  url: string;
  body?: unknown;
}

function createMockHttpClient(responses: Record<string, unknown> = {}) {
  const calls: CapturedCall[] = [];

  const client: BankSyncHttpClient = {
    async get<T>(url: string) {
      calls.push({ method: 'GET', url });
      return { data: responses[`GET ${url}`] as T };
    },
    async post<T>(url: string, body?: unknown) {
      calls.push({ method: 'POST', url, body });
      return { data: responses[`POST ${url}`] as T };
    },
    async patch<T>(url: string, body?: unknown) {
      calls.push({ method: 'PATCH', url, body });
      return { data: responses[`PATCH ${url}`] as T };
    },
    async delete<T>(url: string) {
      calls.push({ method: 'DELETE', url });
      return { data: responses[`DELETE ${url}`] as T };
    },
  };

  return { client, calls };
}

function makeMapping(
  overrides: Partial<BankAccountMappingResponse> = {},
): BankAccountMappingResponse {
  return {
    id: 1,
    userId: 10,
    accountId: 20,
    accountName: 'Vietcombank',
    accountCurrencyCode: 'VND',
    accountCurrentBalance: '10500000.00',
    provider: 'SEPAY',
    gateway: 'Vietcombank',
    accountNumber: '1017588888',
    subAccount: null,
    autoSyncEnabled: true,
    sepayBankAccountId: 'ba-uuid-1',
    lastSyncedAt: '2026-12-20T10:15:30',
    lastApiTransactionId: 'tx-uuid-1',
    lastReportedBalance: '10500000.00',
    lastReportedBalanceAt: '2026-12-20T10:15:30',
    balanceDiscrepancy: '0.00',
    apiSyncConfigured: true,
    createdAt: '2026-12-20T09:00:00',
    updatedAt: '2026-12-20T10:15:30',
    ...overrides,
  };
}

describe('bankSyncApiCore', () => {
  it('calls list, create, update, remove, reconcileBalance, listRemoteAccounts, and sync endpoints', async () => {
    const mapping = makeMapping();
    const updated = makeMapping({ autoSyncEnabled: false, gateway: 'MBBank' });
    const reconciled = makeMapping({
      accountCurrentBalance: '12000000.00',
      lastReportedBalance: '12000000.00',
      balanceDiscrepancy: '0.00',
    });
    const remoteAccount: RemoteSepayAccountResponse = {
      sepayBankAccountId: 'ba-uuid-1',
      bankBrandName: 'Vietcombank',
      accountNumber: '1017588888',
      accountHolderName: 'NGUYEN VAN A',
      accumulated: '10500000.00',
      active: true,
    };
    const syncResult: BankSyncResponse = {
      mappingId: 1,
      fetchedCount: 5,
      importedCount: 3,
      matchedExistingCount: 2,
      skippedCount: 0,
      lastApiTransactionId: 'tx-uuid-9',
      lastSyncedAt: '2026-12-20T11:00:00',
      currentBalance: '10500000.00',
      lastReportedBalance: '10500000.00',
      balanceDiscrepancy: '0.00',
    };

    const { client, calls } = createMockHttpClient({
      'GET /bank-mappings': [mapping],
      'POST /bank-mappings': mapping,
      'PATCH /bank-mappings/1': updated,
      'DELETE /bank-mappings/1': undefined,
      'POST /bank-mappings/1/reconcile-balance': reconciled,
      'GET /bank-mappings/remote-accounts': [remoteAccount],
      'POST /bank-mappings/1/sync': syncResult,
    });

    const api = createBankSyncApi(client);

    assert.deepEqual(await api.list(), [mapping]);
    assert.deepEqual(
      await api.create({
        accountId: 20,
        gateway: 'Vietcombank',
        accountNumber: '1017588888',
        autoSyncEnabled: true,
      }),
      mapping,
    );
    assert.deepEqual(
      await api.update(1, { gateway: 'MBBank', autoSyncEnabled: false }),
      updated,
    );
    assert.deepEqual(await api.reconcileBalance(1), reconciled);
    assert.deepEqual(
      await api.reconcileBalance(1, { actualBalance: '12000000.00' }),
      reconciled,
    );
    assert.deepEqual(await api.listRemoteAccounts(), [remoteAccount]);
    assert.deepEqual(await api.sync(1), syncResult);
    await api.remove(1);

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /bank-mappings',
        'POST /bank-mappings',
        'PATCH /bank-mappings/1',
        'POST /bank-mappings/1/reconcile-balance',
        'POST /bank-mappings/1/reconcile-balance',
        'GET /bank-mappings/remote-accounts',
        'POST /bank-mappings/1/sync',
        'DELETE /bank-mappings/1',
      ],
    );

    assert.deepEqual(calls[3].body, {});
    assert.deepEqual(calls[4].body, { actualBalance: '12000000.00' });
  });
});
