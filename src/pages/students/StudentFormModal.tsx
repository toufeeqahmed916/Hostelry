import { useEffect, useState } from 'react';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import { CnicInput, MoneyInput, PhoneInput } from '../../components/ui/inputs';
import {
  collectErrors,
  formatPhone,
  normalizeCnic,
  normalizePhone,
  todayISO,
  validateAmount,
  validateCnic,
  validatePastDate,
  validatePhone,
  validateRequired,
} from '../../domain/validation';
import { availableBedsForRoom, occupantsForRoom } from '../../utils/beds';
import type { StudentInput } from '../../lib/tenants';
import type { Guest, Room, Student } from '../../types';

type FormState = Omit<StudentInput, 'active' | 'leftMonth' | 'leftYear' | 'cnic' | 'phone' | 'notes'> & {
  cnic: string;
  phone: string;
  notes: string;
};
type FormErrors = Partial<Record<'name' | 'cnic' | 'phone' | 'joinDate' | 'rent' | 'placement', string>>;

const emptyForm = (roomId = ''): FormState => ({
  name: '', cnic: '', phone: '', roomId, bed: '', rent: 0, joinDate: todayISO(), payMethod: 'Cash', notes: '',
});

const fromStudent = (s: Student): FormState => ({
  name: s.name, cnic: s.cnic ?? '', phone: formatPhone(s.phone), roomId: s.roomId, bed: s.bed, rent: s.rent,
  joinDate: s.joinDate, payMethod: s.payMethod, notes: s.notes ?? '',
});

const chip = (active: boolean) =>
  `px-4 py-2 rounded-full text-body-sm font-semibold ${active ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`;

interface Props {
  open: boolean;
  onClose: () => void;
  editing: Student | null;
  initialRoomId?: string;
  rooms: Room[];
  students: Student[];
  guests: Guest[];
  submitting: boolean;
  // Values are already validated and normalised (phone 92..., CNIC with dashes).
  onSubmit: (values: Omit<StudentInput, 'active'>) => void;
}

export default function StudentFormModal({ open, onClose, editing, initialRoomId, rooms, students, guests, submitting, onSubmit }: Props) {
  const [form, setForm] = useState<FormState>(emptyForm());
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!open) return;
    setForm(editing ? fromStudent(editing) : emptyForm(initialRoomId));
    setErrors({});
  }, [open, editing, initialRoomId]);

  const selectedRoom = rooms.find((r) => r.id === form.roomId);
  const availableBeds = selectedRoom
    ? availableBedsForRoom(
        selectedRoom.beds,
        occupantsForRoom(selectedRoom.id, students, guests),
        editing?.roomId === selectedRoom.id ? editing.bed : undefined
      )
    : [];

  const submit = () => {
    const errs: FormErrors = collectErrors({
      name: validateRequired(form.name, 'Full name'),
      cnic: validateCnic(form.cnic),
      phone: validatePhone(form.phone),
      joinDate: validatePastDate(form.joinDate, { label: 'Join date' }),
      rent: validateAmount(form.rent, { label: 'Monthly rent' }),
      placement: !form.roomId ? 'Choose a room' : !form.bed ? 'Choose a bed' : null,
    });
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    onSubmit({
      ...form,
      name: form.name.trim(),
      phone: normalizePhone(form.phone) || undefined,
      cnic: form.cnic ? normalizeCnic(form.cnic) : undefined,
      notes: form.notes || undefined,
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit student' : 'Add New Student'}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label="Full name" error={errors.name}>
          <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Enter student's name" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="CNIC (optional)" error={errors.cnic}>
            <CnicInput value={form.cnic} error={errors.cnic} onChange={(cnic) => setForm({ ...form, cnic })} />
          </Field>
          <Field label="Phone (optional)" error={errors.phone}>
            <PhoneInput value={form.phone} error={errors.phone} onChange={(phone) => setForm({ ...form, phone })} />
          </Field>
        </div>
        <Field label="Join date" error={errors.joinDate} hint="Rent will be due on this day each month.">
          <input type="date" max={todayISO()} className={inputCls(errors.joinDate)} value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} />
        </Field>

        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Placement details</p>

        <div className="mb-3">
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Select room</label>
          {rooms.length === 0 && <p className="text-body-sm text-on-surface-variant">Add a room first.</p>}
          <div className="flex flex-wrap gap-2">
            {rooms.map((r) => (
              <button key={r.id} type="button" onClick={() => setForm((f) => ({ ...f, roomId: r.id, bed: '' }))} className={chip(form.roomId === r.id)}>
                {r.name}
              </button>
            ))}
          </div>
        </div>

        {selectedRoom && (
          <div className="mb-3">
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Select bed</label>
            {availableBeds.length === 0 ? (
              <p className="text-body-sm text-error">This room is fully occupied — pick another room or free up a bed.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableBeds.map((bed) => (
                  <button key={bed} type="button" onClick={() => setForm((f) => ({ ...f, bed }))} className={chip(form.bed === bed)}>
                    {bed}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {errors.placement && <p role="alert" className="text-xs text-error -mt-1 mb-3">{errors.placement}</p>}

        <Field label="Monthly rent (Rs)" error={errors.rent}>
          <MoneyInput value={form.rent} error={errors.rent} onChange={(rent) => setForm({ ...form, rent })} />
        </Field>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 bg-primary text-on-primary rounded-full font-body-lg text-body-lg font-bold disabled:opacity-50 mt-2"
        >
          {submitting ? 'Saving…' : editing ? 'Save changes' : 'Add Student'}
        </button>
      </form>
    </Modal>
  );
}
