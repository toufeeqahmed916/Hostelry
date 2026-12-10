import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Field, inputClass, inputCls } from '../../components/ui/Field';
import { valueLabel } from '../../i18n/labels';
import type { Room } from '../../types';

export const emptyRoomForm = { name: '', beds: 1, floor: 1, type: 'Shared' as Room['type'], branch: 'Main Branch', notes: '' };
export type RoomForm = typeof emptyRoomForm;
type Errors = Partial<Record<'name' | 'beds' | 'floor', string>>;

const TYPES: { value: Room['type']; icon: string }[] = [
  { value: 'Single', icon: 'person' },
  { value: 'Double', icon: 'group' },
  { value: 'Shared', icon: 'groups' },
];

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  const btn = 'w-11 h-11 rounded-xl bg-surface-container flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform';
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} -1`}>
        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>remove</span>
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        min={min}
        max={max}
        className="w-14 h-11 rounded-xl bg-surface-container-low text-center font-bold text-body-lg outline-none"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} +1`}>
        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>add</span>
      </button>
    </div>
  );
}

// Add or edit a room: name, type as big tap buttons, beds and floor with - / +.
export default function RoomFormModal({
  open, onClose, editing, form, setForm, errors, tooFew, submitting, onSubmit,
}: {
  open: boolean; onClose: () => void; editing: boolean; form: RoomForm; setForm: (f: RoomForm) => void;
  errors: Errors; tooFew: boolean; submitting: boolean; onSubmit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onClose} title={editing ? t('rooms.editTitle') : t('dashboard.addRoom')}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
        <Field label={t('rooms.name')} error={errors.name}>
          <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('rooms.namePlaceholder')} />
        </Field>

        <div className="mb-3">
          <p className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('rooms.type')}</p>
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map((x) => {
              const on = form.type === x.value;
              return (
                <button
                  key={x.value}
                  type="button"
                  onClick={() => setForm({ ...form, type: x.value })}
                  className={`rounded-2xl py-3 flex flex-col items-center gap-1 border-2 transition-colors ${on ? 'border-on-surface bg-surface-container' : 'border-border-subtle'}`}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 22 }}>{x.icon}</span>
                  <span className="text-xs font-semibold">{valueLabel('roomType', x.value)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('rooms.beds')} error={errors.beds}>
            <Stepper label={t('rooms.beds')} value={form.beds} min={1} max={26} onChange={(beds) => setForm({ ...form, beds })} />
          </Field>
          <Field label={t('rooms.floor')} error={errors.floor} hint={t('rooms.floorHint')}>
            <Stepper label={t('rooms.floor')} value={form.floor} min={0} max={99} onChange={(floor) => setForm({ ...form, floor })} />
          </Field>
        </div>
        <Field label={t('rooms.branch')}>
          <input className={inputClass} value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} placeholder={t('rooms.branchPlaceholder')} />
        </Field>
        <Field label={t('rooms.notesOptional')}>
          <textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
        </Field>
        {tooFew && <p className="text-xs text-error mb-3">{t('rooms.tooFewBeds', { count: form.beds })}</p>}
        <button type="submit" disabled={submitting} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold mt-2 disabled:opacity-60">
          {editing ? t('common.saveChanges') : t('dashboard.addRoom')}
        </button>
      </form>
    </Modal>
  );
}
