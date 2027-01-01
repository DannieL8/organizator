'use strict';
/* Jurnal de muncă, în stil bullet journal.
   E personal: fiecare își vede doar jurnalul lui (intrările au `by`). Se sincronizează ca backup.
   Intrare: { id, by, date ('' = mai târziu), type: task|event|note, text, time, pri, state: open|done|migrated|cancelled,
              proj, at, mig (de câte ori a fost mutată), to (unde a fost mutată) } */

const WTYPES = { task: ['•', 'Sarcină'], event: ['○', 'Eveniment'], note: ['–', 'Notiță'] };
const WCOLORS = ['#6366f1', '#14b8a6', '#f59e0b', '#ef4444', '#0ea5e9', '#22c55e', '#a855f7', '#f97316'];

const wAll = () => S.work || (S.work = []);
const wProjAll = () => S.workProj || (S.workProj = []);
const wMine = () => wAll().filter(w => w.by === me());
const wFind = id => wAll().find(w => w.id === id);
const wProj = id => id ? wProjAll().find(p => p.id === id) : null;
const wMyProj = () => wProjAll().filter(p => p.by === me());
const wDay = d => wMine().filter(w => w.date === d).sort((a, b) => a.at - b.at);
const wOverdue = () => wMine().filter(w => w.type === 'task' && w.state === 'open' && w.date && w.date < today()).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);

function wShort(s) {
  if (!s) return 'mai târziu';
  const t = today();
  if (s === t) return 'azi';
  if (s === addDays(t, 1)) return 'mâine';
  if (s === addDays(t, -1)) return 'ieri';
  const d = pd(s);
  return `${DAYS[d.getDay()].toLowerCase()} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

function wGlyph(w) {
  if (w.type === 'note') return '–';
  if (w.type === 'event') return '○';
  return { open: '•', done: '×', migrated: w.to ? '>' : '<', cancelled: '•' }[w.state] || '•';
}

function mkWork(o) {
  return { id: uid(), by: me(), date: today(), type: 'task', text: '', time: '', pri: false, state: 'open', proj: '', at: Date.now(), mig: 0, to: '', ...o };
}

/* mutare în stil bullet journal: dacă sarcina era deja pe o zi care a venit, rămâne acolo cu „>” și apare o copie pe ziua nouă */
function wMoveTo(w, to) {
  if (to === w.date) return w;
  if (w.type === 'task' && w.state === 'open' && w.date && w.date <= today()) {
    w.state = 'migrated'; w.to = to;
    const n = mkWork({ ...w, id: uid(), date: to, state: 'open', to: '', at: Date.now(), mig: (w.mig || 0) + 1, from: w.id });
    wAll().push(n); return n;
  }
  w.date = to; return w;
}

/* scriere rapidă: „- idee”, „o 14:30 call cu echipa”, „* urgent”, „#proiect” */
function wParse(raw) {
  let text = raw.trim(), type = ui.w.type, pri = ui.w.pri, time = '', proj = '';
  for (let k = 0; k < 4; k++) {
    let m;
    if ((m = text.match(/^[-–—]\s+/))) { type = 'note'; text = text.slice(m[0].length); }
    else if ((m = text.match(/^(o|○|O)\s+/))) { type = 'event'; text = text.slice(m[0].length); }
    else if ((m = text.match(/^[•.]\s+/))) { type = 'task'; text = text.slice(m[0].length); }
    else if ((m = text.match(/^[*★!]\s*/))) { pri = true; text = text.slice(m[0].length); }
    else if ((m = text.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)\s+/))) { time = `${pad(+m[1])}:${m[2]}`; text = text.slice(m[0].length); }
    else break;
  }
  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/u, (_, sp, name) => { proj = wProjByName(name, true).id; return sp; }).replace(/\s{2,}/g, ' ').trim();
  return { text, type, pri, time, proj };
}

function wProjByName(name, create) {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s_-]+/g, '');
  let p = wMyProj().find(x => norm(x.name) === norm(name));
  if (!p && create) {
    p = { id: uid(), by: me(), name: name.replace(/[_-]+/g, ' '), color: WCOLORS[wMyProj().length % WCOLORS.length], archived: false, at: Date.now() };
    wProjAll().push(p);
  }
  return p;
}

/* adăugare din formular (apelată din handler-ul de submit din app.js) */
function wAdd(f, raw) {
  const r = wParse(raw); if (!r.text) return false;
  const proj = r.proj || f.dataset.proj || '';
  const date = f.dataset.date ?? today();
  wAll().push(mkWork({ date, type: r.type, text: r.text, time: r.time, pri: r.pri, proj }));
  ui.w.pri = false;
  return true;
}

/* ---------------- vizualizări ---------------- */
function wRow(w, o = {}) {
  const p = wProj(w.proj);
  const meta = [];
  if (o.date) meta.push(wShort(w.date));
  if (w.state === 'migrated') meta.push(w.to ? `mutată → ${wShort(w.to)}` : 'mutată pe mai târziu');
  if (w.state === 'cancelled') meta.push('renunțat');
  if (w.state === 'open' && (w.mig || 0) >= 2) meta.push(`amânată de ${w.mig} ori`);
  const tag = p && !o.noProj ? `<span class="wproj" style="--c:${p.color}">#${esc(p.name)}</span>` : '';
  const plan = o.plan && w.type === 'task' && w.state === 'open' && w.date !== today();
  return `<div class="wrow t-${w.type} s-${w.state}${w.pri ? ' pri' : ''}">
    <button class="wb" data-act="w-tog" data-id="${w.id}" aria-label="${WTYPES[w.type][1]}: ${w.state === 'done' ? 'făcută' : 'deschisă'}">${wGlyph(w)}</button>
    <div class="wbody" data-act="w-open" data-id="${w.id}">
      <div class="wt">${w.pri ? '<b class="star">★</b>' : ''}${w.time ? `<span class="wtime">${w.time}</span>` : ''}${esc(w.text)}</div>
      ${tag || meta.length ? `<div class="wmeta">${tag}${meta.map(esc).join(' · ')}</div>` : ''}
    </div>
    ${o.migrate || plan ? `<button class="iconbtn small" data-act="w-move" data-id="${w.id}" data-to="${today()}">› Azi</button>` : ''}
    ${o.migrate ? `<button class="x" data-act="w-cancel" data-id="${w.id}" aria-label="Renunț la ea" title="Renunț la ea">×</button>` : ''}
  </div>`;
}

function wAddForm(date, proj = '') {
  const t = ui.w.type;
  return `<form class="wadd" data-form="work" ${date === '' ? 'data-date=""' : `data-date="${date}"`} data-proj="${proj}">
    <div class="wtypes">${Object.entries(WTYPES).map(([k, [g, l]]) =>
      `<button type="button" class="${t === k ? 'on' : ''}" data-act="w-type" data-v="${k}"><b>${g}</b> ${l}</button>`).join('')}</div>
    <div class="addrow"><button type="button" class="wpri ${ui.w.pri ? 'on' : ''}" data-act="w-pri" aria-label="Prioritate" aria-pressed="${ui.w.pri}" title="Prioritate">★</button><input type="text" name="text" placeholder="${proj ? 'Adaugă în proiect…' : 'Notează rapid…'}" autocomplete="off" enterkeyhint="done"><button>Adaugă</button></div>
  </form>`;
}

function wLegend() {
  const k = (g, l, c = '') => `<span><b class="${c}">${g}</b>${l}</span>`;
  return `<details class="card wkey"><summary>🔑 Cum se folosește</summary>
    <div class="wkeys">${k('•', 'sarcină')}${k('×', 'făcută')}${k('&gt;', 'mutată pe altă zi')}${k('&lt;', 'mutată pe mai târziu')}${k('•', 'la care ai renunțat', 'strike')}${k('○', 'întâlnire, call')}${k('–', 'notiță, idee')}${k('★', 'prioritate')}</div>
    <div class="hint">Scrii scurt, câte un rând. Atinge simbolul ca să bifezi, textul ca să editezi sau să muți.<br>
      Mai repede: începe rândul cu <code>-</code> pentru notiță, <code>o</code> pentru întâlnire, <code>*</code> pentru prioritate sau <code>14:30</code> pentru oră. Scrie <code>#nume</code> oriunde ca s-o pui într-un proiect (se creează singur).<br>
      Dimineața, ce a rămas deschis din zilele trecute apare sus la „De mutat”: o muți pe azi sau renunți la ea.</div>
  </details>`;
}

function viewMunca() {
  if (ui.w.v === 'luna') return wMonthView();
  if (ui.w.v === 'proj') { const p = wProj(ui.w.proj); return p ? wProjView(p) : wProjList(); }
  return wDayView();
}

function wDayView() {
  const d = ui.w.date, t = today();
  const items = wDay(d);
  const tasks = items.filter(w => w.type === 'task' && (w.state === 'open' || w.state === 'done'));
  const done = tasks.filter(w => w.state === 'done').length;
  const late = d === t ? wOverdue() : [];
  return `
    ${late.length ? `<div class="card wmig"><h2>📥 De mutat din zilele trecute <span class="count">${late.length}</span></h2>
      <div class="hint" style="margin-bottom:4px">Au rămas deschise. Le muți pe azi sau renunți la ele.</div>
      ${late.map(w => wRow(w, { date: 1, migrate: 1 })).join('')}
      ${late.length > 1 ? '<button class="btn ghost" style="width:100%;margin-top:10px" data-act="w-migall">Mută toate pe azi</button>' : ''}</div>` : ''}
    <div class="card wlog">
      <h2><span>📓 ${d === t ? 'Azi' : `<span class="cap" style="display:inline-block">${wShort(d)}</span>`}</span>${tasks.length ? ` <span class="count">${done} din ${tasks.length} făcute</span>` : ''}</h2>
      ${wAddForm(d)}
      ${items.length ? `<div class="wlist">${items.map(w => wRow(w)).join('')}</div>`
        : `<div class="empty">${d < t ? 'N-ai notat nimic în ziua asta.' : 'Nimic notat încă. Scrie ce ai de făcut azi, câte un rând.'}</div>`}
    </div>
    ${wLegend()}`;
}

function wMonthView() {
  const ref = pd(ui.w.month), y = ref.getFullYear(), m = ref.getMonth();
  const ym = `${y}-${pad(m + 1)}`, n = new Date(y, m + 1, 0).getDate(), t = today();
  const mine = wMine();
  const inM = mine.filter(w => w.date.startsWith(ym));
  const tk = inM.filter(w => w.type === 'task');
  const cnt = s => tk.filter(w => w.state === s).length;
  const stillOpen = tk.filter(w => w.state === 'open' && w.date < t).length;
  const later = mine.filter(w => w.date === '' && w.state === 'open' && w.type === 'task').sort((a, b) => b.pri - a.pri || a.at - b.at);
  const days = [];
  for (let k = 1; k <= n; k++) {
    const d = `${ym}-${pad(k)}`, its = inM.filter(w => w.date === d).sort((a, b) => a.at - b.at);
    if (!its.length && d !== t) continue;
    const dd = pd(d), done = its.filter(w => w.type === 'task' && w.state === 'done').length;
    const open = its.filter(w => w.type === 'task' && w.state === 'open').length;
    const show = its.filter(w => w.type === 'event' || w.pri).slice(0, 2);
    const lead = show.length ? show : its.filter(w => w.state !== 'migrated').slice(0, 1);
    days.push(`<button class="wmday ${d === t ? 'today' : ''}" data-act="w-day" data-date="${d}">
      <span class="dn"><b>${k}</b>${DAYS[dd.getDay()]}</span>
      <span class="dt">${lead.length ? lead.map(w => `${wGlyph(w)} ${w.time ? w.time + ' ' : ''}${esc(w.text)}`).join('<br>') : '<span class="muted">nimic notat</span>'}</span>
      <span class="dc">${done ? `<i class="ok">×${done}</i>` : ''}${open ? `<i>•${open}</i>` : ''}</span></button>`);
  }
  return `
    <div class="card"><div class="stats wstats">
      <div class="stat" style="--c:var(--${me()})"><b>${cnt('done')}</b><span>sarcini făcute</span></div>
      <div class="stat" style="--c:var(--muted)"><b>${cnt('migrated')}</b><span>mutate</span></div>
      <div class="stat" style="--c:var(--muted)"><b>${cnt('cancelled')}</b><span>renunțate</span></div>
      <div class="stat" style="--c:var(--danger)"><b>${stillOpen}</b><span>rămase în urmă</span></div>
    </div></div>
    <div class="card"><h2>🗓 Zilele lunii</h2>
      ${days.length ? days.join('') : '<div class="empty">Nimic notat luna asta.</div>'}</div>
    <div class="card"><h2>📌 Mai târziu <span class="count">fără dată</span></h2>
      ${wAddForm('')}
      ${later.length ? later.map(w => wRow(w, { plan: 1 })).join('') : '<div class="empty">Aici pui ce vrei să faci cândva, fără o zi anume. Le muți pe azi când te apuci.</div>'}</div>`;
}

function wProjStats(p) {
  const all = wMine().filter(w => w.proj === p.id && w.state !== 'migrated'), its = all.filter(w => w.type === 'task');
  return { open: its.filter(w => w.state === 'open').length, done: its.filter(w => w.state === 'done').length, other: all.length - its.length };
}

function wProjList() {
  const ps = wMyProj().sort((a, b) => a.at - b.at), act = ps.filter(p => !p.archived), arch = ps.filter(p => p.archived);
  const card = p => {
    const s = wProjStats(p), tot = s.open + s.done;
    return `<button class="wpcard" style="--c:${p.color}" data-act="w-proj" data-id="${p.id}">
      <span class="nm">#${esc(p.name)}</span>
      <span class="muted small">${tot ? `${s.done} din ${tot} făcute` : s.other ? `${s.other} ${s.other === 1 ? 'notiță sau întâlnire' : 'notițe și întâlniri'}` : 'gol'}${s.open ? ` · ${s.open} deschise` : ''}</span>
      <span class="pbar"><i style="width:${tot ? Math.round(s.done / tot * 100) : 0}%"></i></span></button>`;
  };
  return `<div class="card"><h2>📁 Proiecte</h2>
      <form class="addrow" data-form="wproj"><input type="text" name="text" placeholder="Proiect nou (ex. Client X, Lansare)…" autocomplete="off"><button>Adaugă</button></form>
      ${act.length ? `<div class="wpgrid">${act.map(card).join('')}</div>` : '<div class="empty">Un proiect strânge la un loc tot ce ține de un client sau de o temă. Poți crea unul și scriind <code>#nume</code> într-o intrare.</div>'}
    </div>
    ${arch.length ? `<details class="card"><summary class="muted">Arhivate (${arch.length})</summary><div class="wpgrid" style="margin-top:10px">${arch.map(card).join('')}</div></details>` : ''}`;
}

function wProjView(p) {
  const its = wMine().filter(w => w.proj === p.id && w.state !== 'migrated');
  const ord = (a, b) => (a.date || '0').localeCompare(b.date || '0') || b.pri - a.pri || a.at - b.at;
  const open = its.filter(w => w.type === 'task' && w.state === 'open').sort(ord);
  const notes = its.filter(w => w.type !== 'task').sort((a, b) => b.at - a.at);
  const closed = its.filter(w => w.type === 'task' && w.state !== 'open').sort((a, b) => b.at - a.at);
  return `<button class="iconbtn" style="margin-bottom:10px" data-act="w-proj" data-id="">‹ Proiecte</button>
    <div class="card" style="border-top:4px solid ${p.color}">
      <h2><span>#${esc(p.name)}${p.archived ? ' <span class="tag">arhivat</span>' : ''}</span>
        <span style="display:flex;gap:6px"><button class="iconbtn small" data-act="w-prename" data-id="${p.id}">✏️</button>
        <button class="iconbtn small" data-act="w-parch" data-id="${p.id}">${p.archived ? 'Scoate din arhivă' : 'Arhivează'}</button>
        <button class="iconbtn small" data-act="w-pdel" data-id="${p.id}" aria-label="Șterge proiectul">🗑</button></span></h2>
      ${wAddForm('', p.id)}
      <div class="hint" style="margin:-4px 0 6px">Ce adaugi aici nu are dată. Apasă „› Azi” când te apuci de ea.</div>
      ${open.length ? open.map(w => wRow(w, { date: 1, noProj: 1, plan: 1 })).join('') : '<div class="empty">Nicio sarcină deschisă.</div>'}
    </div>
    ${notes.length ? `<div class="card"><h2>Notițe și întâlniri <span class="count">${notes.length}</span></h2>${notes.map(w => wRow(w, { date: 1, noProj: 1 })).join('')}</div>` : ''}
    ${closed.length ? `<details class="card"><summary class="muted">Făcute și renunțate (${closed.length})</summary>${closed.map(w => wRow(w, { date: 1, noProj: 1 })).join('')}</details>` : ''}`;
}

/* cardul de pe „Azi” */
function wAziCard() {
  if (!wMine().length) return '';
  const its = wDay(today()).filter(w => w.state === 'open' && w.type !== 'note');
  const late = wOverdue().length;
  return `<div class="card"><h2>💼 Muncă azi <button class="iconbtn small" data-act="w-go">Jurnal</button></h2>
    ${late ? `<button class="wlate" data-act="w-go">📥 ${late} ${late === 1 ? 'sarcină rămasă' : 'sarcini rămase'} din zilele trecute</button>` : ''}
    ${its.length ? its.map(w => wRow(w)).join('') : '<div class="empty">Nimic deschis pentru azi.</div>'}</div>`;
}

/* ---------------- foaia de detalii ---------------- */
function wSheet(id) {
  const w = wFind(id); if (!w) return;
  const ps = wMyProj().filter(p => !p.archived || p.id === w.proj);
  const isTask = w.type === 'task';
  const hist = [];
  if (w.mig) hist.push(`Mutată de ${w.mig} ${w.mig === 1 ? 'dată' : 'ori'}`);
  if (w.state === 'migrated') hist.push(w.to ? `Copia e pe ${wShort(w.to)}` : 'Copia e la „Mai târziu”');
  openSheet(`
    <form data-form="wedit" data-id="${w.id}">
      <div class="sheet-h"><h3><span class="wglyph">${wGlyph(w)}</span> ${WTYPES[w.type][1]}</h3><button type="button" class="x" data-act="close">×</button></div>
      <div class="field"><textarea name="text" rows="2" required>${esc(w.text)}</textarea></div>
      <div class="field"><div class="chips">${Object.entries(WTYPES).map(([k, [g, l]]) =>
        `<label><input type="radio" name="type" value="${k}" ${w.type === k ? 'checked' : ''}><span><b>${g}</b> ${l}</span></label>`).join('')}
        <label style="--c:#f59e0b"><input type="checkbox" name="pri" ${w.pri ? 'checked' : ''}><span>★ Prioritate</span></label></div></div>
      <div class="field"><div class="lab">Când</div>
        <div class="inline"><input type="date" name="date" value="${w.date}"><input type="time" name="time" value="${w.time}" style="max-width:120px"></div>
        <div class="hint" style="margin-top:4px">Fără dată = „Mai târziu”. Ora e opțională.</div></div>
      <div class="field"><div class="lab">Proiect</div>
        <select name="proj"><option value="">Fără proiect</option>${ps.map(p => `<option value="${p.id}" ${w.proj === p.id ? 'selected' : ''}>#${esc(p.name)}</option>`).join('')}</select></div>
      ${hist.length ? `<div class="hint" style="margin-bottom:10px">↻ ${hist.join(' · ')}</div>` : ''}
      <button class="btn" style="width:100%">Salvează</button>
    </form>
    ${isTask && w.state !== 'migrated' ? `<div class="actions">
      ${w.state === 'open' ? `<button class="btn ghost" data-act="w-set" data-id="${w.id}" data-v="done">× Făcută</button>
        <button class="btn ghost" data-act="w-move" data-id="${w.id}" data-to="${addDays(w.date && w.date > today() ? w.date : today(), 1)}" data-sheet="1">› Mâine</button>
        <button class="btn ghost" data-act="w-move" data-id="${w.id}" data-to="" data-sheet="1">‹ Mai târziu</button>`
        : `<button class="btn ghost" data-act="w-set" data-id="${w.id}" data-v="open">↺ Redeschide</button>`}
      ${w.state === 'open' ? `<button class="btn ghost" data-act="w-set" data-id="${w.id}" data-v="cancelled">Renunț la ea</button>` : ''}
    </div>` : ''}
    <div class="actions">
      <button class="btn ghost" data-act="w-cal" data-id="${w.id}">📅 Pune în calendar</button>
      <button class="btn danger" data-act="w-del" data-id="${w.id}">🗑 Șterge</button>
    </div>`);
}

function wSaveSheet(f) {
  const w = wFind(f.dataset.id); if (!w) return closeSheet();
  const fd = new FormData(f);
  const text = (fd.get('text') || '').trim(); if (!text) return;
  Object.assign(w, { text, type: fd.get('type') || w.type, pri: fd.get('pri') === 'on', time: fd.get('time') || '', proj: fd.get('proj') || '' });
  wMoveTo(w, fd.get('date') || '');
  save(); closeSheet(); render();
}

/* ---------------- acțiuni (se adaugă în ACT din app.js) ---------------- */
const WORK_ACT = {
  'w-v': d => { ui.w.v = d.v; if (d.v === 'proj') ui.w.proj = null; window.scrollTo(0, 0); },
  'w-go': () => { ui.tab = 'munca'; ui.w.v = 'zi'; ui.w.date = today(); window.scrollTo(0, 0); },
  'w-nav': d => {
    const n = +d.v;
    if (ui.w.v === 'luna') { const x = pd(ui.w.month); ui.w.month = n ? ds(new Date(x.getFullYear(), x.getMonth() + n, 1)) : today(); }
    else ui.w.date = n ? addDays(ui.w.date, n) : today();
  },
  'w-day': d => { ui.w.v = 'zi'; ui.w.date = d.date; window.scrollTo(0, 0); },
  'w-type': (d, el) => {
    ui.w.type = d.v;
    el.parentElement.querySelectorAll('[data-act="w-type"]').forEach(b => b.classList.toggle('on', b === el));
    el.closest('form').querySelector('input[name=text]').focus();
    return false;
  },
  'w-pri': (d, el) => { ui.w.pri = !ui.w.pri; el.classList.toggle('on', ui.w.pri); el.setAttribute('aria-pressed', ui.w.pri); el.closest('form').querySelector('input[name=text]').focus(); return false; },
  'w-tog': d => {
    const w = wFind(d.id); if (!w) return;
    if (w.type !== 'task' || w.state === 'migrated') { wSheet(w.id); return false; }
    w.state = w.state === 'open' ? 'done' : 'open';
    w.doneAt = w.state === 'done' ? Date.now() : 0;
    save();
  },
  'w-open': d => { wSheet(d.id); return false; },
  'w-set': d => { const w = wFind(d.id); w.state = d.v; w.doneAt = d.v === 'done' ? Date.now() : 0; save(); closeSheet(); },
  'w-move': d => { wMoveTo(wFind(d.id), d.to); save(); if (d.sheet) closeSheet(); },
  'w-migall': () => { wOverdue().forEach(w => wMoveTo(w, today())); save(); },
  'w-cancel': d => { wFind(d.id).state = 'cancelled'; save(); },
  'w-del': d => {
    const w = wFind(d.id);
    if (!confirm(`Ștergi „${w.text}”?`)) return false;
    S.work = wAll().filter(x => x.id !== d.id); save(); closeSheet();
  },
  'w-cal': d => {
    const w = wFind(d.id); closeSheet();
    showEditor(mkEvent({ title: w.text, start: w.date && w.date >= today() ? w.date : today(), time: w.time || fmtMin(Math.min(22 * 60, Math.ceil(nowMin() / 30) * 30)), who: [me()], cat: 'munca', notes: wProj(w.proj) ? '#' + wProj(w.proj).name : '' }), true);
    return false;
  },
  'w-proj': d => { ui.w.v = 'proj'; ui.w.proj = d.id || null; window.scrollTo(0, 0); },
  'w-prename': d => {
    const p = wProj(d.id), n = prompt('Numele proiectului', p.name);
    if (n && n.trim()) { p.name = n.trim(); save(); }
  },
  'w-parch': d => { const p = wProj(d.id); p.archived = !p.archived; save(); if (p.archived) ui.w.proj = null; },
  'w-pdel': d => {
    const p = wProj(d.id);
    if (!confirm(`Ștergi proiectul „${p.name}”? Intrările rămân în jurnal, doar fără proiect.`)) return false;
    wAll().forEach(w => { if (w.proj === p.id) w.proj = ''; });
    S.workProj = wProjAll().filter(x => x.id !== p.id); ui.w.proj = null; save();
  },
};
