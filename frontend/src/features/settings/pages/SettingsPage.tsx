import { useTranslation } from '@/i18n';
import { ActiveSessionsCard } from '../components/ActiveSessionsCard';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { ProfileForm } from '../components/ProfileForm';

export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t('settings.title')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('settings.subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        <section
          aria-label={t('settings.profileSectionAria')}
          className="xl:col-span-7"
        >
          <ProfileForm />
        </section>

        <section
          aria-label={t('settings.securitySectionAria')}
          className="xl:col-span-5"
        >
          <ChangePasswordForm />
        </section>
      </div>

      <section aria-label={t('settings.sessionsSectionAria')}>
        <ActiveSessionsCard />
      </section>
    </div>
  );
}
