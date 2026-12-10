import { forwardRef } from 'react';
import i18n from '../../i18n';
import type { Receipt, ReceiptLine } from '../../lib/receipts';
import { formatDateIn, formatMoneyIn, monthNameIn } from '../../utils/format';

// The receipt itself. Always printed on white in fixed colours (it becomes
// an image / PDF and is opened on other people's phones), in the receipt's
// own language, whatever language the app is in.
// Make sure Urdu is loaded (ensureLanguageLoaded) before showing an Urdu receipt.

export const lineLabel = (r: Pick<Receipt, 'language'>, l: ReceiptLine): string => {
  const t = i18n.getFixedT(r.language);
  const base =
    l.type === 'rent' && l.month && l.year
      ? t('receipt.lines.rentFor', { month: monthNameIn(r.language, l.month), year: l.year })
      : t(`receipt.lines.${l.type}`);
  return l.note ? `${base} (${l.note})` : base;
};

const ReceiptCard = forwardRef<HTMLDivElement, { receipt: Receipt }>(function ReceiptCard({ receipt: r }, ref) {
  const t = i18n.getFixedT(r.language);
  const money = (n: number) => formatMoneyIn(r.language, n);
  const s = r.snapshot;
  const accent = s.brandColor || '#111827';
  const settlement = r.kind === 'settlement';
  const ur = r.language === 'ur';

  return (
    <div
      ref={ref}
      dir={ur ? 'rtl' : 'ltr'}
      lang={r.language}
      className={`w-full max-w-[380px] mx-auto bg-white text-[#111827] rounded-2xl overflow-hidden border border-[#e5e7eb] ${ur ? 'font-urdu' : ''}`}
      style={{ fontFamily: ur ? "'Noto Nastaliq Urdu', serif" : undefined }}
    >
      <div style={{ background: accent }} className="h-2" />
      <div className="p-5">
        <div className="flex items-center gap-3">
          {s.logoUrl ? (
            <img src={s.logoUrl} alt="" crossOrigin="anonymous" className="w-12 h-12 rounded-xl object-cover" />
          ) : (
            <div style={{ background: accent }} className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-xl">
              {(s.hostelName || 'H')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="font-bold text-[17px] leading-tight">{s.hostelName}</p>
            {s.hostelPhone && <p className="text-[12px] text-[#6b7280]" dir="ltr">{s.hostelPhone}</p>}
            {s.hostelAddress && <p className="text-[12px] text-[#6b7280]">{s.hostelAddress}</p>}
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between gap-2 border-t border-dashed border-[#d1d5db] pt-3">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[#6b7280]">{t(settlement ? 'receipt.settlementTitle' : 'receipt.title')}</p>
            <p className="font-bold text-[15px]" dir="ltr">{r.number}</p>
          </div>
          <p className="text-[12px] text-[#6b7280]">{formatDateIn(r.language, r.paidDate)}</p>
        </div>

        <div className="mt-3 text-[13px]">
          <p className="text-[#6b7280]">{t(settlement ? 'receipt.tenant' : 'receipt.receivedFrom')}</p>
          <p className="font-semibold">{s.tenantName}</p>
          {(s.roomName || s.bed) && (
            <p className="text-[#6b7280]">{[s.roomName && t('receipt.room', { room: s.roomName }), s.bed].filter(Boolean).join(' · ')}</p>
          )}
        </div>

        <div className="mt-3 rounded-xl bg-[#f9fafb] p-3 space-y-1.5 text-[13px]">
          {s.lines.map((l, i) => (
            <div key={i} className="flex justify-between gap-3">
              <span>{lineLabel(r, l)}</span>
              <span className="font-semibold whitespace-nowrap">{money(l.amount)}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-[13px] font-semibold">{t(settlement ? 'receipt.givenBack' : 'receipt.totalReceived')}</span>
          <span className="text-[20px] font-bold" style={{ color: accent }}>{money(r.amount)}</span>
        </div>
        {r.balance > 0 && (
          <div className="mt-1 flex items-center justify-between text-[13px] text-[#b91c1c]">
            <span>{t(settlement ? 'receipt.lines.stillDue' : 'receipt.balanceLeft')}</span>
            <span className="font-semibold">{money(r.balance)}</span>
          </div>
        )}
        {r.payMode && (
          <p className="mt-2 text-[12px] text-[#6b7280]">
            {[t('receipt.paidBy', { mode: t(`payment.modes.${r.payMode}`) }), r.tid && `TID ${r.tid}`].filter(Boolean).join(' · ')}
          </p>
        )}

        <div className="mt-4 border-t border-dashed border-[#d1d5db] pt-3 text-center">
          <p className="text-[12px] text-[#374151]">{t('receipt.thanks')}</p>
          {s.showPoweredBy !== false && <p className="text-[10px] text-[#9ca3af] mt-1" dir="ltr">Powered by Hostelry</p>}
        </div>
      </div>
    </div>
  );
});

export default ReceiptCard;
