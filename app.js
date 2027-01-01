'use strict';
/* Organizator · Noi doi — calendar comun, rutine și liste pentru un cuplu.
   Datele stau local (localStorage) și se sincronizează cu contul (sync.js, auth.js). */

const KEY = 'organizator.v1';
const PX = 64 / 60; // pixeli per minut în vizualizarea pe zi
const NB = '\u00a0';   // spațiu care nu se rupe: „1 h 15 min” rămâne pe un rând
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const $ = (s, el = document) => el.querySelector(s);

const DAYS = ['Dum', 'Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm'];
const DAYS_LONG = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
/* categoria: numele și iconița din ui.js */
const CATS = {
  rutina: ['Rutină', 'repeat'], sport: ['Sport', 'sport'], timp: ['Timp în doi', 'inima'], munca: ['Muncă', 'serv'],
  casa: ['Casă', 'casa'], sanatate: ['Sănătate', 'puls'], social: ['Social', 'oameni'], studiu: ['Studiu', 'carte'], altele: ['Altele', 'tag'],
};

/* ---------------- date helpers ---------------- */
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ds(d); };
const today = () => ds(new Date());
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmtMin = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const mondayOf = s => addDays(s, -((pd(s).getDay() + 6) % 7));
const dur = m => (m >= 60 ? `${Math.floor(m / 60)}${NB}h${m % 60 ? `${NB}${m % 60}${NB}min` : ''}` : `${m}${NB}min`);
const longDate = s => { const d = pd(s); return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };

/* ---------------- state ---------------- */
let S;
S = load();
const ui = { tab: 'azi', cal: 'zi', date: today(), listTab: 'sarcini', scrolled: false, menu: false, back: 'azi', from: 'ritm', fold: {},
  w: { v: 'zi', date: today(), month: today(), proj: null, type: 'task', pri: false }, an: { p: 'sapt', ref: today(), noWork: true } };

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.version === 1) return migrate(s); } catch (e) { /* ignore */ }
  const s = blank(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
}
function blank() { return { ...seed(), events: [], tasks: [], shop: [], work: [], workProj: [] }; }
/* o singură dată: munca recurentă devine „se bifează automat” */
function migrate(s) {
  s.work ||= []; s.workProj ||= [];
  if (!s.autoInit) { s.events.forEach(e => { if (e.cat === 'munca' && e.repeat.type !== 'none') e.auto = true; }); s.autoInit = true; localStorage.setItem(KEY, JSON.stringify(s)); }
  return s;
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); if (typeof syncChanged === 'function') syncChanged(); }
const me = () => S.me;
const other = () => (S.me === 'a' ? 'b' : 'a');
const pname = p => S.people[p].name;

function mkEvent(o) {
  return {
    id: uid(), title: '', start: today(), allDay: false, time: '09:00', duration: 60, who: [S ? S.me : 'a'], cat: 'altele',
    repeat: { type: 'none', interval: 1, days: [], until: '' }, steps: [], notes: '', reminder: 0, auto: false,
    done: {}, stepsDone: {}, skip: [], ...o,
  };
}

function seed() {
  const mon = mondayOf(today());
  const r = (type, days = [], interval = 1) => ({ type, interval, days, until: '' });
  const E = o => mkEvent({ start: mon, ...o });
  const P1 = uid(); let at = 0;
  const W = o => ({ id: uid(), by: 'a', date: today(), type: 'task', text: '', time: '', pri: false, state: 'open', proj: '', at: ++at, mig: 0, to: '', ...o });
  return {
    version: 1, me: 'a', scope: 'noi', notify: false, dayStart: 6, autoInit: true,
    people: { a: { name: 'El', color: '#2F55E0' }, b: { name: 'Ea', color: '#FFC233' } },
    events: [
      E({ title: 'Rutina de dimineață', who: ['a'], time: '07:00', duration: 30, cat: 'rutina', repeat: r('daily'), steps: ['Apă + vitamine', '10 min stretching', 'Planific ziua'] }),
      E({ title: 'Rutina de dimineață', who: ['b'], time: '07:15', duration: 40, cat: 'rutina', repeat: r('daily'), steps: ['Yoga 15 min', 'Jurnal', 'Skincare'] }),
      E({ title: 'Muncă', who: ['a'], time: '09:00', duration: 480, cat: 'munca', repeat: r('weekdays'), auto: true }),
      E({ title: 'Muncă', who: ['b'], time: '08:30', duration: 510, cat: 'munca', repeat: r('weekdays'), auto: true }),
      E({ title: 'Sală împreună', who: ['a', 'b'], time: '18:30', duration: 75, cat: 'sport', repeat: r('weekly', [1, 3, 5]), reminder: 30, steps: ['Încălzire', 'Antrenament', 'Stretching'] }),
      E({ title: 'Pilates', who: ['b'], time: '19:00', duration: 60, cat: 'sport', repeat: r('weekly', [2, 4]) }),
      E({ title: 'Alergare', who: ['a'], time: '19:00', duration: 45, cat: 'sport', repeat: r('weekly', [2]) }),
      E({ title: 'Cină împreună', who: ['a', 'b'], time: '20:30', duration: 45, cat: 'timp', repeat: r('daily') }),
      E({ title: 'Citit', who: ['a'], time: '22:15', duration: 30, cat: 'rutina', repeat: r('daily') }),
      E({ title: 'Rutina de seară', who: ['b'], time: '22:00', duration: 30, cat: 'rutina', repeat: r('daily'), steps: ['Skincare', 'Citit 20 min'] }),
      E({ title: 'Date night', who: ['a', 'b'], time: '19:00', duration: 180, cat: 'timp', repeat: r('weekly', [6]), reminder: 60 }),
      E({ title: 'Cumpărături săptămânale', who: ['a', 'b'], time: '11:00', duration: 90, cat: 'casa', repeat: r('weekly', [0]) }),
      E({ title: 'Plata chiriei', who: ['a', 'b'], allDay: true, start: ds(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), cat: 'casa', repeat: r('monthly') }),
      E({ title: 'Ședință proiect', who: ['a'], start: addDays(mon, 3), time: '14:00', duration: 90, cat: 'munca' }),
      E({ title: 'Cafea cu o prietenă', who: ['b'], start: addDays(mon, 5), time: '10:30', duration: 60, cat: 'social' }),
    ],
    tasks: [
      { id: uid(), text: 'Plătește facturile', who: 'both', due: addDays(today(), 1), done: false, by: 'a' },
      { id: uid(), text: 'Programare la dentist', who: 'b', due: '', done: false, by: 'b' },
      { id: uid(), text: 'Schimbat uleiul la mașină', who: 'a', due: addDays(today(), 5), done: false, by: 'a' },
      { id: uid(), text: 'Rezervare vacanță de vară', who: 'both', due: '', done: false, by: 'b' },
    ],
    workProj: [{ id: P1, by: 'a', name: 'Ofertă', color: '#6366f1', archived: false, at: 1 }],
    work: [
      W({ date: addDays(today(), -1), text: 'Răspuns la emailuri', state: 'done' }),
      W({ date: addDays(today(), -1), text: 'Trimite oferta către client', proj: P1 }),
      W({ type: 'event', time: '10:00', text: 'Call cu echipa' }),
      W({ text: 'Pregătește prezentarea', pri: true, proj: P1 }),
      W({ text: 'Actualizează raportul săptămânal' }),
      W({ type: 'note', text: 'Idee: șablon pentru oferte' }),
      W({ date: '', text: 'Curățenie în fișiere', proj: '' }),
    ],
    shop: [
      { id: uid(), text: 'Ouă', done: false, by: 'a' },
      { id: uid(), text: 'Avocado', done: false, by: 'b' },
      { id: uid(), text: 'Lapte de ovăz', done: false, by: 'b' },
      { id: uid(), text: 'Piept de pui', done: true, by: 'a' },
    ],
  };
}

/* ---------------- recurrence ---------------- */
function occursOn(e, date) {
  if (date < e.start) return false;
  const r = e.repeat || { type: 'none' };
  if (r.until && date > r.until) return false;
  if (e.skip?.includes(date)) return false;
  const iv = Math.max(1, +r.interval || 1);
  const diff = dayNum(date) - dayNum(e.start);
  const wd = pd(date).getDay();
  switch (r.type) {
    case 'none': return date === e.start;
    case 'daily': return diff % iv === 0;
    case 'weekdays': return wd >= 1 && wd <= 5;
    case 'weekly': {
      const days = r.days?.length ? r.days : [pd(e.start).getDay()];
      if (!days.includes(wd)) return false;
      const wk = (dayNum(mondayOf(date)) - dayNum(mondayOf(e.start))) / 7;
      return wk % iv === 0;
    }
    case 'monthly': {
      const a = pd(e.start), b = pd(date);
      if (a.getDate() !== b.getDate()) return false;
      return ((b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()) % iv === 0;
    }
    case 'yearly': {
      const a = pd(e.start), b = pd(date);
      return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && (b.getFullYear() - a.getFullYear()) % iv === 0;
    }
  }
  return false;
}

const listRo = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' și ' + a[a.length - 1]);
function repeatText(e) {
  const r = e.repeat || {}, iv = +r.interval || 1;
  switch (r.type) {
    case 'daily': return iv === 1 ? 'Zilnic' : `La fiecare ${iv} zile`;
    case 'weekdays': return 'Luni – vineri';
    case 'weekly': {
      const days = (r.days?.length ? r.days : [pd(e.start).getDay()]).slice().sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)), names = listRo(days.map(d => DAYS_LONG[d]));
      return iv === 1 ? cap(names) : `La ${iv} săptămâni, ${names}`;
    }
    case 'monthly': return (iv === 1 ? 'Lunar' : `La ${iv} luni`) + `, pe ${pd(e.start).getDate()}`;
    case 'yearly': return (iv === 1 ? 'Anual' : `La ${iv} ani`) + `, ${pd(e.start).getDate()} ${MONTHS[pd(e.start).getMonth()]}`;
    default: return 'O singură dată';
  }
}

/* prima zi în care chiar apare (data de început poate cădea într-o zi nebifată) */
function firstDate(e) {
  for (let i = 0; i < 400; i++) { const d = addDays(e.start, i); if (occursOn(e, d)) return d; }
  return '';
}

const inScope = (e, scope = S.scope) =>
  scope === 'eu' ? e.who.includes(me()) : scope === 'comune' ? e.who.length === 2 : true;

function dayItems(date, scope = S.scope) {
  return S.events.filter(e => inScope(e, scope) && occursOn(e, date)).map(e => {
    const s = e.allDay ? null : toMin(e.time);
    return { e, date, s, end: e.allDay ? null : s + (+e.duration || 0), shared: e.who.length === 2 };
  }).sort((x, y) => (x.s ?? -1) - (y.s ?? -1) || x.e.title.localeCompare(y.e.title));
}

/* intervale în care amândoi sunt liberi */
function freeSlots(date, minLen = 30) {
  let from = S.dayStart * 60 + 60, to = 23 * 60;
  if (date === today()) from = Math.max(from, Math.ceil(nowMin() / 15) * 15);
  const busy = dayItems(date, 'noi').filter(i => i.s != null).map(i => [i.s, i.end]).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = from;
  for (const [s, e] of busy) {
    if (s > cur) out.push([cur, Math.min(s, to)]);
    cur = Math.max(cur, e);
    if (cur >= to) break;
  }
  if (cur < to) out.push([cur, to]);
  return out.filter(([s, e]) => e - s >= minLen);
}

/* bifa „am făcut-o”: e.done[data] = true (toți participanții) sau [persoane] (doar unii au fost).
   Activitățile cu e.auto se consideră făcute singure după ce se termină; false = „n-am făcut-o”. */
const autoDue = (e, d) => d < today() || (d === today() && (e.allDay || toMin(e.time) + +e.duration <= nowMin()));
const doneBy = (e, d) => {
  const v = e.done[d];
  if (v === undefined) return e.auto && autoDue(e, d) ? e.who.slice() : [];
  return v === true ? e.who.slice() : Array.isArray(v) ? v.filter(p => e.who.includes(p)) : [];
};
function setDone(e, d, ppl) {
  const s = e.who.filter(p => ppl.includes(p));
  if (!s.length) { if (e.auto) e.done[d] = false; else delete e.done[d]; }
  else if (s.length === e.who.length) e.done[d] = true; else e.done[d] = s;
}
const doneMine = (e, d) => doneBy(e, d).includes(e.who.includes(me()) ? me() : e.who[0]);
/* pe cine bifează o bifă dintr-o listă: în „Doar eu” doar pe mine, altfel pe toți participanții */
const checkFor = e => (S.scope === 'eu' && e.who.includes(me()) ? me() : 'all');
function checkState(e, d, p) {
  const by = doneBy(e, d);
  if (p !== 'all') return by.includes(p) ? 'on' : '';
  return by.length === e.who.length ? 'on' : by.length ? 'half' : '';
}
function checkBtn(e, d, p = checkFor(e)) {
  if (d > today()) return '';
  const st = checkState(e, d, p), by = doneBy(e, d);
  const lbl = st === 'half' ? `doar ${pname(by[0])} a bifat` : st ? 'făcut' : 'nebifat';
  return `<button class="check ${st}" data-act="done" data-id="${e.id}" data-date="${d}" data-p="${p}" aria-pressed="${st === 'half' ? 'mixed' : st === 'on'}" aria-label="Bifează ${esc(e.title)}: ${esc(lbl)}"><i>${st === 'half' ? esc(ini(by[0])) : ic('check', 17, 2.6)}</i></button>`;
}

function streak(e) {
  let d = today(), n = 0, guard = 0;
  if (occursOn(e, d) && !doneMine(e, d)) d = addDays(d, -1);
  while (d >= e.start && guard++ < 400) {
    if (occursOn(e, d)) { if (doneMine(e, d)) n++; else break; }
    d = addDays(d, -1);
  }
  return n;
}

/* ---------------- small render helpers ---------------- */
const timeRange = i => (i.s == null ? 'Toată ziua' : `${fmtMin(i.s)} – ${fmtMin(i.end)}`);
const roundNow = () => fmtMin(Math.min(22 * 60, Math.ceil(nowMin() / 30) * 30));

/* ---------------- sheet: detail + editor ---------------- */
const sheet = $('#sheet');
function openSheet(html) { $('#sheetBody').innerHTML = `<div class="sheet">${html}</div>`; if (!sheet.open) { sheet.showModal(); sheet.focus(); } sheet.scrollTop = 0; }      // focus pe foaie: altfel Safari încercuiește primul buton
function closeSheet() { sheet.close(); }
sheet.addEventListener('click', ev => { if (ev.target === sheet) closeSheet(); });
/* mesaj scurt deasupra barei, cu „Anulează” pentru o atingere din greșeală */
let toastT, toastUndo = null;
function toast(text, undo, focus) {
  const el = $('#toast'); clearTimeout(toastT); toastUndo = undo;
  el.innerHTML = `<span>${esc(text)}</span><button data-act="undo">Anulează</button>`; el.classList.add('on');
  if (focus) el.querySelector('button').focus();
  toastT = setTimeout(hideToast, 7000);
}
function hideToast() { clearTimeout(toastT); toastUndo = null; const el = $('#toast'); el.classList.remove('on'); el.innerHTML = ''; }
const sheetBar = (title, left = '') => `<div class="sbar">${left || `<b>${title}</b>`}<button type="button" class="ib" data-act="close" aria-label="Închide">${ic('x', 22, 2)}</button></div>`;

function showDetail(id, date) {
  const e = findEv(id); if (!e) return;
  const bib = isBib(e);
  const rec = e.repeat.type !== 'none', shared = e.who.length === 2, by = doneBy(e, date), full = by.length === e.who.length, sd = e.stepsDone[date] || [], n = rec ? streak(e) : 0;
  const i = { s: e.allDay ? null : toMin(e.time) }; i.end = i.s == null ? null : i.s + +e.duration;
  const at = `data-id="${e.id}" data-date="${date}"`, line = (k, t) => `<div>${ic(k)}<span>${t}</span></div>`;
  const autoNote = !e.auto ? 'Doar ce bifați intră în analiză.'
    : autoDue(e, date) ? 'S-a bifat singură. Debifeaz-o doar dacă n-ai făcut-o.'
    : `Se bifează singură${e.allDay ? '' : ` la ${fmtMin((toMin(e.time) + +e.duration) % 1440)}`}, dacă n-o debifezi.`;
  const doneHtml = date > today() && !bib ? `<p class="hint fld">${e.auto ? autoNote : 'O puteți bifa începând din ziua ei.'}</p>`
    : `<div class="fld">${shared ? `<div class="lab">${bib ? 'Cine a citit' : 'Cine a fost'}</div><div class="were">${e.who.map(p => `<button class="${by.includes(p) ? 'on' : ''}" data-act="done" ${at} data-p="${p}" data-sheet="1" aria-pressed="${by.includes(p)}">${disc(p, 32)}<span><b>${esc(pname(p))}</b><small>${by.includes(p) ? (bib ? 'a citit' : 'a fost') : 'nebifat'}</small></span>${by.includes(p) ? ic('check', 20, 2.4) : ''}</button>`).join('')}</div>` : ''}
      <button class="btn wide tall ${full ? 'soft' : ''}" style="margin-top:10px" data-act="done" ${at} data-p="all" data-sheet="1">${full ? (e.auto ? 'N-am făcut-o' : 'Debifează') : `${ic('check', 20, 2.4)}${bib ? (shared ? 'Am citit amândoi' : 'Am citit') : shared ? 'Am fost amândoi' : 'Am făcut-o'}`}</button>
      <p class="hint" style="margin-top:8px">${autoNote}</p></div>`;
  openSheet(`${sheetBar('', `<button class="btn soft" data-act="edit" data-id="${e.id}">${ic('edit', 19)}Editează</button>`)}
    <h3>${isBib(e) ? nb(evTitle(e, date)) : esc(e.title)}</h3>
    <div class="meta">
      <div>${disc(whoOf(e), 24)}<span>${shared ? `${esc(whoText(e))}, împreună` : esc(whoText(e))}</span></div>
      ${line('cal', cap(longDate(date)))}
      ${line('ceas', timeRange(i) + (i.s == null ? '' : `, ${dur(+e.duration)}`))}
      ${rec ? line('repeat', repeatText(e) + (e.repeat.until ? `, până pe ${shortDate(e.repeat.until)}` : '')) : ''}
      ${n > 1 ? line('ritm', `${n} la rând bifate${e.who.includes(me()) ? ' de tine' : ''}`) : ''}
      ${bib ? '' : line(CATS[e.cat]?.[1] || 'tag', CATS[e.cat]?.[0] || 'Altele')}
      ${e.reminder ? line('bell', cap(remText(+e.reminder))) : ''}
      ${e.notes ? `<div>${ic('nota')}<span class="pre">${esc(e.notes)}</span></div>` : ''}
    </div>
    ${e.steps.length ? `<div class="fld"><div class="lab">Pași<span>${sd.length} din ${e.steps.length}</span></div><div class="steps">${e.steps.map((st, k) =>
      `<button class="${sd.includes(k) ? 'on' : ''}" data-act="step" ${at} data-i="${k}" data-sheet="1" aria-pressed="${sd.includes(k)}"><i>${ic('check', 16, 3)}</i>${esc(st)}</button>`).join('')}</div></div>` : ''}
    ${doneHtml}
    <div class="actions">${bib ? `<button class="btn soft" data-act="tab" data-v="biblia">${ic('carte', 19)}Vezi tot planul</button>` : `${rec ? `<button class="btn soft" data-act="skip" ${at}>${ic('sari', 19)}Sari peste ziua asta</button>` : ''}
      <button class="btn red" data-act="del" data-id="${e.id}">${ic('gunoi', 19)}Șterge${rec ? ' toată seria' : ''}</button>`}</div>`);
}
const shortDate = s => `${pd(s).getDate()} ${MONTHS[pd(s).getMonth()]}${pd(s).getFullYear() === pd(today()).getFullYear() ? '' : ' ' + pd(s).getFullYear()}`;

/* ce zile apar bifate în editor pentru fiecare fel de repetare */
function chipDays(type, interval, days, start) {
  if (type === 'weekdays') return [1, 2, 3, 4, 5];
  if (type === 'daily') return interval > 1 ? [] : [0, 1, 2, 3, 4, 5, 6];
  if (type === 'weekly') return days?.length ? days : [pd(start).getDay()];
  return [];
}

/* un câmp nativ de dată sau oră, arătat ca text mare; pe telefon atingerea deschide rotița */
const pickDate = (name, v, change, lbl, extra = '') => `<label class="pick d"><span data-show="${name}">${v ? cap(longDate(v)) : 'Alege'}</span><input type="date" name="${name}" value="${v}" data-change="${change}" aria-label="${lbl}" ${extra}></label>`;
const pickTime = (name, v, lbl) => `<label class="pick"><span data-show="${name}">${v}</span><input type="time" name="${name}" value="${v}" data-change="time" aria-label="${lbl}" required></label>`;
const REMIND = [[0, 'Fără'], [5, '5 min înainte'], [15, '15 min înainte'], [30, '30 min înainte'], [60, '1 oră înainte'], [120, '2 ore înainte']];
const whoSeg = (v, opts) => `<div class="whoseg" role="radiogroup" aria-label="Cine">${opts.map(([k, l]) =>
  `<label class="${k}"><input type="radio" name="who" value="${k}" ${v === k ? 'checked' : ''}><span class="o">${disc(k, 24)}<span>${esc(l)}</span></span></label>`).join('')}</div>`;

function showEditor(e, isNew) {
  const r = e.repeat, onDays = chipDays(r.type, +r.interval || 1, r.days, e.start), plain = ['none', 'weekly', 'daily', 'weekdays'].includes(r.type) && (+r.interval || 1) === 1 && !r.until;
  const time = e.allDay ? '09:00' : e.time, end = e.allDay ? '10:00' : fmtMin((toMin(e.time) + +e.duration) % 1440);
  const opt = (k, i, l, v, body) => `<details class="opt"><summary>${ic(i)}<span>${l}</span><span class="v" data-show="${k}">${esc(v)}</span>${ic('right', 16, 2)}</summary><div>${body}</div></details>`;
  const radios = (name, list, on) => `<div class="chips">${list.map(([v, l, i]) => `<label><input type="radio" name="${name}" value="${v}" data-change="opt" ${String(v) === String(on) ? 'checked' : ''}><span>${i ? ic(i, 20) : ''}${l}</span></label>`).join('')}</div>`;
  openSheet(`<form id="editor" data-form="event" data-id="${e.id}" data-new="${isNew ? 1 : 0}" data-dur="${e.allDay ? 60 : +e.duration}">
    <div class="sbar"><button type="button" class="txt ink" data-act="close">Renunță</button><button class="btn">Salvează</button></div>
    <label class="fld" style="margin-top:4px"><span class="lab">Ce faceți</span><input class="big" type="text" name="title" value="${esc(e.title)}" placeholder="Sală, cină, film" required autocomplete="off" enterkeyhint="done"></label>
    <div class="fld"><div class="lab">Cine</div>${whoSeg(whoOf(e), [['a', pname('a')], ['ab', 'Împreună'], ['b', pname('b')]])}</div>
    <div class="fld"><div class="lab">Când<label class="sw">Toată ziua<input type="checkbox" role="switch" name="allDay" ${e.allDay ? 'checked' : ''} data-change="allday"></label></div>
      <div class="when">${pickDate('start', e.start, 'rep', 'Data', 'required')}<div class="times">${pickTime('time', time, 'De la')}<em>–</em>${pickTime('end', end, 'Până la')}</div></div></div>
    <div class="fld"><div class="lab">Se repetă</div>
      <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(w => `<label><input type="checkbox" name="days" value="${w}" data-change="days" aria-label="${DAYS_LONG[w]}" ${onDays.includes(w) ? 'checked' : ''}><span>${DAYS[w][0]}</span></label>`).join('')}</div>
      <button type="button" class="repbtn" data-act="repmore" aria-expanded="${!plain}"><span class="rep-sum" aria-live="polite"></span>${ic('down', 16, 2)}</button>
      <div class="repmore" ${plain ? 'hidden' : ''}>
        <label>Cum se repetă<select class="in" name="rtype" data-change="rtype">${[['none', 'Nu se repetă'], ['daily', 'Zilnic'], ['weekdays', 'Luni – vineri'], ['weekly', 'Săptămânal, în zilele alese'], ['monthly', 'Lunar'], ['yearly', 'Anual']].map(([v, l]) =>
          `<option value="${v}" ${r.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="two"><label class="rep-iv"><span data-show="unit"></span><input class="in" type="number" name="interval" min="1" max="12" inputmode="numeric" value="${r.interval || 1}" data-change="interval"></label>
          <label class="rep-un">Până pe (opțional)<input class="in" type="date" name="until" value="${r.until || ''}" data-change="rep"></label></div></div></div>
    <div class="fld">
      ${opt('cat', 'tag', 'Categorie', CATS[e.cat]?.[0] || 'Altele', radios('cat', Object.entries(CATS).map(([k, [l, i]]) => [k, l, i]), e.cat))}
      ${opt('reminder', 'bell', 'Mementou', REMIND.find(x => x[0] === +e.reminder)?.[1] || 'Fără', radios('reminder', REMIND, +e.reminder))}
      ${opt('steps', 'liste', 'Pași', e.steps.length ? String(e.steps.length) : 'Adaugă', `<textarea class="in" name="steps" data-change="opt" aria-label="Pași, câte unul pe rând" placeholder="Câte unul pe rând&#10;Apă și vitamine&#10;10 min stretching">${esc(e.steps.join('\n'))}</textarea>`)}
      ${opt('auto', 'check', 'Se bifează singură', e.auto ? 'Da' : 'Nu', `${radios('auto', [[0, 'Nu, bifez eu'], [1, 'Da, după ce se termină']], e.auto ? 1 : 0)}<p class="hint" style="margin-top:8px">Bun pentru muncă sau alte lucruri fixe. O debifezi doar când n-ai făcut-o.</p>`)}
      ${opt('notes', 'nota', 'Notițe', e.notes || 'Adaugă', `<textarea class="in" name="notes" data-change="opt" aria-label="Notițe" placeholder="Loc, detalii">${esc(e.notes)}</textarea>`)}</div>
  </form>`);
  updateEditorVisibility();
  if (isNew && !e.title) $('#editor').title.focus({ preventScroll: true });
}

/* lista și zilele bifate spun mereu același lucru, oricare dintre ele se schimbă */
function syncRepeat(f, from) {
  const boxes = [...f.querySelectorAll('[name=days]')];
  const picked = boxes.filter(b => b.checked).map(b => +b.value);
  const type = f.rtype.value;
  if (from === 'days') {
    if (type === 'daily' || type === 'weekdays') f.interval.value = 1;   // „la 2 zile” nu devine „la 2 săptămâni”
    f.rtype.value = picked.length ? 'weekly' : 'none';
  } else if (from === 'rtype' || type === 'daily') {
    const on = chipDays(type, +f.interval.value || 1, picked.length < 7 ? picked : [], f.start.value);
    boxes.forEach(b => { b.checked = on.includes(+b.value); });
  }
}

function readRepeat(f) {
  const type = f.rtype.value;
  return {
    type, interval: Math.max(1, +f.interval.value || 1),
    days: type === 'weekly' ? [...f.querySelectorAll('[name=days]:checked')].map(b => +b.value) : [],
    until: type === 'none' ? '' : f.until.value,
  };
}

function repeatSummary(f) {
  const e = { start: f.start.value, repeat: readRepeat(f) };
  if (e.repeat.type === 'none') return 'O singură dată. Alege zilele ca să se repete.';
  if (!e.start) return '';
  const first = firstDate(e);
  if (!first) return 'Nu apare în nicio zi până la data aleasă.';
  return `${repeatText(e)}, ${e.repeat.until ? `până pe ${shortDate(e.repeat.until)}` : 'fără sfârșit'}${first === e.start ? '' : `. Începe ${longDate(first)}`}`;
}

/* ce se vede din formular și textele scrise lângă câmpuri */
function updateEditorVisibility() {
  const f = $('#editor'); if (!f) return;
  const t = f.rtype.value, show = (k, v) => { const el = f.querySelector(`[data-show="${k}"]`); if (el) el.textContent = v; };
  f.querySelector('.rep-sum').textContent = repeatSummary(f);
  f.querySelector('.rep-iv').hidden = t === 'weekdays' || t === 'none';
  f.querySelector('.rep-un').hidden = t === 'none';
  f.querySelector('.times').hidden = f.allDay.checked;
  f.time.required = f.end.required = !f.allDay.checked;
  show('unit', { daily: 'La câte zile', weekly: 'La câte săptămâni', monthly: 'La câte luni', yearly: 'La câți ani' }[t] || '');
  show('start', f.start.value ? cap(longDate(f.start.value)) : 'Alege'); show('time', f.time.value || '–'); show('end', f.end.value || '–');
  const fd = new FormData(f), steps = (fd.get('steps') || '').split('\n').filter(x => x.trim()).length;
  show('cat', CATS[fd.get('cat')]?.[0] || 'Altele'); show('reminder', REMIND.find(x => x[0] === +fd.get('reminder'))?.[1] || 'Fără');
  show('steps', steps || 'Adaugă'); show('auto', fd.get('auto') === '1' ? 'Da' : 'Nu'); show('notes', (fd.get('notes') || '').trim() || 'Adaugă');
}
/* când muți ora de început, sfârșitul se mută cu ea */
function syncTimes(f, el) {
  if (!f.time.value || !f.end.value) return;
  if (el.name === 'time') f.end.value = fmtMin((toMin(f.time.value) + +f.dataset.dur) % 1440);
  else { const d = toMin(f.end.value) - toMin(f.time.value); f.dataset.dur = d > 0 ? d : d + 1440; }
}

function saveEditor(f) {
  const fd = new FormData(f), title = (fd.get('title') || '').trim();
  if (!title) return f.title.focus();
  const allDay = !!fd.get('allDay'); let duration = 60;
  if (!allDay) {
    const s = toMin(fd.get('time')), en = toMin(fd.get('end'));
    duration = en > s ? en - s : en + 1440 - s;
  }
  const old = findEv(f.dataset.id);
  const data = {
    title, who: { a: ['a'], b: ['b'], ab: ['a', 'b'] }[fd.get('who')] || [me()], cat: fd.get('cat') || 'altele', start: fd.get('start'), allDay,
    time: allDay ? '09:00' : fd.get('time'), duration, repeat: readRepeat(f),
    steps: (fd.get('steps') || '').split('\n').map(x => x.trim()).filter(Boolean),
    reminder: +fd.get('reminder') || 0, notes: (fd.get('notes') || '').trim(), auto: fd.get('auto') === '1',
  };
  if (old && old.who.length === 2 && data.who.length === 2) data.who = old.who;      // ordinea veche rămâne, să nu pară modificată
  if (f.dataset.new === '1') S.events.push(mkEvent({ ...data, id: f.dataset.id }));
  else if (old) Object.assign(old, data);
  save(); closeSheet(); render();
}

/* ---------------- foaia unei sarcini ---------------- */
function showTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  openSheet(`<form data-form="task-edit" data-id="${t.id}"><div class="sbar"><button type="button" class="txt ink" data-act="close">Renunță</button><button class="btn">Salvează</button></div>
    <label class="fld" style="margin-top:4px"><span class="lab">Sarcina</span><input class="big" type="text" name="text" value="${esc(t.text)}" required autocomplete="off"></label>
    <div class="fld"><div class="lab">Cine se ocupă</div>${whoSeg(t.who === 'both' ? 'ab' : t.who, [['a', pname('a')], ['ab', 'Amândoi'], ['b', pname('b')]])}</div>
    <label class="fld"><span class="lab">Termen (opțional)</span><input class="in" type="date" name="due" value="${t.due || ''}"></label>
    <div class="actions"><button type="button" class="btn red" data-act="task-del" data-id="${t.id}">${ic('gunoi', 19)}Șterge</button></div></form>`);
}

/* ---------------- actions ---------------- */
function findEv(id) { return S.events.find(x => x.id === id); }
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/* bifa se umple, iar rândul pleacă din lista de făcut; abia apoi se redesenează */
let settleT = 0;
function settle(el) {
  const row = el?.closest?.('.row');
  if (!row || sheet.open || calm.matches || !el.classList.contains('check')) return render();
  const on = !el.classList.contains('on');
  el.classList.toggle('on', on); el.classList.remove('half'); el.classList.add('pop');
  if (on && !(ui.tab === 'cal')) row.classList.add('going');
  clearTimeout(settleT); settleT = setTimeout(render, 290);
  return false;
}
const ACT = {
  ...WORK_ACT,
  ...BIB_ACT,
  undo: () => { const f = toastUndo; hideToast(); f?.(); },
  menu: () => { ui.menu = !ui.menu; renderHeader(); if (ui.menu) $('#menu button')?.focus({ preventScroll: true }); return false; },
  fold: d => { ui.fold[d.v] = !ui.fold[d.v]; },
  tab: d => {
    if (d.v === 'setari') ui.back = ui.tab === 'setari' ? ui.back : ui.tab;
    else if (['analiza', 'biblia'].includes(d.v) && !['setari', 'analiza', 'biblia'].includes(ui.tab)) ui.from = ui.tab;   // unde duce „înapoi”
    if (sheet.open) closeSheet();
    if (d.v === 'cal' && ui.tab === 'cal') ui.date = today();      // a doua atingere: înapoi la azi
    ui.tab = d.v; ui.menu = false; ui.scrolled = false; ui.enter = true; window.scrollTo(0, 0);
  },
  scope: d => { S.scope = d.v; ui.menu = false; save(); ui.scrolled = false; },
  calmode: d => { ui.cal = d.v; ui.scrolled = false; window.scrollTo(0, 0); },
  listtab: d => { ui.listTab = d.v; },
  nav: d => {
    const n = +d.v; ui.scrolled = false;
    if (n === 0) { ui.date = today(); return; }
    if (ui.cal === 'zi' || ui.cal === 'sapt') ui.date = addDays(ui.date, 7 * n);
    else { const x = pd(ui.date), y = new Date(x.getFullYear(), x.getMonth() + n, 1); ui.date = ds(y).slice(0, 7) === today().slice(0, 7) ? today() : ds(y); }
  },
  pickday: d => { const same = ui.tab === 'cal' && ui.cal === 'zi'; ui.date = d.date; ui.cal = 'zi'; ui.tab = 'cal'; ui.scrolled = false; if (!same) window.scrollTo(0, 0); },
  selday: d => { ui.date = d.date; },
  open: d => { showDetail(d.id, d.date); return false; },
  close: () => { closeSheet(); return false; },
  new: d => {
    const date = d.date || (ui.tab === 'cal' ? ui.date : today()), both = d.shared || S.scope === 'comune';
    showEditor(mkEvent({ start: date, time: d.time || roundNow(), who: both ? ['a', 'b'] : [me()], cat: d.routine ? 'rutina' : d.shared ? 'timp' : 'altele',
      repeat: { type: d.routine ? 'daily' : 'none', interval: 1, days: [], until: '' } }), true);
    return false;
  },
  /* o atingere pe o bandă goală: activitate nouă pentru omul acela, la ora atinsă */
  lanetap: (d, el, ev) => {
    const y = ev.clientY - el.getBoundingClientRect().top, m = Math.round((+d.top + y / d.px) / 30) * 30, who = d.p === 'shared' ? ['a', 'b'] : [d.p];
    showEditor(mkEvent({ start: d.date, time: fmtMin(Math.min(m, 23 * 60)), who, cat: who.length === 2 ? 'timp' : 'altele' }), true);
    return false;
  },
  /* un interval liber comun: de la începutul lui, sau de unde ai atins dacă e lung */
  slottap: (d, el, ev) => {
    const y = ev.detail ? ev.clientY - el.getBoundingClientRect().top : 0, s = +d.s, e = +d.e, at = Math.floor((s + y / d.px) / 30) * 30;
    const m = e - s > 90 ? Math.max(s, Math.min(at, e - 30)) : s;
    showEditor(mkEvent({ start: d.date, time: fmtMin(m), duration: Math.min(60, e - m), who: ['a', 'b'], cat: 'timp' }), true);
    return false;
  },
  repmore: (d, el) => { const box = el.nextElementSibling; box.hidden = !box.hidden; el.setAttribute('aria-expanded', !box.hidden); return false; },
  edit: d => { const e = findEv(d.id); if (isBib(e)) showBible(e); else showEditor(structuredClone(e), false); return false; },
  done: (d, el) => {
    const e = findEv(d.id), by = doneBy(e, d.date);
    if (d.date > today() && !isBib(e)) return false;      // la Biblie poți citi și înainte
    if (!d.p || d.p === 'all') setDone(e, d.date, by.length === e.who.length ? [] : e.who);
    else setDone(e, d.date, by.includes(d.p) ? by.filter(x => x !== d.p) : [...by, d.p]);
    save(); if (d.sheet) { refreshSheet(d); return; }
    return settle(el);
  },
  step: d => {
    const e = findEv(d.id), k = +d.i, arr = e.stepsDone[d.date] || [];
    e.stepsDone[d.date] = arr.includes(k) ? arr.filter(x => x !== k) : [...arr, k];
    if (d.date <= today()) setDone(e, d.date, e.stepsDone[d.date].length === e.steps.length ? e.who : []);
    save(); refreshSheet(d);
  },
  skip: d => { const e = findEv(d.id); e.skip.push(d.date); save(); closeSheet(); },
  del: d => {
    const e = findEv(d.id);
    if (!confirm(`Ștergi „${e.title}”${e.repeat.type !== 'none' ? ' (toată seria)' : ''}?`)) return false;
    S.events = S.events.filter(x => x.id !== d.id); save(); closeSheet();
  },
  'task-open': d => { showTask(d.id); return false; },
  'task-done': (d, el) => { const t = S.tasks.find(x => x.id === d.id); t.done = !t.done; save(); return settle(el); },
  'task-who': d => { const t = S.tasks.find(x => x.id === d.id); const order = [me(), other(), 'both']; t.who = order[(order.indexOf(t.who) + 1) % 3]; save(); },
  'task-del': d => { const t = S.tasks.find(x => x.id === d.id); if (!confirm(`Ștergi „${t.text}”?`)) return false; S.tasks = S.tasks.filter(x => x.id !== d.id); save(); if (sheet.open) closeSheet(); },
  'task-clear': () => { S.tasks = S.tasks.filter(t => !t.done); save(); },
  'shop-done': (d, el) => { const s = S.shop.find(x => x.id === d.id); s.done = !s.done; save(); return settle(el.closest('.row').querySelector('.check')); },
  'shop-del': d => { S.shop = S.shop.filter(x => x.id !== d.id); save(); },
  'shop-clear': () => { S.shop = S.shop.filter(s => !s.done); save(); },
  pair: d => { const { swap } = pairOf(S.people), [x, y] = PAIRS.find(p => p.id === d.v).hex; S.people.a.color = swap ? y : x; S.people.b.color = swap ? x : y; save(); },
  pairswap: () => { const { p, swap } = pairOf(S.people); S.people.a.color = p.hex[swap ? 0 : 1]; S.people.b.color = p.hex[swap ? 1 : 0]; save(); },
  export: () => { download(`organizator-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json'); return false; },
  import: () => { $('#importFile').click(); return false; },
  ics: () => { exportICS(); return false; },
  'an-week': () => { ui.an.p = 'sapt'; ui.an.ref = today(); ACT.tab({ v: 'analiza' }); },
  anp: d => { ui.an.p = d.v; ui.an.ref = today(); window.scrollTo(0, 0); },
  annav: d => { const n = +d.v; ui.an.ref = n ? shiftRef(ui.an.p, ui.an.ref, n) : today(); },
  reset: () => { if (confirm('Ștergi tot și pui înapoi datele demo?')) { const keep = { me: S.me, scope: S.scope, notify: S.notify }; S = { ...seed(), ...keep }; save(); } },
  wipe: () => { if (confirm('Ștergi toate activitățile, sarcinile, cumpărăturile și jurnalul tău de muncă? Numele și setările rămân.')) { S.events = []; S.tasks = []; S.shop = []; S.work = (S.work || []).filter(w => w.by !== me()); S.workProj = (S.workProj || []).filter(p => p.by !== me()); save(); ui.tab = 'azi'; } },
};
async function setNotify(on) {
  if (!on) S.notify = false;
  else if (!('Notification' in window)) alert('Aici nu merg notificările. Pe iPhone, pune întâi aplicația pe ecranul principal.');
  else S.notify = (await Notification.requestPermission()) === 'granted';
  save(); render();
}
/* redesenează foaia deschisă fără să sară la început și fără să piardă butonul pe care ești */
function refreshSheet(d) {
  const y = sheet.scrollTop, key = focusKey(); showDetail(d.id, d.date); sheet.scrollTop = y; refocus(key, sheet);
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (ui.menu && !ev.target.closest('#menu, [data-act=menu]')) { ui.menu = false; renderHeader(); if (!el?.isConnected) return; }
  if (!el) {
    const pick = ev.target.closest('.pick input');           // pe laptop, calendarul se deschide oriunde apeși
    if (pick && matchMedia('(pointer: fine)').matches) try { pick.showPicker(); } catch { /* câmpul rămâne de scris */ }
    return;
  }
  const fn = ACT[el.dataset.act]; if (!fn) return;
  ev.preventDefault();
  if (swiped) { swiped = false; return; }
  const res = fn(el.dataset, el, ev);
  if (res !== false && !(res instanceof Promise)) render();
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && ui.menu) { ui.menu = false; renderHeader(); $('.scopebtn')?.focus(); } });

/* glisare pe banda săptămânii sau pe lună: înainte și înapoi */
let swipeX = null, swiped = false;
document.addEventListener('pointerdown', ev => { swiped = false; swipeX = ev.target.closest?.('#strip, #mon') ? [ev.clientX, ev.clientY] : null; });
document.addEventListener('pointerup', ev => {
  if (!swipeX) return;
  const dx = ev.clientX - swipeX[0], dy = ev.clientY - swipeX[1]; swipeX = null;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  swiped = true; setTimeout(() => { swiped = false; }, 60);
  ACT.nav({ v: dx < 0 ? 1 : -1 }); render();
});
document.addEventListener('pointercancel', () => { swipeX = null; });

document.addEventListener('submit', ev => {
  const f = ev.target; ev.preventDefault();
  if (f.dataset.form === 'event') return saveEditor(f);
  if (f.dataset.form === 'biblia') return saveBible(f);
  if (f.dataset.form === 'wedit') return wSaveSheet(f);
  const text = (f.text?.value || '').trim(); if (!text) return f.text?.focus();
  if (f.dataset.form === 'task-edit') {
    const t = S.tasks.find(x => x.id === f.dataset.id), who = new FormData(f).get('who');
    if (t) Object.assign(t, { text, due: f.due.value || '', who: who === 'ab' ? 'both' : who || t.who });
    save(); closeSheet(); return render();
  }
  if (f.dataset.form === 'work') {
    if (!wAdd(f, text)) return;
  } else if (f.dataset.form === 'wproj') {
    const p = wProjByName(text, true); ui.w.proj = p.id;
  } else if (f.dataset.form === 'task') {
    S.tasks.push({ id: uid(), text, who: S.scope === 'comune' ? 'both' : me(), due: f.due.value || '', done: false, by: me() });
  } else if (f.dataset.form === 'shop') {
    S.shop.push({ id: uid(), text, done: false, by: me() });
  }
  f.reset(); save(); render();
  if (f.dataset.form !== 'wproj') $(`form[data-form="${f.dataset.form}"] input[name=text]`)?.focus({ preventScroll: true });
});

document.addEventListener('change', ev => {
  const el = ev.target, c = el.dataset.change; if (!c) return;
  if (['rtype', 'days', 'interval', 'rep', 'allday', 'time', 'opt'].includes(c)) {
    if (['rtype', 'days', 'interval'].includes(c)) syncRepeat(el.form, c);
    if (c === 'time') syncTimes(el.form, el);
    return updateEditorVisibility();
  }
  if (c === 'btime') { el.previousElementSibling.textContent = el.value || '–'; return; }
  if (c === 'due') { el.closest('.pick').querySelector('span').textContent = el.value ? cap(wShort(el.value)) : 'Termen'; return el.form.text.focus({ preventScroll: true }); }
  if (c === 'goto') { if (!el.value) return; ui.date = el.value; ui.scrolled = false; el.blur(); return render(); }
  if (c === 'wgoto') { if (!el.value) return; ui.w.date = el.value; el.blur(); return render(); }
  if (c === 'nowork') { ui.an.noWork = el.checked; return render(); }
  if (c === 'notify') return setNotify(el.checked);
  if (c === 'monthall') S.monthAll = el.checked;
  if (c === 'name') S.people[el.dataset.p].name = el.value.trim() || (el.dataset.p === 'a' ? 'El' : 'Ea');
  if (c === 'dayStart') S.dayStart = +el.value;
  save(); render();
});

$('#importFile').addEventListener('change', async ev => {
  const file = ev.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.version !== 1 || !Array.isArray(data.events)) throw new Error('format');
    const mine = me(); S = migrate(data); if (S.me !== mine) S = swapPeople(S); save(); render(); alert('Date restaurate.');
  } catch { alert('Fișierul nu pare un backup valid.'); }
  ev.target.value = '';
});

function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function exportICS(list = S.events.filter(e => inScope(e)), name = `organizator-${S.scope}`) {
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const ie = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Organizator//Noi doi//RO', 'CALSCALE:GREGORIAN'];
  list.forEach(e => {
    const d = e.start.replace(/-/g, ''), t = e.time.replace(':', '') + '00';
    L.push('BEGIN:VEVENT', `UID:${e.id}@organizator`, `DTSTAMP:${stamp}`);
    if (e.allDay) L.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDays(e.start, 1).replace(/-/g, '')}`);
    else L.push(`DTSTART:${d}T${t}`, `DURATION:PT${e.duration}M`);
    const r = e.repeat, iv = Math.max(1, +r.interval || 1);
    const until = r.until ? `;UNTIL=${r.until.replace(/-/g, '')}T235959` : '';
    const rr = {
      daily: `FREQ=DAILY;INTERVAL=${iv}`, weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
      weekly: `FREQ=WEEKLY;INTERVAL=${iv};BYDAY=${(r.days?.length ? r.days : [pd(e.start).getDay()]).map(x => BY[x]).join(',')}`,
      monthly: `FREQ=MONTHLY;INTERVAL=${iv}`, yearly: `FREQ=YEARLY;INTERVAL=${iv}`,
    }[r.type];
    if (rr) L.push(`RRULE:${rr}${until}`);
    if (e.skip.length) L.push(e.allDay ? `EXDATE;VALUE=DATE:${e.skip.map(x => x.replace(/-/g, '')).join(',')}` : `EXDATE:${e.skip.map(x => x.replace(/-/g, '') + 'T' + t).join(',')}`);
    L.push(isBib(e) ? 'SUMMARY:Biblia' : `SUMMARY:${ie((e.who.length === 2 ? '❤ ' : '') + e.title + ' · ' + e.who.map(pname).join(' + '))}`);
    const desc = [e.notes, e.steps.length ? 'Pași: ' + e.steps.join(', ') : ''].filter(Boolean).join('\n');
    if (desc) L.push(`DESCRIPTION:${ie(desc)}`);
    const rem = +e.reminder || (isBib(e) ? 1 : 0);
    if (rem) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ie(e.title)}`, rem === 1 ? 'TRIGGER:PT0M' : `TRIGGER:-PT${rem}M`, 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  download(`${name}.ics`, L.join('\r\n'), 'text/calendar');
}

/* ---------------- render ---------------- */
const VIEWS = { azi: viewAzi, cal: viewCal, ritm: viewRitm, liste: viewListe, munca: viewMunca, analiza: viewAnaliza, biblia: viewBiblia, setari: viewSetari };
/* redesenarea schimbă tot HTML-ul: ținem minte butonul pe care ești și ce ai început să scrii */
function focusKey() {
  const a = document.activeElement; if (!a?.dataset?.act) return '';
  return ['act', 'id', 'date', 'v', 'p', 'i', 'time'].filter(k => a.dataset[k] !== undefined).map(k => `[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('');
}
function refocus(key, root = document) { if (key) root.querySelector(key)?.focus({ preventScroll: true }); }
const draftKey = f => [f.dataset.form, f.dataset.date, f.dataset.proj].join('|');

function render() {
  if (document.body.classList.contains('locked')) return;   // ecranul de intrare în cont
  clearTimeout(settleT); applyPair();
  const typing = document.activeElement?.matches?.('.addbar input[name=text]') ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  const key = focusKey(), main = $('#main'), old = $('.addbar form'), draft = old && old.text.value ? { k: draftKey(old), text: old.text.value, due: old.due?.value } : null;
  renderHeader(); renderTabs();
  document.documentElement.style.setProperty('--hdr', $('#top').offsetHeight + 'px');
  main.innerHTML = VIEWS[ui.tab]();
  const add = $('.addbar form');
  main.className = (add ? 'hasadd' + (add.classList.contains('addtwo') ? ' two' : '') : '') + (ui.enter ? ' enter' : '');
  ui.enter = false;
  if (draft && add && draftKey(add) === draft.k) { add.text.value = draft.text; if (add.due) { add.due.value = draft.due; if (draft.due) add.querySelector('.pick span').textContent = cap(wShort(draft.due)); } }
  if (!sheet.open) refocus(key);
  if (typing && draft && add && draftKey(add) === draft.k) { add.text.focus({ preventScroll: true }); add.text.setSelectionRange(...typing); }
  placeKb();
  if (ui.tab === 'cal' && ui.cal === 'zi' && !ui.scrolled) {
    ui.scrolled = true;
    const tl = $('#tl'), first = dayItems(ui.date).find(i => i.s != null), aim = ui.date === today() ? nowMin() - 90 : (first?.s ?? 8 * 60) - 30;
    window.scrollTo(0, Math.max(0, tl.getBoundingClientRect().top + window.scrollY + (aim - +tl.dataset.top) * PX - $('#top').offsetHeight - 44));
  }
}
wide.addEventListener('change', render);

/* când scrii în câmpul de jos pe telefon, bara dispare și câmpul stă deasupra tastaturii */
const vv = window.visualViewport;
function placeKb() {
  const on = !!document.activeElement?.matches?.('.addbar input[type=text]') && matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('kb', on);
  if (on && vv) document.documentElement.style.setProperty('--kb', Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px');
}
document.addEventListener('focusin', placeKb);
document.addEventListener('focusout', () => setTimeout(placeKb, 80));
vv?.addEventListener('resize', placeKb); vv?.addEventListener('scroll', placeKb);

/* ---------------- reminders (while app is open) ---------------- */
const notified = new Set();
function checkReminders() {
  if (document.body.classList.contains('locked') || !S.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const d = today(), n = nowMin();
  dayItems(d, 'eu').forEach(i => {
    if (!i.e.reminder || i.s == null) return;
    if (isBib(i.e) && bibRead(me(), d)) return;
    const sharp = +i.e.reminder === 1, at = sharp ? i.s : i.s - i.e.reminder, key = i.e.id + d;      // 1 = la ora ei
    if (n >= at && n < i.s + (sharp ? 30 : 0) && !notified.has(key)) {
      notified.add(key);
      const body = `${fmtMin(i.s)}, ${i.shared ? 'împreună' : pname(i.e.who[0])}`;
      navigator.serviceWorker?.ready.then(r => r.showNotification(evTitle(i.e, d), { body, tag: key }))
        .catch(() => new Notification(evTitle(i.e, d), { body }));
    }
  });
}

setInterval(() => {
  checkReminders();
  const busy = sheet.open || ui.menu || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (!busy && (ui.tab === 'azi' || ui.tab === 'cal')) render();
}, 60000);
window.addEventListener('storage', ev => { if (ev.key === KEY) { S = load(); render(); } });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
checkReminders();
