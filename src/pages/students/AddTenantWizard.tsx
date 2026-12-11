import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import { CnicInput, MoneyInput, PhoneInput } from '../../components/ui/inputs';
import {
  collectErrors, normalizeCnic, normalizePhone, todayISO, validateAmount, validateCnic, validatePastDate, validatePhone, validateRequired,
} from '../../domain/validation';
import { availableBedsForRoom, occupantsForRoom } from '../../utils/beds';
import { formatPKR } from '../../utils/format';
import { PAY_MODES, type Guest, type PayMode, type Room, type Student } from '../../types';
import type { StudentInput } from '../../lib/tenants';
import { clearDraft, loadDraft, useDraft } from '../../hooks/useDraft';

export const TENANT_DRAFT = 'add-tenant';

// Add a tenant in 3 short steps: 1 person, 2 room and bed, 3 money.
// Money taken at joining (security deposit and rent paid in advance)
// is saved and gets one receipt.

export interface NewTenant {
  student: Omit<StudentInput, 'active'>;
  deposit: number;
  monthsPaid: number;
  mode: PayMode;
  tid: string | null;
}

const blank = (roomId = '', bed = '') => ({
  name: '', phone: '', cnic: '', fatherName: '', guardianPhone: '', institute: '',
  roomId, bed, joinDate: todayISO(), rent: 0,
  deposit: 0, monthsPaid: 1, mode: 'cash' as PayMode, tid: '', reminderLanguage: null as Student['reminderLanguage'],
});
type Form = ReturnType<typeof blank>;
type Errors = Partial<Record<keyof Form | 'placement', string>>;

const chip = (on: boolean) => `px-4 py-2 rounded-full text-body-sm font-semibold ${on ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`;

interface Props {
  open: boolean;
  onClose: () => void;
  initialRoomId?: string;
  initialBed?: string;
  rooms: Room[];
  students: Student[];
  guests: Guest[];
  submitting: boolean;
  onSubmit: (v: NewTenant) => void;
}

export default function AddTenantWizard({ open, onClose, initialRoomId, initialBed, rooms, students, guests, submitting, onSubmit }: Props) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Form>(blank());
  const [errors, setErrors] = useState<Errors>({});
  const [restored, setRestored] = useState(false);
  useDraft(TENANT_DRAFT, f, open && !!(f.name || f.phone || f.rent));
  const set = (patch: Partial<Form>) => setF((old) => ({ ...old, ...patch }));

  useEffect(() => {
    if (!open) return;
    // A form left half-filled (power cut, no signal) comes back as it was.
    const draft = loadDraft<Form>(TENANT_DRAFT);
    const fresh = blank(initialRoomId, initialBed);
    setF(draft ? { ...fresh, ...draft, ...(initialRoomId ? { roomId: initialRoomId, bed: initialBed ?? '' } : {}) } : fresh);
    setRestored(!!draft);
    setErrors({});
    setStep(0);
  }, [open, initialRoomId, initialBed]);

  const room = rooms.find((r) => r.id === f.roomId);
  const beds = room ? availableBedsForRoom(room.beds, occupantsForRoom(room.id, students, guests)) : [];

  const check = (s: number): boolean => {
    const e: Errors =
      s === 0
        ? collectErrors({
            name: validateRequired(f.name, t('tenants.fullName')),
            phone: validatePhone(f.phone),
            cnic: validateCnic(f.cnic),
            guardianPhone: validatePhone(f.guardianPhone),
          })
        : s === 1
          ? collectErrors({
              placement: !f.roomId ? t('tenants.chooseRoom') : !f.bed ? t('tenants.chooseBed') : null,
              joinDate: validatePastDate(f.joinDate, { label: t('tenants.joinDate') }),
              rent: validateAmount(f.rent, { label: t('tenants.monthlyRent') }),
            })
          : collectErrors({
              deposit: validateAmount(f.deposit, { label: t('wizard.deposit'), allowZero: true }),
              monthsPaid: Number.isInteger(f.monthsPaid) && f.monthsPaid >= 0 && f.monthsPaid <= 12 ? null : t('wizard.monthsInvalid'),
            });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (check(step)) setStep(step + 1); };
  const finish = () => {
    if (!check(2)) return;
    onSubmit({
      student: {
        name: f.name.trim(),
        phone: normalizePhone(f.phone) || undefined,
        cnic: f.cnic ? normalizeCnic(f.cnic) : undefined,
        roomId: f.roomId,
        bed: f.bed,
        rent: f.rent,
        joinDate: f.joinDate,
        payMethod: f.mode === 'cash' ? 'Cash' : f.mode === 'bank' ? 'Bank' : 'Easypaisa',
        reminderLanguage: f.reminderLanguage,
        fatherName: f.fatherName.trim() || null,
        guardianPhone: normalizePhone(f.guardianPhone) || null,
        institute: f.institute.trim() || null,
      },
      deposit: f.deposit,
      monthsPaid: f.monthsPaid,
      mode: f.mode,
      tid: f.mode === 'cash' ? null : f.tid.trim() || null,
    });
  };

  const collectNow = f.deposit + f.monthsPaid * f.rent;
  const steps = [t('wizard.stepPerson'), t('wizard.stepRoom'), t('wizard.stepMoney')];

  return (
    <Modal open={open} onClose={onClose} title={t('tenants.addTitle')}>
      <ol className="flex gap-2 mb-5" aria-label={t('wizard.progress', { step: step + 1 })}>
        {steps.map((label, i) => (
          <li key={label} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= step ? 'bg-primary' : 'bg-surface-container'}`} />
            <p className={`text-[11px] mt-1 ${i === step ? 'font-semibold' : 'text-on-surface-variant'}`}>{`${i + 1}. ${label}`}</p>
          </li>
        ))}
      </ol>

      {restored && (
        <div className="mb-4 rounded-xl bg-tint-amber text-ink-amber px-3 py-2 text-xs flex items-center gap-2">
          <span className="flex-1">{t('offline.draftRestored')}</span>
          <button type="button" className="font-semibold underline" onClick={() => { clearDraft(TENANT_DRAFT); setF(blank(initialRoomId, initialBed)); setRestored(false); }}>
            {t('offline.startAgain')}
          </button>
        </div>
      )}
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (step < 2) next(); else finish(); }}>
        {step === 0 && (
          <>
            <Field label={t('tenants.fullName')} error={errors.name}>
              <input autoFocus className={inputCls(errors.name)} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={t('tenants.namePlaceholder')} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('welcome.phoneOptional')} error={errors.phone}>
                <PhoneInput value={f.phone} error={errors.phone} onChange={(phone) => set({ phone })} />
              </Field>
              <Field label={t('tenants.cnicOptional')} error={errors.cnic}>
                <CnicInput value={f.cnic} error={errors.cnic} onChange={(cnic) => set({ cnic })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('profile.fatherName')}>
                <input className={inputCls()} value={f.fatherName} onChange={(e) => set({ fatherName: e.target.value })} />
              </Field>
              <Field label={`${t('profile.guardianPhone')} (${t('common.optional')})`} error={errors.guardianPhone}>
                <PhoneInput value={f.guardianPhone} error={errors.guardianPhone} onChange={(guardianPhone) => set({ guardianPhone })} />
              </Field>
            </div>
            <Field label={t('profile.institute')}>
              <input className={inputCls()} value={f.institute} onChange={(e) => set({ institute: e.target.value })} placeholder={t('profile.institutePlaceholder')} />
            </Field>
          </>
        )}

        {step === 1 && (
          <>
            <p className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('tenants.selectRoom')}</p>
            {rooms.length === 0 && <p className="text-body-sm text-on-surface-variant mb-3">{t('tenants.addRoomFirst')}</p>}
            <div className="flex flex-wrap gap-2 mb-3">
              {rooms.map((r) => (
                <button key={r.id} type="button" onClick={() => set({ roomId: r.id, bed: '' })} className={chip(f.roomId === r.id)}>{r.name}</button>
              ))}
            </div>
            {room && (
              <div className="mb-3">
                <p className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('tenants.selectBed')}</p>
                {beds.length === 0 ? (
                  <p className="text-body-sm text-error">{t('tenants.roomFull')}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {beds.map((b) => (
                      <button key={b} type="button" onClick={() => set({ bed: b })} className={chip(f.bed === b)}>{b}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {errors.placement && <p role="alert" className="text-xs text-error -mt-1 mb-3">{errors.placement}</p>}
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('tenants.joinDate')} error={errors.joinDate}>
                <input type="date" max={todayISO()} className={inputCls(errors.joinDate)} value={f.joinDate} onChange={(e) => set({ joinDate: e.target.value })} />
              </Field>
              <Field label={t('tenants.monthlyRentRs')} error={errors.rent}>
                <MoneyInput value={f.rent} error={errors.rent} onChange={(rent) => set({ rent })} />
              </Field>
            </div>
            <p className="text-xs text-on-surface-variant -mt-1">{t('tenants.joinDateHint')}</p>
          </>
        )}

        {step === 2 && (
          <>
            <Field label={t('wizard.deposit')} error={errors.deposit} hint={t('wizard.depositHint')}>
              <MoneyInput value={f.deposit} error={errors.deposit} onChange={(deposit) => set({ deposit })} />
            </Field>
            <Field label={t('wizard.monthsPaid')} error={errors.monthsPaid} hint={t('wizard.monthsPaidHint')}>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="-" onClick={() => set({ monthsPaid: Math.max(0, f.monthsPaid - 1) })} className="w-10 h-10 rounded-full bg-surface-container text-lg font-bold">−</button>
                <span className="min-w-[2ch] text-center text-lg font-bold">{f.monthsPaid}</span>
                <button type="button" aria-label="+" onClick={() => set({ monthsPaid: Math.min(12, f.monthsPaid + 1) })} className="w-10 h-10 rounded-full bg-surface-container text-lg font-bold">+</button>
                <span className="text-xs text-on-surface-variant">{formatPKR(f.monthsPaid * f.rent)}</span>
              </div>
            </Field>
            {collectNow > 0 && (
              <>
                <Field label={t('payment.mode')}>
                  <div className="flex flex-wrap gap-2">
                    {PAY_MODES.map((m) => (
                      <button key={m} type="button" className={chip(f.mode === m)} onClick={() => set({ mode: m })}>{t(`payment.modes.${m}`)}</button>
                    ))}
                  </div>
                </Field>
                {f.mode !== 'cash' && (
                  <Field label={t('payment.tid')}>
                    <input className={inputCls()} value={f.tid} onChange={(e) => set({ tid: e.target.value })} placeholder={t('payment.tidPlaceholder')} />
                  </Field>
                )}
              </>
            )}
            <Field label={t('tenants.reminderLanguage')}>
              <div className="flex flex-wrap gap-2">
                {([null, 'en', 'ur', 'roman'] as const).map((l) => (
                  <button key={l ?? 'auto'} type="button" className={chip(f.reminderLanguage === l)} onClick={() => set({ reminderLanguage: l })}>
                    {t(`reminderLang.${l ?? 'auto'}`)}
                  </button>
                ))}
              </div>
            </Field>
            <div className="rounded-xl bg-surface-container-low p-3 flex items-center justify-between mb-2">
              <span className="text-body-sm">{t('wizard.collectNow')}</span>
              <span className="font-bold text-lg">{formatPKR(collectNow)}</span>
            </div>
          </>
        )}

        <div className="flex gap-2 mt-3">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className="px-5 py-3.5 rounded-full bg-surface-container font-semibold">
              {t('common.back')}
            </button>
          )}
          <button type="submit" disabled={submitting} className="flex-1 py-3.5 bg-primary text-on-primary rounded-full font-body-lg text-body-lg font-bold disabled:opacity-50">
            {step < 2 ? t('common.next') : submitting ? t('common.saving') : t('dashboard.addTenant')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
