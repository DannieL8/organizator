/* Sincronizare între telefoane (Supabase).
   Starea e „turtită” în chei mici (o activitate, o bifă a unei persoane într-o zi, o sarcină…),
   fiecare cu ora modificării. Se trimit doar cheile schimbate; la conflict câștigă modificarea mai nouă.
   Bifele sunt pe persoană, așa că dacă bifați amândoi în același timp nu se pierde nimic. */
const SYNC = {
  url: 'https://ttiuiapsvnbugppweuup.supabase.co/rest/v1/rpc/',
  key: 'sb_publishable_2BVEss4g_mUMC6yqP9mz5g_XQdaCcYn',
  store: 'organizator.sync',
  every: 8000,
};
let SS = loadSync();          // { user, on, partner, base: {k: json}, pending: {k: {v, t}}, lastSeq, lastOk, err }
let syncBusy = false, syncAgain = false, pushTimer = null;
let syncEpoch = 0;            // crește la ieșirea din cont: răspunsurile întârziate nu mai ating datele

function loadSync() {
  try { return JSON.parse(localStorage.getItem(SYNC.store)) || {}; } catch { return {}; }
}
function saveSync() { localStorage.setItem(SYNC.store, JSON.stringify(SS)); }
const syncOn = () => !!SS.on && signedIn();
const KNOWN_KEYS = /^(ev|dn|st|tk|sh|wk|wp|cfg):/;

/* ---------- state <-> chei ---------- */
function flatten(st) {
  const m = {};
  for (const e of st.events) {
    const { done, stepsDone, ...rest } = e;
    m['ev:' + e.id] = rest;
    for (const [d, v] of Object.entries(done || {})) {
      // fiecare persoană are cheia ei; scriem doar ce diferă de „nebifat” (sau de „automat” la cele ⚡),
      // ca bifa unuia să nu o suprascrie pe a celuilalt
      for (const p of e.who) {
        let f;
        if (v === true) f = true;
        else if (v === false) f = false;
        else if (Array.isArray(v)) f = e.auto ? (v.includes(p) ? undefined : false) : (v.includes(p) ? true : undefined);
        if (f !== undefined) m[`dn:${e.id}:${d}:${p}`] = f;
      }
    }
    for (const [d, arr] of Object.entries(stepsDone || {})) if (arr && arr.length) m[`st:${e.id}:${d}`] = arr;
  }
  for (const t of st.tasks) m['tk:' + t.id] = t;
  for (const s of st.shop) m['sh:' + s.id] = s;
  for (const w of st.work || []) m['wk:' + w.id] = w;
  for (const p of st.workProj || []) m['wp:' + p.id] = p;
  m['cfg:people'] = st.people;
  m['cfg:dayStart'] = st.dayStart;
  return m;
}

function unflatten(m, local) {
  const out = { ...local, events: [], tasks: [], shop: [], work: [], workProj: [] };
  if (m['cfg:people']) out.people = m['cfg:people'];
  if (m['cfg:dayStart'] != null) out.dayStart = m['cfg:dayStart'];
  const ev = {}, flags = {};
  for (const [k, v] of Object.entries(m)) {
    if (v == null) continue;
    const [kind, id, d, p] = k.split(':');
    if (kind === 'ev') { ev[id] = { ...v, done: {}, stepsDone: {} }; out.events.push(ev[id]); }
    else if (kind === 'tk') out.tasks.push(v);
    else if (kind === 'sh') out.shop.push(v);
    else if (kind === 'wk') out.work.push(v);
    else if (kind === 'wp') out.workProj.push(v);
    else if (kind === 'dn') ((flags[id] ||= {})[d] ||= {})[p] = v;
  }
  for (const [k, v] of Object.entries(m)) {
    if (v == null) continue;
    const [kind, id, d] = k.split(':');
    if (kind === 'st' && ev[id]) ev[id].stepsDone[d] = v;
  }
  for (const [id, byDate] of Object.entries(flags)) {
    const e = ev[id]; if (!e) continue;
    for (const [d, f] of Object.entries(byDate)) {
      const did = e.who.filter(p => f[p] === true || (f[p] === undefined && e.auto));
      if (!e.who.some(p => f[p] !== undefined)) continue;
      if (did.length === e.who.length) e.done[d] = true;
      else if (!did.length) { if (e.auto) e.done[d] = false; }
      else e.done[d] = did;
    }
  }
  return out;
}

/* ---------- ce s-a schimbat local ---------- */
function syncChanged() {
  if (!syncOn() || !localStorage.getItem(AUTH.store)) return;   // ieșit din cont în alt tab
  const cur = flatten(S), now = Date.now();
  const known = k => (k in SS.pending ? JSON.stringify(SS.pending[k].v) : SS.base[k]);
  for (const [k, v] of Object.entries(cur)) {
    const j = JSON.stringify(v);
    if (j !== known(k)) SS.pending[k] = { v, t: now };
  }
  for (const k of new Set([...Object.keys(SS.base), ...Object.keys(SS.pending)])) {
    // nu șterge chei de un tip pe care versiunea asta nu-l cunoaște (vin de la o versiune mai nouă)
    if (!KNOWN_KEYS.test(k)) continue;
    if (!(k in cur) && known(k) !== 'null' && known(k) !== undefined) SS.pending[k] = { v: null, t: now };
  }
  saveSync();
  clearTimeout(pushTimer);
  pushTimer = setTimeout(syncNow, 500);
}

/* ---------- rețea ---------- */
async function rpc(fn, body, stale) {
  const at = await token(stale);
  const r = await fetch(SYNC.url + fn, {
    method: 'POST',
    headers: { apikey: SYNC.key, Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (r.status === 401 && !stale) return rpc(fn, body, at);
  const d = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(`${fn}: ${r.status}`), { status: r.status, code: d?.message || '' });
  return d;
}

/* toate rândurile noi de după `since`, în ordine */
async function pullSince(since, onRow) {
  let rows;
  do {
    rows = await rpc('org_sync_pull', { p_since: since });
    for (const r of rows) { since = Math.max(since, r.seq); onRow(r); }
  } while (rows.length === 5000);
  return since;
}

async function syncNow(full = false) {
  if (!syncOn()) return;
  if (syncBusy) { syncAgain = true; return; }
  syncBusy = true;
  const epoch = syncEpoch, still = () => { if (epoch !== syncEpoch) throw Object.assign(new Error('stopped'), { stopped: true }); };
  try {
    /* 1. trimite ce e nou */
    const sent = Object.entries(SS.pending).map(([k, p]) => ({ k, v: p.v, t: p.t }));
    for (let i = 0; i < sent.length; i += 1000) { await rpc('org_sync_push', { p_rows: sent.slice(i, i + 1000) }); still(); }
    for (const r of sent) {
      if (SS.pending[r.k] && SS.pending[r.k].t === r.t) { SS.base[r.k] = JSON.stringify(r.v); delete SS.pending[r.k]; }
    }
    /* 2. ia ce au schimbat ceilalți */
    const got = [];
    const since = await pullSince(full ? 0 : Math.max(0, (SS.lastSeq || 0) - 50), r => got.push(r));
    still();
    let changed = false;
    for (const r of got) {
      const p = SS.pending[r.k];
      if (p && p.t >= r.t) continue;            // modificarea mea e mai nouă
      if (p) delete SS.pending[r.k];
      const j = JSON.stringify(r.v);
      if (SS.base[r.k] !== j) { SS.base[r.k] = j; changed = true; }
    }
    if (!SS.partner && Date.now() - (SS.meAt || 0) > 30000) {
      const m = await rpc('org_me'); still();
      SS.meAt = Date.now();
      if (m && m.partner) { SS.partner = true; if (ui.tab === 'setari') changed = true; }
    }
    SS.lastSeq = Math.max(SS.lastSeq || 0, since);
    SS.lastOk = Date.now(); SS.err = '';
    if (changed) applyRemote();
    saveSync();
  } catch (e) {
    if (e.stopped || epoch !== syncEpoch) return;
    if (gone(e)) return;
    if (e.code === 'no_space') { SS = {}; saveSync(); enter(); return; }
    SS.err = navigator.onLine ? 'Nu pot ajunge la server. Reîncerc.' : 'Offline. Modificările se trimit când revine internetul.';
    saveSync();
  } finally {
    syncBusy = false;
    if (ui.tab === 'setari') renderSyncStatus();
    if (syncAgain) { syncAgain = false; syncNow(); }
  }
}

/* leagă dispozitivul de planificatorul din cont.
   keep = adaugă în cont și ce era deja pe dispozitiv; names = numele alese la un planificator nou */
async function startSync(m, keep, names) {
  if (SS.on && SS.user === AS.uid) {            // același cont ca înainte: continuăm de unde am rămas
    S.me = m.person; SS.partner = m.partner; saveSync();
    unlock(); syncChanged(); return syncNow(true);
  }
  let loc = structuredClone(keep ? S : { ...blank(), me: S.me, scope: S.scope, notify: S.notify, dayStart: S.dayStart });
  if (loc.me !== m.person) loc = swapPeople(loc);
  for (const [p, n] of Object.entries(names || {})) if (n) loc.people[p].name = n;
  const base = {}, pending = {}, now = Date.now();
  const lastSeq = await pullSince(0, r => { base[r.k] = JSON.stringify(r.v); });
  for (const [k, v] of Object.entries(flatten(loc))) if (!(k in base)) pending[k] = { v, t: now };
  syncEpoch++;
  SS = { user: AS.uid, on: true, partner: m.partner, base, pending, lastSeq, lastOk: now, err: '' };
  S = loc; saveSync(); applyRemote();
  ui.tab = 'azi'; unlock();
  return syncNow();
}

/* aplică în aplicație starea de pe server + ce am eu netrimis */
let renderLater = false;
function applyRemote() {
  const m = {};
  for (const [k, j] of Object.entries(SS.base)) m[k] = JSON.parse(j);
  for (const [k, p] of Object.entries(SS.pending)) m[k] = p.v;
  S = unflatten(m, S);
  localStorage.setItem(KEY, JSON.stringify(S));
  const a = document.activeElement;
  if (sheet.open || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) renderLater = true;   // nu-ți stric ce scrii
  else render();
}
document.addEventListener('focusout', () => setTimeout(() => {
  const a = document.activeElement;
  if (renderLater && !sheet.open && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) { renderLater = false; render(); }
}, 200));
sheet.addEventListener('close', () => { if (renderLater) { renderLater = false; render(); } });

/* ---------- UI în Setări ---------- */
function syncStatusText() {
  const n = Object.keys(SS.pending || {}).length;
  if (SS.err) return SS.err;
  if (n) return n === 1 ? 'o modificare de trimis' : `${n} modificări de trimis`;
  if (!SS.lastOk) return 'Se conectează…';
  const s = Math.round((Date.now() - SS.lastOk) / 1000);
  return `Sincronizat ${s < 10 ? 'acum' : s < 60 ? `acum ${s} s` : `acum ${Math.round(s / 60)} min`}`;
}
function renderSyncStatus() { const el = document.getElementById('syncStatus'); if (el) el.textContent = syncStatusText(); }

Object.assign(ACT, {
  'sync-now': () => { syncNow(true); return false; },
});

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function installCard() {
  if (isStandalone()) return '';
  return `<section><div class="h2"><h2>Pune aplicația pe telefon</h2></div><p class="hint" style="margin-top:8px">
    <b>iPhone, în Safari:</b> Partajează, apoi Adaugă pe ecranul principal.<br>
    <b>Android, în Chrome:</b> meniul cu trei puncte, apoi Instalează aplicația.<br>
    Se deschide pe tot ecranul și merge și fără internet. Prima dată intri în cont și acolo.</p></section>`;
}

/* pornire + verificare periodică cât timp aplicația e deschisă */
if (!signedIn()) lock(invited() ? 'signup' : 'login');
else if (SS.on && SS.user === AS.uid && !invited()) { unlock(); syncChanged(); syncNow(true); }
else enter();
setInterval(() => { if (syncOn() && document.visibilityState === 'visible') syncNow(); }, SYNC.every);
setInterval(() => { if (ui.tab === 'setari') renderSyncStatus(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
window.addEventListener('online', () => syncNow());
