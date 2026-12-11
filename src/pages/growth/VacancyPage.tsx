import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/layout/AppLayout';
import { Field, inputClass } from '../../components/ui/Field';
import { MoneyInput, PhoneInput } from '../../components/ui/inputs';
import { SkeletonList } from '../../components/ui/Skeleton';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { getAllStudents } from '../../lib/tenants';
import { getAllGuests } from '../../lib/guests';
import { getAllRooms } from '../../lib/rooms';
import { getBrand } from '../../lib/receipts';
import { buildVacancy } from '../../domain/growth';
import { formatPhone } from '../../domain/validation';
import { formatPKR } from '../../utils/format';
import { valueLabel } from '../../i18n/labels';
import VacancyCard, { type VacancyText } from './VacancyCard';
import { saveCardImage, shareCardImage } from './shareImage';

const storeKey = (id: string) => `hostelry_vacancy_${id}`;

// Vacancy card: a picture of free beds, rent, contact, to post on Facebook groups / OLX / WhatsApp.
export default function VacancyPage() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const { hostelName, phone: ownerPhone } = useOwnerProfile();
  const hostelId = hostel!.id;
  const card = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<'share' | 'save' | null>(null);

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const brandQ = useQuery({ queryKey: ['brand', hostelId], queryFn: () => getBrand(hostelId, hostel?.organizationId), staleTime: 10 * 60_000 });
  const vacancy = buildVacancy(roomsQ.data ?? [], studentsQ.data ?? [], guestsQ.data ?? []);
  const name = brandQ.data?.hostelName || hostelName || hostel?.name || '';

  // What the owner typed last time is remembered on this phone.
  const [text, setText] = useState<VacancyText>(() => {
    try {
      return { note: '', rentFrom: 0, phone: '', ...JSON.parse(localStorage.getItem(storeKey(hostelId)) ?? '{}') };
    } catch {
      return { note: '', rentFrom: 0, phone: '' };
    }
  });
  useEffect(() => {
    setText((x) => ({
      ...x,
      rentFrom: x.rentFrom || vacancy.rentFrom || 0,
      phone: x.phone || formatPhone(brandQ.data?.hostelPhone || ownerPhone) || '',
    }));
  }, [vacancy.rentFrom, brandQ.data?.hostelPhone, ownerPhone]);
  useEffect(() => { localStorage.setItem(storeKey(hostelId), JSON.stringify(text)); }, [text, hostelId]);

  const caption = () =>
    [
      t('growth.vacancy.captionTitle', { name, count: vacancy.freeBeds }),
      ...vacancy.byType.map((b) => `• ${t('growth.vacancy.typeLine', { type: valueLabel('roomType', b.type), count: b.free })}`),
      text.rentFrom ? t('growth.vacancy.captionRent', { amount: formatPKR(text.rentFrom) }) : '',
      text.note.trim(),
      brandQ.data?.hostelAddress ?? '',
      text.phone ? t('growth.vacancy.captionPhone', { phone: text.phone }) : '',
    ].filter(Boolean).join('\n');

  const run = async (kind: 'share' | 'save') => {
    if (!card.current || busy) return;
    setBusy(kind);
    try {
      const file = `vacancy-${new Date().toISOString().slice(0, 10)}.png`;
      if (kind === 'save') await saveCardImage(card.current, file);
      else if ((await shareCardImage(card.current, file, caption())) === 'saved') toast.success(t('growth.vacancy.savedHint'));
    } catch {
      toast.error(t('receipt.imageFailed'));
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(caption());
      toast.success(t('growth.vacancy.copied'));
    } catch {
      toast.error(t('errors.generic'));
    }
  };

  const btn = 'flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-surface-card border border-border-subtle text-xs font-semibold custom-shadow disabled:opacity-40';
  const loading = roomsQ.isLoading || studentsQ.isLoading;

  return (
    <AppLayout title={t('growth.vacancy.title')}>
      <div className="max-w-xl mx-auto w-full space-y-md">
        <p className="text-body-sm text-on-surface-variant">{t('growth.vacancy.intro')}</p>

        {loading ? (
          <SkeletonList rows={3} />
        ) : vacancy.freeBeds === 0 ? (
          <div className="bg-surface-card rounded-3xl p-lg text-center custom-shadow">
            <span className="material-symbols-outlined text-success-green" style={{ fontSize: 40 }}>hotel</span>
            <p className="font-bold mt-2">{t('growth.vacancy.fullTitle')}</p>
            <p className="text-body-sm text-on-surface-variant">{t('growth.vacancy.fullMessage')}</p>
          </div>
        ) : (
          <>
            <VacancyCard ref={card} vacancy={vacancy} brand={brandQ.data ?? null} name={name} text={text} />
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => run('share')} disabled={!!busy} className={btn}>
                <span className="material-symbols-outlined text-success-green">share</span>{t('growth.vacancy.share')}
              </button>
              <button onClick={() => run('save')} disabled={!!busy} className={btn}>
                <span className="material-symbols-outlined text-sky-600">download</span>{t('growth.vacancy.save')}
              </button>
              <button onClick={copy} className={btn}>
                <span className="material-symbols-outlined text-violet-600">content_copy</span>{t('growth.vacancy.copy')}
              </button>
            </div>
          </>
        )}

        <section className="bg-surface-card rounded-3xl custom-shadow p-md">
          <h3 className="font-bold mb-2">{t('growth.vacancy.edit')}</h3>
          <Field label={t('growth.vacancy.rentFromLabel')}>
            <MoneyInput value={text.rentFrom} onChange={(rentFrom) => setText({ ...text, rentFrom })} />
          </Field>
          <Field label={t('growth.vacancy.noteLabel')} hint={t('growth.vacancy.noteHint')}>
            <textarea className={`${inputClass} min-h-[72px]`} maxLength={160} value={text.note} onChange={(e) => setText({ ...text, note: e.target.value })} />
          </Field>
          <Field label={t('growth.vacancy.phoneLabel')}>
            <PhoneInput value={text.phone} onChange={(phone) => setText({ ...text, phone })} />
          </Field>
        </section>
      </div>
    </AppLayout>
  );
}
