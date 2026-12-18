import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AmountText, Badge, Card } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Account, AccountType } from '@/types/domain';

import { ACCOUNT_TYPE_LABELS } from '../schemas/accountSchema';

export interface AccountCardProps {
  account: Account;
  onPress: (account: Account) => void;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
}

const ACCOUNT_TYPE_ICONS: Record<AccountType, keyof typeof Ionicons.glyphMap> = {
  BANK: 'business-outline',
  E_WALLET: 'phone-portrait-outline',
  CASH: 'cash-outline',
  CREDIT_CARD: 'card-outline',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function AccountCard({
  account,
  onPress,
  onEdit,
  onDelete,
}: AccountCardProps) {
  const theme = useTheme();
  const accentColor =
    account.color && HEX_COLOR_RE.test(account.color)
      ? account.color
      : theme.accent;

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
              <Badge label="Inactive" variant="muted" size="sm" />
            ) : null}
          </View>
          <View style={styles.badgeRow}>
            <Badge
              label={ACCOUNT_TYPE_LABELS[account.type]}
              variant="transfer"
              size="sm"
            />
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
            Edit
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
            Delete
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
