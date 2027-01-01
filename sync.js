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
let SS = loadSync();          // { space, base: {k: json}, pending: {k: {v, t}}, lastSeq, lastOk, err }
let syncBusy = false, syncAgain = false, pushTimer = null;

function loadSync() {
  try { return JSON.parse(localStorage.getItem(SYNC.store)) || {}; } catch { return {}; }
}
function saveSync() { localStorage.setItem(SYNC.store, JSON.stringify(SS)); }
const syncOn = () => !!SS.space;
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
  if (!syncOn()) return;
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
async function rpc(fn, body) {
  const r = await fetch(SYNC.url + fn, {
    method: 'POST',
    headers: { apikey: SYNC.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  return r.json();
}

async function syncNow(full = false) {
  if (!syncOn()) return;
  if (syncBusy) { syncAgain = true; return; }
  syncBusy = true;
  try {
    /* 1. trimite ce e nou */
    const sent = Object.entries(SS.pending).map(([k, p]) => ({ k, v: p.v, t: p.t }));
    for (let i = 0; i < sent.length; i += 1000) await rpc('org_push', { p_space: SS.space, p_rows: sent.slice(i, i + 1000) });
    for (const r of sent) {
      if (SS.pending[r.k] && SS.pending[r.k].t === r.t) { SS.base[r.k] = JSON.stringify(r.v); delete SS.pending[r.k]; }
    }
    /* 2. ia ce au schimbat ceilalți */
    let since = full ? 0 : Math.max(0, (SS.lastSeq || 0) - 50), changed = false, rows;
    do {
      rows = await rpc('org_pull', { p_space: SS.space, p_since: since });
      for (const r of rows) {
        since = Math.max(since, r.seq);
        const p = SS.pending[r.k];
        if (p && p.t >= r.t) continue;            // modificarea mea e mai nouă
        if (p) delete SS.pending[r.k];
        const j = JSON.stringify(r.v);
        if (SS.base[r.k] !== j) { SS.base[r.k] = j; changed = true; }
      }
    } while (rows.length === 5000);
    SS.lastSeq = Math.max(SS.lastSeq || 0, since);
    SS.lastOk = Date.now(); SS.err = '';
    if (changed) applyRemote();
    saveSync();
  } catch (e) {
    SS.err = navigator.onLine ? 'Nu pot ajunge la server. Reîncerc.' : 'Offline. Modificările se trimit când revine internetul.';
    saveSync();
  } finally {
    syncBusy = false;
    if (ui.tab === 'setari') renderSyncStatus();
    if (syncAgain) { syncAgain = false; syncNow(); }
  }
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

/* ---------- conectare ---------- */
function syncCreate() {
  SS = { space: crypto.randomUUID(), base: {}, pending: {}, lastSeq: 0 };
  saveSync(); syncChanged(); syncNow();
}
async function syncJoin(code, who) {
  const space = (code.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i) || [])[0];
  if (!space) { alert('Codul nu e valid.'); return; }
  const prev = SS;
  SS = { space: space.toLowerCase(), base: {}, pending: {}, lastSeq: 0 };
  try {
    const rows = await rpc('org_pull', { p_space: SS.space, p_since: 0 });
    if (!rows.length) { SS = prev; alert('Nu am găsit date pentru codul ăsta. Verifică linkul.'); return; }
  } catch { SS = prev; alert('Nu mă pot conecta. Verifică internetul și încearcă din nou.'); return; }
  if (who === 'a' || who === 'b') S.me = who;
  saveSync();
  await syncNow(true);
  S.me = who === 'a' || who === 'b' ? who : S.me;
  localStorage.setItem(KEY, JSON.stringify(S));
  ui.tab = 'azi'; render();
  alert('Gata! Telefoanele sunt conectate.');
}
function syncLeave() {
  if (!confirm('Deconectezi telefonul ăsta? Datele rămân pe el, dar nu se mai sincronizează.')) return;
  SS = {}; saveSync(); render();
}
const inviteLink = () => `${location.origin}${location.pathname}#join=${SS.space}&eu=${other()}`;

/* ---------- UI în Setări ---------- */
function syncCard() {
  if (!syncOn()) return `<div class="card" id="syncCard"><h2>🔄 Sincronizare între telefoane</h2>
    <div class="hint" style="margin-bottom:10px">Conectează telefonul tău cu al ${esc(pname(other()))}. Ce adaugă sau bifează unul apare la celălalt în câteva secunde.</div>
    <button class="btn" style="width:100%" data-act="sync-create">🔗 Conectează telefoanele</button>
    <div class="hint" style="margin:10px 0 6px">Ai primit un link sau un cod?</div>
    <form class="inline" data-form="sync-join"><input type="text" name="code" placeholder="Lipește linkul sau codul" autocomplete="off"><button class="btn ghost" style="flex:0 0 auto">Intră</button></form>
  </div>`;
  const link = inviteLink();
  return `<div class="card" id="syncCard"><h2>🔄 Sincronizare <span class="count" id="syncStatus">${syncStatusText()}</span></h2>
    <div class="hint" style="margin-bottom:8px">Trimite-i ${esc(pname(other()))} linkul de mai jos (WhatsApp, iMessage). Când îl deschide, aplicația îi arată cum s-o instaleze și se conectează la datele voastre.</div>
    <div class="invite"><code>${esc(link)}</code></div>
    <div class="actions" style="margin-top:8px">
      <button class="btn" data-act="sync-share">📤 Trimite linkul</button>
      <button class="btn ghost" data-act="sync-copy">📋 Copiază</button>
      <button class="btn ghost" data-act="sync-now">↻ Acum</button>
    </div>
    <div class="hint" style="margin-top:8px">🔒 Linkul e cheia voastră: oricine îl are vă vede programul. Nu-l pune public.</div>
    <div class="actions"><button class="btn ghost" data-act="sync-leave">Deconectează telefonul ăsta</button></div>
  </div>`;
}
function syncStatusText() {
  const n = Object.keys(SS.pending || {}).length;
  if (SS.err) return '⚠️ ' + SS.err;
  if (n) return `⏳ ${n} modificări de trimis`;
  if (!SS.lastOk) return 'se conectează…';
  const s = Math.round((Date.now() - SS.lastOk) / 1000);
  return `✓ sincronizat ${s < 10 ? 'acum' : s < 60 ? `acum ${s} s` : `acum ${Math.round(s / 60)} min`}`;
}
function renderSyncStatus() { const el = document.getElementById('syncStatus'); if (el) el.textContent = syncStatusText(); }

Object.assign(ACT, {
  'sync-create': () => { syncCreate(); },
  'sync-now': () => { syncNow(true); return false; },
  'sync-leave': () => { syncLeave(); return false; },
  'sync-copy': async () => { try { await navigator.clipboard.writeText(inviteLink()); alert('Link copiat.'); } catch { prompt('Copiază linkul:', inviteLink()); } return false; },
  'sync-share': async () => {
    const url = inviteLink();
    if (navigator.share) { try { await navigator.share({ title: 'Organizator', text: 'Hai să ne sincronizăm calendarul 💜', url }); } catch { /* anulat */ } }
    else ACT['sync-copy']();
    return false;
  },
});
document.addEventListener('submit', ev => {
  if (ev.target.dataset.form !== 'sync-join') return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const code = ev.target.code.value.trim(); if (!code) return;
  if (!confirm('Datele de pe telefonul ăsta vor fi înlocuite cu cele comune. Continui?')) return;
  const who = (code.match(/[?&#]eu=([ab])/) || [])[1];
  syncJoin(code, who);
}, true);

/* link de invitație: #join=<cod>&eu=b
   Pe iPhone, aplicația de pe ecranul principal are alt „spațiu” de date decât Safari, așa că acolo
   arătăm întâi cum se instalează, iar codul se lipește apoi în aplicație. */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
(function handleJoinLink() {
  const h = new URLSearchParams(location.hash.slice(1));
  const code = h.get('join'); if (!code) return;
  const who = h.get('eu');
  history.replaceState(null, '', location.pathname);
  if (SS.space === code.toLowerCase()) return;
  setTimeout(() => {
    if (isIOS() && !isStandalone()) return showInstallJoin(code, who);
    if (confirm(`Te conectezi la calendarul comun${who ? ` ca ${pname(who)}` : ''}?\n\nDatele de pe telefonul ăsta vor fi înlocuite cu cele comune.`)) syncJoin(code, who);
  }, 300);
})();
function showInstallJoin(code, who) {
  const full = `${code}${who ? '&eu=' + who : ''}`;
  openSheet(`<div class="sheet-h"><h3>📲 Instalează aplicația</h3><button class="x" data-act="close">×</button></div>
    <ol class="steps-list">
      <li>Apasă <b>Copiază codul</b> de mai jos.</li>
      <li>În Safari apasă <b>Partajează</b> <span class="muted">(pătratul cu săgeată)</span> → <b>Adaugă pe ecranul principal</b> → <b>Adaugă</b>.</li>
      <li>Deschide <b>Organizator</b> de pe ecranul principal → ⚙️ <b>Setări</b> → lipește codul la „Ai primit un link sau un cod?” → <b>Intră</b>.</li>
    </ol>
    <div class="invite"><code>${esc(full)}</code></div>
    <div class="actions"><button class="btn" data-act="sync-copycode" data-code="${esc(full)}">📋 Copiază codul</button></div>
    <div class="hint" style="margin-top:8px">Pe iPhone, aplicația de pe ecranul principal își ține datele separat de Safari, de aceea codul se pune în aplicație.</div>`);
}
ACT['sync-copycode'] = async d => { try { await navigator.clipboard.writeText(d.code); alert('Cod copiat. Acum adaugă aplicația pe ecranul principal.'); } catch { prompt('Copiază codul:', d.code); } return false; };
function installCard() {
  if (isStandalone()) return '';
  return `<div class="card"><h2>📲 Pune aplicația pe telefon</h2><div class="hint">
    <b>iPhone (Safari):</b> Partajează → Adaugă pe ecranul principal.<br>
    <b>Android (Chrome):</b> meniul ⋮ → Adaugă pe ecranul de pornire / Instalează aplicația.<br>
    Apoi o deschizi de pe ecran ca pe orice aplicație, pe tot ecranul, și merge și fără internet.</div></div>`;
}

/* pornire + verificare periodică cât timp aplicația e deschisă */
if (syncOn()) { syncChanged(); syncNow(true); }
setInterval(() => { if (syncOn() && document.visibilityState === 'visible') syncNow(); }, SYNC.every);
setInterval(() => { if (ui.tab === 'setari') renderSyncStatus(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
window.addEventListener('online', () => syncNow());
