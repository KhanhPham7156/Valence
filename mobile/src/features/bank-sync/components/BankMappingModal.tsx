import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Input,
  PickerSheet,
  type PickerOption,
} from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { normalizeApiError } from '@/lib/api-client';
import { formatCurrency } from '@/lib/money';
import type { Account } from '@/types/domain';

import { useRemoteSepayAccountsQuery } from '../hooks/useBankMappings';
import {
  bankMappingFormSchema,
  mappingToFormValues,
  sortAccountsForBankMapping,
  type BankMappingFormValues,
} from '../schemas/bankSyncSchema';
import type {
  BankAccountMappingResponse,
  RemoteSepayAccountResponse,
} from '../types';

export interface BankMappingModalProps {
  visible: boolean;
  mapping?: BankAccountMappingResponse | null;
  accounts: readonly Account[];
  apiSyncConfigured?: boolean;
  isSubmitting?: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: BankMappingFormValues) => void;
}

export function BankMappingModal({
  visible,
  mapping,
  accounts,
  apiSyncConfigured = false,
  isSubmitting = false,
  apiError,
  onClose,
  onSubmit,
}: BankMappingModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <BankMappingModalContent
      key={mapping ? `edit-mapping-${mapping.id}` : 'create-mapping'}
      mapping={mapping}
      accounts={accounts}
      apiSyncConfigured={apiSyncConfigured}
      isSubmitting={isSubmitting}
      apiError={apiError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

interface BankMappingModalContentProps {
  mapping?: BankAccountMappingResponse | null;
  accounts: readonly Account[];
  apiSyncConfigured: boolean;
  isSubmitting: boolean;
  apiError?: string | null;
  onClose: () => void;
  onSubmit: (values: BankMappingFormValues) => void;
}

function BankMappingModalContent({
  mapping,
  accounts,
  apiSyncConfigured,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: BankMappingModalContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEditing = Boolean(mapping);

  const sortedAccounts = useMemo(
    () => sortAccountsForBankMapping(accounts),
    [accounts],
  );

  const defaultAccountId = mapping
    ? mapping.accountId
    : (sortedAccounts[0]?.id ?? 0);

  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [remotePickerOpen, setRemotePickerOpen] = useState(false);
  const [remoteFetchEnabled, setRemoteFetchEnabled] = useState(false);

  const remoteAccountsQuery = useRemoteSepayAccountsQuery(
    remoteFetchEnabled && !isEditing,
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<BankMappingFormValues>({
    resolver: zodResolver(bankMappingFormSchema),
    defaultValues: mapping
      ? mappingToFormValues(mapping)
      : {
          accountId: defaultAccountId,
          gateway: '',
          accountNumber: '',
          subAccount: '',
          autoSyncEnabled: true,
          sepayBankAccountId: '',
        },
  });

  const selectedAccountId = useWatch({ control, name: 'accountId' });
  const selectedAccount = useMemo(
    () => sortedAccounts.find((acc) => acc.id === selectedAccountId) ?? null,
    [sortedAccounts, selectedAccountId],
  );

  const accountOptions = useMemo<PickerOption<number>[]>(
    () =>
      sortedAccounts.map((acc) => ({
        value: acc.id,
        label: acc.name,
        description: `${acc.type} • ${formatCurrency(acc.currentBalance, acc.currencyCode)}`,
        badge: acc.currencyCode,
        icon: acc.type === 'BANK' ? 'business-outline' : 'wallet-outline',
      })),
    [sortedAccounts],
  );

  const remoteAccounts = useMemo(
    () => remoteAccountsQuery.data ?? [],
    [remoteAccountsQuery.data],
  );

  const remoteOptions = useMemo<PickerOption<string>[]>(
    () =>
      remoteAccounts.map((remote) => ({
        value: remote.sepayBankAccountId,
        label: `${remote.bankBrandName} • ${remote.accountNumber}`,
        description:
          remote.accumulated !== null
            ? `Reported: ${formatCurrency(remote.accumulated, 'VND')}`
            : (remote.accountHolderName ?? 'SePay linked bank account'),
        badge: remote.active ? 'Active' : 'Inactive',
        icon: 'cloud-download-outline',
      })),
    [remoteAccounts],
  );

  const handleOpenRemoteImport = async () => {
    setRemoteFetchEnabled(true);
    const result = await remoteAccountsQuery.refetch();
    if (result.data && result.data.length > 0) {
      setRemotePickerOpen(true);
    }
  };

  const handleSelectRemoteAccount = (sepayBankAccountId: string) => {
    const chosen: RemoteSepayAccountResponse | undefined = remoteAccounts.find(
      (item) => item.sepayBankAccountId === sepayBankAccountId,
    );
    if (!chosen) {
      return;
    }
    setValue('gateway', chosen.bankBrandName, { shouldValidate: true });
    setValue('accountNumber', chosen.accountNumber, { shouldValidate: true });
    setValue('sepayBankAccountId', chosen.sepayBankAccountId, {
      shouldValidate: true,
    });
  };

  const remoteErrorText = remoteAccountsQuery.isError
    ? normalizeApiError(remoteAccountsQuery.error).message ||
      'Could not load remote SePay accounts.'
    : null;

  const submit = handleSubmit((values) => {
    onSubmit(values);
  });

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.root}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close modal"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.backdrop }]}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingBottom: Math.max(insets.bottom, Spacing.md),
            },
          ]}
        >
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
          </View>

          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <Text style={[styles.title, { color: theme.text }]}>
              {isEditing ? 'Edit Bank Mapping' : 'Link Bank via SePay'}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={({ pressed }) => [
                styles.closeButton,
                pressed && { backgroundColor: theme.backgroundElement },
              ]}
            >
              <Ionicons name="close" size={22} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {apiError ? (
              <View
                accessibilityRole="alert"
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: theme.expenseSubtle,
                    borderColor: theme.danger,
                  },
                ]}
              >
                <Ionicons name="alert-circle" size={18} color={theme.danger} />
                <Text style={[styles.errorText, { color: theme.danger }]}>
                  {apiError}
                </Text>
              </View>
            ) : null}

            {/* Valence Wallet Picker */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Valence Wallet <Text style={{ color: theme.expense }}>*</Text>
              </Text>
              <Pressable
                disabled={isEditing || sortedAccounts.length === 0}
                onPress={() => setAccountPickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Select Valence wallet"
                style={[
                  styles.pickerButton,
                  {
                    backgroundColor: isEditing
                      ? theme.muted
                      : theme.backgroundElement,
                    borderColor: errors.accountId
                      ? theme.danger
                      : theme.inputBorder,
                    opacity: isEditing ? 0.7 : 1,
                  },
                ]}
              >
                <View style={styles.pickerCopy}>
                  <Text
                    style={[
                      styles.pickerValue,
                      {
                        color: selectedAccount
                          ? theme.text
                          : theme.mutedForeground,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {selectedAccount
                      ? `${selectedAccount.name} (${selectedAccount.currencyCode})`
                      : 'Select a Valence wallet'}
                  </Text>
                  {selectedAccount ? (
                    <Text
                      style={[
                        styles.pickerHint,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Current balance:{' '}
                      {formatCurrency(
                        selectedAccount.currentBalance,
                        selectedAccount.currencyCode,
                      )}
                    </Text>
                  ) : null}
                </View>
                {!isEditing ? (
                  <Ionicons
                    name="chevron-down"
                    size={18}
                    color={theme.textSecondary}
                  />
                ) : null}
              </Pressable>
              {errors.accountId?.message ? (
                <Text style={[styles.fieldError, { color: theme.expense }]}>
                  {errors.accountId.message}
                </Text>
              ) : null}
            </View>

            {/* Optional Import from SePay API v2 */}
            {!isEditing && apiSyncConfigured ? (
              <View style={styles.importBox}>
                <Button
                  title="Import from SePay"
                  size="sm"
                  variant="secondary"
                  loading={remoteAccountsQuery.isFetching}
                  onPress={() => {
                    void handleOpenRemoteImport();
                  }}
                  leftIcon={
                    <Ionicons
                      name="cloud-download-outline"
                      size={16}
                      color={theme.text}
                    />
                  }
                />
                {remoteErrorText ? (
                  <Text
                    style={[
                      styles.remoteHint,
                      { color: theme.textSecondary },
                    ]}
                  >
                    {remoteErrorText}
                  </Text>
                ) : remoteFetchEnabled &&
                  !remoteAccountsQuery.isFetching &&
                  remoteAccounts.length === 0 ? (
                  <Text
                    style={[
                      styles.remoteHint,
                      { color: theme.textSecondary },
                    ]}
                  >
                    No linked bank accounts returned by SePay API.
                  </Text>
                ) : null}
              </View>
            ) : null}

            <Controller
              control={control}
              name="gateway"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Bank / Gateway"
                  placeholder="e.g. Vietcombank, MBBank, ACB"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.gateway?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="accountNumber"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Bank Account Number"
                  required
                  placeholder="e.g. 1017588888"
                  autoCapitalize="none"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.accountNumber?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="subAccount"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Virtual / Sub-account"
                  placeholder="Optional (leave blank for main account)"
                  autoCapitalize="none"
                  value={value ?? ''}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.subAccount?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="autoSyncEnabled"
              render={({ field: { value, onChange } }) => (
                <View
                  style={[
                    styles.switchRow,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.switchCopy}>
                    <Text style={[styles.switchLabel, { color: theme.text }]}>
                      Auto-sync webhooks
                    </Text>
                    <Text
                      style={[
                        styles.switchSub,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Automatically record incoming SePay transactions
                    </Text>
                  </View>
                  <Switch
                    value={value}
                    onValueChange={onChange}
                    accessibilityLabel="Auto-sync webhooks"
                    trackColor={{
                      false: theme.border,
                      true: theme.accent,
                    }}
                  />
                </View>
              )}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Button
              title="Cancel"
              variant="secondary"
              onPress={onClose}
              disabled={isSubmitting}
              style={styles.footerButton}
            />
            <Button
              title={isEditing ? 'Save Changes' : 'Link Account'}
              variant="primary"
              loading={isSubmitting}
              onPress={() => {
                void submit();
              }}
              style={styles.footerButton}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      <PickerSheet
        visible={accountPickerOpen}
        onClose={() => setAccountPickerOpen(false)}
        title="Select Valence Wallet"
        subtitle="Prioritizes Bank accounts"
        options={accountOptions}
        selectedValue={selectedAccountId}
        onSelect={(accountId) =>
          setValue('accountId', accountId, { shouldValidate: true })
        }
        searchable
        searchPlaceholder="Search wallets..."
      />

      <PickerSheet
        visible={remotePickerOpen}
        onClose={() => setRemotePickerOpen(false)}
        title="Import from SePay"
        subtitle="Select a bank account connected to your SePay profile"
        options={remoteOptions}
        onSelect={handleSelectRemoteAccount}
        emptyMessage="No SePay accounts found"
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: Radii.full,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  errorText: {
    flex: 1,
    fontSize: Typography.scale.sm.fontSize,
  },
  section: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.medium,
  },
  pickerButton: {
    minHeight: 48,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pickerCopy: {
    flex: 1,
    gap: 2,
  },
  pickerValue: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.medium,
  },
  pickerHint: {
    fontSize: Typography.scale.xs.fontSize,
  },
  fieldError: {
    fontSize: Typography.scale.xs.fontSize,
  },
  importBox: {
    gap: Spacing.xs,
    alignItems: 'flex-start',
  },
  remoteHint: {
    fontSize: Typography.scale.xs.fontSize,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.medium,
  },
  switchSub: {
    fontSize: Typography.scale.xs.fontSize,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm + 4,
    borderTopWidth: 1,
  },
  footerButton: {
    flex: 1,
  },
});
