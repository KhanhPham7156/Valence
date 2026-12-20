import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, type ColorValue } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';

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

const overviewTabIcon = createTabBarIcon('grid', 'grid-outline');
const transactionsTabIcon = createTabBarIcon('swap-horizontal', 'swap-horizontal-outline');
const accountsTabIcon = createTabBarIcon('wallet', 'wallet-outline');
const budgetsTabIcon = createTabBarIcon('pie-chart', 'pie-chart-outline');
const settingsTabIcon = createTabBarIcon('settings', 'settings-outline');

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
        },
        headerStyle: {
          backgroundColor: theme.card,
        },
        headerTintColor: theme.text,
        headerShadowVisible: false,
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
            <Pressable
              onPress={() => router.push('/recurring')}
              accessibilityRole="button"
              accessibilityLabel={t('tabs.recurringA11y')}
              style={({ pressed }) => ({
                minWidth: 44,
                minHeight: 44,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 8,
                opacity: pressed ? 0.7 : 1,
              })}>
              <Ionicons name="repeat-outline" size={22} color={theme.text} />
            </Pressable>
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
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: settingsTabIcon,
        }}
      />
    </Tabs>
  );
}
