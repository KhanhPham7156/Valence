import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface PickerOption<T extends string | number = string> {
  value: T;
  label: string;
  description?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  badge?: string;
  disabled?: boolean;
}

export interface PickerSheetProps<T extends string | number = string> {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  options: readonly PickerOption<T>[];
  selectedValue?: T | null;
  onSelect: (value: T) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
}

export function PickerSheet<T extends string | number = string>({
  visible,
  onClose,
  title,
  subtitle,
  options,
  selectedValue,
  onSelect,
  searchable = false,
  searchPlaceholder = 'Search…',
  emptyMessage = 'No matching options',
}: PickerSheetProps<T>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return options;
    }
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(trimmed) ||
        option.description?.toLowerCase().includes(trimmed) ||
        option.badge?.toLowerCase().includes(trimmed),
    );
  }, [options, query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelect = (value: T) => {
    onSelect(value);
    setQuery('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.root}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close picker"
          onPress={handleClose}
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
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
              {subtitle ? (
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={handleClose}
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

          {searchable ? (
            <View style={styles.searchContainer}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                ]}
              >
                <Ionicons name="search-outline" size={18} color={theme.mutedForeground} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={searchPlaceholder}
                  placeholderTextColor={theme.mutedForeground}
                  accessibilityLabel={searchPlaceholder}
                  style={[styles.searchInput, { color: theme.text }]}
                  autoCorrect={false}
                  clearButtonMode="while-editing"
                />
              </View>
            </View>
          ) : null}

          <FlatList
            data={filteredOptions}
            keyExtractor={(item) => String(item.value)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={[styles.emptyText, { color: theme.mutedForeground }]}>
                  {emptyMessage}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isSelected = selectedValue === item.value;
              return (
                <Pressable
                  disabled={item.disabled}
                  onPress={() => handleSelect(item.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={item.label}
                  accessibilityState={{
                    selected: isSelected,
                    disabled: Boolean(item.disabled),
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    {
                      backgroundColor: isSelected
                        ? theme.backgroundSelected
                        : pressed
                          ? theme.backgroundElement
                          : 'transparent',
                      opacity: item.disabled ? 0.45 : 1,
                    },
                  ]}
                >
                  {item.icon ? (
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={isSelected ? theme.accent : theme.textSecondary}
                    />
                  ) : null}

                  <View style={styles.optionText}>
                    <View style={styles.optionLabelRow}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.optionLabel,
                          {
                            color: theme.text,
                            fontWeight: isSelected
                              ? Typography.weights.semibold
                              : Typography.weights.medium,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {item.badge ? (
                        <Text
                          style={[
                            styles.optionBadge,
                            {
                              color: theme.mutedForeground,
                              backgroundColor: theme.muted,
                            },
                          ]}
                        >
                          {item.badge}
                        </Text>
                      ) : null}
                    </View>
                    {item.description ? (
                      <Text
                        numberOfLines={1}
                        style={[styles.optionDescription, { color: theme.textSecondary }]}
                      >
                        {item.description}
                      </Text>
                    ) : null}
                  </View>

                  {isSelected ? (
                    <Ionicons name="checkmark-circle" size={22} color={theme.accent} />
                  ) : null}
                </Pressable>
              );
            }}
          />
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
    maxHeight: '78%',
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
    gap: Spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  subtitle: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  searchBox: {
    minHeight: 44,
    borderRadius: Radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm + 4,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontSize: Typography.scale.base.fontSize,
  },
  listContent: {
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  optionRow: {
    minHeight: 48,
    borderRadius: Radii.lg,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  optionLabel: {
    fontSize: Typography.scale.md.fontSize,
    lineHeight: Typography.scale.md.lineHeight,
    flexShrink: 1,
  },
  optionBadge: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
    fontWeight: Typography.weights.medium,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.full,
    overflow: 'hidden',
  },
  optionDescription: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  emptyContainer: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.scale.base.fontSize,
  },
});
