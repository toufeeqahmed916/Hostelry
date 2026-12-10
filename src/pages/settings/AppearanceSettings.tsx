import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../components/LanguageToggle';
import { currentLanguage, type Lang } from '../../i18n';
import { getThemePref, setThemePref, type ThemePref } from '../../lib/theme';

// Language and light/dark mode.
export default function AppearanceSettings() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<ThemePref>(getThemePref());

  const pickTheme = (p: ThemePref) => {
    setTheme(p);
    setThemePref(p);
  };

  return (
    <div>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('settings.appearance')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow p-md space-y-md">
        <Choice
          label={t('settings.myLanguage')}
          value={currentLanguage()}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ur', label: 'اردو' },
          ]}
          onChange={(v) => changeLanguage(v as Lang)}
        />
        <Choice
          label={t('settings.theme')}
          value={theme}
          options={[
            { value: 'light', label: t('settings.light'), icon: 'light_mode' },
            { value: 'dark', label: t('settings.dark'), icon: 'dark_mode' },
            { value: 'system', label: t('settings.auto'), icon: 'brightness_auto' },
          ]}
          onChange={(v) => pickTheme(v as ThemePref)}
        />
      </div>
    </div>
  );
}

function Choice({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  options: { value: string; label: string; icon?: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <p className="text-body-sm font-semibold mb-1.5">{label}</p>
      <div className="bg-surface-container rounded-full p-1 flex gap-1" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`flex-1 py-2 rounded-full text-body-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              value === o.value ? 'bg-surface-card text-on-surface custom-shadow' : 'text-on-surface-variant'
            }`}
          >
            {o.icon && <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{o.icon}</span>}
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="text-xs text-on-surface-variant mt-1">{hint}</p>}
    </div>
  );
}
