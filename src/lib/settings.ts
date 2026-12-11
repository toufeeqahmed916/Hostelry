import { supabase } from './supabase';
import { throwIfError } from './errors';
import type { Hostel } from '../types';

// ---------- Hostel row (account record used for activation) ----------
export const getHostelForUser = async (userId: string): Promise<Hostel | null> => {
  const { data, error } = await supabase.from('hostels').select('*').eq('id', userId).maybeSingle();
  throwIfError(error);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    ownerName: data.owner_name,
    phone: data.phone,
    status: data.status,
    createdAt: data.created_at,
    organizationId: data.organization_id ?? null,
  };
};

export const updateHostel = async (hostelId: string, fields: { name?: string; ownerName?: string; phone?: string }) => {
  const payload: Record<string, unknown> = {};
  if (fields.name !== undefined) payload.name = fields.name;
  if (fields.ownerName !== undefined) payload.owner_name = fields.ownerName;
  if (fields.phone !== undefined) payload.phone = fields.phone;
  const { error } = await supabase.from('hostels').update(payload).eq('id', hostelId);
  throwIfError(error);
};

// ---------- App settings (key/value store shared with the Expo app) ----------
// Editing the profile here also shows in the phone app, and vice versa.
export const saveSetting = async (hostelId: string, key: string, value: string) => {
  const { error } = await supabase.from('app_settings').upsert({ hostel_id: hostelId, key, value }, { onConflict: 'hostel_id,key' });
  throwIfError(error);
};

export const getSetting = async (hostelId: string, key: string): Promise<string | null> => {
  const { data, error } = await supabase.from('app_settings').select('value').eq('hostel_id', hostelId).eq('key', key).maybeSingle();
  throwIfError(error);
  return data?.value ?? null;
};

export const saveOwner = async (hostelId: string, owner: { name: string; hostelName: string; phone: string }) => {
  const oldName = await getSetting(hostelId, 'hostelName').catch(() => null);
  await saveSetting(hostelId, 'ownerName', owner.name);
  await saveSetting(hostelId, 'hostelName', owner.hostelName);
  await syncDisplayName(hostelId, owner.hostelName, oldName).catch(() => undefined);
  await saveSetting(hostelId, 'ownerPhone', owner.phone);
  await saveSetting(hostelId, 'onboardingDone', 'true');
};

// Receipts, the vacancy card and the login page use the organization's display
// name. Keep it the same as the hostel name in the profile, unless it was set to
// something else on purpose (Branding settings or /admin).
const syncDisplayName = async (hostelId: string, newName: string, oldName: string | null) => {
  const name = newName.trim();
  if (!name) return;
  const { data: h } = await supabase.from('hostels').select('organization_id').eq('id', hostelId).maybeSingle();
  const orgId = h?.organization_id;
  if (!orgId || orgId !== hostelId) return; // only the owner's main hostel names the organization
  const { data: o } = await supabase.from('organizations').select('name, display_name').eq('id', orgId).maybeSingle();
  if (!o) return;
  const current = (o.display_name ?? '').trim();
  if (current && current !== o.name && current !== (oldName ?? '').trim()) return; // custom brand name: leave it
  await supabase.from('organizations').update({ display_name: name, updated_at: new Date().toISOString() }).eq('id', orgId);
};

export const getOwner = async (hostelId: string): Promise<{ name: string; hostelName: string; phone: string } | null> => {
  const done = await getSetting(hostelId, 'onboardingDone');
  if (!done) return null;
  return {
    name: (await getSetting(hostelId, 'ownerName')) ?? '',
    hostelName: (await getSetting(hostelId, 'hostelName')) ?? '',
    phone: (await getSetting(hostelId, 'ownerPhone')) ?? '',
  };
};

export const isOnboardingDone = async (hostelId: string): Promise<boolean> =>
  (await getSetting(hostelId, 'onboardingDone')) === 'true';
