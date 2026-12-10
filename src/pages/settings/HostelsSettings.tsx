import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import { addHostel, updateHostelDetails } from '../../lib/hostels';
import type { Hostel } from '../../types';

// "Your hostels": add another hostel under the same login, rename one.
// Each hostel has its own rooms, tenants, staff and expenses.
export default function HostelsSettings() {
  const { t } = useTranslation();
  const { hostels, refreshHostel, switchHostel } = useAuth();
  const [editing, setEditing] = useState<Hostel | 'new' | null>(null);
  const [f, setF] = useState({ name: '', city: '', address: '' });
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      if (editing === 'new') return addHostel(f.name.trim(), f.city, f.address);
      await updateHostelDetails((editing as Hostel).id, f);
      return null;
    },
    onSuccess: async (newId) => {
      await refreshHostel();
      if (newId) switchHostel(newId);
      setEditing(null);
    },
    meta: { successMessage: t('hostels.saved') },
  });

  const open = (h: Hostel | 'new') => {
    setEditing(h);
    setError(null);
    setF(h === 'new' ? { name: '', city: '', address: '' } : { name: h.name, city: h.city ?? '', address: h.address ?? '' });
  };
  const submit = () => {
    if (f.name.trim().length < 2) return setError(t('hostels.nameNeeded'));
    save.mutate();
  };

  return (
    <div>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('hostels.title')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow p-md">
        <p className="text-xs text-on-surface-variant mb-3">{t('hostels.hint')}</p>
        <ul className="divide-y divide-border-subtle mb-3">
          {hostels.map((h) => (
            <li key={h.id} className="py-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 18 }}>apartment</span>
              <span className="flex-1 min-w-0">
                <span className="block text-body-sm font-semibold truncate">{h.name}</span>
                <span className="block text-xs text-on-surface-variant truncate">{[h.city, h.isPrimary && t('hostels.main')].filter(Boolean).join(' · ')}</span>
              </span>
              <button onClick={() => open(h)} aria-label={t('common.edit')} className="p-1.5 rounded-full hover:bg-surface-container">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
              </button>
            </li>
          ))}
        </ul>
        <button onClick={() => open('new')} className="w-full py-2.5 rounded-full bg-surface-container text-body-sm font-semibold flex items-center justify-center gap-1.5">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('hostels.add')}
        </button>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? t('hostels.add') : t('hostels.edit')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t('hostels.name')} error={error}>
            <input autoFocus className={inputCls(error)} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('hostels.namePlaceholder')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('hostels.city')}>
              <input className={inputCls()} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
            </Field>
            <Field label={t('brand.address')}>
              <input className={inputCls()} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
            </Field>
          </div>
          <button type="submit" disabled={save.isPending} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-50 mt-2">
            {save.isPending ? t('common.saving') : t('common.save')}
          </button>
        </form>
      </Modal>
    </div>
  );
}
