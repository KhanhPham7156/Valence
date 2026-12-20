import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Clock,
  Globe,
  Laptop,
  LogOut,
  Monitor,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { authApi } from '@/features/auth/api/authApi';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useToastStore } from '@/stores/toastStore';
import type { Session } from '@/types/domain';
import {
  isSessionExpiringSoon,
  parseUserAgentSummary,
} from '../utils/settingsSchemas';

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

function getDeviceIcon(userAgent: string | null, deviceName: string) {
  const source = `${userAgent ?? ''} ${deviceName}`;
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(source)) {
    return <Smartphone className="size-4" aria-hidden="true" />;
  }
  if (/Mac|Windows|Linux|Laptop/i.test(source)) {
    return <Laptop className="size-4" aria-hidden="true" />;
  }
  return <Monitor className="size-4" aria-hidden="true" />;
}

export function ActiveSessionsCard() {
  const { t, locale } = useTranslation();
  const [sessionToRevoke, setSessionToRevoke] = useState<Session | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.getSessions,
  });

  const revokeMutation = useMutation({
    mutationFn: (sessionId: number) => authApi.revokeSession(sessionId),
    onSuccess: async () => {
      setRevokeError(null);
      setSessionToRevoke(null);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      showToast({
        message: t('settings.sessionRevoked'),
        variant: 'success',
      });
    },
    onError: (error) => {
      setRevokeError(
        extractApiErrorMessage(
          error,
          t('settings.sessionRevokeError'),
        ),
      );
    },
  });

  const sessions = sessionsQuery.data ?? [];

  const closeModal = () => {
    if (revokeMutation.isPending) {
      return;
    }
    setSessionToRevoke(null);
    setRevokeError(null);
  };

  const confirmRevoke = () => {
    if (!sessionToRevoke) return;
    setRevokeError(null);
    revokeMutation.mutate(sessionToRevoke.id);
  };

  return (
    <>
      <Card>
        <CardHeader className="mb-5 flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck
                className="size-5 text-muted-foreground"
                aria-hidden="true"
              />
              {t('settings.activeSessionsTitle')}
            </CardTitle>
            <CardDescription className="mt-1">
              {t('settings.activeSessionsDesc')}
            </CardDescription>
          </div>
          {!sessionsQuery.isPending && !sessionsQuery.isError && (
            <Badge variant="muted" className="mono-num w-fit">
              {t('accounts.activeCount', { count: sessions.length })}
            </Badge>
          )}
        </CardHeader>

        {sessionsQuery.isPending ? (
          <div
            aria-busy="true"
            aria-label={t('settings.loadingSessions')}
            className="space-y-3"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3.5 w-64" />
                </div>
                <Skeleton className="h-9 w-24" />
              </div>
            ))}
          </div>
        ) : sessionsQuery.isError ? (
          <EmptyState
            variant="error"
            title={t('settings.sessionsErrorTitle')}
            description={extractApiErrorMessage(
              sessionsQuery.error,
              t('settings.sessionsErrorDesc'),
            )}
            action={
              <Button
                variant="secondary"
                onClick={() => void sessionsQuery.refetch()}
              >
                {t('common.retry')}
              </Button>
            }
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            title={t('settings.noSessionsTitle')}
            description={t('settings.noSessionsDesc')}
          />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {sessions.map((session) => {
              const summary = parseUserAgentSummary(
                session.userAgent,
                session.deviceName,
              );
              const deviceLabel =
                session.deviceName?.trim() || summary;
              const expiringSoon = isSessionExpiringSoon(session.expiresAt);

              return (
                <li
                  key={session.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                      {getDeviceIcon(session.userAgent, session.deviceName)}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {deviceLabel}
                        </p>
                        {summary !== deviceLabel && (
                          <span className="text-xs text-muted-foreground">
                            {summary}
                          </span>
                        )}
                        {expiringSoon && (
                          <Badge
                            variant="warning"
                            icon={<Clock className="size-3.5" />}
                          >
                            {t('settings.expiringSoon')}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="mono-num">
                            {session.ipAddress || t('settings.unknownIp')}
                          </span>
                        </span>
                        <span>
                          {t('settings.signedInAt')}{' '}
                          <span className="mono-num">
                            {formatSessionTimestamp(session.createdAt, locale)}
                          </span>
                        </span>
                        <span>
                          {t('settings.expiresAt')}{' '}
                          <span className="mono-num">
                            {formatSessionTimestamp(session.expiresAt, locale)}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<LogOut />}
                      onClick={() => {
                        setRevokeError(null);
                        setSessionToRevoke(session);
                      }}
                    >
                      {t('settings.revoke')}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Modal
        open={sessionToRevoke !== null}
        onClose={closeModal}
        title={t('settings.revokeTitle')}
        description={
          sessionToRevoke
            ? t('settings.revokeDesc', {
                device:
                  sessionToRevoke.deviceName?.trim() ||
                  parseUserAgentSummary(
                    sessionToRevoke.userAgent,
                    sessionToRevoke.deviceName,
                  ),
                ip: sessionToRevoke.ipAddress || t('settings.unknownIp'),
              })
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={closeModal}
              disabled={revokeMutation.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              loading={revokeMutation.isPending}
              onClick={confirmRevoke}
            >
              {t('settings.revokeSessionBtn')}
            </Button>
          </>
        }
      >
        {sessionToRevoke && (
          <div className="space-y-4">
            {revokeError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
              >
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{revokeError}</span>
              </div>
            )}

            <div className="rounded-md border border-border bg-background p-3.5 text-sm space-y-1.5">
              <p className="font-medium text-foreground">
                {sessionToRevoke.deviceName?.trim() ||
                  parseUserAgentSummary(
                    sessionToRevoke.userAgent,
                    sessionToRevoke.deviceName,
                  )}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('settings.browserOs')}{' '}
                {parseUserAgentSummary(
                  sessionToRevoke.userAgent,
                  sessionToRevoke.deviceName,
                )}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('settings.ipAddress')}{' '}
                <span className="mono-num">
                  {sessionToRevoke.ipAddress || t('settings.unknownIp')}
                </span>
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('settings.revokeNote')}
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}
