// Lekka Pustaka: login and storage on the temple's Supabase project.
// Gives the page the small "db" and "downloads" interface it uses:
//   db.collection(c).onSnapshot(cb, err), db.collection(c).doc().id, db.doc('c/id').set(v) / .delete()
// Everything is in one table, kelsa_docs (col, id, data). Only an active admin can read or write it (RLS).
(() => {
  const $ = i => document.getElementById(i), cfg = window.APP_CONFIG || {};
  const sb = supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true } });
  const lock = (t, form) => { $('lock').hidden = false; $('lmsg').textContent = t; $('lform').hidden = !form; $('lout').hidden = form || !t.includes('admin'); };
  let opened, isOpen = false;
  const open = new Promise(r => opened = r);

  async function check(session) {
    if (!session) return lock('Log in with your temple office account.', true);
    const { data, error } = await sb.from('profiles').select('full_name,role,active').eq('id', session.user.id).single();
    if (error) { if (!isOpen) { lock('Could not connect. Check the internet; trying again…', false); setTimeout(() => check(session), 5000); } return; }
    if (!data.active || data.role !== 'admin') return lock('This account cannot open Lekka Pustaka. Only the admin can.', false);
    window.lekkaName = (data.full_name || '').trim().split(/\s+/)[0];
    $('lock').hidden = true; $('lpw').value = '';
    if (isOpen) load(); else { isOpen = true; opened(); }
  }
  // Supabase calls must not be awaited inside this callback, so step out of it first.
  sb.auth.onAuthStateChange((e, s) => { if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT'].includes(e) && !(e === 'SIGNED_IN' && isOpen && $('lock').hidden)) setTimeout(() => check(s)); });
  $('lform').onsubmit = async e => {
    e.preventDefault(); $('lerr').textContent = ''; $('lgo').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('lemail').value.trim(), password: $('lpw').value });
    if (error) $('lerr').textContent = /invalid login/i.test(error.message) ? 'Email or password is wrong.' : 'Could not log in. Check the internet and try again.';
    $('lgo').disabled = false;
  };
  for (const b of [$('lout'), $('logout')]) b.onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };

  const subs = [];
  let writes = 0, flying = 0, first = true, loading = false, queued = false;
  async function load() {
    if (loading || flying) return;
    loading = true; const at = writes, rows = [];
    try {
      for (let i = 0; ; i += 1000) {
        const { data, error } = await sb.from('kelsa_docs').select('col,id,data').order('col').order('id').range(i, i + 999);
        if (error) throw error;
        rows.push(...data); if (data.length < 1000) break;
      }
      // Something was saved while this was loading: these rows may be old, so drop them.
      if (at === writes && !flying) {
        first = false;
        for (const s of subs) s.cb({ docs: rows.filter(r => r.col === s.c).map(r => ({ id: r.id, data: () => r.data })), metadata: { fromCache: false } });
      } else if (first) setTimeout(load, 300);
    } catch (e) { if (first) { subs[0]?.err(e); setTimeout(load, 8000); } }
    loading = false;
  }
  const fresh = () => { if (isOpen && !first && document.visibilityState === 'visible') load(); };
  document.addEventListener('visibilitychange', fresh); addEventListener('online', fresh); setInterval(fresh, 60000);

  async function write(q) {
    writes++; flying++;
    try { const { error } = await q(); if (error) throw { code: error.code === '42501' ? 'invalid_argument' : error.code, message: error.message }; }
    finally { flying--; writes++; }
  }
  const newId = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => 'abcdefghijklmnopqrstuvwxyz012345'[b & 31]).join('');
  const db = {
    collection: c => ({
      doc: () => ({ id: newId() }),
      onSnapshot: (cb, err) => { subs.push({ c, cb, err }); if (!queued) { queued = true; setTimeout(load); } },
    }),
    doc: path => {
      const i = path.indexOf('/'), col = path.slice(0, i), id = path.slice(i + 1);
      return {
        set: data => write(() => sb.from('kelsa_docs').upsert({ col, id, data, updated_at: new Date().toISOString() })),
        delete: () => write(() => sb.from('kelsa_docs').delete().eq('col', col).eq('id', id)),
      };
    },
  };
  const downloads = { save: async ({ filename, data }) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } };
  window.lekka = { use: async n => { await open; return n === 'db' ? db : downloads; } };
})();
