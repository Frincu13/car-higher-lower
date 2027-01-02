// Monopostul, construit din secțiuni (formă proprie, după liniile mașinii FRQ). Înainte = +z, stânga = +x, în metri.
// Același cod rulează și în node (coace-ao.cjs), ca umbrele coapte să se potrivească vârf cu vârf.
(function (G) {
  const T = G.THREE || require('./vendor/three-0.128.0.min.js');
  const FATA = 1.72, SPATE = -1.62, RF = .35, RS = .36;
  // material: [culoare, luciu, metal, vopsea (0 deloc, .5 accent, 1 principală), lumină proprie]
  const MAT = { v: ['#ffffff', .95, 0, 1, 0], a: ['#ffffff', .95, 0, .5, 0], c: ['#101116', .5, 0, 0, 0], n: ['#050506', .1, 0, 0, 0], g: ['#131316', .24, 0, 0, 0], m: ['#8f949e', .7, 1, 0, 0], k: ['#22242b', .75, .35, 0, 0], h: ['#f2f2f4', .9, 0, 0, 0], z: ['#0a0c14', 1, .5, 0, 0], l: ['#ff1426', .3, 0, 0, 1] };
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

  const plasa = (MAT_ = MAT) => {
    const p = [], q = [], c = [], m = [], ix = []; const cul = {};
    const baga = (pp, ii, mat, nn) => { // pp = puncte, ii = triunghiuri, normale netede în interiorul piesei
      const b = p.length / 3, M = MAT_[mat], k = cul[mat] || (cul[mat] = new T.Color(M[0]).convertSRGBToLinear()), n = nn || new Float32Array(pp.length);
      if (!nn) { for (let i = 0; i < ii.length; i += 3) { const [A, B, C] = [ii[i] * 3, ii[i + 1] * 3, ii[i + 2] * 3], ux = pp[B] - pp[A], uy = pp[B + 1] - pp[A + 1], uz = pp[B + 2] - pp[A + 2], vx = pp[C] - pp[A], vy = pp[C + 1] - pp[A + 1], vz = pp[C + 2] - pp[A + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [A, B, C]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; } } }
      for (let i = 0; i < pp.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; p.push(pp[i], pp[i + 1], pp[i + 2]); q.push(n[i] / l, n[i + 1] / l, n[i + 2] / l); c.push(k.r, k.g, k.b); m.push(M[1], M[2], M[3], M[4]); }
      for (const i of ii) ix.push(i + b);
    };
    // inele de puncte legate între ele; capetele se închid cu alt material dacă vrei (guri de aer)
    const lofta = (R, mat, c0, c1) => {
      const P = R[0].length, pp = [], ii = []; for (const r of R) for (const v of r) pp.push(...v);
      for (let s = 0; s < R.length - 1; s++) for (let i = 0; i < P; i++) { const a = s * P + i, b = s * P + (i + 1) % P; ii.push(a, b, a + P, b, b + P, a + P); }
      // sensul fețelor: volumul trebuie să iasă pozitiv
      const mid = r => r.reduce((a, v) => [a[0] + v[0] / P, a[1] + v[1] / P, a[2] + v[2] / P], [0, 0, 0]), cap = (r, inv) => { const o = [...mid(r)]; for (const v of r) o.push(...v); const t = []; for (let i = 0; i < P; i++) inv ? t.push(0, 1 + (i + 1) % P, 1 + i) : t.push(0, 1 + i, 1 + (i + 1) % P); return [o, t]; };
      let vol = 0; const adun = (o, t) => { for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3]; vol += o[A] * (o[B + 1] * o[C + 2] - o[B + 2] * o[C + 1]) + o[A + 1] * (o[B + 2] * o[C] - o[B] * o[C + 2]) + o[A + 2] * (o[B] * o[C + 1] - o[B + 1] * o[C]); } };
      const k0 = cap(R[0], true), k1 = cap(R[R.length - 1], false); adun(pp, ii); adun(...k0); adun(...k1); const inv = vol < 0, f = t => { if (inv) for (let i = 0; i < t.length; i += 3) { const x = t[i + 1]; t[i + 1] = t[i + 2]; t[i + 2] = x; } return t; };
      baga(pp, f(ii), mat); baga(k0[0], f(k0[1]), c0 || mat); baga(k1[0], f(k1[1]), c1 || mat);
    };
    const geo = (g, mat, M) => { if (M) g.applyMatrix4(M); const n = g.attributes.normal.array, i = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, k) => k); baga(Array.from(g.attributes.position.array), i, mat, Float32Array.from(n)); };
    const gata = ao => {
      const g = new T.BufferGeometry(), n = p.length / 3, u8 = (a, s) => new T.BufferAttribute(Uint8Array.from(a, v => Math.round(Math.max(0, Math.min(1, v)) * 255)), s, true);
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('aM', u8(m, 4));
      g.setAttribute('aO', new T.BufferAttribute(ao && ao.length === n ? ao : new Uint8Array(n).fill(255), 1, true)); g.setIndex(ix); return g;
    };
    return { lofta, geo, gata };
  };

  // caroserie: chei [z, jumătate de lățime, jos, mijloc, sus, colțuri sus, colțuri jos, cx]
  const inele = (K, nz, np) => {
    const R = [], n = K.length - 1; for (let i = 0; i <= nz; i++) { const u = i / nz * n, a = Math.min(n - 1, u | 0), t = u - a, v = j => cr((K[a - 1] || K[a])[j] || 0, K[a][j] || 0, K[a + 1][j] || 0, (K[a + 2] || K[a + 1])[j] || 0, t), [z, w, b, m, s, et, eb, cx] = [0, 1, 2, 3, 4, 5, 6, 7].map(v), r = [];
      for (let k = 0; k < np; k++) { const g = k / np * Math.PI * 2, co = Math.cos(g), si = Math.sin(g), f = 2 / (si > 0 ? et : eb); r.push([cx + w * Math.sign(co) * Math.abs(co) ** f, m + (si > 0 ? s - m : m - b) * Math.sign(si) * Math.abs(si) ** f, z]); } R.push(r); } return R;
  };
  // aripă: f(x de la -1 la 1) = [x, y, z muchia din față, coarda, înclinarea, grosimea]
  const profil = (f, ns, np) => { const R = []; for (let i = 0; i <= ns; i++) { const [x, y, z, c, p, g] = f(i / ns * 2 - 1), r = []; for (let k = 0; k < np; k++) { const a = k / np * Math.PI * 2, t = .5 * (1 - Math.cos(a)), h = g * Math.sin(a) * (1.25 - t * .8) - c * .32 * t * (1 - t), d = c * t; r.push([x, y + Math.sin(p) * d + Math.cos(p) * h, z - Math.cos(p) * d + Math.sin(p) * h]); } R.push(r); } return R; };
  // foaie subțire: f(u, v) = punct
  const foaie = (f, nu, nv, g) => { const R = []; for (let i = 0; i <= nu; i++) { const r = [], b = []; for (let j = 0; j <= nv; j++) { const a = f(i / nu, j / nv); r.push(a); b.unshift([a[0] - g[0], a[1] - g[1], a[2] - g[2]]); } R.push([...r, ...b]); } return R; };

  function corp(q, ao) { // q = 1 mașina ta, .5 adversarii
    const P = plasa(), n = (a, m = 3) => Math.max(m, Math.round(a * q)), par = a => { const v = n(a, 6); return v + (v & 1); }, D = [-1, 1];
    // nas și cabină
    P.lofta(inele([[2.7, .035, .19, .212, .235, 2, 2], [2.63, .095, .165, .212, .262, 2.2, 2.2], [2.38, .14, .165, .237, .33, 2.6, 2.4], [2, .162, .19, .30, .41, 2.8, 2.4], [1.6, .19, .215, .365, .492, 2.9, 2.4], [1.2, .235, .215, .40, .568, 2.9, 2.4], [.85, .285, .18, .42, .626, 2.8, 2.4], [.5, .325, .14, .43, .655, 2.8, 2.4], [.1, .335, .11, .43, .665, 2.9, 2.4], [-.4, .32, .10, .44, .70, 2.6, 2.4], [-.9, .24, .10, .42, .70, 2.4, 2.4], [-1.5, .15, .12, .36, .58, 2.2, 2.2]], n(44, 20), par(30)), 'v');
    // capota motorului, cu priza de aer și țeava
    P.lofta(inele([[-.2, .105, .76, .865, .955, 2.4, 2.2], [-.28, .135, .66, .85, .99, 2.4, 2], [-.5, .175, .52, .78, 1.005, 2.2, 2], [-.8, .21, .4, .68, .97, 1.9, 2], [-1.2, .212, .3, .56, .88, 1.75, 2], [-1.6, .18, .25, .47, .75, 1.75, 2], [-2, .12, .25, .40, .605, 1.9, 2], [-2.32, .075, .28, .37, .48, 2, 2]], n(34, 16), par(26)), 'v', 'n', 'n');
    for (const d of D) {
      // pontoane laterale, scobite jos și coborâte spre spate
      P.lofta(inele([[.66, .155, .41, .50, .60, 3.2, 3, d * .49], [.58, .19, .37, .50, .628, 3, 2.6, d * .5], [.3, .225, .29, .49, .648, 2.8, 1.9, d * .515], [-.1, .24, .22, .46, .642, 2.6, 1.7, d * .51], [-.5, .235, .17, .41, .597, 2.4, 1.7, d * .48], [-.9, .205, .14, .35, .515, 2.3, 1.8, d * .42], [-1.3, .16, .13, .28, .42, 2.2, 2, d * .34], [-1.7, .10, .13, .225, .325, 2.2, 2, d * .25], [-2, .05, .14, .2, .25, 2, 2, d * .19]], n(34, 15), par(26)), 'v', 'n');
      // fantele de răcire
      if (q > .7) for (let i = 0; i < 6; i++) P.geo(new T.BoxGeometry(.17 - i * .008, .012, .022), 'n', M(d * (.47 - i * .016), .607 - i * .026 - i * i * .0012, -.5 - i * .075, .24));
      // oglinzi
      P.geo(new T.SphereGeometry(1, n(12, 8), n(8, 6)), 'v', M(d * .6, .775, .64, 0, d * .12, 0, .1, .042, .05)); P.geo(new T.BoxGeometry(.15, .05, .01), 'z', M(d * .6, .775, .595, 0, d * .12, 0)); P.geo(...bara([d * .36, .63, .56], [d * .54, .76, .63], .01), 'c');
      // marginea podelei, linia roșie
      P.lofta(inele([[.72, .014, .1, .114, .128, 2, 2, d * .6], [.4, .016, .1, .116, .132, 2, 2, d * .735], [-.2, .016, .1, .116, .132, 2, 2, d * .768], [-.7, .016, .1, .116, .132, 2, 2, d * .735], [-1.06, .014, .1, .114, .128, 2, 2, d * .64]], n(18, 9), 6), 'a');
      for (let i = 0; i < (q > .7 ? 3 : 1); i++) P.lofta(foaie((u, v) => [d * (.36 + i * .11 + .10 * u * u), .08 + v * (.24 - i * .03) * (1 - .35 * u), 1.02 - i * .07 - .42 * u], n(7), 3, [d * .012, 0, 0]), 'c');
      // capetele aripii din față
      P.lofta(foaie((u, v) => [d * (.962 + .035 * v * v + .02 * u), .055 + v * (.2 + .09 * u), 2.69 - .07 * v - u * (.62 - .07 * v)], n(9, 4), n(6), [d * .012, 0, 0]), 'a');
      // capetele aripii din spate
      P.lofta(foaie((u, v) => [d * (.752 - .14 * (1 - v) ** 2.4 - .03 * v ** 9), .36 + v * .85, -2.02 - .3 * (1 - v) ** 1.5 - u * (.5 - .22 * (1 - v))], n(8, 4), n(14, 7), [d * .016, 0, 0]), 'a');
      P.geo(new T.BoxGeometry(.022, .3, .014), 'l', M(d * .742, .9, -2.528));
      P.geo(...bara([d * .1, .5, -2.02], [d * .1, .9, -2.16], .014), 'c');
      // brațele suspensiei
      const nr = q > .7 ? 6 : 4; for (const [z, x1, h] of [[FATA, .7, .34], [SPATE, .62, .36]]) for (const [dy, dz] of [[.13, -.24], [.13, .2], [-.12, -.26], [-.12, .26]]) P.geo(...bara([d * .17, h + dy, z + dz], [d * x1, h + dy * .85, z + dz * .12], .017, nr), 'c'); P.geo(...bara([d * .17, .22, FATA + .02], [d * .66, .46, FATA], .014, nr), 'c'); P.geo(...bara([0, .36, SPATE], [d * .66, .36, SPATE], .026, nr), 'c');
      // aripioarele de peste roțile din față
      P.lofta(foaie((u, v) => { const a = .5 + u * 1.35, r = .405 + .035 * u; return [d * (.63 + .07 * v), .35 + Math.sin(a) * r * (1 - .05 * v), FATA - Math.cos(a) * r]; }, n(10, 5), 2, [0, .012, 0]), 'c');
    }
    // podeaua și difuzorul
    { const R = []; for (let i = 0, k = n(20, 9); i <= k; i++) { const z = 1.02 - 2.62 * i / k, t = (1.02 - z) / 2.62, w = .3 + .47 * Math.sin(Math.min(1, t * 2.6) * Math.PI / 2) - .27 * Math.max(0, (t - .6) / .4) ** 1.3, a = [], b = []; for (let j = 0; j <= 8; j++) { const x = (j / 8 * 2 - 1) * w, y = .07 + .05 * Math.abs(j / 4 - 1) ** 7; a.push([x, y + .022, z]); b.unshift([x, y, z]); } R.push([...a, ...b]); } P.lofta(R, 'c'); }
    P.lofta(foaie((u, v) => [(v * 2 - 1) * (.5 - .03 * u), .085 + .25 * u ** 1.5 + .03 * (1 - (v * 2 - 1) ** 2) * u, -1.52 - .88 * u], n(9, 5), 6, [0, -.016, 0]), 'c');
    for (const x of [-.47, -.24, 0, .24, .47]) P.lofta(foaie((u, v) => [x, .05 + v * (.03 + .24 * u ** 1.5), -1.56 - .84 * u], n(6, 4), 2, [.01, 0, 0]), 'c');
    // aripa din față: patru elemente
    [[2.7, .085, .25, .04, 'v'], [2.48, .118, .16, .26, 'v'], [2.355, .168, .135, .46, 'a'], [2.255, .232, .11, .6, 'v']].slice(0, q > .7 ? 4 : 3).forEach(([z, y, c, p, m], i) => P.lofta(profil(s => { const a = Math.abs(s); return [s * .955, y + .05 * a ** 4 + (i > 1 ? .018 * Math.sin(a * 3.1) : 0), z - .1 * a * a, c * (1 - .16 * a), p * (1 - .28 * a), .011]; }, n(22, 10), n(12, 8)), m));
    // aripa din spate: planul mare și clapeta aproape verticală, unde stă numele
    P.lofta(profil(s => [s * .745, .868 + .05 * Math.abs(s) ** 7, -2.06, .31, .17, .017], n(20, 8), n(14, 8)), 'v');
    P.lofta(profil(s => [s * .745, .945 + .03 * Math.abs(s) ** 7, -2.36, .285, 1.22, .014], n(20, 8), n(14, 8)), 'v');
    for (const [y, z] of [[.5, -2.16], [.565, -2.25]]) P.lofta(profil(s => [s * .64, y + .03 * s * s, z, .15, .5, .01], n(10, 5), n(10, 6)), 'c');
    // țeava, structura din spate, lumina de ploaie
    P.geo(new T.CylinderGeometry(.052, .06, .24, n(14, 8), 1, true), 'm', M(0, .47, -2.36, Math.PI / 2)); P.geo(new T.CylinderGeometry(.044, .05, .2, n(14, 8), 1, false), 'n', M(0, .47, -2.35, Math.PI / 2));
    P.geo(new T.BoxGeometry(.11, .1, .44), 'c', M(0, .33, -2.28)); P.geo(new T.BoxGeometry(.1, .12, .02), 'l', M(0, .345, -2.51));
    // cabina: gaura, gulerul, casca, halo, camera
    P.geo(new T.SphereGeometry(1, n(22, 10), n(10, 6)), 'n', M(0, .655, .2, 0, 0, 0, .225, .034, .46));
    P.geo(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.2832; return new T.Vector3(Math.cos(a) * .24, .672 + .03 * Math.max(0, -Math.sin(a)), .18 + Math.sin(a) * .48); }), true), n(36, 16), .026, n(8, 5), true), 'v');
    P.geo(new T.SphereGeometry(.15, n(24, 12), n(18, 9)), 'h', M(0, .765, .06, 0, 0, 0, .95, 1, 1.1)); P.geo(new T.SphereGeometry(.154, n(22, 10), 6, Math.PI * .02, Math.PI * .96, 1.22, .48), 'z', M(0, .768, .07, 0, 0, 0, .95, 1, 1.1)); P.geo(new T.SphereGeometry(.1525, n(20, 10), 5, 0, 6.2832, .12, .36), 'a', M(0, .765, .06, 0, 0, 0, .95, 1, 1.1));
    P.geo(new T.TubeGeometry(new T.CatmullRomCurve3([[-.27, .72, -.34], [-.3, .85, -.12], [-.285, .895, .14], [-.19, .912, .44], [0, .915, .6], [.19, .912, .44], [.285, .895, .14], [.3, .85, -.12], [.27, .72, -.34]].map(a => new T.Vector3(...a))), n(40, 16), .031, n(10, 5)), 'k'); P.geo(...bara([0, .905, .6], [0, .645, .86], .022, n(8, 5)), 'k');
    P.geo(new T.BoxGeometry(.045, .05, .17), 'a', M(0, 1.035, -.46)); if (q > .7) { P.geo(...bara([0, .64, 1.05], [0, .76, 1.02], .005, 5), 'c'); P.geo(new T.BoxGeometry(.07, .03, .05), 'k', M(0, .68, .74)); }
    return P.gata(ao);
  }
  function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz)); }
  // [geometrie, material, matrice] gata de dat lui geo, cu materialul pus la locul lui de cine cheamă
  function bara(a, b, r, n = 6) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r, r, d.length(), n); g.applyMatrix4(new T.Matrix4().compose(A.add(B).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1))); return [g]; }

  function roata(r, w, q) {
    const P = plasa(), rz = M(0, 0, 0, 0, 0, Math.PI / 2), h = w / 2, seg = Math.round(40 * q), str = (pts, m) => P.geo(new T.LatheGeometry(pts.map(a => new T.Vector2(...a)), seg), m, rz);
    str([[r * .66, -h + .015], [r * .69, -h], [r * .82, -h - .003], [r * .925, -h + .012], [r * .975, -h + .04], [r, -h + .085], [r, h - .085], [r * .975, h - .04], [r * .925, h - .012], [r * .82, h + .003], [r * .69, h], [r * .66, h - .015]], 'g');
    for (const d of D2) { const y = a => d > 0 ? a.slice().reverse() : a.map(([u, v]) => [u, -v]), e = h + .0055; str(y([[r * .775, e - .002], [r * .79, e], [r * .83, e], [r * .845, e - .002]]), 'a'); str(y([[.001, h - .03], [.035, h - .028], [.05, h - .05], [r * .42, h - .062], [r * .6, h - .038], [r * .655, h - .012], [r * .675, h - .006]]), 'k'); str(y([[.001, h - .006], [.022, h - .008], [.026, h - .03]]), 'm'); }
    return P.gata();
  }
  const D2 = [-1, 1];
  G.UTM = { corp, roata, plasa, inele, foaie, profil, bara, M, FATA, SPATE, RF, RS, ROTI: [[.83, RF, FATA], [-.83, RF, FATA], [.79, RS, SPATE], [-.79, RS, SPATE]] };
  if (typeof module !== 'undefined') module.exports = G.UTM;
})(typeof window !== 'undefined' ? window : globalThis);
