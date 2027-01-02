// Lumina și materialele: cer, reflectoare, asfalt, vopsea. Totul se calculează în shader, fără efecte peste imagine, ca să meargă pe telefon.
// Coordonatele pistei: x = dreapta, y = sus, s = înainte. Reflectoarele stau la fiecare 36 m, pe rând în stânga și în dreapta.
(() => {
  const T = THREE, W = window;
  W.UTL = ({ fara, panou, aer = 0 }) => {
    const on = k => fara.has(k) ? 0 : 1, DEF = { AER: aer, RUG: on('rugozitate'), NORM: on('normale'), ZG: on('zgomot'), OCL: on('ocluzie'), CONT: on('contur'), CEATA: on('ceata'), ACES: fara.has('neutru') ? 1 : 0 };
    const COM = { uT: { value: 0 }, uExp: { value: 1.18 }, tPan: { value: panou }, uBoost: { value: 0 } };
    const COMUN = `
      #define PAS 36.
      #define PI 3.14159265
      uniform float uT, uExp, uBoost; uniform sampler2D tPan;
      const vec2 AP = vec2(-.2079, .9781);           // unde apune soarele: în fața ta la start și la final
      // APUS = cât se simte soarele de la orizont, LUC = cât luminează reflectoarele în luciu, OGL = cât de luminoasă e pista în oglinzi
      #if AER == 1
        const vec3 LAMPA = vec3(1., .98, .95) * 110.; const float APUS = .06, LUC = .10, OGL = 3.4, CEATA_L = 460., CEATA_K = .94;
      #elif AER == 2
        const vec3 LAMPA = vec3(1., .95, .86) * 1480.; const float APUS = 0., LUC = 1.1, OGL = .75, CEATA_L = 700., CEATA_K = .8;
      #else
        const vec3 LAMPA = vec3(1., .955, .87) * 1250.; const float APUS = 1., LUC = 1., OGL = 1., CEATA_L = 620., CEATA_K = .62;
      #endif
      float h1(float n) { return fract(sin(mod(n, 971.) * 12.9898) * 43758.5453); }
      float h2(vec2 p) { return fract(sin(dot(mod(p, 977.), vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 calm(vec3 c, float k) { return mix(vec3(dot(c, vec3(.25, .6, .15))), c, k); }
      vec3 cer(vec3 d) {
        float c = dot(d.xz, AP) / max(length(d.xz), .001) * .5 + .5, w = c * c; w *= w; float t = clamp(d.y, 0., 1.);
        #if AER == 1 // nori groși, mai deschis la orizont
          return mix(mix(vec3(.66, .69, .71), vec3(.80, .78, .73), w), vec3(.330, .395, .475), smoothstep(0., .62, t));
        #elif AER == 2 // noapte: orașul luminează cerul de jos
          return mix(vec3(.088, .062, .056), vec3(.0065, .0090, .0200), smoothstep(-.02, .42, t));
        #endif
          vec3 a2 = mix(vec3(.17, .185, .25), vec3(1.05, .60, .34), w), b2 = mix(vec3(.105, .122, .185), vec3(.36, .25, .25), w), r2 = mix(a2, b2, smoothstep(0., .14, t));
          r2 = mix(r2, mix(vec3(.050, .064, .110), vec3(.095, .092, .135), w), smoothstep(.07, .36, t)); return mix(r2, vec3(.018, .025, .050), smoothstep(.26, .9, t));
      }
      float bazin(vec3 p, vec3 n) {
        float k = floor(p.z / PAS), E = 0.;
        for (int i = 0; i < 2; i++) { float q = k + float(i), sd = mod(q, 2.) * 2. - 1.; vec3 L = vec3(sd * 17. - p.x, 13. - p.y, q * PAS - p.z); float w = 1. - clamp(L.z * L.z / (PAS * PAS), 0., 1.), d2 = dot(L, L) + 1.; E += w * w * max(dot(n, L), 0.) / (d2 * sqrt(d2)); }
        return E;
      }
      vec3 jur(float ny) {
        #if AER == 1
          return mix(vec3(.350, .360, .290), vec3(1.02, 1.06, 1.12), ny * .5 + .5);
        #elif AER == 2
          return mix(vec3(.040, .034, .032), vec3(.060, .068, .102), ny * .5 + .5);
        #endif
          return mix(vec3(.058, .053, .050), vec3(.165, .172, .205), ny * .5 + .5);
      }
      vec3 ton(vec3 c) {
        c *= uExp;
        #if ACES
          c *= .8; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return clamp(c, 0., 1.);
        #else // neutru: luminile tari se sting treptat, dar roșul mărcii rămâne roșu
          float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
          float n = 1. - .0576 / (p + .24 - .76); c *= n / p; return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.));
        #endif
      }
      vec3 gata(vec3 c) { c = ton(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(.41667)) - .055, step(.0031308, c)); return c + (h2(gl_FragCoord.xy) - .5) / 255.; }
      vec3 departe(vec3 c, vec3 v) { // ceața ia culoarea cerului din spatele ei
        #if CEATA
          float d = length(v), f = 1. - exp(-pow(d / CEATA_L, 1.6)); return mix(c, cer(vec3(-v.x, .03 * d, -v.z) / max(d, .01)) * CEATA_K, f);
        #else
          return c;
        #endif
      }
      // panourile luminoase văzute în oglindă: unde lovește raza peretele de la 15,2 m
      vec3 panouri(vec3 p, vec3 r, float k, float mat) {
        if (abs(r.x) < .03) return vec3(0.); float d = sign(r.x), t = (d * 15.2 - p.x) / r.x, ds = r.z * t; t = (d * 15.2 + k * ds * ds * .5 - p.x) / r.x; if (t < 0. || t > 260.) return vec3(0.); ds = r.z * t;
        float y = p.y + r.y * t, m = .05 + mat * t * .03; return texture2D(tPan, vec2(-d * (p.z + ds) / 88., clamp((y - .22) / .98, .02, .98)), 1. + mat * 6.).rgb * smoothstep(-m, m, y - .22) * (1. - smoothstep(1.2 - m, 1.2 + m, y));
      }`;
    const mat = (vs, fs, o = {}) => { const { def, uni, ...r } = o; return new T.ShaderMaterial({ defines: { ...DEF, ...def }, uniforms: { ...COM, ...uni }, vertexShader: COMUN.split('// panourile luminoase')[0].replace('gl_FragCoord.xy', 'vec2(0.)') + vs, fragmentShader: COMUN + fs, extensions: { derivatives: true }, ...r }); };

    // ---------- lumea: pământ, tribune, copaci ----------
    const LUME_V = `
      attribute vec3 color; varying vec3 vC, vN, vW, vP; varying vec2 vU; varying float vE;
      #ifdef USE_INSTANCING
        attribute vec4 aT;
      #else
        attribute vec3 aT;
      #endif
      attribute float aE;
      void main() {
        vC = color; vU = uv; vE = aE;
        #ifdef USE_INSTANCING
          vec4 w = instanceMatrix * vec4(position, 1.); vec3 d = w.xyz - instanceMatrix[3].xyz, n = normalize(mat3(instanceMatrix) * normal), dr = vec3(-aT.w, 0., aT.z), fa = vec3(aT.z, 0., aT.w);
          vP = vec3(aT.x + dot(d, dr), d.y, aT.y + dot(d, fa)); vN = vec3(dot(n, dr), n.y, dot(n, fa));
        #else
          vec4 w = vec4(position, 1.); vP = aT; vN = normal;
        #endif
        vW = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    const LUME_F = `
      varying vec3 vC, vN, vW, vP; varying vec2 vU; varying float vE; uniform sampler2D tTex, tDet; uniform float uEm;
      void main() {
        vec3 a = vC;
        #ifdef TEX
          vec4 t = texture2D(tTex, vU); a *= t.rgb;
          #ifdef ALFA
            if (t.a < .02) discard;
          #endif
        #endif
          a = mix(a, vec3(dot(a, vec3(.3, .6, .1))) * vec3(1., 1.02, .92), smoothstep(0., .04, a.g - a.r) * .48);
        vec3 n = normalize(vN);
        #ifdef IARBA // pete mari, denivelări, fire; pământ la marginea drumului; umbră la baza parapetului
          float mx = abs(vP.x); vec2 g = vP.xz; vec4 p1 = texture2D(tDet, g / 41. + .13), p2 = texture2D(tDet, g / 5.3);
          a *= .62 + .76 * p1.b * (.55 + .9 * p2.b); a = mix(a, a * vec3(1.75, 1.28, .72), smoothstep(.40, .74, p1.a + (p2.a - .5) * .35) * .75);
          #if AER == 2 // în oraș: dale de beton, cu rosturi
            vec2 dl = abs(fract(vec2(vP.x, vP.z) / vec2(3.1, 4.2)) - .5), dw = fwidth(vec2(vP.x, vP.z) / vec2(3.1, 4.2)); float ro = clamp(smoothstep(.492 - dw.x, .497, dl.x) + smoothstep(.494 - dw.y, .498, dl.y), 0., 1.) * clamp(1.4 - 4. * max(dw.x, dw.y), 0., 1.);
            a = vec3(.112, .109, .106) * (.62 + .45 * p1.b + .35 * p2.b) * (.92 + .16 * h2(floor(vec2(vP.x, vP.z) / vec2(3.1, 4.2)))) * (1. - .45 * ro);
          #endif
          #ifdef MARGINE
            float q = mx - 7.02 + (p2.b - .5) * 1.1 + (p1.b - .5) * .7; a = mix((AER == 2 ? vec3(.085, .083, .082) : vec3(.125, .098, .072)) * (.5 + p2.a), a, smoothstep(.05, .70, q)); a *= 1. - .62 * exp(-max(15. - mx, 0.) * 1.9) * step(mx, 15.05);
          #endif
          n = normalize(n + vec3(p2.x - .5, 0., p2.y - .5) * .5);
        #endif
        vec3 c = a * (LAMPA * bazin(vP, n) + jur(n.y) * 1.5 + vec3(.34, .10, .10) * .25 * LUC * exp(-abs(abs(vP.x) - 15.2) * .5) * step(vP.y, 3.)); c = mix(c, a, vE); c += a * uEm;
        #ifdef IARBA // firele se aprind când apusul e în spatele lor
          { vec3 v = normalize(vW); float s = max(dot(-v.xz, AP), 0.); c += a * vec3(1.0, .62, .26) * s * s * s * s * .55 * APUS; }
        #endif
        #ifdef FRUNZE
          vec3 v = normalize(vW); float s = max(dot(-v.xz, AP), 0.); c += APUS * a * vec3(1.6, .55, .2) * s * s * s * (.35 + .65 * (1. - abs(n.y)));
        #endif
        #ifdef BLOC // clădiri: ferestre, unele aprinse
          { vec2 g = vec2(abs(n.x) > .5 ? vP.z : vP.x, vP.y) / vec2(1.9, 3.1), id = floor(g), f = fract(g); float h = h2(id + floor(vC.g * 9000.)), dep = clamp(1.6 - 2.2 * max(fwidth(g.x), fwidth(g.y)), 0., 1.), fr = step(abs(n.y), .5) * mix(.34, step(.16, f.x) * step(f.x, .84) * step(.24, f.y) * step(f.y, .80), dep);
            vec3 w = mix(vec3(1., .66, .34), vec3(.62, .80, 1.), step(.86, h1(h * 37.))) * mix(.34, step(.66, h) * (.16 + .70 * h1(h * 91.)), dep * .8 + .2); c = mix(c, jur(0.) * .10 + w * .40, fr); }
        #endif
        c = gata(departe(c, vW));
        #ifdef ALFA
          gl_FragColor = vec4(c, t.a);
        #else
          gl_FragColor = vec4(c, 1.);
        #endif
      }`;
    const lume = ({ tex, det, em = 0, def, ...o } = {}) => mat(LUME_V, LUME_F, { side: T.DoubleSide, ...o, def: { ...(tex ? { TEX: 1 } : {}), ...def }, uni: { tTex: { value: tex || null }, tDet: { value: det || null }, uEm: { value: em } } });

    // ---------- copaci, tufe, smocuri de iarbă: câte o imagine cu relief, întoarsă mereu spre cameră ----------
    const copaci = (tC, tR) => mat(`
      attribute vec4 aP, aQ, aT; varying vec2 vU, vM; varying vec3 vW, vR; varying vec4 vI; varying float vH;
      void main() { // aP: loc, înălțime; aQ: felul, nuanța, lățimea (minus = în oglindă), faza vântului
        vec2 f = normalize(cameraPosition.xz - aP.xz); float S = aP.w, d = distance(cameraPosition, aP.xyz); if (aQ.x > 6.5) S *= 1. - smoothstep(55., 85., d);
        vR = vec3(f.y, 0., -f.x); float y = position.y + .5, c = aQ.x; vec3 w = aP.xyz + vR * (position.x * S * abs(aQ.z) + sin(uT * 1.25 + aQ.w + y * 1.6) * .011 * S * y * y); w.y += y * S;
        vU = vec2((mod(c, 4.) + .5 + position.x * sign(aQ.z) * .992) / 4., (1. - floor(c / 4.) + .004 + y * .992) / 2.); vM = vec2(sign(aQ.z), aQ.y); vH = y; vW = cameraPosition - w;
        vec3 p = vec3(aT.x, y * S, aT.y); vec2 l = vec2(-sign(aT.x), 0.); vI = vec4(l.x * -aT.w, 0., l.x * aT.z, bazin(p, vec3(l.x * .8, .6, 0.)) * .5); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`, `
      varying vec2 vU, vM; varying vec3 vW, vR; varying vec4 vI; varying float vH; uniform sampler2D tC, tR;
      void main() {
        vec3 r = texture2D(tR, vU).rgb; float al = (r.b - .42) / max(fwidth(r.b), .0015) + .5; if (al < .03) discard;
        vec3 v = normalize(vW), f = normalize(vec3(vW.x, 0., vW.z)); vec2 q = r.rg * 2. - 1.; q.x *= vM.x; vec3 n = normalize(vR * q.x + vec3(0., q.y, 0.) + f * sqrt(max(1. - dot(q, q), .04)));
        vec3 a = texture2D(tC, vU).rgb; a = a * a * (a * .305 + .682) + a * .0125; float um = clamp(dot(a, vec3(.3, .6, .1)) * 9., 0., 1.); a *= vec3(1. + vM.y * .30, 1., 1. - vM.y * .18) * (1. + vM.y * .12);
        vec3 c = a * (LAMPA * vI.w * (.35 + .65 * max(dot(n, vI.xyz), 0.)) + jur(n.y) * 2.1 + vec3(1.05, .58, .30) * pow(max(dot(n.xz, AP), 0.), 1.5) * .85 * APUS);
        float s = max(dot(-v.xz, AP), 0.); s *= s; c += a * vec3(1.35, .78, .30) * s * s * (.25 + .75 * um) * (.45 + .75 * (1. - abs(dot(n, v)))) * 1.1 * APUS; // lumină prin frunze
        c *= mix(.45, 1., smoothstep(0., .16, vH)); // baza mai închisă, ca să nu plutească
        gl_FragColor = vec4(gata(departe(c, vW)), clamp(al, 0., 1.));
      }`, { uni: { tC: { value: tC }, tR: { value: tR } }, side: T.DoubleSide, alphaToCoverage: true });

    // ---------- marea: valuri mici, cerul în ele și dâra apusului ----------
    const marea = tDet => mat(`varying vec3 vP, vW; void main() { vP = position; vW = cameraPosition - position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
      varying vec3 vP, vW; uniform sampler2D tDet;
      void main() { float d = length(vW); vec3 v = vW / d; vec2 q = vP.xz, n2 = (texture2D(tDet, q / 27. + uT * .008).xy + texture2D(tDet, q.yx / 74. - uT * .005).xy - 1.) * .55 / (1. + d * .006); vec3 n = normalize(vec3(n2.x, 1., n2.y)), r = reflect(-v, n); r.y = abs(r.y) + .01; float F = .03 + .80 * pow(1. - max(dot(n, v), 0.), 5.);
        vec3 c = mix(vec3(.030, .062, .088), cer(r) * 1.05, F); c += APUS * vec3(1.25, .56, .22) * pow(max(dot(normalize(r.xz), AP), 0.), 22.) * smoothstep(.34, .02, r.y) * .55 * (.5 + 1.1 * texture2D(tDet, q / 9. + uT * .02).b); gl_FragColor = vec4(gata(departe(c, vW)), 1.); }`, { uni: { tDet: { value: tDet } }, side: T.DoubleSide });

    // ---------- asfaltul ----------
    const asfalt = (tDet, tMac) => mat(`
      attribute vec4 aT; attribute vec4 aR; varying vec4 vT; varying vec3 vV, vW; varying vec2 vH; varying float vU;
      void main() { vT = aT; vH = aR.xy; vU = aR.w; vW = cameraPosition - position; vV = vec3(dot(vW, vec3(-aR.y, 0., aR.x)), 0., dot(vW, vec3(aR.x, 0., aR.y))); vV.y = vW.y - aR.z * vV.z; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, `
      varying vec4 vT; varying vec3 vV, vW; varying vec2 vH; varying float vU; uniform sampler2D tDet, tMac;
      void main() {
        float x = vT.x, s = vT.y, K = vT.z, dist = length(vV); vec2 uv = vec2(x, s);
        vec4 a = texture2D(tDet, uv / 2.3), b = texture2D(tDet, uv.yx / 9.7 + .37), m = texture2D(tMac, vec2(x / 15. + .5, s / 120.));
        #if ZG == 0
          a = b = vec4(.5); m = vec4(0., 0., .5, 0.);
        #endif
        #if NORM
          vec2 nn = (a.xy - .5) * .20 + (b.xy - .5) * .035;
        #else
          vec2 nn = vec2(0.);
        #endif
        // zgomot pe trei mărimi: pete mari, denivelări, granule
        float d = abs(x - vU), urme = exp(-pow((d - .78) / .42, 2.)) + .55 * exp(-d * d / 5.), gum = clamp(urme * .62 + m.r * .8, 0., 1.);
        float ud = smoothstep(.53, .72, m.g + (a.b - .5) * .10) * (1. - gum * .35);
        #if RUG
          float rg = mix(mix(.62, .40, gum) + (a.a - .5) * .34, .10, ud);
        #else
          float rg = .55; ud = 0.;
        #endif
        // asfalt uscat: granulat, fără bălți și fără oglindă
          ud = 0.; rg = mix(.86, .66, gum) + (a.a - .5) * .2; nn *= 1.5;
        nn *= 1. - ud * .9; vec3 n = normalize(vec3(nn.x, 1., nn.y)), v = normalize(vV);
        vec3 alb = vec3(.082, .081, .090) * (.66 + .26 * a.b + .42 * texture2D(tDet, uv.yx / .71).b) * (.72 + .56 * m.b) * (1. - .55 * gum) * (1. - .42 * ud);
        float aa = fwidth(x) + .004, e = abs(x), ln = smoothstep(6.70 - aa, 6.70 + aa, e) * (1. - smoothstep(6.95 - aa, 6.95 + aa, e)); alb = mix(alb, vec3(.72), ln * (.72 + .28 * a.b)); rg = mix(rg, .4, ln);
        alb = mix(alb, vec3(.105, .088, .070), smoothstep(7.0, 7.16, e + (b.b - .5) * .55 + (a.b - .5) * .2) * .8);
        float rost = (1. - smoothstep(.006, .016 + aa, abs(x + .02 * sin(s * .7)))) * .17; alb *= 1. - rost;
        vec3 p = vec3(x, 0., s), c = alb * (LAMPA * bazin(p, n) + jur(1.) * 1.5);
        // ce se vede în oglindă: cerul, reflectoarele, panourile
        vec3 r = reflect(-v, n); r.y = max(r.y, .012); float nv = clamp(dot(n, v), 0., 1.), al = max(rg * rg, .012), F = (.045 + .955 * pow(1. - nv, 5.)) * mix(.46, 1., smoothstep(.55, .10, rg));
          F = .022 + .10 * pow(1. - nv, 5.); alb *= 1.12;

        vec3 rw = vec3(-vH.y * r.x + vH.x * r.z, r.y, vH.x * r.x + vH.y * r.z), og = cer(rw) * .85;
        float t = 13. / r.y, ds = r.z * t, qx = x + r.x * t - K * ds * ds * .5, qs = s + ds, sp = 0., k0 = floor(qs / PAS + .5);
        if (ds > -60. && ds < 900.) for (int i = -1; i <= 1; i++) { float k = k0 + float(i), dx = (qx - (mod(k, 2.) * 2. - 1.) * 17.) / 13., dv = (qs - k * PAS) * r.y * r.y / 13.; sp += exp(-(dv * dv + dx * dx * .35) / (4. * al * al + .00006)); }
        og += vec3(1., .94, .84) * LUC * sp * min(4.2, .30 / (al + .02)) * exp(-max(ds, 0.) / 420.);
        og += panouri(p, r, K, rg) * 1.5;
        c += og * F; c = gata(departe(c, vW)); gl_FragColor = vec4(c, 1.);
      }`, { uni: { tDet: { value: tDet }, tMac: { value: tMac } } });

    // ---------- mașinile ----------
    // vopseaua mașinii tale, aceeași afară și în cabină; o schimbă atelierul
    const cu = h => new T.Color(h).convertSRGBToLinear(), VOP = { uBaza: { value: cu('#0b0b0d') }, uAcc: { value: new T.Color(.74, .006, .018) }, uJanta: { value: cu('#22242b') }, uC1: { value: cu('#f2f2f4') }, uC2: { value: new T.Color(.74, .006, .018) }, uMod: { value: 0 }, uCas: { value: 0 }, uLum: { value: 1 }, uForma: { value: new T.Vector3(1, 1, 1) } };
    const MAS_V = `
      #ifdef EU
        uniform vec3 uForma; // clasele mai mici au aripi mai joase și mai înguste
      #endif
      attribute vec3 color; attribute vec4 aM, aT, aC; attribute vec3 aD; attribute float aO; attribute vec2 aL; uniform float uY0; uniform vec3 uV2[10];
      varying vec3 vA2, vC, vL, vNl, vN, vV, vP, vD, vA; varying vec4 vM; varying vec2 vH, vG; varying float vO, vE0;
      void main() {
        vec3 pz = position;
        #if defined(EU) && !defined(ROATA)
          float sp = smoothstep(-1.7, -2., pz.z) * smoothstep(.5, .7, pz.y); pz.x *= mix(1., uForma.y, sp); pz.y = mix(pz.y, .5 + (pz.y - .5) * uForma.x, sp); pz.x *= mix(1., uForma.z, smoothstep(2., 2.12, pz.z) * smoothstep(.12, .3, abs(pz.x)));
        #endif
        vec4 w = instanceMatrix * vec4(pz, 1.); vec3 d = w.xyz - instanceMatrix[3].xyz; vN = normalize(mat3(instanceMatrix) * normal); vV = cameraPosition - w.xyz; float y = d.y + uY0;
        vL = position; vNl = normal; vC = color; vM = aM; vO = aO; vH = aT.zw; vG = aL; vA = aC.rgb; vD = vec3(aD.xy, aC.a); vA2 = uV2[int(aD.y + .5)];
        vP = vec3(aT.x + dot(d, vec3(-aT.w, 0., aT.z)), y, aT.y + dot(d, vec3(aT.z, 0., aT.w))); vE0 = bazin(vec3(vP.x, 0., vP.z), vec3(0., 1., 0.)); gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    const MAS_F = `
      varying vec3 vA2, vC, vL, vNl, vN, vV, vP, vD, vA; varying vec4 vM; varying vec2 vH, vG; varying float vO, vE0; uniform sampler2D tDec;
      #ifdef EU
        uniform vec3 uBaza, uAcc, uJanta, uC1, uC2; uniform float uMod, uCas, uLum;
      #endif
      vec4 dec(vec2 u, vec4 r) { float e = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); vec2 q = (r.xy + clamp(u, 0., 1.) * r.zw) / vec2(1024., 512.); return texture2D(tDec, vec2(q.x, 1. - q.y)) * e; }
      float mar(float d) { float a = fwidth(d); return smoothstep(-a, a, d); }
      void main() {
        vec3 N = normalize(vN), v = normalize(vV), alb = vC; float gl = vM.x, me = vM.y, pa = vM.z, em = vM.w;
        #ifdef EU
          if (pa > .25) alb = pa > .75 ? uBaza : uAcc;
          #ifdef ROATA
            if (pa < .1 && me > .2 && me < .5) alb = uJanta;
          #else
            if (distance(vL, vec3(0., .765, .06)) < .18) { if (pa > .25) alb = uC2; else if (vC.r > .7) { vec3 h = vL - vec3(0., .765, .06); float d = uCas < .5 ? abs(h.x) - .032 : uCas < 1.5 ? abs(h.y * .62 + h.z * .78 + .012) - .030 : uCas < 2.5 ? h.y + .012 : max(abs(fract((h.z + h.y * .45) * 11.) - .5) * .09 - .022, h.z - .045); alb = mix(uC2, uC1, smoothstep(-.0016, .0016, d)); } } // modelul căștii: dungă, bandă oblică, jumătate, trei dungi
            else if (pa > .75 && uMod > .5) { float q = (vL.z + vL.y * .55) / .34, s = uMod < 1.5 ? 1. - mar(abs(vL.x) - .085) : uMod < 2.5 ? mar(abs(fract(q) - .5) - .27) * step(-1.5, vL.z) * step(vL.z, .5) : uMod < 3.5 ? 1. - mar(vL.y - .36 + .05 * vL.z) : uMod < 4.5 ? mar(vL.z + vL.y * .6 - 1.15) : mar(vL.y + vL.z * .22 - .58); alb = mix(uBaza, uAcc, clamp(s, 0., 1.)); }
            vec4 d1 = dec(vec2((.72 - vL.x) / 1.44, (1.212 - vL.y) / .262), vec4(0., 0., 1024., 190.)) * step(vL.z, -2.3) * step(vNl.z, -.4) * step(.94, vL.y);
            float l = vL.x > 0. ? 1. : -1.; vec4 d2 = dec(vec2(l > 0. ? (.34 - vL.z) / 1.12 : (vL.z + .78) / 1.12, (.575 - vL.y) / .33), vec4(0., 200., 512., 150.)) * step(.35, vNl.x * l) * step(.3, abs(vL.x));
            vec4 d3 = dec(vec2(l > 0. ? (-.5 - vL.z) / 1.1 : (vL.z + 1.6) / 1.1, (.93 - vL.y) / .37), vec4(512., 200., 512., 172.)) * step(.25, vNl.x * l) * step(abs(vL.x), .27);
            vec4 d4 = dec(vec2((vL.x + .15) / .3, (vL.z - 1.24) / .34), vec4(0., 360., 150., 150.)) * step(.5, vNl.y);
            vec4 dc = (d1 + d2 + d3 + d4) * step(.75, pa); alb = mix(alb, dc.rgb / max(dc.a, .001), min(dc.a, 1.));
          #endif
        #else
          #ifndef ROATA
            float s = vD.z < .5 ? 1. - mar(abs(vL.x) - .085) : vD.z < 1.5 ? 1. - mar(vL.z + vL.y * .9 + .25) : vD.z < 2.5 ? 1. - mar(abs(vL.z - vL.y * 1.3 + .55) - .26) : 1. - mar(vL.y - .36 + .05 * vL.z);
            vec3 c2 = vA2; if (pa > .25) alb = pa > .75 ? mix(vA, c2, s) : c2;
            if (pa > .75 && vL.z < -2.3 && vNl.z < -.4 && vL.y > .94) { float nr = vD.x; vec2 u = vec2((.17 - vL.x) / .34, (1.2 - vL.y) / .24); float e = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); vec2 q = (vec2(mod(nr, 10.), floor(nr / 10.)) + clamp(u, 0.02, .98)) / vec2(10., 2.); float w = texture2D(tDec, vec2(q.x, 1. - q.y)).r * e; alb = mix(vA, dot(vA, vec3(.3, .6, .1)) > .32 ? vec3(.01) : vec3(.9), w); }
          #else
            if (pa > .25) alb = vec3(.75, .5, .03);
          #endif
        #endif
        #if RUG == 0
          gl = .5;
        #endif
        // vopsea satinată, cauciuc mat
          me *= .3;
          #ifdef ROATA
            gl *= .3;
          #else
            gl = pa > .25 ? .44 : gl * .5;
          #endif
          #ifdef EU
            if (pa > .75) alb += vec3(.0075, .0075, .0080);
          #else
            if (pa > .25) alb = calm(alb, .86) * .9;
          #endif
        vec3 Nt = vec3(dot(N, vec3(-vH.y, 0., vH.x)), N.y, dot(N, vec3(vH.x, 0., vH.y))), R = reflect(-v, N), Rt = vec3(dot(R, vec3(-vH.y, 0., vH.x)), R.y, dot(R, vec3(vH.x, 0., vH.y)));
        #if OCL
          float ao = vO * mix(.42, 1., smoothstep(0., .34, vP.y)), ao2 = clamp(ao * 1.55 - .08, 0., 1.);
        #else
          float ao = 1., ao2 = 1.;
        #endif
        float nv = clamp(dot(N, v), 0., 1.), fr = pow(1. - nv, 5.);
        vec3 dif = alb * (1. - me) * (LAMPA * .58 * bazin(vP, Nt) * mix(.35, 1., ao) + (jur(N.y) * 2.2 + vec3(.9, .30, .12) * APUS * pow(max(dot(N.xz, AP), 0.), 2.) * .5) * ao);
        #ifdef EU
          dif *= uLum;
        #endif
        vec3 env = R.y > 0. ? cer(R) : LAMPA * vE0 * .085 * vec3(1., .98, 1.) * smoothstep(0., .25, -R.y) + cer(vec3(R.x, .01, R.z)) * .5 * (1. - smoothstep(0., .2, -R.y));
          env = mix(env, jur(R.y) * 1.3, .62); fr *= .30;
        float kk = mix(14., 620., gl * gl), q0 = floor(vP.z / PAS + Rt.z / max(Rt.y, .12) * 13. / PAS), sp = 0.;
        for (int i = 0; i < 2; i++) { float k = clamp(q0, floor(vP.z / PAS) - 3., floor(vP.z / PAS) + 3.) + float(i); vec3 L = normalize(vec3((mod(k, 2.) * 2. - 1.) * 17., 13., k * PAS) - vP); sp += exp((dot(Rt, L) - 1.) * kk); }
        env += vec3(1., .96, .9) * LUC * sp * mix(.5, 11., gl * gl); env += panouri(vP, Rt, 0., 1. - gl) * .45;
        vec3 F0 = mix(vec3(.042), vec3(.55, .56, .6), me), F = F0 + (1. - F0) * fr; vec3 c = dif + env * F * mix(.25, 1., gl) * ao2;
        #if CONT // contur cald, subțire, mai tare spre apus
          c += APUS * vec3(1.25, .42, .18) * pow(1. - nv, 3.6) * ao2 * (.06 + .5 * max(dot(-v.xz, AP), 0.)) * gl * .16;
        #endif
        #ifndef ROATA
          vec3 rl = vL - vec3(0., .36, -2.55); vec3 lc = mix(vec3(1., .03, .05), vec3(1., .55, .05), vG.y); c += (alb + .03) * lc * vG.x * ao * .11 / (.05 + dot(rl, rl) * 2.2); vec2 lq = fract(vL.xy / .0205) - .5; float ld = mix(.55, .16 + 1.25 * exp(-dot(lq, lq) * 15.), 1. - smoothstep(.25, .8, fwidth(vL.x / .0205))); c = mix(c, lc * vec3(1., .25, .2) * (.10 + vG.x * .62) * ld, em);
          #ifdef EU
            c += vec3(1., .06, .05) * uBoost * ao * .12 / (.05 + dot(rl, rl) * 2.2) * (alb + .04);
          #endif
        #endif
          gl_FragColor = vec4(gata(departe(c, vV)), 1.);
      }`;
    const masina = (tDec, { eu, roata, y0 = 0, V2 } = {}) => mat(MAS_V, MAS_F, { def: { ...(eu ? { EU: 1 } : {}), ...(roata ? { ROATA: 1 } : {}) }, uni: { ...(eu ? VOP : {}), tDec: { value: tDec }, uY0: { value: y0 }, uV2: { value: V2 || Array.from({ length: 10 }, () => new T.Color(1, 1, 1)) } } });

    // ---------- interiorul mașinii ----------
    // Reflectoarele intră prin deschiderea cabinei, iar halo lasă o umbră care trece peste volan și mâini la fiecare stâlp.
    const cabina = (uni, semi) => mat(`
      attribute vec3 color; attribute vec4 aM; attribute float aO; uniform mat4 uCar, uM, uVC; uniform vec3 uOchi; uniform vec4 uAT; varying vec3 vC, vL, vNl, vK, vN, vV, vP; varying vec4 vM; varying float vO;
      void main() { vec4 k = uM * vec4(position, 1.); vK = k.xyz; vL = position; vNl = normal; vN = mat3(uCar) * (mat3(uM) * normal); vV = mat3(uCar) * (uOchi - k.xyz); vC = color; vM = aM; vO = aO; vP = vec3(uAT.x - k.x, k.y, uAT.y + k.z); gl_Position = projectionMatrix * uVC * k; }`, `
      varying vec3 vC, vL, vNl, vK, vN, vV, vP; varying vec4 vM; varying float vO; uniform sampler2D tFata, tEcran; uniform vec3 uBaza, uAcc, uC1; uniform vec4 uAT; uniform float uLed, uPlin; uniform vec3 uSp[2], uSpC[2];
      float trece(vec3 p, vec3 l) { // cât din reflector ajunge la punctul p
        if (l.y < .04) return 0.; float s = 1.;
        if (p.y < .87) { vec3 q = p + l * (.90 - p.y) / l.y; float d = q.z > 0. ? abs(length(vec2(q.x / .29, q.z / .59)) - 1.) * .33 : abs(abs(q.x) - .29); s = .12 + .88 * smoothstep(.012, .052, d); }
        if (p.y < .655) { vec3 q = p + l * (.672 - p.y) / l.y; s *= smoothstep(1.12, .84, length(vec2(q.x / .25, (q.z - .16) / .51))); } return s; }
      void main() {
        float fel = floor(vM.z * 10. + .5), gl = vM.x, me = vM.y; vec3 alb = vC, N = normalize(vN), v = normalize(vV), nl = normalize(vNl), an = abs(nl), em = vec3(0.); vec2 g = an.z > max(an.x, an.y) ? vL.xy : an.y > an.x ? vL.xz : vL.zy;
        if (fel == 3. && vC.r > vC.g * 4.) alb = uC1 * .17 + .004; else if (fel == 7.) alb = vC.r > .3 ? uAcc : uBaza * .8 + .002;
        if (fel == 4.) { if (nl.z > .6) alb = texture2D(tFata, vec2((vL.x + .1175) / .235, (vL.y + .085) / .17)).rgb; else { alb = vec3(.011, .011, .014); fel = 1.; gl = .5; } }
        if (fel == 1.) { // împletitura de carbon: fire pe lung și pe lat, fiecare prinde altfel lumina
          vec2 q = g / .0052, f = fract(q), id = floor(q); float cl = 1. - smoothstep(.35, .9, max(fwidth(q.x), fwidth(q.y))), t = step(1.5, mod(id.x + id.y, 4.)); float fir = mix(sin(f.x * PI), sin(f.y * PI), t); alb *= mix(1., mix(.62, 1.55, t) * (.72 + .40 * fir), cl); N = normalize(N + (t - .5) * .22 * cl * vec3(N.z, .3, -N.x)); }
        else if (fel == 2.) { float z = h2(floor(g / .0011)); alb *= .80 + .40 * mix(.5, z, 1. - smoothstep(.4, 1., fwidth(g.x / .0011))); }
        else if (fel == 3.) { vec2 q = g / .0021; float cl = 1. - smoothstep(.3, .8, max(fwidth(q.x), fwidth(q.y))), t = sin(q.x * 6.283) * sin(q.y * 6.283), cute = sin(vL.x * 150. + sin(vL.y * 95.) * 1.4 + vL.z * 120.); alb *= 1. + .24 * t * cl + .07 * cute; N = normalize(N + .07 * cute * vec3(N.y, -N.x, .2)); }
        vec3 Nt = vec3(dot(N, vec3(-uAT.w, 0., uAT.z)), N.y, dot(N, vec3(uAT.z, 0., uAT.w))), R = reflect(-v, N), Rt = vec3(dot(R, vec3(-uAT.w, 0., uAT.z)), R.y, dot(R, vec3(uAT.z, 0., uAT.w)));
        float k = floor(vP.z / PAS), E = 0., sp = 0., kk = mix(10., 380., gl * gl), cer0 = smoothstep(.30, .74, vK.y); for (int i = -1; i < 3; i++) { float q = k + float(i); vec3 L = vec3((mod(q, 2.) * 2. - 1.) * 17. - vP.x, 13. - vP.y, q * PAS - vP.z); float w = 1. - clamp(L.z * L.z / (PAS * PAS * 1.7), 0., 1.), d2 = dot(L, L), d1 = sqrt(d2); L /= d1; float s = trece(vK, vec3(-L.x, L.y, L.z)) * w * w; E += s * max(dot(Nt, L), 0.) / d2; sp += s * exp((dot(Rt, L) - 1.) * kk); }
        float ao = vO * mix(.34, 1., cer0), nv = clamp(dot(N, v), 0., 1.), fr = pow(1. - nv, 5.); vec3 apus = APUS * vec3(1., .40, .18) * pow(max(dot(N.xz, AP), 0.), 1.5) * .55 * cer0;
        vec3 c = alb * (1. - me) * (LAMPA * .95 * E + (jur(N.y) * 3.1 + apus) * ao);
        vec3 env = mix(jur(R.y) * 1.2, R.y > 0. ? cer(R) * 1.15 : vec3(.05), smoothstep(-.1, .25, R.y) * .7) * ao + vec3(1., .96, .9) * LUC * sp * mix(.10, 5., gl * gl); vec3 F0 = mix(vec3(.040), vec3(.55, .56, .6), me); c += env * (F0 + (1. - F0) * fr * .35) * mix(.18, 1., gl);
        vec3 de = vK - vec3(0., .62, .50); c += alb * vec3(.55, .72, 1.) * .0016 / (.006 + dot(de, de)) * step(vK.z, .56); // lumina ecranului pe mâini
        if (fel == 5.) { vec2 u = vec2((vL.x + .055) / .110, (vL.y + .009) / .058); vec3 t = texture2D(tEcran, u).rgb; c = t * t * (t * .3 + .7) * .78 + env * .05; }
        else if (fel == 6.) { float i = floor(vL.x / .0071 + 7.5); vec3 cl = i < 5. ? vec3(.06, .85, .16) : i < 10. ? vec3(.95, .05, .03) : vec3(.12, .25, 1.); vec2 f = vec2(fract(vL.x / .0071 + .5) - .5, (vL.y - .0625) / .0071); float a = clamp(uLed - i, 0., 1.); if (uPlin > 0.) { a = uPlin; cl = vec3(.22, .36, 1.); } c += cl * a * (.55 + 1.1 * exp(-dot(f, f) * 22.)) * step(.5, nl.z); }
        else if (fel == 8.) { // oglinda: cerul din spate, dealurile, pista care fuge, cu marginile ei albe
          float sd = sign(vK.x); vec2 u = vec2((vK.x * sd - .6) / .086, (vK.y - .775) / .033); if (pow(abs(u.x), 4.) + pow(abs(u.y), 4.) > 1.02) discard;
          float oz = .18 + .05 * sin(u.x * 3.1 + sd) + .03 * sin(u.x * 8.), jos = .16 - u.y, px = (u.x + 1.5) / max(jos, .02); vec3 cr = cer(normalize(vec3(sd * (.25 + u.x * .2), .03 + .22 * max(u.y, 0.), -1.))), pi = vec3(.052, .053, .058) * (1. + .35 * smoothstep(0., 1., jos));
          pi = mix(pi, vec3(.030, .048, .016), smoothstep(2.9, 3.0, px)); pi = mix(pi, vec3(.55), smoothstep(2.62, 2.70, px) * smoothstep(2.90, 2.82, px)); c = mix(pi * OGL, mix(vec3(.060, .050, .058) * OGL, cr * .85, smoothstep(oz - .02, oz + .02, u.y)), smoothstep(.13, .17, u.y));
          for (int i = 1; i >= 0; i--) { vec3 a = uSp[i]; if (a.z < .5) continue; float k = 9. / (a.y + 3.5), w = .34 * k; vec2 q = vec2((u.x + .34 - a.x * sd * .30 * k - .22 * (1. - k)) / w, (u.y - .15 + .62 * k) / (w * 1.5)); // mașina din spate: roți, aripă, caroserie
            float ro = step(.58, abs(q.x)) * step(abs(q.x), 1.) * step(0., q.y) * step(q.y, .78), co = step(abs(q.x), .46 - .14 * q.y) * step(.10, q.y) * step(q.y, .95), ar = step(abs(q.x), .98) * step(.06, q.y) * step(q.y, .24), ha = step(abs(abs(q.x) - .17), .035) * step(.8, q.y) * step(q.y, 1.15); c = mix(c, vec3(.012), ro); c = mix(c, uSpC[i] * (.20 + .22 * q.y) * min(OGL, 1.8), max(co, ar)); c = mix(c, vec3(.015), ha); }
          c *= 1. - .35 * smoothstep(.6, 1., max(abs(u.x), abs(u.y))); }
        #ifdef SEMI
          gl_FragColor = vec4(gata(c), .46 * smoothstep(.08, .6, nv));
        #else
          gl_FragColor = vec4(gata(c), 1.);
        #endif
      }`, { uni: { ...uni, uBaza: VOP.uBaza, uAcc: VOP.uAcc, uC1: VOP.uC1 }, ...(semi ? { def: { SEMI: 1 }, transparent: true, depthWrite: false } : {}) });

    // ---------- umbrele: două reflectoare, deci două umbre care se rotesc pe lângă mașină ----------
    const umbra = tSil => mat(`attribute vec4 aT; varying vec2 vL; varying vec2 vP; void main() { vL = position.xz; vec4 w = instanceMatrix * vec4(position, 1.); vP = vec2(aT.x - position.x, aT.y + position.z); gl_Position = projectionMatrix * viewMatrix * w; }`, `
      varying vec2 vL, vP; uniform sampler2D tSil; vec3 sil(vec2 p, float b) { return texture2D(tSil, p / vec2(3.2, 7.2) + .5, b).rgb; }
      void main() {
        float k = floor(vP.y / PAS), E = .42, S = .42; for (int i = 0; i < 2; i++) { float q = k + float(i); vec3 L = vec3((mod(q, 2.) * 2. - 1.) * 17. - vP.x, 13., q * PAS - vP.y); float w = 1. - clamp(L.z * L.z / (PAS * PAS), 0., 1.), d = dot(L, L), e = LUC * w * w * 13. / (d * sqrt(d)) * 900.; vec2 o = vec2(-L.x, L.z) / 13.; float um = (1. - sil(vL + o * .14, 0.).r) * (1. - sil(vL + o * .5, .8).g) * (1. - sil(vL + o * .95, 1.4).b); E += e; S += e * um; }
        float a = 1. - S / E, c = sil(vL, 1.5).r; a = 1. - (1. - a * .9) * (1. - c * c * .8); gl_FragColor = vec4(vec3(.004, .004, .012), a);
      }`, { uni: { tSil: { value: tSil } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

    // ---------- lumini cu halou (ține loc de bloom, doar la lămpi) ----------
    const halou = (o = {}) => mat(`attribute vec4 aP, aC; varying vec2 vU; varying vec4 vC; uniform float uRap;
      void main() { vec4 w = viewMatrix * vec4(aP.xyz, 1.); float d = -w.z; w.xyz *= 1. - min(1.2, d * .2) / max(d, .1); float r = max(aP.w, d * .0042); vU = position.xy * 2.; vC = aC; vC.rgb *= (AER == 2 ? 1.25 : min(LUC, 1.)) * smoothstep(1.5, 9., d) * exp(-d / 560.); w.xy += position.xy * r * vec2(1., 1. + aC.a); gl_Position = projectionMatrix * w; }`, `
      varying vec2 vU; varying vec4 vC; void main() { float d = length(vU), g = exp(-d * d * 26.) * 1.3 + .34 * exp(-d * 4.6) + 0. * exp(-abs(vU.y) * 46.) * exp(-abs(vU.x) * 3.4); g *= .62; g *= smoothstep(1., .55, d); gl_FragColor = vec4(vC.rgb * g, 1.); }`, { blending: T.AdditiveBlending, transparent: true, depthWrite: false, ...o });

    // ---------- cerul, munții, orașul ----------
    const cerM = tNori => mat(`varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`, `
      varying vec3 vD; uniform sampler2D tNori;
      void main() { vec3 d = normalize(vD), c = cer(d); float w = dot(d.xz, AP) * .5 + .5; 
        c += vec3(1.5, .55, .16) * exp(-abs(d.y + .005) * 20.) * pow(w, 26.) * 1.5 * .45 * APUS;
        float y = max(d.y, 0.), az = atan(d.x, d.z) / 6.2831853; vec2 t = texture2D(tNori, vec2(az * 3. + uT * .0006, pow(min(y / .62, 1.), .62))).rg; float n = smoothstep(.50, .82, t.r) * smoothstep(.0, .18, y) * (1. - smoothstep(.34, .6, y));
        vec3 nc = mix(vec3(.050, .045, .125), vec3(1.25, .33, .22), pow(w, 5.) * (1. - smoothstep(.05, .5, y)));
          nc = calm(nc, .35) * .62;
        #if AER == 1
          n = smoothstep(.34, .78, t.r) * smoothstep(-.02, .10, y); nc = mix(vec3(.300, .340, .395), vec3(.95, .95, .94), t.g);
        #elif AER == 2
          nc = vec3(.034, .027, .030);
        #endif
        c = mix(c, nc * (.55 + .9 * smoothstep(.45, .9, t.g)), n * .78);
        vec2 g = vec2(az * 420., d.y * 130.), id = floor(g); float h = h2(id); vec2 o = fract(g) - vec2(h1(h * 91.), h1(h * 57.)) * .7 - .15; c += vec3(.8, .85, 1.) * step(.955, h) * .45 * exp(-dot(o, o) * 90.) * smoothstep(.16, .5, d.y) * (1. - n) * (.5 + .5 * sin(uT * 2. + h * 60.)) * (AER == 1 ? 0. : AER == 2 ? 1.1 : .8);
        gl_FragColor = vec4(gata(c), 1.); }`, { uni: { tNori: { value: tNori } }, side: T.BackSide, depthWrite: false });
    const zare = (o = {}) => mat(`attribute vec4 aB; varying vec3 vD; varying vec4 vB; varying vec2 vU; void main() { vD = position; vB = aB; vU = uv; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }`, `
      varying vec3 vD; varying vec4 vB; varying vec2 vU;
      void main() { vec3 d = normalize(vD), z = cer(vec3(d.x, .02, d.z)); vec3 c = mix(AER == 1 ? vec3(.040, .062, .052) : AER == 2 ? vec3(.004, .005, .012) : vec3(.010, .011, .035), z * (AER == 1 ? .92 : .55), vB.x) * (1. - .25 * vU.y * vB.x);
        if (vB.y > 0.) { vec2 g = vU * vB.zw, f = fract(g), id = floor(g); float a = smoothstep(.12, .3, f.x) * smoothstep(.88, .7, f.x) * smoothstep(.2, .38, f.y) * smoothstep(.85, .7, f.y), h = h2(id + vB.y * 313.); c += a * step(.52, h) * mix(vec3(1.1, .62, .25), vec3(.55, .75, 1.1), step(.9, h)) * (.25 + .75 * h1(h * 77.)) * (AER == 1 ? 0. : .75); }
        c += z * exp(-max(d.y, 0.) * 34.) * .4; gl_FragColor = vec4(gata(c), 1.); }`, { side: T.DoubleSide, ...o });
    return { VOP, cu, COM, mat, lume, marea, copaci, asfalt, masina, cabina, umbra, halou, cerM, zare, DEF };
  };
})();
