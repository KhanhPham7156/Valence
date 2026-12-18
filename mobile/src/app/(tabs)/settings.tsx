import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Card style={styles.card}>
        <Pressable
          onPress={() => router.push('/categories')}
          accessibilityRole="button"
          accessibilityLabel="Manage Categories"
          style={({ pressed }) => [
            styles.navRow,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <View
            style={[styles.iconBox, { backgroundColor: theme.transferSubtle }]}
          >
            <Ionicons name="pricetags-outline" size={20} color={theme.accent} />
          </View>
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Categories
            </Text>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              Manage expense & income categories and subcategories
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.mutedForeground}
          />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Pressable
          onPress={() => router.push('/recurring')}
          accessibilityRole="button"
          accessibilityLabel="Recurring Transactions"
          style={({ pressed }) => [
            styles.navRow,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <View
            style={[styles.iconBox, { backgroundColor: theme.transferSubtle }]}
          >
            <Ionicons name="repeat-outline" size={20} color={theme.accent} />
          </View>
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              Recurring Transactions
            </Text>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              Manage weekly & monthly scheduled transactions
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.mutedForeground}
          />
        </Pressable>
      </Card>

      <Card style={styles.placeholderCard}>
        <Text style={[styles.placeholderTitle, { color: theme.text }]}>
          More Settings Coming Soon
        </Text>
        <Text style={[styles.placeholderText, { color: theme.textSecondary }]}>
          Profile editing, password security, active sessions, theme switcher,
          and sign-out controls will be added in Task 10.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  card: {
    padding: 0,
    overflow: 'hidden',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm + 4,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Spacing.md + 38 + Spacing.sm + 4,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  rowSub: {
    fontSize: Typography.scale.xs.fontSize,
  },
  placeholderCard: {
    gap: Spacing.xs,
  },
  placeholderTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  placeholderText: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
});
