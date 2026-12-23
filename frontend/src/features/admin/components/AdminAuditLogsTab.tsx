import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw, ScrollText, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Pagination,
  Select,
  SkeletonTableRows,
  type BadgeVariant,
} from '@/components/ui';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import type { SecurityAuditEventType } from '@/types/domain';
import { adminApi } from '../api/adminApi';
import { SECURITY_AUDIT_EVENT_TYPES } from '../utils/adminUtils';

function formatAuditTimestamp(value: string, locale: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed);
}

function getEventBadgeVariant(eventType: SecurityAuditEventType): BadgeVariant {
  if (
    eventType === 'ACCOUNT_LOCKED' ||
    eventType === 'LOGIN_FAILED' ||
    eventType === 'SEPAY_WEBHOOK_AUTH_FAILED' ||
    eventType === 'ADMIN_USER_DELETED'
  ) {
    return 'expense';
  }
  if (
    eventType === 'ADMIN_USER_DISABLED' ||
    eventType === 'PASSWORD_RESET_REQUESTED' ||
    eventType === 'SESSION_REVOKED'
  ) {
    return 'warning';
  }
  if (
    eventType === 'LOGIN_SUCCESS' ||
    eventType === 'EMAIL_VERIFIED' ||
    eventType === 'ADMIN_USER_ENABLED' ||
    eventType === 'ADMIN_USER_UNLOCKED' ||
    eventType === 'ADMIN_USER_RESTORED'
  ) {
    return 'income';
  }
  return 'muted';
}

export function AdminAuditLogsTab() {
  const { t, locale } = useTranslation();

  const [userIdInput, setUserIdInput] = useState('');
  const [eventType, setEventType] = useState<string>('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const parsedUserId = useMemo(() => {
    const trimmed = userIdInput.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) {
      return undefined;
    }
    const n = Number(trimmed);
    return Number.isSafeInteger(n) && n > 0 ? n : undefined;
  }, [userIdInput]);

  const queryParams = useMemo(
    () => ({
      userId: parsedUserId,
      eventType: (eventType || undefined) as SecurityAuditEventType | undefined,
      page,
      size: pageSize,
    }),
    [parsedUserId, eventType, page, pageSize],
  );

  const auditLogsQuery = useQuery({
    queryKey: ['admin', 'audit-logs', queryParams],
    queryFn: () => adminApi.getAuditLogs(queryParams),
  });

  const eventOptions = useMemo(
    () => [
      { value: '', label: t('admin.allEventTypes') },
      ...SECURITY_AUDIT_EVENT_TYPES.map((type) => ({
        value: type,
        label: type,
      })),
    ],
    [t],
  );

  const hasFilters = Boolean(userIdInput.trim() || eventType);
  const logs = auditLogsQuery.data?.content ?? [];
  const totalPages = auditLogsQuery.data?.totalPages ?? 0;
  const totalElements = auditLogsQuery.data?.totalElements ?? 0;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <Input
              label={t('admin.auditFilterUserId')}
              placeholder="e.g. 42"
              inputMode="numeric"
              className="mono-num"
              value={userIdInput}
              onChange={(e) => {
                setUserIdInput(e.target.value);
                setPage(0);
              }}
              leftSlot={<Search className="size-4" aria-hidden="true" />}
            />
            <Select
              label={t('admin.auditFilterEventType')}
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                setPage(0);
              }}
              options={eventOptions}
            />
          </div>

          {hasFilters && (
            <Button
              variant="secondary"
              leftIcon={<RotateCcw className="size-4" />}
              onClick={() => {
                setUserIdInput('');
                setEventType('');
                setPage(0);
              }}
            >
              {t('common.clearFilters')}
            </Button>
          )}
        </div>
      </Card>

      {auditLogsQuery.isLoading ? (
        <SkeletonTableRows rows={6} columns={6} />
      ) : auditLogsQuery.isError ? (
        <EmptyState
          variant="error"
          title={t('admin.auditLogsErrorTitle')}
          description={extractApiErrorMessage(
            auditLogsQuery.error,
            t('admin.auditLogsErrorDesc'),
          )}
          action={
            <Button onClick={() => void auditLogsQuery.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="size-6" />}
          title={t('admin.auditLogsEmptyTitle')}
          description={t('admin.auditLogsEmptyDesc')}
          action={
            hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setUserIdInput('');
                  setEventType('');
                  setPage(0);
                }}
              >
                {t('common.clearFilters')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-md border border-border bg-card sm:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{t('admin.tabAuditLogs')}</caption>
              <thead className="border-b border-border bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.auditTimestampCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.auditEventCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.auditTargetUserCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.auditActorCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.auditIpCol')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.auditDetailsCol')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground mono-num">
                      {formatAuditTimestamp(log.createdAt, locale)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={getEventBadgeVariant(log.eventType)}>
                        {log.eventType}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-foreground mono-num">
                      {log.userId !== null ? `#${log.userId}` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground mono-num">
                      {log.actorUserId !== null ? `#${log.actorUserId}` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground mono-num">
                      {log.ipAddress || '—'}
                    </td>
                    <td className="max-w-md px-4 py-3 text-xs text-foreground">
                      <p className="truncate" title={log.details ?? undefined}>
                        {log.details || '—'}
                      </p>
                      {log.userAgent && (
                        <p
                          className="truncate text-[11px] text-muted-foreground"
                          title={log.userAgent}
                        >
                          {log.userAgent}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-3 sm:hidden">
            {logs.map((log) => (
              <Card key={log.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={getEventBadgeVariant(log.eventType)}>
                    {log.eventType}
                  </Badge>
                  <span className="text-xs text-muted-foreground mono-num">
                    {formatAuditTimestamp(log.createdAt, locale)}
                  </span>
                </div>
                {log.details && (
                  <p className="text-sm text-foreground">{log.details}</p>
                )}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground mono-num">
                  <span>
                    {t('admin.auditTargetUserCol')}:{' '}
                    {log.userId !== null ? `#${log.userId}` : '—'}
                  </span>
                  <span>
                    {t('admin.auditActorCol')}:{' '}
                    {log.actorUserId !== null ? `#${log.actorUserId}` : '—'}
                  </span>
                  {log.ipAddress && <span>IP: {log.ipAddress}</span>}
                </div>
              </Card>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalElements={totalElements}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(0);
            }}
            disabled={auditLogsQuery.isFetching}
          />
        </>
      )}
    </div>
  );
}
