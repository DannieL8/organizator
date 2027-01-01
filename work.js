'use strict';
/* Jurnal de muncă, în stil bullet journal.
   E personal: fiecare își vede doar jurnalul lui (intrările au `by`). Se sincronizează ca backup.
   Intrare: { id, by, date ('' = mai târziu), type: task|event|note, text, time, pri, state: open|done|migrated|cancelled,
              proj, at, mig (de câte ori a fost mutată), to (unde a fost mutată) } */

const WTYPES = { task: 'Sarcină', event: 'Eveniment', note: 'Notiță' };
/* culorile nu se mai văd (în aplicație culoarea înseamnă doar persoana), dar rămân salvate pentru versiunile mai vechi */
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
/* semnele de bullet journal, desenate: punct, cerc, liniuță, × și săgeți */
const SIGN = {
  dot: '<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>', ring: '<circle cx="12" cy="12" r="5.500"/>', dash: '<path d="M6 12h12"/>',
  cross: '<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>', next: '<path d="m9 6 6.500 6L9 18"/>', later: '<path d="M15 6 8.500 12l6.500 6"/>',
};
const sign = (k, s = 24) => `<svg class="sign" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SIGN[k]}</svg>`;
const wSign = (w, s) => sign(w.type === 'note' ? 'dash' : w.type === 'event' ? 'ring' : { open: 'dot', done: 'cross', migrated: w.to ? 'next' : 'later', cancelled: 'dot' }[w.state] || 'dot', s);
const W_SAY = { open: 'deschisă', done: 'făcută', migrated: 'mutată', cancelled: 'ai renunțat la ea' };

function wRow(w, o = {}) {
  const p = wProj(w.proj), meta = [];
  if (o.date) meta.push(cap(wShort(w.date)));
  if (w.time) meta.push(w.time);
  if (p && !o.noProj) meta.push(p.name);
  if (w.state === 'migrated') meta.push(w.to ? `mutată pe ${wShort(w.to)}` : 'mutată pe mai târziu');
  if (w.state === 'cancelled') meta.push('ai renunțat la ea');
  if (w.state === 'open' && (w.mig || 0) >= 2) meta.push(`amânată de ${w.mig} ori`);
  const move = o.migrate || (o.plan && w.type === 'task' && w.state === 'open' && w.date !== today());
  return `<div class="wrow t-${w.type} s-${w.state}">
    <button class="wb" data-act="w-tog" data-id="${w.id}" aria-label="${WTYPES[w.type]}${w.type === 'task' ? ', ' + W_SAY[w.state] : ''}: ${esc(w.text)}">${wSign(w)}</button>
    <button class="grow" data-act="w-open" data-id="${w.id}"><b>${w.pri ? `<span class="star">${ic('stea', 16, 1.8)}<span class="sr">prioritar</span></span>` : ''}${esc(w.text)}</b>${meta.length ? `<small>${meta.map(esc).join(', ')}</small>` : ''}</button>
    ${move ? `<button class="pill" data-act="w-move" data-id="${w.id}" data-to="${today()}" aria-label="Mută pe azi: ${esc(w.text)}">Pe azi</button>` : ''}
    ${o.migrate ? `<button class="ib mut" data-act="w-cancel" data-id="${w.id}" aria-label="Renunț la ea: ${esc(w.text)}">${ic('x', 18, 2)}</button>` : ''}</div>`;
}

/* câmpul de scriere rapidă, mereu jos, deasupra barei */
function wAddForm(date, proj = '', hint = 'Notează rapid, #proiect') {
  const t = ui.w.type;
  return `<div class="addbar"><form class="addtwo" data-form="work" data-date="${date}" data-proj="${proj}">
    <div class="types" role="group" aria-label="Ce notezi">${Object.entries(WTYPES).map(([k, l]) =>
      `<button type="button" class="${t === k ? 'on' : ''}" aria-pressed="${t === k}" data-act="w-type" data-v="${k}">${sign({ task: 'dot', event: 'ring', note: 'dash' }[k], 22)}${l}</button>`).join('')}</div>
    <div class="line"><input type="text" name="text" placeholder="${hint}" aria-label="${hint}" autocomplete="off" enterkeyhint="done"><button type="button" class="ib pri ${ui.w.pri ? 'on' : ''}" data-act="w-pri" aria-label="Prioritate" aria-pressed="${ui.w.pri}">${ic('stea', 21)}</button><button class="send" aria-label="Adaugă în jurnal">${ic('plus', 22, 2.3)}</button></div></form></div>`;
}

function wLegend() {
  const k = (g, l) => `<span>${sign(g, 22)}${l}</span>`;
  return `<details class="tview"><summary>Cum se folosește${ic('down', 15, 2)}</summary>
    <div class="keys">${k('dot', 'sarcină')}${k('cross', 'făcută')}${k('ring', 'întâlnire')}${k('dash', 'notiță, idee')}${k('next', 'mutată pe altă zi')}${k('later', 'pe mai târziu')}</div>
    <div class="hint">Atinge semnul ca să bifezi, textul ca să editezi sau să muți.<br>Mai repede: începe rândul cu <code>-</code> pentru notiță, <code>o</code> pentru întâlnire, <code>*</code> pentru prioritate sau <code>14:30</code> pentru oră. Scrie <code>#nume</code> oriunde ca să pui intrarea într-un proiect. Proiectul se creează singur.</div></details>`;
}

const wSeg = () => `<div style="margin-top:16px">${segHtml('w-v', [['zi', 'Zi'], ['luna', 'Lună'], ['proj', 'Proiecte']], ui.w.v)}</div>`;
function viewMunca() {
  if (ui.w.v === 'luna') return wMonthView();
  if (ui.w.v === 'proj') { const p = wProj(ui.w.proj); return p ? wProjView(p) : wProjList(); }
  return wDayView();
}

function wDayView() {
  const d = ui.w.date, t = today(), items = wDay(d), late = d === t ? wOverdue() : [];
  const nav = navRow('w-nav', cap(longDate(d)), { prev: 'Ziua dinainte', next: 'Ziua următoare', now: d === t ? '' : 'Azi', pick: `<input type="date" value="${d}" data-change="wgoto" aria-label="Alege data">` });
  const one = late.length === 1 ? late[0] : null;
  const carry = one ? `<div class="carry"><button class="grow" data-act="w-open" data-id="${one.id}"><b>${esc(one.text)}</b><small>Rămasă ${one.date === addDays(t, -1) ? 'de ieri' : 'din ' + wShort(one.date)}</small></button>
      <button class="btn" data-act="w-move" data-id="${one.id}" data-to="${t}">Mută pe azi</button><button class="ib" data-act="w-cancel" data-id="${one.id}" aria-label="Renunț la ea">${ic('x', 20, 2)}</button></div>`
    : late.length ? `<section><div class="h2"><h2>Rămase din zilele trecute</h2><button class="pill" data-act="w-migall">Toate pe azi</button></div>${late.map(w => wRow(w, { date: 1, migrate: 1 })).join('')}</section>` : '';
  const tasks = items.filter(w => w.type === 'task' && (w.state === 'open' || w.state === 'done')), done = tasks.filter(w => w.state === 'done').length;
  return `<div class="narrow">${wSeg()}${nav}${carry}<section style="margin-top:12px">${late.length > 1 ? `<div class="h2"><h2>Azi</h2></div>` : ''}${items.length ? items.map(w => wRow(w)).join('')
    : `<div class="empty">${d < t ? 'N-ai notat nimic în ziua asta.' : 'Nimic notat încă. Scrie jos ce ai de făcut, câte un rând.'}</div>`}
    ${tasks.length ? `<div class="hint" style="padding-top:10px">${done} din ${plural(tasks.length, 'sarcină făcută', 'sarcini făcute')}</div>` : ''}</section>${wLegend()}</div>${wAddForm(d)}`;
}

function wMonthView() {
  const ref = pd(ui.w.month), y = ref.getFullYear(), m = ref.getMonth(), ym = `${y}-${pad(m + 1)}`, n = new Date(y, m + 1, 0).getDate(), t = today();
  const mine = wMine(), inM = mine.filter(w => w.date.startsWith(ym)), tk = inM.filter(w => w.type === 'task'), cnt = s => tk.filter(w => w.state === s).length;
  const left = tk.filter(w => w.state === 'open' && w.date < t).length;
  const later = mine.filter(w => w.date === '' && w.state === 'open' && w.type === 'task').sort((a, b) => b.pri - a.pri || a.at - b.at);
  const days = [];
  for (let k = 1; k <= n; k++) {
    const d = `${ym}-${pad(k)}`, its = inM.filter(w => w.date === d).sort((a, b) => a.at - b.at);
    if (!its.length && d !== t) continue;
    const done = its.filter(w => w.type === 'task' && w.state === 'done').length, open = its.filter(w => w.type === 'task' && w.state === 'open').length;
    const show = its.filter(w => w.type === 'event' || w.pri).slice(0, 2), lead = show.length ? show : its.filter(w => w.state !== 'migrated').slice(0, 1);
    days.push(`<button class="day1" data-act="w-day" data-date="${d}"><span class="l"><b>${k}</b>${DAYS[pd(d).getDay()]}</span>
      <span class="m">${lead.length ? lead.map(w => `<span>${wSign(w, 18)}<span>${w.time ? w.time + ' ' : ''}${esc(w.text)}</span></span>`).join('') : '<span class="muted">nimic notat</span>'}</span>
      <span class="c">${done ? plural(done, 'făcută', 'făcute') : ''}${done && open ? '<br>' : ''}${open ? plural(open, 'deschisă', 'deschise') : ''}</span></button>`);
  }
  const st = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  return `<div class="narrow">${wSeg()}${navRow('w-nav', `${cap(MONTHS[m])} ${y}`, { prev: 'Luna dinainte', next: 'Luna următoare', now: ym === t.slice(0, 7) ? '' : 'Luna asta' })}
    ${tk.length ? `<div class="stats">${st(cnt('done'), 'sarcini făcute')}${st(left, 'rămase în urmă')}${st(cnt('migrated'), 'mutate')}${st(cnt('cancelled'), 'la care ai renunțat')}</div>` : ''}
    <section><div class="h2"><h2>Zilele lunii</h2></div>${days.length ? days.join('') : '<div class="empty">Nimic notat luna asta.</div>'}</section>
    <section><div class="h2"><h2>Mai târziu</h2><span class="r">fără dată</span></div>${later.length ? later.map(w => wRow(w, { plan: 1 })).join('') : '<div class="empty">Aici pui ce vrei să faci cândva. Le muți pe azi când te apuci.</div>'}</section></div>${wAddForm('', '', 'Pentru mai târziu')}`;
}

function wProjStats(p) {
  const all = wMine().filter(w => w.proj === p.id && w.state !== 'migrated'), its = all.filter(w => w.type === 'task');
  return { open: its.filter(w => w.state === 'open').length, done: its.filter(w => w.state === 'done').length, other: all.length - its.length };
}

function wProjList() {
  const ps = wMyProj().sort((a, b) => a.at - b.at), act = ps.filter(p => !p.archived), arch = ps.filter(p => p.archived);
  const row = p => { const s = wProjStats(p), tot = s.open + s.done;
    return `<button class="proj" data-act="w-proj" data-id="${p.id}"><b>${esc(p.name)}</b><small>${tot ? `${s.done} din ${tot} făcute${s.open ? `, ${plural(s.open, 'deschisă', 'deschise')}` : ''}` : s.other ? plural(s.other, 'notiță sau întâlnire', 'notițe și întâlniri') : 'Gol'}</small>${tot ? `<span class="meter"><i style="width:${s.done / tot * 100}%"></i></span>` : ''}</button>`; };
  return `<div class="narrow">${wSeg()}<section>${act.length ? act.map(row).join('') : '<div class="empty">Un proiect strânge la un loc tot ce ține de un client sau de o temă. Poți crea unul și scriind <code>#nume</code> într-o intrare.</div>'}</section>
    ${arch.length ? `${fold('arch', plural(arch.length, 'arhivat', 'arhivate'))}${ui.fold.arch ? arch.map(row).join('') : ''}` : ''}</div>
    <div class="addbar"><form class="addone" data-form="wproj"><input type="text" name="text" placeholder="Proiect nou" aria-label="Proiect nou" autocomplete="off" enterkeyhint="done" maxlength="60"><button class="send" aria-label="Creează proiectul">${ic('plus', 22, 2.3)}</button></form></div>`;
}

function wProjView(p) {
  const its = wMine().filter(w => w.proj === p.id && w.state !== 'migrated'), ord = (a, b) => (a.date || '0').localeCompare(b.date || '0') || b.pri - a.pri || a.at - b.at;
  const open = its.filter(w => w.type === 'task' && w.state === 'open').sort(ord), notes = its.filter(w => w.type !== 'task').sort((a, b) => b.at - a.at);
  const closed = its.filter(w => w.type === 'task' && w.state !== 'open').sort((a, b) => b.at - a.at), o = { date: 1, noProj: 1 };
  return `<div class="narrow"><button class="back" style="margin-top:8px" data-act="w-proj" data-id="">${ic('left', 20, 2.2)}Proiecte</button><h2 class="pageh">${esc(p.name)}</h2>${p.archived ? '<div class="hint">Arhivat</div>' : ''}
    <section>${open.length ? open.map(w => wRow(w, { ...o, plan: 1 })).join('') : '<div class="empty">Nicio sarcină deschisă. Ce adaugi aici nu are dată, o muți pe azi când te apuci de ea.</div>'}</section>
    ${notes.length ? `<section><div class="h2"><h2>Notițe și întâlniri</h2></div>${notes.map(w => wRow(w, o)).join('')}</section>` : ''}
    ${closed.length ? `${fold('closed', plural(closed.length, 'încheiată', 'încheiate'))}${ui.fold.closed ? closed.map(w => wRow(w, o)).join('') : ''}` : ''}
    <div class="actions"><button class="btn soft" data-act="w-prename" data-id="${p.id}">${ic('edit', 19)}Redenumește</button><button class="btn soft" data-act="w-parch" data-id="${p.id}">${ic('arhiva', 19)}${p.archived ? 'Scoate din arhivă' : 'Arhivează'}</button>
      <button class="btn red" data-act="w-pdel" data-id="${p.id}">${ic('gunoi', 19)}Șterge</button></div></div>${wAddForm('', p.id, 'Adaugă în proiect')}`;
}

/* pe „Azi”: ce a rămas deschis în jurnal */
function wAziCard() {
  if (!wMine().length) return '';
  const its = wDay(today()).filter(w => w.state === 'open' && w.type !== 'note'), late = wOverdue().length;
  if (!its.length && !late) return '';
  return `<section class="card"><div class="h2"><h2>Din jurnal</h2><button class="r" data-act="w-go">Doar tu${ic('right', 16, 2)}</button></div>${its.map(w => wRow(w)).join('')}
    ${late ? `<button class="goto" data-act="w-go"><span>${late === 1 ? 'O sarcină rămasă' : `${late} sarcini rămase`} din zilele trecute</span>${ic('right', 18, 2)}</button>` : ''}</section>`;
}

/* ---------------- foaia de detalii ---------------- */
function wSheet(id) {
  const w = wFind(id); if (!w) return;
  const ps = wMyProj().filter(p => !p.archived || p.id === w.proj), hist = [], b = (act, v, i, l) => `<button class="btn soft" data-act="${act}" data-id="${w.id}" ${v}>${i}${l}</button>`;
  if (w.mig) hist.push(`Mutată de ${w.mig} ${w.mig === 1 ? 'dată' : 'ori'}`);
  if (w.state === 'migrated') hist.push(w.to ? `Copia e pe ${wShort(w.to)}` : 'Copia e la „Mai târziu”');
  const next = addDays(w.date && w.date > today() ? w.date : today(), 1);
  openSheet(`<form data-form="wedit" data-id="${w.id}"><div class="sbar"><button type="button" class="txt ink" data-act="close">Renunță</button><button class="btn">Salvează</button></div>
      <label class="fld" style="margin-top:4px"><span class="lab">Ce notezi</span><textarea class="in" name="text" rows="2" required>${esc(w.text)}</textarea></label>
      <div class="fld"><div class="chips">${Object.entries(WTYPES).map(([k, l]) => `<label><input type="radio" name="type" value="${k}" ${w.type === k ? 'checked' : ''}><span>${sign({ task: 'dot', event: 'ring', note: 'dash' }[k], 20)}${l}</span></label>`).join('')}
        <label><input type="checkbox" name="pri" ${w.pri ? 'checked' : ''}><span>${ic('stea', 19)}Prioritate</span></label></div></div>
      <div class="two"><label class="fld"><span class="lab">Ziua</span><input class="in" type="date" name="date" value="${w.date}"></label><label class="fld"><span class="lab">Ora (opțional)</span><input class="in" type="time" name="time" value="${w.time}"></label></div>
      <p class="hint" style="margin-top:6px">Fără zi, intrarea stă la „Mai târziu”.</p>
      <label class="fld"><span class="lab">Proiect</span><select class="in" name="proj"><option value="">Fără proiect</option>${ps.map(p => `<option value="${p.id}" ${w.proj === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      ${hist.length ? `<p class="hint" style="margin-top:12px">${hist.join('. ')}.</p>` : ''}</form>
    <div class="actions">${w.type === 'task' && w.state === 'open' ? b('w-set', 'data-v="done"', sign('cross', 20), 'Făcută') + b('w-move', `data-to="${next}" data-sheet="1"`, sign('next', 20), cap(wShort(next))) + b('w-move', 'data-to="" data-sheet="1"', sign('later', 20), 'Mai târziu') + b('w-set', 'data-v="cancelled"', ic('x', 19, 2), 'Renunț la ea')
      : w.type === 'task' && w.state !== 'migrated' ? b('w-set', 'data-v="open"', ic('inapoi', 19), 'Redeschide') : ''}
      ${b('w-cal', '', ic('cal', 19), 'Pune în calendar')}<button class="btn red" data-act="w-del" data-id="${w.id}">${ic('gunoi', 19)}Șterge</button></div>`);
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
    el.parentElement.querySelectorAll('[data-act="w-type"]').forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); });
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
