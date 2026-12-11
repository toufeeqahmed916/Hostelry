import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Field, inputCls } from '../../../components/ui/Field';
import { PhoneInput } from '../../../components/ui/inputs';
import { useAuth } from '../../../contexts/AuthContext';
import { collectErrors, formatPhone, normalizePhone, validatePhone } from '../../../domain/validation';
import { updateStudentProfile } from '../../../lib/tenants';
import { removeTenantDoc, uploadTenantDoc, type TenantDocKind } from '../../../lib/tenantDocs';
import type { Student, StudentProfile } from '../../../types';
import { useDocUrl } from './TenantProfileCard';

const PHOTO_FIELD: Record<TenantDocKind, 'photoPath' | 'cnicFrontPath' | 'cnicBackPath'> = {
  photo: 'photoPath',
  'cnic-front': 'cnicFrontPath',
  'cnic-back': 'cnicBackPath',
};

function PhotoPicker({ kind, path, label, file, onPick }: { kind: TenantDocKind; path?: string | null; label: string; file: File | null; onPick: (f: File | null) => void }) {
  const saved = useDocUrl(path);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = preview ?? saved;
  return (
    <label className="block cursor-pointer">
      <div className={`${kind === 'photo' ? 'aspect-square rounded-full' : 'aspect-[1.6] rounded-lg'} bg-surface-container overflow-hidden flex items-center justify-center border border-dashed border-outline-variant`}>
        {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : <span className="material-symbols-outlined text-on-surface-variant">add_a_photo</span>}
      </div>
      <p className="text-[11px] text-on-surface-variant mt-1 text-center">{label}</p>
      <input type="file" accept="image/*" capture={kind === 'photo' ? 'user' : 'environment'} className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
    </label>
  );
}

const fromStudent = (s: Student) => ({
  fatherName: s.fatherName ?? '',
  guardianPhone: s.guardianPhone ? formatPhone(s.guardianPhone) : '',
  institute: s.institute ?? '',
  homeAddress: s.homeAddress ?? '',
  emergencyName: s.emergencyName ?? '',
  emergencyPhone: s.emergencyPhone ? formatPhone(s.emergencyPhone) : '',
});

export default function TenantProfileSheet({ open, onClose, student }: { open: boolean; onClose: () => void; student: Student }) {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState(fromStudent(student));
  const [files, setFiles] = useState<Partial<Record<TenantDocKind, File | null>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setF(fromStudent(student));
      setFiles({});
      setErrors({});
    }
  }, [open, student]);

  const save = useMutation({
    mutationFn: async () => {
      const patch: Partial<StudentProfile> = {
        fatherName: f.fatherName,
        guardianPhone: normalizePhone(f.guardianPhone) || null,
        institute: f.institute,
        homeAddress: f.homeAddress,
        emergencyName: f.emergencyName,
        emergencyPhone: normalizePhone(f.emergencyPhone) || null,
      };
      const old: string[] = [];
      for (const [kind, file] of Object.entries(files) as [TenantDocKind, File | null][]) {
        if (!file) continue;
        patch[PHOTO_FIELD[kind]] = await uploadTenantDoc(hostel?.organizationId, student.id, kind, file);
        const prev = student[PHOTO_FIELD[kind]];
        if (prev) old.push(prev);
      }
      await updateStudentProfile(student.id, patch);
      await Promise.all(old.map((p) => removeTenantDoc(p).catch(() => undefined)));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students', hostel?.id] });
      onClose();
    },
    meta: { successMessage: t('profile.saved') },
  });

  const submit = () => {
    const e = collectErrors({ guardianPhone: validatePhone(f.guardianPhone), emergencyPhone: validatePhone(f.emergencyPhone) });
    setErrors(e as Record<string, string>);
    if (Object.keys(e).length === 0) save.mutate();
  };

  const pick = (kind: TenantDocKind) => (file: File | null) => setFiles((old) => ({ ...old, [kind]: file }));
  const text = (key: keyof typeof f, label: string, placeholder?: string) => (
    <Field label={label}>
      <input className={inputCls()} value={f[key]} placeholder={placeholder} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
    </Field>
  );

  return (
    <Modal open={open} onClose={onClose} title={t('profile.editTitle', { name: student.name })}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="grid grid-cols-[88px_1fr_1fr] gap-3 items-start mb-4">
          <PhotoPicker kind="photo" path={student.photoPath} label={t('profile.photo')} file={files.photo ?? null} onPick={pick('photo')} />
          <PhotoPicker kind="cnic-front" path={student.cnicFrontPath} label={t('profile.cnicFront')} file={files['cnic-front'] ?? null} onPick={pick('cnic-front')} />
          <PhotoPicker kind="cnic-back" path={student.cnicBackPath} label={t('profile.cnicBack')} file={files['cnic-back'] ?? null} onPick={pick('cnic-back')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {text('fatherName', t('profile.fatherName'))}
          <Field label={`${t('profile.guardianPhone')} (${t('common.optional')})`} error={errors.guardianPhone}>
            <PhoneInput value={f.guardianPhone} error={errors.guardianPhone} onChange={(guardianPhone) => setF({ ...f, guardianPhone })} />
          </Field>
        </div>
        {text('institute', t('profile.institute'), t('profile.institutePlaceholder'))}
        {text('homeAddress', t('profile.homeAddress'))}
        <div className="grid grid-cols-2 gap-3">
          {text('emergencyName', t('profile.emergencyName'))}
          <Field label={t('profile.emergencyPhone')} error={errors.emergencyPhone}>
            <PhoneInput value={f.emergencyPhone} error={errors.emergencyPhone} onChange={(emergencyPhone) => setF({ ...f, emergencyPhone })} />
          </Field>
        </div>
        <button type="submit" disabled={save.isPending} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-50 mt-2">
          {save.isPending ? t('common.saving') : t('common.saveChanges')}
        </button>
      </form>
    </Modal>
  );
}
