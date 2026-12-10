import { useTranslation } from 'react-i18next';
import { currentLanguage, setLanguage, type Lang } from '../i18n';
import { saveLanguagePreference } from '../lib/auth';

// One tap switches English <-> اردو. The choice is kept on this phone and on
// the person's login, so it follows them to another device.
export const changeLanguage = async (lang: Lang) => {
  await setLanguage(lang);
  saveLanguagePreference(lang).catch(() => undefined); // offline: still switched on this phone
};

export default function LanguageToggle({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const next: Lang = currentLanguage() === 'ur' ? 'en' : 'ur';
  return (
    <button
      type="button"
      onClick={() => changeLanguage(next)}
      title={t('language.switch')}
      aria-label={t('language.switch')}
      className={`h-9 px-3 rounded-full text-body-sm font-semibold transition-colors ${className}`}
    >
      {next === 'ur' ? 'اردو' : 'English'}
    </button>
  );
}
