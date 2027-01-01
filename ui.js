'use strict';
/* Piesele de desen folosite peste tot: iconițe, discurile celor doi și panglica zilei.
   Regula: prima persoană (a) are prima bandă, a doua (b) a doua bandă, iar ce fac împreună
   e amestecul culorilor lor și acoperă amândouă benzile. Culoarea nu înseamnă nimic altceva. */

const IC = {
  azi: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
  liste: '<path d="m4 7 1.500 1.500 3-3M4 16l1.500 1.500 3-3M12 7h8M12 16h8"/>',
  munca: '<rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M9 3.500v17M12.500 8.500H16M12.500 12H16"/>',
  ritm: '<path d="M5 20v-6M10 20V9M15 20v-9M20 20V4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  right: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>', left: '<path d="M14.500 5.500 8 12l6.500 6.500"/>', down: '<path d="M5.500 9.500 12 16l6.500-6.500"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>',
  repeat: '<path d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H19M16 3l3 3-3 3M20 13v1.500A3.500 3.500 0 0 1 16.500 18H5M8 21l-3-3 3-3"/>',
  sport: '<path d="M7 7.500v9M17 7.500v9M4 10v4M20 10v4M7 12h10"/>',
  inima: '<path d="M12 20S4 15.300 4 9.700A4.200 4.200 0 0 1 8.200 5.500c1.700 0 3 .9 3.800 2.300.8-1.400 2.100-2.300 3.800-2.300A4.200 4.200 0 0 1 20 9.700C20 15.300 12 20 12 20z"/>',
  serv: '<rect x="3.500" y="7.500" width="17" height="12" rx="2.500"/><path d="M9 7.500V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v1.500M3.500 12.500h17"/>',
  casa: '<path d="m4 11 8-7 8 7M6 9.500V20h12V9.500M10 20v-5.500h4V20"/>',
  puls: '<path d="M3 12.500h4l2.500-6 4.500 11 2.500-5H21"/>',
  oameni: '<circle cx="9" cy="8.500" r="3.200"/><path d="M3.500 19.500c0-3.300 2.400-5.300 5.500-5.300s5.500 2 5.500 5.300M15.500 5.600a3.200 3.200 0 0 1 0 5.800M17.300 14.600c2 .7 3.200 2.400 3.200 4.900"/>',
  carte: '<path d="M4 5.500c3-1 5.500-.5 8 1.500 2.500-2 5-2.500 8-1.500v13c-3-1-5.500-.5-8 1.500-2.500-2-5-2.500-8-1.500zM12 7v13"/>',
  tag: '<path d="M4 4h7.500L20 12.500 12.500 20 4 11.500z"/><circle cx="8.300" cy="8.300" r="1"/>',
  nota: '<path d="M5 6h14M5 11h14M5 16h8"/>',
  ceas: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.300 2"/>',
  auto: '<path d="M13 3 5.500 13.500h5.500L10.500 21 18.500 10H13z"/>',
  edit: '<path d="M4.500 19.500 5.500 15 16 4.500l3.500 3.500L9 18.500zM13.500 7l3.500 3.500"/>',
  gunoi: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 13h9.400l.8-13M10.300 11v5.500M13.700 11v5.500"/>',
  sari: '<path d="m5 6 8 6-8 6zM18 6v12"/>',
  cont: '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c.6-3.800 3.500-6 7.500-6s6.900 2.200 7.500 6"/>',
  set: '<path d="M4 7.500h9M18 7.500h2M4 16.500h2M11 16.500h9"/><circle cx="15.500" cy="7.500" r="2.500"/><circle cx="8.500" cy="16.500" r="2.500"/>',
  cheie: '<circle cx="8" cy="15.500" r="4"/><path d="m11 12.500 8-8M16 7.500l2.500 2.500"/>',
  iesire: '<path d="M10 4.500H6.500A1.500 1.500 0 0 0 5 6v12a1.500 1.500 0 0 0 1.500 1.500H10M14.500 8l4 4-4 4M18.500 12H10"/>',
  sync: '<path d="M19.500 11A7.700 7.700 0 0 0 5.700 7.500M5 4v4h4M4.500 13a7.700 7.700 0 0 0 13.800 3.500M19 20v-4h-4"/>',
  trimite: '<path d="M12 15V4M8 7.500 12 3.500l4 4M6 11.500v7A1.500 1.500 0 0 0 7.500 20h9a1.500 1.500 0 0 0 1.500-1.500v-7"/>',
  copie: '<rect x="8.500" y="8.500" width="11" height="11.500" rx="2"/><path d="M15.500 8.500V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2"/>',
  jos: '<path d="M12 4v11M8 11.500l4 4 4-4M5 20h14"/>', sus: '<path d="M12 16V5M8 8.500l4-4 4 4M5 20h14"/>',
  telefon: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>',
  arhiva: '<rect x="3.500" y="5" width="17" height="4" rx="1"/><path d="M5 9v10h14V9M10 12.500h4"/>',
  stea: '<path d="m12 4 2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.700v.1"/>',
  atentie: '<path d="M12 4.500 21 19.500H3zM12 10v4.500M12 17v.1"/>',
  schimb: '<path d="M4 8.500h15M15.500 5l3.500 3.500L15.500 12M20 15.500H5M8.500 12 5 15.500 8.500 19"/>',
  inapoi: '<path d="M5 9h9.500a4.500 4.500 0 0 1 0 9H9M8.500 5.500 5 9l3.500 3.500"/>',
  scrisoare: '<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="m4.500 7.500 7.500 6 7.500-6"/>',
};
const ic = (n, s = 22, w = 1.8) =>
  `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || IC.tag}</svg>`;

/* ---------- perechi de culori testate: două culori și amestecul lor ----------
   Valorile pentru lumină și întuneric stau în styles.css; aici e doar legătura.
   `hex` e ce se salvează la persoană (people.x.color), ca versiunile mai vechi să rămână valide. */
const PAIRS = [
  { id: 'verde', a: 'blue', b: 'yellow', m: 'green', hex: ['#2F55E0', '#FFC233'], name: 'Albastru și galben', mix: 'împreună verde' },
  { id: 'violet', a: 'teal', b: 'pink', m: 'violet', hex: ['#3CC4D8', '#F0609A'], name: 'Turcoaz și roz', mix: 'împreună violet' },
  { id: 'caramiziu', a: 'yellow', b: 'pink', m: 'brick', hex: ['#FFC233', '#F0609A'], name: 'Galben și roz', mix: 'împreună cărămiziu' },
];
/* ce pereche folosește planificatorul; orice alte culori (cele vechi) înseamnă perechea obișnuită */
function pairOf(people) {
  const A = (people.a.color || '').toUpperCase(), B = (people.b.color || '').toUpperCase();
  for (const p of PAIRS) {
    if (p.hex[0] === A && p.hex[1] === B) return { p, swap: false };
    if (p.hex[1] === A && p.hex[0] === B) return { p, swap: true };
  }
  return { p: PAIRS[0], swap: false };
}
function applyPair() {
  const { p, swap } = pairOf(S.people), root = document.documentElement.style;
  for (const [k, hue] of [['a', swap ? p.b : p.a], ['b', swap ? p.a : p.b], ['g', p.m]])
    for (const part of ['', '-t', '-x', '-on']) root.setProperty(`--${k}${part}`, `var(--${hue}${part})`);
}

/* ---------- cine: disc cu două litere, sau cele două discuri suprapuse ---------- */
function ini(p) {
  const two = n => { const c = [...n.trim()]; return (c[0] || '?').toUpperCase() + (c[1] || '').toLowerCase(); };
  const mine = two(pname(p)), his = two(pname(p === 'a' ? 'b' : 'a'));
  if (mine !== his) return mine;
  const c = [...pname(p).trim()];                       // „Ana” și „Andrei” ar da amândoi „An”
  return (c[0] || '?').toUpperCase() + (c.length > 1 ? c[c.length - 1].toLowerCase() : '');
}
/* state: a, b = doar un disc plin · ab = amândouă · mix = doar ce e comun */
const venn = (w = 34, state = 'ab') =>
  `<svg class="venn v-${state}" width="${w}" height="${Math.round(w * 22 / 34)}" viewBox="-1 -1 34 22" aria-hidden="true"><circle class="va" cx="10" cy="10" r="10"/><circle class="vb" cx="22" cy="10" r="10"/><path class="vm" d="M16 2a10 10 0 0 1 0 16 10 10 0 0 1 0-16z"/></svg>`;
const disc = (p, s = 28) => (p === 'ab' ? venn(Math.round(s * 1.35)) : `<span class="disc d-${p}" style="--s:${s}px">${esc(ini(p))}</span>`);
const whoOf = e => (e.who.length === 2 ? 'ab' : e.who[0]);
const whoText = e => e.who.map(pname).join(' și ');

/* ---------- panglica zilei: ora pe orizontală, câte o bandă de persoană ---------- */
function ribbon(items, { h0, h1, lanes = ['a', 'b'], free = [], now = null, labels = false } = {}) {
  const span = (h1 - h0) * 60, x = m => Math.min(100, Math.max(0, (m - h0 * 60) / span * 100));
  const box = (s, e) => `left:${x(s).toFixed(2)}%;width:${Math.max(0.9, x(e) - x(s)).toFixed(2)}%`;
  const timed = items.filter(i => i.s != null).sort((p, q) => q.shared - p.shared);   // ce se suprapune rămâne vizibil deasupra
  const one = lanes.length === 1;
  const out = lanes.map((_, k) => `<i class="rl" style="--k:${k}"></i>`).join('')
    + free.map(([s, e]) => `<i class="rf" style="${box(s, e)}"></i>`).join('')
    + timed.map(i => {
      const w = whoOf(i.e), k = w === 'ab' || one ? 0 : lanes.indexOf(w);
      return `<i class="rb r-${w}${w === 'ab' && !one ? ' both' : ''}" style="${box(i.s, i.end)};--k:${k}">${labels && x(i.end) - x(i.s) > 15 ? `<span>${esc(i.e.title)}</span>` : ''}</i>`;
    }).join('')
    + (now != null && now >= h0 * 60 && now <= h1 * 60 ? `<i class="rn" style="left:${x(now).toFixed(2)}%"></i>` : '');
  const say = timed.slice().sort((p, q) => p.s - q.s).map(i => `${fmtMin(i.s)} ${i.e.title} (${i.shared ? 'împreună' : pname(i.e.who[0])})`).join(', ');
  return `<div class="rib" style="--n:${lanes.length}" role="img" aria-label="${esc(say || 'Nimic programat')}">${out}</div>`;
}
const ribbonTicks = (h0, h1) => {
  const step = h1 - h0 > 16 ? 4 : Math.max(1, Math.round((h1 - h0) / 4)), hs = [];
  for (let h = h0; h <= h1; h += step) hs.push(h);
  return `<div class="ticks" aria-hidden="true">${hs.map(h => `<span style="left:${((h - h0) / (h1 - h0) * 100).toFixed(2)}%">${pad(h)}</span>`).join('')}</div>`;
};

/* două benzi cât un ecran: unde stă fiecare activitate, în procente din lățime.
   Ce e comun ocupă amândouă benzile; dacă se bate cap în cap cu ceva personal, se strâng unul lângă altul. */
function layoutDay(items, lanes) {
  const list = items.filter(i => i.s != null).map(i => ({ ...i })).sort((p, q) => p.s - q.s || q.end - p.end);
  const hit = (p, q) => p.s < q.end && q.s < p.end;
  const columns = (arr, L, W, fromRight) => {            // împarte [L, L+W] în câte coloane e nevoie, pe grupuri care se ating
    const groups = [];
    arr.forEach(i => { const g = groups[groups.length - 1]; if (g && i.s < g.end) { g.it.push(i); g.end = Math.max(g.end, i.end); } else groups.push({ it: [i], end: i.end }); });
    groups.forEach(g => {
      const cols = [];
      g.it.slice().sort((p, q) => q.shared - p.shared || p.s - q.s).forEach(i => {
        let c = cols.findIndex(col => !col.some(o => hit(o, i)));
        if (c < 0) { c = cols.length; cols.push([]); }
        cols[c].push(i); i.c = c;
      });
      const w = W / cols.length;
      g.it.forEach(i => {
        const l = fromRight ? L + W - (i.c + 1) * w : L + i.c * w;
        i.l = i.l == null ? l : Math.min(i.l, l); i.r = Math.max(i.r || 0, l + w);
      });
    });
  };
  const sh = list.filter(i => i.shared), clash = sh.some((p, k) => sh.slice(k + 1).some(q => hit(p, q)));
  if (lanes.length === 1 || clash) { columns(list, 0, 100, false); return list; }
  columns(list.filter(i => i.e.who.includes('a')), 0, 50, true);
  columns(list.filter(i => i.e.who.includes('b')), 50, 50, false);
  return list;
}
