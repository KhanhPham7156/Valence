import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useState, type ComponentProps } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';

import { ENV } from '@/constants/env';
import { Radii, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { resolveAvatarUrl } from '@/lib/avatar';
import { useAuthStore } from '@/stores/authStore';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function createTabBarIcon(activeName: IoniconName, inactiveName: IoniconName) {
  return function TabBarIcon({
    color,
    focused,
    size,
  }: {
    color: ColorValue;
    focused: boolean;
    size: number;
  }) {
    const iconColor = typeof color === 'number' ? undefined : (color ?? undefined);

    return <Ionicons name={focused ? activeName : inactiveName} size={size} color={iconColor} />;
  };
}

function getInitials(fullName: string | null | undefined, username?: string): string {
  const source = fullName?.trim() || username?.trim() || '';
  if (!source) return '?';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function HeaderAvatarButton() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const resolvedAvatar = resolveAvatarUrl(user?.avatarUrl, ENV.apiBaseUrl);
  const canRenderAvatar = Boolean(resolvedAvatar) && failedAvatarUrl !== resolvedAvatar;

  return (
    <Pressable
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityLabel={t('tabs.settings')}
      style={({ pressed }) => [
        styles.headerAvatarButton,
        pressed && { opacity: 0.75 },
      ]}>
      <View
        style={[
          styles.avatarCircle,
          {
            backgroundColor: theme.transferSubtle,
            borderColor: theme.border,
          },
        ]}>
        {canRenderAvatar && resolvedAvatar ? (
          <Image
            source={{ uri: resolvedAvatar }}
            style={styles.avatarImage}
            onError={() => setFailedAvatarUrl(resolvedAvatar)}
            accessibilityLabel={t('tabs.settings')}
          />
        ) : (
          <Text style={[styles.avatarInitials, { color: theme.accent }]}>
            {getInitials(user?.fullName, user?.username)}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const overviewTabIcon = createTabBarIcon('grid', 'grid-outline');
const transactionsTabIcon = createTabBarIcon('swap-horizontal', 'swap-horizontal-outline');
const accountsTabIcon = createTabBarIcon('wallet', 'wallet-outline');
const budgetsTabIcon = createTabBarIcon('pie-chart', 'pie-chart-outline');

export default function TabsLayout() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: {
          backgroundColor: theme.card,
          borderTopColor: theme.border,
          height: 62,
          paddingBottom: 6,
          paddingTop: 4,
        },
        headerStyle: {
          backgroundColor: theme.card,
        },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        headerRight: () => <HeaderAvatarButton />,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.overview'),
          tabBarIcon: overviewTabIcon,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: t('tabs.transactions'),
          tabBarIcon: transactionsTabIcon,
          headerRight: () => (
            <View style={styles.headerRightGroup}>
              <Pressable
                onPress={() => router.push('/recurring')}
                accessibilityRole="button"
                accessibilityLabel={t('tabs.recurringA11y')}
                style={({ pressed }) => [
                  styles.headerIconButton,
                  pressed && { opacity: 0.7 },
                ]}>
                <Ionicons name="repeat-outline" size={22} color={theme.text} />
              </Pressable>
              <HeaderAvatarButton />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: t('common.add'),
          tabBarLabel: () => null,
          tabBarButton: () => (
            <View style={styles.centerAddSlot}>
              <Pressable
                onPress={() => router.push('/transactions/new')}
                accessibilityRole="button"
                accessibilityLabel={t('dashboard.addTransactionA11y')}
                style={({ pressed }) => [
                  styles.centerAddButton,
                  {
                    backgroundColor: theme.accent,
                    borderColor: theme.card,
                    opacity: pressed ? 0.88 : 1,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  },
                ]}>
                <Ionicons name="add" size={28} color={theme.onAccent} />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="accounts"
        options={{
          title: t('tabs.accounts'),
          tabBarIcon: accountsTabIcon,
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: t('tabs.budgets'),
          tabBarIcon: budgetsTabIcon,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconButton: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 34,
    height: 34,
  },
  avatarInitials: {
    fontSize: Typography.scale.xs.fontSize,
    fontWeight: Typography.weights.bold,
  },
  centerAddSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerAddButton: {
    width: 52,
    height: 52,
    borderRadius: Radii.full,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
