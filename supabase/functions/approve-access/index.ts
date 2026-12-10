// Supabase Edge Function: approve-access
// ------------------------------------------------------------
// Runs on Supabase's servers, never in the browser. It is the ONLY code that
// uses the service-role key (Supabase gives it to the function automatically;
// it is never put in the website or in GitHub).
//
// What it does when a platform admin taps "Approve" on a Get access request:
//   1. checks the caller is logged in AND is a platform admin;
//   2. creates the owner's login (email + temporary password);
//   3. calls provision_access_request() (migration 0013): hostel(s),
//      organization, plan, expiry, branding, app link;
//   4. returns the email + temporary password so the admin can WhatsApp them.
// If step 3 fails, the new login is removed again so nothing is left half made.
//
// Deploy: see docs/PHASE7_REPORT.md (Supabase dashboard → Edge Functions).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Easy to read out on WhatsApp: no 0/O or 1/l/I.
const tempPassword = () => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  return 'Hst-' + Array.from(bytes, (n) => chars[n % chars.length]).join('');
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1. Who is calling? Use THEIR login for the admin check.
  const asCaller = createClient(url, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who } = await asCaller.auth.getUser();
  if (!who?.user) return json({ error: 'not_signed_in' }, 401);
  const { data: isAdmin } = await asCaller.rpc('is_platform_admin');
  if (isAdmin !== true) return json({ error: 'not_allowed' }, 403);

  const body = await req.json().catch(() => ({}));
  const requestId = (body as { requestId?: unknown }).requestId;
  if (typeof requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(requestId)) return json({ error: 'bad_request' }, 400);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: r, error: readError } = await admin.from('access_requests').select('*').eq('id', requestId).maybeSingle();
  if (readError) return json({ error: readError.message }, 500);
  if (!r || r.kind !== 'new' || r.status !== 'pending') return json({ error: 'already_done' }, 409);

  // 2. The owner's login.
  const password = tempPassword();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: r.email,
    password,
    email_confirm: true,
    user_metadata: {
      hostel_name: r.hostel_names[0],
      owner_name: r.owner_name,
      phone: r.whatsapp,
      must_change_password: true,
      setup_pending: true,
    },
  });
  if (createError || !created?.user) {
    const taken = /already|registered|exists/i.test(createError?.message ?? '');
    return json({ error: taken ? 'email_taken' : createError?.message ?? 'create_failed' }, taken ? 409 : 500);
  }
  const userId = created.user.id;

  // 3. The workspace.
  const logoUrl = r.logo_path ? admin.storage.from('logos').getPublicUrl(r.logo_path).data.publicUrl : null;
  const { data: orgId, error: provisionError } = await admin.rpc('provision_access_request', {
    p_request: requestId,
    p_user: userId,
    p_admin: who.user.id,
    p_logo_url: logoUrl,
  });
  if (provisionError) {
    await admin.rpc('discard_failed_provision', { p_user: userId });
    await admin.auth.admin.deleteUser(userId);
    return json({ error: provisionError.message }, 500);
  }

  const { data: org } = await admin.from('organizations').select('slug').eq('id', orgId).maybeSingle();

  // 4. Details for the welcome WhatsApp (shown only to the admin, once).
  return json({
    email: r.email,
    password,
    organizationId: orgId,
    slug: org?.slug ?? null,
    whatsapp: r.whatsapp,
    ownerName: r.owner_name,
    hostelName: r.hostel_names[0],
  });
});
