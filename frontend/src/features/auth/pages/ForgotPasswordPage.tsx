import { useState } from 'react';
import { Link } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Mail,
  Moon,
  Sun,
} from 'lucide-react';
import { Button, Card, Input, ValenceLogo } from '@/components/ui';
import { authApi } from '@/features/auth/api/authApi';
import {
  extractApiErrorMessage,
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useThemeStore } from '@/stores/themeStore';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      const response = await authApi.forgotPassword({ email: values.email });
      setSuccessMessage(
        response.message || t('auth.forgotPasswordSentDefault'),
      );
    } catch (error) {
      setServerError(
        extractApiErrorMessage(error, t('auth.forgotPasswordError')),
      );
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="fixed right-4 top-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          aria-label={
            theme === 'dark' ? t('nav.switchToLight') : t('nav.switchToDark')
          }
          aria-pressed={theme === 'dark'}
        >
          {theme === 'dark' ? (
            <Sun className="size-4" aria-hidden="true" />
          ) : (
            <Moon className="size-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      <main className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="flex items-center justify-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent shadow-sm">
              <ValenceLogo className="size-5" />
            </span>
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {t('auth.forgotPasswordTitle')}
            </h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('auth.forgotPasswordSubtitle')}
          </p>
        </div>

        <Card className="p-6 shadow-md sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-md border border-expense bg-expense-subtle px-3.5 py-3 text-[13px] font-medium text-expense"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          {successMessage ? (
            <div className="space-y-5">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-md border border-income/40 bg-income-subtle px-3.5 py-3 text-[13px] font-medium text-income"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{successMessage}</span>
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  to="/reset-password"
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
                >
                  {t('auth.haveResetTokenLink')}
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setSuccessMessage(null)}
                  className="w-full"
                >
                  {t('auth.tryAnotherEmail')}
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="space-y-4"
            >
              <Input
                label={t('auth.email')}
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                required
                leftSlot={<Mail />}
                error={errors.email?.message}
                {...register('email')}
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={isSubmitting}
                className="mt-2 w-full"
              >
                {isSubmitting
                  ? t('auth.sendingResetLink')
                  : t('auth.sendResetLink')}
              </Button>
            </form>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-transfer hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {t('auth.backToLogin')}
            </Link>
            <Link
              to="/reset-password"
              className="font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              {t('auth.haveResetTokenLink')}
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
