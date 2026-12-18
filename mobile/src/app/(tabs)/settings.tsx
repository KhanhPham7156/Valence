import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Badge, Button, Card } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore, type ThemePreference } from '@/stores/themeStore';

interface NavRowConfig {
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  route:
    | '/settings/profile'
    | '/settings/change-password'
    | '/settings/sessions'
    | '/categories'
    | '/recurring';
}

const ACCOUNT_SECURITY_ROWS: readonly NavRowConfig[] = [
  {
    label: 'Profile',
    subtitle: 'Personal info, currency, language & timezone',
    icon: 'person-outline',
    route: '/settings/profile',
  },
  {
    label: 'Change Password',
    subtitle: 'Update your account password',
    icon: 'key-outline',
    route: '/settings/change-password',
  },
  {
    label: 'Active Sessions',
    subtitle: 'View and revoke signed-in devices',
    icon: 'phone-portrait-outline',
    route: '/settings/sessions',
  },
];

const WORKSPACE_ROWS: readonly NavRowConfig[] = [
  {
    label: 'Categories',
    subtitle: 'Manage expense & income categories and subcategories',
    icon: 'pricetags-outline',
    route: '/categories',
  },
  {
    label: 'Recurring Transactions',
    subtitle: 'Manage weekly & monthly scheduled transactions',
    icon: 'repeat-outline',
    route: '/recurring',
  },
];

const THEME_OPTIONS: readonly {
  value: ThemePreference;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'system', label: 'System', icon: 'contrast-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

function getInitials(fullName: string | null | undefined, username?: string): string {
  const source = fullName?.trim() || username?.trim() || '';
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const themePreference = useThemeStore((state) => state.preference);
  const setThemePreference = useThemeStore((state) => state.setPreference);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const trimmedAvatar = user?.avatarUrl?.trim() || '';
  const canRenderAvatar =
    failedAvatarUrl !== trimmedAvatar &&
    (trimmedAvatar.startsWith('https://') ||
      trimmedAvatar.startsWith('http://'));

  const displayName = user?.fullName?.trim() || user?.username || 'Valence User';
  const email = user?.email || '';
  const defaultCurrency = user?.defaultCurrency || 'VND';

  const performSignOut = async () => {
    setIsLoggingOut(true);
    try {
      await useAuthStore.getState().logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleConfirmSignOut = () => {
    const message =
      'Are you sure you want to sign out of Valence on this device?';

    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (prompt: string) => boolean }
      ).confirm;
      if (!confirmFn || confirmFn(message)) {
        void performSignOut();
      }
      return;
    }

    Alert.alert('Sign Out', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          void performSignOut();
        },
      },
    ]);
  };

  const renderNavRows = (rows: readonly NavRowConfig[]) =>
    rows.map((row, index) => (
      <View key={row.route}>
        {index > 0 ? (
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
        ) : null}
        <Pressable
          onPress={() => router.push(row.route)}
          accessibilityRole="button"
          accessibilityLabel={row.label}
          style={({ pressed }) => [
            styles.navRow,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <View
            style={[styles.iconBox, { backgroundColor: theme.transferSubtle }]}
          >
            <Ionicons name={row.icon} size={20} color={theme.accent} />
          </View>
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: theme.text }]}>
              {row.label}
            </Text>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              {row.subtitle}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={theme.mutedForeground}
          />
        </Pressable>
      </View>
    ));

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Summary Header */}
      <Card style={styles.profileCard}>
        <View style={styles.profileRow}>
          <View
            style={[
              styles.avatarCircle,
              {
                backgroundColor: theme.transferSubtle,
                borderColor: theme.border,
              },
            ]}
          >
            {canRenderAvatar ? (
              <Image
                source={{ uri: trimmedAvatar }}
                style={styles.avatarImage}
                onError={() => setFailedAvatarUrl(trimmedAvatar)}
                accessibilityLabel={`${displayName} avatar`}
              />
            ) : (
              <Text style={[styles.avatarInitials, { color: theme.accent }]}>
                {getInitials(user?.fullName, user?.username)}
              </Text>
            )}
          </View>

          <View style={styles.profileCopy}>
            <View style={styles.profileNameRow}>
              <Text
                style={[styles.profileName, { color: theme.text }]}
                numberOfLines={1}
              >
                {displayName}
              </Text>
              <Badge label={defaultCurrency} variant="muted" size="sm" />
            </View>
            {email ? (
              <Text
                style={[styles.profileEmail, { color: theme.textSecondary }]}
                numberOfLines={1}
              >
                {email}
              </Text>
            ) : null}
          </View>
        </View>
      </Card>

      {/* Account & Security */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          ACCOUNT & SECURITY
        </Text>
        <Card style={styles.card}>{renderNavRows(ACCOUNT_SECURITY_ROWS)}</Card>
      </View>

      {/* Organization & Automation */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          MANAGEMENT
        </Text>
        <Card style={styles.card}>{renderNavRows(WORKSPACE_ROWS)}</Card>
      </View>

      {/* Appearance / Theme Preference */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
          APPEARANCE
        </Text>
        <Card style={styles.themeCard}>
          <Text style={[styles.themeTitle, { color: theme.text }]}>
            Theme Preference
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Theme preference"
            style={[
              styles.themeSegmented,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.border,
              },
            ]}
          >
            {THEME_OPTIONS.map((option) => {
              const isSelected = themePreference === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    void setThemePreference(option.value);
                  }}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.themeOption,
                    isSelected && {
                      backgroundColor: theme.card,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={option.icon}
                    size={16}
                    color={isSelected ? theme.accent : theme.textSecondary}
                  />
                  <Text
                    style={[
                      styles.themeOptionText,
                      {
                        color: isSelected ? theme.text : theme.textSecondary,
                        fontWeight: isSelected
                          ? Typography.weights.semibold
                          : Typography.weights.medium,
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      </View>

      {/* Sign Out */}
      <View style={styles.signOutWrapper}>
        <Button
          title="Sign Out"
          loadingTitle="Signing out..."
          variant="destructive"
          fullWidth
          loading={isLoggingOut}
          leftIcon={
            <Ionicons
              name="log-out-outline"
              size={18}
              color={theme.onDanger}
            />
          }
          onPress={handleConfirmSignOut}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  profileCard: {
    padding: Spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: Radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 52,
    height: 52,
  },
  avatarInitials: {
    fontSize: Typography.scale.lg.fontSize,
    fontWeight: Typography.weights.bold,
  },
  profileCopy: {
    flex: 1,
    gap: 3,
  },
  profileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  profileName: {
    fontSize: Typography.scale.lg.fontSize,
    fontWeight: Typography.weights.semibold,
    flexShrink: 1,
  },
  profileEmail: {
    fontSize: Typography.scale.xs.fontSize,
  },
  section: {
    gap: Spacing.xs + 2,
  },
  sectionLabel: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.semibold,
    letterSpacing: 0.6,
    paddingHorizontal: Spacing.xs,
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
  themeCard: {
    gap: Spacing.sm + 2,
  },
  themeTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
  },
  themeSegmented: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  themeOption: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  themeOptionText: {
    fontSize: Typography.scale.sm.fontSize,
  },
  signOutWrapper: {
    paddingTop: Spacing.xs,
  },
});
