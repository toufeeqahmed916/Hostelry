import { supabase } from './supabase';
import { UserError } from './errors';
import i18n from '../i18n';
import { compressImage } from '../utils/image';

// Tenant photo and CNIC pictures, in the private tenant-docs bucket under
// {organizationId}/students/{studentId}/. Only the hostel's own login can
// open them, through short-lived links.

export type TenantDocKind = 'photo' | 'cnic-front' | 'cnic-back';

export const uploadTenantDoc = async (
  organizationId: string | null | undefined,
  studentId: string,
  kind: TenantDocKind,
  file: File
): Promise<string> => {
  if (!organizationId) throw new UserError(i18n.t('profile.needsUpdate'));
  const small = await compressImage(file, kind === 'photo' ? 800 : 1600);
  const path = `${organizationId}/students/${studentId}/${kind}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('tenant-docs').upload(path, small, { contentType: small.type, upsert: false });
  if (error) throw new UserError(i18n.t('profile.uploadFailed'));
  return path;
};

export const removeTenantDoc = async (path: string) => {
  await supabase.storage.from('tenant-docs').remove([path]);
};

export const tenantDocUrl = async (path: string): Promise<string | null> => {
  const { data, error } = await supabase.storage.from('tenant-docs').createSignedUrl(path, 3600);
  return error ? null : data?.signedUrl ?? null;
};
