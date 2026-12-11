import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import { MoneyInput, PhoneInput } from '../../components/ui/inputs';
import { friendlyError, toast } from '../../components/ui/toast';
import { getPlans } from '../../lib/access';
import { addClientYourself, type Approved, type ManualClient } from '../../lib/admin';
import { EMAIL_RE } from '../../domain/access';
import { normalizePhone, validatePhone } from '../../domain/validation';
import ApprovedSheet, { APPROVE_ERRORS } from './ApprovedSheet';

const METHODS: ManualClient['paidVia'][] = ['cash', 'jazzcash', 'easypaisa', 'bank', 'raast'];
const METHOD_LABEL: Record<ManualClient['paidVia'], string> = { cash: '', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', bank: '', raast: 'Raast' };
const EMPTY = { ownerName: '', hostelName: '', city: '', whatsapp: '', email: '', reference: '' };
type Errors = Partial<Record<keyof typeof EMPTY, string | null>>;

// Admin makes a client directly: for owners who ask on WhatsApp and pay you there.
export default function AddClientModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plans = useQuery({ queryKey: ['plans'], queryFn: getPlans, staleTime: 10 * 60_000 });
  const [f, setF] = useState(EMPTY);
  const [plan, setPlan] = useState('');
  const [amount, setAmount] = useState(0);
  const [paidVia, setPaidVia] = useState<ManualClient['paidVia']>('cash');
  const [proof, setProof] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState<Approved | null>(null);

  useEffect(() => {
    const first = plans.data?.[0];
    if (open && first && !plan) {
      setPlan(first.id);
      setAmount(first.price);
    }
  }, [open, plans.data, plan]);

  const close = () => {
    setF(EMPTY);
    setProof(null);
    setErrors({});
    setApproved(null);
    setPlan('');
    onClose();
  };

  if (approved) return <ApprovedSheet approved={approved} onClose={close} />;

  const set = (k: keyof typeof EMPTY, v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    const e: Errors = {
      ownerName: f.ownerName.trim().length < 2 ? t('access.errors.name') : null,
      hostelName: f.hostelName.trim().length < 2 ? t('access.errors.hostels') : null,
      city: f.city.trim().length < 2 ? t('access.errors.city') : null,
      whatsapp: validatePhone(f.whatsapp, { required: true }),
      email: EMAIL_RE.test(f.email.trim()) ? null : t('access.errors.email'),
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setBusy(true);
    try {
      const result = await addClientYourself({ ...f, whatsapp: normalizePhone(f.whatsapp), plan: plan || 'lifetime', amount, paidVia, proof });
      qc.invalidateQueries({ queryKey: ['admin-orgs'] });
      qc.invalidateQueries({ queryKey: ['admin-requests'] });
      setApproved(result);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code.includes('TOO_MANY')) toast.error(t('access.errors.tooMany'));
      else toast.error(APPROVE_ERRORS.includes(code) ? t(`admin.approveErrors.${code}`) : friendlyError(err));
      // The request is saved even if approval failed: it waits in Requests.
      qc.invalidateQueries({ queryKey: ['admin-requests'] });
    } finally {
      setBusy(false);
    }
  };

  const chip = (on: boolean) =>
    `h-9 px-3.5 rounded-full text-body-sm font-semibold border ${on ? 'bg-on-surface text-surface border-on-surface' : 'bg-surface-card border-border-subtle text-on-surface-variant'}`;

  return (
    <Modal open={open} onClose={close} title={t('admin.addClient.title')}>
      <p className="text-body-sm text-on-surface-variant mb-3">{t('admin.addClient.hint')}</p>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="grid sm:grid-cols-2 gap-x-3">
          <Field label={t('admin.addClient.ownerName')} error={errors.ownerName}>
            <input className={inputCls(errors.ownerName)} value={f.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
          </Field>
          <Field label={t('access.hostelName')} error={errors.hostelName}>
            <input className={inputCls(errors.hostelName)} value={f.hostelName} onChange={(e) => set('hostelName', e.target.value)} />
          </Field>
          <Field label={t('access.whatsapp')} error={errors.whatsapp}>
            <PhoneInput value={f.whatsapp} error={errors.whatsapp} onChange={(v) => set('whatsapp', v)} />
          </Field>
          <Field label={t('access.email')} error={errors.email} hint={t('admin.addClient.emailHint')}>
            <input className={inputCls(errors.email)} type="email" dir="ltr" value={f.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label={t('access.city')} error={errors.city}>
            <input className={inputCls(errors.city)} value={f.city} onChange={(e) => set('city', e.target.value)} />
          </Field>
          <Field label={t('admin.addClient.amount')}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
        </div>

        {(plans.data?.length ?? 0) > 1 && (
          <div className="mb-3">
            <p className="font-label-md text-label-md text-on-surface-variant mb-1.5">{t('admin.addClient.plan')}</p>
            <div className="flex flex-wrap gap-2">
              {plans.data!.map((p) => (
                <button key={p.id} type="button" className={chip(plan === p.id)} onClick={() => { setPlan(p.id); setAmount(p.price); }}>{p.name}</button>
              ))}
            </div>
          </div>
        )}

        <div className="mb-3">
          <p className="font-label-md text-label-md text-on-surface-variant mb-1.5">{t('admin.addClient.paidVia')}</p>
          <div className="flex flex-wrap gap-2">
            {METHODS.map((m) => (
              <button key={m} type="button" className={chip(paidVia === m)} onClick={() => setPaidVia(m)}>
                {m === 'cash' ? t('admin.addClient.cash') : m === 'bank' ? t('admin.addClient.bank') : METHOD_LABEL[m]}
              </button>
            ))}
          </div>
        </div>

        <Field label={t('admin.addClient.reference')}>
          <input className={inputCls()} value={f.reference} maxLength={80} onChange={(e) => set('reference', e.target.value)} />
        </Field>
        <Field label={t('admin.addClient.proof')}>
          <input type="file" accept="image/*,application/pdf" className="block w-full text-body-sm" onChange={(e) => setProof(e.target.files?.[0] ?? null)} />
        </Field>

        <button type="submit" disabled={busy} className="mt-2 w-full py-3.5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60">
          {busy ? t('admin.addClient.making') : t('admin.addClient.create')}
        </button>
      </form>
    </Modal>
  );
}
