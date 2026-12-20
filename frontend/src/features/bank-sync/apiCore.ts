import type {
  BankAccountMapping,
  BankSyncResponse,
  CreateBankAccountMappingRequest,
  ReconcileBalanceRequest,
  RemoteSepayAccount,
  UpdateBankAccountMappingRequest,
} from './types.ts';

export interface HttpClient {
  get<T>(url: string): Promise<{ data: T }>;
  post<T>(url: string, data?: unknown): Promise<{ data: T }>;
  patch<T>(url: string, data?: unknown): Promise<{ data: T }>;
  delete<T = void>(url: string): Promise<{ data: T }>;
}

export function createBankMappingsApi(client: HttpClient) {
  return {
    getMappings: async (): Promise<BankAccountMapping[]> => {
      const { data } = await client.get<BankAccountMapping[]>('/bank-mappings');
      return data;
    },

    createMapping: async (
      payload: CreateBankAccountMappingRequest,
    ): Promise<BankAccountMapping> => {
      const { data } = await client.post<BankAccountMapping>(
        '/bank-mappings',
        payload,
      );
      return data;
    },

    updateMapping: async (
      id: number,
      payload: UpdateBankAccountMappingRequest,
    ): Promise<BankAccountMapping> => {
      const { data } = await client.patch<BankAccountMapping>(
        `/bank-mappings/${id}`,
        payload,
      );
      return data;
    },

    deleteMapping: async (id: number): Promise<void> => {
      await client.delete(`/bank-mappings/${id}`);
    },

    reconcileBalance: async (
      id: number,
      payload?: ReconcileBalanceRequest,
    ): Promise<BankAccountMapping> => {
      const { data } = await client.post<BankAccountMapping>(
        `/bank-mappings/${id}/reconcile-balance`,
        payload ?? {},
      );
      return data;
    },

    getRemoteAccounts: async (): Promise<RemoteSepayAccount[]> => {
      const { data } = await client.get<RemoteSepayAccount[]>(
        '/bank-mappings/remote-accounts',
      );
      return data;
    },

    syncMapping: async (id: number): Promise<BankSyncResponse> => {
      const { data } = await client.post<BankSyncResponse>(
        `/bank-mappings/${id}/sync`,
      );
      return data;
    },
  };
}
