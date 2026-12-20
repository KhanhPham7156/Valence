import type {
  BankAccountMappingResponse,
  BankSyncResponse,
  CreateBankAccountMappingRequest,
  ReconcileBalanceRequest,
  RemoteSepayAccountResponse,
  UpdateBankAccountMappingRequest,
} from '../types';

export interface BankSyncHttpClient {
  get: <T>(url: string) => Promise<{ data: T }>;
  post: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  patch: <T>(url: string, data?: unknown) => Promise<{ data: T }>;
  delete: <T>(url: string) => Promise<{ data: T }>;
}

export function createBankSyncApi(httpClient: BankSyncHttpClient) {
  return {
    async list(): Promise<BankAccountMappingResponse[]> {
      const { data } = await httpClient.get<BankAccountMappingResponse[]>(
        '/bank-mappings',
      );
      return data;
    },

    async create(
      payload: CreateBankAccountMappingRequest,
    ): Promise<BankAccountMappingResponse> {
      const { data } = await httpClient.post<BankAccountMappingResponse>(
        '/bank-mappings',
        payload,
      );
      return data;
    },

    async update(
      id: number,
      payload: UpdateBankAccountMappingRequest,
    ): Promise<BankAccountMappingResponse> {
      const { data } = await httpClient.patch<BankAccountMappingResponse>(
        `/bank-mappings/${id}`,
        payload,
      );
      return data;
    },

    async remove(id: number): Promise<void> {
      await httpClient.delete<void>(`/bank-mappings/${id}`);
    },

    async reconcileBalance(
      id: number,
      payload: ReconcileBalanceRequest = {},
    ): Promise<BankAccountMappingResponse> {
      const { data } = await httpClient.post<BankAccountMappingResponse>(
        `/bank-mappings/${id}/reconcile-balance`,
        payload,
      );
      return data;
    },

    async listRemoteAccounts(): Promise<RemoteSepayAccountResponse[]> {
      const { data } = await httpClient.get<RemoteSepayAccountResponse[]>(
        '/bank-mappings/remote-accounts',
      );
      return data;
    },

    async sync(id: number): Promise<BankSyncResponse> {
      const { data } = await httpClient.post<BankSyncResponse>(
        `/bank-mappings/${id}/sync`,
      );
      return data;
    },
  };
}

export type BankSyncApi = ReturnType<typeof createBankSyncApi>;
