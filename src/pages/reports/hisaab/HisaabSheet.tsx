import { forwardRef, type ReactNode } from 'react';
import i18n from '../../../i18n';
import { valueLabelIn } from '../../../i18n/labels';
import type { Hisaab } from '../../../domain/hisaab';
import type { Brand } from '../../../lib/receipts';
import { formatDateIn, formatMoneyIn, monthNameIn } from '../../../utils/format';
import { todayISO } from '../../../lib/errors';

// The monthly hisaab page itself. Like a receipt, it is always drawn on white
// in fixed colours and in its own language, because it becomes a PDF that is
// opened on other phones. Load Urdu (ensureLanguageLoaded) before drawing it in Urdu.

type Lang = 'en' | 'ur';

function Row({ label, value, strong, tone }: { label: ReactNode; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1 ${strong ? 'font-bold' : ''}`}>
      <span className="min-w-0 break-words">{label}</span>
      <span className="shrink-0 tabular-nums whitespace-nowrap" style={tone ? { color: tone } : undefined}>{value}</span>
    </div>
  );
}

function Block({ title, children, accent }: { title: string; children: ReactNode; accent: string }) {
  return (
    <div className="mt-4">
      <p className="text-[11px] uppercase tracking-wide font-semibold mb-1" style={{ color: accent }}>{title}</p>
      <div className="text-[13px] border-t border-[#e5e7eb] pt-1">{children}</div>
    </div>
  );
}

const HisaabSheet = forwardRef<HTMLDivElement, { hisaab: Hisaab; lang: Lang; brand: Brand | null; fallbackName: string }>(function HisaabSheet(
  { hisaab: h, lang, brand, fallbackName },
  ref
) {
  const t = i18n.getFixedT(lang);
  const money = (n: number) => formatMoneyIn(lang, n);
  const ur = lang === 'ur';
  const accent = brand?.brandColor || '#111827';
  const name = brand?.hostelName || fallbackName;
  const month = `${monthNameIn(lang, h.period.month)} ${h.period.year}`;
  const profit = h.profit >= 0;

  return (
    <div
      ref={ref}
      dir={ur ? 'rtl' : 'ltr'}
      lang={lang}
      className="w-full max-w-[420px] mx-auto bg-white text-[#111827] rounded-2xl overflow-hidden border border-[#e5e7eb]"
      style={{ fontFamily: ur ? "'Noto Nastaliq Urdu', serif" : undefined }}
    >
      <div style={{ background: accent }} className="h-2" />
      <div className="p-5">
        <div className="flex items-center gap-3">
          {brand?.logoUrl ? (
            <img src={brand.logoUrl} alt="" crossOrigin="anonymous" className="w-12 h-12 rounded-xl object-cover" />
          ) : (
            <div style={{ background: accent }} className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-xl">
              {(name || 'H')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="font-bold text-[17px] leading-tight">{name}</p>
            {brand?.hostelPhone && <p className="text-[12px] text-[#6b7280]" dir="ltr">{brand.hostelPhone}</p>}
            {brand?.hostelAddress && <p className="text-[12px] text-[#6b7280]">{brand.hostelAddress}</p>}
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between gap-2 border-t border-dashed border-[#d1d5db] pt-3">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[#6b7280]">{t('hisaab.docTitle')}</p>
            <p className="font-bold text-[16px]">{month}</p>
          </div>
          <p className="text-[11px] text-[#6b7280]">{t('hisaab.madeOn', { date: formatDateIn(lang, todayISO()) })}</p>
        </div>

        <div className="mt-4 rounded-xl p-3 text-center" style={{ background: profit ? '#ecfdf5' : '#fef2f2' }}>
          <p className="text-[12px] text-[#6b7280]">{profit ? t('hisaab.profit') : t('hisaab.loss')}</p>
          <p className="font-bold text-[26px] leading-tight" style={{ color: profit ? '#047857' : '#b91c1c' }}>{money(Math.abs(h.profit))}</p>
          <p className="text-[11px] text-[#6b7280]">{t('hisaab.profitLine', { in: money(h.totalIn), out: money(h.totalOut) })}</p>
        </div>

        <Block title={t('hisaab.moneyIn')} accent={accent}>
          <Row label={t('hisaab.rentCollected')} value={money(h.rentCollected)} />
          <Row label={<span className="text-[#6b7280]">{t('hisaab.rentDue')}</span>} value={money(h.rentDue)} tone="#6b7280" />
          {h.extraCharges > 0 && <Row label={<span className="text-[#6b7280]">{t('hisaab.extraIncluded')}</span>} value={money(h.extraCharges)} tone="#6b7280" />}
          {h.guestIncome > 0 && <Row label={t('hisaab.guests')} value={money(h.guestIncome)} />}
          <Row label={t('hisaab.totalIn')} value={money(h.totalIn)} strong tone="#047857" />
        </Block>

        <Block title={t('hisaab.moneyOut')} accent={accent}>
          {h.expenses.map((e) => <Row key={e.category} label={valueLabelIn(lang, 'expenseCategory', e.category)} value={money(e.amount)} />)}
          {h.salaries > 0 && <Row label={t('hisaab.salaries')} value={money(h.salaries)} />}
          {h.totalOut === 0 && <p className="py-1 text-[#6b7280]">{t('hisaab.noExpenses')}</p>}
          <Row label={t('hisaab.totalOut')} value={money(h.totalOut)} strong tone="#b91c1c" />
        </Block>

        <Block title={t('hisaab.stillOwed')} accent={accent}>
          {h.owed.length === 0 ? (
            <p className="py-1 text-[#047857] font-semibold">{t('hisaab.allPaid')}</p>
          ) : (
            <>
              {h.owed.map((o) => (
                <Row key={o.studentId} label={o.room ? `${o.name} · ${o.room}` : o.name} value={money(o.owed)} />
              ))}
              <Row label={t('hisaab.totalOwed', { count: h.owed.length })} value={money(h.rentPending)} strong tone="#b45309" />
            </>
          )}
        </Block>

        <Block title={t('hisaab.depositsTitle')} accent={accent}>
          <Row label={t('hisaab.depositsHeld')} value={money(h.depositsHeld)} strong />
        </Block>

        {brand?.showPoweredBy !== false && <p className="mt-5 text-center text-[10px] text-[#9ca3af]" dir="ltr">Powered by Hostelry</p>}
      </div>
    </div>
  );
});

export default HisaabSheet;
