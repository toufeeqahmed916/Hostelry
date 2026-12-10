import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import BrandMark from '../../components/brand/BrandMark';
import LanguageToggle from '../../components/LanguageToggle';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { useBrand } from '../../contexts/BrandContext';
import { finishSetup } from '../../lib/auth';
import { getCollectionSettings } from '../../lib/organization';
import { todayISO } from '../../lib/errors';
import { currentLanguage } from '../../i18n';
import ReceiptCard from '../receipts/ReceiptCard';
import PaymentAccountsSettings from '../settings/PaymentAccountsSettings';
import DataSettings from '../settings/DataSettings';
import SetupRooms from './SetupRooms';

const STEPS = ['rooms', 'tenants', 'payments', 'receipt'] as const;

// First-time setup after approval: rooms -> tenants -> payment accounts ->
// receipt preview. Every step can be skipped; all of it can be changed later.
export default function SetupWizard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const { brand } = useBrand();
  const [step, setStep] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const settings = useQuery({
    queryKey: ['collection-settings', hostel?.organizationId],
    queryFn: () => getCollectionSettings(hostel?.organizationId),
    enabled: STEPS[step] === 'receipt',
  });

  const finish = async (to = '/', state?: unknown) => {
    setFinishing(true);
    try {
      await finishSetup();
      navigate(to, { replace: true, state });
    } catch {
      toast.error(t('errors.generic'));
      setFinishing(false);
    }
  };

  const key = STEPS[step];
  const now = new Date();
  const lang = currentLanguage() === 'ur' ? 'ur' : 'en';

  return (
    <div className="min-h-screen bg-background px-sm py-lg relative">
      <LanguageToggle className="absolute top-4 end-4 bg-surface-card text-on-surface custom-shadow" />
      <main className="w-full max-w-xl mx-auto">
        <div className="flex items-center gap-3 mb-md">
          <BrandMark className="w-10 h-10" />
          <div className="min-w-0">
            <h1 className="font-headline-sm text-headline-sm truncate">{t('setup.title', { name: brand.name || hostel?.name })}</h1>
            <p className="text-xs text-on-surface-variant">{t('setup.stepOf', { step: step + 1, total: STEPS.length })}</p>
          </div>
        </div>

        <ol className="flex gap-1.5 mb-md" aria-hidden>
          {STEPS.map((s, i) => (
            <li key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-surface-container'}`} />
          ))}
        </ol>

        <h2 className="font-semibold text-body-lg mb-2">{t(`setup.steps.${key}`)}</h2>
        <div className={key === 'rooms' ? 'bg-surface-card rounded-2xl p-md custom-shadow' : ''}>
          {key === 'rooms' && <SetupRooms />}
          {key === 'tenants' && (
            <div className="space-y-md">
              <p className="text-body-sm text-on-surface-variant">{t('setup.tenantsHint')}</p>
              <button
                onClick={() => finish('/students', { openAdd: true })}
                disabled={finishing}
                className="w-full py-3 rounded-full bg-surface-card custom-shadow font-semibold flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined">person_add</span>
                {t('setup.addOneByOne')}
              </button>
              <DataSettings />
            </div>
          )}
          {key === 'payments' && <PaymentAccountsSettings />}
          {key === 'receipt' && (
            <div className="space-y-2">
              <p className="text-body-sm text-on-surface-variant">{t('setup.receiptHint')}</p>
              <ReceiptCard
                receipt={{
                  number: `${now.getFullYear()}-0001`,
                  kind: 'rent',
                  month: now.getMonth() + 1,
                  year: now.getFullYear(),
                  amount: 12000,
                  balance: 0,
                  payMode: 'JazzCash',
                  paidDate: todayISO(),
                  language: lang,
                  snapshot: {
                    hostelName: brand.name || hostel?.name || '',
                    hostelPhone: hostel?.phone || null,
                    logoUrl: brand.logoUrl,
                    brandColor: brand.color,
                    showPoweredBy: brand.showPoweredBy,
                    tenantName: t('setup.sampleTenant'),
                    roomName: '101',
                    bed: 'Bed A',
                    lines: [{ type: 'rent', amount: 12000, month: now.getMonth() + 1, year: now.getFullYear() }],
                  },
                }}
              />
              {settings.data && !Object.values(settings.data.accounts).some(Boolean) && (
                <p className="text-xs text-pending-amber">{t('setup.noAccounts')}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mt-lg">
          {step > 0 && (
            <button onClick={() => setStep((s) => s - 1)} className="px-5 py-3 rounded-full bg-surface-container font-semibold">
              {t('common.back')}
            </button>
          )}
          <button onClick={() => finish()} disabled={finishing} className="px-4 py-3 text-body-sm text-on-surface-variant">
            {t('setup.skip')}
          </button>
          <span className="flex-1" />
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep((s) => s + 1)} className="px-6 py-3 rounded-full bg-primary text-on-primary font-bold">
              {t('common.next')}
            </button>
          ) : (
            <button onClick={() => finish()} disabled={finishing} className="px-6 py-3 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60">
              {t('setup.finish')}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
