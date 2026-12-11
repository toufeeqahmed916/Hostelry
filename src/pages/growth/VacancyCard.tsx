import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { valueLabel } from '../../i18n/labels';
import type { Vacancy } from '../../domain/growth';
import type { Brand } from '../../lib/receipts';
import { formatPKR } from '../../utils/format';
import { formatPhone } from '../../domain/validation';

export interface VacancyText {
  note: string; // "Near Punjab University · AC rooms · Mess"
  rentFrom: number;
  phone: string;
}

// The picture that goes on Facebook groups, OLX and WhatsApp status.
// Fixed colours (it is shared outside the app); the hostel's brand colour on top.
const VacancyCard = forwardRef<HTMLDivElement, { vacancy: Vacancy; brand: Brand | null; name: string; text: VacancyText }>(function VacancyCard(
  { vacancy: v, brand, name, text },
  ref
) {
  const { t, i18n } = useTranslation();
  const ur = i18n.language === 'ur';
  const accent = brand?.brandColor || '#0f766e';
  return (
    <div
      ref={ref}
      dir={ur ? 'rtl' : 'ltr'}
      className="w-full max-w-[380px] mx-auto rounded-3xl overflow-hidden bg-white text-[#111827] border border-[#e5e7eb]"
      style={{ fontFamily: ur ? "'Noto Nastaliq Urdu', serif" : undefined }}
    >
      <div className="p-5 text-white relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${accent}, #111827)` }}>
        <div className="absolute -top-12 -end-12 w-40 h-40 rounded-full bg-white/10" />
        <div className="flex items-center gap-3 relative">
          {brand?.logoUrl ? (
            <img src={brand.logoUrl} alt="" crossOrigin="anonymous" className="w-12 h-12 rounded-xl object-cover bg-white" />
          ) : (
            <span className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center font-bold text-xl">{(name || 'H')[0].toUpperCase()}</span>
          )}
          <div className="min-w-0">
            <p className="font-bold text-[18px] leading-tight">{name}</p>
            {brand?.hostelAddress && <p className="text-[12px] opacity-80">{brand.hostelAddress}</p>}
          </div>
        </div>
        <p className="mt-5 text-[13px] uppercase tracking-wider opacity-80 relative">{t('growth.vacancy.cardKicker')}</p>
        <p className="text-[40px] font-extrabold leading-none mt-1 relative">{t('growth.vacancy.cardBeds', { count: v.freeBeds })}</p>
      </div>

      <div className="p-5">
        {v.byType.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {v.byType.map((b) => (
              <span key={b.type} className="px-3 py-1.5 rounded-full text-[12px] font-semibold" style={{ background: `${accent}1a`, color: accent }}>
                {t('growth.vacancy.typeLine', { type: valueLabel('roomType', b.type), count: b.free })}
              </span>
            ))}
          </div>
        )}
        {text.rentFrom > 0 && (
          <p className="mt-4 text-[15px]">
            {t('growth.vacancy.rentFrom')} <span className="font-extrabold text-[22px]" style={{ color: accent }}>{formatPKR(text.rentFrom)}</span>
            <span className="text-[#6b7280] text-[13px]"> / {t('growth.vacancy.month')}</span>
          </p>
        )}
        {text.note.trim() && <p className="mt-2 text-[14px] text-[#374151] whitespace-pre-line">{text.note.trim()}</p>}
        {text.phone && (
          <div className="mt-4 rounded-2xl bg-[#ecfdf5] px-4 py-3 flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" /></svg>
            </span>
            <span>
              <span className="block text-[12px] text-[#047857]">{t('growth.vacancy.callOrWhatsapp')}</span>
              <span className="block font-bold text-[18px]" dir="ltr">{formatPhone(text.phone) || text.phone}</span>
            </span>
          </div>
        )}
        {brand?.showPoweredBy !== false && <p className="mt-4 text-center text-[10px] text-[#9ca3af]" dir="ltr">Powered by Hostelry</p>}
      </div>
    </div>
  );
});

export default VacancyCard;
