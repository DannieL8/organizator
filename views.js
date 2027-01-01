'use strict';
/* Ecranele aplicației. Datele și acțiunile sunt în app.js, piesele de desen în ui.js. */

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const wide = matchMedia('(min-width: 1000px)');
const mon3 = s => MONTHS[pd(s).getMonth()].slice(0, 3);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/* „21 – 27 decembrie”, „28 decembrie – 3 ianuarie” */
const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? `${pd(a).getDate()} – ${pd(b).getDate()} ${MONTHS[pd(b).getMonth()]}`
  : `${pd(a).getDate()} ${MONTHS[pd(a).getMonth()]} – ${pd(b).getDate()} ${MONTHS[pd(b).getMonth()]}`);
/* același interval de ore pentru toate zilele arătate, ca golurile comune să cadă unele sub altele */
function hoursOf(lists) {
  let h0 = S.dayStart + 1, h1 = 23;
  lists.flat().forEach(i => { if (i.s == null) return; h0 = Math.min(h0, Math.floor(i.s / 60)); h1 = Math.max(h1, Math.min(24, Math.ceil(i.end / 60))); });
  return [h0, h1];
}
const lanesNow = () => (S.scope === 'eu' ? [me()] : ['a', 'b']);
/* lucrurile de fiecare zi ar face toate zilele la fel în lună și în banda de sus */
const everyday = e => e.cat === 'munca' || e.repeat.type === 'weekdays' || (e.repeat.type === 'daily' && (+e.repeat.interval || 1) === 1);
const standout = d => dayItems(d).filter(i => S.monthAll || !everyday(i.e));
const togetherMin = its => its.filter(i => i.shared).reduce((n, i) => n + (i.s == null ? 0 : +i.e.duration), 0);

/* ---------------- antet, meniu, bara de jos ---------------- */
const SCOPES = { noi: ['Noi doi', 'Tot ce aveți amândoi'], eu: ['Doar eu', 'Programul tău, cu tot cu ce faceți împreună'], comune: ['Comune', 'Doar ce faceți împreună'] };
const scopeVenn = (v, w = 34) => venn(w, v === 'eu' ? me() : v === 'comune' ? 'mix' : 'ab');
function scopeBtn(bare) {
  const open = `data-act="menu" aria-haspopup="true" aria-expanded="${!!ui.menu}"`;
  if (ui.tab === 'munca') return `<button class="scopebtn" ${open} aria-label="Jurnalul îl vezi doar tu. Deschide meniul">${disc(me(), 26)}<span>Doar tu</span></button>`;
  return `<button class="scopebtn ${bare ? 'bare' : ''}" ${open} aria-label="Ce vezi: ${SCOPES[S.scope][0]}. Deschide meniul">${scopeVenn(S.scope)}${bare ? '' : `<span>${SCOPES[S.scope][0]}</span>`}</button>`;
}
function menuHtml() {
  if (!ui.menu) return '';
  const pick = ui.tab === 'munca' ? '<div class="hint" style="padding:10px 12px">Jurnalul de muncă îl vezi doar tu.</div>'
    : `<div role="radiogroup" aria-label="Ce vezi">${Object.entries(SCOPES).map(([v, [l, t]]) =>
      `<button role="radio" aria-checked="${S.scope === v}" data-act="scope" data-v="${v}"><span class="mi">${scopeVenn(v)}</span><span><b>${l}</b><small>${t}</small></span>${S.scope === v ? ic('check', 20, 2.4) : ''}</button>`).join('')}</div>`;
  return `<div class="menu" id="menu">${pick}<hr><button data-act="tab" data-v="setari"><span class="mi">${ic('set')}</span><span><b>Setări</b><small>Cont, nume, culori, backup</small></span></button></div>`;
}
const navRow = (act, lbl, { prev, next, now = '', pick = '' }) => `<div class="nav">
  <button class="ib" data-act="${act}" data-v="-1" aria-label="${prev}">${ic('left', 22, 2)}</button>
  <span class="lbl">${pick ? `<label class="pick"><span>${lbl}</span>${pick}</label>` : `<span>${lbl}</span>`}${now ? `<button class="pill" data-act="${act}" data-v="0">${now}</button>` : ''}</span>
  <button class="ib" data-act="${act}" data-v="1" aria-label="${next}">${ic('right', 22, 2)}</button></div>`;
const segHtml = (act, items, on, small = false, label = '') => `<div class="seg ${small ? 'small' : ''}" role="group" ${label ? `aria-label="${label}"` : ''}>${items.map(([v, l]) =>
  `<button class="${v === on ? 'on' : ''}" aria-pressed="${v === on}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
const backBtn = (to, lbl) => `<button class="back" data-act="tab" data-v="${to}">${ic('left', 20, 2.2)}${lbl}</button>`;
const TAB_NAME = { biblia: 'Biblia', azi: 'Azi', cal: 'Calendar', liste: 'Liste', munca: 'Muncă', ritm: 'Ritm', analiza: 'Analiză', setari: 'Setări' };

function renderHeader() {
  const top = $('#top'), t = ui.tab, h1 = (s, sub = '') => `<div><h1>${s}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
  top.className = 'top' + (t === 'cal' ? ' cal stick' : ['analiza', 'setari', 'biblia'].includes(t) ? ' stick' : '');
  if (t === 'cal') {
    const d = pd(ui.date), y = d.getFullYear() === pd(today()).getFullYear() ? '' : ' ' + d.getFullYear();
    const name = y ? cap(mon3(ui.date)) + y : cap(MONTHS[d.getMonth()]);
    const mon = mondayOf(ui.date), in7 = today() >= mon && today() <= addDays(mon, 6);
    const title = `<div><h1 class="${y || name.length > 8 ? 'long' : ''}"><label class="pick" title="Alege data"><span class="m-l">${name}</span><span class="m-s" aria-hidden="true">${cap(mon3(ui.date))}${y && ` ’${y.slice(-2)}`}</span>${ic('down', 16, 2.4)}<input type="date" value="${ui.date}" data-change="goto" aria-label="Alege data"></label></h1></div>`;
    const below = ui.cal === 'zi' ? stripHtml()
      : ui.cal === 'sapt' ? navRow('nav', span(mon, addDays(mon, 6)), { prev: 'Săptămâna dinainte', next: 'Săptămâna următoare', now: in7 ? '' : 'Azi' })
      : navRow('nav', `${cap(MONTHS[d.getMonth()])} ${d.getFullYear()}`, { prev: 'Luna dinainte', next: 'Luna următoare', now: ui.date.slice(0, 7) === today().slice(0, 7) ? '' : 'Azi' });
    top.innerHTML = `<div class="bar">${title}${segHtml('calmode', [['zi', 'Zi'], ['sapt', 'Săpt'], ['luna', 'Lună']], ui.cal, true, 'Cum vezi calendarul')}${scopeBtn(true)}</div>${below}${menuHtml()}`;
  } else if (t === 'analiza') {
    top.innerHTML = `<div class="bar"><div>${backBtn(ui.from, TAB_NAME[ui.from])}</div>${segHtml('anp', [['sapt', 'Săpt'], ['luna', 'Lună'], ['an', 'An']], ui.an.p, true, 'Perioada')}${scopeBtn(true)}</div>${menuHtml()}`;
  } else if (t === 'setari' || t === 'biblia') {
    const b = t === 'biblia' ? ui.from : ui.back && ui.back !== 'setari' ? ui.back : 'azi';
    top.innerHTML = `<div class="bar"><div>${backBtn(b, TAB_NAME[b])}</div></div>`;
  } else {
    const head = t === 'azi' ? h1(cap(DAYS_LONG[new Date().getDay()]), `${new Date().getDate()} ${MONTHS[new Date().getMonth()]}`) : h1(t === 'munca' ? 'Jurnal' : TAB_NAME[t]);
    top.innerHTML = `<div class="bar">${head}${scopeBtn()}</div>${menuHtml()}`;
  }
}
function renderTabs() {
  const on = ['analiza', 'biblia'].includes(ui.tab) ? ui.from : ui.tab === 'setari' ? '' : ui.tab;
  $('#tabs').innerHTML = `<div class="brand">${venn(38)}Organizator</div><div class="five">${['azi', 'cal', 'liste', 'munca', 'ritm'].map(k =>
    `<button class="${k === on ? 'on' : ''}" ${k === on ? 'aria-current="page"' : ''} data-act="tab" data-v="${k}">${ic(k, 23, 1.7)}<span>${TAB_NAME[k]}</span></button>`).join('')}</div>
    <button class="add" data-act="new" aria-label="Adaugă o activitate">${ic('plus', 26, 2.3)}<span>Adaugă</span></button>`;
}

/* ---------------- rânduri ---------------- */
const stepsText = (e, d) => (e.steps.length ? ((e.stepsDone[d] || []).length ? `${e.stepsDone[d].length} din ${plural(e.steps.length, 'pas', 'pași')}` : plural(e.steps.length, 'pas', 'pași')) : '');
function itemRow(i, { check = true, sub } = {}) {
  const e = i.e, p = listFor(e), on = checkState(e, i.date, p) === 'on';
  const txt = sub ?? [i.s == null ? '' : dur(+e.duration), stepsText(e, i.date)].filter(Boolean).join(', ');
  return `<div class="row ${on ? 'dim' : ''}">
    <span class="t ${i.s == null ? 'day' : ''}">${i.s == null ? 'Toată ziua' : fmtMin(i.s)}</span>
    <span class="w">${disc(whoOf(e))}<span class="sr">${esc(whoText(e))}</span></span>
    <button class="grow" data-act="open" data-id="${e.id}" data-date="${i.date}"><b>${esc(evTitle(e, i.date))}</b>${txt ? `<small>${txt}</small>` : ''}</button>
    ${check ? checkBtn(e, i.date, p) : ''}</div>`;
}
/* în liste, Biblia se bifează doar pentru mine: fiecare citește pe rândul lui */
const listFor = e => (isBib(e) && e.who.includes(me()) ? me() : checkFor(e));
const dueText = d => { const n = dayNum(d) - dayNum(today());
  return n === 0 ? 'Azi' : n === 1 ? 'Mâine' : n === -1 ? 'De ieri' : n < 0 ? `Întârziată de ${-n} zile` : cap(longDate(d)); };
function taskRow(t) {
  const who = t.who === 'both' ? 'ab' : t.who, lbl = t.who === 'both' ? 'amândoi' : pname(t.who);
  return `<div class="row ${t.done ? 'dim' : ''}">
    <button class="check lead ${t.done ? 'on' : ''}" data-act="task-done" data-id="${t.id}" aria-pressed="${!!t.done}" aria-label="Bifează: ${esc(t.text)}"><i>${ic('check', 17, 2.6)}</i></button>
    <button class="grow" data-act="task-open" data-id="${t.id}"><b>${esc(t.text)}</b>${t.due && !t.done ? `<small class="${t.due < today() ? 'late' : ''}">${dueText(t.due)}</small>` : ''}</button>
    <button class="whob" data-act="task-who" data-id="${t.id}" aria-label="Se ocupă: ${esc(lbl)}. Schimbă">${disc(who)}</button></div>`;
}
const fold = (key, lbl, extra = '') => `<button class="txt ${extra}" data-act="fold" data-v="${key}" aria-expanded="${!!ui.fold[key]}">${lbl}${ic('down', 16, 2)}</button>`;

/* ---------------- azi ---------------- */
function aziHero(d, now, slots) {
  const eu = S.scope === 'eu';
  const next = dayItems(d, 'noi').find(i => i.s != null && i.end > now && (eu ? i.e.who.includes(me()) : i.shared) && !isBib(i.e) && checkState(i.e, d, 'all') !== 'on');      // Biblia are cardul ei
  if (next) {
    const on = next.s <= now, w = whoOf(next.e);
    return `<button class="hero h-${w}" data-act="open" data-id="${next.e.id}" data-date="${d}">
      <span class="k"><span>${on ? 'Acum' : 'Urmează'}${next.shared ? ' împreună' : ''}</span><span>${on ? 'până la ' + fmtMin(next.end) : 'peste ' + dur(next.s - now)}</span></span>
      <span class="n">${esc(next.e.title)}</span><span class="d">${timeRange(next)}</span></button>`;
  }
  const best = slots.slice().sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
  return best ? `<button class="hero open" data-act="new" data-date="${d}" data-time="${fmtMin(best[0])}" data-shared="1">
    <span class="k"><span>Liberi amândoi</span><span>${dur(best[1] - best[0])}</span></span>
    <span class="n">${fmtMin(best[0])} – ${fmtMin(best[1])}</span><span class="d">Plănuiți ceva împreună${ic('plus', 24, 2.2)}</span></button>` : '';
}
function viewAzi() {
  const d = today(), now = nowMin(), eu = S.scope === 'eu', lanes = lanesNow();
  const all = dayItems(d, 'noi'), its = dayItems(d), [h0, h1] = hoursOf([its]), slots = eu ? [] : freeSlots(d);
  const hero = aziHero(d, now, slots), heroFree = hero.includes('hero open');
  const best = heroFree ? slots.reduce((m, s) => (s[1] - s[0] > m[1] - m[0] ? s : m)) : null;
  const more = slots.filter(s => s !== best);
  const nowCell = p => {
    const mine = all.filter(i => i.e.who.includes(p) && i.s != null), cur = mine.find(i => i.s <= now && now < i.end), nxt = mine.find(i => i.s > now);
    const [a, b] = cur ? [esc(cur.e.title), 'acum, până la ' + fmtMin(cur.end)] : ['Timp liber', nxt ? 'până la ' + fmtMin(nxt.s) : 'nimic mai târziu azi'];
    return `<div>${disc(p, 28)}<span><b>${a}</b><small>${b}</small></span></div>`;
  };
  const bib = bibDue(d), isOn = i => checkState(i.e, d, listFor(i.e)) === 'on', list = its.filter(i => i.e !== bib), todo = list.filter(i => !isOn(i)), done = list.filter(isOn);      // cât are cardul ei, Biblia nu se repetă în listă
  const tasks = S.tasks.filter(t => !t.done && (t.who === me() || t.who === 'both') && (!t.due || t.due <= addDays(d, 2))).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  return `<div class="cols cards"><div>${hero}${bibCard()}
    <section class="card"><div class="h2"><h2>Programul de azi</h2><span class="r num">acum ${fmtMin(now)}</span></div>
      <div class="lanes"><div class="who">${lanes.map(p => `<span>${esc(ini(p))}</span>`).join('')}</div>${ribbon(its, { h0, h1, lanes, free: slots, now })}${ribbonTicks(h0, h1)}</div>
      <div class="nowrow">${lanes.map(nowCell).join('')}</div>
      ${more.length ? `<div class="hint" style="margin-top:12px">${heroFree ? 'Și mai sunteți liberi amândoi' : 'Liberi amândoi'}</div><div class="frees">${more.map(([s, e]) =>
        `<button class="free" data-act="new" data-date="${d}" data-time="${fmtMin(s)}" data-shared="1" aria-label="Plănuiește ceva la ${fmtMin(s)}, ${dur(e - s)} liberi amândoi">${fmtMin(s)} – ${fmtMin(e)}${ic('plus', 18, 2.2)}</button>`).join('')}</div>` : ''}
      <div class="h2 mid"><h3>${todo.length || !list.length ? 'Mai e de făcut' : 'Totul e făcut pe azi'}</h3>${done.length ? `<button class="r" data-act="fold" data-v="done" aria-expanded="${!!ui.fold.done}">${plural(done.length, 'făcută', 'făcute')}${ic('down', 16, 2)}</button>` : ''}</div>
      ${todo.length ? todo.map(i => itemRow(i)).join('') : list.length ? '' : '<div class="empty">Nimic programat azi. Apasă plusul ca să adaugi ceva.</div>'}
      ${ui.fold.done ? done.map(i => itemRow(i)).join('') : ''}</section></div><div>
    ${weekCard()}
    ${wAziCard()}
    ${tasks.length ? `<section class="card"><div class="h2"><h2>Din liste</h2><button class="r" data-act="tab" data-v="liste">Toate${ic('right', 16, 2)}</button></div>${tasks.slice(0, 5).map(taskRow).join('')}</section>` : ''}
    </div></div>`;
}

/* ---------------- calendar ---------------- */
function viewCal() { return ui.cal === 'zi' ? viewDay() : ui.cal === 'sapt' ? viewWeek() : viewMonth(); }

function marks(its) {
  const has = w => its.some(i => whoOf(i.e) === w);
  return `<span class="marks"><i class="${has('a') ? 'k-a' : ''}"></i><i class="${has('b') ? 'k-b' : ''}"></i><i class="${has('ab') ? 'k-g' : ''}"></i></span>`;
}
const dayLabel = (d, its) => { const n = its.filter(i => i.shared).length;
  return `${cap(longDate(d))}${d === today() ? ', azi' : ''}${its.length ? `, ${plural(its.length, 'activitate', 'activități')}${n ? `, ${n} împreună` : ''}` : ''}`; };

function stripHtml() {
  const mon = mondayOf(ui.date), t = today();
  return `<div class="strip" id="strip">${Array.from({ length: 7 }, (_, k) => {
    const d = addDays(mon, k), its = dayItems(d).filter(i => !everyday(i.e));
    return `<button data-act="pickday" data-date="${d}" aria-label="${dayLabel(d, its)}" ${d === ui.date ? 'aria-current="date"' : ''}><small>${DAYS[pd(d).getDay()][0]}</small><span class="dn ${d === ui.date ? 'sel' : d === t ? 'today' : ''}">${pd(d).getDate()}</span>${marks(its)}</button>`;
  }).join('')}</div>`;
}

/* un bloc din program; `grid` = săptămâna pe ecran lat, unde e loc doar de titlu */
function block(i, d, top, px, grid) {
  const e = i.e, w = whoOf(e), h = Math.max((Math.min(i.end, 1440) - i.s) * px, grid ? 9 : 26), full = i.l < 1 && i.r > 99;
  const short = h < (grid ? 44 : full ? 62 : 56), tiny = grid && h < 22, st = checkState(e, d, checkFor(e)), ck = !grid && d <= today() && (full || (!short && i.r - i.l > 40));
  const mini = !ck && st === 'on' && (full || !grid) ? ic('check', 14, 3) : '';
  const time = `${fmtMin(i.s)} – ${fmtMin(i.end)}`, steps = stepsText(e, d);
  const title = esc(evTitle(e, d)) + (short && full && !grid ? `, ${fmtMin(i.s)}` : '');
  const cls = ['blk', 'p-' + w, full ? 'full' : i.l >= 49.9 ? 'right' : '', short ? 'short' : h >= 64 ? 'wrap' : '', tiny ? 'tiny' : '', ck ? 'ck' : ''].join(' ');
  return `<div class="${cls}" style="top:${((i.s - top) * px).toFixed(1)}px;height:${h.toFixed(1)}px;left:${i.l}%;width:${i.r - i.l}%">
    <button class="${tiny ? 'r-' : 't-'}${w}" data-act="open" data-id="${e.id}" data-date="${d}" title="${esc(evTitle(e, d))}, ${time}" aria-label="${esc(evTitle(e, d))}, ${time}, ${i.shared ? 'împreună' : esc(pname(e.who[0]))}">${tiny ? '' : `<b>${mini ? `<span class="mini">${mini}</span>` : ''}${title}</b>${short ? '' : `<small>${time}${steps && full && !grid ? ', ' + steps : ''}</small>`}`}</button>${ck ? checkBtn(e, d) : ''}</div>`;
}
/* benzile, locurile libere comune și activitățile unei zile */
function dayColumn(d, top, px, grid) {
  const lanes = lanesNow(), its = dayItems(d), slots = S.scope === 'eu' || d < today() ? [] : freeSlots(d, grid ? 45 : 30), one = lanes.length === 1;
  const tap = `data-date="${d}" data-top="${top}" data-px="${px}"`;
  return lanes.map((p, k) => `<div class="lane" style="left:${k * 50}%;width:${one ? 100 : 50}%" data-act="lanetap" data-p="${S.scope === 'comune' ? 'shared' : p}" ${tap}></div>`).join('')
    + slots.map(([s, e]) => { const h = (e - s) * px;
      return `<div class="slot" style="top:${((s - top) * px).toFixed(1)}px;height:${h.toFixed(1)}px"><button data-act="slottap" data-s="${s}" data-e="${e}" ${tap} aria-label="Liberi amândoi, ${fmtMin(s)} – ${fmtMin(e)}. Plănuiește ceva">${grid ? (h > 60 ? '<span>Liberi amândoi</span>' : '') : `<span>Liberi amândoi, ${dur(e - s)}</span><span>${ic('plus', 20, 2.2)}</span>`}</button></div>`; }).join('')
    + layoutDay(its, lanes).map(i => block(i, d, top, px, grid)).join('')
    + (d === today() && nowMin() >= top ? `<div class="nowl" style="top:${((nowMin() - top) * px).toFixed(1)}px">${grid ? '' : `<span>${fmtMin(nowMin())}</span>`}</div>` : '');
}
function dayTop(d) { return Math.min(S.dayStart, ...dayItems(d).filter(i => i.s != null).map(i => Math.floor(i.s / 60))) * 60; }

function viewDay() {
  const d = ui.date, allDay = dayItems(d).filter(i => i.s == null), top = dayTop(d), now = d === today() ? nowMin() : -99, lanes = lanesNow();
  let hours = '';
  for (let m = top; m <= 1380; m += 60) hours += `<i class="hr" style="top:${(m - top) * PX}px"></i>${Math.abs(m - now) < 16 ? '' : `<span class="hh" style="top:${(m - top) * PX}px">${fmtMin(m)}</span>`}`;
  return `${allDay.length ? `<div class="allday">${allDay.map(i => `<button class="t-${whoOf(i.e)}" data-act="open" data-id="${i.e.id}" data-date="${d}">${esc(i.e.title)}</button>`).join('')}</div>` : ''}
    ${lanes.length > 1 ? `<div class="heads">${lanes.map(p => `<div><i class="key k-${p}"></i><span>${esc(pname(p))}</span></div>`).join('')}</div>` : '<div style="height:16px"></div>'}
    <div class="tl" id="tl" data-top="${top}" style="height:${(1440 - top) * PX}px">${hours}${dayColumn(d, top, PX, false)}</div>
    ${d === today() ? '' : `<button class="pill gotoday" data-act="nav" data-v="0">${ic('inapoi', 18, 2)}Azi</button>`}`;
}

function viewWeek() {
  const mon = mondayOf(ui.date), t = today(), days = Array.from({ length: 7 }, (_, k) => addDays(mon, k)), lists = days.map(d => dayItems(d)), [h0, h1] = hoursOf(lists);
  let gap = null;
  if (S.scope !== 'eu') days.filter(d => d >= t).forEach(d => freeSlots(d, 60).forEach(([s, e]) => { if (!gap || e - s > gap.e - gap.s) gap = { d, s, e }; }));
  const call = gap ? `<div class="gap"><div><b>${cap(DAYS_LONG[pd(gap.d).getDay()])}, <span class="nb">${fmtMin(gap.s)} – ${fmtMin(gap.e)}</span></b><small>Cea mai lungă pauză comună</small></div>
    <button class="btn both" data-act="new" data-date="${gap.d}" data-time="${fmtMin(gap.s)}" data-shared="1">Plănuiește</button></div>` : '';
  const allDay = its => { const ad = its.filter(i => i.s == null); return ad.length ? `<span class="ad">${ad.map(i => `<span><i class="key k-${whoOf(i.e)}"></i>${esc(i.e.title)}</span>`).join('')}</span>` : ''; };
  if (wide.matches) return weekGrid(days, lists, h0, h1, allDay, gap);
  return `<div class="wk">${ribbonTicks(h0, h1)}${days.map((d, k) => {
    const its = lists[k], m = togetherMin(its);
    return `<button class="wkrow ${d === t ? 'today' : d < t ? 'past' : ''} ${S.scope === 'eu' ? 'solo' : ''}" data-act="pickday" data-date="${d}" aria-label="${dayLabel(d, its)}${m ? `, ${dur(m)}` : ''}">
      <span class="lab">${DAYS[pd(d).getDay()]}<b>${pd(d).getDate()}</b></span>
      <span class="wkin">${ribbon(its, { h0, h1, lanes: lanesNow(), free: S.scope === 'eu' || d < t ? [] : freeSlots(d, 45), now: d === t ? nowMin() : null })}${allDay(its)}</span></button>`;
  }).join('')}${call}</div>`;
}
function weekGrid(days, lists, h0, h1, allDay, gap) {
  const px = Math.max(36, Math.min(52, (innerHeight - 250) / (h1 - h0))) / 60, H = (h1 - h0) * 60 * px, t = today();
  const hrs = []; for (let h = h0; h < h1; h += 2) hrs.push(`<span style="top:${Math.max(0, (h - h0) * 60 * px - 8)}px">${pad(h)}:00</span>`);
  return `<div class="wg"><span></span>${days.map((d, k) => { const m = togetherMin(lists[k]);
    return `<button class="hd ${d === t ? 'today' : ''}" data-act="pickday" data-date="${d}" aria-label="${dayLabel(d, lists[k])}"><span><b>${pd(d).getDate()}</b>${DAYS[pd(d).getDay()]}</span><small>${m ? hm(m) + ' împreună' : '&nbsp;'}</small>${allDay(lists[k])}</button>`; }).join('')}
    <div class="hrs" style="height:${H}px">${hrs.join('')}</div>${days.map(d => `<div class="col" style="height:${H}px">${dayColumn(d, h0 * 60, px, true)}</div>`).join('')}</div>
    ${gap ? `<div class="hint" style="margin:16px 0 0 48px">Cea mai lungă pauză comună: <b>${DAYS_LONG[pd(gap.d).getDay()]}, <span class="nb">${fmtMin(gap.s)} – ${fmtMin(gap.e)}</span></b></div>` : ''}`;
}

function viewMonth() {
  const base = pd(ui.date), first = ds(new Date(base.getFullYear(), base.getMonth(), 1)), start = mondayOf(first), t = today();
  let cells = '';
  for (let k = 0; k < 42; k++) {
    const d = addDays(start, k), out = d.slice(0, 7) !== ui.date.slice(0, 7);
    if (k >= 28 && k % 7 === 0 && out) break;
    const its = standout(d);
    cells += `<button class="mc" data-act="selday" data-date="${d}" aria-label="${dayLabel(d, its)}" ${d === ui.date ? 'aria-current="date"' : ''}><span class="dn ${d === ui.date ? 'sel' : d === t ? 'today' : ''} ${out ? 'out' : ''}">${pd(d).getDate()}</span>${marks(its)}
      <span class="tt">${its.slice(0, 3).map(i => `<i class="t-${whoOf(i.e)}">${esc(evTitle(i.e, d))}</i>`).join('')}${its.length > 3 ? `<em>încă ${its.length - 3}</em>` : ''}</span></button>`;
  }
  const its = standout(ui.date), m = togetherMin(its);
  return `<div class="mon" id="mon">${[1, 2, 3, 4, 5, 6, 0].map(w => `<span class="wd">${DAYS[w][0]}</span>`).join('')}${cells}</div>
    <section class="narrow"><div class="h2"><h2>${cap(longDate(ui.date))}</h2><button class="r" data-act="pickday" data-date="${ui.date}">${m ? dur(m) + ' împreună' : 'Deschide ziua'}${ic('right', 16, 2)}</button></div>
      ${its.length ? its.map(i => itemRow(i, { check: i.date <= t })).join('') : '<div class="empty">Nimic deosebit în ziua asta.</div>'}
      <label class="sw"><span>Arată și munca și rutinele zilnice</span><input type="checkbox" role="switch" data-change="monthall" ${S.monthAll ? 'checked' : ''}></label></section>`;
}

/* ---------------- ritm ---------------- */
function nextOcc(e) {
  let d = today();
  for (let k = 0; k < 400; k++, d = addDays(d, 1)) if (occursOn(e, d)) return d;
  return e.start;
}
function viewRitm() {
  const t = today(), mon = mondayOf(t), days = Array.from({ length: 7 }, (_, k) => addDays(mon, k));
  let plan = 0, done = 0;
  days.forEach(d => dayItems(d, 'noi').forEach(i => { if (!i.shared || i.s == null) return; plan += +i.e.duration; if (doneBy(i.e, d).length === 2) done += +i.e.duration; }));
  const rank = e => ({ ab: 0, a: 1, b: 2 }[whoOf(e)]);
  const rec = S.events.filter(e => e.repeat.type !== 'none' && inScope(e) && (!e.repeat.until || e.repeat.until >= mon)).sort((x, y) => rank(x) - rank(y) || (x.allDay ? -1 : toMin(x.time)) - (y.allDay ? -1 : toMin(y.time)) || x.title.localeCompare(y.title));
  const cell = (e, d) => {
    if (!occursOn(e, d)) return '<span class="cell"></span>';
    const w = whoOf(e), by = doneBy(e, d), st = checkState(e, d, checkFor(e)), day = cap(DAYS_LONG[pd(d).getDay()]);
    const mark = st === 'on' ? `<i class="ok">${ic('check', 14, 3)}</i>` : st === 'half' ? `<i class="half h${by[0]}">${esc([...pname(by[0])][0].toUpperCase())}</i>` : d < t ? '<i class="miss"></i>' : '<i class="todo"></i>';
    const say = `${esc(e.title)}, ${day}: ${st === 'on' ? 'făcut' : st === 'half' ? 'doar ' + esc(pname(by[0])) : d < t ? 'nebifat' : 'urmează'}`;
    if (d > t) return `<span class="cell c-${w}" role="img" aria-label="${say}">${mark}</span>`;
    return d === t ? `<button class="cell c-${w} now" data-act="done" data-id="${e.id}" data-date="${d}" data-p="${checkFor(e)}" aria-pressed="${st === 'on'}" aria-label="${say}. Bifează">${mark}</button>`
      : `<button class="cell c-${w}" data-act="open" data-id="${e.id}" data-date="${d}" aria-label="${say}">${mark}</button>`;
  };
  const row = e => { const w = whoOf(e), here = days.some(d => occursOn(e, d)), n = occursOn(e, t) ? t : nextOcc(e);
    return `<div class="mx mxr"><button class="nm" data-act="open" data-id="${e.id}" data-date="${n}"><span class="w">${w === 'ab' ? venn(24) : `<i class="key k-${w}"></i>`}<span class="sr">${esc(whoText(e))}</span></span><span>${esc(e.title)}</span></button>
      ${here ? days.map(d => cell(e, d)).join('') : `<span class="far">${n >= t ? `${DAYS_LONG[pd(n).getDay()]}, ${pd(n).getDate()} ${mon3(n)}` : 'încheiată'}</span>`}</div>`; };
  const lg = (c, l) => `<span><span class="cell c-ab">${c}</span>${l}</span>`;
  return `<div class="narrow"><div class="lead"><b>${done ? dur(done) + ' împreună' : plan ? 'Încă nimic bifat împreună' : 'Nimic planificat împreună'}</b><span>${plan ? `din ${dur(plan)} planificate săptămâna asta` : 'săptămâna asta'}</span></div>
    ${plan ? `<div class="meter" role="img" aria-label="${Math.round(done / plan * 100)}% din timpul planificat împreună"><i style="width:${done / plan * 100}%"></i></div>` : ''}
    ${rec.length ? `<section><div class="mx mxh"><span>Rutine</span>${days.map(d => `<span class="${d === t ? 'now' : ''}" aria-label="${DAYS_LONG[pd(d).getDay()]}">${DAYS[pd(d).getDay()][0]}</span>`).join('')}</div>
      ${rec.map(row).join('')}<div class="legend" style="border-top:1px solid var(--line)">${lg(`<i class="ok">${ic('check', 14, 3)}</i>`, 'făcut')}${lg('<i class="todo"></i>', 'urmează')}${lg('<i class="miss"></i>', 'nebifat')}${S.scope === 'eu' ? '' : lg(`<i class="half ha">${esc([...pname('a')][0].toUpperCase())}</i>`, `doar ${esc(pname('a'))}`)}</div></section>`
      : '<section><div class="empty">Nicio rutină aici încă. O rutină e orice activitate care se repetă: sala, cina, plata chiriei.</div></section>'}
    <button class="goto" data-act="new" data-routine="1">Rutină nouă${ic('plus', 20, 2)}</button>
    <button class="goto" data-act="tab" data-v="biblia"><span>Biblia într-un an${bibOf(me()) ? `<small>${bibStats(me()).read} din ${zile(bibStats(me()).total)}</small>` : ''}</span>${ic('right', 18, 2)}</button>
    <button class="goto" data-act="tab" data-v="analiza">Vezi analiza${ic('right', 18, 2)}</button></div>`;
}

/* ---------------- liste ---------------- */
function viewListe() {
  const vis = S.tasks.filter(t => S.scope === 'eu' ? (t.who === me() || t.who === 'both') : S.scope === 'comune' ? t.who === 'both' : true), open = vis.filter(t => !t.done);
  const buy = S.shop.filter(s => !s.done), isT = ui.listTab === 'sarcini';
  const seg = `<div style="margin-top:16px">${segHtml('listtab', [['sarcini', `Sarcini${open.length ? ', ' + open.length : ''}`], ['cumparaturi', `Cumpărături${buy.length ? ', ' + buy.length : ''}`]], ui.listTab)}</div>`;
  if (isT) {
    const due = open.filter(t => t.due).sort((a, b) => a.due.localeCompare(b.due)), free = open.filter(t => !t.due), done = vis.filter(t => t.done);
    const sec = (h, l) => (l.length ? `<section><div class="h2"><h2>${h}</h2></div>${l.map(taskRow).join('')}</section>` : '');
    return `<div class="narrow">${seg}${sec('Cu termen', due)}${sec('Când se poate', free)}
      ${open.length ? '' : `<section><div class="empty">${S.tasks.length ? 'Nicio sarcină deschisă.' : 'Aici stau lucrurile de făcut fără oră fixă: facturi, programări, reparații.'}</div></section>`}
      ${done.length ? `${fold('tasks', plural(done.length, 'făcută', 'făcute'))}${ui.fold.tasks ? done.map(taskRow).join('') + '<button class="btn soft" style="margin-top:10px" data-act="task-clear">Șterge-le pe cele făcute</button>' : ''}` : ''}</div>
      <div class="addbar"><form class="addone" data-form="task"><input type="text" name="text" placeholder="Sarcină nouă" aria-label="Sarcină nouă" autocomplete="off" enterkeyhint="done">
        <label class="pick">${ic('cal', 20)}<span>Termen</span><input type="date" name="due" data-change="due" aria-label="Termen"></label><button class="send" aria-label="Adaugă sarcina">${ic('plus', 22, 2.3)}</button></form></div>`;
  }
  const got = S.shop.filter(s => s.done);
  const row = s => `<div class="row ${s.done ? 'dim' : ''}"><button class="check lead ${s.done ? 'on' : ''}" data-act="shop-done" data-id="${s.id}" aria-pressed="${!!s.done}" aria-label="Luat: ${esc(s.text)}"><i>${ic('check', 17, 2.6)}</i></button>
    <button class="grow" data-act="shop-done" data-id="${s.id}"><b>${esc(s.text)}</b></button><span class="w">${disc(s.by, 24)}<span class="sr">adăugat de ${esc(pname(s.by))}</span></span><button class="ib mut" data-act="shop-del" data-id="${s.id}" aria-label="Șterge ${esc(s.text)}">${ic('x', 18, 2)}</button></div>`;
  return `<div class="narrow">${seg}<section>${buy.length ? `<div class="h2"><h2>De cumpărat</h2></div>${buy.map(row).join('')}` : `<div class="empty">${got.length ? 'Ați luat tot de pe listă.' : 'Lista e goală. Scrie jos ce trebuie cumpărat, o vedeți amândoi.'}</div>`}</section>
    ${got.length ? `<section><div class="h2"><h2>În coș</h2><button class="r" data-act="shop-clear">Golește${ic('x', 15, 2)}</button></div>${got.map(row).join('')}</section>` : ''}</div>
    <div class="addbar"><form class="addone" data-form="shop"><input type="text" name="text" placeholder="Ce trebuie cumpărat" aria-label="Ce trebuie cumpărat" autocomplete="off" enterkeyhint="done"><button class="send" aria-label="Adaugă pe listă">${ic('plus', 22, 2.3)}</button></form></div>`;
}

/* ---------------- setări ---------------- */
function viewSetari() {
  const { p: cur, swap } = pairOf(S.people);
  const act = (a, i, l, s = '', c = '') => `<button class="srow ${c}" data-act="${a}">${ic(i)}<span>${l}${s ? `<small>${s}</small>` : ''}</span></button>`;
  const person = p => `<label class="srow">${disc(p, 32)}<span class="sr">Numele ${p === me() ? 'tău' : 'partenerului'}</span><input class="in" type="text" value="${esc(S.people[p].name)}" data-change="name" data-p="${p}" maxlength="30"></label>`;
  return `<div class="narrow"><h1 class="pageh">Setări</h1>${accountCard()}
    <section><div class="h2"><h2>Voi doi</h2><span class="r">ești ${esc(pname(me()))}</span></div>${person('a')}${person('b')}</section>
    <section><div class="h2"><h2>Culori</h2></div><div class="pairs" role="radiogroup" aria-label="Culorile voastre">${PAIRS.map(x =>
      `<button role="radio" aria-checked="${x === cur}" data-act="pair" data-v="${x.id}" style="--a:var(--${swap ? x.b : x.a});--b:var(--${swap ? x.a : x.b});--g:var(--${x.m})">${venn(46)}<span><b>${x.name}</b><small>${x.mix}</small></span>${x === cur ? ic('check', 20, 2.4) : ''}</button>`).join('')}</div>
      <button class="txt" data-act="pairswap">${ic('schimb', 20)}Schimbați culorile între voi</button></section>
    <section><div class="h2"><h2>Preferințe</h2></div>
      <label class="srow">${ic('ceas')}<span>Ziua începe la</span><select class="in" data-change="dayStart">${[4, 5, 6, 7, 8].map(h => `<option ${S.dayStart === h ? 'selected' : ''} value="${h}">${pad(h)}:00</option>`).join('')}</select></label>
      <label class="srow sw">${ic('bell')}<span>Mementouri<small>Doar cât timp aplicația e deschisă</small></span><input type="checkbox" role="switch" data-change="notify" ${S.notify ? 'checked' : ''}></label></section>
    <section><div class="h2"><h2>Date</h2></div>
      ${act('ics', 'cal', 'Pune în calendarul telefonului', 'Fișier .ics cu ce vezi acum')}${act('export', 'jos', 'Salvează un backup')}${act('import', 'sus', 'Restaurează din backup')}</section>
    ${typeof installCard === 'function' ? installCard() : ''}
    <section><div class="h2"><h2>De la zero</h2></div>
      ${act('reset', 'inapoi', 'Pune datele demo', 'Înlocuiește tot ce e acum', 'red')}${act('wipe', 'gunoi', 'Șterge tot', `Activități, sarcini, cumpărături și jurnalul tău${SS.partner ? `. Dispar și pentru ${esc(pname(other()))}` : ''}`, 'red')}</section></div>`;
}
