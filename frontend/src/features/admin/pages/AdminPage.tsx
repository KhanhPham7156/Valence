import { useRef, useState, type KeyboardEvent } from 'react';
import {
  ScrollText,
  Shield,
  Tags,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { useTranslation, type TranslationKey } from '@/i18n';
import { cn } from '@/lib/cn';
import { AdminAccountsTab } from '../components/AdminAccountsTab';
import { AdminAuditLogsTab } from '../components/AdminAuditLogsTab';
import { AdminCategoriesTab } from '../components/AdminCategoriesTab';
import { AdminUsersTab } from '../components/AdminUsersTab';

type AdminTabId = 'users' | 'accounts' | 'categories' | 'auditLogs';

interface AdminTabDef {
  id: AdminTabId;
  labelKey: TranslationKey;
  icon: LucideIcon;
}

const ADMIN_TABS: readonly AdminTabDef[] = [
  { id: 'users', labelKey: 'admin.tabUsers', icon: Users },
  { id: 'accounts', labelKey: 'admin.tabAccounts', icon: Wallet },
  { id: 'categories', labelKey: 'admin.tabCategories', icon: Tags },
  { id: 'auditLogs', labelKey: 'admin.tabAuditLogs', icon: ScrollText },
];

export function AdminPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AdminTabId>('users');
  const tabRefs = useRef<Partial<Record<AdminTabId, HTMLButtonElement | null>>>(
    {},
  );

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % ADMIN_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = ADMIN_TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = ADMIN_TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  return (
    <section className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-card-foreground">
                {t('admin.title')}
              </h1>
              <Badge variant="transfer" icon={<Shield />}>
                ROLE_ADMIN
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {t('admin.subtitle')}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={t('admin.tabsAria')}
          className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4"
        >
          {ADMIN_TABS.map((tab, index) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            const tabDomId = `admin-tab-${tab.id}`;
            const panelDomId = `admin-panel-${tab.id}`;

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={tabDomId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={panelDomId}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  'inline-flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-2 rounded-sm border px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  isSelected
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{t(tab.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <div
        id={`admin-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`admin-tab-${activeTab}`}
      >
        {activeTab === 'users' && <AdminUsersTab />}
        {activeTab === 'accounts' && <AdminAccountsTab />}
        {activeTab === 'categories' && <AdminCategoriesTab />}
        {activeTab === 'auditLogs' && <AdminAuditLogsTab />}
      </div>
    </section>
  );
}
