import type { AppLanguage } from '../stores/languageStoreCore';
import { en, type TranslationKey } from './locales/en';
import { vi } from './locales/vi';
import {
  translateWithDictionaries,
  type TranslationDictionaries,
  type TranslationParams,
} from './translateCore';

export type { TranslationDictionaries, TranslationParams };

const DICTIONARIES: TranslationDictionaries = {
  en,
  vi,
};

export function translate(
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  return translateWithDictionaries(DICTIONARIES, language, key, params);
}
