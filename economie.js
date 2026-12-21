// Economia jocurilor FRQ: moneda (mil.), lăzile din Garajul meu și recompensele.
// Aceleași cifre le folosesc pagina și funcțiile de pe server; banii și mașinile
// le mută doar serverul. Se încarcă și ca script (window.Economie), și ca modul.
//
// Lăzi ieftine, deschise multe (alegerea din 2026-10-11): un jucător ocazional (5
// zile pe săptămână: provocările, misiunile, câteva partide) strânge toate mașinile
// în vreo 2 luni, unul zilnic în vreo o lună. Primele 80% din fiecare raritate vin
// fără dubluri; restul la întâmplare, iar dublurile le vinzi sau le faci puncte de
// upgrade (tuningul se plătește în puncte). Așa a ieșit din simularea colecției.
// De unde vin banii (doar din jocurile online, verificate de server): 30 mil. și două
// lăzi la primul cont; 5 mil. pe fiecare Provocare a zilei (o dată pe zi și joc) și o
// ladă Stradă la prima; seria de zile (+1 mil. pe zi de serie, cel mult 10; o zi
// lipsă nu o rupe); 3 misiuni pe zi (5-15 mil.); partidele cu cronometru și
// victoriile cu un prieten (cel mult 40 mil. pe zi, împreună); premiile săptămânii
// (150 / 100 / 60); seturile complete din colecție.
// Unde se duc: lăzi, tuning, Vitrina (exact mașina care îți lipsește), comisionul
// duelurilor (10%) și cel al Cupei de duminică (10% din pot).
// Între jucători: duelurile și Cupa de duminică (intrare 30 mil., potul la primii 3).
// Un jucător ocazional strânge cam 80 mil. pe zi activă, unul zilnic 110-140.
(() => {
  'use strict';

  const RARITATI = ['Comună', 'Rară', 'Epică', 'Exotică', 'Legendară'];
  // Aceleași lăzi și șanse ca în Startul, la prețuri de garaj (în Startul banii sunt
  // doar ai meciului). O ladă, o mașină. Fără dubluri până ai 80% din raritatea care
  // a ieșit (PROTECTIE); după aceea, la întâmplare din toată raritatea.
  const LAZI = [
    // prețurile din 2026-11-02 (×1,5): colecția ține 2-3 luni pentru cine joacă zilnic
    { id: 'strada', nume: 'Stradă', pret: 1.5, sanse: [55, 35, 10, 0, 0] },
    { id: 'sport', nume: 'Sport', pret: 3, sanse: [20, 40, 30, 9, 1] },
    { id: 'super', nume: 'Supercar', pret: 6, sanse: [0, 15, 40, 35, 10] },
    { id: 'hyper', nume: 'Hypercar', pret: 12, sanse: [0, 0, 25, 45, 30] },
    // Lăzi cu temă: doar mașini din tema lor (TEME). Șansele se împart doar între
    // raritățile pe care tema le are (JDM n-are legendare, deci restul cresc).
    ...[['jdm', 'JDM'], ['sua', 'Americane'], ['italia', 'Italiene'], ['anglia', 'Britanice'], ['germania', 'Nemțești'], ['electrice', 'Electrice']]
      .map(([id, nume]) => ({ id, nume, pret: 4.5, sanse: [30, 35, 22, 10, 3], tema: id })),
  ];
  // Temele, după marcă (primul cuvânt din nume) sau, la electrice, după motor.
  const marca = c => String(c.name).split(' ')[0].toLowerCase();
  const MARCI = {
    jdm: ['toyota', 'nissan', 'honda', 'mazda', 'mitsubishi', 'subaru', 'acura', 'lexus', 'suzuki'],
    sua: ['ford', 'chevrolet', 'dodge', 'pontiac', 'shelby', 'cadillac', 'chrysler', 'hennessey', 'gmc', 'ram', 'jeep', 'hummer', 'tesla', 'lucid', 'rivian', 'czinger'],
    italia: ['ferrari', 'lamborghini', 'maserati', 'alfa', 'pagani', 'abarth', 'lancia', 'automobili', 'de'],
    anglia: ['aston', 'mclaren', 'jaguar', 'bentley', 'land', 'lotus', 'rolls-royce', 'mini', 'ariel', 'bac', 'tvr', 'gordon', 'mg', 'vauxhall'],
    germania: ['porsche', 'bmw', 'audi', 'mercedes-benz', 'mercedes-amg', 'mercedes-maybach', 'volkswagen', 'opel', 'apollo'],
  };
  const inTema = (tema, c) => (tema === 'electrice' ? globalThis.DragModel.electrica(c) : MARCI[tema].includes(marca(c)));
  // mașinile pe care le poate da o ladă, pe rarități, și șansele ei reale (în %)
  const peRaritateLada = (lada, peRaritate) => (lada.tema ? peRaritate.map(l => l.filter(c => inTema(lada.tema, c))) : peRaritate);
  function sanseLada(lada, peRaritate) {
    const pr = peRaritateLada(lada, peRaritate);
    const s = lada.sanse.map((x, r) => (pr[r].length ? x : 0)), tot = s.reduce((a, b) => a + b, 0);
    return s.map(x => (x * 100) / tot);
  }
  const PROTECTIE = 0.7;
  // O mașină vândută: media pe raritate. Fiecare mașină are prețul ei (`valori`): cele
  // mai lente din raritate cer jumătate din medie, cele mai rapide de trei ori media.
  // Ce pică des se vinde sub prețul lăzii, cele rare de câteva ori lada. Media ține
  // lăzile și pachetele sub preț și când ai toată colecția (vinzi tot ce iese): Stradă
  // 1,06 din 1,5, Supercar 4,6 din 6, Hypercar 7,2 din 12, Pachet Stradă 5,3 din 6,
  // Pachet Supercar 23,3 din 27. Altfel ar deveni o mașină de făcut bani.
  const VALOARE_DUBLURA = [0.5, 1.4, 2.8, 5.5, 13];
  // banii au o zecimală (0,5 mil. = 500 de mii)
  const rotunjeste = x => Math.round(x * 10) / 10;
  // Prețul fiecărei mașini, după locul ei în raritate (după timp): de la jumătate din
  // medie (cea mai lentă) la de trei ori media (cea mai rapidă). Puterea 4 ține media
  // exact cât VALOARE_DUBLURA: cele mai multe sunt puțin sub medie, câteva mult peste.
  const valoriCache = new WeakMap();
  function valori(md, cheie) {
    if (valoriCache.has(md)) return valoriCache.get(md);
    const m = new Map();
    md.PE_RARITATE.forEach((lista, r) => {
      const med = VALOARE_DUBLURA[r], lo = med / 2, hi = med * 3;
      const sort = lista.slice().sort((a, b) => md.TIMP.get(b) - md.TIMP.get(a));
      sort.forEach((c, i) => m.set(cheie(c), Math.max(0.1, rotunjeste(lo + (hi - lo) * (i / Math.max(1, sort.length - 1)) ** 4))));
    });
    valoriCache.set(md, m);
    return m;
  }
  // Recompensa unui set complet se socotește din valorile astea. Din 2026-11-02 la
  // jumătate: un set plătit cumpăra lăzile care completau următorul (bulgărele de la
  // final); toate seturile dau acum cam 3.400 mil., nu 6.800.
  const VALOARE_SET = [0.5, 1, 2, 4, 10];
  // Vitrina: exact mașina care îți lipsește, după raritate. Mai scump decât o ladă,
  // dar sigur (pentru seturi sau ultimele mașini).
  const VITRINA = [3, 7.5, 18, 40.5, 85.5];
  // Tuning pe piese (Anvelope, Ușurare, Motor, Cutie; ce face fiecare: drag-model.js).
  // Anvelopele, Ușurarea și Cutia: în puncte de aceeași raritate cu mașina (din
  // dubluri); nivelul n costă 2n puncte: 2, 4, 6, 8, 10, deci 30 pe piesă până la 5.
  // Motorul (`peBani`): în mil., după raritate; nivelul n costă n ori pasul, deci
  // până la 5: 45 mil. o comună, 300 o legendară.
  const TUNING = {
    max: 5, puncte: nivel => 2 * (nivel + 1),
    // pe mil.: Motorul (2) și Nitro (4)
    peBani: [2, 4], mil: (raritate, nivel) => [3, 5, 8, 12, 20][raritate] * (nivel + 1),
  };
  // Cât ai băgat într-un exemplar: punctele (socotite cât o dublură vândută) și banii de
  // la Motor și Nitro. Vândut, exemplarul aduce prețul mașinii plus jumătate din asta.
  function investit(raritate, nivel) {
    const n = Math.max(0, Math.floor(Number(nivel) || 0)), p = [1, 6, 36, 216, 1296].map(x => Math.min(TUNING.max, Math.floor(n / x) % 6));
    let puncte = 0, bani = 0;
    p.forEach((n, piesa) => {
      for (let k = 0; k < n; k++) {
        if (TUNING.peBani.includes(piesa)) bani += TUNING.mil(raritate, k); else puncte += TUNING.puncte(k);
      }
    });
    return puncte * VALOARE_DUBLURA[raritate] + bani;
  }
  // Scorul garajului: suma scorurilor de circuit (100-999, după tuning, din cursa-model.js)
  // ale tuturor mașinilor, fiecare cu cel mai bun exemplar. `lista`: [{ masina, nivel }].
  // Fără modelul Cursei încărcat, scorul de drag (pagini vechi).
  const dupaCheieCache = new WeakMap();
  function scorGaraj(md, cheie, lista) {
    if (!dupaCheieCache.has(md)) dupaCheieCache.set(md, new Map(md.POOL.map(c => [cheie(c), c])));
    const masini = dupaCheieCache.get(md), cel = new Map();
    for (const e of lista || []) {
      const c = masini.get(String(e.masina).normalize('NFC'));
      if (!c) continue;
      const v = globalThis.CursaModel ? globalThis.CursaModel.scor(c, e.nivel || 0).v : globalThis.DragModel.scor(c, e.nivel || 0).v;
      if (v > (cel.get(e.masina) || 0)) cel.set(e.masina, v);
    }
    let scor = 0;
    for (const v of cel.values()) scor += v;
    return { scor, masini: cel.size };
  }
  const valoareExemplar = (baza, raritate, nivel) => rotunjeste(baza + investit(raritate, nivel) / 2);
  // Duelurile: două mașini se pot întâlni dacă scorurile lor (100-999, după tuning) sunt
  // la cel mult atâtea puncte. O clasă are ~100; 30 înseamnă cam 0,4 s pe sfert.
  const INTERVAL_DUEL = 30;
  // Invită un prieten: el primește `bonus` când intră cu codul tău pe un cont nou (cel
  // mult `zileCont` zile vechi); tu primești `premiu` după ce el a jucat provocările
  // zilei în `zile` zile diferite, pentru cel mult `max` prieteni.
  const INVITATII = { bonus: 15, premiu: 30, zile: 3, max: 10, zileCont: 2 };
  const RECOMPENSE = {
    bunVenit: { mil: 30, lazi: 2 },
    provocare: 5,        // pe fiecare Provocare a zilei terminată, o dată pe zi și joc (în afara plafonului din jocuri)
    primaZi: { lazi: 1 }, // la prima provocare a zilei
    serie: n => Math.min(Math.max(n, 0), 10),   // +1 mil. pe zi de serie, cel mult 10
    pachetSerie: 7,      // la fiecare 7 zile de serie, un Pachet Sport gratis (5 mașini)
  };
  // Banii din joc: partidele cu cronometru după scor și victoriile cu un prieten
  // (camere, cursa live). Împreună, cel mult `plafon` pe zi. O partidă bună (`bonus`:
  // [de la scorul, mil.]) mai ia ceva peste, tot în plafon, ca un script care joacă
  // perfect să nu poată lua nelimitat. Pragurile: cam primii 15% la Sus sau jos
  // (scor mediu 6, 9 din 10 sub 12) și, la În ordine cu trei vieți, cam cât face un
  // pasionat (mediana simulată: 12; unul obișnuit, 6).
  const BONUS_PARTIDA = { 'sus-sau-jos': [10, 5], ordine: [10, 5] };
  const bonusPartida = (joc, scor) => (BONUS_PARTIDA[joc] && scor >= BONUS_PARTIDA[joc][0] ? BONUS_PARTIDA[joc][1] : 0);
  // Cursa, jocul principal. `bani`: ce aduce o cursă după loc (în plafonul zilei); o cursă
  // ține cel puțin `minSec` secunde reale. Turul săptămânii: cel mai rapid tur lansat cu mașina
  // ta, pe clase (D-S); luni, primii 3 din fiecare clasă iau `premii`, dacă au alergat măcar
  // `minim` piloți în clasa aceea.
  // `ture`: cât ține cursa. Cu 5 tururi, o oprire la boxe după turul 2 câștigă cam 3 s (simulat);
  // pe 3 tururi nu merita niciodată.
  const CURSA = { ture: 5, bani: [10, 7, 5, 3, 2, 2, 1, 1, 1, 1], minSec: 60, sapt: { premii: [80, 50, 30], minim: 2 } };
  const CASTIG = {
    plafon: 60,
    bonus: BONUS_PARTIDA, bonusPartida,
    partida: (joc, scor) => (joc === 'sus-sau-jos' ? Math.floor(scor / 2) : joc === 'ordine' ? scor : 0) + bonusPartida(joc, scor),
    victorie: 10,
    // Duel de cărți contra botului: victoria după nivel, 1 mil. și când pierzi
    carti: (nivel, castigat) => (castigat ? [2, 5, 8][nivel] || 0 : 1),
    // Geamănul contra botului: la fel
    // meciul de trei runde: victoria plătește mai puțin (meciul pierdut, tot 1)
    geaman: (nivel, castigat, runde = 5) => (castigat ? (runde === 3 ? [1, 3, 5] : [2, 5, 8])[nivel] || 0 : 1),
    // Cursa cu boții: după locul din 10
    cursa: loc => CURSA.bani[loc - 1] || 0,
  };
  // Lăzile de bonus: după plafonul zilei, ce ar mai fi adus partidele se strânge pe o
  // bară. La 15 mil. strânși ai Bronzul, la încă 30 Argintul, la încă 60 Aurul; după
  // Aur, gata pe ziua aceea (un script care joacă non-stop nu strânge la nesfârșit).
  // Fiecare treaptă dă mai mult: puncte, o mașină trasă pe loc, un Pachet Sport.
  const BONUS = {
    praguri: [15, 45, 105],
    nume: ['Bronz', 'Argint', 'Aur'],
    // raritatea punctelor: mai des cele de jos
    puncteRar: [35, 30, 20, 10, 5],
    // premiul unei trepte, din `aleator` (0..1): { tip: 'puncte', n } | { tip: 'lada' }
    // (o ladă Stradă gratis) | { tip: 'masina', lada } (trasă pe loc, cu șansele lăzii) |
    // { tip: 'pachet' } (un Pachet Sport gratis)
    premiu(treapta, aleator) {
      const x = aleator();
      if (treapta === 0) return x < 0.75 ? { tip: 'puncte', n: 2 + Math.floor(aleator() * 3) } : { tip: 'lada' };
      if (treapta === 1) return x < 0.55 ? { tip: 'puncte', n: 4 + Math.floor(aleator() * 3) } : x < 0.9 ? { tip: 'masina', lada: 'sport' } : { tip: 'masina', lada: 'super' };
      return x < 0.5 ? { tip: 'pachet' } : { tip: 'masina', lada: 'hyper' };
    },
    // raritatea punctelor, din `aleator`
    raritate(aleator) {
      let x = aleator() * 100, r = 0;
      while (r < 4 && x >= this.puncteRar[r]) { x -= this.puncteRar[r]; r++; }
      return r;
    },
  };
  // Primii pași, pentru conturile noi (din `din`): trei lucruri de făcut o dată, apoi un
  // Pachet Sport gratis. Progresul îl socotește serverul din ce s-a jucat.
  const PRIMII_PASI = {
    din: '2026-11-03',
    pasi: [
      { id: 'partida', text: 'Joacă o partidă online', link: 'sus-sau-jos.html?online' },
      { id: 'lada', text: 'Deschide o ladă', link: 'colectie.html#lazi' },
      { id: 'startul', text: 'Termină o cursă în Cursa', link: 'cursa.html' },
    ],
  };
  const JOCURI_ZI = ['startul', 'sus-sau-jos', 'ordine', 'carti', 'geaman'];
  // virgulă în română, punct în engleză (pe server nu există window: rămâne virgula)
  const VIRG = typeof window !== 'undefined' && window.I18n && window.I18n.lang === 'en' ? '.' : ',';
  const mil = n => `${String(rotunjeste(+n || 0)).replace('.', VIRG)} mil.`;

  // ---------- ziua și săptămâna, pe ora României (la fel pe telefon și pe server) ----------
  const FORMAT_ZI = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' });
  const ziua = (ms = Date.now()) => FORMAT_ZI.format(new Date(ms));
  const laData = (data, zile) => { const d = new Date(`${data}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + zile); return d.toISOString().slice(0, 10); };
  const ziDinSaptamana = data => new Date(`${data}T12:00:00Z`).getUTCDay();   // 0 = duminică
  const luni = data => laData(data, -((ziDinSaptamana(data) + 6) % 7));
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // ---------- misiunile zilei ----------
  // Trei pe zi, aceleași pentru toți: una de joc (Sus sau jos / În ordine), una de
  // rutină și una de duel. Progresul îl socotește serverul din ce s-a jucat azi.
  const MISIUNI = {
    ssj6: { text: 'Fă cel puțin 6 în Sus sau jos, cu cronometru', tip: 'ssj', n: 6, mil: 8, link: 'sus-sau-jos.html?online' },
    ssj10: { text: 'Fă cel puțin 10 în Sus sau jos, cu cronometru', tip: 'ssj', n: 10, mil: 12, link: 'sus-sau-jos.html?online' },
    // cheile au rămas de dinainte de vieți; pragurile au crescut odată cu ele
    ord5: { text: 'Pune 8 mașini la locul lor în În ordine, cu cronometru', tip: 'ord', n: 8, mil: 8, link: 'ordine.html?online' },
    ord8: { text: 'Pune 12 mașini la locul lor în În ordine, cu cronometru', tip: 'ord', n: 12, mil: 12, link: 'ordine.html?online' },
    partide3: { text: 'Joacă 3 partide online în Sus sau jos sau În ordine', tip: 'partide', n: 3, mil: 6, link: 'sus-sau-jos.html?online' },
    partide5: { text: 'Joacă 5 partide online în Sus sau jos sau În ordine', tip: 'partide', n: 5, mil: 10, link: 'ordine.html?online' },
    lada: { text: 'Deschide 3 lăzi', tip: 'lazi', n: 3, mil: 5, link: 'colectie.html#lazi' },
    cursa: { text: 'Termină Cursa zilei în Startul', tip: 'cursa', n: 1, mil: 8, link: 'drag.html?online' },
    rapid: { text: 'Aleargă un duel rapid', tip: 'rapid', n: 1, mil: 10, link: 'drag.html?online' },
    castig: { text: 'Câștigă un duel rapid', tip: 'castig', n: 1, mil: 15, link: 'drag.html?online' },
    carti3: { text: 'Joacă 3 meciuri în Duel de cărți', tip: 'carti', n: 3, mil: 6, link: 'carti.html' },
    cartiC: { text: 'Bate botul în Duel de cărți', tip: 'cartiC', n: 1, mil: 8, link: 'carti.html' },
    geaman3: { text: 'Joacă 3 meciuri în Geamănul', tip: 'geaman', n: 3, mil: 6, link: 'geaman.html' },
    geamanC: { text: 'Bate botul în Geamănul', tip: 'geamanC', n: 1, mil: 8, link: 'geaman.html' },
    prov3: { text: 'Termină 3 provocări ale zilei', tip: 'prov', n: 3, mil: 8, link: 'index.html' },
    // Cursa (din 2026-11-07)
    curse2: { text: 'Termină 2 curse în Cursa', tip: 'curse', n: 2, mil: 8, link: 'cursa.html' },
    podium: { text: 'Urcă pe podium în Cursa', tip: 'podium', n: 1, mil: 10, link: 'cursa.html' },
    perfecte: { text: 'Fă 3 frânări perfecte într-o cursă', tip: 'perfecte', n: 3, mil: 8, link: 'cursa.html' },
  };
  const GRUPE_VECHI = [['ssj6', 'ssj10', 'ord5', 'ord8'], ['partide3', 'partide5', 'lada', 'cursa'], ['rapid', 'rapid', 'castig']];
  // din 23 octombrie 2026 intră și Duelul de cărți (de la o zi întreagă, ca misiunile
  // unei zile să nu se schimbe la jumătatea ei)
  const GRUPE_MISIUNI = [['ssj6', 'ssj10', 'ord5', 'ord8'], ['partide3', 'partide5', 'lada', 'cursa', 'carti3', 'cartiC'], ['rapid', 'rapid', 'castig']];
  const CARTI_DIN = '2026-10-23';
  // Al treilea grup e al duelului rapid; cine nu-l poate juca încă (cont nelegat sau
  // sub 3 mașini) primește în loc una pe care o poate face, diferită de celelalte.
  const FARA_DUEL = ['lada', 'partide3', 'cursa', 'partide5'];
  const FARA_DUEL_CARTI = ['lada', 'partide3', 'cartiC', 'cursa', 'partide5', 'carti3'];
  // Din 28 octombrie 2026: trei grupe amestecate, fără un duel rapid în fiecare zi, și cu
  // Geamănul și provocările zilei. Din fiecare grupă, una (după dată), de alt fel decât
  // cele alese deja; cine nu poate juca încă duelul rapid nu primește misiuni de duel.
  const GRUPE_V3 = [
    ['ssj6', 'ssj10', 'ord5', 'ord8', 'prov3'],
    ['partide3', 'partide5', 'carti3', 'geaman3', 'lada', 'cursa'],
    ['rapid', 'castig', 'cartiC', 'geamanC', 'cursa', 'lada'],
  ];
  const V3_DIN = '2026-10-28';
  // Din 7 noiembrie 2026: Cursa e jocul principal; misiunile Startului (Cursa zilei, duelul
  // rapid) lasă locul celor din Cursa: una pe zi e mereu din Cursa.
  const GRUPE_V4 = [
    ['ssj6', 'ssj10', 'ord5', 'ord8', 'prov3'],
    ['partide3', 'carti3', 'geaman3', 'lada', 'partide5', 'cartiC', 'geamanC'],
    ['podium', 'perfecte', 'curse2'],
  ];
  const V4_DIN = '2026-11-07';
  const DUEL = ['rapid', 'castig'];
  const felul = k => ({ cartiC: 'carti', geamanC: 'geaman', castig: 'rapid', curse: 'cursa', podium: 'cursa', perfecte: 'cursa' }[MISIUNI[k].tip] || MISIUNI[k].tip);
  function misiuniZi(data, poateDuel = true) {
    if (data >= V3_DIN) {
      const ales = [];
      (data >= V4_DIN ? GRUPE_V4 : GRUPE_V3).forEach((g, i) => {
        const l = g.filter(k => poateDuel || !DUEL.includes(k));
        const start = hash(`misiuni|${data}|${i}`) % l.length;
        ales.push([...l.slice(start), ...l.slice(0, start)].find(k => !ales.some(a => felul(a) === felul(k))));
      });
      return ales;
    }
    const noi = data >= CARTI_DIN, grupe = noi ? GRUPE_MISIUNI : GRUPE_VECHI, rezerva = noi ? FARA_DUEL_CARTI : FARA_DUEL;
    const ales = grupe.map((g, i) => g[hash(`misiuni|${data}|${i}`) % g.length]);
    if (!poateDuel) {
      const start = hash(`misiuni|${data}|fara-duel`) % rezerva.length;
      // altă misiune decât celelalte două (și nu două de la cărți)
      const tipuri = ales.slice(0, 2).map(x => MISIUNI[x].tip.replace('cartiC', 'carti'));
      ales[2] = [...rezerva.slice(start), ...rezerva.slice(0, start)].find(k => !tipuri.includes(MISIUNI[k].tip.replace('cartiC', 'carti')));
    }
    return ales;
  }

  // ---------- premiile săptămânii (clasamentele cu cronometru) ----------
  // Sus sau jos pe Mixt; În ordine pe categoria săptămânii. Se plătesc luni, dacă
  // au jucat măcar 5 oameni în săptămâna aceea.
  const SAPTAMANA = {
    premii: [150, 100, 60],
    minim: 5,
    jocuri: ['sus-sau-jos', 'ordine'],
    cat: (joc, lunea) => (joc === 'sus-sau-jos' ? 'mix' : ['hp', 'weight', 'accel'][hash(`saptamana|${lunea}`) % 3]),
  };

  // ---------- Cupa de duminică (din 2026-11-07 în Cursa: un tur lansat) ----------
  // Aceeași mașină pentru toți, trei încercări, contează cel mai bun tur. Fără
  // intrare: oricine aleargă primește `participare`, primii trei `premii`; locul 1 ia
  // și mașina cupei, locul 2 o ladă (`lada`) deschisă pe loc.
  const CUPA = { incercari: 3, participare: 5, premii: [150, 100, 60], lada: 'super' };

  // Rezultatul unei lăzi: raritatea după șanse, apoi o mașină din raritatea aceea.
  // `aleator` e o funcție care dă un număr în [0, 1); pe server e criptografică.
  // Cu `are` (mașina -> o ai deja?), până ai 80% din raritatea ieșită mașina vine
  // dintre cele care îți lipsesc; după aceea, din toată raritatea (poate fi dublură).
  function trage(lada, peRaritate, aleator, are) {
    const pr = peRaritateLada(lada, peRaritate), sanse = sanseLada(lada, peRaritate);
    let x = aleator() * 100, r = 0;
    while (r < 4 && x >= sanse[r]) { x -= sanse[r]; r++; }
    while (!sanse[r]) r--;
    const toata = pr[r];
    const lipsa = are ? toata.filter(c => !are(c)) : [];
    const protejat = lipsa.length && toata.length - lipsa.length < PROTECTIE * toata.length;
    const lista = protejat ? lipsa : toata;
    return { raritate: r, car: lista[Math.floor(aleator() * lista.length)] };
  }

  // Pachetele: cinci mașini deodată, cu șansele lăzii lor, puțin mai ieftin decât cinci
  // lăzi și cu măcar una de raritatea garantată (ca în Hearthstone): dacă nu iese
  // singură, ultima carte se trage din raritățile de la garantat în sus. Pachetul de
  // Stradă n-are nimic garantat (garantat 0): exact cinci lăzi de Stradă, cu 1 mil. mai ieftin.
  const PACHETE = [
    { id: 'p-strada', nume: 'Pachet Stradă', lada: 'strada', carti: 5, pret: 6, garantat: 0 },
    { id: 'p-sport', nume: 'Pachet Sport', lada: 'sport', carti: 5, pret: 13.5, garantat: 2 },
    { id: 'p-super', nume: 'Pachet Supercar', lada: 'super', carti: 5, pret: 27, garantat: 3 },
    { id: 'p-hyper', nume: 'Pachet Hypercar', lada: 'hyper', carti: 5, pret: 54, garantat: 4 },
  ];
  // `are(c)`: e deja în garaj. Mașinile ieșite din pachet contează ca ale tale pentru
  // protecția de dubluri a cărților următoare.
  function tragePachet(pk, peRaritate, aleator, are, cheie) {
    const lada = LAZI.find(l => l.id === pk.lada), luate = new Set();
    const aMea = c => (are && are(c)) || luate.has(cheie(c));
    const carti = [];
    for (let i = 0; i < pk.carti; i++) {
      let t = trage(lada, peRaritate, aleator, aMea);
      if (i === pk.carti - 1 && !carti.some(x => x.raritate >= pk.garantat) && t.raritate < pk.garantat) {
        const sus = { ...lada, sanse: lada.sanse.map((x, r) => (r >= pk.garantat ? x || 1 : 0)) };
        t = trage(sus, peRaritate, aleator, aMea);
      }
      luate.add(cheie(t.car));
      carti.push(t);
    }
    return carti;
  }

  globalThis.Economie = {
    PACHETE, tragePachet,
    RARITATI, LAZI, PROTECTIE, VALOARE_DUBLURA, rotunjeste, valori, investit, valoareExemplar, scorGaraj, INTERVAL_DUEL, BONUS, PRIMII_PASI, VALOARE_SET, VITRINA, TUNING, RECOMPENSE, CASTIG, JOCURI_ZI, mil, trage, sanseLada, peRaritateLada,
    ziua, laData, ziDinSaptamana, luni, hash, MISIUNI, misiuniZi, SAPTAMANA, CUPA, INVITATII, CURSA,
  };
})();
