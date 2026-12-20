import { useCallback } from 'react';

import {
  getLocaleForLanguage,
  useLanguageStore,
  type AppLanguage,
} from '@/stores/languageStore';

import type { TranslationKey } from './locales/en';
import { translate, type TranslationParams } from './translate';

export function useTranslation() {
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      translate(language, key, params),
    [language],
  );

  const locale = getLocaleForLanguage(language);

  return {
    t,
    language,
    locale,
    setLanguage,
  } as {
    t: (key: TranslationKey, params?: TranslationParams) => string;
    language: AppLanguage;
    locale: 'vi-VN' | 'en-US';
    setLanguage: (language: AppLanguage) => Promise<void>;
  };
}
