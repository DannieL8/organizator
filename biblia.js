'use strict';
/* Biblia într-un an: ce se citește în fiecare zi, cine a bifat și mementoul.
   Planul e o activitate zilnică obișnuită din S.events, cu plan: 'biblia'. De asta stă în calendar la ora aleasă,
   intră în analiză și se sincronizează fără nimic în plus, iar bifele sunt pe persoană.
   Citirile: „Plan de citire a Bibliei într-un an”, www.resursecrestine.ro. Câte o linie de lună, februarie cu 29 de zile. */
const BIB = [
  'Geneza 1–2|Geneza 3–5|Geneza 6–9|Geneza 10–11|Geneza 12–15|Geneza 16–19|Geneza 20–22|Geneza 23–26|Geneza 27–29|Geneza 30–32|Geneza 33–36|Geneza 37–39|Geneza 40–42|Geneza 43–46|Geneza 47–50|Exodul 1–4|Exodul 5–7|Exodul 8–10|Exodul 11–13|Exodul 14–17|Exodul 18–20|Exodul 21–24|Exodul 25–27|Exodul 28–31|Exodul 32–34|Exodul 35–37|Exodul 38–40|Levitic 1–4|Levitic 5–7|Levitic 8–10|Levitic 11–13',
  'Levitic 14–16|Levitic 17–19|Levitic 20–23|Levitic 24–27|Numeri 1–3|Numeri 4–6|Numeri 7–10|Numeri 11–14|Numeri 15–17|Numeri 18–20|Numeri 21–24|Numeri 25–27|Numeri 28–30|Numeri 31–33|Numeri 34–36|Deuteronom 1–3|Deuteronom 4–6|Deuteronom 7–9|Deuteronom 10–12|Deuteronom 13–16|Deuteronom 17–19|Deuteronom 20–22|Deuteronom 23–25|Deuteronom 26–28|Deuteronom 29–31|Deuteronom 32–34|Iosua 1–3|Iosua 4–6|Iosua 7–9',
  'Iosua 10–12|Iosua 13–15|Iosua 16–18|Iosua 19–21|Iosua 22–24|Judecători 1–4|Judecători 5–8|Judecători 9–12|Judecători 13–15|Judecători 16–18|Judecători 19–21|Rut 1–4|1 Samuel 1–3|1 Samuel 4–7|1 Samuel 8–10|1 Samuel 11–13|1 Samuel 14–16|1 Samuel 17–20|1 Samuel 21–24|1 Samuel 25–28|1 Samuel 29–31|2 Samuel 1–4|2 Samuel 5–8|2 Samuel 9–12|2 Samuel 13–15|2 Samuel 16–18|2 Samuel 19–21|2 Samuel 22–24|1 Împărați 1–4|1 Împărați 5–7|1 Împărați 8–10',
  '1 Împărați 11–13|1 Împărați 14–16|1 Împărați 17–19|1 Împărați 20–22|2 Împărați 1–3|2 Împărați 4–6|2 Împărați 7–10|2 Împărați 11–14|2 Împărați 15–17|2 Împărați 18–20|2 Împărați 21–22|2 Împărați 23–25|1 Cronici 1–3|1 Cronici 4–6|1 Cronici 7–9|1 Cronici 10–13|1 Cronici 14–16|1 Cronici 17–19|1 Cronici 20–23|1 Cronici 24–26|1 Cronici 27–29|2 Cronici 1–3|2 Cronici 4–6|2 Cronici 7–9|2 Cronici 10–13|2 Cronici 14–16|2 Cronici 17–19|2 Cronici 20–22|2 Cronici 23–25|2 Cronici 26–29',
  '2 Cronici 30–32|2 Cronici 33–36|Ezra 1–4|Ezra 5–7|Ezra 8–10|Neemia 1–3|Neemia 4–6|Neemia 7–9|Neemia 10–13|Estera 1–3|Estera 4–7|Estera 8–10|Iov 1–4|Iov 5–7|Iov 8–10|Iov 11–13|Iov 14–17|Iov 18–20|Iov 21–24|Iov 25–27|Iov 28–31|Iov 32–34|Iov 35–37|Iov 38–42|Psalmii 1–3|Psalmii 4–6|Psalmii 7–9|Psalmii 10–12|Psalmii 13–15|Psalmii 16–18|Psalmii 19–21',
  'Psalmii 22–24|Psalmii 25–27|Psalmii 28–30|Psalmii 31–33|Psalmii 34–36|Psalmii 37–39|Psalmii 40–42|Psalmii 43–45|Psalmii 46–48|Psalmii 49–51|Psalmii 52–54|Psalmii 55–57|Psalmii 58–60|Psalmii 61–63|Psalmii 64–66|Psalmii 67–69|Psalmii 70–72|Psalmii 73–75|Psalmii 76–78|Psalmii 79–81|Psalmii 82–84|Psalmii 85–87|Psalmii 88–90|Psalmii 91–93|Psalmii 94–96|Psalmii 97–99|Psalmii 100–102|Psalmii 103–105|Psalmii 106–108|Psalmii 109–111',
  'Psalmii 112–114|Psalmii 115–118|Psalmul 119|Psalmii 120–123|Psalmii 124–128|Psalmii 129–132|Psalmii 133–136|Psalmii 137–139|Psalmii 140–144|Psalmii 145–147|Psalmii 148–150|Proverbe 1–3|Proverbe 4–7|Proverbe 8–11|Proverbe 12–14|Proverbe 15–18|Proverbe 19–21|Proverbe 22–24|Proverbe 25–28|Proverbe 29–31|Eclesiastul 1–3|Eclesiastul 4–6|Eclesiastul 7–9|Eclesiastul 10–12|Cântarea Cântărilor 1–4|Cântarea Cântărilor 5–8|Isaia 1–3|Isaia 4–6|Isaia 7–9|Isaia 10–12|Isaia 13–15',
  'Isaia 16–18|Isaia 19–21|Isaia 22–24|Isaia 25–27|Isaia 28–30|Isaia 31–33|Isaia 34–36|Isaia 37–39|Isaia 40–42|Isaia 43–45|Isaia 46–48|Isaia 49–51|Isaia 52–54|Isaia 55–57|Isaia 58–60|Isaia 61–63|Isaia 64–66|Ieremia 1–2|Ieremia 3–5|Ieremia 6–8|Ieremia 9–12|Ieremia 13–16|Ieremia 17–20|Ieremia 21–23|Ieremia 24–26|Ieremia 27–29|Ieremia 30–32|Ieremia 33–36|Ieremia 37–39|Ieremia 40–42|Ieremia 43–46',
  'Ieremia 47–49|Ieremia 50–52|Plângeri 1–5|Ezechiel 1–3|Ezechiel 4–7|Ezechiel 8–11|Ezechiel 12–14|Ezechiel 15–18|Ezechiel 19–21|Ezechiel 22–24|Ezechiel 25–27|Ezechiel 28–30|Ezechiel 31–33|Ezechiel 34–36|Ezechiel 37–39|Ezechiel 40–42|Ezechiel 43–45|Ezechiel 46–48|Daniel 1–3|Daniel 4–6|Daniel 7–9|Daniel 10–12|Osea 1–4|Osea 5–7|Osea 8–10|Osea 11–14|Ioel 1–3|Amos 1–3|Amos 4–6|Amos 7–9',
  'Obadia, Iona|Mica 1–4|Mica 5–7|Naum 1–3|Habacuc 1–3|Țefania 1–3|Hagai 1–2|Zaharia 1–2|Zaharia 3–6|Zaharia 7–10|Zaharia 11–14|Maleahi 1–4|Matei 1–4|Matei 5–7|Matei 8–11|Matei 12–15|Matei 16–19|Matei 20–22|Matei 23–25|Matei 26–28|Marcu 1–3|Marcu 4–6|Marcu 7–10|Marcu 11–13|Marcu 14–16|Luca 1–3|Luca 4–6|Luca 7–9|Luca 10–13|Luca 14–17|Luca 18–21',
  'Luca 22–24|Ioan 1–3|Ioan 4–6|Ioan 7–10|Ioan 11–13|Ioan 14–17|Ioan 18–21|Fapte 1–2|Fapte 3–5|Fapte 6–9|Fapte 10–12|Fapte 13–14|Fapte 15–16|Fapte 17–18|Fapte 19–21|Fapte 22–24|Fapte 25–26|Fapte 27–28|Romani 1–4|Romani 5–8|Romani 9–11|Romani 12–16|1 Corinteni 1–4|1 Corinteni 5–8|1 Corinteni 9–12|1 Corinteni 13–16|2 Corinteni 1–3|2 Corinteni 4–6|2 Corinteni 7–9|2 Corinteni 10–13',
  'Galateni 1–3|Galateni 4–6|Efeseni 1–3|Efeseni 4–6|Filipeni 1–4|Coloseni 1–4|1 Tesaloniceni 1–5|2 Tesaloniceni 1–3|1 Timotei 1–3|1 Timotei 4–6|2 Timotei 1–4|Tit 1–3|Filimon|Evrei 1–4|Evrei 5–7|Evrei 8–10|Evrei 11–13|Iacov 1–2|Iacov 3–5|1 Petru 1–2|1 Petru 3–5|2 Petru 1–3|1 Ioan 1–2|1 Ioan 3–5|2 Ioan, 3 Ioan, Iuda|Apocalipsa 1–3|Apocalipsa 4–8|Apocalipsa 9–12|Apocalipsa 13–15|Apocalipsa 16–18|Apocalipsa 19–22',
].map(m => m.split('|'));

/* ce se citește într-o zi; în anii fără 29 februarie, citirea ei se adună la 28, ca să nu lipsească nimic */
function reading(d) {
  const [y, m, k] = d.split('-').map(Number);
  return m === 2 && k === 28 && new Date(y, 1, 29).getDate() !== 29 ? 'Iosua 4–9' : BIB[m - 1][k - 1];
}
const isBib = e => e.plan === 'biblia';
/* titlul unei activități într-o zi anume: la Biblie spune și pasajul */
const evTitle = (e, d) => (isBib(e) ? `${e.title}: ${reading(d)}` : e.title);

/* „18–20” nu se rupe pe două rânduri */
const nb = t => esc(t).replace(/\S*\d+–\d+/, x => `<span class="nb">${x}</span>`);

/* ---------------- cine citește și ce a bifat ---------------- */
const bibEvs = () => S.events.filter(isBib);
const bibOf = p => bibEvs().find(e => e.who.includes(p));
/* id fix după cine citește: dacă amândoi pornesc planul deodată, pe telefoane diferite, iese tot unul singur */
const bibId = who => { const id = 'biblia-' + who.join(''); return findEv(id) ? uid() : id; };
const bibRead = (p, d) => { const e = bibOf(p); return !!e && doneBy(e, d).includes(p); };
const bibFrom = e => { const jan = today().slice(0, 4) + '-01-01'; return e.start > jan ? e.start : jan; };
const zile = n => (n === 1 ? 'o zi' : `${n}${n % 100 >= 20 || n % 100 === 0 ? ' de' : ''} zile`);
const yearLen = () => dayNum(today().slice(0, 4) + '-12-31') - dayNum(today().slice(0, 4) + '-01-01') + 1;
const yearDay = d => dayNum(d) - dayNum(d.slice(0, 4) + '-01-01') + 1;
function bibStats(p) {
  const e = bibOf(p), from = bibFrom(e), y = today().slice(0, 4), t = today(), left = [];
  let read = 0, row = 0;
  for (let d = from; d.startsWith(y); d = addDays(d, 1)) { if (bibRead(p, d)) read++; else if (d < t) left.push(d); }
  for (let d = bibRead(p, t) ? t : addDays(t, -1); d >= e.start && bibRead(p, d); d = addDays(d, -1)) row++;
  return { read, left, row, total: dayNum(y + '-12-31') - dayNum(from) + 1 };
}
/* bifele fiecăruia, ca să rămână ale lui când planul se desparte sau se unește */
const bibTicks = p => bibEvs().flatMap(e => (e.who.includes(p) ? Object.keys(e.done).filter(d => doneBy(e, d).includes(p)) : []));
function bibDone(who, ticks) {
  const done = {};
  who.forEach(p => ticks[p].forEach(d => { if (!(done[d] ||= []).includes(p)) done[d].push(p); }));
  for (const d in done) if (done[d].length === who.length) done[d] = true;
  return done;
}

/* ---------------- desen ---------------- */
/* pasajul zilei și câte o bifă de om */
const bibToday = (d, ps) => `<div class="bp">${nb(reading(d))}</div><div class="were">${ps.map(p => { const e = bibOf(p), on = bibRead(p, d);
  return `<button class="${on ? 'on' : ''}" data-act="done" data-id="${e.id}" data-date="${d}" data-p="${p}" aria-pressed="${on}">${disc(p, 32)}<span><b>${esc(pname(p))}</b><small>${on ? 'a citit' : 'la ' + e.time}</small></span>${on ? ic('check', 20, 2.4) : ''}</button>`; }).join('')}</div>`;

/* pasajul scris mare: cartea pe un rând, capitolele uriașe dedesubt */
function bibBig(d) {
  const t = reading(d), [, book, ch] = t.match(/^(.*\D) (\d+(?:–\d+)?)$/) || [0, t, ''];
  return `<div class="bigp"><span class="${book.length > 10 ? 'long' : ''}">${esc(book)}</span>${ch ? ` <b class="l${ch.length}">${ch}</b>` : ''}</div>`;
}
/* cartea deschisă: câte o pagină de om, care se umple cu culoarea lui după ce a citit */
function bibBook(d, ps) {
  const page = (p, flip) => { const on = bibRead(p, d);
    return `<g ${flip ? 'transform="matrix(-1 0 0 1 128 0)"' : ''}><path class="pg ${on ? 'on' : ''}" data-p="${p}" style="--c:var(--${p})" d="M62 20C48 9 27 7 9 12a4 4 0 0 0-3 4v58a4 4 0 0 0 5 4c17-4 37-2 51 9z"/>
      <path class="ln" d="M18 27c11-2 22-1 32 4M18 40c11-2 22-1 32 4M18 53c8-1 15-1 22 2"/></g>
      <path class="ok" style="--c:var(--${p}-on)" d="${flip ? 'M84 46l8 8 15-17' : 'M21 46l8 8 15-17'}"/>`; };
  return `<svg class="book" viewBox="0 0 128 92" aria-hidden="true">${page(ps[0])}${page(ps[ps.length - 1], true)}</svg>`;
}

/* planul pe care îl mai am de bifat azi; cât e aici, are cardul lui mare și nu se repetă în listă */
function bibDue(d) {
  const e = bibOf(me());
  return e && d >= e.start && !bibRead(me(), d) && (S.scope !== 'comune' || e.who.length === 2) ? e : null;
}
function bibCard() {
  const d = today(), e = bibDue(d), o = other();
  if (!bibEvs().length) return S.bibHide ? '' : `<section class="card bib"><div class="h2"><h2>Biblia într-un an</h2><button class="ib mut" data-act="bib-hide" aria-label="Ascunde cardul">${ic('x', 18, 2)}</button></div>
    <div class="bigrow">${bibBig(d)}${bibBook(d, ['a', 'b'])}</div><p class="hint">Câteva capitole pe zi, puse în calendar la ora aleasă de voi, cu mementou și bifă pentru fiecare.</p>
    <button class="btn wide jumbo" data-act="bib-new">Alege ora</button></section>`;
  if (!e) return '';
  const duo = S.scope !== 'eu' && bibOf(o), his = duo && bibRead(o, d), s = toMin(e.time), n = nowMin(), left = bibStats(me()).left.length;
  const when = n >= s && n < s + +e.duration ? `acum, până la ${fmtMin(s + +e.duration)}` : `la ${e.time}`;
  return `<div class="fade" id="bibcard"><section class="card bib"><div class="h2"><h2>De citit azi</h2><button class="r" data-act="tab" data-v="biblia">Ziua ${yearDay(d)} din ${yearLen()}${ic('right', 16, 2)}</button></div>
    <div class="bigrow">${bibBig(d)}${bibBook(d, duo ? ['a', 'b'] : [me()])}</div>
    <p class="hint">${his ? `${esc(pname(o))} a citit deja` : cap(e.who.length === 2 ? `împreună, ${when}` : when)}</p>
    <button class="btn wide jumbo" data-act="bib-read">${ic('check', 24, 2.6)}Am citit</button>
    ${duo && e.who.length === 2 && !his ? `<button class="btn soft wide" data-act="bib-read" data-p="all">Am citit amândoi</button>` : ''}
    ${left ? `<button class="txt" data-act="tab" data-v="biblia">Ai de recuperat ${zile(left)}${ic('right', 16, 2)}</button>` : ''}</section></div>`;
}

function viewBiblia() {
  const t = today(), y = t.slice(0, 4), evs = bibEvs(), ps = ['a', 'b'].filter(bibOf), mine = bibOf(me());
  const head = `<h1 class="pageh">Biblia într-un an</h1><div class="hint" style="margin-top:4px">${cap(longDate(t))}, ziua ${yearDay(t)} din ${yearLen()}</div>`;
  const start = `<div class="bp">${reading(t)}</div><p class="hint">Alegeți ora și cine citește. Pasajul apare în calendar în fiecare zi, cu mementou, și îl bifați fiecare separat.</p>
    <button class="btn wide tall" style="margin-top:14px" data-act="bib-new">Alege ora</button>`;
  const stat = ps.map(p => { const s = bibStats(p), pc = s.read / s.total * 100;
    return `<div class="bprog">${disc(p, 32)}<div><b>${esc(pname(p))}</b><span>${s.read} din ${zile(s.total)}${s.row > 1 ? `, ${s.row} la rând` : ''}</span><div class="meter" role="img" aria-label="${Math.round(pc)}% din plan"><i style="width:${pc}%;background:var(--${p})"></i></div></div></div>`; }).join('');
  const left = mine ? bibStats(me()).left : [], some = ui.fold.bibleft ? left : left.slice(0, 3);
  const catchUp = left.length ? `<section><div class="h2"><h2>De recuperat</h2><span class="r">${zile(left.length)}</span></div>${some.map(d => `<div class="row"><span class="grow"><b>${reading(d)}</b><small>${cap(longDate(d))}</small></span>
      <button class="check" data-act="done" data-id="${mine.id}" data-date="${d}" data-p="${me()}" aria-pressed="false" aria-label="Bifează ${reading(d)}, ${longDate(d)}"><i>${ic('check', 17, 2.6)}</i></button></div>`).join('')}
      ${left.length > 3 ? fold('bibleft', ui.fold.bibleft ? 'Mai puține' : 'Vezi toate') : ''}${left.length > 1 ? `<button class="btn soft wide" style="margin-top:8px" data-act="bib-all">Le-am citit pe toate</button>` : ''}</section>` : '';
  const both = evs.some(e => e.who.length === 2);
  const when = `<section><div class="h2"><h2>Când citiți</h2></div>${evs.map(e => `<button class="srow" data-act="bib-edit" data-id="${e.id}">${e.who.length === 2 ? venn(24) : disc(e.who[0], 24)}<span>${e.who.length === 2 ? 'Împreună' : esc(pname(e.who[0]))}, la ${e.time}<small>${dur(+e.duration)}, ${e.reminder ? remText(+e.reminder) : 'fără mementou'}</small></span>${ic('right', 16, 2)}</button>`).join('')}
    <label class="srow sw">${ic('bell')}<span>Mementouri pe telefonul ăsta<small>Doar cât timp aplicația e deschisă</small></span><input type="checkbox" role="switch" data-change="notify" ${S.notify ? 'checked' : ''}></label>
    ${mine ? `<button class="srow" data-act="bib-ics">${ic('cal')}<span>Pune în calendarul telefonului<small>Te anunță și cu aplicația închisă</small></span></button>` : ''}
    ${both ? `<button class="txt" data-act="bib-split">${ic('schimb', 20)}Citim la ore diferite</button>` : ps.length === 2 ? `<button class="txt" data-act="bib-join">${ic('schimb', 20)}Citim împreună</button>`
      : `<button class="txt" data-act="bib-new" data-p="${ps[0] === 'a' ? 'b' : 'a'}">${ic('plus', 20, 2)}Adaugă și pentru ${esc(pname(ps[0] === 'a' ? 'b' : 'a'))}</button>`}</section>`;
  const months = MONTHS.map((name, k) => {
    const mm = `${y}-${pad(k + 1)}`, n = new Date(+y, k + 1, 0).getDate(), cur = t.startsWith(mm), key = 'bib' + k, open = cur ? !ui.fold[key] : !!ui.fold[key];
    const days = Array.from({ length: n }, (_, i) => `${mm}-${pad(i + 1)}`), got = mine ? days.filter(d => bibRead(me(), d)).length : 0;
    return `<div class="bm"><button class="bmh" data-act="fold" data-v="${key}" aria-expanded="${open}"><b>${cap(name)}</b><span>${got ? `${got} din ${n}` : ''}${ic('down', 16, 2)}</span></button>
      ${open ? days.map(d => `<div class="br ${d === t ? 'now' : ''}"><span class="n">${+d.slice(8)}</span><span class="g">${reading(d)}</span>${ps.map(p => { const e = bibOf(p), on = bibRead(p, d);
        return d < e.start ? '<span class="check"></span>' : `<button class="check c${p} ${on ? 'on' : ''}" data-act="done" data-id="${e.id}" data-date="${d}" data-p="${p}" aria-pressed="${on}" aria-label="${esc(pname(p))}, ${+d.slice(8)} ${name}, ${reading(d)}"><i>${on ? ic('check', 17, 2.6) : esc(ini(p))}</i></button>`; }).join('')}</div>`).join('') : ''}</div>`;
  }).join('');
  return `<div class="narrow">${head}${evs.length ? `${bibToday(t, ps.filter(p => t >= bibOf(p).start))}<section><div class="h2"><h2>Cât ați citit</h2></div>${stat}</section>${catchUp}${when}` : start}
    <section><div class="h2"><h2>Planul</h2></div>${months}<p class="hint" style="margin-top:12px">Planul de citire e de la resursecrestine.ro.</p></section></div>`;
}

/* ---------------- foaia cu ora ---------------- */
const BIB_REM = [[0, 'Fără'], [1, 'La ora aleasă'], [5, 'Cu 5 min înainte'], [15, 'Cu 15 min înainte'], [30, 'Cu 30 min înainte']];
const remText = r => (r === 1 ? 'mementou la ora aleasă' : `mementou cu ${dur(r)} înainte`);
function showBible(e, isNew, fixed) {
  const pills = (name, list, on) => `<div class="chips">${list.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(on) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
  const t = today(), jan = t.slice(0, 4) + '-01-01';
  openSheet(`<form id="bibform" data-form="biblia" data-id="${e.id}">
    <div class="sbar"><button type="button" class="txt ink" data-act="close">Renunță</button><button class="btn">Salvează</button></div>
    <h3>Biblia într-un an</h3>
    ${!isNew || fixed ? `<input type="hidden" name="who" value="${whoOf(e)}"><div class="meta"><div>${disc(whoOf(e), 24)}<span>${esc(whoText(e))}${e.who.length === 2 ? ', împreună' : ''}</span></div></div>`
      : `<div class="fld"><div class="lab">Cine citește</div>${whoSeg(whoOf(e), [['a', pname('a')], ['ab', 'Împreună'], ['b', pname('b')]])}</div>`}
    <div class="fld"><div class="lab">La ce oră</div><div class="when"><span>În fiecare zi</span><div class="times"><label class="pick"><span>${e.time}</span><input type="time" name="time" value="${e.time}" data-change="btime" aria-label="La ce oră" required></label></div></div></div>
    <div class="fld"><div class="lab">Cât durează</div>${pills('dur', [10, 15, 20, 30, 45].map(m => [m, dur(m)]), e.duration)}</div>
    <div class="fld"><div class="lab">Mementou</div>${pills('reminder', BIB_REM, e.reminder)}</div>
    ${isNew && t !== jan ? `<div class="fld"><div class="lab">De unde începeți</div>${pills('start', [[jan, 'De la 1 ianuarie'], [t, 'De azi']], t.slice(5, 7) === '01' ? jan : t)}</div>` : ''}
    ${isNew ? '' : `<div class="actions"><button type="button" class="btn red" data-act="bib-del" data-id="${e.id}">${ic('gunoi', 19)}Oprește planul</button></div>`}</form>`);
}
function saveBible(f) {
  const fd = new FormData(f), old = findEv(f.dataset.id), who = { a: ['a'], b: ['b'], ab: ['a', 'b'] }[fd.get('who')] || [me()];
  const data = { time: fd.get('time'), duration: +fd.get('dur') || 20, reminder: +fd.get('reminder') || 0 };
  if (!data.time) return f.time.focus();
  if (old) Object.assign(old, data);
  else S.events.push(mkEvent({ ...data, id: bibId(who), title: 'Biblia', plan: 'biblia', cat: 'rutina', who, start: fd.get('start') || today(), repeat: { type: 'daily', interval: 1, days: [], until: '' } }));
  S.bibHide = false; save(); closeSheet(); render();
  if (data.reminder && who.includes(me()) && !S.notify && 'Notification' in window && Notification.permission !== 'denied') setNotify(true);
}

const BIB_ACT = {
  'bib-new': d => { showBible(mkEvent({ time: '21:30', duration: 20, reminder: 1, who: d.p ? [d.p] : S.scope === 'eu' ? [me()] : ['a', 'b'] }), true, !!d.p); return false; },
  'bib-edit': d => { showBible(findEv(d.id)); return false; },
  'bib-hide': () => { S.bibHide = true; save(); },
  'bib-del': d => {
    if (!confirm('Oprești planul? Se șterg din calendar și toate bifele lui.')) return false;
    S.events = S.events.filter(e => e.id !== d.id); S.bibHide = true; save(); closeSheet();
  },
  /* bifa de pe cardul mare: pagina se umple, cardul se strânge și dispare până mâine */
  'bib-read': (d, el) => {
    const t = today(), e = bibDue(t), box = el.closest('#bibcard'); if (!e || box.classList.contains('out')) return false;
    const was = doneBy(e, t), add = (d.p === 'all' ? e.who : [me()]).filter(p => !was.includes(p)), id = e.id, keys = el.matches(':focus-visible');
    setDone(e, t, [...was, ...add]); save();
    add.forEach(p => box.querySelectorAll(`.pg[data-p="${p}"]`).forEach(x => x.classList.add('on')));
    el.innerHTML = `${ic('check', 24, 2.6)}Citit`;
    box.style.height = box.offsetHeight + 'px'; box.classList.add('out');
    setTimeout(() => { box.style.height = '0px'; box.classList.add('gone'); }, 650);
    setTimeout(render, calm.matches ? 650 : 1050);
    toast(`${reading(t)}, citit`, () => { const x = findEv(id); if (x) { setDone(x, t, doneBy(x, t).filter(p => !add.includes(p))); save(); } }, keys);
    return false;
  },
  'bib-all': () => {
    const e = bibOf(me()), left = bibStats(me()).left;
    if (!confirm(`Bifezi ${zile(left.length)} ca citite?`)) return false;
    left.forEach(d => setDone(e, d, [...doneBy(e, d), me()])); save();
  },
  'bib-split': () => {
    const e = bibEvs().find(x => x.who.length === 2), ticks = { a: bibTicks('a'), b: bibTicks('b') }, o = other();
    S.events.push({ ...structuredClone(e), id: bibId([o]), who: [o], done: bibDone([o], ticks) });
    e.who = [me()]; e.done = bibDone([me()], ticks); save();
  },
  'bib-join': () => {
    const e = bibOf(me()), all = bibEvs(), ticks = { a: bibTicks('a'), b: bibTicks('b') };
    e.start = all.map(x => x.start).sort()[0]; e.who = ['a', 'b']; e.done = bibDone(e.who, ticks);
    S.events = S.events.filter(x => x === e || !isBib(x)); save();
  },
  'bib-ics': () => { exportICS(bibEvs().filter(e => e.who.includes(me())), 'biblia'); return false; },
};
