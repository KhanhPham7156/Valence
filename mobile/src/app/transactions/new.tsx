import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  toCreateTransactionRequest,
  TransactionForm,
  useCreateTransactionMutation,
  useTransactionAccounts,
  useTransactionCategories,
  type TransactionFormValues,
} from '@/features/transactions';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';

export default function NewTransactionModal() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const [apiError, setApiError] = useState<string | null>(null);

  const accountsQuery = useTransactionAccounts();
  const categoriesQuery = useTransactionCategories();
  const createMutation = useCreateTransactionMutation();

  const handleSubmit = async (
    values: TransactionFormValues,
    currencyCode?: string,
  ) => {
    setApiError(null);
    try {
      const payload = toCreateTransactionRequest(values, currencyCode);
      await createMutation.mutateAsync(payload);
      toast.success(t('transactions.addedToast'));
      router.back();
    } catch (error) {
      const normalized = normalizeApiError(error);
      setApiError(normalized.message || t('transactions.createError'));
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="close" size={22} color={theme.text} />
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>
          {t('transactions.newTitle')}
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      <TransactionForm
        accounts={accountsQuery.data ?? []}
        categories={categoriesQuery.data ?? []}
        isLoadingOptions={accountsQuery.isLoading || categoriesQuery.isLoading}
        isSubmitting={createMutation.isPending}
        submitLabel={t('transactions.saveButton')}
        apiError={apiError}
        onSubmit={(values, currencyCode) => {
          void handleSubmit(values, currencyCode);
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    borderBottomWidth: 1,
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: Typography.scale.lg.fontSize,
    lineHeight: Typography.scale.lg.lineHeight,
    fontWeight: Typography.weights.semibold,
  },
  headerSpacer: {
    width: 44,
  },
});
