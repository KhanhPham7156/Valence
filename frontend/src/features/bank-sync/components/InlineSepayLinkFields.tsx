import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, Landmark, Link2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { formatMoney } from '@/lib/money';
import { bankMappingsApi } from '../api';
import type { RemoteSepayAccount } from '../types';
import { maskAccountNumber } from '../utils';

export interface InlineSepayValues {
  enabled: boolean;
  gateway: string;
  accountNumber: string;
  subAccount: string;
  autoSyncEnabled: boolean;
  sepayBankAccountId: string;
}

export interface InlineSepayLinkFieldsProps {
  value: InlineSepayValues;
  onChange: (next: InlineSepayValues) => void;
  accountNumberError?: string | null;
  disabled?: boolean;
  isAlreadyLinked?: boolean;
}

export function InlineSepayLinkFields({
  value,
  onChange,
  accountNumberError,
  disabled = false,
  isAlreadyLinked = false,
}: InlineSepayLinkFieldsProps) {
  const { t } = useTranslation();
  const [remoteAccounts, setRemoteAccounts] = useState<
    RemoteSepayAccount[] | null
  >(null);
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const fetchRemoteMutation = useMutation({
    mutationFn: bankMappingsApi.getRemoteAccounts,
    onSuccess: (list) => {
      setRemoteError(null);
      setRemoteAccounts(list);
    },
    onError: (error) => {
      setRemoteError(
        extractApiErrorMessage(error, t('bankSync.fetchRemoteError')),
      );
    },
  });

  const handlePickRemote = (remote: RemoteSepayAccount) => {
    onChange({
      ...value,
      enabled: true,
      gateway: remote.bankBrandName,
      accountNumber: remote.accountNumber,
      sepayBankAccountId: remote.sepayBankAccountId,
    });
  };

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <label className="flex flex-1 cursor-pointer items-start gap-2.5 select-none">
          <input
            type="checkbox"
            className="mt-0.5 size-4 rounded border-border accent-accent"
            checked={value.enabled}
            disabled={disabled}
            onChange={(e) =>
              onChange({ ...value, enabled: e.target.checked })
            }
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-medium text-foreground">
                {t('bankSync.linkWithSepay')}
              </span>
              {isAlreadyLinked && (
                <Badge variant="income" icon={<Link2 />}>
                  {t('bankSync.linked')}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {t('bankSync.linkWithSepayDesc')}
            </p>
          </div>
        </label>

        {value.enabled && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<Download className="size-3.5" />}
            loading={fetchRemoteMutation.isPending}
            disabled={disabled}
            onClick={() => {
              setRemoteError(null);
              fetchRemoteMutation.mutate();
            }}
            className="shrink-0"
          >
            {t('bankSync.loadFromSepay')}
          </Button>
        )}
      </div>

      {value.enabled && (
        <div className="space-y-3 border-t border-border pt-3">
          {remoteError && (
            <p
              role="alert"
              className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning"
            >
              {remoteError}
            </p>
          )}

          {remoteAccounts && remoteAccounts.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                {t('bankSync.selectSepayAccount')}
              </p>
              <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto pr-1">
                {remoteAccounts.map((remote) => {
                  const selected =
                    value.accountNumber.trim() === remote.accountNumber;
                  return (
                    <button
                      key={`${remote.sepayBankAccountId}-${remote.accountNumber}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => handlePickRemote(remote)}
                      className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'border-accent bg-accent/10'
                          : 'border-border bg-card hover:bg-muted/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Landmark className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate font-semibold text-foreground">
                            {remote.bankBrandName}
                          </span>
                          <span className="mono-num text-muted-foreground">
                            {maskAccountNumber(remote.accountNumber)}
                          </span>
                        </div>
                        {remote.accountHolderName && (
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {remote.accountHolderName}
                          </p>
                        )}
                      </div>
                      {remote.accumulated !== null &&
                        remote.accumulated !== undefined && (
                          <span className="mono-num shrink-0 font-medium text-foreground">
                            {formatMoney(remote.accumulated, 'VND')}
                          </span>
                        )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {remoteAccounts && remoteAccounts.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {t('bankSync.noRemoteAccounts')}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('bankSync.bankAccountNumber')}
              required
              placeholder={t('bankSync.bankAccountNumberPlaceholder')}
              className="mono-num"
              disabled={disabled}
              error={accountNumberError ?? undefined}
              value={value.accountNumber}
              onChange={(e) =>
                onChange({ ...value, accountNumber: e.target.value })
              }
            />

            <Input
              label={t('bankSync.gatewayOptional')}
              placeholder={t('bankSync.gatewayPlaceholder')}
              disabled={disabled}
              value={value.gateway}
              onChange={(e) =>
                onChange({ ...value, gateway: e.target.value })
              }
            />
          </div>

          <Input
            label={t('bankSync.subAccountOptional')}
            placeholder={t('bankSync.subAccountPlaceholder')}
            className="mono-num"
            disabled={disabled}
            value={value.subAccount}
            onChange={(e) =>
              onChange({ ...value, subAccount: e.target.value })
            }
          />

          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
            <input
              type="checkbox"
              className="size-3.5 rounded border-border accent-accent"
              checked={value.autoSyncEnabled}
              disabled={disabled}
              onChange={(e) =>
                onChange({ ...value, autoSyncEnabled: e.target.checked })
              }
            />
            {t('bankSync.enableAutoSyncCheckbox')}
          </label>
        </div>
      )}
    </div>
  );
}
