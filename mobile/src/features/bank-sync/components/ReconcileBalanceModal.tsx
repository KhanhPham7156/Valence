import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmountText, Button, Input } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { toDecimal } from '@/lib/money';

import {
  calculateDiscrepancy,
  hasBalanceDiscrepancy,
  reconcileBalanceFormSchema,
  toReconcileBalanceRequest,
  type ReconcileBalanceFormValues,
} from '../schemas/bankSyncSchema';
import type {
  BankAccountMappingResponse,
  ReconcileBalanceRequest,
} from '../types';

export interface ReconcileBalanceModalProps {
  visible: boolean;
  mapping: BankAccountMappingResponse | null;
  isSubmitting?: boolean;
  apiError?: string | null;
  onClose: () => void;
  onMatchReported: (mapping: BankAccountMappingResponse) => void;
  onApplyActual: (
    mapping: BankAccountMappingResponse,
    payload: ReconcileBalanceRequest,
  ) => void;
}

export function ReconcileBalanceModal({
  visible,
  mapping,
  isSubmitting = false,
  apiError,
  onClose,
  onMatchReported,
  onApplyActual,
}: ReconcileBalanceModalProps) {
  if (!visible || !mapping) {
    return null;
  }

  return (
    <ReconcileBalanceModalContent
      key={`reconcile-${mapping.id}-${mapping.accountCurrentBalance}-${mapping.lastReportedBalance ?? 'none'}`}
      mapping={mapping}
      isSubmitting={isSubmitting}
      apiError={apiError}
      onClose={onClose}
      onMatchReported={onMatchReported}
      onApplyActual={onApplyActual}
    />
  );
}

interface ReconcileBalanceModalContentProps {
  mapping: BankAccountMappingResponse;
  isSubmitting: boolean;
  apiError?: string | null;
  onClose: () => void;
  onMatchReported: (mapping: BankAccountMappingResponse) => void;
  onApplyActual: (
    mapping: BankAccountMappingResponse,
    payload: ReconcileBalanceRequest,
  ) => void;
}

function ReconcileBalanceModalContent({
  mapping,
  isSubmitting,
  apiError,
  onClose,
  onMatchReported,
  onApplyActual,
}: ReconcileBalanceModalContentProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const hasReported =
    mapping.lastReportedBalance !== null &&
    mapping.lastReportedBalance !== undefined;
  const discrepancy = calculateDiscrepancy(
    mapping.lastReportedBalance,
    mapping.accountCurrentBalance,
  );
  const hasDiff = hasBalanceDiscrepancy(discrepancy);

  const defaultBalance = hasReported
    ? toDecimal(mapping.lastReportedBalance!).toFixed()
    : toDecimal(mapping.accountCurrentBalance).toFixed();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ReconcileBalanceFormValues>({
    resolver: zodResolver(reconcileBalanceFormSchema),
    defaultValues: {
      actualBalance: defaultBalance,
    },
  });

  const submitManual = handleSubmit((values) => {
    onApplyActual(mapping, toReconcileBalanceRequest(values));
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
              Khớp số dư (Reconcile)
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

            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.walletTitle, { color: theme.text }]}>
                {mapping.accountName} • {mapping.gateway || 'Bank'} (
                {mapping.accountNumber})
              </Text>

              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>
                  Valence Balance
                </Text>
                <AmountText
                  amount={mapping.accountCurrentBalance}
                  currency={mapping.accountCurrencyCode}
                  signed={false}
                  tone="neutral"
                  size="md"
                  weight="semibold"
                />
              </View>

              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: theme.textSecondary }]}>
                  SePay Reported Balance
                </Text>
                {hasReported ? (
                  <AmountText
                    amount={mapping.lastReportedBalance!}
                    currency={mapping.accountCurrencyCode}
                    signed={false}
                    tone="neutral"
                    size="md"
                    weight="semibold"
                  />
                ) : (
                  <Text style={[styles.mutedValue, { color: theme.mutedForeground }]}>
                    Not reported
                  </Text>
                )}
              </View>

              {discrepancy !== null ? (
                <View style={styles.metricRow}>
                  <Text
                    style={[styles.metricLabel, { color: theme.textSecondary }]}
                  >
                    Discrepancy
                  </Text>
                  <AmountText
                    amount={discrepancy}
                    currency={mapping.accountCurrencyCode}
                    signed
                    tone={hasDiff ? 'warning' : 'income'}
                    size="md"
                    weight="bold"
                  />
                </View>
              ) : null}
            </View>

            <Text style={[styles.infoCopy, { color: theme.textSecondary }]}>
              Adjusts the wallet&apos;s initial balance so your Valence balance
              matches the real bank balance without modifying or deleting any
              transactions.
            </Text>

            {hasReported ? (
              <Button
                title="Match SePay Reported Balance"
                variant="primary"
                loading={isSubmitting}
                onPress={() => onMatchReported(mapping)}
                leftIcon={
                  <Ionicons
                    name="checkmark-done-outline"
                    size={18}
                    color={theme.onAccent}
                  />
                }
              />
            ) : null}

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <Controller
              control={control}
              name="actualBalance"
              render={({ field: { value, onChange, onBlur } }) => (
                <Input
                  label="Manual Actual Bank Balance"
                  required
                  numeric
                  placeholder="0"
                  helperText="Use this for banks like MBBank that do not report accumulated balance."
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.actualBalance?.message}
                />
              )}
            />

            <Button
              title="Apply Actual Balance"
              variant={hasReported ? 'secondary' : 'primary'}
              loading={isSubmitting}
              onPress={() => {
                void submitManual();
              }}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Button
              title="Close"
              variant="ghost"
              onPress={onClose}
              disabled={isSubmitting}
              fullWidth
            />
          </View>
        </View>
      </KeyboardAvoidingView>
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
  summaryBox: {
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  walletTitle: {
    fontSize: Typography.scale.base.fontSize,
    fontWeight: Typography.weights.semibold,
    marginBottom: 2,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metricLabel: {
    fontSize: Typography.scale.sm.fontSize,
  },
  mutedValue: {
    fontSize: Typography.scale.sm.fontSize,
    fontStyle: 'italic',
  },
  infoCopy: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
});
