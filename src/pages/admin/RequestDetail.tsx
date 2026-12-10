import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { inputCls } from '../../components/ui/Field';
import { friendlyError, toast } from '../../components/ui/toast';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { getPlatformSettings } from '../../lib/access';
import { approveRenewal, approveRequest, logoLink, proofLink, rejectRequest, type AccessRequest, type Approved } from '../../lib/admin';
import { formatPhone } from '../../domain/validation';
import { formatDate, formatPKR } from '../../utils/format';

const APPROVE_ERRORS = ['email_taken', 'function_missing', 'not_allowed', 'already_done', 'not_signed_in'];

// Link the new owner opens: their own /h/ link on the live site if known.
export const ownerLink = (appUrl: string | null, slug: string | null) => {
  const base = (appUrl || window.location.origin).replace(/\/+$/, '');
  return slug ? `${base}/h/${slug}` : `${base}/login`;
};

export default function RequestDetail({ request: r, onClose }: { request: AccessRequest | null; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [approved, setApproved] = useState<Approved | null>(null);
  const settings = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings, staleTime: 10 * 60_000 });

  useEffect(() => {
    setRejecting(false);
    setReason('');
    setApproved(null);
  }, [r?.id]);

  if (!r) return null;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-requests'] });
    qc.invalidateQueries({ queryKey: ['admin-orgs'] });
  };

  const openProof = async () => {
    if (!r.proofPath) return;
    const win = window.open('', '_blank'); // open now so the phone does not block it
    try {
      const url = await proofLink(r.proofPath);
      if (win) win.location.href = url;
      else window.location.href = url;
    } catch (e) {
      win?.close();
      toast.error(friendlyError(e));
    }
  };

  const approve = async () => {
    const ok = await confirm({
      title: r.kind === 'renewal' ? t('admin.approveRenewalTitle') : t('admin.approveTitle'),
      message: r.kind === 'renewal' ? t('admin.approveRenewalMessage', { months: r.months }) : t('admin.approveMessage', { email: r.email }),
      confirmLabel: t('admin.approve'),
    });
    if (!ok) return;
    setBusy(true);
    try {
      if (r.kind === 'renewal') {
        const until = await approveRenewal(r.id);
        toast.success(t('admin.renewedUntil', { date: formatDate(until) }));
        refresh();
        onClose();
      } else {
        setApproved(await approveRequest(r.id));
        refresh();
      }
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      toast.error(APPROVE_ERRORS.includes(code) ? t(`admin.approveErrors.${code}`) : friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    setBusy(true);
    try {
      await rejectRequest(r.id, reason);
      toast.success(t('admin.rejected'));
      refresh();
      onClose();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (approved) {
    const link = ownerLink(settings.data?.appUrl ?? null, approved.slug);
    const message = t('admin.welcomeMessage', { name: approved.ownerName, hostel: approved.hostelName, link, email: approved.email, password: approved.password });
    return (
      <Modal open onClose={onClose} title={t('admin.approvedTitle')}>
        <p className="text-body-sm text-on-surface-variant mb-3">{t('admin.approvedHint')}</p>
        <dl className="bg-surface-container-low rounded-xl p-3 text-body-sm space-y-1 mb-3" dir="ltr">
          <div><dt className="inline text-on-surface-variant">Link: </dt><dd className="inline font-mono break-all">{link}</dd></div>
          <div><dt className="inline text-on-surface-variant">Email: </dt><dd className="inline font-mono">{approved.email}</dd></div>
          <div><dt className="inline text-on-surface-variant">Password: </dt><dd className="inline font-mono">{approved.password}</dd></div>
        </dl>
        <a
          href={`https://wa.me/${approved.whatsapp}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="w-full py-3.5 rounded-full bg-success-green text-white font-bold flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined">chat</span>
          {t('admin.sendWhatsApp')}
        </a>
      </Modal>
    );
  }

  const row = (label: string, value: React.ReactNode) =>
    value ? (
      <div className="flex gap-3 py-1.5 border-b border-border-subtle last:border-0">
        <dt className="w-32 shrink-0 text-on-surface-variant">{label}</dt>
        <dd className="flex-1 min-w-0 break-words">{value}</dd>
      </div>
    ) : null;

  return (
    <Modal open onClose={onClose} title={r.hostelNames[0]}>
      <dl className="text-body-sm mb-md">
        {row(t('admin.kind'), r.kind === 'renewal' ? t('admin.renewal') : t('admin.newClient'))}
        {row(t('access.ownerName'), r.ownerName)}
        {row(t('access.whatsapp'), <a className="text-primary" href={`https://wa.me/${r.whatsapp}`} target="_blank" rel="noreferrer">{formatPhone(r.whatsapp)}</a>)}
        {row(t('access.email'), <span dir="ltr">{r.email}</span>)}
        {row(t('access.city'), r.city)}
        {r.hostelNames.length > 1 && row(t('access.hostelNames'), r.hostelNames.join(', '))}
        {row(t('access.beds'), r.beds)}
        {row(t('access.plan'), r.plan && `${r.plan} · ${t('access.monthsCount', { count: r.months })}`)}
        {row(t('common.amount'), r.amount != null && formatPKR(r.amount))}
        {row(t('access.payWith'), r.paymentMethod)}
        {row(t('access.tid'), r.transactionId && <span className="font-mono" dir="ltr">{r.transactionId}</span>)}
        {row(t('access.appLink'), r.wantedSlug && <span dir="ltr">/h/{r.wantedSlug}</span>)}
        {row(t('access.tenantContact'), r.tenantContact && formatPhone(r.tenantContact))}
        {row(t('brand.address'), r.address)}
        {row(t('brand.color'), r.brandColor && <span className="inline-flex items-center gap-2"><span className="w-4 h-4 rounded-full" style={{ background: r.brandColor }} />{r.brandColor}</span>)}
        {row(t('access.logo'), r.logoPath && <img src={logoLink(r.logoPath)} alt="" className="w-14 h-14 rounded-xl object-cover border border-border-subtle" />)}
        {row(t('admin.sent'), formatDate(r.createdAt))}
        {row(t('admin.reason'), r.rejectReason)}
      </dl>

      {r.proofPath && (
        <button onClick={openProof} className="w-full mb-3 py-3 rounded-full bg-surface-container font-semibold flex items-center justify-center gap-2">
          <span className="material-symbols-outlined">receipt_long</span>
          {t('admin.viewProof')}
        </button>
      )}

      {r.status === 'pending' && !rejecting && (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setRejecting(true)} disabled={busy} className="py-3 rounded-full border border-error text-error font-semibold">
            {t('admin.reject')}
          </button>
          <button onClick={approve} disabled={busy} className="py-3 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60">
            {busy ? t('common.saving') : t('admin.approve')}
          </button>
        </div>
      )}
      {rejecting && (
        <div>
          <label className="block text-body-sm mb-1">{t('admin.rejectReason')}</label>
          <textarea rows={2} maxLength={300} className={inputCls()} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button onClick={() => setRejecting(false)} className="py-3 rounded-full bg-surface-container font-semibold">{t('common.cancel')}</button>
            <button onClick={reject} disabled={busy} className="py-3 rounded-full bg-error text-on-error font-bold disabled:opacity-60">{t('admin.reject')}</button>
          </div>
          <a
            href={`https://wa.me/${r.whatsapp}?text=${encodeURIComponent(t('admin.rejectMessage', { name: r.ownerName, reason: reason || '-' }))}`}
            target="_blank"
            rel="noreferrer"
            className="block text-center text-body-sm text-primary mt-2"
          >
            {t('admin.tellOnWhatsApp')}
          </a>
        </div>
      )}
    </Modal>
  );
}
