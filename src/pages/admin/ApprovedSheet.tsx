import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { getPlatformSettings } from '../../lib/access';
import type { Approved } from '../../lib/admin';

export const APPROVE_ERRORS = ['email_taken', 'function_missing', 'not_allowed', 'already_done', 'not_signed_in'];

// Link the new owner opens: their own /h/ link on the live site if known.
export const ownerLink = (appUrl: string | null, slug: string | null) => {
  const base = (appUrl || window.location.origin).replace(/\/+$/, '');
  return slug ? `${base}/h/${slug}` : `${base}/login`;
};

// After a new client is made (approved request, or added by the admin):
// their link, email and temporary password, and one tap to WhatsApp them.
export default function ApprovedSheet({ approved, onClose }: { approved: Approved; onClose: () => void }) {
  const { t } = useTranslation();
  const settings = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings, staleTime: 10 * 60_000 });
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
