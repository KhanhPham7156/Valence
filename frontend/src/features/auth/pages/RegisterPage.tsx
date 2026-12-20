import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  AtSign,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { preloadDashboard } from '@/app/routeLoaders';
import { Button, Card, Input, ValenceLogo } from '@/components/ui';
import { authApi } from '@/features/auth/api/authApi';
import {
  extractApiErrorMessage,
  registerSchema,
  type RegisterFormValues,
} from '@/features/auth/schemas/authSchemas';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';
import { useToastStore } from '@/stores/toastStore';
import { useTranslation } from '@/i18n';

export function RegisterPage() {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const setTokens = useAuthStore((state) => state.setTokens);
  const setUser = useAuthStore((state) => state.setUser);
  const showToast = useToastStore((state) => state.showToast);

  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);

  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      fullName: '',
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await authApi.register({
        username: values.username,
        email: values.email,
        password: values.password,
        fullName: values.fullName || undefined,
      });

      try {
        const loginResponse = await authApi.login({
          usernameOrEmail: values.username,
          password: values.password,
        });
        setTokens(loginResponse.accessToken, loginResponse.refreshToken);
        setUser(loginResponse.user);
        preloadDashboard();
        showToast({
          message: t('auth.registerSuccess'),
          variant: 'success',
        });
        navigate('/', { replace: true });
      } catch {
        showToast({
          message: t('auth.registerSuccessLogin'),
          variant: 'success',
        });
        navigate('/login', { replace: true });
      }
    } catch (error) {
      setServerError(
        extractApiErrorMessage(
          error,
          t('auth.registerError'),
        ),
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
              {t('auth.registerTitle')}
            </h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('auth.registerSubtitle')}
          </p>
        </div>

        <Card className="p-6 shadow-md sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-md border border-expense bg-expense-subtle px-3.5 py-3 text-[13px] font-medium text-expense"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
            <Input
              label={t('auth.fullName')}
              type="text"
              autoComplete="name"
              placeholder={t('auth.fullNamePlaceholder')}
              leftSlot={<User />}
              error={errors.fullName?.message}
              {...register('fullName')}
            />

            <Input
              label={t('auth.username')}
              type="text"
              autoComplete="username"
              placeholder={t('auth.usernamePlaceholder')}
              required
              leftSlot={<AtSign />}
              hint={t('auth.usernameHint')}
              error={errors.username?.message}
              {...register('username')}
            />

            <Input
              label={t('auth.emailAddress')}
              type="email"
              autoComplete="email"
              placeholder={t('auth.emailPlaceholder')}
              required
              leftSlot={<Mail />}
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label={t('auth.password')}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder={t('auth.passwordMinPlaceholder')}
              required
              leftSlot={<Lock />}
              error={errors.password?.message}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  aria-pressed={showPassword}
                  className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer sm:mr-0 sm:size-8 sm:min-h-8 sm:min-w-8"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              }
              {...register('password')}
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
                      ? t('auth.hideConfirmPassword')
                      : t('auth.showConfirmPassword')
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
              {isSubmitting ? t('auth.creatingAccount') : t('auth.createAccount')}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t('auth.alreadyHaveAccount')}{' '}
            <Link
              to="/login"
              className="font-semibold text-transfer hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t('auth.signIn')}
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
}
