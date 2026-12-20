import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  useToastStore,
  type ToastItem,
  type ToastVariant,
} from '@/stores/toastStore';

const VARIANT_ICONS: Record<ToastVariant, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  warning: 'warning',
  info: 'information-circle',
};

function ToastRow({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const theme = useTheme();

  const accentColor = (() => {
    switch (item.variant) {
      case 'success':
        return theme.income;
      case 'error':
        return theme.danger;
      case 'warning':
        return theme.warning;
      case 'info':
        return theme.transfer;
    }
  })();

  const action = item.action;

  return (
    <View
      style={[
        styles.toast,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          borderLeftColor: accentColor,
          shadowColor: theme.text,
        },
      ]}
    >
      <Ionicons
        name={VARIANT_ICONS[item.variant]}
        size={20}
        color={accentColor}
        style={styles.icon}
      />

      <View style={styles.body}>
        <View
          accessible
          accessibilityRole="alert"
          accessibilityLiveRegion={
            item.variant === 'error' ? 'assertive' : 'polite'
          }
          style={styles.textRegion}
        >
          <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
          {item.message ? (
            <Text style={[styles.message, { color: theme.textSecondary }]}>
              {item.message}
            </Text>
          ) : null}
        </View>

        {action ? (
          <Pressable
            onPress={() => {
              onDismiss(item.id);
              void Promise.resolve(action.onPress()).catch(() => {});
            }}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            hitSlop={6}
            style={({ pressed }) => [
              styles.actionButton,
              {
                backgroundColor: theme.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.actionLabel, { color: theme.onAccent }]}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={() => onDismiss(item.id)}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        hitSlop={4}
        style={({ pressed }) => [
          styles.dismissButton,
          pressed && { backgroundColor: theme.backgroundElement },
        ]}
      >
        <Ionicons name="close" size={18} color={theme.mutedForeground} />
      </Pressable>
    </View>
  );
}

export function ToastViewport() {
  const insets = useSafeAreaInsets();
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.viewport, { top: insets.top + Spacing.sm }]}
    >
      {toasts.map((item) => (
        <ToastRow key={item.id} item={item} onDismiss={dismiss} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 1000,
    gap: Spacing.sm,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    paddingLeft: Spacing.sm + 4,
    paddingRight: Spacing.xs,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  icon: {
    flexShrink: 0,
  },
  body: {
    flex: 1,
    gap: Spacing.xs,
  },
  textRegion: {
    gap: 2,
  },
  title: {
    fontSize: Typography.scale.base.fontSize,
    lineHeight: Typography.scale.base.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  message: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  actionButton: {
    alignSelf: 'flex-start',
    minHeight: 32,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  dismissButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
