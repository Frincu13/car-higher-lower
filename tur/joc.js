// Ultimul tur: stări, comenzi, sunet, afișaj. Regulile sunt în sim.js, desenul în grafica.js.
(async () => {
  const U = window.UT, UP = window.UTP, PILOT = window.UTCONDUS === 'pilot', $ = id => document.getElementById(id), { clamp, DT, START, FINISH, LAT, LUNG } = U;
  const Q = new URLSearchParams(location.search), BRAND = (Q.get('brand') || '').slice(0, 16).toUpperCase(), BCOL = /^[0-9a-f]{6}$/i.test(Q.get('culoare') || '') ? '#' + Q.get('culoare') : '#ffffff';
  const REDUS = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tine = { ia: (k, d) => { try { return JSON.parse(localStorage.getItem('ut_' + k)) ?? d; } catch { return d; } }, pune: (k, v) => { try { localStorage.setItem('ut_' + k, JSON.stringify(v)); } catch { /* fără stocare */ } } };
  let cal = Q.has('q') ? +Q.get('q') : 2; // calitatea: 2 tot, 1 fără plasa gardului și smocurile de iarbă, 0 și copaci mai puțini, rezoluție mică
  // textele de pe panouri se desenează cu fontul jocului, deci îl aștept (cel mult 2 secunde)
  if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('900 40px "Big Shoulders Display"').catch(() => {}), new Promise(r => setTimeout(r, 2000))]);
  const pas = p => $('go').style.setProperty('--p', p); pas(.5);
  // copacii sunt două imagini; dacă nu vin, jocul pornește fără ei
  const poza = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; }), poze = await Promise.race([Promise.all([poza('tur/copaci-c.webp'), poza('tur/copaci-r.webp')]), new Promise(r => setTimeout(() => r(null), 5000))]);
  // sponsorii de pe pistă: lista adevărată, dacă telefonul o are de pe celelalte pagini; altfel mărcile inventate, ca într-un joc
  const INV = [['KORVO', '#ffcc00', 'korvo'], ['Grivex', '#1fa2ff', 'grivex'], ['Ardeo', '#ff6a1a', 'ardeo'], ['Spumo', '#2ee6c4', 'spumo'], ['Centura', '#c9d2de', 'centura'], ['Pista 9', '#c08a5a', 'pista9']].map(([nume, culoare, f]) => ({ nume, culoare, logo: `img/sponsori/${f}.svg` }));
  const SPL = (() => { try { const v = JSON.parse(localStorage.getItem('frq_sponsori_v2')); const l = (v && !v.demo && v.lista || []).filter(s => s.logo && !/^https?:/.test(s.logo)); return l.length ? l : INV; } catch { return INV; } })(), spon = (await Promise.race([Promise.all(SPL.slice(0, 6).map(s => poza(s.logo).then(img => ({ ...s, img })))), new Promise(r => setTimeout(() => r([]), 2500))])).filter(s => s.img);
  pas(.75); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const G = window.UTG({ gazda: $('vw'), BRAND, BCOL, REDUS, poze, spon, fara: new Set((Q.get('fara') || '').split(',').filter(Boolean)) });

  // ---------- sunet ----------
  let AC = null, sun = tine.ia('sunet', true), mot = null;
  function pornesteSunet() {
    if (AC) { AC.state === 'suspended' && AC.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { AC = new C(); } catch { return; }
    const g = AC.createGain(), f = AC.createBiquadFilter(), o1 = AC.createOscillator(), o2 = AC.createOscillator(), g2 = AC.createGain(), m = AC.createGain(); f.type = 'lowpass'; f.Q.value = 3; o1.type = 'sawtooth'; o2.type = 'square'; g2.gain.value = .35; o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(m); g.gain.value = 0;
    const b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = AC.createBufferSource(), nf = AC.createBiquadFilter(), ng = AC.createGain(); n.buffer = b; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = .7; ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(m);
    const cmp = AC.createDynamicsCompressor(); m.connect(cmp); cmp.connect(AC.destination); m.gain.value = sun ? 1 : 0; o1.start(); o2.start(); n.start(); mot = { g, f, o1, o2, nf, ng, m, b };
  }
  const ton = (f0, f1, d, v, tip = 'sine', intarz = 0) => { if (!AC || !sun) return; const t = AC.currentTime + intarz, o = AC.createOscillator(), g = AC.createGain(); o.type = tip; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(mot.m); o.start(t); o.stop(t + d + .02); };
  const suier = (f, d, v, pan = 0) => { if (!AC || !sun) return; const t = AC.currentTime, n = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = mot.b; b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * .32, t + d); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + d * .25); g.gain.exponentialRampToValueAtTime(.001, t + d); n.connect(b); b.connect(g); if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(mot.m); } else g.connect(mot.m); n.start(t, Math.random()); n.stop(t + d + .05); };
  const vibra = p => { try { navigator.vibrate && sun && navigator.vibrate(p); } catch { /* nu toate telefoanele au */ } };

  // ---------- stare ----------
  let S = PILOT ? UP.nou(1) : U.nou(1), mod = 'start', tx = 0, robot = null, acu = 0, ult = 0, prev = null, tremur = 0, intro = 0, tFin = 0, clip = 0;
  const zi = () => { const d = new Date(); return d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate(); }, samanta = +Q.get('s') || zi();
  let cockpit = Q.has('cockpit') || tine.ia('camera', 'spate') === 'cockpit'; // de unde vezi cursa
  const scrieCamera = () => { $('cams').textContent = cockpit ? 'Cameră: cockpit' : 'Cameră: spate'; };
  const schimbaCamera = () => { if (!G.cabina || (mod !== 'joc' && mod !== 'pauza')) return; cockpit = !cockpit; tine.pune('camera', cockpit ? 'cockpit' : 'spate'); scrieCamera(); if (mod === 'pauza') desenPauza(); };
  const desenPauza = () => G.desen(0, acu / DT, { S, p: prev || copie(), mod: 'joc', intro, tFin, tremur: 0, cockpit, linie: AJ.linie, fant: AJ.fant ? undeF(S.t) : null });
  // după linia de sosire pauza nu mai are rost: rezultatul se scrie pe loc, ca premiile să nu se piardă
  const pauza = () => { if (mod !== 'joc') return; if (S.gata) { tFin = 0; gata(); } else ecran('pauza'); };
  let stiu = tine.ia('stiu', 0), pas1 = 0, foc = 0, focT = 0, finY = 0; // foc = câte artificii mai sunt de aprins
  // condusul complet: ajutoare, linia ideală, cât de tari sunt adversarii (se potrivesc singuri după rezultate)
  const AJ = { gaz: 0, frana: 0, volan: 0, linie: 2, fant: 1, ...tine.ia('ajutoare', {}) }; let nivel = clamp(+tine.ia('nivel', -.2) || 0, -.45, .3), stiuP = +tine.ia('stiuP', 0) || 0; // stiuP = la câte curse ai primit îndrumări
  const cmd = PILOT ? window.UTCMD({ $, tine, joc: () => mod === 'joc' && !robot, ajutor: () => AJ }) : null, masinaMea = () => AT ? AT.masina() : { M: {}, rival: {} }; let AT = null, dinPauza = false;
  const pune = (() => { const m = new Map(); return (el, k, v) => { const c = m.get(el) || m.set(el, {}).get(el); if (c[k] === v) return; c[k] = v; if (k === 'text') el.textContent = v; else if (k === 'hidden') el.hidden = v; else if (k[0] === '.') el.classList.toggle(k.slice(1), v); else el.style.setProperty(k, v); }; })();
  const mesaj = (t, cls = '', sub = '') => { const m = $('msg'); m.textContent = ''; const s = document.createElement('span'); s.className = cls; s.textContent = t; if (sub) { const k = document.createElement('small'); k.textContent = sub; s.appendChild(k); } m.appendChild(s); };
  const salt = (el, c) => { el.classList.remove('sus', 'jos'); void el.offsetWidth; el.classList.add(c); };
  const copie = () => ({ s: S.s, x: S.x, psi: S.psi || 0, r: S.riv.map(a => [a.s, a.x]) });
  const ecran = m => { mod = m; $('start').hidden = m !== 'start'; $('fin').hidden = m !== 'fin'; $('pauza').hidden = m !== 'pauza'; $('setari').hidden = true; $('hud').hidden = !(m === 'joc' || m === 'pauza'); $('cmd').hidden = !PILOT || $('hud').hidden; if (cmd && m !== 'joc') cmd.lasa(); if (m !== 'joc') { pune($('aer'), 'hidden', true); pune($('ind'), 'hidden', true); pune($('deget'), 'hidden', true); } };
  const rec = () => tine.ia('record', null), fmt = t => { const m = t / 60 | 0, s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2).replace('.', ',')}`; };
  const scrieRecord = () => { if (PILOT) return; const r = rec(); $('rec').textContent = r ? `Recordul tău: locul ${r.loc}, în ${fmt(r.t)}` : ''; };
  function incepe() {
    S = PILOT ? UP.nou(Q.has('s') ? samanta : Date.now() % 1e9 | 0, { ...masinaMea(), nivel: (AT ? AT.nivel() : .1) + clamp(nivel, -.45, .3) }) : U.nou(samanta); if (PILOT) { drum = []; fant = tine.ia(cheieF(), null); indT = ''; indP = 0; G.linieNoua(S.M); S.sect0 = (AT && AT.st.recorduri[window.UTPISTA + '_' + AT.st.clasa] || {}).sect; } tx = 0; acu = 0; prev = copie(); intro = 1.5; tremur = 0; tFin = 0; pas1 = 0; foc = 0; pornesteSunet(); $('msg').textContent = ''; ecran('joc'); $('loc').hidden = false; pune($('locn'), 'text', '20'); mesaj('Locul 20', '', 'Ai un singur tur'); ton(330, 330, .12, .2, 'square'); ton(660, 660, .25, .2, 'square', .18);
    if (Q.has('auto') && PILOT) robot = UP.robot({ incepator: { ritm: .82, intarz: .25, er: 1.1, erV: .06 }, mediu: { ritm: .91, intarz: .18, er: .7, erV: .03 }, bun: { ritm: .965, intarz: .1, er: .25 } }[Q.get('auto')] || {}); else if (Q.has('auto')) robot = U.robot({ incepator: { iese: 11, er: 2.2, lene: .28 }, mediu: { iese: 7, er: 1.1, lene: .16 }, bun: { iese: 5, er: .6, lene: .09 } }[Q.get('auto')] || { iese: 7, er: 1.1, lene: .16 });
  }
  // locul final se numără de la 20 în jos, apoi se așază
  function numara(loc) { const el = $('fln'), t0 = performance.now(), d = REDUS ? 0 : 260 + 32 * (20 - loc); el.classList.remove('asezat'); const f = t => { if (mod !== 'fin' && t - t0 > 60) { el.textContent = loc; return; } const q = d ? clamp((t - t0) / d, 0, 1) : 1; el.textContent = Math.round(20 + (loc - 20) * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(f); else if (!REDUS) el.classList.add('asezat'); }; f(t0); }
  function gata() {
    const r = rec(), nou = PILOT ? false : !r || S.locFin < r.loc || (S.locFin === r.loc && S.tFin < r.t - .004); if (nou) tine.pune('record', { loc: S.locFin, t: S.tFin }); scrieRecord();
    numara(S.locFin); $('fl').classList.toggle('podium', S.locFin <= 3); $('fct').textContent = S.locFin === 1 ? 'Ai câștigat!' : S.locFin <= 3 ? 'Podium!' : 'Locul'; $('frec').hidden = !nou || !r;
    $('fst').innerHTML = `<div><b>${fmt(S.tFin)}</b><span>timp</span></div><div><b>${Math.max(0, S.dep)}</b><span>depășiri</span></div>` + (PILOT ? `<div><b>${Math.round(S.vmax * 3.6)}</b><span>km/h maxim</span></div>` : `<div><b>${S.perf}</b><span>la limită</span></div>`); const conteaza = !robot || Q.has('cariera'); if (PILOT && conteaza) tine.pune('nivel', nivel = clamp(nivel + (S.locFin <= 3 ? .09 : S.locFin <= 8 ? .03 : S.locFin > 14 ? -.12 : -.02), -.45, .3)); if (AT && conteaza) { const k = AT.st.recorduri[window.UTPISTA + '_' + AT.st.clasa]; if (!k || S.tFin < k.t) tine.pune(cheieF(), drum); } if (AT && conteaza) AT.dupa({ loc: S.locFin, loc0: S.loc0, dep: S.dep, drs: S.drsNr, curat: !!S.curat && !S.iesiri, vmax: Math.round(S.vmax * 3.6), pista: window.UTPISTA, t: S.tFin, sect: S.sect }); $('spre').hidden = !AT || !conteaza; if (PILOT && !robot) tine.pune('stiuP', ++stiuP); $('msg').textContent = ''; setTimeout(() => { const a = $('fl').getBoundingClientRect(), b = $('fst').getBoundingClientRect(); if (b.top > a.bottom) finY = (a.bottom * .8 + b.top * 1.2) / 2 / innerHeight; }, 0); tine.pune('stiu', stiu = Math.max(stiu, S.perf ? 2 : 1)); ecran('fin');
  }
  if (PILOT) for (const id of ['drs', 'ers']) $(id).addEventListener('contextmenu', e => e.preventDefault()); $('go').onclick = $('iar').onclick = $('renu').onclick = incepe; $('cams').onclick = schimbaCamera;
  // pauza și camera răspund la atingere, nu la clic: cu două degete pe comenzi, al treilea nu mai dă clic
  for (const [id, f] of [['pz', pauza], ['cam', schimbaCamera]]) { const b = $(id); b.addEventListener('pointerdown', e => { if (e.button > 0) return; e.stopPropagation(); f(); }); b.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); b.onclick = e => { if (e.detail === 0) f(); }; }
  // după ce o listă se redesenează, tastatura rămâne pe același buton
  addEventListener('click', e => { const b = e.detail === 0 && e.target.closest && e.target.closest('button'); if (!b || b.isConnected) return; const k = Object.entries(b.dataset).map(([a, v]) => `[data-${a}="${CSS.escape(v)}"]`).join(''), n = k && document.querySelector('button' + k); if (n) n.focus({ preventScroll: true }); });
   $('cam').hidden = $('cams').hidden = !G.cabina; scrieCamera(); $('cont').onclick = () => { ecran('joc'); ult = 0; pornesteSunet(); };
  // Înapoi (butonul telefonului): din cursă pune pauză, din pauză sau de la final duce la început, de acolo la Jocuri.
  const laInceput = () => { S = PILOT ? UP.nou(1) : U.nou(1); tx = 0; acu = 0; prev = copie(); foc = 0; tFin = 0; tremur = 0; intro = 0; $('msg').textContent = ''; scrieRecord(); G.aseaza(S.x); ecran('start'); if (AT) AT.arata('acasa'); };
  const pasNou = () => history.pushState({ frq: 1 }, ''); if (!(history.state && history.state.frq)) { history.replaceState({ frqBaza: 1 }, ''); pasNou(); }
  addEventListener('popstate', () => { if (!$('setari').hidden) { inchideSetari(); pasNou(); return; } if (mod === 'start' && AT && AT.desch) { AT.inchide(); pasNou(); return; } if (mod === 'start' && AT && AT.ec !== 'acasa') { AT.arata('acasa'); pasNou(); return; } if (mod === 'start') { location.replace('index.html#jocuri'); return; } if (mod === 'joc') pauza(); else laInceput(); pasNou(); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href]'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); location.replace(a.href); } });
  const scrieSunet = () => { $('sun').textContent = sun ? 'Sunet: pornit' : 'Sunet: oprit'; if (mot) mot.m.gain.value = sun ? 1 : 0; }; $('sun').onclick = () => { sun = !sun; tine.pune('sunet', sun); scrieSunet(); }; scrieSunet();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pauza(); AC && AC.suspend(); } else if (AC && mod !== 'pauza') AC.resume(); });

  // setările de condus: ajutoarele și condusul simplu, cu un deget
  const RAND = [['gaz', 'Gazul se apasă singur', 'Tu doar virezi și frânezi'], ['frana', 'Ajutor la frână', 'Frânează singură când intri prea tare'], ['volan', 'Ajutor la volan', 'Te ține aproape de linie'], ['linie', 'Linia ideală', ''], ['fant', 'Fantoma ta', 'Cel mai bun tur al tău, lângă tine'], ['simplu', 'Condus cu un deget', 'Fără pedale, pe circuitul clasic']];
  const scrieAj = () => { $('aj').innerHTML = RAND.filter(r => PILOT || r[0] === 'simplu').map(([k, t, s]) => { const v = k === 'simplu' ? !PILOT : AJ[k]; return k === 'linie' ? `<div class="ajr"><div><b>${t}</b></div><div class="seg" role="group" aria-label="${t}">${[[2, 'Toată'], [1, 'Frânare'], [0, 'Fără']].map(([n, x]) => `<button data-l="${n}" class="${v === n ? 'on' : ''}" aria-pressed="${v === n}">${x}</button>`).join('')}</div></div>` : `<button class="ajr" role="switch" aria-checked="${!!v}" data-a="${k}"><div><b>${t}</b><span>${s}</span></div><i class="com ${v ? 'on' : ''}"></i></button>`; }).join(''); };
  const inchideSetari = () => { $('setari').hidden = true; $(dinPauza ? 'pauza' : 'start').hidden = false; if (dinPauza) desenPauza(); else if (AT) AT.arata(AT.ec); }, deschideSetari = p => { dinPauza = p; $(p ? 'pauza' : 'start').hidden = true; $('setari').hidden = false; scrieAj(); };
  $('setb').onclick = () => deschideSetari(false); $('setp').onclick = () => deschideSetari(true); $('setg').onclick = inchideSetari;
  $('aj').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) AJ.linie = +b.dataset.l; else if (b.dataset.a === 'simplu') { tine.pune('condus', PILOT ? 'simplu' : 'pilot'); const q = new URLSearchParams(location.search); q.delete('condus'); location.replace(location.pathname + (q.toString() ? '?' + q : '')); return; } else AJ[b.dataset.a] = AJ[b.dataset.a] ? 0 : 1; tine.pune('ajutoare', AJ); scrieAj(); };
  const atelier = () => window.UTGJ({ $, K: window.UTK, G, tine, ton, suier, vibra, REDUS, PISTE: window.UTPISTE, pistaAcum: window.UTPISTA });
  if (PILOT) try { AT = atelier(); } catch { try { localStorage.setItem('ut_cariera_stricata', localStorage.getItem('ut_cariera') || ''); localStorage.removeItem('ut_cariera'); } catch { /* fără stocare */ } AT = atelier(); } // salvarea care nu se poate citi se pune deoparte
  $('meniu').onclick = laInceput; $('spre').onclick = () => { const e = $('spre').dataset.spre; laInceput(); AT.arata(e); };
  // degetul mută mașina cât se mută și el; nu contează unde îl pui
  let deg = null; const taste = {};
  addEventListener('pointerdown', e => { if (PILOT || mod !== 'joc' || e.target.closest('button')) return; deg = { id: e.pointerId, x: e.clientX, tx }; pune($('deget'), 'hidden', true); });
  addEventListener('pointermove', e => { if (!deg || e.pointerId !== deg.id) return; const lim = LAT + 2, v = deg.tx + (e.clientX - deg.x) * 15.5 / (Math.min(innerWidth, 460) * .74); tx = clamp(v, -lim, lim); if (v !== tx) { deg.x = e.clientX; deg.tx = tx; } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (deg && e.pointerId === deg.id) deg = null; });
  addEventListener('keydown', e => { taste[e.key] = 1; if ((e.key === ' ' || e.key === 'Enter') && !(e.target.closest && e.target.closest('a,button')) && mod !== 'joc' && $('setari').hidden && !(AT && mod === 'start' && (AT.desch || AT.ec !== 'acasa'))) { e.preventDefault(); mod === 'pauza' ? $('cont').click() : incepe(); } if (e.key === 'Escape') pauza(); if ((e.key === 'c' || e.key === 'C') && !e.repeat && !e.ctrlKey && !e.metaKey) schimbaCamera(); }); addEventListener('keyup', e => { taste[e.key] = 0; });
  addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

  function evenimente() {
    for (const e of S.ev) {
      if (e.tip === 'prins') { suier(700, .3, .12); }
      else if (e.tip === 'plin') { ton(880, 1320, .12, .16, 'triangle'); vibra(12); }
      else if (e.tip === 'iesire') { suier(2400, .55, .3 + .3 * e.inc); ton(180, 520, .35, .14, 'sawtooth'); if (e.nota === 2) { mesaj('La limită!', 'c'); ton(1046, 1046, .09, .16, 'triangle'); ton(1568, 1568, .16, .16, 'triangle', .08); vibra([14, 30, 22]); } else vibra(10); }
      else if (e.tip === 'depasit') { if (S.dep < 2 && S.t < 6) $('msg').textContent = ''; salt($('locn'), 'sus'); suier(1500, .32, .42, clamp((e.a.x - S.x) * .4, -.9, .9)); ton(520 + 50 * Math.min(8, e.lant), 780 + 60 * Math.min(8, e.lant), .1, .13, 'triangle'); if (S.loc <= 3) mesaj(S.loc === 1 ? 'Conduci!' : `Locul ${S.loc}`, 'c'); else if (e.lant >= 3 && e.lant % 2) mesaj(`${e.lant} la rând`); else if (e.mil) mesaj('La milimetru'); }
      else if (e.tip === 'pierdut') salt($('locn'), 'jos');
      else if (e.tip === 'drs') { ton(1320, 1320, .07, .1, 'square'); vibra(14); }
      else if (e.tip === 'drsPornit') { suier(1800, .35, .22); vibra(10); } else if (e.tip === 'ers') ton(240, 900, .3, .07, 'sawtooth');
      else if (e.tip === 'iarba') { suier(420, .35, .4); vibra(24); } else if (e.tip === 'zid') { tremur = Math.min(.35, .1 + e.im * .02); suier(420, .45, .6); ton(110, 38, .28, .4, 'square'); vibra(50); G.scantei(S.s + 1, S.x + e.d * .9, .35, 24, 'foc', S.v, 4, 1); G.scantei(S.s + 1, S.x + e.d * .8, .5, 7, 'carbon', S.v, 4, 1); if (e.im > 6) mesaj('Zid', 'r'); }
      else if (e.tip === 'sector') { const b = (S.sect0 || [])[e.n - 1]; if (b && e.n < 3) { const d = e.t - b; mesaj((d < 0 ? '−' : '+') + Math.abs(d).toFixed(2).replace('.', ','), d < 0 ? 'c' : ''); } }
      else if (e.tip === 'lovit') { tremur = .3; suier(500, .4, .6); ton(120, 40, .25, .4, 'square'); vibra(45); G.scantei(S.s + 2.4, S.x, .06, 30, 'foc', S.v, 5, 2); G.scantei(S.s + 2.4, S.x, .3, 8, 'carbon', S.v, 5, 1.9); mesaj('Contact', 'r'); }
      else if (e.tip === 'atins') { tremur = Math.max(tremur, .1); suier(900, .2, .4); vibra(18); G.scantei(S.s - .4, S.x - e.d, .10, 9, 'foc', S.v, 2.6, .3); G.scantei(S.s - .6, S.x - e.d, .4, 2, 'fum', S.v, .8, .3); }
      else if (e.tip === 'semnal') ton(1500, 1500, .05, .06, 'square');
      else if (e.tip === 'finish') { tFin = 1.9; mesaj(e.loc === 1 ? 'Victorie!' : e.loc <= 3 ? 'Podium!' : `Locul ${e.loc}`, e.loc <= 3 ? 'c' : ''); [523, 659, 784, 1046].forEach((f, i) => ton(f, f, .22, .2, 'triangle', i * .1)); vibra([30, 40, 30, 40, 80]); if (!REDUS && e.loc <= 10) { G.artificii(S.s, e.loc <= 3 ? 2 : 1); foc = e.loc <= 3 ? 9 : 2; } pune($('aer'), 'hidden', true); }
    }
  }

  // ---------- afișaj ----------
  const loculMasinii = new THREE.Vector3();
  // harta: circuitul văzut de sus, cu toate mașinile
  const harta = PILOT ? (() => { const c = $('harta'), x = c.getContext('2d'), X = [], Z = []; for (let s = START; s <= FINISH; s += 12) { X.push(U.la(U.X, s)); Z.push(U.la(U.Z, s)); } const a = Math.min(...X), b = Math.max(...X), d = Math.min(...Z), e = Math.max(...Z), k = 160 / Math.max(b - a, e - d), P = (u, w) => [92 - (u - (a + b) / 2) * k, 92 - (w - (d + e) / 2) * k], dr = l => { x.beginPath(); X.forEach((u, i) => { const [p, q] = P(u, Z[i]); i ? x.lineTo(p, q) : x.moveTo(p, q); }); x.lineWidth = l; x.stroke(); };
    return () => { x.clearRect(0, 0, 184, 184); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = 'rgba(10,10,12,.55)'; dr(13); x.strokeStyle = 'rgba(255,255,255,.85)'; dr(4.5); const pt = (s, r, f) => { const [p, q] = P(U.la(U.X, s), U.la(U.Z, s)); x.beginPath(); x.arc(p, q, r, 0, 7); x.fillStyle = f; x.fill(); }; for (const r of S.riv) pt(r.s, 5, '#0a0a0c'); for (const r of S.riv) pt(r.s, 3.4, '#ffd166'); const [p, q] = P(U.la(U.X, S.s), U.la(U.Z, S.s)); x.beginPath(); x.arc(p, q, 10, 0, 7); x.fillStyle = '#0a0a0c'; x.fill(); pt(S.s, 7.5, '#ed1b2f'); }; })() : null; let hT = 0;
  function hudPilot() { if (--hT < 0) { hT = 5; harta(); let g = 1e9; for (const a of S.riv) if (a.s > S.s) g = Math.min(g, Math.max(0, a.s - S.s - LUNG)); pune($('difn'), 'text', g < 400 && !S.gata ? (g / Math.max(12, S.v)).toFixed(1).replace('.', ',') + ' s' : ''); pune($('dif'), 'hidden', !(g < 400) || S.gata); }
    const d = $('drs'); if (d.disabled === S.drsOk) d.disabled = !S.drsOk; pune(d, '.gata', S.drsOk && !S.drs); pune(d, '.mers', S.drs); pune($('ers'), '--f', S.E.toFixed(2)); pune($('ers'), '.mers', S.ers); if (cmd) pune($('volz'), '--d_', (cmd.st.vol * 52).toFixed(0) + 'px'); pune($('cmd'), 'hidden', S.gata);
    if (!robot && !S.gata && stiuP < 3) { let t = ''; if (S.t < 9 && S.gaz < .1 && !AJ.gaz) t = IN.g; else if (S.t < 14 && pas1 < 2) { if (Math.abs(cmd.st.vol) > .3) pas1++; t = IN.v; } else if (S.v > UP.lp(S.prEu, S.s + 20) * 1.06 && S.fr < .1) t = IN.f; else if (S.drsOk && !S.drs && !S.drsNr) t = IN.d; else if (S.E > .95 && S.t > 20 && Math.abs(U.la(U.K, S.s)) < .002) t = IN.e; if (t !== indT && S.t > indP) { indT = t; indP = S.t + (t ? .9 : 0); } pune($('ind'), 'text', indT); pune($('ind'), 'hidden', !indT); } else pune($('ind'), 'hidden', true); }
  let indT = '', indP = 0; const TAST = matchMedia('(hover: hover) and (pointer: fine)').matches, IN = TAST ? { g: 'Ține ↑ pentru gaz', v: '← și → pentru volan', f: 'Roșu pe linie: frânează cu ↓', d: 'Apasă E pentru DRS', e: 'Ține Spațiu pentru ERS' } : { g: 'Ține apăsat gazul', v: 'Trage stânga-dreapta ca să virezi', f: 'Roșu pe linie: frânează', d: 'Apasă DRS', e: 'Ține ERS pentru putere' };
  // fantoma: drumul celui mai bun tur al tău pe circuitul și cu mașina asta, notat de 5 ori pe secundă
  let drum = [], fant = null; const cheieF = () => 'fant_' + window.UTPISTA + '_' + (AT ? AT.st.clasa : 0);
  const undeF = t => { if (!fant || t < 0) return null; const q = t * 5, i = q | 0; if (i * 2 + 3 >= fant.length) return null; const f = q - i; return [fant[i * 2] + (fant[i * 2 + 2] - fant[i * 2]) * f, fant[i * 2 + 1] + (fant[i * 2 + 3] - fant[i * 2 + 1]) * f]; };
  function hud() {
    pune($('locn'), 'text', String(S.loc)); pune($('vitn'), 'text', String(Math.round(S.v * 3.6))); pune($('progi'), 'transform', `scaleX(${clamp((S.s - START) / (FINISH - START), 0, 1).toFixed(3)})`);
    const v1 = loculMasinii, ar = !PILOT && (S.tinta || S.boost) && !S.gata && !G.cockpit; // în cockpit o arată ledurile de pe volan
    pune($('aer'), 'hidden', !ar); if (ar) { const val = S.boost && !S.tinta ? S.E / U.V.energieMax : S.inc; v1.copy(G.EU); v1.y -= .1; v1.project(G.CAM); const bw = 106; pune($('aer'), 'transform', `translate(${clamp((v1.x + 1) / 2 * innerWidth - bw / 2, 8, innerWidth - bw - 8).toFixed(1)}px, ${Math.min(innerHeight - 30, (1 - v1.y) / 2 * innerHeight + innerHeight * .085).toFixed(1)}px)`); [...$('aer').children].forEach((c, i) => pune(c, '--f', clamp(val * 3 - i, 0, 1).toFixed(2))); pune($('aer'), '.plin', !!S.tinta && S.inc >= 1); }
    pune($('flux'), 'opacity', Math.max(0, S.lov).toFixed(2)); pune($('cam'), 'hidden', !G.cabina || !!S.gata); // după sosire camera e mereu afară
    if (PILOT) { hudPilot(); return; }
    // prima cursă: trei semne scurte, fiecare când e nevoie de el
    if (stiu < 2 && !robot) { let t = ''; if (pas1 === 0) { if (Math.abs(tx) > .8) pas1 = 1; pune($('deget'), 'hidden', !!deg || pas1 > 0 || intro > .7); } if (S.tinta) { t = S.inc > .45 || S.g < 7 ? 'Acum ieși!' : 'Stai în spatele lui'; } else if (S.dep === 0 && S.t > 1.6 && S.t < 9) t = 'Intră în dâra lui'; if (S.perf >= 2) { stiu = 2; tine.pune('stiu', 2); } pune($('ind'), 'text', t); pune($('ind'), 'hidden', !t || $('msg').querySelector('.c,.r') && S.t < 0); }
    else pune($('ind'), 'hidden', true);
  }
  function sunetMotor() { if (!mot) return; const t = AC.currentTime, v = mod === 'joc' ? S.v : 0, tr = [0, 30, 42, 54, 66, 78, 92, 120], g = tr.findIndex((a, i) => v < tr[i + 1]), r = clamp((v - tr[g]) / (tr[g + 1] - tr[g]), 0, 1), fr = 95 + 30 * g + 105 * r; mot.o1.frequency.setTargetAtTime(fr, t, .03); mot.o2.frequency.setTargetAtTime(fr * .5, t, .03); mot.f.frequency.setTargetAtTime(700 + 1500 * r + (S.boost ? 1300 : 0), t, .05); mot.g.gain.setTargetAtTime(mod === 'joc' ? .085 : 0, t, .08); mot.ng.gain.setTargetAtTime(mod === 'joc' ? .03 + S.aer * .13 + (S.boost ? .1 : 0) : 0, t, .08); mot.nf.frequency.setTargetAtTime(700 + S.aer * 500 + (S.boost ? 1200 : 0), t, .1); }

  // telefonul nu ține pasul: scad întâi umbrele, apoi rezoluția
  let mT = 0, mN = 0; const masoara = dt => { if (mod !== 'joc' || Q.has('q') || S.t < 1.5) return; mT += dt; mN++; if (mN >= 80) { if (mT / mN > 1 / 47 && cal > 0) { cal--; G.marime(cal); } mT = mN = 0; } };
  function pasi(dt) { acu += dt; while (acu >= DT) { prev = copie(); if (taste.ArrowLeft || taste.a) tx = clamp(tx - 15 * DT, -9, 9); if (taste.ArrowRight || taste.d) tx = clamp(tx + 15 * DT, -9, 9); if (PILOT) { UP.pas(S, robot ? robot(S) : cmd.citeste(S, DT)); if (!S.gata && S.t * 5 >= drum.length / 2) drum.push(+S.s.toFixed(1), +S.x.toFixed(2)); evenimente(); acu -= DT; continue; } if (robot) tx = robot(S); if (S.gata) tx *= .97; U.pas(S, tx); evenimente(); acu -= DT; } }
  function cadru(t) {
    requestAnimationFrame(cadru); if (clip) return; const brut = ult ? (t - ult) / 1000 : DT; ult = t; const dt = Math.min(.05, brut); if (document.hidden) return; un(dt, brut);
  }
  function un(dt, brut = dt) {
    if (mod === 'joc') { masoara(Math.min(.2, brut)); if (intro > 0) intro = Math.max(0, intro - dt); tremur = Math.max(0, tremur - dt * 2.6); pasi(dt); if (S.gata && tFin > 0) { tFin -= dt; if (tFin <= 0) { tFin = 0; gata(); } } } else if (mod === 'fin') pasi(dt * .5 * clamp((FINISH + 215 - S.s) / 110, 0, 1)); // încetinește lin și se oprește înainte de capătul pistei
    if (foc > 0 && S.gata && mod !== 'pauza') { focT -= dt; if (focT <= 0) { focT = .28 + Math.random() * .45; foc--; G.artificii(S.s); } }
    if (mod !== 'pauza') G.desen(dt, mod === 'start' ? 1 : acu / DT, { S, p: prev || copie(), mod, intro, tFin, tremur, cockpit, linie: AJ.linie, finY: mod === 'fin' ? finY : 0, fant: AJ.fant && mod === 'joc' && !S.gata ? undeF(S.t + (acu - DT) * 1) : null, ved: mod === 'start' && AT ? AT.vedere() : null }); if (mod === 'joc') hud(); else if (mod === 'start' && AT) AT.aseaza(); sunetMotor();
  }
  window.__ut = { cmd, AJ, get AT() { return AT; }, get S() { return S; }, get mod() { return mod; }, get cal() { return cal; }, info: () => G.R.info.render, G, incepe, sari: t => { while (S.t < t && !S.gata) { prev = copie(); if (PILOT) UP.pas(S, robot ? robot(S) : { vol: 0, gaz: .6, fr: 0, ajVol: 1 }); else { if (robot) tx = robot(S); U.pas(S, tx); } if (S.gata) evenimente(); } intro = 0; G.aseaza(S.x); }, pune: v => { tx = v; }, clip: dt => { clip = 1; un(dt); }, R: G.R };
  prev = copie(); G.incalzeste(); G.marime(cal); addEventListener('resize', () => { G.marime(); if (mod === 'pauza') desenPauza(); }); scrieRecord(); $('go').disabled = false; if (AT) AT.arata('acasa');
  requestAnimationFrame(cadru);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { /* merge și fără */ });
})();
