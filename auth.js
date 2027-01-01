/* Cont și autentificare (Supabase Auth, direct prin REST, fără biblioteci).
   Fiecare persoană are contul ei; două conturi formează un planificator comun.
   Invitația e un cod de unică folosință: după ce a fost folosit sau a expirat, nu mai deschide nimic. */
const AUTH = { url: 'https://ttiuiapsvnbugppweuup.supabase.co/auth/v1/', store: 'organizator.auth', invite: 'organizator.invite' };
const HOME = 'https://danniel8.github.io/organizator/';
let AS = loadAuth();          // { at, rt, exp, uid, email }
let gateMsg = '';

function loadAuth() { try { return JSON.parse(localStorage.getItem(AUTH.store)) || {}; } catch { return {}; } }
function saveAuth(s) {
  AS = { at: s.access_token, rt: s.refresh_token, exp: Math.floor(Date.now() / 1000) + (s.expires_in || 3600), uid: s.user.id, email: s.user.email };
  localStorage.setItem(AUTH.store, JSON.stringify(AS));
}
const signedIn = () => !!AS.rt;

const AUTH_MSG = {
  invalid_credentials: 'Emailul sau parola nu sunt corecte.',
  user_already_exists: 'Există deja un cont cu emailul ăsta. Alege „Intră în cont” și folosește parola lui.',
  email_exists: 'Există deja un cont cu emailul ăsta. Alege „Intră în cont” și folosește parola lui.',
  weak_password: 'Parola e prea simplă. Alege una mai lungă.',
  same_password: 'Parola nouă trebuie să fie diferită de cea veche.',
  email_address_invalid: 'Emailul nu pare corect.',
  validation_failed: 'Emailul nu pare corect.',
  email_not_confirmed: 'Confirmă întâi emailul din mesajul primit, apoi intră în cont.',
  reauthentication_needed: 'Din motive de siguranță, ieși din cont, intră din nou și încearcă iar.',
  over_request_rate_limit: 'Prea multe încercări. Așteaptă câteva minute.',
  over_email_send_rate_limit: 'Prea multe încercări. Așteaptă câteva minute.',
  signup_disabled: 'Conturile noi sunt oprite momentan.',
  bad_code: 'Invitația nu mai e valabilă: a fost folosită, a expirat sau e greșită. Cere una nouă.',
  full: 'Planificatorul ăsta are deja două persoane.',
  has_partner: 'Ești deja într-un planificator cu altcineva.',
};
const errText = e => AUTH_MSG[e.code] || (e.status === 429 ? AUTH_MSG.over_request_rate_limit : e.status ? `Ceva n-a mers (${e.code || e.status}). Încearcă din nou.` : 'Nu mă pot conecta. Verifică internetul și încearcă din nou.');

async function authCall(path, body, opt = {}) {
  const r = await fetch(AUTH.url + path, {
    method: opt.method || 'POST',
    headers: { apikey: SYNC.key, 'Content-Type': 'application/json', ...(opt.at ? { Authorization: 'Bearer ' + opt.at } : {}) },
    body: JSON.stringify(body || {}),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.msg || d.message || d.error_description || String(r.status)), { status: r.status, code: d.error_code || d.error || '' });
  return d;
}

/* token valabil; `stale` = tokenul pe care serverul tocmai l-a refuzat */
const withLock = fn => (navigator.locks ? navigator.locks.request('organizator.auth', fn) : fn());
let refreshing = null;
function token(stale) {
  const fresh = () => AS.at && AS.at !== stale && AS.exp - 60 > Date.now() / 1000;
  if (fresh()) return Promise.resolve(AS.at);
  return refreshing ||= withLock(async () => {
    AS = loadAuth();                          // poate l-a reînnoit alt tab
    if (!AS.rt) throw Object.assign(new Error('signed out'), { gone: true });
    if (fresh()) return AS.at;
    try { saveAuth(await authCall('token?grant_type=refresh_token', { refresh_token: AS.rt })); }
    catch (e) { if ([400, 401, 403].includes(e.status)) e.gone = true; throw e; }
    return AS.at;
  }).finally(() => { refreshing = null; });
}

/* ---------- ecranul de intrare ---------- */
const gateEl = () => document.getElementById('gate');
function lock(view, msg = '') {
  gateMsg = msg;
  document.body.classList.add('locked');
  if (sheet.open) closeSheet();
  $('#main').innerHTML = '';
  gateEl().innerHTML = `<div class="gate-box"><img src="icon.svg" alt="" width="64" height="64"><h1>Organizator</h1>${GATE[view]()}</div>`;
  window.scrollTo(0, 0);
}
function unlock() {
  document.body.classList.remove('locked');
  gateEl().innerHTML = '';
  render();
}
const gateNote = () => `<div class="gate-msg" role="alert">${esc(gateMsg)}</div>`;
const invited = () => localStorage.getItem(AUTH.invite) || '';
const field = (lab, attrs) => `<label class="field"><span class="lab">${lab}</span><input ${attrs} required></label>`;

const GATE = {
  login: () => `<p class="hint">${invited() ? 'Ai o invitație la un planificator comun 💜 Intră în cont ca s-o folosești.' : 'Intră ca să-ți vezi planurile.'}</p>
    <form class="card" data-form="login">
      ${field('Email', 'type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="off"')}
      ${field('Parola', 'type="password" name="password" autocomplete="current-password"')}
      ${gateNote()}<button class="btn wide">Intră în cont</button>
    </form>
    <button class="linkbtn" data-act="gate" data-v="signup">Nu ai cont? <b>Creează unul</b></button>
    <button class="linkbtn" data-act="forgot">Ai uitat parola?</button>`,
  signup: () => `<p class="hint">${invited() ? 'Ai fost invitat(ă) la un planificator comun 💜 Fă-ți un cont și vă conectăm.' : 'Fă-ți un cont. Planurile tale le vezi doar tu și persoana pe care o inviți.'}</p>
    <form class="card" data-form="signup">
      ${field('Email', 'type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="off"')}
      ${field('Parola (minim 8 caractere)', 'type="password" name="password" autocomplete="new-password" minlength="8"')}
      ${gateNote()}<button class="btn wide">Creează cont</button>
    </form>
    <button class="linkbtn" data-act="gate" data-v="login">Ai deja cont? <b>Intră în cont</b></button>`,
  start: () => `<p class="hint">Cont creat: <b>${esc(AS.email || '')}</b></p>
    <form class="card" data-form="create">
      <h2>Planificator nou</h2>
      ${field('Numele tău', `type="text" name="mine" autocomplete="given-name" maxlength="30" value="${esc(knownName(me()))}"`)}
      ${field('Numele partenerului', `type="text" name="theirs" autocomplete="off" maxlength="30" value="${esc(knownName(other()))}"`)}
      ${keepBox()}${gateNote()}<button class="btn wide">Pornește</button>
    </form>
    <form class="card" data-form="join">
      <h2>Ai primit o invitație?</h2>
      <div class="inline"><input type="text" name="code" placeholder="Lipește linkul sau codul" aria-label="Link sau cod de invitație" autocomplete="off" required><button class="btn ghost" style="flex:0 0 auto">Intră</button></div>
    </form>
    <button class="linkbtn" data-act="logout">Ieși din cont</button>`,
  left: () => `<form class="card" data-form="left"><h2>Ai lucruri salvate doar pe dispozitivul ăsta</h2>
      <div class="hint" style="margin-bottom:10px">Contul tău are deja un planificator. Alege ce facem cu ele.</div>
      ${keepBox()}<button class="btn wide">Continuă</button></form>`,
  wait: () => `<div class="card"><div class="hint">${esc(gateMsg || 'Se încarcă planurile…')}</div>
      ${gateMsg ? '<button class="btn wide" style="margin-top:12px" data-act="retry">Încearcă din nou</button>' : ''}</div>
    ${gateMsg ? '<button class="linkbtn" data-act="logout">Ieși din cont</button>' : ''}`,
};
const knownName = p => (['El', 'Ea', 'Eu', 'Soția'].includes(pname(p)) ? '' : pname(p));

/* ---------- ce era deja pe dispozitiv, adăugat fără cont ---------- */
const localItems = () => (SS.user ? [] : [...S.events.map(e => e.title), ...S.tasks.map(t => t.text), ...S.shop.map(s => s.text), ...(S.work || []).map(w => w.text)]);
function onlyExamples() {
  const d = seed(), demo = new Set([...d.events.map(e => e.title), ...d.tasks.map(t => t.text), ...d.shop.map(s => s.text), ...d.work.map(w => w.text)]);
  return localItems().every(t => demo.has(t) || t.startsWith('Cafea cu '));
}
function keepBox() {
  const n = localItems().length; if (!n) return '';
  const ex = onlyExamples();
  return `<label class="keep"><input type="checkbox" name="keep" ${ex ? '' : 'checked'}> <span>Păstrează și cele ${n} lucruri de pe dispozitivul ăsta${ex ? ' <span class="muted">(par a fi exemplele de la început)</span>' : ''}</span></label>`;
}
/* „eu” de pe dispozitiv poate fi cealaltă persoană în cont */
function swapPeople(st) {
  const w = p => (p === 'a' ? 'b' : p === 'b' ? 'a' : p);
  const marks = o => Object.fromEntries(Object.entries(o || {}).map(([d, v]) => [d, Array.isArray(v) ? v.map(w) : v]));
  return { ...st, me: w(st.me), people: { a: st.people.b, b: st.people.a },
    events: st.events.map(e => ({ ...e, who: e.who.map(w), done: marks(e.done) })),
    tasks: st.tasks.map(t => ({ ...t, who: w(t.who), by: w(t.by) })),
    shop: st.shop.map(s => ({ ...s, by: w(s.by) })),
    work: (st.work || []).map(x => ({ ...x, by: w(x.by) })), workProj: (st.workProj || []).map(x => ({ ...x, by: w(x.by) })) };
}

/* ---------- după autentificare ---------- */
async function enter() {
  lock('wait');
  try {
    if (SS.user && SS.user !== AS.uid) { forgetLocal(); S = load(); }   // dispozitivul avea datele altui cont
    const m = await rpc('org_me');
    if (invited() && !(m && m.partner)) return await join(invited());
    localStorage.removeItem(AUTH.invite);
    if (!m) return lock('start');
    if (SS.user !== AS.uid && localItems().length) { ui.member = m; return lock('left'); }
    await startSync(m, false);
  } catch (e) { gone(e) || lock('wait', errText(e)); }
}
async function join(raw) {
  const code = (String(raw).match(/[0-9a-f]{32}/i) || [])[0];
  const back = () => (document.body.classList.contains('locked') ? enter() : undefined);   // din Setări rămâi unde ești
  if (!code) { localStorage.removeItem(AUTH.invite); alert(AUTH_MSG.bad_code); return back(); }
  try {
    let m;
    try { m = await rpc('org_join', { p_code: code }); }
    catch (e) {
      if (e.code !== 'has_space') throw e;
      if (!confirm('Ai deja un planificator al tău. Dacă intri în cel comun, al tău se șterge definitiv. Continui?')) { localStorage.removeItem(AUTH.invite); return back(); }
      m = await rpc('org_join', { p_code: code, p_replace: true });
      forgetLocal(); S = load();
    }
    localStorage.removeItem(AUTH.invite);
    if (localItems().length) { ui.member = m; return lock('left'); }
    await startSync(m, false);
  } catch (e) {
    if (gone(e)) return;
    if (!e.status) return lock('wait', errText(e));       // fără internet: păstrăm invitația
    localStorage.removeItem(AUTH.invite); alert(errText(e));
    return back();
  }
}
/* sesiune expirată sau închisă din altă parte; datele netrimise rămân pe dispozitiv */
function gone(e) {
  if (!e.gone) return false;
  AS = {}; localStorage.removeItem(AUTH.store);
  lock('login', 'Sesiunea a expirat. Intră din nou.');
  return true;
}
function forgetLocal() {
  syncEpoch++; SS = {};
  localStorage.removeItem(KEY); localStorage.removeItem(SYNC.store);
}

/* ---------- acțiuni ---------- */
Object.assign(ACT, {
  gate: d => { lock(d.v); return false; },
  retry: () => { enter(); return false; },
  forgot: () => { alert('Dacă ești încă în cont pe alt dispozitiv, deschide acolo Organizator → ⚙️ → Schimbă parola, apoi intră aici cu parola nouă.\n\nDacă nu mai ești în cont nicăieri, parola se poate reseta doar din administrarea aplicației (Supabase).'); return false; },
  logout: async () => {
    if (SS.on) await syncNow();
    const n = Object.keys(SS.pending || {}).length;
    if (!confirm(n ? `${n} modificări nu au ajuns încă în cont și se pierd dacă ieși acum. Ieși oricum?`
      : SS.on ? 'Ieși din cont? Planurile rămân în cont și se șterg de pe dispozitivul ăsta.' : 'Ieși din cont?')) return;
    const at = AS.at, had = SS.on;
    AS = {}; localStorage.removeItem(AUTH.store); localStorage.removeItem(AUTH.invite);
    if (had) { forgetLocal(); S = load(); }
    ui.tab = 'azi'; lock('login');
    if (at) authCall('logout?scope=local', {}, { at }).catch(() => {});
  },
  password: () => {
    openSheet(`<div class="sheet-h"><h3>🔑 Schimbă parola</h3><button class="x" data-act="close">×</button></div>
      <form data-form="password"><input type="email" value="${esc(AS.email)}" autocomplete="username" readonly hidden>
      ${field('Parola nouă (minim 8 caractere)', 'type="password" name="password" autocomplete="new-password" minlength="8"')}
      <div class="gate-msg" role="alert"></div><button class="btn wide">Salvează parola</button></form>`);
    return false;
  },
  invite: async () => {
    try {
      const code = await rpc('org_invite');
      const url = (location.protocol === 'https:' ? location.origin + location.pathname : HOME) + '#inv=' + code;
      openSheet(`<div class="sheet-h"><h3>💌 Invită pe ${esc(pname(other()))}</h3><button class="x" data-act="close">×</button></div>
        <div class="hint" style="margin-bottom:10px">Trimite linkul doar persoanei potrivite. Merge <b>o singură dată</b> și expiră în 7 zile. Un link nou îl anulează pe cel vechi.</div>
        <div class="invite"><code>${esc(url)}</code></div>
        <div class="actions"><button class="btn" data-act="invite-share" data-url="${esc(url)}">📤 Trimite linkul</button>
        <button class="btn ghost" data-act="invite-copy" data-url="${esc(url)}">📋 Copiază</button></div>`);
    } catch (e) { if (!gone(e)) { alert(errText(e)); if (e.code === 'full') { SS.partner = true; saveSync(); render(); } } }
  },
  'invite-copy': async d => { try { await navigator.clipboard.writeText(d.url); alert('Link copiat.'); } catch { prompt('Copiază linkul:', d.url); } },
  'invite-share': async d => {
    if (!navigator.share) return ACT['invite-copy'](d);
    try { await navigator.share({ title: 'Organizator', text: 'Hai în planificatorul nostru 💜', url: d.url }); } catch { /* anulat */ }
  },
});

const GATE_FORMS = {
  login: async f => { saveAuth(await authCall('token?grant_type=password', { email: f.email.value.trim(), password: f.password.value })); await enter(); },
  signup: async f => {
    const r = await authCall('signup', { email: f.email.value.trim(), password: f.password.value });
    if (!r.access_token) return lock('login', 'Ți-am trimis un email. Confirmă adresa, apoi intră în cont.');
    saveAuth(r); await enter();
  },
  create: async f => {
    const keep = !!f.keep?.checked, names = { [me()]: f.mine.value.trim(), [other()]: f.theirs.value.trim() };
    const m = await rpc('org_create', { p_person: me() });
    await startSync(m, keep, names);
  },
  join: async f => { const c = f.code.value.trim(); localStorage.setItem(AUTH.invite, c); await join(c); },
  left: async f => { await startSync(ui.member, !!f.keep?.checked); },
  password: async f => { await authCall('user', { password: f.password.value }, { method: 'PUT', at: await token() }); closeSheet(); alert('Parola a fost schimbată.'); },
};
document.addEventListener('submit', async ev => {
  const f = ev.target, fn = GATE_FORMS[f.dataset.form]; if (!fn) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const btn = f.querySelector('button:not([type=button])'), msg = f.querySelector('.gate-msg');
  if (btn.disabled) return;
  btn.disabled = true; if (msg) msg.textContent = '';
  try { await fn(f); }
  catch (e) { if (!gone(e)) { if (msg && msg.isConnected) msg.textContent = errText(e); else alert(errText(e)); } }
  finally { btn.disabled = false; }
}, true);

/* link de invitație: #inv=<cod> */
(function handleInvite() {
  const c = new URLSearchParams(location.hash.slice(1)).get('inv'); if (!c) return;
  history.replaceState(null, '', location.pathname);
  localStorage.setItem(AUTH.invite, c);
})();
/* ieșire sau intrare în cont din alt tab */
window.addEventListener('storage', ev => { if (ev.key === AUTH.store && (!ev.newValue || (JSON.parse(ev.newValue).uid !== AS.uid))) location.reload(); });

/* ---------- cardul din Setări ---------- */
function accountCard() {
  const p = esc(pname(other()));
  return `<div class="card" id="syncCard"><h2>👤 Cont <span class="count" id="syncStatus">${syncStatusText()}</span></h2>
    <div class="hint" style="margin-bottom:10px">Ești în cont ca <b>${esc(AS.email || '')}</b>.
      ${SS.partner ? `<br>✓ ${p} e în planificator. Ce schimbă unul apare la celălalt în câteva secunde.` : `<br>${p} nu e încă în planificator.`}</div>
    ${SS.partner ? '' : `<button class="btn wide" data-act="invite">💌 Invită pe ${p}</button>
      <div class="hint" style="margin:12px 0 6px">Sau ai primit tu o invitație?</div>
      <form class="inline" data-form="join"><input type="text" name="code" placeholder="Lipește linkul sau codul" aria-label="Link sau cod de invitație" autocomplete="off" required><button class="btn ghost" style="flex:0 0 auto">Intră</button></form>`}
    <div class="actions"><button class="btn ghost" data-act="sync-now">↻ Sincronizează</button><button class="btn ghost" data-act="password">🔑 Schimbă parola</button><button class="btn ghost" data-act="logout">Ieși din cont</button></div>
  </div>`;
}
