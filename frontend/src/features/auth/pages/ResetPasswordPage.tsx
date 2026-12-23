import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  Sun,
} from 'lucide-react';
import { Button, Card, Input, ValenceLogo } from '@/components/ui';
import { authApi } from '@/features/auth/api/authApi';
import {
  extractApiErrorMessage,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import { useThemeStore } from '@/stores/themeStore';
import { useToastStore } from '@/stores/toastStore';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token')?.trim() ?? '';

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const showToast = useToastStore((state) => state.showToast);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      const response = await authApi.resetPassword({
        token: values.token,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      showToast({
        message: response.message || t('auth.resetPasswordSuccess'),
        variant: 'success',
      });
      navigate('/login', { replace: true });
    } catch (error) {
      setServerError(
        extractApiErrorMessage(error, t('auth.resetPasswordError')),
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
              {t('auth.resetPasswordTitle')}
            </h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('auth.resetPasswordSubtitle')}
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

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
            <Input
              label={t('auth.resetTokenLabel')}
              type="text"
              autoComplete="off"
              placeholder={t('auth.resetTokenPlaceholder')}
              required
              leftSlot={<KeyRound />}
              error={errors.token?.message}
              {...register('token')}
            />

            <Input
              label={t('auth.newPasswordLabel')}
              type={showNewPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder={t('auth.newPasswordPlaceholder')}
              required
              leftSlot={<Lock />}
              error={errors.newPassword?.message}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={
                    showNewPassword
                      ? t('auth.hidePassword')
                      : t('auth.showPassword')
                  }
                  aria-pressed={showNewPassword}
                  className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer sm:mr-0 sm:size-8 sm:min-h-8 sm:min-w-8"
                >
                  {showNewPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              }
              {...register('newPassword')}
            />

            <Input
              label={t('auth.confirmPassword')}
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder={t('auth.confirmPasswordPlaceholder')}
              required
              leftSlot={<Lock />}
              error={errors.confirmPassword?.message}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? t('auth.hidePassword')
                      : t('auth.showPassword')
                  }
                  aria-pressed={showConfirmPassword}
                  className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer sm:mr-0 sm:size-8 sm:min-h-8 sm:min-w-8"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              }
              {...register('confirmPassword')}
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={isSubmitting}
              className="mt-2 w-full"
            >
              {isSubmitting
                ? t('auth.resettingPassword')
                : t('auth.resetPasswordSubmit')}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-transfer hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {t('auth.backToLogin')}
            </Link>
            <Link
              to="/forgot-password"
              className="font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              {t('auth.requestNewLink')}
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
