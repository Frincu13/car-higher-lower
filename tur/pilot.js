// Condusul adevărat: volan, gaz, frână, aderență, DRS, ERS, trasa ideală și adversari care o urmează.
// Ca în sim.js: pași ficși, fără grafică, aceeași sămânță dă aceeași cursă. S are aceleași câmpuri ca acolo, ca desenul să fie comun.
(function (G) {
  const U = G.UT, { DT, N, START, FINISH, K, la, clamp, rnd, LUNG, LAT, LAT_M, NR } = U, PAS = 4, NP = Math.floor((N - 1) / PAS) + 1;
  // mașina de bază (clasa de sus, fără îmbunătățiri): putere pe kilogram, rezistența aerului, aderența cauciucului, apăsarea aerului, frâna, bateria
  const BAZA = { putere: 880, aer: .00112, prindere: 17.2, apasare: .0042, frana: 1, baterie: 1, virare: 1, drs: .24, ers: 190, trage: .30 };
  const V = { iarba: .42, vibr: .94, zid: 13.9, zona: 48, drsSec: 1.05, drsMin: 230, ersTimp: 5.5, abs: .98 }, FR_MAX = 1.45;

  // ---------- trasa ideală: drumul cu cele mai largi viraje care încape pe pistă ----------
  const LN = new Float32Array(NP), KL = new Float32Array(NP), LIM = LAT - 1.25;
  { const k = new Float32Array(NP); for (let i = 0; i < NP; i++) k[i] = la(K, i * PAS);
    // de la pași mari la pași mici, ca drumul să se așeze repede; caut x(s) cu suma (k + x'')² cea mai mică, între margini
    let x = new Float32Array(NP); for (const m of [16, 8, 4, 2, 1]) { const n = Math.ceil(NP / m), a = new Float32Array(n), kk = new Float32Array(n), h2 = (PAS * m) ** 2; for (let i = 0; i < n; i++) { a[i] = x[Math.min(NP - 1, i * m)]; let s = 0, c = 0; for (let j = -m + 1; j < m; j++) { const q = i * m + j; if (q >= 0 && q < NP) { s += k[q] * (m - Math.abs(j)); c += m - Math.abs(j); } } kk[i] = s / c * h2; }
      const e = i => i < 1 || i > n - 2 ? 0 : a[i - 1] - 2 * a[i] + a[i + 1] + kk[i]; for (let it = 0; it < 900; it++) for (let q = 1; q < n - 1; q++) { const i = it & 1 ? n - 1 - q : q, g = e(i - 1) - 2 * e(i) + e(i + 1); a[i] = clamp(a[i] - g * .26 - a[i] * 2e-6 * h2, -LIM, LIM); }
      for (let i = 0; i < NP; i++) { const f = i / m, j = Math.min(n - 2, f | 0), t = Math.min(1, f - j); x[i] = a[j] + (a[j + 1] - a[j]) * t; } }
    for (let i = 0; i < NP; i++) { let s = 0, c = 0; for (let j = -3; j <= 3; j++) { const q = clamp(i + j, 0, NP - 1); s += x[q] * (4 - Math.abs(j)); c += 4 - Math.abs(j); } LN[i] = s / c; }
    for (let i = 1; i < NP - 1; i++) KL[i] = k[i] / (1 - k[i] * LN[i]) + (LN[i - 1] - 2 * LN[i] + LN[i + 1]) / (PAS * PAS); }
  const lp = (A, s) => { const f = clamp(s / PAS, 0, NP - 1.001), i = f | 0; return A[i] + (A[i + 1] - A[i]) * (f - i); }, linie = s => lp(LN, s), curbL = s => lp(KL, s);

  const latMax = (M, v) => M.prindere + M.apasare * v * v, fata = (M, v, p = 1) => Math.min(latMax(M, v) * .62, M.putere * p / Math.max(8, v)), contra = (M, v) => M.aer * v * v + .25;
  // cât de repede poate merge mașina M în fiecare punct al trasei
  const profil = (M, kp = null) => { const o = new Float32Array(NP), Kk = kp || KL; for (let i = 0; i < NP; i++) { const q = Math.abs(Kk[i]) - M.apasare; o[i] = q > 1e-5 ? Math.min(110, Math.sqrt(M.prindere / q)) : 110; }
    const rest = (v, i) => { const a = latMax(M, v), l = Math.min(.985, v * v * Math.abs(Kk[i]) / a); return a * Math.sqrt(1 - l * l); };
    for (let i = NP - 2; i >= 0; i--) { const v = o[i + 1]; o[i] = Math.min(o[i], Math.sqrt(v * v + 2 * PAS * (rest(v, i + 1) * .90 * Math.min(FR_MAX, M.frana) + contra(M, v)))); }
    o[0] = Math.min(o[0], 60); for (let i = 1; i < NP; i++) { const v = o[i - 1]; o[i] = Math.min(o[i], Math.sqrt(Math.max(64, v * v + 2 * PAS * (Math.min(fata(M, v), rest(v, i - 1)) - contra(M, v))))); } return o; };
  const timp = (o, a = START, b = FINISH) => { let t = 0; for (let s = a; s < b; s += PAS) t += PAS / lp(o, s); return t; };

  // pe exteriorul virajelor marginea e asfalt vopsit (ca în grafica.js): 1 = în dreapta, 2 = în stânga
  const MARG = new Uint8Array(N); { let i0 = -1, sm = 0; for (let s = 0; s < N; s++) { const on = Math.abs(K[s]) > .0028; if (on && i0 < 0) { i0 = s; sm = Math.sign(K[s]); } if (i0 >= 0 && (!on || Math.sign(K[s]) !== sm)) { for (let q = Math.max(0, i0 - 30); q <= Math.min(N - 1, s + 50); q++) MARG[q] |= sm < 0 ? 1 : 2; i0 = -1; } } }
  const larg = (s, x) => !!(MARG[clamp(s | 0, 0, N - 1)] & (x > 0 ? 1 : 2));

  // zonele de DRS: dreptele destul de lungi
  const DRS = []; { let i0 = -1; for (let s = 0; s < FINISH; s++) { const on = Math.abs(K[s]) < .0011; if (on && i0 < 0) i0 = s; if (i0 >= 0 && (!on || s === FINISH - 1)) { if (s - i0 >= V.drsMin) DRS.push([Math.max(i0 + 25, START + 130), s - 10]); i0 = -1; } } }
  const zonaDrs = s => DRS.findIndex(([a, b]) => s >= a && s <= b);

  function nou(seed, o = {}) { // o: { M (mașina ta), rival (mașina lor), nivel: 0 lejer ... 1 greu, loc: de pe ce loc pleci }
    const r = rnd(seed || 1), M = { ...BAZA, ...o.M }, MR = { ...BAZA, ...(o.rival || o.M) }, niv = o.nivel ?? .5, riv = [], loc0 = o.loc || NR + 1, pr = profil(MR), cate = NR;
    for (let i = 1; i <= cate; i++) { // i = 1 e cel mai aproape de tine
      const f = (i - 1) / (cate - 1), in0 = i <= loc0 - 1 ? 1 : 0, fata_ = in0 ? i : loc0 - 1 - i, s = START + (in0 ? 15 + (i - 1) * 15.5 : fata_ * 15.5 - 8) + (r() - .5) * 3, rit = .705 + .13 * niv + .10 * Math.pow(f, .9) + (r() - .5) * .01; // primul de dinaintea ta e cel mai lent, liderul cel mai rapid
      riv.push({ i, loc: NR + 1 - i, s, x: 0, xt: 0, v: 0, rit, curaj: r(), of: (r() - .5) * 1.1, banda: 0, tip: 'drept', faza: r() * 6.28, semn: 0, inchis: false, dir: 0, mutat: 0, lov: 0, in0, gres: 0, tg: 4 + r() * 20 }); }
    for (const a of riv) { a.x = clamp(linie(a.s) + (a.i % 2 ? 1.6 : -1.6), -5.4, 5.4); a.v = Math.min(58, lp(pr, a.s)) * (.4 + .6 * a.rit); }
    return { pilot: 1, M, MR, pr, prEu: profil(M), niv, t: 0, n: 0, s: START, x: clamp(linie(START), -3, 3), psi: 0, r: 0, vx: 0, v: o.v0 || 56, vol: 0, gaz: 0, fr: 0, aer: 0, inc: 0, E: Math.min(1, .6 + (M.plin || 0)), tinta: null, g: 1e9, lov: 0, riv, loc: loc0, loc0, dep: 0, perf: 0, lant: 0, lantT: 0, gata: false, tFin: 0, locFin: 0, ev: [],
      drs: false, drsZ: -1, drsOk: false, drsNr: 0, ers: false, boost: false, alunec: 0, lat: 0, lng: 0, iarba: false, iesiri: 0, curat: 1, vmax: 0, sect: [], ziduri: 0 };
  }

  // un pas: c = { vol: -1..1, gaz: 0..1, fr: 0..1, drs: apăsat acum, ers: ținut, aj: ajutoare }
  function pas(S, c) {
    S.ev.length = 0; S.n++; S.t = S.n * DT; const M = S.M, k = la(K, S.s), v = S.v; let vol = clamp(c.vol, -1, 1), gaz = clamp(c.gaz, 0, 1), fr = clamp(c.fr, 0, 1);
    if (S.gata) { fr = S.v > 52 ? .35 : 0; gaz = .35; vol = clamp((-S.psi * 2.2 - S.x * .03 + k * 20) * 1.5, -1, 1); }
    if (S.lov > .3) { gaz *= .3; }
    // ---- cine e în fața ta: aer mai subțire pe drepte, mai puțină apăsare în viraje
    let tin = null, gt = 1e9, gf = 1e9; for (const a of S.riv) { const g = a.s - S.s - LUNG; if (g > -1) { if (g < gf) gf = g; if (g < V.zona && g < gt && Math.abs(a.x - S.x) < 1.75) { tin = a; gt = g; } } }
    if (tin && !S.tinta) S.ev.push({ tip: 'prins' }); S.tinta = tin; S.g = gt; S.inc += ((tin ? 1 - clamp(gt / V.zona, 0, 1) : 0) - S.inc) * 5 * DT; S.aer += ((tin ? 1 : 0) * (1 - clamp(gt / V.zona, 0, 1) * .6) - S.aer) * 4 * DT;
    // ---- DRS: pe drepte, dacă ești la mai puțin de o secundă de cel din față; se închide singur la frână
    const z = zonaDrs(S.s); if (z !== S.drsZ) { S.drsZ = z; S.drsOk = z >= 0 && (gf < (V.drsSec + (M.drsSec || 0)) * v || c.drsLiber); if (z < 0) S.drs = false; else if (S.drsOk && !S.gata) S.ev.push({ tip: 'drs', z }); }
    if (!S.drsOk && z >= 0 && gf < (V.drsSec + (M.drsSec || 0)) * v * .9) { S.drsOk = true; if (!S.gata) S.ev.push({ tip: 'drs', z }); }
    if (c.drs && S.drsOk && z >= 0 && !S.drs && fr < .05 && S.lov <= 0) { S.drs = true; if (S.drsU !== z) { S.drsU = z; S.drsNr++; } S.ev.push({ tip: 'drsPornit' }); } if (S.drs && (fr > .08 || z < 0 || S.lov > 0)) { S.drs = false; S.ev.push({ tip: 'drsOprit' }); }
    // ---- bateria: se golește când o folosești, se umple la frânare și când ridici piciorul
    const vreaErs = !!c.ers && S.E > (S.ers ? 0 : .08) && gaz > .5 && S.lov <= 0 && !S.gata; if (vreaErs && !S.ers) S.ev.push({ tip: 'ers' }); S.ers = vreaErs; S.boost = S.ers;
    if (S.ers) { S.E = Math.max(0, S.E - DT / (V.ersTimp * M.baterie)); } else S.E = Math.min(1, S.E + DT * (.012 + fr * .125 * Math.min(1, v / 40) + (gaz < .1 && fr < .1 ? .035 : 0)) * (M.incarca || 1));
    // ---- cât ține cauciucul aici
    const ax = Math.abs(S.x), afara = ax > 8.55, asf = afara && larg(S.s, S.x), iarba = afara && !asf, vib = !afara && ax > LAT; S.iarba = iarba; S.larg = asf; S.vib = vib; if (iarba && !S.eraIarba) { S.iesiri++; S.curat = 0; S.ev.push({ tip: 'iarba' }); } S.eraIarba = iarba;
    const sup = iarba ? V.iarba * (1 + (M.iarbaB || 0) * .5) : asf ? .80 : vib ? V.vibr : 1, aer = M.apasare * (S.drs ? .78 : 1) * (1 - .10 * S.inc * (gt < 16 ? 1 : 0)), A = (M.prindere + aer * v * v) * sup;
    // ---- gaz și frână
    const cere = Math.abs(S.r) * v / A, liber = Math.sqrt(Math.max(.10, 1 - Math.min(1, cere) ** 2)); let acc = 0;
    if (fr > 0) acc = -fr * A * Math.max(.30, liber) * .97 * Math.min(FR_MAX, M.frana) * (c.abs === false ? 1 : V.abs);
    else if (gaz > 0) acc = gaz * Math.min(A * .62 * Math.max(.35, liber), (M.putere + (S.ers ? M.ers : 0)) / Math.max(8, v));
    const rez = (M.aer * (S.drs ? 1 - M.drs : 1) * (1 - M.trage * S.aer)) * v * v + .25 + (gaz < .05 && fr < .05 ? 2.2 : 0) + (iarba ? (3.5 + v * .13) * (1 - (M.iarbaB || 0)) : asf ? 1.6 + v * .045 : 0);
    // ---- volanul: la cursa întreagă cere puțin peste cât ține mașina; ce e peste alunecă și te încetinește
    S.vol += (vol - S.vol) * Math.min(1, DT * 16); const Ad = A * Math.sqrt(Math.max(.16, 1 - Math.min(1, Math.abs(acc) / A) ** 2 * .84)), rMax = Math.min(1.16 * A / Math.max(6, v), v / 7.5), e = S.vol; let rv = Math.sign(e) * (.55 * Math.abs(e) + .45 * e * e) * rMax * Math.min(1.1, M.virare); if (c.ajVol) rv += c.ajVol * (k * v - S.psi * 1.4 * Math.min(1, v / 30)) * (1 - Math.min(1, Math.abs(e) * .6));
    const ce = Math.abs(rv) * v, da = Ad; let al = 0; if (ce > da) { al = ce / da - 1; rv *= da / ce; } S.alunec += (Math.min(1, al * 2.2) - S.alunec) * 10 * DT; S.r += (rv - S.r) * Math.min(1, DT * 11 * Math.min(1.25, M.virare)); acc -= Math.min(1, al * 2) * 5.5;
    S.gaz = gaz; S.fr = fr; S.lng = acc - rez; S.lat = S.r * v;
    S.v = clamp(v + (acc - rez) * DT, 3, 112); if (S.v > S.vmax) S.vmax = S.v;
    const cp = Math.cos(S.psi), ds = S.v * cp / Math.max(.3, 1 - S.x * k); S.psi = clamp(S.psi + (S.r - k * ds) * DT, -1.1, 1.1); S.vx = S.v * Math.sin(S.psi); S.x += S.vx * DT; S.s += ds * DT;
    // zidul: te lovești cu cât vii mai pieziș
    const zid = larg(S.s, S.x) ? 13.4 : V.zid; if (Math.abs(S.x) > zid) { const d = Math.sign(S.x), im = Math.max(0, S.vx * d); S.x = d * zid; S.psi = -d * Math.min(.05, Math.abs(S.psi) * .25); if (im > 2.5) { S.v *= clamp(1 - im * .028, .35, 1); S.lov = Math.min(.9, .25 + im * .03); S.ziduri++; S.ev.push({ tip: 'zid', im, d }); } else S.v *= 1 - .35 * DT; S.r = 0; }
    if (S.lov > 0) S.lov -= DT; if (S.lantT > 0) { S.lantT -= DT; if (S.lantT <= 0) S.lant = 0; }
    rivali(S);
    let loc = 1; for (const a of S.riv) loc += a.s > S.s ? 1 : 0; if (!S.gata) S.loc = loc;
    const q = Math.floor((S.s - START) / (FINISH - START) * 3); if (q > S.sect.length && q <= 3) { S.sect.push(S.t); S.ev.push({ tip: 'sector', n: q, t: S.t }); }
    if (!S.gata && S.s >= FINISH) { S.gata = true; S.tFin = S.t; S.locFin = loc; S.ev.push({ tip: 'finish', loc }); let u = 0; for (const a of S.riv) if (a.tf > u) u = a.tf; S.lipsa = u ? S.t - u : 0; }
    return S;
  }

  // ---------- adversarii ----------
  function rivali(S) {
    const L = S.riv, ord = S._o || (S._o = L.slice()); ord.sort((a, b) => b.s - a.s);
    for (let j = 0; j < ord.length; j++) { const a = ord[j], k = la(K, a.s); const vp = lp(S.pr, a.s + a.v * .05); let vt = vp * (1 - (1 - a.rit) * clamp(1.25 - (vp - 42) * .016, .55, 1.25)) * (S.gata ? .8 : 1); // pierd mai mult în viraje decât pe drepte
      // mici greșeli: din când în când intră prea tare și iese larg
      a.tg -= DT; if (a.tg < 0) { a.tg = 9 + 22 * (1 - a.curaj) + 10 * ((a.faza * 7.3 + S.t) % 1); a.gres = Math.abs(k) > .004 ? .8 : 0; } if (a.gres > 0) { a.gres -= DT; vt *= .955; }
      // cine e înaintea lui: alt adversar sau tu
      let b = null, g = 1e9; for (let i = j - 1; i >= 0 && i > j - 4; i--) { const c = ord[i], e = c.s - a.s - LUNG; if (e < g && e > -LUNG && Math.abs(c.x - a.x) < 2.15) { g = e; b = c; } } const eu = S.s - a.s - LUNG; if (eu > -LUNG && eu < g && Math.abs(S.x - a.x) < 2.15) { g = eu; b = S; }
      let tx = linie(a.s + 7) + a.of; if (b && g < 15) { const dv = a.v - b.v; if (!a.parte || a.tp < S.t) { const spre = b.x > linie(a.s + 20) ? -1 : 1; a.parte = Math.abs(b.x + spre * 2.5) < 5.9 ? spre : -spre; a.tp = S.t + 1.6; } if (Math.abs(k) < .012 || dv > 3) tx = clamp(b.x + a.parte * 2.5, -5.9, 5.9); if (g < 6) vt = Math.min(vt, b.v + Math.max(-4, (g - 2.2) * 1.6)); }
      else if (a.tp < S.t) a.parte = 0;
      // lasă loc când ești lângă el
      const ds = a.s - S.s, dx = a.x - S.x; if (Math.abs(ds) < LUNG + 1.5) { const lip = 2.35 - Math.abs(dx); if (lip > 0) tx = a.x + Math.sign(dx || 1) * lip * 1.3; else if (Math.sign(tx - S.x) !== Math.sign(dx) || Math.abs(tx - S.x) < 2.35) tx = S.x + Math.sign(dx || 1) * 2.4; }
      for (let i = Math.max(0, j - 2); i < Math.min(ord.length, j + 3); i++) if (i !== j) { const c = ord[i], e = a.x - c.x; if (Math.abs(a.s - c.s) < LUNG + .8 && Math.abs(e) < 2.2) tx = a.x + (Math.sign(e) || (a.i > c.i ? 1 : -1)) * (2.3 - Math.abs(e)); }
      a.v += clamp(vt - a.v, -42 * DT, (fata(S.MR, a.v) - contra(S.MR, a.v) * .5) * DT); if (a.lov > 0) { a.lov -= DT; } a.v = Math.max(8, a.v);
      const vl = clamp(a.v * .10, 1.5, 6.2); a.vl = (a.vl || 0) + clamp(clamp((clamp(tx, -6.1, 6.1) - a.x) * 2.6, -vl, vl) - (a.vl || 0), -16 * DT, 16 * DT); a.x = clamp(a.x + a.vl * DT, -6.3, 6.3); a.s += a.v * DT / (1 - a.x * k); a.fr = vt < a.v - 1 ? 1 : 0;
      contact(S, a);
      const acum = a.s > S.s ? 1 : 0; if (!a.tf && a.s >= FINISH) a.tf = S.t; if (S.gata) { a.in0 = acum; continue; } if (a.in0 && !acum) { S.dep++; S.lant++; S.lantT = 4; S.ev.push({ tip: 'depasit', a, mil: Math.abs(S.x - a.x) < 2.12, lant: S.lant }); } else if (!a.in0 && acum) { S.dep--; S.ev.push({ tip: 'pierdut', a }); } a.in0 = acum; }
  }
  function contact(S, a) { const ds = a.s - S.s, dx = S.x - a.x, ax = Math.abs(dx); if (Math.abs(ds) >= LUNG || ax >= LAT_M) return;
    if (ax < 1.55 && Math.abs(ds) > LUNG * .6) { const rel = ds > 0 ? S.v - a.v : a.v - S.v; if (ds > 0) { S.s = a.s - LUNG - .05; const m = Math.max(0, rel); S.v = a.v - Math.min(4, m * .35) * (1 - (S.M.contactB || 0)); a.v += m * .3; if (m > 3 && S.lov <= 0) { S.lov = Math.min(.8, .2 + m * .035) * (1 - (S.M.contactB || 0)); a.lov = .5; S.lovituri = (S.lovituri || 0) + 1; S.curat = 0; S.ev.push({ tip: 'lovit', a, m }); } } else { a.s = S.s - LUNG - .05; const m = Math.max(0, rel); a.v = S.v - m * .3; S.v += m * .15; } return; }
    const d = Math.sign(dx) || 1, l = LAT_M + .02 - ax; a.x = clamp(a.x - d * l * .6, -6.4, 6.4); S.x += d * l * .4; S.psi += d * .006; a.vl = -d * 1.2; if (!(S.t - S.atins < .5)) { S.v *= .985; S.ev.push({ tip: 'atins', a, d }); } S.atins = S.t; }

  // pilotul de probă: urmărește trasa cu întârziere și greșeli de om. o = { ritm, intarz (s), er (m), seed, drs, ers }
  function robot(o = {}) { const r = rnd(o.seed || 5), coada = [], R = o.ritm || .97; let er = 0, te = 0, ev = 0, mu = 0, prof = null, mem = null; return S => { if (!prof || mem !== S.M) { prof = profil(S.M); mem = S.M; } coada.push([S.s, S.x, S.psi, S.v, S.r]); const q = coada.length > (o.intarz || .12) / DT ? coada.shift() : coada[0]; if (S.t > te) { te = S.t + .5 + r(); er = (r() - .5) * 2 * (o.er || .3); ev = (r() - .5) * 2 * (o.erV ?? .015); }
      const [s0, x0, psi, v, r0] = q, int = (o.intarz || .12), s = s0 + v * int, x = x0 + v * Math.sin(psi) * int; let b = null, g = 1e9; for (const a of S.riv) { const e = a.s - S.s - LUNG; if (e > -LUNG && e < g && Math.abs(a.x - S.x) < 2.3) { g = e; b = a; } }
      let dx = er; if (b && g < 20) { if (!S._p || S._tp < S.t) { S._p = b.x > linie(S.s + 30) ? -1 : 1; if (Math.abs(b.x + S._p * 2.6) > 6) S._p = -S._p; S._tp = S.t + 1.5; } dx = clamp(b.x + S._p * 2.6, -6.2, 6.2) - linie(s); } mu += (dx - mu) * .035;
      const e = x - linie(s) - mu, pl = (linie(s + 4) - linie(s - 4)) / 8, om = 2.1, ce = v * (curbL(s + v * .10) - (om * om * e / v + 1.9 * om * (psi - pl)) / v), A = latMax(S.M, v), rM = Math.min(1.16 * A / Math.max(6, v), v / 7.5), y = Math.abs(ce) / rM, vol = Math.sign(ce) * Math.min(1, (-.55 + Math.sqrt(.3025 + 1.8 * y)) / .9); let vt = lp(prof, s + v * .06) * (R + ev); if (b && g < 7) vt = Math.min(vt, b.v + g * 1.2); const dv = vt - v, z = zonaDrs(S.s);
      return { vol, gaz: dv > -.3 ? clamp(.4 + dv * .5, 0, 1) : 0, fr: dv < -1 ? clamp(-dv * .22, 0, 1) : 0, drs: o.drs !== false && z >= 0 && S.drsOk && S.s < DRS[z][1] - 60, ers: o.ers !== false && S.E > .05 && Math.abs(curbL(S.s)) < .004 && v > 35 }; }; }

  // treapta de viteză și cât de turat e motorul (0..1), după viteza maximă a mașinii
  const TREPTE = [0, 15, 24, 34, 45, 57, 69, 81, 130], treapta = (v, M = BAZA) => { const q = v / (Math.cbrt(M.putere / M.aer) / 92.3); let g = 1; while (g < 8 && q > TREPTE[g]) g++; const a = TREPTE[g - 1] * .78, b = g === 8 ? 97 : TREPTE[g]; return [g, clamp((q - a) / (b - a), 0, 1)]; };
  G.UTP = { larg, treapta, BAZA, V, PAS, NP, LN, KL, linie, curbL, profil, timp, lp, latMax, fata, contra, DRS, zonaDrs, nou, pas, robot };
  if (typeof module !== 'undefined') module.exports = G.UTP;
})(typeof window !== 'undefined' ? window : globalThis);
