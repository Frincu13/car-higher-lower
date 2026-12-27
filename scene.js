// Scenele din capul meniurilor: fiecare joc arată, cu mașini adevărate, ce faci în el. Nu se
// citesc instrucțiuni: două mașini și un „?” la Sus sau jos, o treaptă goală la În ordine,
// trei ștampile la Garaj sau presă. Mașinile se schimbă în fiecare zi. Doar imagine: tot capul
// meniului e un singur buton (Joacă), deci aici nu se apasă nimic și nu se citește cu voce.
(() => {
  'use strict';
  const S = window.Shared;
  if (!S) return;
  const { esc, fmt } = S;
  const CARS = (window.CARS || []).filter(c => c.image && c.hp && c.weight && c.accel != null);
  const zar = cheie => S.mulberry32(S.hashStr(`${cheie}-${new Date().toISOString().slice(0, 10)}`));
  const foto = (c, w = 500) => S.thumbHTML({ ...c, image: String(c.image).replace(/\/\d+px-/, `/${w}px-`) });
  const nume = c => S.modelOf(c.name) || c.name;
  const VAL = { hp: c => `${fmt(c.hp, 0)} CP`, weight: c => `${fmt(c.weight, 0)} kg`, accel: c => `${fmt(c.accel, 1)} s` };
  const scena = (cls, html) => `<span class="sc sc-${cls}" aria-hidden="true">${html}</span>`;
  // n mașini de mărci diferite, destul de departe una de alta la valoarea k
  function alege(n, r, k, pas) {
    const out = [];
    for (let i = 0; i < 900 && out.length < n; i++) {
      const c = CARS[Math.floor(r() * CARS.length)];
      if (out.every(x => S.brandOf(x.name) !== S.brandOf(c.name) && Math.abs(x[k] - c[k]) >= pas)) out.push(c);
    }
    return out;
  }
  const PAS = { hp: 90, weight: 170, accel: .7 };
  const cheia = k => (VAL[k] ? k : 'hp');
  const SAGETI = '<svg viewBox="0 0 24 24"><path d="M12 4l8 10H4z"/></svg><svg viewBox="0 0 24 24"><path d="M12 20l8-10H4z"/></svg>';

  window.Scene = {
    // Sus sau jos: una cu valoarea la vedere, cealaltă cu „?”
    susJos(cat) {
      const k = cheia(cat), [a, b] = alege(2, zar('ssj'), k, PAS[k]);
      return b ? scena('ssj', `<span class="sc-a">${foto(a)}<em>${esc(nume(a))}<b>${VAL[k](a)}</b></em></span><span class="sc-b">${foto(b)}<em>${esc(nume(b))}<b>?</b></em></span><i class="sc-sg">${SAGETI}</i>`) : '';
    },
    // În ordine: trepte, una liberă, și mașina care trebuie pusă
    ordine(cat) {
      const k = cheia(cat), l = alege(4, zar('ord'), k, PAS[k]).sort((a, b) => (k === 'accel' ? b[k] - a[k] : a[k] - b[k]));
      if (l.length < 4) return '';
      return scena('ord', l.map((c, i) => (i === 2 ? `<span class="t${i} gol"><span class="sc-pune">${foto(c, 330)}<b>?</b></span></span>` : `<span class="t${i}">${foto(c, 330)}<b>${VAL[k](c)}</b></span>`)).join(''));
    },
    // Duel de cărți: cartea ta cea mai bună, contra uneia întoarse
    carti(c, r = 4) {
      if (!c) c = alege(1, zar('crt'), 'hp', 0)[0];
      if (!c) return '';
      return scena('crt', `<span class="sc-c sc-sp"></span><span class="sc-c rar-${r}">${foto(c)}<em>${esc(nume(c))}</em><span class="sc-v"><i>${VAL.hp(c)}</i><i>${VAL.accel(c)}</i></span></span><i class="sc-vs">VS</i><span class="sc-c sc-dos"><b>?</b></span>`);
    },
    // Geamănul: mașina de sus și trei dedesubt, una e cea mai apropiată
    geaman() {
      const r = zar('gm'), t = CARS[Math.floor(r() * CARS.length)];
      if (!t) return '';
      const d = c => Math.abs(c.hp - t.hp) / t.hp + Math.abs(c.weight - t.weight) / t.weight + Math.abs(c.accel - t.accel) / t.accel;
      const alt = CARS.filter(c => S.brandOf(c.name) !== S.brandOf(t.name)).map(c => [d(c), c]).sort((a, b) => a[0] - b[0]);
      const trei = [alt[Math.floor(alt.length * .45)], alt[0], alt[Math.floor(alt.length * .7)]].map(x => x[1]);
      return scena('gm', `<span class="sc-t">${foto(t)}<em>${esc(nume(t))}<b>${VAL.hp(t)}</b></em></span><span class="sc-tr">${trei.map((c, i) => `<span class="${i === 1 ? 'da' : ''}">${foto(c, 330)}</span>`).join('')}</span>`);
    },
    // Licitația: o mașină și ofertele care urcă
    licitatie() {
      const c = alege(1, zar('lic'), 'hp', 0)[0];
      return c ? scena('lic', `${foto(c, 960)}<i class="o1">2 mil.</i><i class="o2">3 mil.</i><i class="o3">4 mil.</i>`) : '';
    },
    // Mașina perfectă: opt locuri, fiecare luat de la altă mașină
    draft() {
      const N = ['Putere', 'Cuplu', 'Greutate', 'Viteză', '0-100', 'Viraje', 'Frâne', 'Off-road'], l = alege(8, zar('dr'), 'hp', 6);
      return l.length === 8 ? scena('dr', l.map((c, i) => `<span class="${i === 6 ? 'gol' : ''}">${i === 6 ? '' : foto(c, 330)}<b>${N[i]}</b></span>`).join('')) : '';
    },
    // Turometrul: acul și unde crezi că stă mașina
    turometru() {
      const c = alege(1, zar('tur'), 'hp', 0)[0], P = (g, r) => `${(100 + r * Math.cos(g * Math.PI / 180)).toFixed(1)} ${(104 + r * Math.sin(g * Math.PI / 180)).toFixed(1)}`;
      const arc = (a, b, r) => `M${P(a, r)}A${r} ${r} 0 0 1 ${P(b, r)}`;
      const lin = Array.from({ length: 11 }, (_, i) => `M${P(180 + i * 18, 78)}L${P(180 + i * 18, i % 5 ? 85 : 89)}`).join('');
      return c ? scena('tur', `${foto(c, 960)}<svg viewBox="0 0 200 116"><path class="f" d="${arc(180, 360, 92)}"/><path class="r" d="${arc(318, 360, 92)}"/><path class="l" d="${lin}"/><path class="z" d="${arc(270, 306, 66)}"/><g class="ac"><path d="M100 104L100 30"/></g><circle cx="100" cy="104" r="8"/></svg>`) : '';
    },
    // Garaj sau presă: trei mașini, trei soarte
    presa() {
      const l = alege(3, zar('gsp'), 'hp', 60), N = ['Garaj', 'Vânzare', 'Presă'];
      return l.length === 3 ? scena('gsp', l.map((c, i) => `<span class="p${i}">${foto(c)}<b>${N[i]}</b></span>`).join('')) : '';
    },
    // Startul: mașina zilei și semaforul de liniuțe
    startul: poza => scena('drg', `${poza}<i class="sc-sem"><u></u><u></u><u></u><u></u></i>`),
  };
})();
