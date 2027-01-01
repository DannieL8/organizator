'use strict';
/* Organizator · Noi doi — calendar comun, rutine și liste pentru un cuplu.
   Datele stau local (localStorage) și se sincronizează cu contul (sync.js, auth.js). */

const KEY = 'organizator.v1';
const PX = 1; // pixeli per minut în vizualizarea pe zi
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const $ = (s, el = document) => el.querySelector(s);

const DAYS = ['Dum', 'Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm'];
const DAYS_LONG = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];
const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const CATS = {
  rutina: ['Rutină', '🔁'], sport: ['Sport', '🏋️'], timp: ['Timp în doi', '❤️'], munca: ['Muncă', '💼'],
  casa: ['Casă', '🏠'], sanatate: ['Sănătate', '💊'], social: ['Social', '🎉'], studiu: ['Studiu', '📚'], altele: ['Altele', '📌'],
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
const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m}m`;
const longDate = s => { const d = pd(s); return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };

/* ---------------- state ---------------- */
let S;
S = load();
const ui = { tab: 'azi', cal: 'zi', date: today(), listTab: 'sarcini', scrolled: false, w: { v: 'zi', date: today(), month: today(), proj: null, type: 'task', pri: false }, an: { p: 'sapt', ref: today(), noWork: false } };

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
    people: { a: { name: 'El', color: '#3b82f6' }, b: { name: 'Ea', color: '#ec4899' } },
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

function repeatText(e) {
  const r = e.repeat || {}, iv = +r.interval || 1;
  switch (r.type) {
    case 'daily': return iv === 1 ? 'Zilnic' : `La fiecare ${iv} zile`;
    case 'weekdays': return 'Luni – Vineri';
    case 'weekly': {
      const days = (r.days?.length ? r.days : [pd(e.start).getDay()]).slice().sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7));
      return (iv === 1 ? 'Săptămânal: ' : `La ${iv} săptămâni: `) + days.map(d => DAYS[d]).join(', ');
    }
    case 'monthly': return (iv === 1 ? 'Lunar' : `La ${iv} luni`) + `, pe ${pd(e.start).getDate()}`;
    case 'yearly': return `Anual, ${pd(e.start).getDate()} ${MONTHS[pd(e.start).getMonth()]}`;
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
  if (d > today()) return '<span class="check-ph"></span>';
  const st = checkState(e, d, p), by = doneBy(e, d);
  const txt = st === 'on' ? '✓' : st === 'half' ? esc((pname(by[0]).trim()[0] || '').toUpperCase()) : '';
  const lbl = st === 'half' ? `Doar ${pname(by[0])} a bifat` : st ? 'Făcut — atinge ca să debifezi' : 'Bifează ca făcut';
  return `<button class="check ${st}" data-act="done" data-id="${e.id}" data-date="${d}" data-p="${p}" aria-pressed="${st === 'on'}" aria-label="${esc(lbl)}" title="${esc(lbl)}">${txt}</button>`;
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
const color = e => (e.who.length === 2 ? 'var(--shared)' : `var(--${e.who[0]})`);
const icon = e => CATS[e.cat]?.[1] || '📌';
const avatar = p => `<span class="avatar" style="--c:var(--${p})">${esc(pname(p).trim()[0] || '?').toUpperCase()}</span>`;
const avatars = who => `<span class="avatars">${who.map(avatar).join('')}</span>`;
const timeRange = i => (i.s == null ? 'Toată ziua' : `${fmtMin(i.s)} – ${fmtMin(i.end)}`);

function itemRow(i, { checkable = true, showSteps = true } = {}) {
  const e = i.e, done = checkState(e, i.date, checkFor(e)) === 'on';
  const sd = e.stepsDone[i.date] || [];
  const steps = showSteps && e.steps.length ? `<div class="steps">${e.steps.map((st, k) =>
    `<button class="step ${sd.includes(k) ? 'on' : ''}" data-act="step" data-id="${e.id}" data-date="${i.date}" data-i="${k}">${esc(st)}</button>`).join('')}</div>` : '';
  return `<div class="row ${done ? 'done' : ''}" style="--c:${color(e)}">
    <div class="bar"></div>
    <div class="time">${i.s == null ? '·' : fmtMin(i.s)}</div>
    <div class="body" data-act="open" data-id="${e.id}" data-date="${i.date}">
      <div class="ttl">${icon(e)} ${esc(e.title)}</div>
      <div class="sub">${i.s == null ? 'Toată ziua' : dur(+e.duration)}${i.shared ? ' · <b style="color:var(--shared)">❤ împreună</b>' : ''}${e.repeat.type !== 'none' ? ' · 🔁' : ''}${e.auto ? ' · ⚡' : ''}</div>
      ${steps}
    </div>
    ${avatars(e.who)}
    ${checkable ? checkBtn(e, i.date) : ''}
  </div>`;
}

/* ---------------- views ---------------- */
function viewAzi() {
  const d = today(), now = nowMin();
  const all = dayItems(d, 'noi');
  const nowCard = p => {
    const mine = all.filter(i => i.e.who.includes(p) && i.s != null);
    const cur = mine.find(i => i.s <= now && now < i.end);
    const nxt = mine.find(i => i.s > now);
    return `<div class="now-card" style="--c:var(--${p})">
      <div class="who">${avatar(p)} ${esc(pname(p))}${p === me() ? ' <span class="muted small">(tu)</span>' : ''}</div>
      <div class="now-main">${cur ? `${icon(cur.e)} ${esc(cur.e.title)} <span class="muted small">până la ${fmtMin(cur.end)}</span>${cur.shared ? ' <span class="tag">❤</span>' : ''}` : '<span class="muted">Liber acum</span>'}</div>
      ${nxt ? `<div class="muted small">Urmează ${fmtMin(nxt.s)} · ${esc(nxt.e.title)}</div>` : '<div class="muted small">Nimic mai târziu azi</div>'}
    </div>`;
  };

  const agenda = dayItems(d);
  const together = all.filter(i => i.shared);
  const slots = freeSlots(d);

  // statistici săptămână
  const mon = mondayOf(d);
  let sharedMin = 0, sharedCount = 0, myDue = 0, myDone = 0;
  for (let k = 0; k < 7; k++) {
    const day = addDays(mon, k);
    if (day > d) break;
    dayItems(day, 'noi').forEach(i => {
      if (i.shared && doneBy(i.e, day).length === 2) { sharedCount++; sharedMin += i.s == null ? 0 : +i.e.duration; }
      if (i.e.who.includes(me()) && i.e.repeat.type !== 'none') { myDue++; if (doneMine(i.e, day)) myDone++; }
    });
  }
  const tasks = S.tasks.filter(t => !t.done && (t.who === me() || t.who === 'both') && (!t.due || t.due <= addDays(d, 2)));

  return `
    <div class="muted cap" style="margin:-4px 0 10px">${longDate(d)}</div>
    <div class="grid2">${nowCard(me())}${nowCard(other())}</div>
    <div class="cols">
      <div>
        <div class="card">
          <h2>❤️ Împreună azi <span class="count">${together.length} momente</span></h2>
          ${together.length ? together.map(i => itemRow(i, { showSteps: false })).join('') : '<div class="empty">Niciun moment comun azi. Uitați-vă mai jos când sunteți liberi amândoi.</div>'}
        </div>
        <div class="card">
          <h2>🟢 Liberi amândoi <span class="count">≥ 30 min</span></h2>
          ${slots.length ? slots.map(([s, e]) => `<div class="free"><span class="t">${fmtMin(s)} – ${fmtMin(e)}</span><span class="muted small">${dur(e - s)}</span>
            <button data-act="new" data-date="${d}" data-time="${fmtMin(s)}" data-shared="1">+ Plănuiește</button></div>`).join('')
            : '<div class="empty">Nu mai aveți niciun interval liber comun azi.</div>'}
        </div>
        <div class="card">
          <h2>📊 Săptămâna asta</h2>
          <div class="stats">
            <div class="stat" style="--c:var(--shared)"><b>${sharedCount}</b><span>momente împreună bifate</span></div>
            <div class="stat" style="--c:var(--shared)"><b>${Math.round(sharedMin / 60)}h</b><span>timp împreună bifat</span></div>
            <div class="stat" style="--c:var(--${me()})"><b>${myDue ? Math.round(myDone / myDue * 100) : 0}%</b><span>rutine bifate</span></div>
          </div>
        </div>
      </div>
      <div>
        <div class="card">
          <h2>📋 ${S.scope === 'eu' ? 'Programul meu' : S.scope === 'comune' ? 'Doar comune' : 'Programul nostru'} azi <span class="count">${agenda.length}</span></h2>
          ${agenda.length ? agenda.map(i => itemRow(i)).join('') : '<div class="empty">Zi liberă 🎉</div>'}
        </div>
        ${wAziCard()}
        <div class="card">
          <h2>✅ Sarcini apropiate <button class="iconbtn small" data-act="tab" data-v="liste">Toate</button></h2>
          ${tasks.length ? tasks.map(taskRow).join('') : '<div class="empty">Nimic urgent.</div>'}
        </div>
      </div>
    </div>`;
}

function viewCal() {
  const seg = `<div class="seg" style="margin:0 0 12px">${[['zi', 'Zi'], ['sapt', 'Săptămână'], ['luna', 'Lună']].map(([v, l]) =>
    `<button class="${ui.cal === v ? 'on' : ''}" data-act="calmode" data-v="${v}">${l}</button>`).join('')}</div>`;
  return seg + (ui.cal === 'zi' ? viewDay() : ui.cal === 'sapt' ? viewWeek() : viewMonth());
}

function layoutLane(items) {
  const out = []; let cluster = [], clusterEnd = -1;
  const flush = () => {
    const cols = [];
    cluster.forEach(it => {
      let c = cols.findIndex(end => end <= it.s);
      if (c < 0) { c = cols.length; cols.push(0); }
      cols[c] = it.end; it.col = c;
    });
    cluster.forEach(it => { it.ncol = cols.length; });
    out.push(...cluster); cluster = [];
  };
  items.forEach(it => { if (cluster.length && it.s >= clusterEnd) { flush(); clusterEnd = -1; } cluster.push(it); clusterEnd = Math.max(clusterEnd, it.end); });
  if (cluster.length) flush();
  return out;
}

function viewDay() {
  const d = ui.date, items = dayItems(d);
  const timed = items.filter(i => i.s != null), allDay = items.filter(i => i.s == null);
  const startH = Math.min(S.dayStart, ...timed.map(i => Math.floor(i.s / 60)));
  const endH = 24, top = startH * 60;
  const lanes = S.scope === 'noi' ? [me(), other()] : [S.scope === 'comune' ? 'shared' : me()];
  const showSlots = S.scope !== 'eu';
  const slots = showSlots ? freeSlots(d) : [];

  const laneHtml = (p, idx) => {
    const list = layoutLane(timed.filter(i => p === 'shared' || i.e.who.includes(p)).map(i => ({ ...i })));
    const blocks = list.map(i => {
      const h = Math.max((i.end - i.s) * PX, 24), w = 100 / i.ncol;
      const side = S.scope === 'noi' && i.shared ? (idx === 0 ? 'la' : 'lb') : '';
      const cp = p === 'shared' ? 'all' : p, ck = d <= today();
      return `<div class="blk ${i.shared ? 'shared' : ''} ${side} ${checkState(i.e, d, cp) === 'on' ? 'done' : ''} ${ck ? 'has-ck' : ''}" style="--c:${color(i.e)};top:${(i.s - top) * PX}px;height:${h}px;left:${i.col * w}%;width:${w}%"
        data-act="open" data-id="${i.e.id}" data-date="${d}">
        <div><b>${icon(i.e)} ${esc(i.e.title)}</b>${h >= 38 ? `<span class="muted">${fmtMin(i.s)}–${fmtMin(i.end)}${i.shared && side !== 'lb' ? ' · ❤' : ''}</span>` : ''}</div>${ck ? checkBtn(i.e, d, cp) : ''}</div>`;
    }).join('');
    return `<div class="lane" data-act="lanetap" data-p="${p}" data-top="${top}">${blocks}</div>`;
  };

  const hours = Array.from({ length: endH - startH }, (_, k) => `<span style="top:${k * 60 * PX}px">${k ? pad(startH + k) + ':00' : ''}</span>`).join('');
  const slotHtml = slots.map(([s, e]) => `<div class="slot" style="top:${(s - top) * PX}px;height:${(e - s) * PX}px"><span>liberi amândoi</span></div>`).join('');
  const nowLine = d === today() && nowMin() >= top ? `<div class="nowline" style="top:${(nowMin() - top) * PX}px"></div>` : '';
  const heads = lanes.length > 1 ? `<div class="lane-heads" style="grid-template-columns:repeat(${lanes.length},1fr)">${lanes.map(p => `<div>${avatar(p)} ${esc(pname(p))}</div>`).join('')}</div>` : '';
  const sharedCount = items.filter(i => i.shared).length;

  return `
    ${S.scope !== 'eu' ? `<div class="muted small" style="margin-bottom:8px">❤ ${sharedCount} momente împreună · 🟢 ${slots.length} intervale libere comune · atinge o zonă goală ca să adaugi</div>` : '<div class="muted small" style="margin-bottom:8px">Doar programul tău (inclusiv activitățile comune). Atinge o zonă goală ca să adaugi.</div>'}
    ${allDay.length ? `<div class="allday">${allDay.map(i => `<button class="chip" style="--c:${color(i.e)}" data-act="open" data-id="${i.e.id}" data-date="${d}">${icon(i.e)} ${esc(i.e.title)}</button>`).join('')}</div>` : ''}
    ${heads}
    <div class="tl" id="tl" style="height:${(endH - startH) * 60 * PX}px">
      <div class="tl-hours">${hours}</div>
      <div class="tl-lanes" style="grid-template-columns:repeat(${lanes.length},1fr)">
        <div style="position:absolute;inset:0;pointer-events:none">${slotHtml}</div>
        ${lanes.map(laneHtml).join('')}
      </div>
      ${nowLine}
    </div>`;
}

function viewWeek() {
  const mon = mondayOf(ui.date), t = today();
  return `<div class="week">${Array.from({ length: 7 }, (_, k) => {
    const d = addDays(mon, k), items = dayItems(d), sh = items.filter(i => i.shared).length;
    return `<div class="card">
      <div class="dayhead ${d === t ? 'today' : ''}" data-act="pickday" data-date="${d}">
        <span class="d">${DAYS[pd(d).getDay()]} ${pd(d).getDate()}</span>
        ${sh ? `<span class="tag">❤ ${sh}</span>` : ''}
      </div>
      ${items.length ? items.map(i => itemRow(i, { showSteps: false })).join('') : '<div class="empty">Liber</div>'}
    </div>`;
  }).join('')}</div>`;
}

function viewMonth() {
  const base = pd(ui.date), first = ds(new Date(base.getFullYear(), base.getMonth(), 1));
  const start = mondayOf(first), t = today();
  let cells = '';
  for (let k = 0; k < 42; k++) {
    const d = addDays(start, k), dd = pd(d);
    if (k === 35 && dd.getMonth() !== base.getMonth()) break;
    const items = dayItems(d), sh = items.filter(i => i.shared).length;
    cells += `<div class="mcell ${dd.getMonth() !== base.getMonth() ? 'out' : ''} ${d === t ? 'today' : ''}" data-act="pickday" data-date="${d}">
      <span class="n">${dd.getDate()}</span>
      <div class="dots">${items.slice(0, 8).map(i => `<i class="dot" style="--c:${color(i.e)}"></i>`).join('')}</div>
      ${items.slice(0, 4).map(i => { const ok = checkState(i.e, d, checkFor(i.e)) === 'on';
        return `<span class="mt ${ok ? 'ok' : ''}" style="--c:${color(i.e)}">${ok ? '✓ ' : ''}${i.s == null ? '' : fmtMin(i.s) + ' '}${esc(i.e.title)}</span>`; }).join('')}
      ${sh ? `<span class="heart">❤ ${sh}</span>` : ''}
    </div>`;
  }
  return `<div class="month">${[1, 2, 3, 4, 5, 6, 0].map(w => `<div class="wd">${DAYS[w]}</div>`).join('')}${cells}</div>
    <div class="muted small" style="margin-top:10px">
      <span class="dot" style="--c:var(--${me()});display:inline-block"></span> ${esc(pname(me()))} &nbsp;
      <span class="dot" style="--c:var(--${other()});display:inline-block"></span> ${esc(pname(other()))} &nbsp;
      <span class="dot" style="--c:var(--shared);display:inline-block"></span> Împreună
    </div>`;
}

function viewRutine() {
  const rec = S.events.filter(e => e.repeat.type !== 'none' && inScope(e));
  const groups = [
    ['❤️ Comune', rec.filter(e => e.who.length === 2)],
    [`${esc(pname(me()))} (tu)`, rec.filter(e => e.who.length === 1 && e.who[0] === me())],
    [esc(pname(other())), rec.filter(e => e.who.length === 1 && e.who[0] === other())],
  ].filter(g => g[1].length);
  const mon = mondayOf(today()), t = today();
  const routineRow = e => {
    const st = streak(e), occToday = occursOn(e, t);
    const dots = Array.from({ length: 7 }, (_, k) => {
      const d = addDays(mon, k), sch = occursOn(e, d), cs = sch ? checkState(e, d, checkFor(e)) : '';
      return `<i class="${sch ? 'sch' : ''} ${cs === 'on' ? 'ok' : cs === 'half' ? 'half' : ''}" style="--c:${color(e)}">${DAYS[pd(d).getDay()][0]}</i>`;
    }).join('');
    return `<div class="rout" style="--c:${color(e)}">
      <div class="ic">${icon(e)}</div>
      <div class="body" style="flex:1;min-width:0;cursor:pointer" data-act="open" data-id="${e.id}" data-date="${occToday ? t : nextOcc(e)}">
        <div style="font-weight:600">${esc(e.title)} ${avatars(e.who)}</div>
        <div class="muted small">${repeatText(e)}${e.allDay ? '' : ' · ' + e.time}${e.steps.length ? ` · ${e.steps.length} pași` : ''}</div>
        <div class="weekdots">${dots}</div>
      </div>
      ${st ? `<span class="streak">🔥 ${st}</span>` : ''}
      ${occToday ? checkBtn(e, t) : '<span class="muted small">nu azi</span>'}
    </div>`;
  };
  return `
    <div class="hint" style="margin-bottom:12px">Tot ce se repetă: rutine, sală, muncă, facturi. Bifează zilnic și urmărește seria 🔥. Pătratele arată săptămâna curentă.</div>
    <button class="btn" style="width:100%;margin-bottom:12px" data-act="new" data-routine="1">+ Rutină nouă</button>
    ${groups.length ? groups.map(([h, list]) => `<div class="card"><h2>${h} <span class="count">${list.length}</span></h2>${list.map(routineRow).join('')}</div>`).join('')
      : '<div class="card empty">Nicio rutină în filtrul ăsta.</div>'}`;
}

function nextOcc(e) {
  let d = today();
  for (let k = 0; k < 400; k++, d = addDays(d, 1)) if (occursOn(e, d)) return d;
  return e.start;
}

function taskRow(t) {
  const c = t.who === 'both' ? 'var(--shared)' : `var(--${t.who})`;
  const lbl = t.who === 'both' ? 'Amândoi' : pname(t.who);
  const overdue = t.due && t.due < today() && !t.done;
  return `<div class="row ${t.done ? 'done' : ''}" style="--c:${c}">
    <button class="check ${t.done ? 'on' : ''}" data-act="task-done" data-id="${t.id}">${t.done ? '✓' : ''}</button>
    <div class="body"><div class="ttl">${esc(t.text)}</div>
      ${t.due ? `<div class="sub" style="${overdue ? 'color:var(--danger)' : ''}">📅 ${t.due === today() ? 'azi' : longDate(t.due)}${overdue ? ' · întârziat' : ''}</div>` : ''}</div>
    <button class="whochip" style="--c:${c}" data-act="task-who" data-id="${t.id}" title="Schimbă cine se ocupă">${esc(lbl)}</button>
    <button class="x" data-act="task-del" data-id="${t.id}" aria-label="Șterge">×</button>
  </div>`;
}

function viewListe() {
  const seg = `<div class="seg" style="margin:0 0 12px">${[['sarcini', '✅ Sarcini'], ['cumparaturi', '🛒 Cumpărături']].map(([v, l]) =>
    `<button class="${ui.listTab === v ? 'on' : ''}" data-act="listtab" data-v="${v}">${l}</button>`).join('')}</div>`;
  if (ui.listTab === 'sarcini') {
    const vis = S.tasks.filter(t => S.scope === 'eu' ? (t.who === me() || t.who === 'both') : S.scope === 'comune' ? t.who === 'both' : true);
    const open = vis.filter(t => !t.done).sort((a, b) => (a.due || '9') .localeCompare(b.due || '9'));
    const done = vis.filter(t => t.done);
    return seg + `<div class="card">
      <form class="addrow" data-form="task"><input type="text" name="text" placeholder="Sarcină nouă…" autocomplete="off">
        <input type="date" name="due" style="max-width:150px"><button>Adaugă</button></form>
      <div class="hint" style="margin-bottom:6px">Atinge eticheta cu numele ca să schimbi cine se ocupă (tu / ea / amândoi).</div>
      ${open.length ? open.map(taskRow).join('') : '<div class="empty">Nicio sarcină deschisă 🎉</div>'}
    </div>
    ${done.length ? `<div class="card"><h2>Terminate <button class="iconbtn small" data-act="task-clear">Șterge terminatele</button></h2>${done.map(taskRow).join('')}</div>` : ''}`;
  }
  const items = S.shop.slice().sort((a, b) => a.done - b.done);
  return seg + `<div class="card">
    <form class="addrow" data-form="shop"><input type="text" name="text" placeholder="Ce trebuie cumpărat…" autocomplete="off"><button>Adaugă</button></form>
    ${items.length ? items.map(s => `<div class="row ${s.done ? 'done' : ''}" style="--c:var(--${s.by})">
      <button class="check ${s.done ? 'on' : ''}" data-act="shop-done" data-id="${s.id}">${s.done ? '✓' : ''}</button>
      <div class="body"><div class="ttl">${esc(s.text)}</div></div>${avatar(s.by)}
      <button class="x" data-act="shop-del" data-id="${s.id}">×</button></div>`).join('') : '<div class="empty">Lista e goală.</div>'}
    ${S.shop.some(s => s.done) ? '<button class="btn ghost" style="margin-top:10px;width:100%" data-act="shop-clear">Șterge produsele bifate</button>' : ''}
  </div>`;
}

function viewSetari() {
  const person = p => `<div class="field"><div class="lab">Persoana ${p === 'a' ? '1' : '2'}</div>
    <div class="inline"><input type="text" value="${esc(S.people[p].name)}" data-change="name" data-p="${p}">
    <input type="color" value="${S.people[p].color}" data-change="color" data-p="${p}" style="max-width:56px;height:42px;padding:2px"></div></div>`;
  return `
    ${typeof installCard === 'function' ? installCard() : ''}
    ${accountCard()}
    <div class="card"><h2>👫 Noi doi</h2>${person('a')}${person('b')}
      <div class="hint">În contul ăsta ești <b>${esc(pname(me()))}</b>: „Doar eu” arată programul tău.</div>
    </div>
    <div class="card"><h2>⏰ Preferințe</h2>
      <div class="toggle"><span>Ziua începe la</span><select data-change="dayStart" style="max-width:110px">${[4, 5, 6, 7, 8].map(h => `<option ${S.dayStart === h ? 'selected' : ''} value="${h}">${pad(h)}:00</option>`).join('')}</select></div>
      <div class="toggle"><span>Notificări (cât timp aplicația e deschisă)</span><button class="btn ${S.notify ? '' : 'ghost'}" data-act="notify">${S.notify ? 'Pornite' : 'Pornește'}</button></div>
    </div>
    <div class="card"><h2>📤 Date</h2>
      <div class="hint" style="margin-bottom:10px">Exportă în calendarul telefonului (Google / Apple) un fișier .ics cu filtrul curent, sau fă backup complet.</div>
      <div class="actions" style="margin-top:0">
        <button class="btn ghost" data-act="ics">📅 Export .ics</button>
        <button class="btn ghost" data-act="export">💾 Backup</button>
        <button class="btn ghost" data-act="import">📥 Restaurează</button>
      </div>
      <div class="actions">
        <button class="btn danger" data-act="wipe">🧹 Începe de la zero</button>
        <button class="btn ghost" data-act="reset">Pune datele demo</button>
      </div>
      <div class="hint" style="margin-top:6px">„Începe de la zero” șterge activitățile, sarcinile și cumpărăturile${SS.partner ? ' — și pentru ' + esc(pname(other())) + ', pentru că planificatorul e comun' : ''}.</div>
    </div>`;
}

/* ---------------- analytics ---------------- */
const gName = g => (g === 'shared' ? 'Împreună' : pname(g));
const gColor = g => (g === 'shared' ? 'var(--shared)' : `var(--${g})`);
const hrs = m => { const h = m / 60; return (h >= 10 || h === 0 ? Math.round(h) : String(Math.round(h * 10) / 10).replace('.', ',')) + 'h'; };
const capFirst = s => s.charAt(0).toUpperCase() + s.slice(1);
const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); for (const f of [1, 2, 2.5, 5, 10]) if (f * p >= v) return f * p; return 10 * p; };
const seriesFor = () => (S.scope === 'comune' ? ['shared'] : S.scope === 'eu' ? [me(), 'shared'] : [me(), other(), 'shared']);

function periodRange(p, ref) {
  if (p === 'sapt') { const m = mondayOf(ref); return [m, addDays(m, 6)]; }
  if (p === 'luna') { const d = pd(ref); return [ds(new Date(d.getFullYear(), d.getMonth(), 1)), ds(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
  if (p === 'an') { const y = pd(ref).getFullYear(); return [`${y}-01-01`, `${y}-12-31`]; }
  return [addDays(ref, -29), ref];
}
function shiftRef(p, ref, n) {
  const d = pd(ref);
  if (p === 'sapt') return addDays(ref, 7 * n);
  if (p === 'luna') return ds(new Date(d.getFullYear(), d.getMonth() + n, 1));
  if (p === 'an') return ds(new Date(d.getFullYear() + n, 0, 1));
  return addDays(ref, 30 * n);
}

function analyze(from, to) {
  const zero = () => ({ a: 0, b: 0, shared: 0 });
  /* intră în statistici DOAR ce e bifat ca făcut; viitorul nu contează */
  const R = { tot: zero(), plan: zero(), count: 0, due: 0, done: 0, missed: 0, cats: {}, wd: Array.from({ length: 7 }, zero),
    hours: { a: Array(24).fill(0), b: Array(24).fill(0), shared: Array(24).fill(0) }, acts: {} };
  const t = today(), series = seriesFor(), end = to < t ? to : t;
  for (let d = from; d <= end; d = addDays(d, 1)) {
    const wd = (pd(d).getDay() + 6) % 7;
    dayItems(d).forEach(i => {
      if (ui.an.noWork && i.e.cat === 'munca') return;
      // azi: ce n-a trecut încă și nu e bifat nu se numără nici ca planificat, nici ca ratat
      if (d === t && !doneBy(i.e, d).length && (i.s == null || i.end > nowMin())) return;
      const gp = i.shared ? 'shared' : i.e.who[0];           // cum era planificat
      const m = i.s == null ? 0 : +i.e.duration;
      const rel = S.scope === 'eu' ? [me()] : i.e.who;        // cine contează în filtrul curent
      const all = doneBy(i.e, d), by = all.filter(p => rel.includes(p));
      R.plan[gp] += m; R.due += rel.length; R.done += by.length;
      const a = (R.acts[i.e.title.trim().toLowerCase() + '|' + gp] ||= { title: i.e.title, g: gp, cat: i.e.cat, due: 0, full: 0, part: 0, min: 0 });
      a.due++;
      if (!by.length) { R.missed++; return; }
      if (by.length === rel.length) a.full++; else a.part++;
      const g = all.length === 2 ? 'shared' : all[0];        // cum s-a întâmplat de fapt
      if (!series.includes(g)) return;
      a.min += m;
      R.tot[g] += m; R.count++;
      const c = (R.cats[i.e.cat] ||= { ...zero(), n: 0 }); c[g] += m; c.n++;
      R.wd[wd][g] += m;
      if (i.s != null) {
        for (let h = Math.floor(i.s / 60); h < 24 && h * 60 < i.end; h++) {
          const ov = Math.min(i.end, (h + 1) * 60) - Math.max(i.s, h * 60);
          if (ov > 0) R.hours[g][h] += ov;
        }
      }
    });
  }
  return R;
}

const tableView = (head, rows) => `<details class="tview"><summary>Vezi ca tabel</summary><div class="tscroll"><table class="t">
  <thead><tr>${head.map((h, k) => `<th class="${k ? 'n' : ''}">${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(r => `<tr>${r.map((c, k) => `<td class="${k ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

function viewAnaliza() {
  const p = ui.an.p, [from, to] = periodRange(p, ui.an.ref);
  const R = analyze(from, to);
  const [pf, pt] = periodRange(p, shiftRef(p, ui.an.ref, -1)), P = analyze(pf, pt);
  const series = seriesFor();
  const sum = o => series.reduce((s, g) => s + o[g], 0);
  const total = sum(R.tot), ptotal = sum(P.tot), planTotal = sum(R.plan);
  const short = s => `${pd(s).getDate()} ${MONTHS[pd(s).getMonth()].slice(0, 3)}`;
  const lbl = p === 'luna' ? `${capFirst(MONTHS[pd(from).getMonth()])} ${pd(from).getFullYear()}` : p === 'an' ? String(pd(from).getFullYear()) : `${short(from)} – ${short(to)}`;
  const isNow = from <= today() && today() <= to;
  const delta = (cur, prev, fmt) => {
    if (!cur && !prev) return '<span class="delta">&nbsp;</span>';
    if (!prev) return '<span class="delta">fără date în perioada anterioară</span>';
    const d = cur - prev;
    return `<span class="delta">${d > 0 ? '▲ +' : d < 0 ? '▼ −' : '= '}${fmt(Math.abs(d))} față de perioada anterioară</span>`;
  };
  const legend = series.length > 1 ? `<div class="legend">${series.map(g => `<span><i style="background:${gColor(g)}"></i>${esc(gName(g))}</span>`).join('')}</div>` : '';

  /* filtre */
  const filters = `<div class="an-filters">
    <div class="seg">${[['sapt', 'Săptămână'], ['luna', 'Lună'], ['30', '30 zile'], ['an', 'An']].map(([v, l]) =>
      `<button class="${p === v ? 'on' : ''}" data-act="anp" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="datenav"><button class="iconbtn" data-act="annav" data-v="-1">‹</button><span class="lbl">${lbl}</span>
      <button class="iconbtn" data-act="annav" data-v="0" ${isNow ? 'disabled style="opacity:.4"' : ''}>Acum</button><button class="iconbtn" data-act="annav" data-v="1">›</button></div>
    <div class="chips"><label><input type="checkbox" data-change="nowork" ${ui.an.noWork ? 'checked' : ''}><span>💼 Ascunde munca</span></label></div>
  </div>`;

  /* KPI */
  const rate = R.due ? Math.round(R.done / R.due * 100) : null, prate = P.due ? Math.round(P.done / P.due * 100) : null;
  const kpis = `<div class="kpis">
    <div class="kpi"><div class="l">Timp făcut</div><div class="v">${hrs(total)}</div><span class="delta">din ${hrs(planTotal)} planificate${isNow ? ' până acum' : ''}</span>${delta(total, ptotal, hrs)}</div>
    <div class="kpi"><div class="l">Timp împreună</div><div class="v">${hrs(R.tot.shared)}</div><span class="delta">din ${hrs(R.plan.shared)} planificate</span>${delta(R.tot.shared, P.tot.shared, hrs)}</div>
    <div class="kpi"><div class="l">Activități făcute</div><div class="v">${R.count}</div>${R.missed ? `<span class="delta">${R.missed} ratate / nebifate</span>` : ''}${delta(R.count, P.count, String)}</div>
    <div class="kpi"><div class="l">Cât ați bifat</div><div class="v">${rate == null ? '–' : rate + '%'}</div>
      ${rate == null ? '<span class="delta">nimic programat până acum</span>' : `<span class="delta">${R.done} din ${R.due} bifate${prate != null ? ` · înainte ${prate}%` : ''}</span>`}</div>
  </div>`;

  /* împărțirea timpului */
  const split = series.length > 1 && total ? `<div class="card"><h2>⏱ Cum se împarte timpul</h2>
    <div class="segbar" role="img" aria-label="${series.map(g => `${esc(gName(g))} ${Math.round(R.tot[g] / total * 100)}%`).join(', ')}">
      ${series.filter(g => R.tot[g] > 0).map(g => { const sh = R.tot[g] / total * 100;
        return `<div class="sb-part" tabindex="0" style="flex:${R.tot[g]} 1 0;background:${gColor(g)}" data-tip-v="${hrs(R.tot[g])} · ${Math.round(sh)}%" data-tip-l="${esc(gName(g))}">${sh >= 14 ? `<span>${Math.round(sh)}%</span>` : ''}</div>`; }).join('')}
    </div>${legend}
    <div class="hint">${S.scope === 'noi' ? `Fiecare activitate e numărată o dată. ${esc(pname(me()))}: ${hrs(R.tot[me()] + R.tot.shared)} în total, ${esc(pname(other()))}: ${hrs(R.tot[other()] + R.tot.shared)} (cu tot cu timpul comun).` : ''}</div>
  </div>` : '';

  /* categorii */
  const cats = Object.entries(R.cats).map(([k, v]) => ({ k, v, t: sum(v) })).filter(c => c.t > 0).sort((x, y) => y.t - x.t);
  const maxC = Math.max(1, ...cats.map(c => c.t));
  const catCard = `<div class="card"><h2>🏷 Ore pe categorii <span class="count">${cats.length}</span></h2>${legend}
    ${cats.length ? cats.map(c => `<div class="hb-row"><div class="hb-lbl">${CATS[c.k]?.[1] || '📌'} ${CATS[c.k]?.[0] || c.k}</div>
      <div class="hb-track"><div class="hb-bar" style="width:calc((100% - 52px) * ${(c.t / maxC).toFixed(4)})">
        ${series.filter(g => c.v[g] > 0).map(g => `<div class="hb-seg" tabindex="0" style="flex:${c.v[g]} 1 0;background:${gColor(g)}" data-tip-v="${dur(c.v[g])}" data-tip-l="${CATS[c.k]?.[0]} · ${esc(gName(g))}"></div>`).join('')}
      </div><span class="hb-val">${hrs(c.t)}</span></div></div>`).join('') : '<div class="empty">Nimic bifat în perioada asta.</div>'}
    ${cats.length ? tableView(['Categorie', ...series.map(g => esc(gName(g))), 'Total', 'Nr.'], cats.map(c => [`${CATS[c.k]?.[1]} ${CATS[c.k]?.[0]}`, ...series.map(g => dur(c.v[g])), dur(c.t), c.v.n])) : ''}
  </div>`;

  /* zile ale săptămânii */
  const wdT = R.wd.map(sum), maxWh = niceMax(Math.max(...wdT) / 60), PH = 150, topDay = wdT.indexOf(Math.max(...wdT));
  const WD = ['Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm', 'Dum'];
  const wdCard = `<div class="card"><h2>📆 Pe zile ale săptămânii <span class="count">${p === 'sapt' ? 'ore' : 'ore în total'}</span></h2>${legend}
    <div class="vc" style="height:${PH}px">
      <div class="vc-y">${[0, maxWh / 2, maxWh].map(v => `<span style="bottom:${v / maxWh * PH}px">${String(v).replace('.', ',')}h</span>`).join('')}</div>
      <div class="vc-plot">${[maxWh / 2, maxWh].map(v => `<div class="vc-grid" style="bottom:${v / maxWh * PH}px"></div>`).join('')}
        ${R.wd.map((o, k) => `<div class="vc-slot"><div class="vc-col">
          ${series.filter(g => o[g] > 0).map(g => `<div class="vc-seg" tabindex="0" style="height:${Math.max(2, o[g] / 60 / maxWh * PH - 2)}px;background:${gColor(g)}" data-tip-v="${dur(o[g])}" data-tip-l="${WD[k]} · ${esc(gName(g))}"></div>`).join('')}
          ${k === topDay && wdT[k] ? `<span class="vc-cap">${hrs(wdT[k])}</span>` : ''}</div></div>`).join('')}
      </div>
    </div>
    <div class="vc-x">${WD.map(d => `<span>${d}</span>`).join('')}</div>
    ${tableView(['Zi', ...series.map(g => esc(gName(g))), 'Total'], R.wd.map((o, k) => [WD[k], ...series.map(g => dur(o[g])), dur(wdT[k])]))}
  </div>`;

  /* ore din zi (heatmap) */
  const h0 = Math.min(S.dayStart, 6), H = Array.from({ length: 24 - h0 }, (_, k) => h0 + k);
  const maxH = Math.max(1, ...series.flatMap(g => H.map(h => R.hours[g][h])));
  const hmCard = `<div class="card"><h2>🕒 Pe ore din zi <span class="count">când e cel mai aglomerat</span></h2>
    <div class="hm" style="--n:${H.length}">
      ${series.map(g => `<div class="hm-row"><div class="hm-lbl"><i style="background:${gColor(g)}"></i>${esc(gName(g))}</div>
        ${H.map(h => { const v = R.hours[g][h];
          return `<div class="hm-c" tabindex="0" style="${v ? `background:color-mix(in srgb, ${gColor(g)} ${Math.round(14 + 86 * v / maxH)}%, transparent)` : ''}"
            data-tip-v="${dur(v)}" data-tip-l="${esc(gName(g))} · ${pad(h)}:00–${pad((h + 1) % 24)}:00"></div>`; }).join('')}</div>`).join('')}
      <div class="hm-row hm-x"><div></div>${H.map(h => `<span>${h % 3 === 0 ? pad(h) : ''}</span>`).join('')}</div>
    </div>
    <div class="hm-scale"><span>puțin</span><i></i><span>mult</span></div>
    ${tableView(['Ora', ...series.map(g => esc(gName(g)))], H.map(h => [`${pad(h)}:00`, ...series.map(g => dur(R.hours[g][h]))]))}
  </div>`;

  /* trend timp împreună */
  const endMon = mondayOf(to);
  const weeks = Array.from({ length: 8 }, (_, k) => { const m = addDays(endMon, -7 * (7 - k)); return { m, v: analyze(m, addDays(m, 6)).tot.shared }; });
  const maxT = niceMax(Math.max(...weeks.map(w => w.v)) / 60), TH = 120;
  const trendCard = `<div class="card"><h2>❤️ Timp împreună · ultimele 8 săptămâni</h2>
    <div class="vc" style="height:${TH}px">
      <div class="vc-y">${[0, maxT / 2, maxT].map(v => `<span style="bottom:${v / maxT * TH}px">${String(v).replace('.', ',')}h</span>`).join('')}</div>
      <div class="vc-plot">${[maxT / 2, maxT].map(v => `<div class="vc-grid" style="bottom:${v / maxT * TH}px"></div>`).join('')}
        ${weeks.map((w, k) => `<div class="vc-slot"><div class="vc-col">
          ${w.v ? `<div class="vc-seg" tabindex="0" style="height:${w.v / 60 / maxT * TH}px;background:var(--shared);${k < 7 ? 'opacity:.55' : ''}" data-tip-v="${dur(w.v)}" data-tip-l="Săptămâna ${short(w.m)}"></div>` : ''}
          ${k === 7 ? `<span class="vc-cap">${hrs(w.v)}</span>` : ''}</div></div>`).join('')}
      </div>
    </div>
    <div class="vc-x">${weeks.map(w => `<span>${pd(w.m).getDate()}.${pad(pd(w.m).getMonth() + 1)}</span>`).join('')}</div>
    ${tableView(['Săptămâna', 'Împreună'], weeks.map(w => [short(w.m), dur(w.v)]))}
  </div>`;

  /* top activități */
  const acts = Object.values(R.acts).sort((x, y) => y.min - x.min || (y.full + y.part) - (x.full + x.part) || y.due - x.due);
  const actCard = `<div class="card"><h2>🏆 Activități <span class="count">${acts.length}</span></h2>
    ${acts.length ? `<div class="tscroll"><table class="t">
      <thead><tr><th>Activitate</th><th class="n">Făcute</th><th class="n">Ore</th><th class="n">%</th></tr></thead>
      <tbody>${acts.map(a => `<tr><td><span class="kdot" style="background:${gColor(a.g)}"></span>${CATS[a.cat]?.[1] || ''} ${esc(a.title)}
        <div class="muted small">${esc(gName(a.g))}${a.part ? ` · ${a.part}× doar unul dintre voi` : ''}</div></td>
        <td class="n">${a.full} din ${a.due}</td><td class="n">${a.min ? dur(a.min) : '–'}</td>
        <td class="n">${Math.round(a.full / a.due * 100)}%</td></tr>`).join('')}</tbody></table></div>
      <div class="hint">„Făcute” = de câte ori a fost bifată din câte ori era programată până acum.</div>` : '<div class="empty">Nicio activitate programată până acum în perioada asta.</div>'}
  </div>`;

  /* observații */
  const ins = [];
  {
    const bestWd = R.wd.map(o => o.shared).reduce((bi, v, k, arr) => (v > arr[bi] ? k : bi), 0);
    if (R.wd[bestWd].shared) ins.push(`❤️ Cel mai mult timp împreună îl aveți <b>${DAYS_LONG[(bestWd + 1) % 7]}</b> (${hrs(R.wd[bestWd].shared)}).`);
  }
  if (total) ins.push(`👫 <b>${Math.round(R.tot.shared / total * 100)}%</b> din timpul făcut l-ați petrecut împreună.`);
  const busy = H.reduce((bh, h) => (sum({ a: R.hours.a[h], b: R.hours.b[h], shared: R.hours.shared[h] }) > sum({ a: R.hours.a[bh], b: R.hours.b[bh], shared: R.hours.shared[bh] }) ? h : bh), H[0]);
  if (total) ins.push(`🕒 Cea mai aglomerată oră: <b>${pad(busy)}:00–${pad(busy + 1)}:00</b>.`);
  if (acts[0]?.min) ins.push(`🏆 Cel mai mult timp merge pe <b>${esc(acts[0].title)}</b> (${dur(acts[0].min)}).`);
  if (planTotal && total) ins.push(`✅ Ați făcut <b>${Math.round(total / planTotal * 100)}%</b> din orele planificate (${hrs(total)} din ${hrs(planTotal)}).`);
  {
    const miss = acts.map(a => ({ a, n: a.due - a.full - a.part })).filter(x => x.n > 0).sort((x, y) => y.n - x.n)[0];
    if (miss && R.count) ins.push(`⚠️ <b>${esc(miss.a.title)}</b> a rămas nebifată de ${miss.n} ${miss.n === 1 ? 'dată' : 'ori'}.`);
  }
  if (rate != null && prate != null && rate !== prate) ins.push(rate > prate ? `📈 Ați bifat mai mult decât în perioada anterioară (${prate}% → ${rate}%).` : `📉 Ați bifat mai puțin decât în perioada anterioară (${prate}% → ${rate}%).`);
  const insCard = ins.length ? `<div class="card"><h2>💡 Pe scurt</h2><ul class="insights">${ins.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';

  const future = from > today();
  const note = future ? `<div class="card an-note">📅 Perioada asta n-a început încă. În Analiză intră doar ce ați bifat ca făcut.</div>`
    : !R.count && R.due ? `<div class="card an-note">☑️ Nimic bifat încă în perioada asta. Aici intră <b>doar activitățile bifate</b> ca făcute — bifează-le în Azi sau în Calendar (cercul din dreapta fiecărei activități).
      <button class="btn" style="margin-top:10px" data-act="tab" data-v="cal">Deschide calendarul</button></div>`
    : `<div class="hint" style="margin:-4px 0 12px">☑️ Se numără doar activitățile bifate ca făcute (cele cu ⚡ se bifează singure). Ce n-ați bifat apare ca ratat.</div>`;
  return `${filters}${note}${kpis}<div class="cols"><div>${insCard}${split}${catCard}${trendCard}</div><div>${wdCard}${hmCard}${actCard}</div></div>`;
}

/* tooltip pentru grafice: valoarea întâi, eticheta după; text inserat cu textContent */
const tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
function showTip(el, x, y) {
  const b = document.createElement('b'); b.textContent = el.dataset.tipV;
  const s = document.createElement('span'); s.textContent = el.dataset.tipL;
  tip.replaceChildren(b, s); tip.style.display = 'block';
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2)) + 'px';
  tip.style.top = (y - h - 12 < 8 ? y + 16 : y - h - 12) + 'px';
}
const hideTip = () => { tip.style.display = 'none'; };
document.addEventListener('pointermove', ev => { const el = ev.target.closest?.('[data-tip-v]'); el ? showTip(el, ev.clientX, ev.clientY) : hideTip(); });
document.addEventListener('pointerdown', ev => { const el = ev.target.closest?.('[data-tip-v]'); el ? showTip(el, ev.clientX, ev.clientY) : hideTip(); });
document.addEventListener('focusin', ev => { const el = ev.target.closest?.('[data-tip-v]'); if (!el) return hideTip(); const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); });
window.addEventListener('scroll', hideTip, { passive: true });

/* ---------------- sheet: detail + editor ---------------- */
const sheet = $('#sheet');
function openSheet(html) { $('#sheetBody').innerHTML = html; if (!sheet.open) sheet.showModal(); }
function closeSheet() { sheet.close(); }
sheet.addEventListener('click', ev => { if (ev.target === sheet) closeSheet(); });

function showDetail(id, date) {
  const e = S.events.find(x => x.id === id); if (!e) return;
  const i = { e, date, s: e.allDay ? null : toMin(e.time) }; i.end = i.s == null ? null : i.s + +e.duration;
  const by = doneBy(e, date), full = by.length === e.who.length, sd = e.stepsDone[date] || [];
  const autoNote = !e.auto ? 'Doar activitățile bifate intră în Analiză.'
    : autoDue(e, date) ? '⚡ Se bifează automat. Debifeaz-o doar dacă n-ai făcut-o.'
    : `⚡ Se bifează automat${e.allDay ? '' : ` la ${fmtMin((toMin(e.time) + +e.duration) % 1440)}`}, dacă n-o debifezi.`;
  const doneHtml = date > today()
    ? `<div class="hint" style="text-align:center;margin:4px 0 0">${e.auto ? autoNote : 'Poți bifa activitatea începând din ziua ei. Doar ce e bifat intră în Analiză.'}</div>`
    : `${e.who.length === 2 ? `<div class="field"><div class="lab">Cine a fost?</div><div class="donewho">${e.who.map(p => `<button class="dw ${by.includes(p) ? 'on' : ''}" style="--c:var(--${p})" data-act="done" data-id="${e.id}" data-date="${date}" data-p="${p}" data-sheet="1" aria-pressed="${by.includes(p)}">
          ${avatar(p)}<span><b>${esc(pname(p))}</b><small>${by.includes(p) ? '✓ a fost' : 'nebifat'}</small></span></button>`).join('')}</div></div>` : ''}
      <button class="btn ${full ? 'ghost' : ''}" style="width:100%" data-act="done" data-id="${e.id}" data-date="${date}" data-p="all" data-sheet="1">${full ? (e.auto ? '✕ N-am făcut-o' : '↺ Marchează ca nefăcut') : e.who.length === 2 ? '✓ Am fost amândoi' : '✓ Am făcut-o'}</button>
      <div class="hint" style="text-align:center;margin-top:6px">${autoNote}</div>`;
  openSheet(`
    <div class="sheet-h"><h3>${icon(e)} ${esc(e.title)}</h3><button class="x" data-act="close">×</button></div>
    <div class="detail-meta" style="--c:${color(e)}">
      <div>📅 <span class="cap" style="display:inline-block">${longDate(date)}</span></div>
      <div>🕒 ${timeRange(i)}${i.s != null ? ` <span class="muted">(${dur(+e.duration)})</span>` : ''}</div>
      <div>${avatars(e.who)} ${e.who.map(p => esc(pname(p))).join(' + ')} ${e.who.length === 2 ? '<span class="tag">❤ Împreună</span>' : ''}</div>
      <div>🔁 ${repeatText(e)}${e.repeat.type !== 'none' && streak(e) ? ` · <span class="streak">🔥 ${streak(e)}</span>` : ''}</div>
      ${e.auto ? '<div>⚡ Se bifează automat</div>' : ''}
      ${e.reminder ? `<div>🔔 cu ${e.reminder} min înainte</div>` : ''}
      ${e.notes ? `<div style="white-space:pre-wrap">📝 ${esc(e.notes)}</div>` : ''}
    </div>
    ${e.steps.length ? `<div class="field"><div class="lab">Pași</div><div class="steps">${e.steps.map((st, k) =>
      `<button class="step ${sd.includes(k) ? 'on' : ''}" data-act="step" data-id="${e.id}" data-date="${date}" data-i="${k}" data-sheet="1">${esc(st)}</button>`).join('')}</div></div>` : ''}
    ${doneHtml}
    <div class="actions">
      <button class="btn ghost" data-act="edit" data-id="${e.id}">✏️ Editează</button>
      ${e.repeat.type !== 'none' ? `<button class="btn ghost" data-act="skip" data-id="${e.id}" data-date="${date}">⏭ Sari doar azi</button>` : ''}
      <button class="btn danger" data-act="del" data-id="${e.id}">🗑 Șterge${e.repeat.type !== 'none' ? ' seria' : ''}</button>
    </div>`);
}

/* ce zile apar bifate în editor pentru fiecare fel de repetare */
function chipDays(type, interval, days, start) {
  if (type === 'weekdays') return [1, 2, 3, 4, 5];
  if (type === 'daily') return interval > 1 ? [] : [0, 1, 2, 3, 4, 5, 6];
  if (type === 'weekly') return days?.length ? days : [pd(start).getDay()];
  return [];
}

function showEditor(e, isNew) {
  const r = e.repeat;
  const whoChip = p => `<label style="--c:var(--${p})"><input type="checkbox" name="who" value="${p}" ${e.who.includes(p) ? 'checked' : ''}><span>${avatar(p)} ${esc(pname(p))}</span></label>`;
  const onDays = chipDays(r.type, +r.interval || 1, r.days, e.start);
  const dayChips = [1, 2, 3, 4, 5, 6, 0].map(w => `<label><input type="checkbox" name="days" value="${w}" data-change="days" aria-label="${DAYS_LONG[w]}" ${onDays.includes(w) ? 'checked' : ''}><span>${DAYS[w]}</span></label>`).join('');
  const endT = e.allDay ? '10:00' : fmtMin((toMin(e.time) + +e.duration) % 1440);
  openSheet(`
    <form id="editor" data-form="event" data-id="${e.id}" data-new="${isNew ? 1 : 0}" class="rt-${r.type} ${e.allDay ? 'is-allday' : ''}">
      <div class="sheet-h"><h3>${isNew ? 'Activitate nouă' : 'Editează'}</h3><button type="button" class="x" data-act="close">×</button></div>
      <div class="field"><input type="text" name="title" value="${esc(e.title)}" placeholder="Ce faceți? (ex. Sală, Cină, Rutina de dimineață)" required autocomplete="off"></div>
      <div class="field"><div class="lab">Cine participă</div><div class="chips">${whoChip(me())}${whoChip(other())}</div>
        <div class="hint" style="margin-top:4px">Bifați amândoi ca să apară ca activitate comună ❤</div></div>
      <div class="field"><div class="lab">Categorie</div><div class="chips">${Object.entries(CATS).map(([k, [l, ic]]) =>
        `<label><input type="radio" name="cat" value="${k}" ${e.cat === k ? 'checked' : ''}><span>${ic} ${l}</span></label>`).join('')}</div></div>
      <div class="field"><div class="lab">Când</div>
        <div class="inline"><input type="date" name="start" value="${e.start}" required data-change="rep">
          <div class="chips" style="flex:0 0 auto"><label><input type="checkbox" name="allDay" ${e.allDay ? 'checked' : ''} data-change="allday"><span>Toată ziua</span></label></div></div>
        <div class="inline timefields" style="margin-top:8px ${e.allDay ? ';display:none' : ''}">
          <input type="time" name="time" value="${e.allDay ? '09:00' : e.time}"><span class="muted" style="flex:0">→</span><input type="time" name="end" value="${endT}"></div>
      </div>
      <div class="field"><div class="lab">Se repetă</div>
        <select name="rtype" data-change="rtype">
          ${[['none', 'Nu'], ['daily', 'Zilnic'], ['weekdays', 'Luni – Vineri'], ['weekly', 'Săptămânal, în zilele bifate'], ['monthly', 'Lunar'], ['yearly', 'Anual']].map(([v, l]) =>
            `<option value="${v}" ${r.type === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <div class="rep-days chips" style="margin-top:8px">${dayChips}</div>
        <div class="rep-more inline" style="margin-top:8px">
          <span class="small muted rep-iv" style="flex:0 0 auto">La fiecare</span><input class="rep-iv" type="number" name="interval" min="1" max="12" value="${r.interval || 1}" data-change="interval" style="max-width:70px">
          <span class="small muted" style="flex:0 0 auto">până la</span><input type="date" name="until" value="${r.until || ''}" data-change="rep">
        </div>
        <div class="rep-sum hint" style="margin-top:6px" aria-live="polite"></div>
      </div>
      <div class="field"><div class="lab">Cum o bifez</div><div class="chips">
          <label><input type="radio" name="auto" value="0" ${e.auto ? '' : 'checked'}><span>☑️ Bifez eu când o fac</span></label>
          <label><input type="radio" name="auto" value="1" ${e.auto ? 'checked' : ''}><span>⚡ Automat</span></label></div>
        <div class="hint" style="margin-top:4px">⚡ Automat: se bifează singură după ce se termină (bun pentru muncă sau alte lucruri fixe). O debifezi doar când n-ai făcut-o.</div></div>
      <div class="field"><div class="lab">Pași / checklist (unul pe rând)</div>
        <textarea name="steps" placeholder="ex.&#10;Apă + vitamine&#10;10 min stretching">${esc(e.steps.join('\n'))}</textarea></div>
      <div class="field"><div class="lab">Mementou</div>
        <select name="reminder">${[[0, 'Fără'], [5, '5 min înainte'], [15, '15 min înainte'], [30, '30 min înainte'], [60, '1 oră înainte'], [120, '2 ore înainte']].map(([v, l]) =>
          `<option value="${v}" ${+e.reminder === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><div class="lab">Notițe</div><textarea name="notes" placeholder="Locație, detalii…">${esc(e.notes)}</textarea></div>
      <div class="actions"><button type="button" class="btn ghost" data-act="close">Anulează</button><button class="btn">Salvează</button></div>
    </form>`);
  updateEditorVisibility();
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
  if (e.repeat.type === 'none') return 'Bifează zilele în care se repetă, în orice combinație.';
  if (!e.start) return '';
  const first = firstDate(e);
  if (!first) return '⚠️ Nu apare în nicio zi până la data aleasă.';
  return `🔁 ${repeatText(e)}${first === e.start ? '' : ` · începe ${longDate(first)}`}`;
}

function updateEditorVisibility() {
  const f = $('#editor'); if (!f) return;
  const t = f.rtype.value;
  f.querySelector('.rep-days').style.display = t === 'monthly' || t === 'yearly' ? 'none' : '';
  f.querySelector('.rep-sum').textContent = repeatSummary(f);
  f.querySelector('.rep-more').style.display = t === 'none' ? 'none' : '';
  f.querySelectorAll('.rep-iv').forEach(x => { x.style.display = t === 'weekdays' ? 'none' : ''; });
  f.querySelector('.timefields').style.display = f.allDay.checked ? 'none' : '';
}

function saveEditor(f) {
  const fd = new FormData(f);
  const who = fd.getAll('who');
  if (!who.length) { alert('Alege cel puțin o persoană.'); return; }
  const title = (fd.get('title') || '').trim();
  if (!title) return;
  const allDay = !!fd.get('allDay');
  let duration = 60;
  if (!allDay) {
    const s = toMin(fd.get('time')), en = toMin(fd.get('end'));
    duration = en > s ? en - s : en + 1440 - s;
  }
  const data = {
    title, who: [me(), other()].filter(p => who.includes(p)), cat: fd.get('cat') || 'altele', start: fd.get('start'), allDay,
    time: allDay ? '09:00' : fd.get('time'), duration,
    repeat: readRepeat(f),
    steps: (fd.get('steps') || '').split('\n').map(x => x.trim()).filter(Boolean),
    reminder: +fd.get('reminder') || 0, notes: (fd.get('notes') || '').trim(), auto: fd.get('auto') === '1',
  };
  if (f.dataset.new === '1') S.events.push(mkEvent({ ...data, id: f.dataset.id }));
  else Object.assign(S.events.find(x => x.id === f.dataset.id), data);
  save(); closeSheet(); render();
}

/* ---------------- actions ---------------- */
const findEv = id => S.events.find(x => x.id === id);
const ACT = {
  ...WORK_ACT,
  tab: d => { ui.tab = d.v; ui.scrolled = false; window.scrollTo(0, 0); },
  scope: d => { S.scope = d.v; save(); ui.scrolled = false; },
  calmode: d => { ui.cal = d.v; ui.scrolled = false; },
  listtab: d => { ui.listTab = d.v; },
  nav: d => {
    const n = +d.v; ui.scrolled = false;
    if (n === 0) { ui.date = today(); return; }
    if (ui.cal === 'zi') ui.date = addDays(ui.date, n);
    else if (ui.cal === 'sapt') ui.date = addDays(ui.date, 7 * n);
    else { const x = pd(ui.date); ui.date = ds(new Date(x.getFullYear(), x.getMonth() + n, 1)); }
  },
  pickday: d => { ui.date = d.date; ui.cal = 'zi'; ui.tab = 'cal'; ui.scrolled = false; window.scrollTo(0, 0); },
  open: d => { showDetail(d.id, d.date); return false; },
  close: () => { closeSheet(); return false; },
  new: d => {
    const date = d.date || (ui.tab === 'cal' ? ui.date : today());
    const who = d.shared || S.scope === 'comune' ? [me(), other()] : [me()];
    const e = mkEvent({ start: date, time: d.time || fmtMin(Math.min(22 * 60, Math.ceil(nowMin() / 30) * 30)), who,
      cat: d.routine ? 'rutina' : d.shared ? 'timp' : 'altele', repeat: { type: d.routine ? 'daily' : 'none', interval: 1, days: [], until: '' } });
    showEditor(e, true); return false;
  },
  lanetap: (d, el, ev) => {
    if (ev.target !== el) return false;
    const y = ev.clientY - el.getBoundingClientRect().top;
    const m = Math.round((+d.top + y / PX) / 30) * 30;
    const who = d.p === 'shared' ? [me(), other()] : [d.p];
    showEditor(mkEvent({ start: ui.date, time: fmtMin(Math.min(m, 23 * 60)), who, cat: who.length === 2 ? 'timp' : 'altele' }), true);
    return false;
  },
  edit: d => { showEditor(structuredClone(findEv(d.id)), false); return false; },
  done: d => {
    const e = findEv(d.id), by = doneBy(e, d.date);
    if (d.date > today()) return false;
    if (!d.p || d.p === 'all') setDone(e, d.date, by.length === e.who.length ? [] : e.who);
    else setDone(e, d.date, by.includes(d.p) ? by.filter(x => x !== d.p) : [...by, d.p]);
    save(); if (d.sheet) showDetail(d.id, d.date);
  },
  step: d => {
    const e = findEv(d.id), k = +d.i, arr = e.stepsDone[d.date] || [];
    e.stepsDone[d.date] = arr.includes(k) ? arr.filter(x => x !== k) : [...arr, k];
    if (d.date <= today()) setDone(e, d.date, e.stepsDone[d.date].length === e.steps.length ? e.who : []);
    save(); if (d.sheet) showDetail(d.id, d.date);
  },
  skip: d => { const e = findEv(d.id); e.skip.push(d.date); save(); closeSheet(); },
  del: d => {
    const e = findEv(d.id);
    if (!confirm(`Ștergi „${e.title}”${e.repeat.type !== 'none' ? ' (toată seria)' : ''}?`)) return false;
    S.events = S.events.filter(x => x.id !== d.id); save(); closeSheet();
  },
  'task-done': d => { const t = S.tasks.find(x => x.id === d.id); t.done = !t.done; save(); },
  'task-who': d => { const t = S.tasks.find(x => x.id === d.id); const order = [me(), other(), 'both']; t.who = order[(order.indexOf(t.who) + 1) % 3]; save(); },
  'task-del': d => { S.tasks = S.tasks.filter(x => x.id !== d.id); save(); },
  'task-clear': () => { S.tasks = S.tasks.filter(t => !t.done); save(); },
  'shop-done': d => { const s = S.shop.find(x => x.id === d.id); s.done = !s.done; save(); },
  'shop-del': d => { S.shop = S.shop.filter(x => x.id !== d.id); save(); },
  'shop-clear': () => { S.shop = S.shop.filter(s => !s.done); save(); },
  notify: async () => {
    if (S.notify) { S.notify = false; save(); render(); return false; }
    if (!('Notification' in window)) { alert('Browserul nu suportă notificări.'); return false; }
    const p = await Notification.requestPermission();
    S.notify = p === 'granted'; save(); render(); return false;
  },
  export: () => { download(`organizator-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json'); return false; },
  import: () => { $('#importFile').click(); return false; },
  ics: () => { exportICS(); return false; },
  anp: d => { ui.an.p = d.v; ui.an.ref = today(); },
  annav: d => { const n = +d.v; ui.an.ref = n ? shiftRef(ui.an.p, ui.an.ref, n) : today(); },
  reset: () => { if (confirm('Ștergi tot și pui înapoi datele demo?')) { const keep = { me: S.me, scope: S.scope, notify: S.notify }; S = { ...seed(), ...keep }; save(); } },
  wipe: () => { if (confirm('Ștergi toate activitățile, sarcinile, cumpărăturile și jurnalul tău de muncă? Numele și setările rămân.')) { S.events = []; S.tasks = []; S.shop = []; S.work = (S.work || []).filter(w => w.by !== me()); S.workProj = (S.workProj || []).filter(p => p.by !== me()); save(); ui.tab = 'azi'; } },
};

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  ev.preventDefault();
  const res = fn(el.dataset, el, ev);
  if (res !== false && !(res instanceof Promise)) render();
});

document.addEventListener('submit', ev => {
  const f = ev.target; ev.preventDefault();
  if (f.dataset.form === 'event') return saveEditor(f);
  if (f.dataset.form === 'wedit') return wSaveSheet(f);
  const text = (f.text?.value || '').trim(); if (!text) return;
  if (f.dataset.form === 'work') {
    if (!wAdd(f, text)) return;
  } else if (f.dataset.form === 'wproj') {
    const p = wProjByName(text, true); ui.w.proj = p.id;
  } else if (f.dataset.form === 'task') {
    S.tasks.push({ id: uid(), text, who: S.scope === 'comune' ? 'both' : me(), due: f.due.value || '', done: false, by: me() });
  } else if (f.dataset.form === 'shop') {
    S.shop.push({ id: uid(), text, done: false, by: me() });
  }
  save(); render();
  const inp = f.dataset.form === 'wproj' ? null : $(`form[data-form="${f.dataset.form}"][data-date="${f.dataset.date ?? ''}"] input[name=text]`) || $(`form[data-form="${f.dataset.form}"] input[name=text]`);
  inp && inp.focus();
});

document.addEventListener('change', ev => {
  const el = ev.target, c = el.dataset.change; if (!c) return;
  if (['rtype', 'days', 'interval', 'rep', 'allday'].includes(c)) {
    if (c !== 'rep' && c !== 'allday') syncRepeat(el.form, c);
    return updateEditorVisibility();
  }
  if (c === 'name') S.people[el.dataset.p].name = el.value.trim() || (el.dataset.p === 'a' ? 'Eu' : 'Ea');
  if (c === 'color') S.people[el.dataset.p].color = el.value;
  if (c === 'dayStart') S.dayStart = +el.value;
  if (c === 'nowork') { ui.an.noWork = el.checked; return render(); }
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

function exportICS() {
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const ie = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Organizator//Noi doi//RO', 'CALSCALE:GREGORIAN'];
  S.events.filter(e => inScope(e)).forEach(e => {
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
    L.push(`SUMMARY:${ie((e.who.length === 2 ? '❤ ' : '') + e.title + ' · ' + e.who.map(pname).join(' + '))}`);
    const desc = [e.notes, e.steps.length ? 'Pași: ' + e.steps.join(', ') : ''].filter(Boolean).join('\n');
    if (desc) L.push(`DESCRIPTION:${ie(desc)}`);
    if (e.reminder) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ie(e.title)}`, `TRIGGER:-PT${e.reminder}M`, 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  download(`organizator-${S.scope}.ics`, L.join('\r\n'), 'text/calendar');
}

/* ---------------- header + render ---------------- */
const TITLES = { azi: 'Azi', cal: 'Calendar', munca: 'Muncă', rutine: 'Rutine', liste: 'Liste', analiza: 'Analiză', setari: 'Setări' };
function renderHeader() {
  $('#title').textContent = TITLES[ui.tab];
  $('#whoami').innerHTML = `${avatar(me())} ${esc(pname(me()))} <button class="iconbtn gear ${ui.tab === 'setari' ? 'on' : ''}" data-act="tab" data-v="setari" aria-label="Setări">⚙️</button>`;
  $('#scope').innerHTML = ui.tab === 'setari' ? '' : ui.tab === 'munca' ? [['zi', '📓 Jurnal'], ['luna', '🗓 Lună'], ['proj', '📁 Proiecte']].map(([v, l]) =>
    `<button class="${ui.w.v === v ? 'on' : ''}" data-act="w-v" data-v="${v}">${l}</button>`).join('') : [['eu', '👤 Doar eu'], ['noi', '👫 Noi doi'], ['comune', '❤️ Comune']].map(([v, l]) =>
    `<button class="${S.scope === v ? 'on' : ''}" data-act="scope" data-v="${v}">${l}</button>`).join('');
  let lbl = '';
  if (ui.tab === 'cal') {
    const d = pd(ui.date);
    if (ui.cal === 'zi') lbl = (ui.date === today() ? 'Azi · ' : '') + longDate(ui.date).replace(/^./, c => c.toUpperCase());
    else if (ui.cal === 'sapt') { const m = mondayOf(ui.date), s = addDays(m, 6); lbl = `${pd(m).getDate()} ${MONTHS[pd(m).getMonth()].slice(0, 3)} – ${pd(s).getDate()} ${MONTHS[pd(s).getMonth()].slice(0, 3)}`; }
    else lbl = `${MONTHS[d.getMonth()][0].toUpperCase()}${MONTHS[d.getMonth()].slice(1)} ${d.getFullYear()}`;
  }
  if (ui.tab === 'munca' && ui.w.v !== 'proj') {
    const x = pd(ui.w.month), isDay = ui.w.v === 'zi';
    const l = isDay ? (ui.w.date === today() ? 'Azi · ' : '') + longDate(ui.w.date).replace(/^./, c => c.toUpperCase()) : `${MONTHS[x.getMonth()][0].toUpperCase()}${MONTHS[x.getMonth()].slice(1)} ${x.getFullYear()}`;
    $('#datenav').innerHTML = `<button class="iconbtn" data-act="w-nav" data-v="-1">‹</button><span class="lbl">${l}</span>
      <button class="iconbtn" data-act="w-nav" data-v="0">${isDay ? 'Azi' : 'Luna asta'}</button><button class="iconbtn" data-act="w-nav" data-v="1">›</button>`;
    return;
  }
  $('#datenav').innerHTML = ui.tab === 'cal' ? `<button class="iconbtn" data-act="nav" data-v="-1">‹</button>
    <span class="lbl">${lbl}</span><button class="iconbtn" data-act="nav" data-v="0">Azi</button><button class="iconbtn" data-act="nav" data-v="1">›</button>` : '';
}

function render() {
  if (document.body.classList.contains('locked')) return;   // ecranul de intrare în cont
  const root = document.documentElement.style;
  root.setProperty('--a', S.people.a.color); root.setProperty('--b', S.people.b.color); root.setProperty('--me', S.people[S.me].color);
  renderHeader();
  root.setProperty('--hdr', $('.top').offsetHeight + 'px');
  $('#main').innerHTML = { azi: viewAzi, cal: viewCal, rutine: viewRutine, liste: viewListe, munca: viewMunca, analiza: viewAnaliza, setari: viewSetari }[ui.tab]();
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === ui.tab));
  $('.fab').classList.toggle('hidden', ['setari', 'liste', 'analiza', 'munca'].includes(ui.tab));
  if (ui.tab === 'cal' && ui.cal === 'zi' && !ui.scrolled) {
    ui.scrolled = true;
    const tl = $('#tl'); if (!tl) return;
    const items = dayItems(ui.date).filter(i => i.s != null);
    const startH = Math.min(S.dayStart, ...items.map(i => Math.floor(i.s / 60)));
    const target = ui.date === today() ? nowMin() - 90 : (items[0]?.s ?? 8 * 60) - 30;
    const y = tl.getBoundingClientRect().top + window.scrollY + (target - startH * 60) * PX - $('.top').offsetHeight - 40;
    window.scrollTo(0, Math.max(0, y));
  }
}

/* ---------------- reminders (while app is open) ---------------- */
const notified = new Set();
function checkReminders() {
  if (document.body.classList.contains('locked') || !S.notify || Notification.permission !== 'granted') return;
  const d = today(), n = nowMin();
  dayItems(d, 'eu').forEach(i => {
    if (!i.e.reminder || i.s == null) return;
    const at = i.s - i.e.reminder, key = i.e.id + d;
    if (n >= at && n < i.s && !notified.has(key)) {
      notified.add(key);
      const body = `${fmtMin(i.s)} · ${i.e.who.map(pname).join(' + ')}`;
      navigator.serviceWorker?.ready.then(r => r.showNotification(`${icon(i.e)} ${i.e.title}`, { body, tag: key }))
        .catch(() => new Notification(i.e.title, { body }));
    }
  });
}

setInterval(() => {
  checkReminders();
  const busy = sheet.open || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (!busy && (ui.tab === 'azi' || ui.tab === 'cal')) render();
}, 60000);
window.addEventListener('storage', ev => { if (ev.key === KEY) { S = load(); render(); } });

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
checkReminders();
