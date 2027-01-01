// Lumina și materialele: cer, reflectoare, asfalt, vopsea. Totul se calculează în shader, fără efecte peste imagine, ca să meargă pe telefon.
// Coordonatele pistei: x = dreapta, y = sus, s = înainte. Reflectoarele stau la fiecare 36 m, pe rând în stânga și în dreapta.
(() => {
  const T = THREE, W = window;
  W.UTL = ({ fara, panou }) => {
    const on = k => fara.has(k) ? 0 : 1, DEF = { RUG: on('rugozitate'), NORM: on('normale'), ZG: on('zgomot'), OCL: on('ocluzie'), CONT: on('contur'), CEATA: on('ceata'), REFL: on('reflexie'), ACES: fara.has('neutru') ? 1 : 0 };
    const COM = { uT: { value: 0 }, uExp: { value: 1.18 }, tPan: { value: panou }, uBoost: { value: 0 } };
    const COMUN = `
      #define PAS 36.
      #define PI 3.14159265
      uniform float uT, uExp, uBoost; uniform sampler2D tPan;
      const vec2 AP = vec2(-.2079, .9781);           // unde apune soarele: în fața ta la start și la final
      const vec3 LAMPA = vec3(1., .955, .87) * 1250.;
      float h1(float n) { return fract(sin(mod(n, 971.) * 12.9898) * 43758.5453); }
      float h2(vec2 p) { return fract(sin(dot(mod(p, 977.), vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 cer(vec3 d) {
        float c = dot(d.xz, AP) / max(length(d.xz), .001) * .5 + .5, w = c * c; w *= w; float t = clamp(d.y, 0., 1.);
        vec3 a = mix(vec3(.085, .075, .20), vec3(1.55, .46, .13), w), b = mix(vec3(.060, .062, .19), vec3(.62, .13, .24), w);
        vec3 r = mix(a, b, smoothstep(0., .13, t)); r = mix(r, mix(vec3(.022, .030, .115), vec3(.075, .040, .165), w), smoothstep(.07, .34, t)); return mix(r, vec3(.006, .010, .040), smoothstep(.26, .85, t));
      }
      float bazin(vec3 p, vec3 n) {
        float k = floor(p.z / PAS), E = 0.;
        for (int i = 0; i < 2; i++) { float q = k + float(i), sd = mod(q, 2.) * 2. - 1.; vec3 L = vec3(sd * 17. - p.x, 13. - p.y, q * PAS - p.z); float w = 1. - clamp(L.z * L.z / (PAS * PAS), 0., 1.), d2 = dot(L, L) + 1.; E += w * w * max(dot(n, L), 0.) / (d2 * sqrt(d2)); }
        return E;
      }
      vec3 jur(float ny) { return mix(vec3(.040, .032, .040), vec3(.105, .100, .215), ny * .5 + .5); }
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
          float d = length(v), f = 1. - exp(-pow(d / 620., 1.6)); return mix(c, cer(vec3(-v.x, .03 * d, -v.z) / max(d, .01)) * .62, f);
        #else
          return c;
        #endif
      }
      // panourile luminoase văzute în oglindă: unde lovește raza peretele de la 15,2 m
      vec3 panouri(vec3 p, vec3 r, float k, float mat) {
        if (abs(r.x) < .03) return vec3(0.); float d = sign(r.x), t = (d * 15.2 - p.x) / r.x, ds = r.z * t; t = (d * 15.2 + k * ds * ds * .5 - p.x) / r.x; if (t < 0. || t > 260.) return vec3(0.); ds = r.z * t;
        float y = p.y + r.y * t, m = .05 + mat * t * .03; return texture2D(tPan, vec2(-d * (p.z + ds) / 44., clamp((y - .22) / .98, .02, .98)), 1. + mat * 6.).rgb * smoothstep(-m, m, y - .22) * (1. - smoothstep(1.2 - m, 1.2 + m, y));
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
      varying vec3 vC, vN, vW, vP; varying vec2 vU; varying float vE; uniform sampler2D tTex; uniform float uEm;
      void main() {
        vec3 a = vC;
        #ifdef TEX
          vec4 t = texture2D(tTex, vU); a *= t.rgb;
          #ifdef ALFA
            if (t.a < .02) discard;
          #endif
        #endif
        vec3 n = normalize(vN);
        vec3 c = a * (LAMPA * bazin(vP, n) + jur(n.y) * 1.5 + vec3(.34, .10, .10) * exp(-abs(abs(vP.x) - 15.2) * .5) * step(vP.y, 3.)); c = mix(c, a, vE); c += a * uEm;
        #ifdef FRUNZE
          vec3 v = normalize(vW); float s = max(dot(-v.xz, AP), 0.); c += a * vec3(1.6, .55, .2) * s * s * s * (.35 + .65 * (1. - abs(n.y)));
        #endif
        c = gata(departe(c, vW));
        #ifdef ALFA
          gl_FragColor = vec4(c, t.a);
        #else
          gl_FragColor = vec4(c, 1.);
        #endif
      }`;
    const lume = ({ tex, em = 0, def, ...o } = {}) => mat(LUME_V, LUME_F, { side: T.DoubleSide, ...o, def: { ...(tex ? { TEX: 1 } : {}), ...def }, uni: { tTex: { value: tex || null }, uEm: { value: em } } });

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
        nn *= 1. - ud * .9; vec3 n = normalize(vec3(nn.x, 1., nn.y)), v = normalize(vV);
        vec3 alb = vec3(.082, .081, .090) * (.62 + .76 * a.b) * (.66 + .68 * m.b) * (1. - .55 * gum) * (1. - .42 * ud);
        float aa = fwidth(x) + .004, e = abs(x), ln = smoothstep(6.70 - aa, 6.70 + aa, e) * (1. - smoothstep(6.95 - aa, 6.95 + aa, e)); alb = mix(alb, vec3(.72), ln * (.72 + .28 * a.b)); rg = mix(rg, .4, ln);
        float rost = (1. - smoothstep(.006, .016 + aa, abs(x + .02 * sin(s * .7)))) * .3; alb *= 1. - rost;
        vec3 p = vec3(x, 0., s), c = alb * (LAMPA * bazin(p, n) + jur(1.) * 1.5);
        // ce se vede în oglindă: cerul, reflectoarele, panourile
        vec3 r = reflect(-v, n); r.y = max(r.y, .012); float nv = clamp(dot(n, v), 0., 1.), al = max(rg * rg, .012), F = (.045 + .955 * pow(1. - nv, 5.)) * mix(.46, 1., smoothstep(.55, .10, rg));
        vec3 rw = vec3(-vH.y * r.x + vH.x * r.z, r.y, vH.x * r.x + vH.y * r.z), og = cer(rw) * .85;
        float t = 13. / r.y, ds = r.z * t, qx = x + r.x * t - K * ds * ds * .5, qs = s + ds, sp = 0., k0 = floor(qs / PAS + .5);
        if (ds > -60. && ds < 900.) for (int i = -1; i <= 1; i++) { float k = k0 + float(i), dx = (qx - (mod(k, 2.) * 2. - 1.) * 17.) / 13., dv = (qs - k * PAS) * r.y * r.y / 13.; sp += exp(-(dv * dv + dx * dx * .35) / (4. * al * al + .00006)); }
        og += vec3(1., .94, .84) * sp * min(4.2, .30 / (al + .02)) * exp(-max(ds, 0.) / 420.);
        og += panouri(p, r, K, rg) * 1.5;
        c += og * F; c = gata(departe(c, vW)); gl_FragColor = vec4(c, 1.);
      }`, { uni: { tDet: { value: tDet }, tMac: { value: tMac } } });

    // ---------- mașinile ----------
    const MAS_V = `
      attribute vec3 color; attribute vec4 aM, aT, aC; attribute vec3 aD; attribute float aO; attribute vec2 aL; uniform float uY0; uniform vec3 uV2[10];
      varying vec3 vA2, vC, vL, vNl, vN, vV, vP, vD, vA; varying vec4 vM; varying vec2 vH, vG; varying float vO, vE0;
      void main() {
        vec4 w = instanceMatrix * vec4(position, 1.); vec3 d = w.xyz - instanceMatrix[3].xyz; vN = normalize(mat3(instanceMatrix) * normal); vV = cameraPosition - w.xyz; float y = d.y + uY0;
        #ifdef OGLINDA
          vN.y = -vN.y; vV.y = -vV.y; y = -y;
        #endif
        vL = position; vNl = normal; vC = color; vM = aM; vO = aO; vH = aT.zw; vG = aL; vA = aC.rgb; vD = vec3(aD.xy, aC.a); vA2 = uV2[int(aD.y + .5)];
        vP = vec3(aT.x + dot(d, vec3(-aT.w, 0., aT.z)), y, aT.y + dot(d, vec3(aT.z, 0., aT.w))); vE0 = bazin(vec3(vP.x, 0., vP.z), vec3(0., 1., 0.)); gl_Position = projectionMatrix * viewMatrix * w;
      }`;
    const MAS_F = `
      varying vec3 vA2, vC, vL, vNl, vN, vV, vP, vD, vA; varying vec4 vM; varying vec2 vH, vG; varying float vO, vE0; uniform sampler2D tDec; uniform float uOg;
      vec4 dec(vec2 u, vec4 r) { float e = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); vec2 q = (r.xy + clamp(u, 0., 1.) * r.zw) / vec2(1024., 512.); return texture2D(tDec, vec2(q.x, 1. - q.y)) * e; }
      float mar(float d) { float a = fwidth(d); return smoothstep(-a, a, d); }
      void main() {
        vec3 N = normalize(vN), v = normalize(vV), alb = vC; float gl = vM.x, me = vM.y, pa = vM.z, em = vM.w;
        #ifdef EU
          vec3 rosu = vec3(.74, .006, .018);
          if (pa > .25) alb = pa > .75 ? vec3(.0065, .0065, .0085) : rosu;
          #ifndef ROATA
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
        vec3 Nt = vec3(dot(N, vec3(-vH.y, 0., vH.x)), N.y, dot(N, vec3(vH.x, 0., vH.y))), R = reflect(-v, N), Rt = vec3(dot(R, vec3(-vH.y, 0., vH.x)), R.y, dot(R, vec3(vH.x, 0., vH.y)));
        #if OCL
          float ao = vO * mix(.42, 1., smoothstep(0., .34, vP.y)), ao2 = clamp(ao * 1.55 - .08, 0., 1.);
        #else
          float ao = 1., ao2 = 1.;
        #endif
        float nv = clamp(dot(N, v), 0., 1.), fr = pow(1. - nv, 5.);
        vec3 dif = alb * (1. - me) * (LAMPA * .58 * bazin(vP, Nt) * mix(.35, 1., ao) + (jur(N.y) * 2.2 + vec3(.9, .30, .12) * pow(max(dot(N.xz, AP), 0.), 2.) * .5) * ao);
        vec3 env = R.y > 0. ? cer(R) : LAMPA * vE0 * .085 * vec3(1., .98, 1.) * smoothstep(0., .25, -R.y) + cer(vec3(R.x, .01, R.z)) * .5 * (1. - smoothstep(0., .2, -R.y));
        float kk = mix(14., 620., gl * gl), q0 = floor(vP.z / PAS + Rt.z / max(Rt.y, .12) * 13. / PAS), sp = 0.;
        for (int i = 0; i < 2; i++) { float k = clamp(q0, floor(vP.z / PAS) - 3., floor(vP.z / PAS) + 3.) + float(i); vec3 L = normalize(vec3((mod(k, 2.) * 2. - 1.) * 17., 13., k * PAS) - vP); sp += exp((dot(Rt, L) - 1.) * kk); }
        env += vec3(1., .96, .9) * sp * mix(.5, 11., gl * gl); env += panouri(vP, Rt, 0., 1. - gl) * 1.7;
        vec3 F0 = mix(vec3(.042), vec3(.55, .56, .6), me), F = F0 + (1. - F0) * fr; vec3 c = dif + env * F * mix(.25, 1., gl) * ao2;
        #if CONT // contur cald, subțire, mai tare spre apus
          c += vec3(1.25, .42, .18) * pow(1. - nv, 3.6) * ao2 * (.06 + .5 * max(dot(-v.xz, AP), 0.)) * gl * .5;
        #endif
        #ifndef ROATA
          vec3 rl = vL - vec3(0., .36, -2.55); vec3 lc = mix(vec3(1., .03, .05), vec3(1., .55, .05), vG.y); c += (alb + .03) * lc * vG.x * ao * .22 / (.05 + dot(rl, rl) * 2.2); c = mix(c, lc * (.8 + vG.x * .55), em);
          #ifdef EU
            c += vec3(1., .22, .08) * uBoost * ao * .35 / (.05 + dot(rl, rl) * 2.2) * (alb + .04);
          #endif
        #endif
        #ifdef OGLINDA
          float f = exp(-max(vP.y, 0.) * 1.15) * (.06 + .94 * pow(1. - clamp(normalize(vV).y * -1., 0., 1.), 4.)); gl_FragColor = vec4(gata(c) * f * uOg * (.55 + .45 * sin(vP.z * 1.7 + sin(vP.x * 2.1) * 2.)), 1.);
        #else
          gl_FragColor = vec4(gata(departe(c, vV)), 1.);
        #endif
      }`;
    const masina = (tDec, { eu, roata, oglinda, y0 = 0, V2 } = {}) => mat(MAS_V, MAS_F, { def: { ...(eu ? { EU: 1 } : {}), ...(roata ? { ROATA: 1 } : {}), ...(oglinda ? { OGLINDA: 1 } : {}) }, uni: { tDec: { value: tDec }, uY0: { value: y0 }, uV2: { value: V2 || Array.from({ length: 10 }, () => new T.Color(1, 1, 1)) }, uOg: { value: .5 } }, ...(oglinda ? { side: T.BackSide, blending: T.AdditiveBlending, depthWrite: false, depthFunc: T.GreaterDepth } : {}) });

    // ---------- umbrele: două reflectoare, deci două umbre care se rotesc pe lângă mașină ----------
    const umbra = tSil => mat(`attribute vec4 aT; varying vec2 vL; varying vec2 vP; void main() { vL = position.xz; vec4 w = instanceMatrix * vec4(position, 1.); vP = vec2(aT.x - position.x, aT.y + position.z); gl_Position = projectionMatrix * viewMatrix * w; }`, `
      varying vec2 vL, vP; uniform sampler2D tSil; vec3 sil(vec2 p, float b) { return texture2D(tSil, p / vec2(3.2, 7.2) + .5, b).rgb; }
      void main() {
        float k = floor(vP.y / PAS), E = .42, S = .42; for (int i = 0; i < 2; i++) { float q = k + float(i); vec3 L = vec3((mod(q, 2.) * 2. - 1.) * 17. - vP.x, 13., q * PAS - vP.y); float w = 1. - clamp(L.z * L.z / (PAS * PAS), 0., 1.), d = dot(L, L), e = w * w * 13. / (d * sqrt(d)) * 900.; vec2 o = vec2(-L.x, L.z) / 13.; float um = (1. - sil(vL + o * .14, 0.).r) * (1. - sil(vL + o * .5, .8).g) * (1. - sil(vL + o * .95, 1.4).b); E += e; S += e * um; }
        float a = 1. - S / E, c = sil(vL, 1.5).r; a = 1. - (1. - a * .9) * (1. - c * c * .8); gl_FragColor = vec4(vec3(.004, .004, .012), a);
      }`, { uni: { tSil: { value: tSil } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

    // ---------- lumini cu halou (ține loc de bloom, doar la lămpi) ----------
    const halou = (o = {}) => mat(`attribute vec4 aP, aC; varying vec2 vU; varying vec4 vC; uniform float uRap;
      void main() { vec4 w = viewMatrix * vec4(aP.xyz, 1.); float d = -w.z; w.xyz *= 1. - min(1.2, d * .2) / max(d, .1); float r = max(aP.w, d * .0042); vU = position.xy * 2.; vC = aC; vC.rgb *= smoothstep(1.5, 9., d) * exp(-d / 560.); w.xy += position.xy * r * vec2(1., 1. + aC.a); gl_Position = projectionMatrix * w; }`, `
      varying vec2 vU; varying vec4 vC; void main() { float d = length(vU), g = exp(-d * d * 26.) * 1.3 + .34 * exp(-d * 4.6) + .16 * exp(-abs(vU.y) * 46.) * exp(-abs(vU.x) * 3.4); g *= smoothstep(1., .55, d); gl_FragColor = vec4(vC.rgb * g, 1.); }`, { blending: T.AdditiveBlending, transparent: true, depthWrite: false, ...o });

    // ---------- cerul, munții, orașul ----------
    const cerM = tNori => mat(`varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`, `
      varying vec3 vD; uniform sampler2D tNori;
      void main() { vec3 d = normalize(vD), c = cer(d); float w = dot(d.xz, AP) * .5 + .5; 
        c += vec3(1.5, .55, .16) * exp(-abs(d.y + .005) * 20.) * pow(w, 26.) * 1.5;
        float y = max(d.y, 0.), az = atan(d.x, d.z) / 6.2831853; vec2 t = texture2D(tNori, vec2(az * 3. + uT * .0006, pow(min(y / .62, 1.), .62))).rg; float n = smoothstep(.50, .82, t.r) * smoothstep(.0, .05, y) * (1. - smoothstep(.34, .6, y));
        vec3 nc = mix(vec3(.050, .045, .125), vec3(1.25, .33, .22), pow(w, 5.) * (1. - smoothstep(.05, .5, y))); c = mix(c, nc * (.55 + .9 * smoothstep(.45, .9, t.g)), n * .78);
        vec2 g = vec2(az * 420., d.y * 130.), id = floor(g); float h = h2(id); vec2 o = fract(g) - vec2(h1(h * 91.), h1(h * 57.)) * .7 - .15; c += vec3(.8, .85, 1.) * step(.955, h) * exp(-dot(o, o) * 90.) * smoothstep(.16, .5, d.y) * (1. - n) * (.5 + .5 * sin(uT * 2. + h * 60.)) * .8;
        gl_FragColor = vec4(gata(c), 1.); }`, { uni: { tNori: { value: tNori } }, side: T.BackSide, depthWrite: false });
    const zare = (o = {}) => mat(`attribute vec4 aB; varying vec3 vD; varying vec4 vB; varying vec2 vU; void main() { vD = position; vB = aB; vU = uv; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }`, `
      varying vec3 vD; varying vec4 vB; varying vec2 vU;
      void main() { vec3 d = normalize(vD), z = cer(vec3(d.x, .02, d.z)); vec3 c = mix(vec3(.010, .011, .035), z * .55, vB.x) * (1. - .25 * vU.y * vB.x);
        if (vB.y > 0.) { vec2 g = vU * vB.zw, f = fract(g), id = floor(g); float a = smoothstep(.12, .3, f.x) * smoothstep(.88, .7, f.x) * smoothstep(.2, .38, f.y) * smoothstep(.85, .7, f.y), h = h2(id + vB.y * 313.); c += a * step(.52, h) * mix(vec3(1.1, .62, .25), vec3(.55, .75, 1.1), step(.9, h)) * (.25 + .75 * h1(h * 77.)) * .75; }
        c += z * exp(-max(d.y, 0.) * 34.) * .4; gl_FragColor = vec4(gata(c), 1.); }`, { side: T.DoubleSide, ...o });
    return { COM, mat, lume, asfalt, masina, umbra, halou, cerM, zare, DEF };
  };
})();
