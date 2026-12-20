import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AmountText, Badge, Button, Input } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  maskAccountNumber,
  useRemoteSepayAccountsQuery,
  type RemoteSepayAccountResponse,
} from '@/features/bank-sync';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';

export interface InlineSepayValues {
  enabled: boolean;
  gateway: string;
  accountNumber: string;
  subAccount: string;
  autoSyncEnabled: boolean;
  sepayBankAccountId: string;
}

export const DEFAULT_INLINE_SEPAY_VALUES: InlineSepayValues = {
  enabled: false,
  gateway: '',
  accountNumber: '',
  subAccount: '',
  autoSyncEnabled: true,
  sepayBankAccountId: '',
};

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
  const theme = useTheme();
  const remoteQuery = useRemoteSepayAccountsQuery(false);

  const handleLoadRemote = () => {
    void remoteQuery.refetch();
  };

  const handlePickRemote = (remote: RemoteSepayAccountResponse) => {
    onChange({
      ...value,
      enabled: true,
      gateway: remote.bankBrandName,
      accountNumber: remote.accountNumber,
      sepayBankAccountId: remote.sepayBankAccountId,
    });
  };

  const remoteErrorMessage = remoteQuery.isError
    ? normalizeApiError(remoteQuery.error).message ||
      'Could not fetch SePay accounts. Enter your bank account details manually.'
    : null;

  return (
    <View
      style={[
        styles.container,
        {
          borderColor: theme.border,
          backgroundColor: theme.backgroundElement,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: theme.text }]}>
              Link with SePay
            </Text>
            {isAlreadyLinked ? (
              <Badge label="Linked" variant="income" size="sm" />
            ) : null}
          </View>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Auto-import transfers from this bank account via SePay.
          </Text>
        </View>

        <Switch
          value={value.enabled}
          disabled={disabled}
          onValueChange={(enabled) => onChange({ ...value, enabled })}
          accessibilityLabel="Link with SePay"
          trackColor={{ false: theme.border, true: theme.accent }}
          thumbColor="#FFFFFF"
        />
      </View>

      {value.enabled ? (
        <View style={[styles.fields, { borderTopColor: theme.border }]}>
          <Button
            title="Load from SePay"
            variant="secondary"
            size="sm"
            loading={remoteQuery.isFetching}
            disabled={disabled}
            leftIcon={
              <Ionicons
                name="cloud-download-outline"
                size={16}
                color={theme.text}
              />
            }
            onPress={handleLoadRemote}
          />

          {remoteErrorMessage ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.warningBanner,
                {
                  borderColor: theme.warning,
                  backgroundColor: `${theme.warning}1A`,
                },
              ]}
            >
              <Text style={[styles.warningText, { color: theme.warning }]}>
                {remoteErrorMessage}
              </Text>
            </View>
          ) : null}

          {remoteQuery.data && remoteQuery.data.length > 0 ? (
            <View style={styles.remoteList}>
              <Text style={[styles.remoteLabel, { color: theme.textSecondary }]}>
                Select a SePay account to autofill
              </Text>
              {remoteQuery.data.map((remote) => {
                const selected =
                  value.accountNumber.trim() === remote.accountNumber;
                return (
                  <Pressable
                    key={`${remote.sepayBankAccountId}-${remote.accountNumber}`}
                    disabled={disabled}
                    onPress={() => handlePickRemote(remote)}
                    style={[
                      styles.remoteItem,
                      {
                        borderColor: selected ? theme.accent : theme.border,
                        backgroundColor: theme.card,
                      },
                    ]}
                  >
                    <View style={styles.remoteItemCopy}>
                      <Text
                        style={[styles.remoteBrand, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {remote.bankBrandName}{' '}
                        <Text style={{ color: theme.textSecondary }}>
                          {maskAccountNumber(remote.accountNumber)}
                        </Text>
                      </Text>
                      {remote.accountHolderName ? (
                        <Text
                          style={[
                            styles.remoteHolder,
                            { color: theme.mutedForeground },
                          ]}
                          numberOfLines={1}
                        >
                          {remote.accountHolderName}
                        </Text>
                      ) : null}
                    </View>
                    {remote.accumulated !== null &&
                    remote.accumulated !== undefined ? (
                      <AmountText
                        amount={remote.accumulated}
                        currency="VND"
                        size="sm"
                        weight="medium"
                        tone="neutral"
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : remoteQuery.data && remoteQuery.data.length === 0 ? (
            <Text style={[styles.emptyRemote, { color: theme.mutedForeground }]}>
              No accounts returned by SePay API v2. Enter details manually below.
            </Text>
          ) : null}

          <Input
            label="Bank Account Number"
            required
            placeholder="e.g. 0987654321"
            keyboardType="number-pad"
            editable={!disabled}
            value={value.accountNumber}
            onChangeText={(accountNumber) =>
              onChange({ ...value, accountNumber })
            }
            error={accountNumberError ?? undefined}
          />

          <Input
            label="Bank / Gateway (optional)"
            placeholder="e.g. MBBank"
            editable={!disabled}
            value={value.gateway}
            onChangeText={(gateway) => onChange({ ...value, gateway })}
          />

          <Input
            label="Sub-account / VA (optional)"
            placeholder="Leave blank unless using a virtual account"
            editable={!disabled}
            value={value.subAccount}
            onChangeText={(subAccount) => onChange({ ...value, subAccount })}
          />

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: theme.textSecondary }]}>
              Enable automatic webhook sync
            </Text>
            <Switch
              value={value.autoSyncEnabled}
              disabled={disabled}
              onValueChange={(autoSyncEnabled) =>
                onChange({ ...value, autoSyncEnabled })
              }
              accessibilityLabel="Enable automatic webhook sync"
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.sm + 4,
    gap: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  title: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  subtitle: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  fields: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  warningBanner: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
  },
  warningText: {
    fontSize: Typography.scale.xs.fontSize,
  },
  remoteList: {
    gap: 6,
  },
  remoteLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.medium,
  },
  remoteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 4,
  },
  remoteItemCopy: {
    flex: 1,
    gap: 2,
  },
  remoteBrand: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  remoteHolder: {
    fontSize: 11,
  },
  emptyRemote: {
    fontSize: Typography.scale.xs.fontSize,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  switchLabel: {
    flex: 1,
    fontSize: Typography.scale.xs.fontSize,
  },
});
