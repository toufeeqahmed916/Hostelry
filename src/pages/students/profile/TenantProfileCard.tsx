import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { formatPhone } from '../../../domain/validation';
import { tenantDocUrl } from '../../../lib/tenantDocs';
import type { Student } from '../../../types';
import TenantProfileSheet from './TenantProfileSheet';

// Short-lived link to a private picture (refreshed every 50 minutes).
export const useDocUrl = (path?: string | null) =>
  useQuery({ queryKey: ['tenant-doc', path], queryFn: () => tenantDocUrl(path!), enabled: !!path, staleTime: 50 * 60 * 1000 }).data ?? null;

export function TenantAvatar({ student, size = 'w-20 h-20 text-2xl' }: { student: Student; size?: string }) {
  const url = useDocUrl(student.photoPath);
  return url ? (
    <img src={url} alt="" className={`${size} rounded-full object-cover`} />
  ) : (
    <div className={`${size} rounded-full bg-on-surface text-surface flex items-center justify-center font-bold`}>
      {student.name[0]?.toUpperCase()}
    </div>
  );
}

function CnicThumb({ path, label }: { path?: string | null; label: string }) {
  const url = useDocUrl(path);
  if (!path) return null;
  return (
    <a href={url ?? undefined} target="_blank" rel="noreferrer" className="block">
      <div className="aspect-[1.6] rounded-lg bg-surface-container overflow-hidden">
        {url && <img src={url} alt={label} className="w-full h-full object-cover" />}
      </div>
      <p className="text-[11px] text-on-surface-variant mt-1">{label}</p>
    </a>
  );
}

// Personal details: father, guardian, institute, address, emergency contact, CNIC pictures.
export default function TenantProfileCard({ student }: { student: Student }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rows: [string, string | null | undefined][] = [
    [t('profile.fatherName'), student.fatherName],
    [t('profile.guardianPhone'), student.guardianPhone && formatPhone(student.guardianPhone)],
    [t('profile.institute'), student.institute],
    [t('profile.homeAddress'), student.homeAddress],
    [t('tenants.cnic'), student.cnic],
    [t('profile.emergency'), [student.emergencyName, student.emergencyPhone && formatPhone(student.emergencyPhone)].filter(Boolean).join(' · ')],
  ];
  const filled = rows.filter(([, v]) => !!v);

  return (
    <section className="bg-surface-card rounded-2xl p-md custom-shadow">
      <div className="flex items-center justify-between mb-2">
        <p className="font-headline-sm text-headline-sm">{t('profile.details')}</p>
        <button onClick={() => setOpen(true)} className="px-3 py-1.5 rounded-full bg-surface-container text-xs font-semibold">
          {filled.length ? t('common.edit') : t('profile.addDetails')}
        </button>
      </div>
      {filled.length === 0 && !student.cnicFrontPath ? (
        <p className="text-body-sm text-on-surface-variant">{t('profile.empty')}</p>
      ) : (
        <dl className="divide-y divide-border-subtle">
          {filled.map(([label, value]) => (
            <div key={label} className="py-2 flex justify-between gap-3 text-body-sm">
              <dt className="text-on-surface-variant">{label}</dt>
              <dd className="font-semibold text-end break-words min-w-0">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {(student.cnicFrontPath || student.cnicBackPath) && (
        <div className="grid grid-cols-2 gap-3 mt-3">
          <CnicThumb path={student.cnicFrontPath} label={t('profile.cnicFront')} />
          <CnicThumb path={student.cnicBackPath} label={t('profile.cnicBack')} />
        </div>
      )}
      <TenantProfileSheet open={open} onClose={() => setOpen(false)} student={student} />
    </section>
  );
}
