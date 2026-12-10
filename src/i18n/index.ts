import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

// English / Urdu. Every user-facing string goes through t() with a key from locales/.
// Urdu switches the whole page to right-to-left and loads the Nastaliq font.
export type Lang = 'en' | 'ur';
export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ur', label: 'اردو' },
];

const STORAGE_KEY = 'hostelry_lang';
const hasDom = typeof document !== 'undefined';

export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'ur';

export const savedLanguage = (): Lang | null => {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
};

// The Urdu font is ~400 KB, so it is only downloaded once someone picks Urdu
// (keeps first load fast on weak mobile data).
const loadUrduFont = () => {
  if (!hasDom || document.getElementById('font-urdu')) return;
  const link = document.createElement('link');
  link.id = 'font-urdu';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;600;700&display=swap';
  document.head.appendChild(link);
};

export const applyDocumentLanguage = (lng: string) => {
  if (!hasDom) return;
  const lang: Lang = isLang(lng) ? lng : 'en';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  if (lang === 'ur') loadUrduFont();
};

// Urdu text is a separate download, fetched only when someone uses Urdu.
// Also used for Urdu receipts while the app itself is in English.
export const ensureLanguageLoaded = async (lng: Lang) => {
  if (lng === 'ur') loadUrduFont();
  if (lng === 'en' || i18n.hasResourceBundle(lng, 'translation')) return;
  const ur = (await import('./locales/ur.json')).default;
  i18n.addResourceBundle('ur', 'translation', ur, true, true);
};

i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  initAsync: false,
  returnNull: false,
});
i18n.on('languageChanged', applyDocumentLanguage);

// Resolves once the saved language is ready; main.tsx waits for it before the
// first draw so Urdu users never see English flash first.
export const i18nReady: Promise<void> = (async () => {
  const saved = savedLanguage();
  try {
    if (saved && saved !== 'en') {
      await ensureLanguageLoaded(saved);
      await i18n.changeLanguage(saved);
    }
  } catch {
    /* offline on first Urdu load: fall back to English */
  }
  applyDocumentLanguage(i18n.language);
})();

// Changes the language on this device. Saving it to the person's account is
// done by the caller (lib/auth.saveLanguagePreference) so it follows them.
export const setLanguage = async (lng: Lang) => {
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    /* private mode: still switch for this visit */
  }
  await ensureLanguageLoaded(lng);
  await i18n.changeLanguage(lng);
};

export const currentLanguage = (): Lang => (isLang(i18n.language) ? i18n.language : 'en');

export default i18n;
