import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import HostelryLogo from '../../components/brand/HostelryLogo';
import { formatPKR } from '../../utils/format';

// Illustrations for the Get access showcase. Drawn with the app's own cards
// (no stock pictures), so they look like Hostelry and load instantly.

const Card = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <div className={`bg-white rounded-2xl shadow-[0_10px_30px_rgba(17,24,39,0.12)] text-[#111827] ${className}`}>{children}</div>
);
const Icon = ({ name, className = '', size = 18 }: { name: string; className?: string; size?: number }) => (
  <span className={`material-symbols-outlined ${className}`} style={{ fontSize: size, fontVariationSettings: "'FILL' 1" }}>{name}</span>
);
const Avatar = ({ letter, tone }: { letter: string; tone: string }) => (
  <span className={`w-8 h-8 rounded-full ${tone} text-white text-xs font-bold flex items-center justify-center shrink-0`}>{letter}</span>
);
const Frame = ({ tone, children }: { tone: string; children: ReactNode }) => (
  <div className={`relative w-full h-full rounded-[32px] bg-gradient-to-br ${tone} overflow-hidden`}>
    <div className="absolute -top-10 -end-10 w-40 h-40 rounded-full bg-white/40" aria-hidden />
    <div className="absolute -bottom-12 -start-8 w-36 h-36 rounded-full bg-white/30" aria-hidden />
    {children}
  </div>
);

export function DuesArt() {
  const { t } = useTranslation();
  const rows = [
    { n: 'Ali Raza', r: '101', tone: 'bg-rose-500', chip: t('showcase.art.late'), chipTone: 'bg-rose-100 text-rose-700' },
    { n: 'Usman Khan', r: '104', tone: 'bg-amber-500', chip: t('showcase.art.dueToday'), chipTone: 'bg-amber-100 text-amber-700' },
    { n: 'Bilal Ahmed', r: '102', tone: 'bg-emerald-500', chip: t('showcase.art.paid'), chipTone: 'bg-emerald-100 text-emerald-700' },
  ];
  return (
    <Frame tone="from-emerald-100 to-teal-50">
      <Card className="absolute inset-x-6 top-12 p-3">
        <p className="text-[11px] font-bold text-gray-500 mb-2">{t('showcase.art.whoOwes')}</p>
        {rows.map((x) => (
          <div key={x.n} className="flex items-center gap-2 py-1.5">
            <Avatar letter={x.n[0]} tone={x.tone} />
            <span className="flex-1 min-w-0">
              <span className="block text-[12px] font-semibold truncate" dir="ltr">{x.n}</span>
              <span className="block text-[10px] text-gray-500">{t('showcase.art.room', { room: x.r })}</span>
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${x.chipTone}`}>{x.chip}</span>
          </div>
        ))}
      </Card>
      <Card className="showcase-float absolute end-4 top-3 px-3 py-2 flex items-center gap-2">
        <span className="w-8 h-8 rounded-full border-[4px] border-emerald-500 border-e-emerald-100" aria-hidden />
        <span className="text-[11px] font-bold">91%<br /><span className="font-normal text-gray-500">{t('showcase.art.collected')}</span></span>
      </Card>
      <div className="showcase-float-late absolute start-5 bottom-4 bg-[#25D366] text-white rounded-2xl rounded-es-sm px-3 py-2 text-[11px] font-semibold shadow-lg flex items-center gap-1.5">
        <Icon name="send" size={14} />{t('showcase.art.reminderSent')} <Icon name="done_all" size={14} />
      </div>
    </Frame>
  );
}

export function ReceiptArt() {
  const { t } = useTranslation();
  return (
    <Frame tone="from-sky-100 to-indigo-50">
      <Card className="absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 top-6 w-[62%] p-3.5">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-gray-900 text-white text-[11px] font-bold flex items-center justify-center">A</span>
          <span className="text-[12px] font-bold" dir="ltr">Al-Hamd Hostel</span>
        </div>
        <div className="border-t border-dashed border-gray-200 my-2.5" />
        <p className="text-[10px] text-gray-500 uppercase">{t('showcase.art.receipt')}</p>
        <p className="text-[11px] font-bold" dir="ltr">ALH-2026-0042</p>
        <div className="mt-2 rounded-xl bg-gray-50 px-2.5 py-2 flex justify-between text-[11px]">
          <span>{t('showcase.art.rent')}</span><b>{formatPKR(12000)}</b>
        </div>
        <p className="text-[10px] text-gray-500 mt-2">{t('showcase.art.paidBy')}</p>
      </Card>
      <div className="showcase-float absolute end-4 bottom-6 w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg">
        <Icon name="chat" size={24} />
      </div>
      <Card className="showcase-float-late absolute start-4 bottom-5 px-3 py-2 flex items-center gap-1.5 text-[11px] font-semibold">
        <Icon name="picture_as_pdf" className="text-rose-500" />PDF · {t('showcase.art.image')}
      </Card>
    </Frame>
  );
}

export function RoomsArt() {
  const { t } = useTranslation();
  const beds = ['taken', 'taken', 'free', 'taken', 'guest', 'free'];
  const tone: Record<string, string> = { taken: 'bg-emerald-500 text-white', free: 'bg-white border-2 border-dashed border-violet-300 text-violet-400', guest: 'bg-sky-500 text-white' };
  return (
    <Frame tone="from-violet-100 to-fuchsia-50">
      <Card className="absolute inset-x-8 top-10 p-3.5">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[12px] font-bold">{t('showcase.art.room', { room: '104' })}</span>
          <span className="text-[10px] text-gray-500">{t('showcase.art.beds', { count: 6 })}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {beds.map((b, i) => (
            <span key={i} className={`h-12 rounded-xl flex items-center justify-center ${tone[b]}`}>
              <Icon name={b === 'free' ? 'add' : 'bed'} size={20} />
            </span>
          ))}
        </div>
      </Card>
      <Card className="showcase-float absolute end-5 bottom-5 px-3 py-2 text-[11px] font-bold text-violet-700 flex items-center gap-1.5">
        <Icon name="campaign" size={16} />{t('showcase.art.bedsFree', { count: 2 })}
      </Card>
    </Frame>
  );
}

export function HisaabArt() {
  const { t } = useTranslation();
  const bars = [42, 55, 48, 66, 72, 88];
  return (
    <Frame tone="from-amber-100 to-orange-50">
      <Card className="absolute inset-x-7 top-9 p-3.5">
        <p className="text-[11px] font-bold text-gray-500">{t('showcase.art.profit')}</p>
        <p className="text-[18px] font-extrabold leading-tight">{formatPKR(240000)}</p>
        <div className="flex items-end gap-2 h-20 mt-2">
          {bars.map((h, i) => (
            <span key={i} className={`flex-1 rounded-t-md ${i === bars.length - 1 ? 'bg-orange-500' : 'bg-amber-300'}`} style={{ height: `${h}%` }} />
          ))}
        </div>
      </Card>
      <Card className="showcase-float absolute end-4 top-3 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 flex items-center gap-1">
        <Icon name="trending_up" size={16} />+18%
      </Card>
      <Card className="showcase-float-late absolute start-5 bottom-5 px-3 py-2 flex items-center gap-1.5 text-[11px] font-semibold">
        <Icon name="description" className="text-orange-500" />{t('showcase.art.hisaabPdf')}
      </Card>
    </Frame>
  );
}

export function BrandArt() {
  const { t } = useTranslation();
  return (
    <Frame tone="from-rose-100 to-pink-50">
      <Card className="absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 top-8 w-[46%] aspect-[9/14] !rounded-[26px] p-3 flex flex-col items-center">
        <span className="w-14 h-1.5 rounded-full bg-gray-200" />
        <span className="mt-6 w-16 h-16 rounded-[20px] bg-white shadow-md flex items-center justify-center">
          <HostelryLogo className="w-10 h-10 text-gray-900" />
        </span>
        <span className="mt-2 text-[11px] font-bold" dir="ltr">Al-Hamd Hostel</span>
        <span className="mt-auto mb-1 px-2.5 py-1 rounded-full bg-gray-100 text-[10px] font-semibold">English · اردو</span>
      </Card>
      <Card className="showcase-float absolute end-3 top-1/2 px-3 py-2 flex items-center gap-1.5 text-[11px] font-semibold">
        <Icon name="notifications" className="text-rose-500" size={16} />{t('showcase.art.alert')}
      </Card>
    </Frame>
  );
}
