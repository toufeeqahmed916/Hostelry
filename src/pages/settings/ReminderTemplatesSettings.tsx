import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { useCollectionSettings } from '../../hooks/useReminders';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { saveReminderTemplates } from '../../lib/organization';
import { buildReminder, DEFAULT_TEMPLATES, PLACEHOLDERS, REMINDER_LANGS, type ReminderLang, type ReminderTemplates } from '../../domain/reminders';

// The owner's own WhatsApp reminder text in English, Urdu and Roman Urdu.
export default function ReminderTemplatesSettings() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const { hostelName } = useOwnerProfile();
  const qc = useQueryClient();
  const orgId = hostel?.organizationId ?? null;
  const settings = useCollectionSettings();
  const [lang, setLang] = useState<ReminderLang>('roman');
  const [drafts, setDrafts] = useState<Record<ReminderLang, string>>({ ...DEFAULT_TEMPLATES });

  useEffect(() => {
    const saved = settings.data?.templates ?? {};
    setDrafts({ en: saved.en || DEFAULT_TEMPLATES.en, ur: saved.ur || DEFAULT_TEMPLATES.ur, roman: saved.roman || DEFAULT_TEMPLATES.roman });
  }, [settings.data]);

  const saveMut = useMutation({
    mutationFn: () => {
      // Store only texts that differ from the built-in ones, so future
      // improvements to the defaults still reach owners who never edited them.
      const custom: ReminderTemplates = {};
      for (const l of REMINDER_LANGS) if (drafts[l].trim() !== DEFAULT_TEMPLATES[l]) custom[l] = drafts[l];
      return saveReminderTemplates(orgId!, custom);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collection-settings', orgId] }),
    meta: { successMessage: t('settings.saved') },
  });

  if (!orgId) return null;
  if (settings.data && !settings.data.templatesAvailable) {
    return (
      <div>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('templates.title')}</p>
        <p className="bg-surface-card rounded-xl custom-shadow p-md text-body-sm text-on-surface-variant">{t('templates.needsUpdate')}</p>
      </div>
    );
  }

  const preview = buildReminder({
    lang,
    name: lang === 'ur' ? 'علی' : 'Ali',
    hostel: hostelName || 'Hostel',
    amount: 12500,
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    days: 3,
    dueDate: new Date(),
    accounts: settings.data?.accounts,
    templates: { [lang]: drafts[lang] },
  });

  return (
    <div>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('templates.title')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow p-md space-y-3">
        <div className="bg-surface-container rounded-full p-1 flex gap-1" role="tablist">
          {REMINDER_LANGS.map((l) => (
            <button
              key={l}
              role="tab"
              aria-selected={lang === l}
              onClick={() => setLang(l)}
              className={`flex-1 py-2 rounded-full text-body-sm font-semibold ${lang === l ? 'bg-surface-card text-on-surface custom-shadow' : 'text-on-surface-variant'}`}
            >
              {t(`reminderLang.${l}`)}
            </button>
          ))}
        </div>

        <textarea
          dir={lang === 'ur' ? 'rtl' : 'ltr'}
          rows={8}
          value={drafts[lang]}
          onChange={(e) => setDrafts({ ...drafts, [lang]: e.target.value })}
          className={`w-full bg-surface-card border border-border-subtle rounded-lg p-3 text-body-sm focus:outline-none focus:border-primary ${lang === 'ur' ? 'font-urdu' : ''}`}
        />
        <p className="text-xs text-on-surface-variant">
          {t('templates.placeholders')} {PLACEHOLDERS.map((p) => `{${p}}`).join(' ')}
        </p>

        <div>
          <p className="text-xs font-semibold text-on-surface-variant mb-1">{t('templates.preview')}</p>
          <pre dir="auto" className="whitespace-pre-wrap font-[inherit] text-body-sm bg-success-green/10 rounded-xl p-3">{preview}</pre>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setDrafts({ ...drafts, [lang]: DEFAULT_TEMPLATES[lang] })}
            className="flex-1 py-3 bg-surface-container rounded-full font-label-md text-label-md"
          >
            {t('templates.reset')}
          </button>
          <button
            onClick={() => saveMut.mutate()}
            disabled={saveMut.isPending}
            className="flex-1 py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50"
          >
            {saveMut.isPending ? t('common.saving') : t('common.saveChanges')}
          </button>
        </div>
      </div>
    </div>
  );
}
