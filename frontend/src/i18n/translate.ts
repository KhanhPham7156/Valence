import type { AppLanguage } from '../stores/languageStore.ts';
import { en, type TranslationKey } from './locales/en.ts';
import { vi } from './locales/vi.ts';

export type TranslationParams = Record<string, string | number>;

const dictionaries: Record<AppLanguage, Record<TranslationKey, string>> = {
  en,
  vi,
};

export function translate(
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const dict = dictionaries[language] ?? en;
  const template = dict[key] ?? en[key] ?? key;

  if (!params) {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (match, token: string) => {
    const value = params[token];
    return value === undefined ? match : String(value);
  });
}
