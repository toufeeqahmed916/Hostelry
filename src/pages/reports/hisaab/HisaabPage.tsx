import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../../components/layout/AppLayout';
import { Segmented } from '../../../components/ui/kit';
import { SkeletonList } from '../../../components/ui/Skeleton';
import { toast } from '../../../components/ui/toast';
import { useAuth } from '../../../contexts/AuthContext';
import { useOwnerProfile } from '../../../hooks/useOwnerProfile';
import { ensureLanguageLoaded } from '../../../i18n';
import { getAllStudents } from '../../../lib/tenants';
import { getAllPayments } from '../../../lib/payments';
import { getAllGuests } from '../../../lib/guests';
import { getAllExpenses } from '../../../lib/expenses';
import { getDepositEntries } from '../../../lib/deposits';
import { getBrand } from '../../../lib/receipts';
import { buildHisaab } from '../../../domain/hisaab';
import { getCurrentPeriod, type Period } from '../../../domain/period';
import { formatMoneyIn, monthName, monthNameIn } from '../../../utils/format';
import { download, receiptPdf } from '../../receipts/shareReceipt';
import HisaabSheet from './HisaabSheet';

type Lang = 'en' | 'ur';

const step = (p: Period, by: number): Period => {
  const d = new Date(p.year, p.month - 1 + by, 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
};

// Monthly hisaab: pick a month and a language, then download the PDF or send it on WhatsApp.
export default function HisaabPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const { hostelName } = useOwnerProfile();
  const hostelId = hostel!.id;
  const now = getCurrentPeriod();
  const [period, setPeriod] = useState<Period>(now);
  const [lang, setLang] = useState<Lang>(i18n.language === 'ur' ? 'ur' : 'en');
  const [langReady, setLangReady] = useState(true);
  const [busy, setBusy] = useState<'pdf' | 'share' | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLangReady(false);
    ensureLanguageLoaded(lang).catch(() => undefined).finally(() => setLangReady(true));
  }, [lang]);

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const expensesQ = useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) });
  const depositsQ = useQuery({ queryKey: ['deposits', hostelId], queryFn: () => getDepositEntries(hostelId) });
  const brandQ = useQuery({ queryKey: ['brand', hostelId], queryFn: () => getBrand(hostelId, hostel?.organizationId), staleTime: 10 * 60_000 });
  const loading = studentsQ.isLoading || paymentsQ.isLoading || expensesQ.isLoading;

  const hisaab = buildHisaab(period, {
    students: studentsQ.data ?? [],
    payments: paymentsQ.data ?? [],
    guests: guestsQ.data ?? [],
    expenses: expensesQ.data ?? [],
    deposits: depositsQ.data ?? [],
  });

  const isNow = period.year === now.year && period.month === now.month;
  const fileName = `hisaab-${period.year}-${String(period.month).padStart(2, '0')}.pdf`;
  const message = () => {
    const ft = i18n.getFixedT(lang);
    const money = (n: number) => formatMoneyIn(lang, n);
    return ft('hisaab.message', {
      hostel: brandQ.data?.hostelName || hostelName || '',
      month: `${monthNameIn(lang, period.month)} ${period.year}`,
      in: money(hisaab.totalIn),
      out: money(hisaab.totalOut),
      profit: money(hisaab.profit),
      owed: money(hisaab.rentPending),
    });
  };

  const run = async (kind: 'pdf' | 'share') => {
    if (!sheet.current || busy) return;
    setBusy(kind);
    try {
      const blob = await receiptPdf(sheet.current);
      if (kind === 'pdf') return download(blob, fileName);
      const file = new File([blob], fileName, { type: 'application/pdf' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: message() });
      } else {
        // Computers: save the PDF, then open WhatsApp with the summary so the file can be attached.
        download(blob, fileName);
        window.open(`https://wa.me/?text=${encodeURIComponent(message())}`, '_blank', 'noopener');
        toast.success(t('hisaab.attachHint'));
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') toast.error(t('hisaab.pdfFailed'));
    } finally {
      setBusy(null);
    }
  };

  const arrow = 'w-10 h-10 rounded-full bg-surface-card border border-border-subtle flex items-center justify-center disabled:opacity-30';

  return (
    <AppLayout title={t('hisaab.title')}>
      <div className="max-w-xl mx-auto w-full space-y-md pb-24 md:pb-0">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/reports')} aria-label={t('common.back')} className={arrow}>
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 20 }}>arrow_back</span>
          </button>
          <div className="flex-1 flex items-center justify-center gap-2">
            <button onClick={() => setPeriod(step(period, -1))} aria-label={t('hisaab.prevMonth')} className={arrow}>
              <span className="material-symbols-outlined rtl-flip">chevron_left</span>
            </button>
            <p className="font-bold text-body-md min-w-[120px] text-center">{monthName(period.month)} {period.year}</p>
            <button onClick={() => setPeriod(step(period, 1))} disabled={isNow} aria-label={t('hisaab.nextMonth')} className={arrow}>
              <span className="material-symbols-outlined rtl-flip">chevron_right</span>
            </button>
          </div>
        </div>

        <Segmented<Lang>
          options={[{ key: 'en', label: 'English' }, { key: 'ur', label: 'اردو' }]}
          value={lang}
          onChange={setLang}
        />

        {loading || !langReady ? (
          <SkeletonList rows={4} />
        ) : (
          <HisaabSheet ref={sheet} hisaab={hisaab} lang={lang} brand={brandQ.data ?? null} fallbackName={hostelName || ''} />
        )}

        <div
          className="fixed md:static inset-x-0 z-30 px-md md:px-0 grid grid-cols-2 gap-2"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 92px)' }}
        >
          <button
            onClick={() => run('pdf')}
            disabled={!!busy || loading}
            className="py-3 rounded-full bg-surface-card border border-border-subtle font-semibold text-body-sm flex items-center justify-center gap-2 custom-shadow disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{busy === 'pdf' ? 'progress_activity' : 'download'}</span>
            {t('hisaab.download')}
          </button>
          <button
            onClick={() => run('share')}
            disabled={!!busy || loading}
            className="py-3 rounded-full bg-success-green text-white font-semibold text-body-sm flex items-center justify-center gap-2 custom-shadow disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{busy === 'share' ? 'progress_activity' : 'share'}</span>
            {t('hisaab.share')}
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
