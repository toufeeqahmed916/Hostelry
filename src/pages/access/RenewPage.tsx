import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PhoneInput } from '../../components/ui/inputs';
import { friendlyError } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { getMyPlan, getPlans, getPlatformSettings, submitAccessRequest } from '../../lib/access';
import { amountFor } from '../../domain/access';
import { formatPhone, normalizePhone, validatePhone } from '../../domain/validation';
import { formatDate, formatPKR } from '../../utils/format';
import AccessShell, { IconInput } from './AccessShell';
import PlanCard from './PlanCard';
import PaymentProof, { accountsFor, type ProofValue } from './PaymentProof';
import AccessDone from './AccessDone';

// Renew / upgrade to lifetime: plan screen, then the same pay screen as Get access.
// Open even when the account is view only.
export default function RenewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { session, account, hostels } = useAuth();
  const myPlan = useQuery({ queryKey: ['my-plan'], queryFn: getMyPlan });
  const plans = useQuery({ queryKey: ['plans'], queryFn: getPlans, staleTime: 10 * 60_000 });
  const accounts = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings, staleTime: 10 * 60_000 });
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState(formatPhone(account?.phone));
  const [proof, setProof] = useState<ProofValue>({ method: '', tid: '', file: null });
  const [errors, setErrors] = useState<{ phone?: string | null; method?: string | null; file?: string | null }>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const plan = plans.data?.[0];
  const p = myPlan.data;
  const amount = amountFor(plan, 1);
  const whatsapp = accounts.data?.salesWhatsapp ?? null;

  const send = async () => {
    const e = {
      phone: validatePhone(phone, { required: true }),
      method: accountsFor(accounts.data).length && !proof.method ? t('access.errors.method') : null,
      file: proof.file ? null : t('access.errors.file'),
    };
    setErrors(e);
    if (e.phone || e.method || e.file || !p || !account || !plan) return;
    setSending(true);
    setSendError(null);
    try {
      const primary = hostels.find((h) => h.isPrimary) ?? hostels[0];
      await submitAccessRequest({
        ownerName: account.ownerName || account.name,
        hostelNames: [account.name],
        city: primary?.city && primary.city.length >= 2 ? primary.city : 'n/a',
        whatsapp: normalizePhone(phone),
        email: session?.user.email ?? 'owner@hostelry.app',
        beds: null,
        plan: plan.id,
        months: 1,
        amount,
        paymentMethod: (proof.method || 'jazzcash') as Exclude<ProofValue['method'], ''>,
        transactionId: proof.tid,
        wantedSlug: null,
        brandColor: null,
        address: null,
        tenantContact: null,
        logo: null,
        proof: proof.file!,
        renewalFor: p.organizationId,
      });
      qc.invalidateQueries({ queryKey: ['my-plan'] });
      setDone(true);
    } catch (err) {
      const m = err instanceof Error ? err.message : '';
      setSendError(m.includes('TOO_MANY') ? t('access.errors.tooMany') : friendlyError(err));
    } finally {
      setSending(false);
    }
  };

  if (done) return <AccessDone whatsapp={whatsapp} renewal />;

  return (
    <AccessShell
      onBack={() => (step === 0 ? navigate(-1) : setStep(0))}
      step={step}
      steps={2}
      whatsapp={whatsapp}
      footer={
        <>
          {sendError && <p role="alert" className="text-body-sm text-error bg-error-container/60 px-3 py-2 rounded-xl mb-2">{sendError}</p>}
          <button
            onClick={() => (step === 0 ? setStep(1) : send())}
            disabled={sending || !p || p.renewalPending}
            className="w-full h-14 rounded-full bg-primary text-on-primary font-bold text-body-lg shadow-lg active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {step === 0 ? t('access.getLifetime') : sending ? t('access.sending') : t('access.sendAmount', { amount: formatPKR(amount) })}
          </button>
        </>
      }
    >
      <div key={step} className="animate-[fadeUp_.3s_ease-out]">
        {step === 0 ? (
          <>
            <h1 className="font-headline-md text-headline-md mt-2">{t('renew.title')}</h1>
            {p && (
              <p className="text-body-sm text-on-surface-variant mt-1 mb-4">
                {t('renew.current', { plan: p.planName ?? '-' })}
                {p.expiresAt && <> · {t('renew.ends', { date: formatDate(p.expiresAt) })}</>}
              </p>
            )}
            {p?.renewalPending && <p className="mb-4 rounded-2xl bg-pending-amber/10 text-body-sm px-4 py-3">{t('renew.pending')}</p>}
            <PlanCard plan={plan} />
          </>
        ) : (
          <>
            <h1 className="font-headline-sm text-headline-sm mt-2 mb-4">{t('access.payment')}</h1>
            <PaymentProof accounts={accounts.data} value={proof} onChange={setProof} errors={errors} />
            <div className="mt-4">
              <IconInput icon="chat" label={t('access.whatsapp')} error={errors.phone}>
                <PhoneInput value={phone} onChange={setPhone} className="flex-1 min-w-0 bg-transparent outline-none text-body-md" />
              </IconInput>
            </div>
          </>
        )}
      </div>
    </AccessShell>
  );
}
