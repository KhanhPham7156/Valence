import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Moon,
  Sun,
} from 'lucide-react';
import { Button, Card, Input, ValenceLogo } from '@/components/ui';
import { authApi } from '@/features/auth/api/authApi';
import {
  extractApiErrorMessage,
  resendVerificationSchema,
  verifyEmailSchema,
  type ResendVerificationFormValues,
  type VerifyEmailFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useThemeStore } from '@/stores/themeStore';

type VerifyStatus = 'idle' | 'verifying' | 'success' | 'error';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const queryToken = searchParams.get('token')?.trim() ?? '';

  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>(
    queryToken ? 'verifying' : 'idle',
  );
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const autoVerifiedRef = useRef<string | null>(null);

  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  const tokenForm = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { token: queryToken },
  });

  const resendForm = useForm<ResendVerificationFormValues>({
    resolver: zodResolver(resendVerificationSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { email: '' },
  });

  useEffect(() => {
    if (!queryToken || autoVerifiedRef.current === queryToken) {
      return;
    }
    autoVerifiedRef.current = queryToken;
    let active = true;
    setVerifyStatus('verifying');
    setVerifyMessage(null);

    void authApi
      .verifyEmail({ token: queryToken })
      .then((res) => {
        if (!active) return;
        setVerifyStatus('success');
        setVerifyMessage(res.message || t('auth.verifyEmailSuccess'));
      })
      .catch((error) => {
        if (!active) return;
        setVerifyStatus('error');
        setVerifyMessage(
          extractApiErrorMessage(error, t('auth.verifyEmailError')),
        );
      });

    return () => {
      active = false;
    };
  }, [queryToken, t]);

  const handleManualVerify = async (values: VerifyEmailFormValues) => {
    setVerifyStatus('verifying');
    setVerifyMessage(null);
    try {
      const res = await authApi.verifyEmail({ token: values.token });
      setVerifyStatus('success');
      setVerifyMessage(res.message || t('auth.verifyEmailSuccess'));
    } catch (error) {
      setVerifyStatus('error');
      setVerifyMessage(
        extractApiErrorMessage(error, t('auth.verifyEmailError')),
      );
    }
  };

  const handleResend = async (values: ResendVerificationFormValues) => {
    setResendError(null);
    setResendMessage(null);
    try {
      const res = await authApi.resendVerification({ email: values.email });
      setResendMessage(res.message || t('auth.resendVerificationSent'));
    } catch (error) {
      setResendError(
        extractApiErrorMessage(error, t('auth.resendVerificationError')),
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

      <main className="w-full max-w-md space-y-4">
        <div className="mb-2 text-center">
          <div className="flex items-center justify-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent shadow-sm">
              <ValenceLogo className="size-5" />
            </span>
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              {t('auth.verifyEmailTitle')}
            </h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('auth.verifyEmailSubtitle')}
          </p>
        </div>

        <Card className="p-6 shadow-md sm:p-8">
          {verifyStatus === 'verifying' && (
            <div
              role="status"
              className="mb-5 flex items-center gap-2.5 rounded-md border border-border bg-muted/50 px-3.5 py-3 text-sm text-foreground"
            >
              <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>{t('auth.verifyingEmail')}</span>
            </div>
          )}

          {verifyStatus === 'success' && (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-md border border-income/40 bg-income-subtle px-3.5 py-3 text-[13px] font-medium text-income"
              >
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{verifyMessage || t('auth.verifyEmailSuccess')}</span>
              </div>

              <Link
                to="/login"
                className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
              >
                {t('auth.continueToLogin')}
              </Link>
            </div>
          )}

          {verifyStatus !== 'success' && (
            <>
              {verifyStatus === 'error' && verifyMessage && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-md border border-expense bg-expense-subtle px-3.5 py-3 text-[13px] font-medium text-expense"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{verifyMessage}</span>
                </div>
              )}

              <form
                onSubmit={tokenForm.handleSubmit(handleManualVerify)}
                noValidate
                className="space-y-4"
              >
                <Input
                  label={t('auth.verificationTokenLabel')}
                  type="text"
                  autoComplete="off"
                  placeholder={t('auth.verificationTokenPlaceholder')}
                  required
                  leftSlot={<KeyRound />}
                  error={tokenForm.formState.errors.token?.message}
                  {...tokenForm.register('token')}
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={
                    tokenForm.formState.isSubmitting ||
                    verifyStatus === 'verifying'
                  }
                  className="w-full"
                >
                  {t('auth.verifyEmailSubmit')}
                </Button>
              </form>

              <div className="my-6 border-t border-border pt-5">
                <h2 className="text-sm font-semibold text-foreground">
                  {t('auth.resendVerificationTitle')}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('auth.resendVerificationSubtitle')}
                </p>

                {resendError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-md border border-expense bg-expense-subtle px-3 py-2 text-xs font-medium text-expense"
                  >
                    <AlertCircle
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{resendError}</span>
                  </div>
                )}

                {resendMessage && (
                  <div
                    role="status"
                    className="mt-3 flex items-start gap-2 rounded-md border border-income/40 bg-income-subtle px-3 py-2 text-xs font-medium text-income"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{resendMessage}</span>
                  </div>
                )}

                <form
                  onSubmit={resendForm.handleSubmit(handleResend)}
                  noValidate
                  className="mt-3 space-y-3"
                >
                  <Input
                    label={t('auth.email')}
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder')}
                    required
                    leftSlot={<Mail />}
                    error={resendForm.formState.errors.email?.message}
                    {...resendForm.register('email')}
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={resendForm.formState.isSubmitting}
                    className="w-full"
                  >
                    {t('auth.resendVerificationSubmit')}
                  </Button>
                </form>
              </div>
            </>
          )}

          <div className="mt-5 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-transfer hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {t('auth.backToLogin')}
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
