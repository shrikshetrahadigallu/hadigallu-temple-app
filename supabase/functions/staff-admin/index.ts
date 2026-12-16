// staff-admin: lets an active admin create staff logins and reset staff passwords.
// The service-role key is read from the Edge Function environment (set by Supabase);
// it never leaves the server.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out({ error: 'POST only' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Who is calling? Must be a signed-in, active admin.
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return out({ error: 'ಲಾಗಿನ್ ಆಗಿಲ್ಲ.' }, 401);
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u?.user) return out({ error: 'ಲಾಗಿನ್ ಅವಧಿ ಮುಗಿದಿದೆ — ಮತ್ತೆ ಲಾಗಿನ್ ಆಗಿ.' }, 401);
  const { data: me } = await admin.from('profiles').select('role, active').eq('id', u.user.id).maybeSingle();
  if (!me || me.role !== 'admin' || !me.active) return out({ error: 'Admin ಮಾತ್ರ ಈ ಕೆಲಸ ಮಾಡಬಹುದು.' }, 403);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return out({ error: 'Bad request' }, 400); }
  const password = String(b.password || '');
  if (password.length < 8) return out({ error: 'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರ ಇರಬೇಕು.' }, 400);

  // 2a. Create a new staff login
  if (b.action === 'create') {
    const email = String(b.email || '').trim().toLowerCase();
    const full_name = String(b.full_name || '').trim();
    const role = b.role === 'admin' ? 'admin' : 'staff';
    const OK = ['counter', 'register', 'confirm', 'edit', 'cancel', 'devotees', 'prints', 'prasada'];
    const perms = Array.isArray(b.perms) ? (b.perms as unknown[]).map(String).filter(x => OK.includes(x)) : ['counter', 'register', 'confirm', 'prints', 'devotees', 'prasada'];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return out({ error: 'ಇಮೇಲ್ ಸರಿಯಾಗಿಲ್ಲ.' }, 400);
    if (!full_name) return out({ error: 'ಹೆಸರು ಹಾಕಿ.' }, 400);
    const { data: c, error: ce } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name },
    });
    if (ce || !c?.user) {
      const msg = /already|registered|exists/i.test(ce?.message || '') ? 'ಈ ಇಮೇಲ್‌ಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ.' : (ce?.message || 'ಆಗಲಿಲ್ಲ');
      return out({ error: msg }, 400);
    }
    // profile row is created by the handle_new_user trigger; activate it here
    const { error: pe } = await admin.from('profiles')
      .upsert({ id: c.user.id, email, full_name, role, active: true, perms }, { onConflict: 'id' });
    if (pe) return out({ error: pe.message }, 500);
    return out({ ok: true, id: c.user.id });
  }

  // 2b. Reset a staff member's password
  if (b.action === 'set_password') {
    const id = String(b.user_id || '');
    if (!id) return out({ error: 'user_id ಬೇಕು' }, 400);
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) return out({ error: error.message }, 400);
    return out({ ok: true });
  }

  return out({ error: 'Unknown action' }, 400);
});
