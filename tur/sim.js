// Ultimul tur: regulile jocului, fără grafică. Pași ficși, aceeași sămânță = aceeași cursă,
// deci se poate proba cu roboți și, mai târziu, reface pe server.
(function (G) {
  const DT = 1 / 60, LAT = 7, LUNG = 5.4, LAT_M = 1.95, NR = 19;
  // toate valorile de reglat stau aici
  const P = { ritm: 2.5, v0: 62.5, dv: 7.5, ref0: 77.4, ref: 87 };
  const V = {
    baza: 72, aer: 5, boost: 16, acc: 15, accBoost: 34, frana: 26, colt: .17, iarba: 44,
    zona: 30, departe: 95, trage: 1, pierde: .84, intra: 1.45, iese: 1.9, incMin: .30, incMax: 2.1, perfect: 5, bine: 11,
    energie: 1.75, energieMax: 3.2, mili: 3.05, miliE: .35, k: 120, c: 20,
  };
  // pista: [lungime, 1/rază] (+ = dreapta)
  const SEG = [[420, 0], [160, 1 / 180], [120, 0], [140, -1 / 130], [60, 0], [150, 1 / 120], [260, 0], [200, 1 / 160], [100, 0], [180, -1 / 140], [120, 1 / 150], [380, 0], [160, -1 / 120], [80, 0], [170, -1 / 170], [200, 0], [140, 1 / 130], [140, -1 / 130], [120, 1 / 150], [600, 0], [500, 0]];
  const START = 60, N = SEG.reduce((a, s) => a + s[0], 0), FINISH = N - 560;
  const K = new Float32Array(N + 1), X = new Float32Array(N + 1), Z = new Float32Array(N + 1), Y = new Float32Array(N + 1), H = new Float32Array(N + 1);
  { const b = new Float32Array(N + 1); let i = 0; for (const [l, k] of SEG) for (let j = 0; j < l; j++) b[i++] = k;
    const R = 28; for (let n = 0; n <= N; n++) { let s = 0; for (let j = -R; j <= R; j++) s += b[Math.max(0, Math.min(N, n + j))]; K[n] = s / (2 * R + 1); }
    let h = 0, x = 0, z = 0; for (let n = 0; n <= N; n++) { X[n] = x; Z[n] = z; H[n] = h; Y[n] = 5 * Math.sin(n / 310) + 2.6 * Math.sin(n / 170 + 1); h -= K[n]; x += Math.sin(h); z += Math.cos(h); } }
  const la = (A, s) => { s = Math.max(0, Math.min(N - 1.001, s)); const i = s | 0; return A[i] + (A[i + 1] - A[i]) * (s - i); };
  const rnd = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function nou(seed) {
    const r = rnd(seed || 1), riv = [];
    for (let i = 1; i <= NR; i++) {
      // i = 1 e cel mai aproape de tine (locul 19), i = 19 e liderul
      const f = (i - 1) / (NR - 1), t = 2.2 + i * P.ritm, v = P.v0 + P.dv * Math.pow(f, .85) + (r() - .5) * .8;
      // ref = viteza medie a unui jucător bun: liderul e ajuns abia spre final
      const gap = (P.ref0 + (P.ref - P.ref0) * f - v) * t;
      // primii trei merg drept (înveți), apoi apar cei care închid și cei care se plimbă
      const p = r(), tip = i <= 3 ? 'drept' : i === NR ? 'inchide' : p < .30 + f * .25 ? 'inchide' : p < .62 + f * .2 ? 'plimba' : 'drept';
      const banda = i === 1 ? 0 : [-3.6, 0, 3.6][(r() * 3) | 0] + (r() - .5) * 1.2;
      riv.push({ i, loc: NR + 1 - i, s: gap, x: banda, xt: banda, vb: v, v, tip, faza: r() * 6.28, semn: 0, inchis: false, dir: 0, mutat: 0, lov: 0, in0: 1 });
    }
    riv.sort((a, b) => a.s - b.s);
    for (let i = 1; i < riv.length; i++) { const d = riv[i - 1].s + 9 - riv[i].s; if (d > 0) riv[i].s += d; if (Math.abs(riv[i].x - riv[i - 1].x) < 2.4 && riv[i].s - riv[i - 1].s < 13) { riv[i].x = riv[i].xt = riv[i - 1].x > 0 ? riv[i - 1].x - 3.7 : riv[i - 1].x + 3.7; } }
    riv.forEach(a => { a.banda = a.x; a.s += START; });
    return { t: 0, n: 0, s: START, x: 0, vx: 0, v: 66, aer: 0, inc: 0, E: 0, tinta: null, lov: 0, riv, loc: NR + 1, dep: 0, perf: 0, lant: 0, lantT: 0, gata: false, tFin: 0, locFin: 0, ev: [] };
  }

  // un pas: tx = unde ține degetul mașina pe lățimea pistei
  function pas(S, tx) {
    S.ev.length = 0; S.n++; S.t = S.n * DT;
    tx = clamp(tx, -LAT - 2.5, LAT + 2.5);
    const k = la(K, S.s), ki = Math.min(1, Math.abs(k) * 120);
    S.vx += (V.k * (tx - S.x) - V.c * S.vx) * DT; S.vx = clamp(S.vx, -17, 17); if (S.lov > .25) S.vx *= .9; S.x += S.vx * DT;
    // ---- aspirația
    let tin = null, gt = 1e9;
    for (const a of S.riv) { const g = a.s - S.s - LUNG; if (g > -.5 && g < V.zona && g < gt && Math.abs(a.x - S.x) < (S.tinta === a ? V.iese : V.intra)) { tin = a; gt = g; } }
    if (S.tinta && tin !== S.tinta) {
      const a = S.tinta, g = a.s - S.s - LUNG;
      if (S.inc > .12 && S.lov <= 0) {
        const nota = g < V.perfect && g > -2 ? 2 : g < V.bine ? 1 : 0;
        if (nota === 2) S.perf++;
        S.E = Math.min(V.energieMax, S.E + S.inc * V.energie * [.7, 1, 1.35][nota]);
        S.ev.push({ tip: 'iesire', nota, inc: S.inc });
      }
      S.inc = 0;
    }
    if (tin && tin !== S.tinta) S.ev.push({ tip: 'prins' });
    S.tinta = tin; S.g = gt;
    if (tin && S.lov <= 0) { const q = 1 - clamp(gt / V.zona, 0, 1), i0 = S.inc; S.inc = Math.min(1, S.inc + (V.incMin + V.incMax * q * q * q) * DT); if (i0 < 1 && S.inc >= 1) S.ev.push({ tip: 'plin' }); }
    // aliniat de departe: aerul te trage spre el, dar încă nu încarcă (așa revii după o greșeală)
    let dep = 0; if (!tin) for (const a of S.riv) { const g = a.s - S.s - LUNG; if (g > 0 && g < V.departe && Math.abs(a.x - S.x) < 2.2) { dep = 1; break; } }
    S.trage = dep; S.aer += ((tin ? 1 : dep * V.trage) - S.aer) * 4 * DT;
    // ---- viteza
    const iarba = Math.abs(S.x) > LAT + .4, boost = S.E > 0 && S.lov <= 0;
    let vt = V.baza * (1 - V.colt * ki) + V.aer * S.aer + (boost ? V.boost : 0); if (iarba) vt = Math.min(vt, V.iarba); if (S.gata) vt = 61;
    S.iarba = iarba; S.boost = boost; if (boost) S.E = Math.max(0, S.E - DT);
    S.v += clamp(vt - S.v, -V.frana * (iarba ? 1.3 : 1) * DT, (boost ? V.accBoost : V.acc) * DT);
    S.s += S.v * DT / (1 - S.x * k); if (S.lov > 0) S.lov -= DT;
    if (S.lantT > 0) { S.lantT -= DT; if (S.lantT <= 0) S.lant = 0; }
    // ---- adversarii
    for (const a of S.riv) {
      const ka = la(K, a.s), g = S.s - a.s, sp = -g - LUNG, dx = S.x - a.x; // sp = spațiul până la bara lui
      a.v += clamp(a.vb * (1 - V.colt * .9 * Math.min(1, Math.abs(ka) * 120)) + (S.gata ? -10 : 0) - a.v, -24 * DT, 9 * DT);
      if (a.lov > 0) { a.lov -= DT; a.v += 10 * DT; }
      a.s += a.v * DT / (1 - a.x * ka);
      if (a.tip === 'plimba') a.xt = clamp(a.banda + 2.3 * Math.sin(S.t * 1.15 + a.faza), -5.6, 5.6);
      if (a.tip === 'inchide' && !a.inchis && sp > 2 && sp < 17 && Math.abs(dx) < 4.6) {
        // semnalizează (lumina clipește), apoi se mută o singură dată spre partea pe care vii
        if (!a.semn) { a.semn = S.t; a.dir = 0; S.ev.push({ tip: 'semnal', a }); }
      }
      if (a.semn && !a.inchis) { if (Math.abs(dx) > .7) a.dir = Math.sign(dx); if (sp < 3) { a.inchis = true; } else if (S.t - a.semn > .45 && a.dir) { a.inchis = true; a.mutat = a.dir; a.xt = clamp(a.x + a.dir * 3, -5.4, 5.4); } else if (S.t - a.semn > 1.6) { a.inchis = true; } }
      const vl = a.tip === 'plimba' ? 3.2 : 6.5; a.x += clamp(a.xt - a.x, -vl * DT, vl * DT);
      // contact
      const ds = a.s - S.s, ax = S.x - a.x;
      if (Math.abs(ds) < LUNG && Math.abs(ax) < LAT_M && S.lov <= 0) {
        if (ds > LUNG * .62 && Math.abs(ax) < 1.72) { // în spatele lui, în plin
          S.v = a.v * V.pierde; S.s = a.s - LUNG - .2; S.inc = 0; S.E = 0; S.tinta = null; S.lant = 0; S.lov = .75; a.lov = .5; S.lovituri = (S.lovituri || 0) + 1; S.ev.push({ tip: 'lovit', a });
        } else { const d = Math.sign(ax) || 1; // roată la roată: vă împingeți unul pe altul; pierzi puțin o singură dată, nu la fiecare pas
          const lipsa = LAT_M + .02 - Math.abs(ax), a0 = a.x; a.x = clamp(a.x - d * lipsa * .6, -6, 6); S.x += d * (lipsa - Math.abs(a.x - a0)); S.vx = d * Math.max(0, S.vx * d); a.xt = clamp(a.x, -5.6, 5.6);
          if (!(S.t - S.atins < .45)) { S.v *= .97; S.ev.push({ tip: 'atins', a, d }); } S.atins = S.t; }
      }
      const acum = a.s > S.s ? 1 : 0;
      if (a.in0 && !acum) { S.dep++; S.lant++; S.lantT = 3.2; const mil = Math.abs(S.x - a.x) < V.mili; if (mil && S.lov <= 0) S.E = Math.min(V.energieMax, S.E + V.miliE); S.ev.push({ tip: 'depasit', a, mil, lant: S.lant }); }
      else if (!a.in0 && acum) { S.dep--; S.ev.push({ tip: 'pierdut', a }); }
      a.in0 = acum;
    }
    let loc = 1; for (const a of S.riv) loc += a.s > S.s ? 1 : 0;
    if (!S.gata) S.loc = loc;
    if (!S.gata && S.s >= FINISH) { S.gata = true; S.tFin = S.t; S.locFin = loc; S.E = 0; S.ev.push({ tip: 'finish', loc }); }
    return S;
  }

  // robotul de probă: iese = la câți metri iese din spate, er = cât greșește cu degetul, lene = cât de târziu vede
  function robot(o) {
    const r = rnd(o.seed || 7); let tx = 0, urm = 0, oc = null, lat = 0, prag = o.iese;
    return S => {
      if (S.t < urm) return tx; urm = S.t + o.lene;
      let c = null, g = 1e9; for (const a of S.riv) { const d = a.s - S.s - LUNG; if (d > -LUNG && d < g) { g = d; c = a; } }
      if (!c || g > 60) return tx = clamp(tx, -5, 5);
      if (oc !== c) { oc = c; lat = 0; prag = Math.max(.8, o.iese + (r() - .5) * 2 * o.er * 2.2); }
      if (!lat && g < prag + (S.v - c.v) * .12) {
        // partea mai liberă
        const scor = d => { const x = c.x + d * 3; if (Math.abs(x) > 6.6) return -99; let q = 7 - Math.abs(x) * .25; for (const a of S.riv) { const e = a.s - S.s; if (a !== c && e > -6 && e < 34 && Math.abs(a.x - x) < 2.5) q -= 6; } if (c.dir === d) q -= 3; return q; };
        lat = scor(1) + (r() - .5) * .2 > scor(-1) ? 1 : -1;
      }
      // a închis partea mea: schimb (fenta)
      if (lat && c.mutat === lat && g > (o.fenta ?? 3)) { const x = c.x - lat * 3; if (Math.abs(x) < 6.6) lat = -lat; }
      tx = lat ? clamp(c.x + lat * (2.75 + o.er * r()), -6.9, 6.9) : o.fara ? tx : c.x + (r() - .5) * o.er;
      return tx;
    };
  }
  G.UT = { P, DT, LAT, LUNG, NR, V, N, START, FINISH, K, X, Y, Z, H, la, rnd, clamp, nou, pas, robot };
  if (typeof module !== 'undefined') module.exports = G.UT;
})(typeof window !== 'undefined' ? window : globalThis);
