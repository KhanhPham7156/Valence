import Ionicons from '@expo/vector-icons/Ionicons';
import * as Device from 'expo-device';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  findCurrentSessionId,
  isSessionExpiringSoon,
  parseUserAgentSummary,
  useRevokeSessionMutation,
  useSessionsQuery,
} from '@/features/settings';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/i18n';
import { normalizeApiError } from '@/lib/api-client';
import { toast } from '@/stores/toastStore';
import type { Session } from '@/types/domain';

function getCurrentDeviceName(): string {
  const name = Device.deviceName || Device.modelName;
  if (name && name.trim().length > 0) {
    return name.trim();
  }
  return `Valence Mobile (${Platform.OS})`;
}

function formatSessionTimestamp(value: string, locale: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

function getDeviceIconName(
  userAgent: string | null,
  deviceName: string,
): keyof typeof Ionicons.glyphMap {
  const source = `${userAgent ?? ''} ${deviceName}`;
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(source)) {
    return 'phone-portrait-outline';
  }
  if (/Mac|Windows|Linux|Laptop/i.test(source)) {
    return 'laptop-outline';
  }
  return 'desktop-outline';
}

export default function ActiveSessionsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t, locale } = useTranslation();
  const sessionsQuery = useSessionsQuery();
  const revokeMutation = useRevokeSessionMutation();
  const [revokingId, setRevokingId] = useState<number | null>(null);

  const sessions = useMemo(
    () => sessionsQuery.data ?? [],
    [sessionsQuery.data],
  );
  const currentDeviceName = useMemo(() => getCurrentDeviceName(), []);
  const currentSessionId = useMemo(
    () => findCurrentSessionId(sessions, currentDeviceName),
    [sessions, currentDeviceName],
  );

  const performRevoke = async (session: Session) => {
    setRevokingId(session.id);
    try {
      await revokeMutation.mutateAsync(session.id);
      toast.success(t('settings.sessions.revokedToast'));
    } catch (error) {
      const normalized = normalizeApiError(error);
      toast.error(
        t('settings.sessions.revokeFailed'),
        normalized.message || t('settings.sessions.revokeError'),
      );
    } finally {
      setRevokingId(null);
    }
  };

  const handleConfirmRevoke = (session: Session) => {
    const label =
      session.deviceName?.trim() ||
      parseUserAgentSummary(session.userAgent, session.deviceName);
    const message = t('settings.sessions.revokeConfirmMessage', {
      label,
      ip: session.ipAddress || t('settings.sessions.unknownIp'),
    });

    if (Platform.OS === 'web') {
      const confirmFn = (
        globalThis as { confirm?: (prompt: string) => boolean }
      ).confirm;
      if (!confirmFn || confirmFn(message)) {
        void performRevoke(session);
      }
      return;
    }

    Alert.alert(t('settings.sessions.revokeConfirmTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.sessions.revoke'),
        style: 'destructive',
        onPress: () => {
          void performRevoke(session);
        },
      },
    ]);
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
          accessibilityLabel={t('common.back')}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && { backgroundColor: theme.backgroundElement },
          ]}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </Pressable>

        <Text style={[styles.title, { color: theme.text }]}>
          {t('settings.sessions.title')}
        </Text>

        <View style={styles.headerRight}>
          {!sessionsQuery.isLoading && !sessionsQuery.isError ? (
            <Badge label={`${sessions.length}`} variant="muted" size="sm" />
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={sessionsQuery.isRefetching}
            onRefresh={() => {
              void sessionsQuery.refetch();
            }}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
      >
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {t('settings.sessions.subtitle')}
        </Text>

        {sessionsQuery.isLoading ? (
          <View style={styles.skeletonList}>
            <Skeleton width="100%" height={124} />
            <Skeleton width="100%" height={124} />
            <Skeleton width="100%" height={124} />
          </View>
        ) : sessionsQuery.isError ? (
          <View style={styles.errorState}>
            <EmptyState
              icon="cloud-offline-outline"
              title={t('settings.sessions.loadError')}
              description={
                normalizeApiError(sessionsQuery.error).message ||
                t('common.connectionError')
              }
            />
            <Button
              title={t('common.retry')}
              variant="secondary"
              onPress={() => {
                void sessionsQuery.refetch();
              }}
            />
          </View>
        ) : sessions.length === 0 ? (
          <EmptyState
            icon="phone-portrait-outline"
            title={t('settings.sessions.emptyTitle')}
            description={t('settings.sessions.emptyDesc')}
          />
        ) : (
          sessions.map((session) => {
            const isCurrent = session.id === currentSessionId;
            const summary = parseUserAgentSummary(
              session.userAgent,
              session.deviceName,
            );
            const deviceLabel = session.deviceName?.trim() || summary;
            const expiringSoon = isSessionExpiringSoon(session.expiresAt);
            const isRevoking =
              revokingId === session.id && revokeMutation.isPending;

            return (
              <Card
                key={session.id}
                style={[
                  styles.sessionCard,
                  isCurrent && { borderColor: theme.accent },
                ]}
              >
                <View style={styles.sessionTop}>
                  <View
                    style={[
                      styles.deviceIconBox,
                      {
                        backgroundColor: isCurrent
                          ? theme.transferSubtle
                          : theme.backgroundElement,
                      },
                    ]}
                  >
                    <Ionicons
                      name={getDeviceIconName(
                        session.userAgent,
                        session.deviceName,
                      )}
                      size={20}
                      color={isCurrent ? theme.accent : theme.textSecondary}
                    />
                  </View>

                  <View style={styles.sessionHeaderText}>
                    <View style={styles.titleBadgeRow}>
                      <Text
                        style={[styles.deviceTitle, { color: theme.text }]}
                        numberOfLines={1}
                      >
                        {deviceLabel}
                      </Text>
                      {isCurrent ? (
                        <Badge
                          label={t('settings.sessions.currentBadge')}
                          variant="transfer"
                          size="sm"
                        />
                      ) : null}
                      {expiringSoon ? (
                        <Badge
                          label={t('settings.sessions.expiringSoonBadge')}
                          variant="warning"
                          size="sm"
                        />
                      ) : null}
                    </View>

                    {summary !== deviceLabel ? (
                      <Text
                        style={[
                          styles.uaSummary,
                          { color: theme.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {summary}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View
                  style={[
                    styles.metaList,
                    { borderTopColor: theme.border },
                  ]}
                >
                  <View style={styles.metaRow}>
                    <Ionicons
                      name="globe-outline"
                      size={14}
                      color={theme.mutedForeground}
                    />
                    <Text
                      style={[
                        styles.metaText,
                        Typography.tabularNums,
                        { color: theme.textSecondary },
                      ]}
                    >
                      {session.ipAddress || t('settings.sessions.unknownIp')}
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={theme.mutedForeground}
                    />
                    <Text
                      style={[styles.metaText, { color: theme.textSecondary }]}
                    >
                      {t('settings.sessions.signedIn')}{' '}
                      <Text style={Typography.tabularNums}>
                        {formatSessionTimestamp(session.createdAt, locale)}
                      </Text>
                    </Text>
                  </View>

                  <View style={styles.metaRow}>
                    <Ionicons
                      name="hourglass-outline"
                      size={14}
                      color={theme.mutedForeground}
                    />
                    <Text
                      style={[styles.metaText, { color: theme.textSecondary }]}
                    >
                      {t('settings.sessions.expires')}{' '}
                      <Text style={Typography.tabularNums}>
                        {formatSessionTimestamp(session.expiresAt, locale)}
                      </Text>
                    </Text>
                  </View>
                </View>

                {isCurrent ? (
                  <Text
                    style={[styles.currentNote, { color: theme.textSecondary }]}
                  >
                    {t('settings.sessions.currentNote')}
                  </Text>
                ) : (
                  <View style={styles.cardActions}>
                    <Button
                      title={t('settings.sessions.revoke')}
                      loadingTitle={t('settings.sessions.revoking')}
                      variant="secondary"
                      size="sm"
                      loading={isRevoking}
                      disabled={revokeMutation.isPending && !isRevoking}
                      leftIcon={
                        <Ionicons
                          name="log-out-outline"
                          size={16}
                          color={theme.danger}
                        />
                      }
                      textStyle={{ color: theme.danger }}
                      onPress={() => handleConfirmRevoke(session)}
                    />
                  </View>
                )}
              </Card>
            );
          })
        )}
      </ScrollView>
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
  headerRight: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: Spacing.xs,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm + 4,
  },
  subtitle: {
    fontSize: Typography.scale.sm.fontSize,
    lineHeight: Typography.scale.sm.lineHeight,
  },
  skeletonList: {
    gap: Spacing.sm + 4,
  },
  errorState: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  sessionCard: {
    gap: Spacing.sm + 2,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm + 4,
  },
  deviceIconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionHeaderText: {
    flex: 1,
    gap: 2,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  deviceTitle: {
    fontSize: Typography.scale.md.fontSize,
    fontWeight: Typography.weights.semibold,
    flexShrink: 1,
  },
  uaSummary: {
    fontSize: Typography.scale.xs.fontSize,
  },
  metaList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  metaText: {
    fontSize: Typography.scale.xs.fontSize,
    lineHeight: Typography.scale.xs.lineHeight,
  },
  currentNote: {
    fontSize: Typography.scale.xs.fontSize,
    fontStyle: 'italic',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
});
