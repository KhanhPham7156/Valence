import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AmountText, Badge, Button, Card } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  calculateDiscrepancy,
  hasBalanceDiscrepancy,
  maskAccountNumber,
  type BankAccountMappingResponse,
} from '@/features/bank-sync';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { formatMoney } from '@/lib/money';
import type { Account, AccountType } from '@/types/domain';

import { ACCOUNT_TYPE_LABELS } from '../schemas/accountSchema';

export interface AccountCardProps {
  account: Account;
  mapping?: BankAccountMappingResponse | null;
  isRevealed?: boolean;
  isSyncing?: boolean;
  isToggling?: boolean;
  onPress: (account: Account) => void;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
  onToggleReveal?: (mappingId: number) => void;
  onToggleAutoSync?: (mapping: BankAccountMappingResponse) => void;
  onSync?: (mapping: BankAccountMappingResponse) => void;
  onReconcile?: (mapping: BankAccountMappingResponse) => void;
}

const ACCOUNT_TYPE_ICONS: Record<AccountType, keyof typeof Ionicons.glyphMap> = {
  BANK: 'business-outline',
  E_WALLET: 'phone-portrait-outline',
  CASH: 'cash-outline',
  CREDIT_CARD: 'card-outline',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function formatShortSyncTime(iso?: string | null): string {
  if (!iso) return 'Never synced';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Never synced';
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function AccountCard({
  account,
  mapping,
  isRevealed = false,
  isSyncing = false,
  isToggling = false,
  onPress,
  onEdit,
  onDelete,
  onToggleReveal,
  onToggleAutoSync,
  onSync,
  onReconcile,
}: AccountCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const accentColor =
    account.color && HEX_COLOR_RE.test(account.color)
      ? account.color
      : theme.accent;

  const hasReported =
    mapping !== undefined &&
    mapping !== null &&
    mapping.lastReportedBalance !== null &&
    mapping.lastReportedBalance !== undefined;
  const discrepancy =
    mapping && hasReported
      ? calculateDiscrepancy(mapping.lastReportedBalance, account.currentBalance)
      : null;
  const showDelta =
    discrepancy !== null && hasBalanceDiscrepancy(discrepancy);

  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => onPress(account)}
        accessibilityRole="button"
        accessibilityLabel={`${account.name}, view transactions`}
        style={({ pressed }) => [styles.mainRow, pressed && { opacity: 0.8 }]}
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: `${accentColor}1F` },
          ]}
        >
          <Ionicons
            name={ACCOUNT_TYPE_ICONS[account.type]}
            size={20}
            color={accentColor}
          />
        </View>

        <View style={styles.copy}>
          <View style={styles.titleRow}>
            <Text
              style={[styles.name, { color: theme.text }]}
              numberOfLines={1}
            >
              {account.name}
            </Text>
            {!account.isActive ? (
              <Badge label={t('common.inactive')} variant="muted" size="sm" />
            ) : null}
          </View>
          <View style={styles.badgeRow}>
            <Badge
              label={ACCOUNT_TYPE_LABELS[account.type]}
              variant="transfer"
              size="sm"
            />
            {mapping?.gateway ? (
              <Badge label={mapping.gateway} variant="muted" size="sm" />
            ) : null}
            {mapping ? (
              hasReported ? (
                showDelta && discrepancy !== null ? (
                  <Badge
                    label={`Delta ${discrepancy}`}
                    variant="warning"
                    size="sm"
                  />
                ) : (
                  <Badge label="In Sync" variant="income" size="sm" />
                )
              ) : (
                <Badge label="No SePay balance" variant="muted" size="sm" />
              )
            ) : null}
            <Text style={[styles.currency, { color: theme.textSecondary }]}>
              {account.currencyCode}
            </Text>
          </View>
        </View>

        <View style={styles.balanceCol}>
          <AmountText
            amount={account.currentBalance}
            currency={account.currencyCode}
            size="md"
            weight="bold"
            tone="neutral"
          />
          <Text style={[styles.hint, { color: theme.mutedForeground }]}>
            Tap for ledger
          </Text>
        </View>
      </Pressable>

      {mapping ? (
        <View style={[styles.sepaySection, { borderTopColor: theme.border }]}>
          <View style={styles.sepayTopRow}>
            <View style={styles.sepayNumberRow}>
              <Text style={[styles.sepayNumber, { color: theme.text }]}>
                {isRevealed
                  ? mapping.accountNumber
                  : maskAccountNumber(mapping.accountNumber)}
              </Text>
              <Pressable
                onPress={() => onToggleReveal?.(mapping.id)}
                accessibilityRole="button"
                accessibilityLabel={
                  isRevealed
                    ? 'Hide full account number'
                    : 'Show full account number'
                }
                style={styles.revealBtn}
              >
                <Ionicons
                  name={isRevealed ? 'eye-off-outline' : 'eye-outline'}
                  size={15}
                  color={theme.textSecondary}
                />
                <Text
                  style={[styles.revealLabel, { color: theme.textSecondary }]}
                >
                  {isRevealed ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.autoSyncRow}>
              <Text
                style={[styles.autoSyncLabel, { color: theme.textSecondary }]}
              >
                {t('accounts.card.autoSync')}
              </Text>
              <Switch
                value={mapping.autoSyncEnabled}
                disabled={isToggling}
                onValueChange={() => onToggleAutoSync?.(mapping)}
                accessibilityLabel={`Toggle auto-sync for ${account.name}`}
                trackColor={{ false: theme.border, true: theme.accent }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.sepayMetaRow}>
            <Text style={[styles.sepayMeta, { color: theme.mutedForeground }]}>
              SePay:{' '}
              <Text style={{ color: theme.text, fontWeight: '600' }}>
                {mapping.lastReportedBalance !== null &&
                mapping.lastReportedBalance !== undefined
                  ? formatMoney(
                      mapping.lastReportedBalance,
                      account.currencyCode,
                    )
                  : 'Not reported'}
              </Text>
            </Text>
            <Text style={[styles.sepayMeta, { color: theme.mutedForeground }]}>
              {formatShortSyncTime(mapping.lastSyncedAt)}
            </Text>
          </View>

          <View style={styles.sepayActions}>
            {mapping.apiSyncConfigured ? (
              <Button
                title={t('accounts.card.sync')}
                size="sm"
                variant="primary"
                loading={isSyncing}
                leftIcon={
                  <Ionicons name="refresh" size={14} color={theme.onPrimary} />
                }
                onPress={() => onSync?.(mapping)}
                style={styles.sepayActionBtn}
              />
            ) : (
              <Badge label="Webhook mode" variant="muted" size="sm" />
            )}
            <Button
              title={t('accounts.card.reconcile')}
              size="sm"
              variant="secondary"
              leftIcon={
                <Ionicons name="scale-outline" size={14} color={theme.text} />
              }
              onPress={() => onReconcile?.(mapping)}
              style={styles.sepayActionBtn}
            />
          </View>
        </View>
      ) : null}

      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={() => onEdit(account)}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${account.name}`}
          style={({ pressed }) => [
            styles.footerAction,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="create-outline" size={16} color={theme.textSecondary} />
          <Text style={[styles.footerLabel, { color: theme.textSecondary }]}>
            {t('common.edit')}
          </Text>
        </Pressable>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Pressable
          onPress={() => onDelete(account)}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${account.name}`}
          style={({ pressed }) => [
            styles.footerAction,
            pressed && { backgroundColor: theme.expenseSubtle },
          ]}
        >
          <Ionicons name="trash-outline" size={16} color={theme.danger} />
          <Text style={[styles.footerLabel, { color: theme.danger }]}>
            {t('common.delete')}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.sm + 4,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  name: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    fontWeight: Typography.weights.semibold,
    flexShrink: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  currency: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.medium,
  },
  balanceCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  hint: {
    fontSize: 11,
  },
  sepaySection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  sepayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sepayNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sepayNumber: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    fontVariant: ['tabular-nums'],
  },
  revealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 28,
  },
  revealLabel: {
    fontSize: Typography.scale.xs.fontSize,
  },
  autoSyncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  autoSyncLabel: {
    fontSize: Typography.scale.xs.fontSize,
  },
  sepayMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  sepayMeta: {
    fontSize: 11,
  },
  sepayActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sepayActionBtn: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerAction: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerLabel: {
    fontSize: Typography.scale.sm.fontSize,
    fontWeight: Typography.weights.medium,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
  },
});
