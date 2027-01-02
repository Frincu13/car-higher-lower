// aer: 0 = apus, 1 = zi înnorată, 2 = noapte; mare = apă pe dreapta.
// Circuitele: bucăți drepte și viraje. d(metri) = drept; v(grade, rază) = viraj, + la dreapta. Ultimele 560 m sunt linia de sosire și frânarea.
(function (G) {
  const d = l => [l, 0], v = (g, r) => [Math.round(Math.abs(g) * Math.PI / 180 * r), Math.sign(g) / r];
  const PISTE = {
    clasic: { nume: 'Ultimul tur', neted: 28, seg: [[420, 0], [160, 1 / 180], [120, 0], [140, -1 / 130], [60, 0], [150, 1 / 120], [260, 0], [200, 1 / 160], [100, 0], [180, -1 / 140], [120, 1 / 150], [380, 0], [160, -1 / 120], [80, 0], [170, -1 / 170], [200, 0], [140, 1 / 130], [140, -1 / 130], [120, 1 / 150], [600, 0], [500, 0]],
      trib: [[200, 1, 90], [190, -1, 70], [560, -1, 60], [1010, 1, 50], [1200, -1, 70], [1560, -1, 60], [2080, 1, 90], [2080, -1, 90], [2720, -1, 50], [3240, 1, 50]], porti: [1180, 2290], arce: [[1950, 9]], sigle: [1120, 2160] },
    litoral: { nume: 'Litoral', aer: 0, mare: 1, neted: 11, seg: [d(430), v(88, 58), d(120), v(-70, 72), d(70), v(-62, 95), d(360), v(150, 36), d(150), v(-80, 85), v(74, 78), v(-58, 92), d(300), v(-92, 46), d(110), v(64, 130), d(430), v(104, 44), d(90), v(-66, 66), d(620), d(500)] },
    dealuri: { nume: 'Dealuri', aer: 1, neted: 12, seg: [d(400), v(-64, 110), v(70, 90), d(240), v(-118, 48), d(160), v(96, 60), d(420), v(-60, 74), v(66, 70), d(130), v(-160, 38), d(300), v(80, 150), d(180), v(92, 52), d(560), d(500)] },
    oras: { nume: 'Orașul', aer: 2, neted: 9, seg: [d(380), v(90, 40), d(230), v(-90, 38), d(140), v(-88, 36), d(330), v(92, 42), d(90), v(-60, 50), v(62, 50), d(420), v(90, 36), d(170), v(-94, 40), d(600), d(500)] },
  };
  const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null; let ales = Q && Q.get('pista'); if (!ales) try { ales = JSON.parse(localStorage.getItem('ut_pista')); } catch { /* fără stocare */ }
  let condus = Q && Q.get('condus'); if (!condus) try { condus = JSON.parse(localStorage.getItem('ut_condus')); } catch { /* fără stocare */ }
  if (Q && Q.has('zi') && !Q.get('condus')) condus = 'pilot'; // cursa zilei e aceeași pentru toți, și pentru cine conduce cu un deget
  condus = condus === 'simplu' ? 'simplu' : 'pilot'; if (condus === 'simplu') ales = 'clasic'; // condusul cu un deget e făcut pentru circuitul lui, cu viraje largi
  // cursa zilei: același circuit, aceeași mașină și aceiași adversari pentru toți
  const az = new Date(), azi = az.getFullYear() * 10000 + (az.getMonth() + 1) * 100 + az.getDate(), ceruta = Q && /^20\d\d[01]\d[0-3]\d$/.test(Q.get('zi') || '') ? +Q.get('zi') : azi, zi = ceruta <= azi + 1 ? ceruta : azi; // un link trimis ieri deschide cursa de ieri, fără cutie
  G.UTAZI = { zi, azi, veche: zi !== azi, pista: ['litoral', 'dealuri', 'oras'][zi % 3], clasa: 2, acum: condus === 'pilot' && !!Q && Q.has('zi') }; if (G.UTAZI.acum) ales = G.UTAZI.pista;
  G.UTPISTE = PISTE; G.UTCONDUS = condus; G.UTPISTA = PISTE[ales] ? ales : G.UTPISTA || 'litoral'; if (typeof document !== 'undefined') document.documentElement.classList.add('aer' + (PISTE[G.UTPISTA].aer || 0));
  // trecerea pe altă pagină sau pe alt circuit: mă întorc întâi la intrarea de bază din istoric, ca Înapoi să nu treacă prin fiecare circuit deschis
  G.UTDU = tinta => { const u = typeof tinta === 'string' ? tinta : G.UTDU.url(tinta); if (history.state && history.state.frq) { G.UTDU.tinta = u; history.back(); setTimeout(() => location.replace(u), 600); } else location.replace(u); };
  G.UTDU.url = f => { const q = new URLSearchParams(location.search); f(q); return location.pathname + (q.toString() ? '?' + q : ''); };
  // pagina știe de la început dacă e prima cursă, ca meniul să nu sară după încărcare
  if (typeof document !== 'undefined') { let c = 0; try { c = (JSON.parse(localStorage.getItem('ut_cariera')) || {}).curse || 0; } catch { /* fără stocare */ } document.documentElement.classList.add(...(condus === 'simplu' ? ['ut-simplu'] : ['ut-pil']), ...(condus === 'simplu' ? [] : G.UTAZI.acum ? ['ut-vechi', 'ut-zi'] : [c ? 'ut-vechi' : 'ut-nou'])); }
  if (typeof module !== 'undefined') module.exports = PISTE;
})(typeof window !== 'undefined' ? window : globalThis);
