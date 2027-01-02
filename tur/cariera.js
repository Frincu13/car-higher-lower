// Cariera: puncte pe raritate, cutii, clase de mașini, piese, piloți, misiuni, medalii. Doar reguli, fără ecran; totul stă pe telefon.
// Ca în Garaj: cinci rarități, iar o mașină se îmbunătățește numai cu puncte de raritatea ei (2, 4, 6, 8, 10 pe nivel).
(function (G) {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, RAR = ['Comună', 'Rară', 'Epică', 'Exotică', 'Legendară'], RARP = ['comune', 'rare', 'epice', 'exotice', 'legendare'], CUL = ['#9aa0a6', '#4b8bff', '#a463ff', '#ff4fa3', '#f5b82e'];
  // ---------- mașinile: o clasă pentru fiecare raritate ----------
  const CLASE = [
    { nume: 'FRQ 05', M: { putere: 540, aer: .00100, prindere: 15.2, apasare: .0019, frana: .96, baterie: .8, virare: .96, drs: .20, ers: 105 } },
    { nume: 'FRQ 04', M: { putere: 620, aer: .00103, prindere: 15.8, apasare: .0025, frana: .97, baterie: .85, virare: .97, drs: .21, ers: 125 } },
    { nume: 'FRQ 03', M: { putere: 700, aer: .00106, prindere: 16.3, apasare: .0031, frana: .98, baterie: .9, virare: .98, drs: .22, ers: 145 } },
    { nume: 'FRQ 02', M: { putere: 785, aer: .00109, prindere: 16.8, apasare: .0037, frana: .99, baterie: .95, virare: .99, drs: .23, ers: 168 } },
    { nume: 'FRQ 01', M: { putere: 870, aer: .00112, prindere: 17.2, apasare: .0042, frana: 1, baterie: 1, virare: 1, drs: .24, ers: 190 } }];
  const PIESE = [
    { id: 'motor', nume: 'Motor', ce: 'Viteză maximă și plecare din viraj', k: { putere: .035 } },
    { id: 'aero', nume: 'Eleroane', ce: 'Mai repede prin virajele rapide', k: { apasare: .035 } },
    { id: 'roti', nume: 'Suspensie', ce: 'Mai repede prin virajele lente', k: { prindere: .009, virare: .012 } },
    { id: 'frane', nume: 'Frâne', ce: 'Frânezi mai târziu', k: { frana: .045 } },
    { id: 'baterie', nume: 'Baterie', ce: 'ERS mai lung și mai puternic', k: { baterie: .12, ers: .18 } }];
  const MAXP = 5, cost = n => 2 * (n + 1), PRET_CLASA = [0, 20, 35, 45, 55], CURSE_CLASA = 12, SCHIMB = 4; // clasa următoare: un podium sau 12 curse cu mașina de acum; 4 puncte se schimbă pe unul mai rar
  // ---------- piloții ----------
  // b: ce schimbă, pe nivel (1..5): valoarea de la nivelul 1 și adaosul pe nivel
  const PILOTI = [
    { id: 'rada', nume: 'Rada Mirea', r: 0, nr: 20, b: [['frana', .10, .02]], ce: 'Frânează târziu', casca: ['#ed1b2f', '#f4f4f4', 0] },
    { id: 'bruno', nume: 'Bruno Falk', r: 0, nr: 8, b: [['putere', .05, .025]], ce: 'Accelerează curat', casca: ['#1f5fd0', '#ffd21f', 1] },
    { id: 'kira', nume: 'Kira Sund', r: 0, nr: 31, b: [['plin', .40, 0], ['incarca', 1, .25]], ce: 'Pornește cu bateria plină și o încarcă repede', casca: ['#f4f4f4', '#0a9a5f', 2] },
    { id: 'dax', nume: 'Dax Corvin', r: 0, nr: 47, b: [['contact', .20, .10]], ce: 'Trece ușor peste contacte', casca: ['#ff7a12', '#17181c', 3] },
    { id: 'mira', nume: 'Mira Voltan', r: 1, nr: 12, b: [['trage', .18, .06]], ce: 'Merge tare în spatele altora', casca: ['#6a2ff0', '#21e0c8', 1] },
    { id: 'silas', nume: 'Silas Crâng', r: 1, nr: 64, b: [['prindere', .009, .004]], ce: 'Ține bine în virajele lente', casca: ['#0f7a4c', '#e9ecf2', 0] },
    { id: 'noa', nume: 'Noa Petrarc', r: 1, nr: 5, b: [['iarba', .25, .08]], ce: 'Pierde puțin pe iarbă', casca: ['#f2df1a', '#101014', 2] },
    { id: 'vera', nume: 'Vera Almar', r: 2, nr: 77, b: [['drs', .6, .2], ['drsSec', .25, .10]], ce: 'DRS mai puternic, de mai departe', casca: ['#101014', '#ff4fa3', 3] },
    { id: 'otto', nume: 'Otto Brandis', r: 2, nr: 3, b: [['apasare', .035, .012]], ce: 'Rapid în virajele largi', casca: ['#aab2c0', '#d81528', 1] },
    { id: 'zaru', nume: 'Zaru Quill', r: 3, nr: 99, b: [['ers', .50, .15], ['baterie', .30, .08]], ce: 'ERS mai tare și mai lung', casca: ['#08a3bd', '#f4f4f4', 3] },
    { id: 'lena', nume: 'Lena Orsova', r: 3, nr: 21, b: [['frana', .08, .02], ['prindere', .012, .0045]], ce: 'Intră în viraj mai târziu decât toți', casca: ['#d8368f', '#ffffff', 2] },
    { id: 'iris', nume: 'Iris Kovar', r: 4, nr: 1, b: [['prindere', .018, .006], ['putere', .014, .005], ['puncte', .25, .10]], ce: 'Mai rapidă peste tot și aduce mai multe puncte', casca: ['#f5b82e', '#101014', 0] }];
  const PD = Object.fromEntries(PILOTI.map(p => [p.id, p])), EXEMPLARE = [1, 2, 3, 4], MAXPIL = 5, PRET_PIL = [30, 35, 40, 50, 60], PRET_ANTR = [10, 11, 12, 13, 15]; // dubluri cerute pentru nivelul următor
  const ETB = { frana: 'frânare', putere: 'putere', incarca: 'încărcare', plin: 'baterie la start', contact: 'viteză păstrată la contact', trage: 'aer din față', prindere: 'aderență', iarba: 'viteză păstrată pe iarbă', drs: 'efect DRS', drsSec: 's distanță DRS', apasare: 'apăsare', ers: 'putere ERS', baterie: 'baterie', virare: 'răspuns la volan', puncte: 'puncte din curse' };
  const bonus = (p, n) => p.b.map(([k, a, d]) => [k, a + d * (n - 1)]);
  // ---------- cât de tari sunt adversarii: premiul crește cu ei; poarta = locul care deschide mașina următoare; sub, sus = cât se potrivesc cu tine ----------
  const GRAD = [{ nume: 'Lejer', niv: -.55, x: 1, poarta: 3, sub: -.45, sus: 0 }, { nume: 'Normal', niv: .12, x: 1.75, poarta: 8, sub: -.15, sus: .15 }, { nume: 'Greu', niv: .55, x: 2.5, poarta: 12, sub: 0, sus: .15 }];
  // ---------- misiuni: trei pe zi, aceleași pentru toți, fără pedeapsă dacă lipsești ----------
  const MIS = [
    ['cursa', n => `Termină ${n} curse`, [2, 3], () => 1], ['depasiri', n => `Depășește ${n} mașini`, [15, 25, 35], r => Math.max(0, r.dep)], ['podium', n => n > 1 ? `Urcă de ${n} ori pe podium` : 'Urcă pe podium', [1, 2], r => r.loc <= 3 ? 1 : 0], ['top10', n => `Termină de ${n} ori în primii 10`, [2, 3], r => r.loc <= 10 ? 1 : 0],
    ['drs', n => `Folosește DRS de ${n} ori`, [4, 7], r => r.drs], ['curat', () => 'O cursă cu cel mult o ieșire pe iarbă', [1], r => r.iesiri <= 1 ? 1 : 0], ['viteza', n => `Atinge ${n} km/h`, [250, 260, 270], (r, n) => r.vmax >= n ? n : 0, 1], ['circuite', () => 'Aleargă pe două circuite', [2], (r, n, m) => { m.c = m.c || []; if (m.c.includes(r.pista)) return 0; m.c.push(r.pista); return 1; }]];
  const rnd = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ziua = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const misiuniZi = (zi, cls = 0) => { const r = rnd(zi * 7), l = MIS.map((_, i) => i), o = []; while (o.length < 3) { const i = l.splice(r() * l.length | 0, 1)[0], t = MIS[i][2]; o.push({ i, n: t[r() * t.length | 0] + (MIS[i][0] === 'viteza' ? cls * 10 : 0), p: 0, luat: 0 }); } return o; };
  const textMis = m => MIS[m.i][1](m.n), felMis = m => MIS[m.i][0];

  // ---------- starea ----------
  const nou = () => ({ v: 1, puncte: [6, 0, 0, 0, 0], clasa: 0, are: [1, 0, 0, 0, 0], piese: CLASE.map(() => PIESE.map(() => 0)), podium: [0, 0, 0, 0, 0], alergate: [0, 0, 0, 0, 0], piloti: { rada: { n: 1, c: 0 } }, pilot: 'rada', cutii: { piese: 1, piloti: 1 }, bara: 0, grad: 0, aspect: { baza: 0, accent: 0, model: 0, janta: 0, nr: 20 }, misiuni: { zi: 0, l: [], tot: 0 }, recorduri: {}, cz: { zi: 0, loc: 0, t: 0, luate: [] }, curse: 0, victorii: 0, xp: 0, deschise: 0, zile: 0 });
  // o salvare stricată nu oprește jocul: ce nu se înțelege se întoarce la valoarea de început
  const numar = (v, a, b, d) => { v = Math.floor(+v); return Number.isFinite(v) ? clamp(v, a, b) : d; }, ASP = { baza: 11, accent: 9, model: 5, janta: 3 };
  const repara = s => { const b = nou(); if (!s || typeof s !== 'object' || Array.isArray(s)) return b; for (const k in b) if (s[k] === undefined || s[k] === null || typeof s[k] !== typeof b[k] || Array.isArray(s[k]) !== Array.isArray(b[k])) s[k] = b[k]; s.puncte = b.puncte.map((_, i) => Math.max(0, +s.puncte[i] || 0)); s.piese = b.piese.map((l, i) => l.map((_, j) => clamp(+(s.piese[i] || [])[j] || 0, 0, MAXP))); s.are = b.are.map((v, i) => i ? (s.are[i] ? 1 : 0) : 1); s.clasa = s.are[s.clasa] ? s.clasa : 0; for (const id in s.piloti) { const q = s.piloti[id]; if (!PD[id] || !q || typeof q !== 'object') { delete s.piloti[id]; continue; } q.n = numar(q.n, 1, MAXPIL, 1); q.c = numar(q.c, 0, 9, 0); } if (!s.piloti[s.pilot]) { s.piloti.rada = s.piloti.rada || { n: 1, c: 0 }; s.pilot = 'rada'; } s.aspect = { ...b.aspect, ...s.aspect }; for (const k in ASP) s.aspect[k] = numar(s.aspect[k], 0, ASP[k], 0); s.aspect.nr = numar(s.aspect.nr, 1, 99, 20);
    s.cutii = { piese: numar(s.cutii.piese, 0, 999, 0), piloti: numar(s.cutii.piloti, 0, 999, 0) }; s.grad = numar(s.grad, 0, GRAD.length - 1, 0); for (const k of ['podium', 'alergate']) s[k] = b[k].map((_, i) => numar(s[k][i], 0, 1e6, 0)); for (const k of ['curse', 'victorii', 'xp', 'deschise', 'zile']) s[k] = numar(s[k], 0, 1e8, 0); s.bara = Number.isFinite(s.bara) ? clamp(s.bara, 0, .999) : 0;
    for (const k in s.recorduri) { const r = s.recorduri[k]; if (!r || !(r.t > 0)) delete s.recorduri[k]; else { r.loc = numar(r.loc, 1, 20, 20); r.med = numar(r.med || 0, 0, 3, 0); } } s.cz = { zi: numar(s.cz.zi, 0, 1e9, 0), loc: numar(s.cz.loc, 0, 20, 0), t: +s.cz.t > 0 ? +s.cz.t : 0, luate: (Array.isArray(s.cz.luate) ? s.cz.luate : [s.cz.zi]).filter(z => z > 2e7 && z < 3e7).slice(-5) }; const m = s.misiuni; if (!Array.isArray(m.l) || m.l.length !== 3 || m.l.some(a => !a || !MIS[a.i] || !(a.n > 0) || !(a.p >= 0))) s.misiuni = { zi: 0, l: [], tot: 0 }; return s; };
  const nivelXp = xp => { let n = 1, c = 100; while (xp >= c) { xp -= c; n++; c = 100 + 40 * (n - 1); } return [n, xp / c]; };
  const pilotul = s => PD[s.pilot];
  // mașina cu piese și pilot, pentru fizică
  const masina = (s, cls = s.clasa) => { const M = { ...CLASE[cls].M, trage: .30, incarca: 1, iarbaB: 0, contactB: 0, drsSec: 0 }; PIESE.forEach((p, i) => { for (const k in p.k) M[k] *= 1 + p.k[k] * s.piese[cls][i]; }); const pl = s.piloti[s.pilot]; if (pl) for (const [k, v] of bonus(PD[s.pilot], pl.n)) { if (k === 'iarba') M.iarbaB = v; else if (k === 'contact') M.contactB = v; else if (k === 'drsSec') M.drsSec = v; else if (k === 'plin') M.plin = v; else if (k !== 'puncte') M[k] *= 1 + v; } return M; };
  const medie = s => s.piese[s.clasa].reduce((a, b) => a + b, 0) / PIESE.length, rivala = (cls, niv = 1.5) => { const M = { ...CLASE[cls].M, trage: .30 }; PIESE.forEach(p => { for (const k in p.k) M[k] *= 1 + p.k[k] * Math.min(1.5, niv); }); return M; }; // ceilalți au piese cât tine, dar cel mult de nivel mediu
  // scorul merge după cât câștigi pe tur (măsurat cu frq-teste/p-castig.cjs), nu după cât cresc cifrele
  const PONDERI = { putere: 180, apasare: 360, prindere: 1170, frana: 110, baterie: 20, ers: 30 }, indice = (s, cls = s.clasa) => { const M = masina(s, cls); let v = 300; for (const k in PONDERI) v += PONDERI[k] * Math.log(M[k] / CLASE[0].M[k]); return Math.round(v); };
  const poateMonta = (s, i, cls = s.clasa) => s.piese[cls][i] < MAXP && s.puncte[cls] >= cost(s.piese[cls][i]);
  const monteaza = (s, i, cls = s.clasa) => { if (!poateMonta(s, i, cls)) return false; s.puncte[cls] -= cost(s.piese[cls][i]); s.piese[cls][i]++; return true; };
  const ceLipseste = (s, cls) => s.are[cls] ? null : !s.are[cls - 1] ? { ce: 'clasa' } : !s.podium[cls - 1] && s.alergate[cls - 1] < CURSE_CLASA ? { ce: 'podium', n: CURSE_CLASA - s.alergate[cls - 1] } : s.puncte[cls] < PRET_CLASA[cls] ? { ce: 'puncte', n: PRET_CLASA[cls] - s.puncte[cls] } : { ce: '' };
  const cumpara = (s, cls) => { const l = ceLipseste(s, cls); if (!l || l.ce) return false; s.puncte[cls] -= PRET_CLASA[cls]; s.are[cls] = 1; s.clasa = cls; return true; };
  const poateSchimba = (s, r) => r < 4 && s.puncte[r] >= SCHIMB, schimba = (s, r, n = 1) => { n = Math.min(n, Math.floor(s.puncte[r] / SCHIMB)); if (r > 3 || n < 1) return 0; s.puncte[r] -= n * SCHIMB; s.puncte[r + 1] += n; return n; };
  // șansele pe raritate: mai ales puncte pentru clasa ta cea mai bună și pentru următoarea
  const sanse = s => { const c = s.are.lastIndexOf(1), p = [0, 0, 0, 0, 0]; [[0, 64], [1, 20], [-1, 12], [2, 3.2], [3, .8]].forEach(([d, v]) => { p[clamp(c + d, 0, 4)] += v; }); return p; };
  const trage = (p, r) => { let t = r() * p.reduce((a, b) => a + b, 0); for (let i = 0; i < p.length; i++) { t -= p[i]; if (t < 0) return i; } return p.length - 1; };
  const SANSE_PIL = [52, 28, 13, 5.5, 1.5];
  const CANT = [[4, 7], [3, 6], [3, 5], [2, 4], [2, 4]];
  function deschide(s, fel, r = Math.random) { if (!(s.cutii[fel] > 0)) return null; s.cutii[fel]--; s.deschise++; const o = [], pct = (ra, x = 1) => { const [a, b] = CANT[ra], n = Math.round((a + Math.floor(r() * (b - a + 1))) * x); s.puncte[ra] += n; o.push({ tip: 'puncte', r: ra, n }); };
    if (fel === 'piese') { const p = sanse(s); for (let i = 0; i < 3; i++) pct(trage(p, r)); o.sort((a, b) => a.r - b.r); return o; }
    // pilot: raritatea la întâmplare; cât mai ai piloți noi în ea, primele două din trei sunt noi
    const ra = trage(SANSE_PIL, r), din = PILOTI.filter(p => p.r === ra), noi = din.filter(p => !s.piloti[p.id]), l = noi.length && r() < .68 ? noi : din, p = l[r() * l.length | 0], e = s.piloti[p.id];
    pct(Math.min(4, s.are.lastIndexOf(1))); if (!e) { s.piloti[p.id] = { n: 1, c: 0 }; o.push({ tip: 'pilot', id: p.id, r: ra, nou: true, n: 1 }); } else if (e.n >= MAXPIL) { const n = 4; s.puncte[ra] += n; o.push({ tip: 'pilot', id: p.id, r: ra, max: n, n: e.n }); } else { const sus = inca(e); o.push({ tip: 'pilot', id: p.id, r: ra, sus, n: e.n, c: e.c, din: EXEMPLARE[e.n - 1] }); } return o; }
  // punctele care prisosesc: un pilot care îți lipsește sau antrenament pentru unul pe care îl ai, cu puncte de raritatea lui
  const inca = e => { if (++e.c < EXEMPLARE[e.n - 1]) return false; e.c = 0; e.n++; return true; }, pretPilot = (s, id) => { const e = s.piloti[id], ra = PD[id].r; return !e ? PRET_PIL[ra] : e.n >= MAXPIL ? 0 : PRET_ANTR[ra]; };
  const iaPilot = (s, id) => { const c = pretPilot(s, id), ra = PD[id].r; if (!c || s.puncte[ra] < c) return null; s.puncte[ra] -= c; const e = s.piloti[id]; if (!e) { s.piloti[id] = { n: 1, c: 0 }; return 'nou'; } return inca(e) ? 'sus' : 'inca'; };
  // rezultatul unei curse: r = { loc, loc0, dep, drs, curat, vmax (km/h), pista, t }
  const PREMIU = loc => loc === 1 ? 6 : loc === 2 ? 5 : loc <= 6 ? 4 : loc <= 10 ? 3 : loc <= 15 ? 2 : 1;
  // medaliile de timp, față de turul pe trasa goală cu mașina nouă: bronz, argint, aur; fiecare treaptă nouă aduce puncte
  const PRAG = [1.28, 1.20, 1.14], PCTMED = [0, 2, 3, 5], MED = ['', 'bronz', 'argint', 'aur'], medalie = (t, baza) => baza > 0 ? PRAG.filter(p => t <= baza * p).length : 0;
  // cursa zilei: se ține minte cel mai bun rezultat al zilei, iar prima sosire aduce o cutie
  const dupaZi = (s, r, zi = ziua()) => { const prima = !s.cz.luate.includes(zi), nou = s.cz.zi !== zi || r.loc < s.cz.loc || (r.loc === s.cz.loc && r.t < s.cz.t); if (nou) Object.assign(s.cz, { zi, loc: r.loc, t: r.t }); if (prima) { s.cutii.piese++; s.cz.luate = [...s.cz.luate, zi].slice(-5); } return { prima, nou }; };
  function dupaCursa(s, r, zi = ziua()) { const o = { puncte: 0, cutii: [], misiuni: [], record: false, podiumNou: false }, g = GRAD[s.grad] || GRAD[0], pl = s.piloti[s.pilot], bp = pl ? bonus(PD[s.pilot], pl.n).find(b => b[0] === 'puncte') : null; azi(s, zi); s.curse++; s.alergate[s.clasa]++; if (r.loc === 1) s.victorii++;
    o.puncte = Math.max(1, Math.round(PREMIU(r.loc) * g.x * (1 + (bp ? bp[1] : 0)))); s.puncte[s.clasa] += o.puncte; if (r.loc <= g.poarta) { o.podiumNou = !s.podium[s.clasa]; s.podium[s.clasa]++; }
    const b = (r.loc <= 3 ? .5 : r.loc <= 10 ? .36 : .25) + .12 * s.grad; s.bara += b; o.bara0 = s.bara - b; if (s.bara >= .999) { s.bara = clamp(s.bara - 1, 0, .999); s.cutii.piese++; o.cutii.push('piese'); } o.bara = s.bara;
    for (const m of s.misiuni.l) { if (m.p >= m.n) continue; const [, , , f, max] = MIS[m.i], v = f(r, m.n, m); m.p = Math.min(m.n, max ? Math.max(m.p, v) : m.p + v); if (m.p >= m.n) o.misiuni.push(m); }
    const k = r.pista + '_' + s.clasa, a = s.recorduri[k]; if (!a || r.t < a.t) { o.record = !!a; o.vechi = a ? a.t : 0; s.recorduri[k] = { t: r.t, loc: Math.min(r.loc, a ? a.loc : 99), sect: r.sect, med: a ? a.med || 0 : 0 }; } else if (r.loc < a.loc) a.loc = r.loc;
    const q = s.recorduri[k], m0 = q.med || 0; o.med = medalie(r.t, r.baza); o.medNoua = o.med > m0 ? o.med : 0; o.urm = q.t && Math.max(o.med, m0) < 3 && r.baza ? [Math.max(o.med, m0) + 1, r.baza * PRAG[Math.max(o.med, m0)]] : null; if (o.medNoua) { q.med = o.med; for (let i = m0 + 1; i <= o.med; i++) s.puncte[s.clasa] += PCTMED[i]; o.pctMed = PCTMED.slice(m0 + 1, o.med + 1).reduce((x, y) => x + y, 0); }
    const n0 = nivelXp(s.xp)[0]; s.xp += 20 + (21 - r.loc) * 3 * g.x | 0; o.nivel = nivelXp(s.xp); o.nivelNou = o.nivel[0] > n0; for (let i = n0; i < o.nivel[0]; i++) { s.cutii.piloti++; o.cutii.push('piloti'); } return o; }
  const azi = (s, zi = ziua()) => { if (s.misiuni.zi !== zi) { s.misiuni.l.forEach((_, i) => iaMisiune(s, i)); s.misiuni = { zi, l: misiuniZi(zi, s.clasa), tot: 0 }; s.zile++; } return s.misiuni; };
  const iaMisiune = (s, i) => { const m = s.misiuni.l[i]; if (!m || m.luat || m.p < m.n) return null; m.luat = 1; s.cutii.piese++; const o = ['piese']; if (s.misiuni.l.every(a => a.luat) && !s.misiuni.tot) { s.misiuni.tot = 1; s.cutii.piloti++; o.push('piloti'); } return o; };
  // câte lucruri te așteaptă, pentru semnele de pe butoane
  const semne = s => ({ masina: PIESE.filter((_, i) => poateMonta(s, i)).length + CLASE.filter((_, i) => { const l = ceLipseste(s, i); return l && !l.ce; }).length, cutii: s.cutii.piese + s.cutii.piloti, misiuni: s.misiuni.l.filter(m => m.p >= m.n && !m.luat).length });
  const CHEIE = 'ut_cariera', incarca = () => { let s = null; try { s = JSON.parse(localStorage.getItem(CHEIE)); } catch { /* fără stocare sau stricat */ } s = repara(s); azi(s); return s; }, salveaza = s => { try { localStorage.setItem(CHEIE, JSON.stringify(s)); } catch { /* fără stocare */ } };
  G.UTK = { RAR, RARP, CUL, CLASE, PIESE, PILOTI, PD, GRAD, MAXP, MAXPIL, EXEMPLARE, PRET_CLASA, PRET_PIL, PRET_ANTR, pretPilot, iaPilot, ETB, SANSE_PIL, cost, bonus, nou, repara, masina, rivala, medie, indice, poateMonta, monteaza, ceLipseste, cumpara, poateSchimba, schimba, SCHIMB, CURSE_CLASA, sanse, deschide, dupaCursa, dupaZi, medalie, MED, PRAG, azi, iaMisiune, textMis, felMis, semne, pilotul, nivelXp, ziua, PREMIU, incarca, salveaza, rnd };
  if (typeof module !== 'undefined') module.exports = G.UTK;
})(typeof window !== 'undefined' ? window : globalThis);
