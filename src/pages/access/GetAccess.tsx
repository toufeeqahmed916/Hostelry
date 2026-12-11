import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import BrandMark from '../../components/brand/BrandMark';
import { PhoneInput } from '../../components/ui/inputs';
import { friendlyError } from '../../components/ui/toast';
import { clearDraft, loadDraft, useDraft } from '../../hooks/useDraft';
import { getPlans, getPlatformSettings, submitAccessRequest } from '../../lib/access';
import { amountFor, EMAIL_RE } from '../../domain/access';
import { normalizePhone, validatePhone } from '../../domain/validation';
import { formatPKR } from '../../utils/format';
import { buildWhatsAppLink } from '../../utils/whatsapp';
import AccessShell, { IconInput, WhatsAppIcon } from './AccessShell';
import PlanCard from './PlanCard';
import PaymentProof, { accountsFor, type ProofValue } from './PaymentProof';
import AccessDone from './AccessDone';

const DRAFT = 'get-access';
const MAX_FILE = 5 * 1024 * 1024;
const EMPTY = { ownerName: '', whatsapp: '', email: '', city: '', hostel: '' };
type Form = typeof EMPTY;
type Errors = Partial<Record<keyof Form | 'method' | 'file', string | null>>;
const STEPS = ['plan', 'you', 'pay'] as const;

const clean = (e: Errors): Errors => Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as Errors;

// "Get access": 3 short screens instead of one long form.
//   1. the plan (pay once, use forever)   2. you and your hostel   3. pay + proof
// No login is made here: Hostelry checks the payment and approves in /admin.
export default function GetAccess() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Form>(() => ({ ...EMPTY, ...(loadDraft<Form>(DRAFT) ?? {}) }));
  const [proof, setProof] = useState<ProofValue>({ method: '', tid: '', file: null });
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const plans = useQuery({ queryKey: ['plans'], queryFn: getPlans, staleTime: 10 * 60_000 });
  const accounts = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings, staleTime: 10 * 60_000 });
  useDraft(DRAFT, f, !done);
  const plan = plans.data?.[0];
  const amount = amountFor(plan, 1);
  const whatsapp = accounts.data?.salesWhatsapp ?? null;
  const set = (k: keyof Form, v: string) => setF((x) => ({ ...x, [k]: v }));

  const go = (n: number) => {
    setErrors({});
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const checkYou = (): Errors =>
    clean({
      ownerName: f.ownerName.trim().length < 2 ? t('access.errors.name') : null,
      whatsapp: validatePhone(f.whatsapp, { required: true }),
      email: EMAIL_RE.test(f.email.trim()) ? null : t('access.errors.email'),
      city: f.city.trim().length < 2 ? t('access.errors.city') : null,
      hostel: f.hostel.trim().length < 2 ? t('access.errors.hostels') : null,
    });

  const checkPay = (): Errors =>
    clean({
      method: accountsFor(accounts.data).length && !proof.method ? t('access.errors.method') : null,
      file: !proof.file ? t('access.errors.file') : proof.file.type === 'application/pdf' && proof.file.size > MAX_FILE ? t('access.errors.fileBig') : null,
    });

  const next = async () => {
    if (STEPS[step] === 'plan') return go(1);
    if (STEPS[step] === 'you') {
      const e = checkYou();
      setErrors(e);
      if (!Object.keys(e).length) go(2);
      return;
    }
    const e = checkPay();
    setErrors(e);
    if (Object.keys(e).length) return;
    setSending(true);
    setSendError(null);
    try {
      await submitAccessRequest({
        ownerName: f.ownerName,
        hostelNames: [f.hostel.trim().replace(/\s+/g, ' ')],
        city: f.city,
        whatsapp: normalizePhone(f.whatsapp),
        email: f.email,
        beds: null,
        plan: plan?.id ?? 'lifetime',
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
      });
      clearDraft(DRAFT);
      setDone(true);
    } catch (err) {
      const m = err instanceof Error ? err.message : '';
      setSendError(m.includes('TOO_MANY') ? t('access.errors.tooMany') : friendlyError(err));
    } finally {
      setSending(false);
    }
  };

  if (done) return <AccessDone whatsapp={whatsapp} />;

  const key = STEPS[step];
  const cta = key === 'plan' ? t('access.getLifetime') : key === 'you' ? t('common.next') : sending ? t('access.sending') : t('access.sendAmount', { amount: formatPKR(amount) });

  return (
    <AccessShell
      onBack={() => (step === 0 ? navigate('/login') : go(step - 1))}
      step={step}
      steps={STEPS.length}
      whatsapp={whatsapp}
      footer={
        <>
          {sendError && <p role="alert" className="text-body-sm text-error bg-error-container/60 px-3 py-2 rounded-xl mb-2">{sendError}</p>}
          <button
            onClick={next}
            disabled={sending || (key === 'plan' && !plan && plans.isLoading)}
            className="w-full h-14 rounded-full bg-primary text-on-primary font-bold text-body-lg shadow-lg active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {cta}
          </button>
          {key === 'plan' && whatsapp && (
            <a
              href={buildWhatsAppLink(whatsapp, t('access.whatsappMessage')) ?? '#'}
              target="_blank"
              rel="noreferrer"
              className="mt-2 w-full h-12 rounded-full bg-[#25D366] text-white font-bold text-body-md flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <WhatsAppIcon />
              {t('access.getOnWhatsapp')}
            </a>
          )}
          {key === 'plan' && <p className="text-center text-xs text-on-surface-variant mt-2">{t('access.noMonthly')}</p>}
        </>
      }
    >
      <div key={key} className="animate-[fadeUp_.3s_ease-out]">
        {key === 'plan' && (
          <>
            <div className="flex flex-col items-center text-center pt-2 pb-5">
              <BrandMark className="w-12 h-12" />
              <h1 className="font-headline-md text-headline-md mt-3 leading-tight">{t('access.title')}</h1>
              <p className="text-body-sm text-on-surface-variant mt-1.5 max-w-xs">{t('access.subtitle')}</p>
            </div>
            {plans.isError ? <p className="text-body-sm text-error text-center">{t('admin.loadFailed')}</p> : <PlanCard plan={plan} loading={plans.isLoading} />}
          </>
        )}

        {key === 'you' && (
          <>
            <h1 className="font-headline-sm text-headline-sm mt-2">{t('access.aboutYou')}</h1>
            <p className="text-body-sm text-on-surface-variant mt-1 mb-5">{t('access.aboutYouHint')}</p>
            <IconInput icon="person" label={t('access.ownerName')} autoComplete="name" value={f.ownerName} error={errors.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
            <IconInput icon="apartment" label={t('access.hostelName')} value={f.hostel} error={errors.hostel} onChange={(e) => set('hostel', e.target.value)} placeholder={t('access.hostelPlaceholder')} />
            <IconInput icon="chat" label={t('access.whatsapp')} hint={t('access.whatsappHint')} error={errors.whatsapp}>
              <PhoneInput value={f.whatsapp} onChange={(v) => set('whatsapp', v)} className="flex-1 min-w-0 bg-transparent outline-none text-body-md" />
            </IconInput>
            <IconInput icon="mail" label={t('access.email')} hint={t('access.emailHint')} type="email" dir="ltr" autoComplete="email" value={f.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
            <IconInput icon="location_on" label={t('access.city')} autoComplete="address-level2" value={f.city} error={errors.city} onChange={(e) => set('city', e.target.value)} />
          </>
        )}

        {key === 'pay' && (
          <>
            <h1 className="font-headline-sm text-headline-sm mt-2">{t('access.payment')}</h1>
            <div className="mt-3 mb-5 rounded-2xl bg-surface-card custom-shadow p-4 flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-white flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-body-sm">{t('access.planName', { name: plan?.name ?? 'Lifetime' })}</span>
                <span className="block text-xs text-on-surface-variant truncate">{f.hostel}</span>
              </span>
              <span className="font-extrabold text-body-lg">{formatPKR(amount)}</span>
            </div>
            <PaymentProof accounts={accounts.data} value={proof} onChange={setProof} errors={{ method: errors.method, file: errors.file }} />
          </>
        )}
      </div>
    </AccessShell>
  );
}
