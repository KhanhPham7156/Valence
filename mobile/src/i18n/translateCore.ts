import type { AppLanguage } from '../stores/languageStoreCore';
import type { TranslationKey } from './locales/en';

export type TranslationParams = Record<string, string | number>;
export type TranslationDictionaries = Record<
  AppLanguage,
  Record<TranslationKey, string>
>;

export function translateWithDictionaries(
  dictionaries: TranslationDictionaries,
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const dictionary = dictionaries[language] ?? dictionaries.en;
  const template = dictionary[key] ?? dictionaries.en[key] ?? key;

  if (!params) {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(params, token)) {
      return String(params[token]);
    }
    return match;
  });
}
