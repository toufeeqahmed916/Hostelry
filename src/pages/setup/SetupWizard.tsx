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
const LOOK: Record<(typeof STEPS)[number], { icon: string; tone: string }> = {
  rooms: { icon: 'bed', tone: 'from-sky-400 to-blue-600' },
  tenants: { icon: 'group', tone: 'from-emerald-400 to-green-600' },
  payments: { icon: 'account_balance_wallet', tone: 'from-violet-400 to-purple-600' },
  receipt: { icon: 'receipt_long', tone: 'from-amber-400 to-orange-500' },
};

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
    <div className="min-h-screen bg-background">
      {/* Top: brand, step dots with icons, language */}
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur border-b border-border-subtle">
        <div className="max-w-xl mx-auto px-md h-16 flex items-center gap-3">
          <BrandMark className="w-9 h-9" />
          <p className="font-bold text-body-md truncate flex-1">{t('setup.title', { name: brand.name || hostel?.name })}</p>
          <LanguageToggle className="bg-surface-card text-on-surface custom-shadow" />
        </div>
        <ol className="max-w-xl mx-auto px-md pb-3 grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                onClick={() => setStep(i)}
                className={`w-full flex items-center justify-center gap-1 h-9 rounded-full text-[11px] font-semibold transition-colors ${i === step ? 'bg-on-surface text-surface' : i < step ? 'bg-success-green/15 text-success-green' : 'bg-surface-container text-on-surface-variant'}`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{i < step ? 'check' : LOOK[s].icon}</span>
                <span className="hidden sm:inline truncate">{t(`setup.steps.${s}`)}</span>
              </button>
            </li>
          ))}
        </ol>
      </header>

      <main className="w-full max-w-xl mx-auto px-md pt-md pb-36">
        <div key={key} className="animate-[fadeUp_.3s_ease-out]">
        <div className="flex items-center gap-3 mb-md">
          <span className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${LOOK[key].tone} text-white flex items-center justify-center shrink-0 shadow-md`}>
            <span className="material-symbols-outlined" style={{ fontSize: 24 }}>{LOOK[key].icon}</span>
          </span>
          <div className="min-w-0">
            <p className="text-xs text-on-surface-variant">{t('setup.stepOf', { step: step + 1, total: STEPS.length })}</p>
            <h2 className="font-headline-sm text-headline-sm">{t(`setup.steps.${key}`)}</h2>
          </div>
        </div>
        <div className={key === 'rooms' ? 'bg-surface-card rounded-3xl p-md custom-shadow' : ''}>
          {key === 'rooms' && <SetupRooms />}
          {key === 'tenants' && (
            <div className="space-y-md">
              <p className="text-body-sm text-on-surface-variant">{t('setup.tenantsHint')}</p>
              <button
                onClick={() => finish('/students', { openAdd: true })}
                disabled={finishing}
                className="w-full py-3.5 rounded-full bg-primary text-on-primary font-bold flex items-center justify-center gap-2"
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
        </div>
      </main>

      {/* Bottom: back, skip, next / finish */}
      <footer className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background to-background/0 pt-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <div className="max-w-xl mx-auto px-md flex items-center gap-2">
          {step > 0 && (
            <button onClick={() => setStep((x) => x - 1)} aria-label={t('common.back')} className="w-14 h-14 rounded-full bg-surface-card custom-shadow flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined rtl-flip">arrow_back</span>
            </button>
          )}
          <button onClick={() => finish()} disabled={finishing} className="px-4 h-14 text-body-sm font-semibold text-on-surface-variant shrink-0">
            {t('setup.skip')}
          </button>
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep((x) => x + 1)} className="flex-1 h-14 rounded-full bg-primary text-on-primary font-bold text-body-lg shadow-lg active:scale-[0.98] transition-transform">
              {t('common.next')}
            </button>
          ) : (
            <button onClick={() => finish()} disabled={finishing} className="flex-1 h-14 rounded-full bg-primary text-on-primary font-bold text-body-lg shadow-lg disabled:opacity-60">
              {t('setup.finish')}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
