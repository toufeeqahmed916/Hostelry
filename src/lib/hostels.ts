import { supabase } from './supabase';
import i18n from '../i18n';
import { isMissingInDatabase, throwIfError, UserError } from './errors';
import type { Hostel } from '../types';

// More than one hostel under the same login (migration 0011 + 0012).

// Hostels this login can open, own account first. Empty before 0011.
export const getMyHostels = async (): Promise<Hostel[]> => {
  const { data, error } = await supabase.rpc('my_hostels');
  if (error && isMissingInDatabase(error)) return [];
  throwIfError(error);
  return ((data ?? []) as any[]).map((h) => ({
    id: h.id,
    name: h.name,
    ownerName: '',
    phone: '',
    status: h.status,
    createdAt: '',
    organizationId: h.organization_id ?? null,
    city: h.city ?? null,
    address: h.address ?? null,
    isPrimary: !!h.is_primary,
  }));
};

export const addHostel = async (name: string, city: string, address: string): Promise<string> => {
  const { data, error } = await supabase.rpc('add_hostel', { p_name: name, p_city: city, p_address: address });
  if (error) {
    if (isMissingInDatabase(error)) throw new UserError(i18n.t('hostels.needsUpdate'));
    // 23503: the hostels -> logins link is still there (0012 not run)
    if ((error as { code?: string }).code === '23503') throw new UserError(i18n.t('hostels.needsUpdate12'));
    if ((error as { hint?: string }).hint === 'limit') throw new UserError(i18n.t('hostels.limit'));
    if ((error as { hint?: string }).hint === 'plan_hostels') throw new UserError(i18n.t('errors.planHostels'));
  }
  throwIfError(error);
  return data as string;
};

export const updateHostelDetails = async (id: string, f: { name: string; city: string; address: string }) => {
  const { error } = await supabase
    .from('hostels')
    .update({ name: f.name.trim(), city: f.city.trim() || null, address: f.address.trim() || null })
    .eq('id', id);
  throwIfError(error);
};
