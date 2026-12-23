import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  Moon,
  Phone,
  Save,
  Shield,
  Sun,
  Trash2,
  Upload,
  User,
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
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';
import { authApi } from '@/features/auth/api/authApi';
import { extractApiErrorMessage } from '@/features/auth/schemas/authSchemas';
import { useTranslation } from '@/i18n';
import {
  AVATAR_ALLOWED_MIME_TYPES,
  resolveAvatarUrl,
  validateAvatarFile,
} from '@/lib/avatar';
import { useAuthStore } from '@/stores/authStore';
import {
  normalizeLanguage,
  useLanguageStore,
} from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { useToastStore } from '@/stores/toastStore';
import type { UpdateProfileRequest, UserProfile } from '@/types/domain';
import { usersApi } from '../api/usersApi';
import {
  CURRENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  mergeSelectOptionsWithCustom,
  profileSchema,
  toAuthUser,
  type ProfileFormValues,
} from '../utils/settingsSchemas';

function getProfileFormDefaults(profile: UserProfile): ProfileFormValues {
  return {
    fullName: profile.fullName ?? '',
    phoneNumber: profile.phoneNumber ?? '',
    defaultCurrency: profile.defaultCurrency || 'VND',
    language: profile.language ?? 'en',
    timezone: profile.timezone ?? 'Asia/Ho_Chi_Minh',
  };
}

export function ProfileForm() {
  const { t } = useTranslation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const queryClient = useQueryClient();
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const showToast = useToastStore((state) => state.showToast);

  const profileQuery = useQuery({
    queryKey: ['users', 'me'],
    queryFn: usersApi.getMe,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      fullName: '',
      phoneNumber: '',
      defaultCurrency: 'VND',
      language: 'en',
      timezone: 'Asia/Ho_Chi_Minh',
    },
  });

  useEffect(() => {
    if (profileQuery.data) {
      reset(getProfileFormDefaults(profileQuery.data));
      setAvatarLoadError(false);
    }
  }, [profileQuery.data, reset]);

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateProfileRequest) => usersApi.updateMe(payload),
    onSuccess: async (updated) => {
      setServerError(null);
      const currentUser = useAuthStore.getState().user;
      useAuthStore.getState().setUser(toAuthUser(updated, currentUser));
      useLanguageStore
        .getState()
        .setLanguage(normalizeLanguage(updated.language));
      reset(getProfileFormDefaults(updated));

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['users', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);

      showToast({
        message: t('settings.profileUpdated'),
        variant: 'success',
      });
    },
    onError: (error) => {
      setServerError(
        extractApiErrorMessage(error, t('settings.profileUpdateError')),
      );
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: File) => usersApi.uploadAvatar(file),
    onSuccess: async (updated) => {
      setAvatarError(null);
      setAvatarLoadError(false);
      const currentUser = useAuthStore.getState().user;
      useAuthStore.getState().setUser(toAuthUser(updated, currentUser));
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      showToast({
        message: t('settings.avatarUploadSuccess'),
        variant: 'success',
      });
    },
    onError: (error) => {
      setAvatarError(
        extractApiErrorMessage(error, t('settings.avatarUploadError')),
      );
    },
  });

  const deleteAvatarMutation = useMutation({
    mutationFn: () => usersApi.deleteAvatar(),
    onSuccess: async (updated) => {
      setAvatarError(null);
      setAvatarLoadError(false);
      const currentUser = useAuthStore.getState().user;
      useAuthStore.getState().setUser(toAuthUser(updated, currentUser));
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      showToast({
        message: t('settings.avatarRemoveSuccess'),
        variant: 'success',
      });
    },
    onError: (error) => {
      setAvatarError(
        extractApiErrorMessage(error, t('settings.avatarRemoveError')),
      );
    },
  });

  const resendVerificationMutation = useMutation({
    mutationFn: (email: string) => authApi.resendVerification({ email }),
    onSuccess: (response) => {
      showToast({
        message: response.message || t('auth.resendVerificationSent'),
        variant: 'success',
      });
    },
    onError: (error) => {
      showToast({
        message: extractApiErrorMessage(
          error,
          t('auth.resendVerificationError'),
        ),
        variant: 'error',
      });
    },
  });

  const profile = profileQuery.data;

  const currencyOptions = useMemo(
    () =>
      mergeSelectOptionsWithCustom(CURRENCY_OPTIONS, profile?.defaultCurrency),
    [profile?.defaultCurrency],
  );

  const languageOptions = useMemo(
    () => mergeSelectOptionsWithCustom(LANGUAGE_OPTIONS, profile?.language),
    [profile?.language],
  );

  const timezoneOptions = useMemo(
    () => mergeSelectOptionsWithCustom(TIMEZONE_OPTIONS, profile?.timezone),
    [profile?.timezone],
  );

  const handleAvatarFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validationError = validateAvatarFile(file);
    if (validationError === 'invalidType') {
      setAvatarError(t('settings.avatarInvalidType'));
      return;
    }
    if (validationError === 'tooLarge') {
      setAvatarError(t('settings.avatarTooLarge'));
      return;
    }

    setAvatarError(null);
    uploadAvatarMutation.mutate(file);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    setServerError(null);
    const payload: UpdateProfileRequest = {
      fullName: values.fullName ?? '',
      phoneNumber: values.phoneNumber ?? '',
      defaultCurrency: values.defaultCurrency || undefined,
      language: values.language || undefined,
      timezone: values.timezone || undefined,
    };
    try {
      await updateMutation.mutateAsync(payload);
    } catch {
      // Inline error banner is set in updateMutation.onError.
    }
  };

  if (profileQuery.isPending) {
    return (
      <Card aria-busy="true" aria-label={t('settings.loadingProfile')}>
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <SkeletonText lines={5} />
        </div>
      </Card>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <EmptyState
        variant="error"
        title={t('settings.loadProfileErrorTitle')}
        description={extractApiErrorMessage(
          profileQuery.error,
          t('settings.loadProfileErrorDesc'),
        )}
        action={
          <Button
            variant="secondary"
            onClick={() => void profileQuery.refetch()}
          >
            {t('common.retry')}
          </Button>
        }
      />
    );
  }

  const resolvedAvatarUrl = resolveAvatarUrl(profile.avatarUrl);
  const canRenderAvatar = Boolean(resolvedAvatarUrl) && !avatarLoadError;
  const displayName = profile.fullName?.trim() || profile.username;
  const isAdmin = profile.role.toUpperCase().includes('ADMIN');
  const normalizedRole = profile.role
    .replace(/^ROLE_/i, '')
    .trim()
    .toUpperCase();
  const roleLabel =
    normalizedRole === 'ADMIN'
      ? t('settings.roleAdmin')
      : normalizedRole === 'USER'
        ? t('settings.roleUser')
        : profile.role;
  const avatarBusy =
    uploadAvatarMutation.isPending || deleteAvatarMutation.isPending;

  return (
    <Card>
      <CardHeader className="mb-5 flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-muted-foreground">
            {canRenderAvatar && resolvedAvatarUrl ? (
              <img
                src={resolvedAvatarUrl}
                alt={`${displayName}`}
                className="size-full object-cover"
                onError={() => setAvatarLoadError(true)}
              />
            ) : (
              <User className="size-6" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="truncate">{displayName}</CardTitle>
              <Badge
                variant={isAdmin ? 'transfer' : 'muted'}
                icon={
                  isAdmin ? (
                    <Shield className="size-3.5" />
                  ) : (
                    <User className="size-3.5" />
                  )
                }
              >
                {roleLabel}
              </Badge>
              <Badge
                variant={profile.emailVerified ? 'income' : 'warning'}
                icon={
                  profile.emailVerified ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : (
                    <AlertCircle className="size-3.5" />
                  )
                }
              >
                {profile.emailVerified
                  ? t('settings.emailVerified')
                  : t('settings.emailUnverified')}
              </Badge>
            </div>
            <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="mono-num">@{profile.username}</span>
              <span className="inline-flex items-center gap-1 truncate">
                <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                {profile.email}
              </span>
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      {!profile.emailVerified && (
        <div
          role="status"
          className="mb-5 flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning-subtle p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-foreground">
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">{t('settings.emailUnverifiedBannerTitle')}</p>
              <p className="text-xs text-muted-foreground">
                {t('settings.emailUnverifiedBannerDesc')}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={resendVerificationMutation.isPending}
            onClick={() => resendVerificationMutation.mutate(profile.email)}
          >
            {t('auth.resendVerificationSubmit')}
          </Button>
        </div>
      )}

      {/* Avatar Upload Control */}
      <div className="mb-5 rounded-lg border border-border bg-background p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {t('settings.avatarLabel')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('settings.avatarHint')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={AVATAR_ALLOWED_MIME_TYPES.join(',')}
              onChange={handleAvatarFileChange}
              className="hidden"
              aria-label={t('settings.avatarLabel')}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Upload className="size-3.5" />}
              loading={uploadAvatarMutation.isPending}
              disabled={avatarBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              {profile.avatarUrl
                ? t('settings.changePhoto')
                : t('settings.uploadPhoto')}
            </Button>

            {profile.avatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Trash2 className="size-3.5 text-expense" />}
                loading={deleteAvatarMutation.isPending}
                disabled={avatarBusy}
                onClick={() => {
                  setAvatarError(null);
                  deleteAvatarMutation.mutate();
                }}
              >
                {t('settings.removePhoto')}
              </Button>
            )}
          </div>
        </div>

        {avatarError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-md border border-destructive/40 bg-expense-subtle px-3 py-2 text-xs text-expense"
          >
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{avatarError}</span>
          </div>
        )}
      </div>

      {/* Appearance / Theme Switch */}
      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">
            {t('settings.appearance')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('settings.appearanceDesc')}
          </p>
        </div>
        <div
          role="group"
          aria-label={t('settings.colorThemeAria')}
          className="inline-flex w-fit rounded-md border border-border bg-card p-1"
        >
          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme('light')}
            className={`inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              theme === 'light'
                ? 'bg-accent text-on-accent shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Sun className="size-3.5" aria-hidden="true" />
            {t('settings.light')}
          </button>
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme('dark')}
            className={`inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-sm px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              theme === 'dark'
                ? 'bg-accent text-on-accent shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Moon className="size-3.5" aria-hidden="true" />
            {t('settings.dark')}
          </button>
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-md border border-destructive/40 bg-expense-subtle px-3.5 py-2.5 text-sm text-expense"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={t('settings.fullName')}
            type="text"
            autoComplete="name"
            placeholder={t('settings.fullNamePlaceholder')}
            leftSlot={<User />}
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <Input
            label={t('settings.phoneNumber')}
            type="tel"
            autoComplete="tel"
            placeholder="+84 901 234 567"
            leftSlot={<Phone />}
            error={errors.phoneNumber?.message}
            {...register('phoneNumber')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={t('settings.defaultCurrency')}
            options={currencyOptions}
            error={errors.defaultCurrency?.message}
            {...register('defaultCurrency')}
          />
          <Select
            label={t('settings.language')}
            options={languageOptions}
            error={errors.language?.message}
            {...register('language')}
          />
          <div className="sm:col-span-2">
            <Select
              label={t('settings.timezone')}
              options={timezoneOptions}
              error={errors.timezone?.message}
              {...register('timezone')}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
          {isDirty && (
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmitting || updateMutation.isPending}
              onClick={() => {
                setServerError(null);
                reset(getProfileFormDefaults(profile));
              }}
            >
              {t('common.reset')}
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            leftIcon={<Save />}
            loading={isSubmitting || updateMutation.isPending}
            disabled={!isDirty}
          >
            {t('settings.saveProfile')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
