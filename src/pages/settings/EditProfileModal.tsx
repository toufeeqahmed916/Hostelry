import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import { PhoneInput } from '../../components/ui/inputs';
import { collectErrors, formatPhone, normalizePhone, validatePhone, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { saveOwner } from '../../lib/settings';
import { forgetBrand } from '../../lib/receipts';

// Owner name, hostel name and phone, in a popup (shared with the Expo app).
export default function EditProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { hostel } = useAuth();
  const { ownerName, hostelName, phone } = useOwnerProfile();
  const [form, setForm] = useState({ name: '', hostelName: '', phone: '' });
  const [errors, setErrors] = useState<Partial<Record<'name' | 'hostelName' | 'phone', string>>>({});

  useEffect(() => {
    if (open) {
      setForm({ name: ownerName, hostelName, phone: formatPhone(phone) });
      setErrors({});
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: () => saveOwner(hostel!.id, { name: form.name.trim(), hostelName: form.hostelName.trim(), phone: normalizePhone(form.phone) }),
    onSuccess: async () => {
      forgetBrand();
      await qc.invalidateQueries({ queryKey: ['owner-profile', hostel!.id] });
      qc.invalidateQueries({ queryKey: ['brand'] });
      onClose();
    },
    meta: { successMessage: t('profile.saved') },
  });

  const submit = () => {
    const errs = collectErrors({
      name: validateRequired(form.name, t('profile.ownerName')),
      hostelName: validateRequired(form.hostelName, t('profile.hostelName')),
      phone: validatePhone(form.phone, { required: true }),
    });
    setErrors(errs);
    if (!Object.keys(errs).length) save.mutate();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('profile.edit')}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label={t('profile.ownerName')} error={errors.name}>
          <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={t('profile.hostelName')} error={errors.hostelName}>
          <input className={inputCls(errors.hostelName)} value={form.hostelName} onChange={(e) => setForm({ ...form, hostelName: e.target.value })} />
        </Field>
        <Field label={t('profile.contactNumber')} error={errors.phone}>
          <PhoneInput value={form.phone} error={errors.phone} onChange={(p) => setForm({ ...form, phone: p })} />
        </Field>
        <button type="submit" disabled={save.isPending} className="w-full mt-2 py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-60">
          {save.isPending ? t('common.saving') : t('common.save')}
        </button>
      </form>
    </Modal>
  );
}
