'use strict';
/* Analiza: ce ați bifat ca făcut, pe săptămână, lună sau an. */

const gName = g => (g === 'shared' ? 'Împreună' : pname(g));
const gKey = g => (g === 'shared' ? 'g' : g);
const hm = m => (m < 60 ? `${m}${NB}min` : `${Math.floor(m / 60)}${NB}h${m % 60 ? NB + pad(m % 60) : ''}`);   // „7 h 30”, pentru locuri înguste
const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); for (const f of [1, 2, 4, 5, 10]) if (f * p >= v) return f * p; return 10 * p; };
const seriesFor = () => (S.scope === 'comune' ? ['shared'] : S.scope === 'eu' ? [me(), 'shared'] : ['a', 'b', 'shared']);

function periodRange(p, ref) {
  if (p === 'sapt') { const m = mondayOf(ref); return [m, addDays(m, 6)]; }
  if (p === 'luna') { const d = pd(ref); return [ds(new Date(d.getFullYear(), d.getMonth(), 1)), ds(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
  const y = pd(ref).getFullYear(); return [`${y}-01-01`, `${y}-12-31`];
}
function shiftRef(p, ref, n) {
  const d = pd(ref);
  if (p === 'sapt') return addDays(ref, 7 * n);
  if (p === 'luna') return ds(new Date(d.getFullYear(), d.getMonth() + n, 1));
  return ds(new Date(d.getFullYear() + n, 0, 1));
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

const tableView = (head, rows) => `<details class="tview"><summary>Vezi ca tabel${ic('down', 15, 2)}</summary><div class="tscroll"><table class="t">
  <thead><tr>${head.map((h, k) => `<th class="${k ? 'n' : ''}">${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(r => `<tr>${r.map((c, k) => `<td class="${k ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

/* coloane: [{ l: etichetă, v: minute, t: numele întreg }]; c = culoarea (g, a sau b) */
function columns(data, c, say, H = 144) {
  const max = niceMax(Math.max(...data.map(x => x.v)) / 60), top = Math.max(...data.map(x => x.v)), all = c !== 'g' && data.length <= 8;
  return `<div role="img" aria-label="${esc(say)}: ${data.map(x => `${x.t} ${hm(x.v)}`).join(', ')}"><div class="vc" style="height:${H}px">
    <div class="vc-y">${[0, max / 2, max].map(v => `<span style="bottom:${v / max * H}px">${String(v).replace('.', ',')}${NB}h</span>`).join('')}</div>
    <div class="vc-p">${[max / 2, max].map(v => `<i class="vc-g" style="bottom:${v / max * H}px"></i>`).join('')}
      ${data.map(x => `<div class="vc-s" tabindex="0" data-tip-v="${hm(x.v)}" data-tip-l="${esc(x.t)}">${x.v ? `<i class="${x.old ? 'old' : ''}" style="height:${Math.max(2, x.v / 60 / max * H)}px;background:var(--${c})">${all || x.v === top ? `<em>${hm(x.v)}</em>` : ''}</i>` : ''}</div>`).join('')}</div></div>
    <div class="vc-x">${data.map(x => `<span class="${x.now ? 'now' : ''}">${x.l}</span>`).join('')}</div></div>`;
}

/* cardul din Azi: săptămâna asta pe scurt, cu aceleași cifre ca în analiză */
function weekCard() {
  const t = today(), mon = mondayOf(t), eu = S.scope === 'eu', R = analyze(mon, addDays(mon, 6)), series = seriesFor(), sum = o => series.reduce((s, g) => s + o[g], 0);
  const val = o => (eu ? sum(o) : o.shared), v = val(R.tot), plan = Array.from({ length: 7 }, (_, k) => dayItems(addDays(mon, k))).flat()
    .reduce((n, i) => (i.s == null || !(eu || i.shared) || (ui.an.noWork && i.e.cat === 'munca') ? n : n + +i.e.duration), 0);
  if (!plan && !R.count) return '';
  const days = R.wd.map((o, k) => ({ l: 'LMMJVSD'[k], t: cap(DAYS_LONG[(k + 1) % 7]), v: val(o), now: addDays(mon, k) === t }));
  const stat = (b, l) => `<div><b>${b}</b><span>${l}</span></div>`, with_ = eu ? '' : ' împreună';
  return `<section class="card"><div class="h2"><h2>Săptămâna asta</h2><button class="r" data-act="an-week">Analiza${ic('right', 16, 2)}</button></div>
    <div class="lead"><b>${v ? dur(v) + (with_ || ' bifate') : plan ? 'Încă nimic bifat' + with_ : 'Nimic planificat' + with_}</b>${plan ? `<span>din ${dur(plan)} planificate${eu && ui.an.noWork ? ', fără muncă' : ''}</span>` : ''}</div>
    ${plan ? `<div class="meter" role="img" aria-label="${Math.round(v / plan * 100)}% din timpul planificat"><i style="width:${Math.min(100, v / plan * 100)}%;background:var(--${eu ? me() : 'g'})"></i></div>` : ''}
    ${v ? columns(days, eu ? me() : 'g', eu ? 'Timpul tău pe zile' : 'Timp împreună pe zile', 88) : ''}
    ${R.count ? `<div class="stats three">${stat(hm(sum(R.tot)), 'timp făcut')}${stat(R.count, R.count === 1 ? 'activitate' : 'activități')}${stat(Math.round(R.done / R.due * 100) + '%', 'din plan până acum')}</div>` : ''}</section>`;
}

function viewAnaliza() {
  const p = ui.an.p, [from, to] = periodRange(p, ui.an.ref), R = analyze(from, to);
  const [pf, pt] = periodRange(p, shiftRef(p, ui.an.ref, -1)), P = analyze(pf, pt);
  const eu = S.scope === 'eu', series = seriesFor(), sum = o => series.reduce((s, g) => s + o[g], 0);
  const total = sum(R.tot), planTotal = sum(R.plan), t = today(), isNow = from <= t && t <= to, future = from > t;
  const prevOne = periodRange(p, shiftRef(p, t, -1))[0] === from, yr = pd(from).getFullYear(), thisYr = yr === pd(t).getFullYear();
  const lbl = p === 'sapt' ? span(from, to) + (pd(to).getFullYear() === pd(t).getFullYear() || prevOne ? '' : ' ' + pd(to).getFullYear()) : p === 'luna' ? `${cap(MONTHS[pd(from).getMonth()])} ${yr}` : String(yr);
  const you = eu ? 'ai' : 'ați', val = R_ => (eu ? sum(R_.tot) : R_.tot.shared), v = val(R), pv = val(P), c = eu ? me() : 'g';

  /* propoziția de sus */
  const when = p === 'sapt' ? (isNow ? 'Săptămâna asta' : prevOne ? 'Săptămâna trecută' : `În ${lbl}`) : p === 'luna' ? (isNow ? 'Luna asta' : `În ${MONTHS[pd(from).getMonth()]}${thisYr ? '' : ' ' + yr}`) : isNow ? 'Anul ăsta' : `În ${yr}`;
  const say = future ? `${when} n-a început încă` : v ? `${when} ${eu ? `ai bifat ${dur(v)}` : `ați avut ${dur(v)} împreună`}` : `${when} ${eu ? 'n-ai' : 'n-ați'} bifat nimic${eu ? '' : ' împreună'}`;
  const diff = !future && v && pv ? (v === pv ? ', la fel ca înainte' : `, cu ${hm(Math.abs(v - pv))} mai ${v > pv ? 'mult' : 'puțin'} decât ${p === 'sapt' ? 'săptămâna' : p === 'luna' ? 'luna' : 'anul'} dinainte`) : '';
  const nav = navRow('annav', lbl, { prev: 'Perioada dinainte', next: 'Perioada următoare', now: isNow ? '' : 'Acum' });
  const head = `<h1 class="say">${say}</h1><div class="hint" style="margin-top:6px">Doar ce ${you} bifat${diff}.</div>`;
  const work = `<label class="sw"><span>Fără muncă</span><input type="checkbox" role="switch" data-change="nowork" ${ui.an.noWork ? 'checked' : ''}></label>`;
  if (!R.count) return `${nav}<div class="narrow">${head}<div class="note">${future ? 'Aici apar doar lucrurile bifate ca făcute, deci încă nu e nimic de arătat.'
    : 'În analiză intră doar activitățile bifate. Le bifezi în Azi sau în Calendar, cu cercul din dreapta lor.'}${future ? '' : '<div class="actions"><button class="btn" data-act="tab" data-v="cal">Deschide calendarul</button></div>'}</div>${work}</div>`;

  /* împreună (sau, la „Doar eu”, tot ce ai făcut tu) în timp */
  const wk = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], wkLong = [1, 2, 3, 4, 5, 6, 0].map(w => cap(DAYS_LONG[w]));
  let data;
  if (p === 'sapt') data = R.wd.map((o, k) => ({ l: wk[k], t: wkLong[k], v: eu ? sum(o) : o.shared }));
  else if (p === 'luna') { data = []; for (let d = from; d <= to;) { const e = addDays(mondayOf(d), 6) < to ? addDays(mondayOf(d), 6) : to; data.push({ l: `${pd(d).getDate()}–${pd(e).getDate()}`, t: span(d, e), v: val(analyze(d, e)) }); d = addDays(e, 1); } }
  else data = MONTHS.map((m, k) => { const r = periodRange('luna', `${yr}-${pad(k + 1)}-01`); return { l: m[0].toUpperCase(), t: cap(m), v: r[0] > t ? 0 : val(analyze(...r)) }; });
  const main = columns(data, c, eu ? 'Timpul tău' : 'Timp împreună') + tableView([{ sapt: 'Ziua', luna: 'Zilele', an: 'Luna' }[p], eu ? 'Bifat' : 'Împreună'], data.map(x => [x.t, hm(x.v)]));

  /* cifre */
  const rate = R.due ? Math.round(R.done / R.due * 100) : null, prate = P.due ? Math.round(P.done / P.due * 100) : null;
  const stat = (b, l, s) => `<div><b>${b}</b><span>${l}</span>${s ? `<small>${s}</small>` : ''}</div>`;
  const stats = `<section><div class="h2"><h2>Pe scurt</h2></div><div class="stats">
    ${stat(hm(total), 'timp făcut', `din ${hm(planTotal)} planificate${isNow ? ' până acum' : ''}`)}
    ${eu ? stat(hm(R.tot.shared), 'împreună', `din ${hm(R.plan.shared)} planificate`) : ''}
    ${stat(R.count, R.count === 1 ? 'activitate făcută' : 'activități făcute', R.missed ? `${R.missed} nebifate` : '')}
    ${stat(rate == null ? '–' : rate + '%', 'din ce era planificat', prate == null ? '' : `înainte ${prate}%`)}</div></section>`;

  /* fiecare în parte: timpul comun se numără la amândoi */
  const cats = Object.entries(R.cats).map(([k, o]) => ({ k, n: CATS[k]?.[0] || k, a: o.a + o.shared, b: o.b + o.shared, s: o.shared, m: eu ? sum(o) : o.shared })).filter(x => (S.scope === 'noi' ? x.a + x.b : x.m) > 0)
    .sort((x, y) => (S.scope === 'noi' ? y.a + y.b - x.a - x.b : y.m - x.m));
  const top = Math.max(1, ...cats.map(x => (S.scope === 'noi' ? Math.max(x.a, x.b) : x.m))), w = m => `width:calc((100% - 72px) * ${(m / top).toFixed(4)})`;
  const tip = (x, m, who) => `data-tip-v="${hm(m)}" data-tip-l="${esc(who)}, ${x.n}"`;
  const each = S.scope === 'noi' ? `<section><div class="h2"><h2>Fiecare în parte</h2>${ui.an.noWork ? '<span class="r">fără muncă</span>' : ''}</div>
      <div class="bfh"><span><i class="key k-a"></i>${esc(pname('a'))}</span><span>${esc(pname('b'))}<i class="key k-b"></i></span></div>
      ${cats.map(x => `<div class="bf"><span>${x.n}</span><div><div class="h"><em>${x.a ? hm(x.a) : ''}</em>${x.a ? `<i class="ba" style="${w(x.a)}" ${tip(x, x.a, pname('a'))}></i>` : ''}</div><div class="h">${x.b ? `<i class="bb" style="${w(x.b)}" ${tip(x, x.b, pname('b'))}></i>` : ''}<em>${x.b ? hm(x.b) : ''}</em></div></div></div>`).join('')}
      <div class="hint">Timpul împreună e numărat la fiecare dintre voi.</div>${tableView(['Categoria', esc(pname('a')), esc(pname('b')), 'Împreună'], cats.map(x => [x.n, hm(x.a), hm(x.b), hm(x.s)]))}</section>`
    : `<section><div class="h2"><h2>Pe categorii</h2>${ui.an.noWork ? '<span class="r">fără muncă</span>' : ''}</div>${cats.map(x => `<div class="bf one"><span>${x.n}</span><div><div class="h"><i class="b${c}" style="${w(x.m)}" ${tip(x, x.m, eu ? pname(me()) : 'Împreună')}></i><em>${hm(x.m)}</em></div></div></div>`).join('')}</section>`;

  /* cum se împarte timpul */
  const on = series.filter(g => R.tot[g] > 0), pc = g => Math.round(R.tot[g] / total * 100);
  const split = series.length > 1 ? `<section><div class="h2"><h2>Cum se împarte timpul</h2></div>
    <div class="split" role="img" aria-label="${on.map(g => `${esc(gName(g))} ${pc(g)}%`).join(', ')}">${on.map(g => `<i class="r-${g === 'shared' ? 'ab' : g}" style="flex:${R.tot[g]} 1 0" tabindex="0" data-tip-v="${hm(R.tot[g])}, ${pc(g)}%" data-tip-l="${esc(gName(g))}">${pc(g) >= 12 ? pc(g) + '%' : ''}</i>`).join('')}</div>
    <div class="legend">${on.map(g => `<span><i class="key k-${gKey(g)}"></i>${esc(gName(g))}, ${hm(R.tot[g])}</span>`).join('')}</div></section>` : '';

  /* zilele săptămânii, la lună și an */
  const wd = R.wd.map((o, k) => ({ l: wk[k], t: wkLong[k], v: eu ? sum(o) : o.shared }));
  const byDay = p === 'sapt' ? '' : `<section><div class="h2"><h2>${eu ? 'Zilele tale pline' : 'În ce zile sunteți împreună'}</h2><span class="r">în total</span></div>${columns(wd, c, 'Pe zilele săptămânii')}${tableView(['Ziua', ...series.map(g => esc(gName(g)))], R.wd.map((o, k) => [wkLong[k], ...series.map(g => hm(o[g]))]))}</section>`;

  /* orele zilei */
  const h0 = Math.min(S.dayStart, 6), H = Array.from({ length: 24 - h0 }, (_, k) => h0 + k), maxH = Math.max(1, ...series.flatMap(g => H.map(h => R.hours[g][h])));
  const hours = `<section><div class="h2"><h2>La ce ore</h2><span class="r">mai intens, mai mult timp</span></div><div class="hm" style="--n:${H.length}">
    ${series.map(g => `<div class="hm-r"><div class="hm-l"><i class="key k-${gKey(g)}"></i>${esc(gName(g))}</div>${H.map(h => { const m = R.hours[g][h];
      return `<div class="hm-c" ${m ? `tabindex="0" style="background:color-mix(in srgb, var(--${gKey(g)}) ${Math.round(18 + 82 * m / maxH)}%, var(--panel))"` : ''} data-tip-v="${hm(m)}" data-tip-l="${esc(gName(g))}, ${pad(h)}:00 – ${pad((h + 1) % 24)}:00"></div>`; }).join('')}</div>`).join('')}
    <div class="hm-r hm-x" aria-hidden="true"><div></div>${H.map(h => `<span>${h % 3 === 0 ? pad(h) : ''}</span>`).join('')}</div></div>
    ${tableView(['Ora', ...series.map(g => esc(gName(g)))], H.map(h => [`${pad(h)}:00`, ...series.map(g => hm(R.hours[g][h]))]))}</section>`;

  /* ultimele 8 săptămâni */
  const lastMon = mondayOf(to < t ? to : t), weeks = Array.from({ length: 8 }, (_, k) => { const m = addDays(lastMon, -7 * (7 - k)); return { l: pd(m).getDate() + '.' + pad(pd(m).getMonth() + 1), t: span(m, addDays(m, 6)), v: val(analyze(m, addDays(m, 6))), old: k < 7 }; });
  const trend = p === 'an' ? '' : `<section><div class="h2"><h2>Ultimele 8 săptămâni</h2></div>${columns(weeks, c, 'Ultimele 8 săptămâni')}${tableView(['Săptămâna', eu ? 'Bifat' : 'Împreună'], weeks.map(x => [x.t, hm(x.v)]))}</section>`;

  /* activități */
  const acts = Object.values(R.acts).sort((x, y) => y.min - x.min || (y.full + y.part) - (x.full + x.part) || y.due - x.due);
  const actT = `<section><div class="h2"><h2>Activități</h2><span class="r">${acts.length}</span></div><div class="tscroll"><table class="t"><thead><tr><th>Activitate</th><th class="n">Făcute</th><th class="n">Timp</th></tr></thead>
    <tbody>${acts.map(a => `<tr><td><b>${esc(a.title)}</b><small>${esc(gName(a.g))}${a.part ? `, ${a.part === 1 ? 'o dată' : `de ${a.part} ori`} doar unul dintre voi` : ''}</small></td><td class="n">${a.full} din ${a.due}</td><td class="n">${a.min ? hm(a.min) : '–'}</td></tr>`).join('')}</tbody></table></div></section>`;

  /* observații */
  const ins = [], bw = R.wd.map(o => o.shared).reduce((bi, x, k, arr) => (x > arr[bi] ? k : bi), 0);
  if (R.wd[bw].shared) ins.push(`Cel mai mult timp împreună îl aveți <b>${DAYS_LONG[(bw + 1) % 7]}</b>, ${hm(R.wd[bw].shared)}.`);
  const hSum = h => series.reduce((s, g) => s + R.hours[g][h], 0), busy = H.reduce((b, h) => (hSum(h) > hSum(b) ? h : b), H[0]);
  ins.push(`Cea mai plină oră e <b>${pad(busy)}:00 – ${pad((busy + 1) % 24)}:00</b>.`);
  if (acts[0]?.min) ins.push(`Cel mai mult timp merge pe <b>${esc(acts[0].title)}</b>, ${hm(acts[0].min)}.`);
  const miss = acts.map(a => ({ a, n: a.due - a.full - a.part })).filter(x => x.n > 0).sort((x, y) => y.n - x.n)[0];
  if (miss) ins.push(`<b>${esc(miss.a.title)}</b> a rămas nebifată ${miss.n === 1 ? 'o dată' : `de ${miss.n} ori`}.`);
  const insT = `<section><div class="h2"><h2>De știut</h2></div><ul class="ins">${ins.map(x => `<li>${x}</li>`).join('')}</ul></section>`;

  return `${nav}<div class="cols"><div>${head}${main}${stats}${work}${each}${split}</div><div>${insT}${byDay}${trend}${hours}${actT}</div></div>`;
}

/* eticheta graficelor: valoarea întâi, apoi ce înseamnă; text inserat cu textContent */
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
