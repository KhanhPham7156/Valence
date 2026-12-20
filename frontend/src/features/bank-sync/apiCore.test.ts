import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBankMappingsApi, type HttpClient } from './apiCore.ts';
import type {
  BankAccountMapping,
  BankSyncResponse,
  RemoteSepayAccount,
} from './types.ts';

interface RecordedCall {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  url: string;
  body?: unknown;
}

function createMockClient(
  responses: Partial<Record<string, unknown>> = {},
): { client: HttpClient; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];

  const client: HttpClient = {
    async get<T>(url: string): Promise<{ data: T }> {
      calls.push({ method: 'GET', url });
      return { data: (responses[`GET ${url}`] ?? []) as T };
    },
    async post<T>(url: string, data?: unknown): Promise<{ data: T }> {
      calls.push({ method: 'POST', url, body: data });
      return { data: (responses[`POST ${url}`] ?? {}) as T };
    },
    async patch<T>(url: string, data?: unknown): Promise<{ data: T }> {
      calls.push({ method: 'PATCH', url, body: data });
      return { data: (responses[`PATCH ${url}`] ?? {}) as T };
    },
    async delete<T = void>(url: string): Promise<{ data: T }> {
      calls.push({ method: 'DELETE', url });
      return { data: undefined as T };
    },
  };

  return { client, calls };
}

const sampleMapping: BankAccountMapping = {
  id: 1,
  userId: 10,
  accountId: 5,
  accountName: 'Vietcombank',
  accountCurrencyCode: 'VND',
  accountCurrentBalance: '10500000.00',
  provider: 'SEPAY',
  gateway: 'Vietcombank',
  accountNumber: '1017588888',
  subAccount: null,
  autoSyncEnabled: true,
  sepayBankAccountId: 'ba-1',
  lastSyncedAt: '2026-12-20T10:15:30',
  lastApiTransactionId: 'tx-1',
  lastReportedBalance: '10500000.00',
  lastReportedBalanceAt: '2026-12-20T10:15:30',
  balanceDiscrepancy: '0.00',
  apiSyncConfigured: true,
  createdAt: '2026-12-20T09:00:00',
  updatedAt: '2026-12-20T10:15:30',
};

describe('createBankMappingsApi', () => {
  it('fetches bank mappings via GET /bank-mappings', async () => {
    const { client, calls } = createMockClient({
      'GET /bank-mappings': [sampleMapping],
    });
    const api = createBankMappingsApi(client);

    const result = await api.getMappings();

    assert.equal(result.length, 1);
    assert.equal(result[0].id, 1);
    assert.deepEqual(calls, [{ method: 'GET', url: '/bank-mappings' }]);
  });

  it('creates a bank mapping via POST /bank-mappings', async () => {
    const { client, calls } = createMockClient({
      'POST /bank-mappings': sampleMapping,
    });
    const api = createBankMappingsApi(client);

    const payload = {
      accountId: 5,
      provider: 'SEPAY' as const,
      gateway: 'Vietcombank',
      accountNumber: '1017588888',
      autoSyncEnabled: true,
    };

    const created = await api.createMapping(payload);

    assert.equal(created.accountId, 5);
    assert.deepEqual(calls, [
      { method: 'POST', url: '/bank-mappings', body: payload },
    ]);
  });

  it('updates a bank mapping via PATCH /bank-mappings/{id}', async () => {
    const { client, calls } = createMockClient({
      'PATCH /bank-mappings/7': { ...sampleMapping, id: 7, autoSyncEnabled: false },
    });
    const api = createBankMappingsApi(client);

    const updated = await api.updateMapping(7, { autoSyncEnabled: false });

    assert.equal(updated.autoSyncEnabled, false);
    assert.deepEqual(calls, [
      {
        method: 'PATCH',
        url: '/bank-mappings/7',
        body: { autoSyncEnabled: false },
      },
    ]);
  });

  it('deletes a bank mapping via DELETE /bank-mappings/{id}', async () => {
    const { client, calls } = createMockClient();
    const api = createBankMappingsApi(client);

    await api.deleteMapping(12);

    assert.deepEqual(calls, [{ method: 'DELETE', url: '/bank-mappings/12' }]);
  });

  it('reconciles balance with default empty body or explicit actualBalance', async () => {
    const { client, calls } = createMockClient({
      'POST /bank-mappings/3/reconcile-balance': sampleMapping,
    });
    const api = createBankMappingsApi(client);

    await api.reconcileBalance(3);
    await api.reconcileBalance(3, { actualBalance: '12500000.50' });

    assert.deepEqual(calls, [
      {
        method: 'POST',
        url: '/bank-mappings/3/reconcile-balance',
        body: {},
      },
      {
        method: 'POST',
        url: '/bank-mappings/3/reconcile-balance',
        body: { actualBalance: '12500000.50' },
      },
    ]);
  });

  it('fetches remote SePay accounts via GET /bank-mappings/remote-accounts', async () => {
    const remoteAccount: RemoteSepayAccount = {
      sepayBankAccountId: 'ba-99',
      bankBrandName: 'MBBank',
      accountNumber: '0333444555',
      accountHolderName: 'NGUYEN VAN A',
      accumulated: '2500000.00',
      active: true,
    };
    const { client, calls } = createMockClient({
      'GET /bank-mappings/remote-accounts': [remoteAccount],
    });
    const api = createBankMappingsApi(client);

    const accounts = await api.getRemoteAccounts();

    assert.equal(accounts.length, 1);
    assert.equal(accounts[0].bankBrandName, 'MBBank');
    assert.deepEqual(calls, [
      { method: 'GET', url: '/bank-mappings/remote-accounts' },
    ]);
  });

  it('triggers manual sync via POST /bank-mappings/{id}/sync', async () => {
    const syncResult: BankSyncResponse = {
      mappingId: 9,
      fetchedCount: 5,
      importedCount: 3,
      matchedExistingCount: 1,
      skippedCount: 1,
      lastApiTransactionId: 'uuid-5',
      lastSyncedAt: '2026-12-20T12:00:00',
      currentBalance: '15000000.00',
      lastReportedBalance: '15000000.00',
      balanceDiscrepancy: '0.00',
    };
    const { client, calls } = createMockClient({
      'POST /bank-mappings/9/sync': syncResult,
    });
    const api = createBankMappingsApi(client);

    const result = await api.syncMapping(9);

    assert.equal(result.importedCount, 3);
    assert.equal(result.matchedExistingCount, 1);
    assert.deepEqual(calls, [
      { method: 'POST', url: '/bank-mappings/9/sync', body: undefined },
    ]);
  });
});
