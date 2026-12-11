import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import { CnicInput, MoneyInput, PhoneInput } from '../../components/ui/inputs';
import { todayISO } from '../../domain/validation';
import type { Room } from '../../types';
import { formatPKR } from '../../utils/format';

export const emptyGuestForm = () => ({ name: '', phone: '', cnic: '', fatherName: '', homeAddress: '', roomId: '', bed: '', dailyRate: 0, days: 1, checkInDate: todayISO(), notes: '' });
export type GuestForm = ReturnType<typeof emptyGuestForm>;
export type GuestFormErrors = Partial<Record<'name' | 'phone' | 'cnic' | 'dailyRate' | 'days' | 'checkInDate', string>>;

const chip = (on: boolean) => `px-4 py-2 rounded-full text-body-sm font-semibold border transition-colors ${on ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface'}`;

// Check in a short-stay guest: who, which bed, how many days, and the total.
export default function GuestFormModal({
  open, onClose, form, setForm, errors, rooms, availableBeds, submitting, onSubmit,
}: {
  open: boolean; onClose: () => void; form: GuestForm; setForm: (f: GuestForm) => void; errors: GuestFormErrors;
  rooms: Room[]; availableBeds: string[]; submitting: boolean; onSubmit: () => void;
}) {
  const { t } = useTranslation();
  const total = Number(form.dailyRate) * Number(form.days);
  const stepBtn = 'w-11 h-11 rounded-xl bg-surface-container flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform';

  return (
    <Modal open={open} onClose={onClose} title={t('guests.add')}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
        <Field label={t('common.name')} error={errors.name}>
          <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('welcome.phoneOptional')} error={errors.phone}>
            <PhoneInput value={form.phone} error={errors.phone} onChange={(phone) => setForm({ ...form, phone })} />
          </Field>
          <Field label={t('tenants.cnicOptional')} error={errors.cnic}>
            <CnicInput value={form.cnic} error={errors.cnic} onChange={(cnic) => setForm({ ...form, cnic })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('profile.fatherName')}>
            <input className={inputCls()} value={form.fatherName} maxLength={80} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} />
          </Field>
          <Field label={`${t('profile.homeAddress')} (${t('common.optional')})`}>
            <input className={inputCls()} value={form.homeAddress} maxLength={160} onChange={(e) => setForm({ ...form, homeAddress: e.target.value })} />
          </Field>
        </div>

        <div className="mb-3">
          <p className="font-label-md text-label-md text-on-surface-variant mb-1.5">{t('tenants.selectRoom')}</p>
          {rooms.length === 0 && <p className="text-body-sm text-on-surface-variant">{t('tenants.addRoomFirst')}</p>}
          <div className="flex flex-wrap gap-2">
            {rooms.map((r) => (
              <button key={r.id} type="button" onClick={() => setForm({ ...form, roomId: r.id, bed: '' })} className={chip(form.roomId === r.id)}>
                {r.name}
              </button>
            ))}
          </div>
        </div>

        {form.roomId && (
          <div className="mb-3">
            <p className="font-label-md text-label-md text-on-surface-variant mb-1.5">{t('tenants.selectBed')}</p>
            {availableBeds.length === 0 ? (
              <p className="text-body-sm text-error">{t('tenants.roomFull')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableBeds.map((bed) => (
                  <button key={bed} type="button" onClick={() => setForm({ ...form, bed })} className={chip(form.bed === bed)}>
                    {bed}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('guests.dailyRateRs')} error={errors.dailyRate}>
            <MoneyInput value={form.dailyRate} error={errors.dailyRate} onChange={(dailyRate) => setForm({ ...form, dailyRate })} />
          </Field>
          <Field label={t('guests.numberOfDays')} error={errors.days}>
            <div className="flex items-center gap-2">
              <button type="button" className={stepBtn} disabled={form.days <= 1} onClick={() => setForm({ ...form, days: form.days - 1 })} aria-label="-1">
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>remove</span>
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                aria-label={t('guests.numberOfDays')}
                className="w-12 h-11 rounded-xl bg-surface-container-low text-center font-bold outline-none"
                value={form.days}
                onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}
              />
              <button type="button" className={stepBtn} onClick={() => setForm({ ...form, days: form.days + 1 })} aria-label="+1">
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>add</span>
              </button>
            </div>
          </Field>
        </div>
        <Field label={t('guests.checkInDate')} error={errors.checkInDate}>
          <input type="date" max={todayISO()} className={inputCls(errors.checkInDate)} value={form.checkInDate} onChange={(e) => setForm({ ...form, checkInDate: e.target.value })} />
        </Field>

        <div className="rounded-2xl bg-tint-blue text-accent-blue px-4 py-3 mb-3 flex items-center justify-between gap-3">
          <span className="text-body-sm font-semibold">{t('guests.days', { count: form.days })} × {formatPKR(Number(form.dailyRate))}</span>
          <span className="font-bold text-body-lg">{formatPKR(total)}</span>
        </div>
        <button type="submit" disabled={submitting || !form.roomId || !form.bed} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-50">
          {t('guests.add')}
        </button>
      </form>
    </Modal>
  );
}
