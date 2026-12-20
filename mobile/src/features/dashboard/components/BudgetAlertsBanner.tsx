import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import type { BudgetAlert } from '@/types/domain';

export interface BudgetAlertsBannerProps {
  alerts: readonly BudgetAlert[];
  onPress: () => void;
}

export function BudgetAlertsBanner({ alerts, onPress }: BudgetAlertsBannerProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (alerts.length === 0) {
    return null;
  }

  const exceededAlerts = alerts.filter((alert) => alert.alertLevel === 'EXCEEDED');
  const hasExceeded = exceededAlerts.length > 0;
  const primaryAlert = exceededAlerts[0] ?? alerts[0];

  const accentColor = hasExceeded ? theme.expense : theme.warning;
  const backgroundColor = hasExceeded ? theme.expenseSubtle : theme.warningSubtle;

  const title = hasExceeded
    ? exceededAlerts.length === 1
      ? t('dashboard.limitsExceededSingular', { count: exceededAlerts.length })
      : t('dashboard.limitsExceededPlural', { count: exceededAlerts.length })
    : alerts.length === 1
      ? t('dashboard.budgetAlertsSingular', { count: alerts.length })
      : t('dashboard.budgetAlertsPlural', { count: alerts.length });

  const subtitle =
    primaryAlert.message ||
    t('dashboard.budgetAlertFallback', {
      name: primaryAlert.name,
      percent: primaryAlert.spentPercentage,
    });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}. Tap to view budgets.`}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor,
          borderColor: accentColor,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <View style={styles.iconWrap}>
        <Ionicons
          name={hasExceeded ? 'alert-circle' : 'warning'}
          size={20}
          color={accentColor}
        />
      </View>

      <View style={styles.copy}>
        <Text style={[styles.title, { color: accentColor }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: theme.text }]} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={accentColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  subtitle: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
});
