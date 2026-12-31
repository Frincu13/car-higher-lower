// Prima pagină: meniul, ecranele lui (Online, Local, Setări, Profil, Prieteni), Azi și
// caruselul cu jocuri. Stătea în index.html; e separat ca pagina să nu aibă cod în ea
// (protecția CSP interzice codul scris direct în pagini).
(() => {
  const { store, fmt } = window.Shared;
  // Toate jocurile într-un singur slide (fără Online / Local): glisezi, apeși săgețile
  // sau liniuțele. Slide-ul ține minte jocul la care ai rămas.
  const row = document.querySelector('.hub-games');
  const cards = [...row.children];
  const dotsBox = document.getElementById('hub-dots');
  dotsBox.innerHTML = cards.map(() => '<span></span>').join('');
  const dots = [...dotsBox.children];
  // Folosim aceleași imagini, nume și destinații în ambele vederi.
  const grila = document.getElementById('j-grila');
  const vedere = document.getElementById('j-vedere');
  function arataGrila(da) {
    if (da && !grila.childElementCount) {
      cards.forEach((card, i) => {
        const a = document.createElement('a');
        a.href = (card.querySelector('.game-opt') || card.querySelector('.game-cta')).href;
        const img = document.createElement('img');
        img.alt = '';
        img.src = card.querySelector('source').srcset.split(' ')[0];
        const titlu = document.createElement('b');
        titlu.textContent = card.querySelector('.game-title').textContent;
        const nr = document.createElement('small');
        nr.textContent = String(i + 1).padStart(2, '0');
        nr.setAttribute('aria-hidden', 'true');
        a.dataset.joc = card.id;
        a.append(img, nr, titlu);
        // același semn ca în carusel: jocul se poate juca online
        const glob = card.querySelector('.game-onl svg');
        if (glob) {
          const onl = glob.cloneNode(true);
          onl.removeAttribute('aria-hidden');
          onl.setAttribute('role', 'img');
          onl.setAttribute('aria-label', 'Online');
          onl.setAttribute('class', 'j-onl');
          a.append(onl);
        }
        a.addEventListener('click', () => store.set('frq_joc_slide', i));
        grila.append(a);
      });
    }
    grila.hidden = !da;
    row.closest('.hub-rail').hidden = da;
    dotsBox.hidden = da;
    document.getElementById('j-poz').hidden = da;
    vedere.setAttribute('aria-expanded', String(da));
    vedere.querySelector('span').textContent = I18n.t(da ? 'Carusel' : 'Grilă');
    vedere.querySelector('path').setAttribute('d', da
      ? 'M0 3h3v10H0zm5-2h6v14H5zm8 2h3v10h-3z'
      : 'M1 1h6v6H1zm8 0h6v6H9zM1 9h6v6H1zm8 0h6v6H9z');
  }
  vedere.addEventListener('click', () => {
    arataGrila(grila.hidden);
    store.set('frq_grila', !grila.hidden);
    if (grila.hidden) laLocul();
  });
  arataGrila(store.get('frq_grila', false) === true);
  let last = -1;
  const step = () => cards[0].offsetWidth + parseFloat(getComputedStyle(row).columnGap || 0);
  const sync = () => {
    if (!cards[0].offsetWidth) return;
    const i = Math.round(row.scrollLeft / step());
    const visible = Math.max(1, Math.round(row.clientWidth / step()));
    dots.forEach((d, j) => d.classList.toggle('is-on', j >= i && j < i + visible));
    // al câtelea joc e în față, din câte (pe ecran lat se văd mai multe: „1-3 / 10")
    const poz = document.getElementById('j-poz');
    if (poz) poz.textContent = visible > 1 ? `${i + 1}-${Math.min(cards.length, i + visible)} / ${cards.length}` : `${i + 1} / ${cards.length}`;
    document.querySelector('.hub-prev').disabled = row.scrollLeft < 4;
    document.querySelector('.hub-next').disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4;
    if (i !== last && last !== -1) Shared.haptic();
    if (i !== last) store.set('frq_joc_slide', i);
    last = i;
  };
  // înapoi la jocul de data trecută, fără animație
  const laLocul = () => {
    last = -1;
    const i = Math.min(cards.length - 1, Math.max(0, store.get('frq_joc_slide', 0)));
    row.style.scrollBehavior = 'auto';
    row.scrollLeft = i * step();
    row.style.scrollBehavior = '';
    sync();
  };
  row.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  document.querySelector('.hub-prev').addEventListener('click', () => row.scrollBy({ left: -step(), behavior: 'smooth' }));
  document.querySelector('.hub-next').addEventListener('click', () => row.scrollBy({ left: step(), behavior: 'smooth' }));
  // ---------- meniul principal, jocurile, Profilul, după # ----------
  // Fiecare ecran are adresa lui, deci butonul Înapoi al telefonului urcă un nivel.
  const ECRANE = { provocari: 'ecran-provocari', feedback: 'ecran-feedback', meniu: 'ecran-meniu', jocuri: 'ecran-jocuri', setari: 'ecran-setari', profil: 'ecran-profil', recorduri: 'ecran-recorduri' };
  let laPrieteni = false;
  function ecran() {
    const h = location.hash.slice(1);
    // Prietenii stau acum în Profil: #prieteni (notificări, linkuri vechi) duce acolo, la ei
    if (h === 'prieteni') { laPrieteni = true; Shared.mergi('#profil'); return; }
    // #online și #local: adresele vechi ale listei (linkuri salvate)
    const e = ['jocuri', 'online', 'local'].includes(h) ? 'jocuri' : ECRANE[h] ? h : 'meniu';
    Object.entries(ECRANE).forEach(([k, id]) => { document.getElementById(id).hidden = k !== e; });
    if (e === 'jocuri') {
      if (h !== 'jocuri') Shared.mergi('#jocuri');
      requestAnimationFrame(laLocul);
    }
    if (e === 'provocari') {
      arataProvocari();
      document.getElementById('prov-t').focus();
    }
    if (e === 'feedback') {
      previzualizare();
      document.getElementById('fb-t').focus();
    }
    if (e === 'setari') randeazaSetari();
    if (e === 'profil') randeazaProfil();
    if (e === 'recorduri') randeazaRecorduri();
    if (e === 'meniu') randeazaAzi();
    window.scrollTo(0, 0);
    if (e === 'profil' && laPrieteni) { laPrieteni = false; requestAnimationFrame(() => document.getElementById('pf-prieteni').scrollIntoView({ block: 'start' })); }
  }
  window.addEventListener('hashchange', ecran);
  // „‹ Profil": Setările, Prietenii și Recordurile stau în Profil
  document.querySelectorAll('[data-inapoi]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    Shared.inapoi();
  }));

  // ---------- Acasă ----------
  // Sus un singur lucru mare de făcut, cu ce câștigi. Dedesubt: jucătorul nou vede cei
  // trei primi pași (așa înțelege jocul: joci, deschizi o ladă, alergi cu mașina), ceilalți
  // lista „Azi": provocările și misiunile la un loc, ce e gata la coadă, tăiat.
  const E = window.Economie;
  const milT = n => (E ? E.mil(n) : `${n} mil.`);
  const PROV_MIL = E ? E.RECOMPENSE.provocare : 5;
  const PROVOCARI = [
    ['sus-sau-jos', 'Sus sau jos', 'sus-sau-jos.html?online&provocare'],
    ['ordine', 'În ordine', 'ordine.html?online&provocare'],
    ['startul', 'Startul zilei', 'drag.html?online&provocare'],
    ['carti', 'Duel de cărți', 'carti.html?provocare'],
    ['geaman', 'Geamănul', 'geaman.html?provocare'],
  ];
  const POZA_JOC = { 'sus-sau-jos': 'img/hub-sus-sau-jos-640.webp', ordine: 'img/hub-ordine-640.webp', drag: 'img/hub-drag-640.webp', colectie: 'img/hub-garaj-640.webp', carti: 'img/hub-carti-640.webp', geaman: 'img/hub-samsar-640.webp', cursa: 'img/hub-cursa-640.jpg' };
  const BIFA = '<svg class="azi-ok" viewBox="0 0 24 24" aria-label="Gata"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  // Datele din portofel sunt sursa unică pentru progres și recompense.
  async function arataProvocari() {
    const stare = document.getElementById('prov-stare');
    const lista = document.getElementById('prov-lista');
    const progres = document.getElementById('prov-progres');
    const contActiv = window.FrqCloud && FrqCloud.areCont();
    const salvat = contActiv ? FrqCloud.portofelSalvat() : null;
    // starea stă în locul notei din dreapta scorului, ca lista să nu se miște
    const spune = t => { stare.textContent = I18n.t(t); };
    const deseneaza = r => {
      const facute = r?.azi?.provocari || {};
      const n = PROVOCARI.filter(([k]) => facute[k]).length;
      progres.max = PROVOCARI.length;
      progres.value = n;
      document.getElementById('prov-scor').textContent = n + ' / ' + PROVOCARI.length;
      const randuri = PROVOCARI.map(([k, nume, href]) => randAzi({
        semn: '<img class="prov-poza" src="' + pozaPentru(href) + '" alt="">',
        href, text: nume, gata: !!facute[k],
        bani: facute[k] ? '✓ ' + I18n.t('Gata') : '+' + milT(PROV_MIL)
      })).join('');
      // Nu pierde focusul când sosește răspunsul de la server.
      const ales = [...lista.querySelectorAll('a')].indexOf(document.activeElement);
      lista.innerHTML = randuri;
      if (ales !== -1) lista.querySelectorAll('a')[ales].focus({ preventScroll: true });
    };
    deseneaza(salvat);
    spune('Aceleași mașini pentru toți');
    if (!navigator.onLine) { spune('Ești offline. Revino online pentru recompense.'); return; }
    if (!contActiv) return;
    if (!salvat || !salvat.azi) spune('Verificăm progresul…');
    try {
      const r = await FrqCloud.portofel();
      if (location.hash !== '#provocari') return;
      deseneaza(r);
      puneBani(r);
      spune('Aceleași mașini pentru toți');
    } catch {
      spune('Progresul nu a putut fi actualizat.');
    }
  }
  const SAG = '<svg class="azi-s" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  // un rând: căsuța (bifată când e gata) sau numărul pasului, ce e, ce câștigi
  const randAzi = ({ semn, gata, href, text, sub = '', bani = '' }) => `<li><a class="azi-r${gata ? ' is-gata' : ''}" href="${href}">${semn}<span class="azi-r-t"><b>${text}</b>${sub ? `<small>${sub}</small>` : ''}</span>${bani ? `<span class="azi-bani">${bani}</span>` : ''}${gata ? '' : SAG}</a></li>`;
  const casuta = gata => `<span class="azi-bif${gata ? ' is-gata' : ''}">${gata ? BIFA : ''}</span>`;
  // Primii pași: din server (contul are bifele) sau, fără cont, aceiași trei, nefăcuți
  const PASI_TEXT = { partida: ['Joacă o partidă', 'Câștigi milioane'], lada: ['Deschide o ladă', 'Iei o mașină reală în garaj'], startul: ['Aleargă cu ea în Cursa', 'Mașina ta pe pistă'] };
  const pasiDe = r => {
    if (r && r.primii_pasi && !r.primii_pasi.platit) return r.primii_pasi.pasi;
    if (window.FrqCloud && FrqCloud.areCont()) return null;
    return E ? E.PRIMII_PASI.pasi.map(x => ({ ...x, gata: false })) : null;
  };
  function puneErou({ k, titlu, sub, href, poza, buton = 'Joacă', bani = '' }) {
    document.getElementById('azi-joaca-k').textContent = k;
    document.getElementById('azi-joaca-t').textContent = titlu;
    document.getElementById('azi-joaca-s').textContent = sub;
    document.getElementById('azi-joaca').href = href;
    document.getElementById('azi-go-t').textContent = buton;
    document.getElementById('azi-go-b').textContent = bani;
    const f = document.getElementById('azi-foto');
    if (!f.src.endsWith(poza)) { f.srcset = `${poza} 640w, ${poza.replace('-640', '')} 1280w`; f.src = poza; }
  }
  const pozaPentru = href => POZA_JOC[(Object.keys(POZA_JOC).find(x => href.startsWith(x)) || 'drag')];
  function randeazaAziCu(r) {
    const azi = r && r.azi, p = r && r.portofel;
    const ziFacuta = k => !!(azi && azi.provocari && azi.provocari[k]);
    const misiuni = (r && r.misiuni) || [];
    const gratis = p ? p.lazi_gratis : 0;
    const pasi = pasiDe(r);
    const ul = document.getElementById('azi-lista');
    const provFacute = PROVOCARI.filter(([k]) => ziFacuta(k)).length;
    // seria de zile (o zi lipsă nu o rupe)
    const serie = document.getElementById('azi-serie');
    const zile = p && p.serie && p.ultima_zi && azi && (Date.parse(azi.data) - Date.parse(p.ultima_zi)) / 864e5 <= 2 ? p.serie : 0;
    serie.hidden = zile < 2 || !!pasi;
    serie.textContent = `Seria: ${zile} zile`;
    if (pasi) {
      // jucătorul nou: primul pas nefăcut e mare sus
      const i = Math.max(0, pasi.findIndex(x => !x.gata)), urm = pasi[i];
      // pasul mare de sus și rândul lui din listă duc în același loc
      const PAS = {
        partida: { titlu: 'Sus sau jos', sub: 'Care mașină are mai mult? Un minut.', href: 'sus-sau-jos.html?online&provocare', bani: `+${milT(PROV_MIL)}` },
        lada: { titlu: 'Prima ladă', sub: 'O mașină reală, a ta.', href: 'colectie.html#lazi', buton: 'Deschide', bani: gratis ? 'gratis' : '' },
        startul: { titlu: 'Cursa', sub: 'Aleargă cu mașina ta.', href: 'cursa.html?joaca', buton: 'Aleargă' },
      };
      const EROU_PAS = PAS[urm.id] || { titlu: urm.text, sub: '', href: urm.link };
      puneErou({ k: ['Primul pas', 'Pasul 2', 'Ultimul pas'][i] || 'Primii pași', poza: pozaPentru(EROU_PAS.href), ...EROU_PAS });
      document.getElementById('azi-t').textContent = 'Primii pași';
      document.getElementById('azi-nr').textContent = 'Pachet Sport gratis la final';
      // pasul de acum e deja butonul mare; aici rămân ceilalți
      ul.innerHTML = pasi.map((x, j) => {
        if (j === i) return '';
        const [t, sb] = PASI_TEXT[x.id] || [x.text, ''];
        return randAzi({ semn: `<span class="azi-pas${x.gata ? ' is-gata' : ''}">${x.gata ? BIFA : j + 1}</span>`, gata: x.gata, href: (PAS[x.id] || x).href || x.link, text: t, sub: sb });
      }).join('') + randAzi({ semn: `<span class="azi-i">${Shared.icon('zi')}</span>`, href: '#provocari', text: 'Provocările zilei', sub: provFacute < PROVOCARI.length ? `Următoarea: ${(PROVOCARI.find(([k]) => !ziFacuta(k)) || PROVOCARI[0])[1]}` : 'Toate gata azi', bani: `${provFacute} din ${PROVOCARI.length}` });
      return;
    }
    // ziua obișnuită: întâi prima provocare nefăcută (pornind în fiecare zi de la alt joc),
    // apoi o misiune, o ladă gratis, Cupa; altfel recordul la Sus sau jos
    const zi = Math.floor(Date.now() / 864e5) % PROVOCARI.length;
    const prov = [...PROVOCARI.slice(zi), ...PROVOCARI.slice(0, zi)].find(([k]) => !ziFacuta(k));
    const mis = misiuni.find(m => !m.gata);
    // butonul mare spune „Joacă”, deci pornește jocul (?joaca, shared.js). Startul rămâne la meniu:
    // misiunile lui pot cere un duel, nu cursa pe care o pornește butonul de acolo.
    const direct = l => (/^(cursa|carti|geaman)\.html$/.test(l) ? `${l}?joaca` : /^(sus-sau-jos|ordine)\.html\?online$/.test(l) ? `${l}&joaca` : l);
    const cupa = azi && azi.cupa && azi.cupa.azi && !azi.cupa.inscris;
    const erou = prov ? { id: `p:${prov[0]}`, k: 'Provocarea zilei', titlu: prov[1], sub: 'Aceleași mașini pentru toți', href: prov[2], bani: `+${milT(PROV_MIL)}` }
      : mis ? { id: `m:${mis.text}`, k: 'Misiunea zilei', titlu: mis.text, sub: '', href: direct(mis.link), bani: `+${milT(mis.mil)}` }
        : gratis ? { id: 'lada', k: 'Garajul meu', titlu: gratis === 1 ? 'Lada gratis' : `${gratis} lăzi gratis`, sub: 'O mașină reală, a ta.', href: 'colectie.html#lazi', buton: 'Deschide' }
          : cupa ? { id: 'cupa', k: 'E deschisă azi', titlu: 'Cupa de duminică', sub: 'În Cursa, aceeași mașină pentru toți', href: 'cursa.html#cupa', buton: 'Aleargă' }
            : { id: 'rec', k: 'Ai făcut tot azi', titlu: 'Sus sau jos', sub: 'Bate-ți recordul', href: direct('sus-sau-jos.html?online') };
    puneErou({ ...erou, poza: pozaPentru(erou.href) });
    document.getElementById('azi-t').textContent = 'Azi';
    document.getElementById('azi-nr').textContent = '';
    const deFacut = [], facute = [];
    if (gratis && erou.id !== 'lada') deFacut.push(randAzi({ semn: `<span class="azi-i">${Shared.icon('lada')}</span>`, href: 'colectie.html#lazi', text: gratis === 1 ? 'O ladă gratis' : `${gratis} lăzi gratis`, sub: 'Te așteaptă în Garaj' }));
    if (cupa && erou.id !== 'cupa') deFacut.push(randAzi({ semn: `<span class="azi-i">${Shared.icon('cupa')}</span>`, href: 'cursa.html#cupa', text: 'Cupa de duminică', sub: 'E deschisă azi' }));
    // cele cinci provocări au ecranul lor; aici un singur rând, cu câte ai făcut
    const toate = provFacute === PROVOCARI.length;
    (toate ? facute : deFacut).push(randAzi({ semn: toate ? casuta(true) : `<span class="azi-i">${Shared.icon('zi')}</span>`, gata: toate, href: '#provocari', text: 'Provocările zilei', sub: toate ? '' : `+${milT(PROV_MIL)} fiecare`, bani: `${provFacute} din ${PROVOCARI.length}` }));
    for (const m of misiuni) {
      if (erou.id === `m:${m.text}`) continue;
      (m.gata ? facute : deFacut).push(randAzi({ semn: casuta(m.gata), gata: m.gata, href: m.gata ? 'colectie.html' : m.link, text: m.text, sub: m.gata ? 'Misiune' : `Misiune · ${m.progres} din ${m.n}`, bani: `+${milT(m.mil)}` }));
    }
    ul.innerHTML = [...deFacut, ...facute].join('');
  }
  // Banii, sus pe Acasă, Jocuri și Profil (apeși și ajungi în Garaj)
  function puneBani(r) {
    const p = r && r.portofel;
    // necunoscut (cont fără portofel adus încă, fără semnal): „–", nu 0, ca să nu pară pierdut
    const faraCont = !window.FrqCloud || !FrqCloud.areCont();
    document.getElementById('brand-bani-n').textContent = p ? milT(p.mil) : faraCont ? milT(0) : '– mil.';
  }
  async function randeazaAzi() {
    const salvat = window.FrqCloud ? FrqCloud.portofelSalvat() : null;
    randeazaAziCu(salvat);
    if (!window.FrqCloud || !FrqCloud.areCont()) return;
    incarcaPrieteni().then(arataInvitatiiAzi);
    // la a doua deschidere a aplicației (nu la prima), întrebăm de notificări
    try {
      if (!sessionStorage.getItem('frq_sesiune')) { sessionStorage.setItem('frq_sesiune', '1'); localStorage.setItem('frq_vizite', String((Number(localStorage.getItem('frq_vizite')) || 0) + 1)); }
      if (Number(localStorage.getItem('frq_vizite')) >= 2 && window.FrqNotif) setTimeout(() => { if (!document.getElementById('ecran-meniu').hidden) FrqNotif.propune('inceput'); }, 4000);
    } catch { /* fără stocare */ }
    try {
      const r = await FrqCloud.portofel();
      randeazaAziCu(r);
      puneBani(r);
      // a jucat deja (primul pas făcut sau o provocare azi), dar n-are nume: „Cum te cheamă?"
      const aJucat = (r.primii_pasi && r.primii_pasi.pasi.some(x => x.id === 'partida' && x.gata)) || (r.azi && Object.values(r.azi.provocari || {}).some(Boolean));
      if (aJucat && (!FrqCloud.numeLocal() || /^Jucător [0-9A-F]{4}$/.test(r.nume || ''))) FrqCloud.cereNumele(document.getElementById('ecran-meniu'));
      // ce a venit cât ai lipsit (Cupa, premiul săptămânii, seturi): doar pe meniu, nu peste alt ecran
      if (!document.getElementById('ecran-meniu').hidden) FrqCloud.arataPremiiNoi(r.premii);
    } catch { /* rămâne lista de bază */ }
    arataInvitatiiAzi();
  }
  // banii se văd de la prima desenare (portofelul ținut pe telefon), apoi cei de pe server
  puneBani(window.FrqCloud ? FrqCloud.portofelSalvat() : null);
  if (window.FrqCloud && FrqCloud.areCont() && location.hash.length > 1) FrqCloud.portofel().then(puneBani).catch(() => {});

  // ---------- contul, în Profil (cont.js) ----------
  let pentruMail = new URLSearchParams(location.search).has('mail');
  const cont = window.FrqCont ? FrqCont.monteaza(document.getElementById('c-cont'), {
    // un cont fără mail are de obicei deja un garaj pe telefon (se înlocuiește dacă intri în altul)
    areGaraj: () => FrqCloud.areCont(),
    laSchimbare: () => { puneAntet(); incarcaPrieteni(); if (location.hash === '#profil') capProfil(); },
  }) : null;

  // ---------- Prietenii ----------
  // Lista, cererile și invitațiile la joc (funcția `prieteni`). Bulina din antet:
  // cereri primite și invitații la joc care încă așteaptă.
  const esc = Shared.esc;
  const NUME_JOC = { licitatie: 'Licitația', draft: 'Mașina perfectă', startul: 'Startul live', 'sus-sau-jos': 'Sus sau jos', ordine: 'În ordine', carti: 'Duel de cărți' };
  const linkJoc = (joc, cod) => (joc === 'startul' ? `drag.html?online&live=${cod}` : `camera.html?cod=${cod}`);
  const linkNou = (joc, id) => (joc === 'startul' ? `drag.html?online&invita=${id}` : `camera.html?joc=${joc}&invita=${id}`);
  let pr = null, mesajPrieteni = '';
  // Linkul unui prieten (?inv=…): „Adaugi pe X?" și sunteți prieteni pe loc. Fără
  // cont legat: o dată „leagă-ți garajul", apoi rămâne în Prieteni până îl legi.
  async function prietenDinLink() {
    const v = window.FrqCloud && FrqCloud.prietenDinLink();
    if (!v || !FrqCloud.areCont()) return;
    let c;
    try { c = await FrqCloud.prieteni({ actiune: 'cine', cod: v.cod }); } catch { return; }
    if (c.eroare || c.propriu || c.deja) { FrqCloud.tinePrietenDinLink(null); return; }
    if (!c.legat) {
      if (v.aratat) return;
      FrqCloud.tinePrietenDinLink({ ...v, nume: c.nume, aratat: true });
      if (await Shared.intreaba(I18n.t('Ca să fii prieten cu {n}, salvează-ți garajul pe mail.', { n: c.nume }), { titlu: I18n.t('Prieteni'), da: 'Salvează-ți garajul', nu: 'Mai târziu', primar: 'da' })) { pentruMail = true; Shared.mergi('#profil'); }
      return;
    }
    const da = await Shared.intreaba(I18n.t('Adaugi pe {n} la prieteni?', { n: c.nume }), { titlu: I18n.t('Prieteni'), da: 'Adaugă', nu: 'Nu', primar: 'da' });
    FrqCloud.tinePrietenDinLink(null);
    if (!da) return;
    let r;
    try { r = await FrqCloud.prieteni({ actiune: 'link', cod: v.cod }); } catch { r = { eroare: 'retea' }; }
    mesajPrieteni = r.prieteni ? I18n.t('Acum ești prieten cu {n}.', { n: r.nume })
      : r.eroare === 'el nelegat' ? I18n.t('{n} nu și-a salvat încă garajul pe mail.', { n: r.nume || c.nume })
      : r.eroare === 'prea multi' ? I18n.t('Unul dintre voi a atins numărul maxim de prieteni.')
      : I18n.t('Nu s-a putut adăuga acum.');
    if (location.hash === '#profil') randeazaPrieteni(); else Shared.mergi('#prieteni');
  }
  setTimeout(prietenDinLink, 800);
  async function incarcaPrieteni() {
    if (!window.FrqCloud || !FrqCloud.areCont()) return null;
    try { pr = await FrqCloud.prieteni({ actiune: 'stare' }); } catch { return null; }
    puneAntet();
    return pr;
  }
  // Sus în dreapta: inițiala ta (sau „?" fără cont). Bulina: câte cereri și invitații te
  // așteaptă; fără ele, un punct cât timp garajul nu e legat de mail.
  function puneAntet() {
    const n = (window.FrqCloud && FrqCloud.numeLocal()) || '', av = document.getElementById('brand-av'), b = document.getElementById('pr-bula');
    // fără nume, omulețul (un „?” s-ar confunda cu „Cum se joacă” din jocuri)
    av.innerHTML = n.trim() ? Shared.esc(n.trim().charAt(0).toUpperCase()) : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
    const k = pr ? pr.primite.length + pr.invitatii.length : 0, faraMail = !(window.FrqCloud && FrqCloud.areCont()) || !!(pr && pr.legat === false);
    b.textContent = k || ''; b.classList.toggle('is-punct', !k); b.hidden = !k && !faraMail;
  }
  puneAntet();
  // invitațiile la joc, sus în Azi (cine te așteaptă acum)
  function arataInvitatiiAzi() {
    const ul = document.getElementById('azi-lista');
    ul.querySelectorAll('.azi-inv').forEach(x => x.remove());
    if (!pr || !pr.invitatii.length) return;
    ul.insertAdjacentHTML('afterbegin', pr.invitatii.slice(0, 2).map(i => `<li class="azi-inv"><a class="azi-r" href="${linkJoc(i.joc, i.cod)}"><span class="azi-i">${Shared.icon('prieten')}</span><span class="azi-r-t"><b>${esc(i.de)} te invită</b><small>${NUME_JOC[i.joc] || 'Un joc'}${i.miza ? ` · ${i.miza} mil. miză` : ''}</small></span><span class="azi-intra">Intră</span></a></li>`).join(''));
  }
  // Prietenii, în Profil: sus căutarea și Invită (linkul tău); dedesubt, într-o singură
  // listă, cine te așteaptă la un joc, cine vrea să fiți prieteni, prietenii și cererile tale.
  const IC_CAUTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
  const avM = n => `<span class="pr-av" aria-hidden="true">${esc(String(n || '?').trim().charAt(0).toUpperCase())}</span>`;
  async function randeazaPrieteni() {
    const el = document.getElementById('pr-in'), nr = document.getElementById('pr-nr');
    const dinLink = FrqCloud && FrqCloud.prietenDinLink();
    const invita = '<button class="btn btn-ghost pr-inv-b" type="button" id="pr-link">Invită</button>';
    // fără cont (n-a jucat încă): prietenii vin după ce îți alegi numele
    const faraCont = `<p class="pr-nota">${I18n.t('Alege-ți numele mai sus și îți poți adăuga prieteni.')}</p>`;
    nr.textContent = '';
    if (!window.FrqCloud || !FrqCloud.areCont()) { el.innerHTML = faraCont; return; }
    if (!pr) el.innerHTML = Shared.schelet(3);
    if (!(await incarcaPrieteni())) { el.innerHTML = '<p class="pr-nota">Prietenii nu se pot încărca acum.</p><button class="btn btn-ghost iar-b" type="button">Încearcă din nou</button>'; el.querySelector('.iar-b').onclick = randeazaPrieteni; return; }
    const jocuri = Object.keys(NUME_JOC);
    nr.textContent = pr.prieteni.length || '';
    const randuri = [
      ...pr.invitatii.map(i => `<li class="pr-r pr-inv">${avM(i.de)}<span class="pr-t"><b>${esc(i.de)}</b><small>Te invită la ${NUME_JOC[i.joc] || 'un joc'}${i.miza ? ` · ${i.miza} mil.` : ''}</small></span>
        <a class="btn btn-primary" href="${linkJoc(i.joc, i.cod)}">Intră</a><button class="btn btn-ghost pr-x" type="button" data-refuza="${esc(i.id)}" aria-label="Refuză">&times;</button></li>`),
      ...pr.primite.map(x => `<li class="pr-r">${avM(x.nume)}<span class="pr-t"><b>${esc(x.nume)}</b><small>Vrea să fiți prieteni</small></span>
        <button class="btn btn-primary" type="button" data-accepta="${esc(x.id)}">Acceptă</button><button class="btn btn-ghost pr-x" type="button" data-refuz="${esc(x.id)}" aria-label="Refuză">&times;</button></li>`),
      ...pr.prieteni.map(x => `<li class="pr-r pr-p">${avM(x.nume)}<span class="pr-t"><b>${esc(x.nume)}</b></span>
        <button class="btn btn-ghost" type="button" data-joaca="${esc(x.id)}">Provoacă</button><button class="btn btn-ghost pr-x" type="button" data-sterge="${esc(x.id)}" data-nume="${esc(x.nume)}" aria-label="Șterge din prieteni">&times;</button>
        <div class="pr-jocuri" hidden>${jocuri.map(j => `<a class="azi-chip" href="${linkNou(j, x.id)}">${NUME_JOC[j]}</a>`).join('')}</div></li>`),
      ...pr.trimise.map(x => `<li class="pr-r pr-trimisa">${avM(x.nume)}<span class="pr-t"><b>${esc(x.nume)}</b><small>Cerere trimisă</small></span><button class="btn btn-ghost pr-x" type="button" data-sterge="${esc(x.id)}" aria-label="Anulează cererea">&times;</button></li>`),
    ];
    el.innerHTML = `
      <form class="pr-cauta" id="pr-adauga"><label class="pr-cauta-in">${IC_CAUTA}<input type="search" enterkeyhint="search" required maxlength="17" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Caută după nume" aria-label="Numele unui prieten"></label>${invita}<ul class="pr-sug" id="pr-sug" hidden></ul></form>
      <p class="cam-err${mesajPrieteni ? ' is-ok' : ''}" id="pr-err" role="alert"${mesajPrieteni ? '' : ' hidden'}>${esc(mesajPrieteni)}</p>
      ${randuri.length ? `<ul class="pr-l">${randuri.join('')}</ul>` : '<p class="pr-nota">Niciun prieten încă. Caută-l după nume sau trimite-i linkul tău cu Invită.</p>'}`;
    mesajPrieteni = '';
  }
  document.getElementById('pr-in').addEventListener('click', async e => {
    // doar butoanele listei (Adaugă trimite formularul, îl prinde `submit`)
    const t = e.target.closest('button:not([type=submit])');
    // sugestiile căutării au handlerul lor (mai jos); aici ar fi redesenat lista și golit căutarea
    if (!t || t.dataset.alege != null) return;
    const d = t.dataset;
    if (d.joaca) { const j = t.closest('li').querySelector('.pr-jocuri'); j.hidden = !j.hidden; return; }
    if (t.id === 'pr-link') {
      // fără cont încă: pagina de invitații din Garaj (acolo se face și contul)
      if (!pr) { location.href = 'colectie.html#invita'; return; }
      const link = FrqCloud.linkInvitatie((pr.eu && pr.eu.id_public) || pr.cod);
      const text = I18n.t('Hai să fim prieteni în FRQ:');
      try { if (navigator.share) { await navigator.share({ text, url: link }); return; } } catch (x) { if (x && x.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(`${text} ${link}`); t.textContent = I18n.t('Link copiat'); } catch { window.prompt(I18n.t('Copiază linkul'), link); }
      return;
    }
    t.disabled = true;
    try {
      if (d.accepta) await FrqCloud.prieteni({ actiune: 'raspunde', cu: d.accepta, accepta: true });
      if (d.refuz) await FrqCloud.prieteni({ actiune: 'raspunde', cu: d.refuz, accepta: false });
      if (d.refuza) await FrqCloud.prieteni({ actiune: 'refuza', id: d.refuza });
      if (d.sterge) {
        if (d.nume && !(await Shared.intreaba(I18n.t('Îl ștergi pe {n} din prieteni?', { n: d.nume }), { da: 'Șterge', nu: 'Nu' }))) { t.disabled = false; return; }
        await FrqCloud.prieteni({ actiune: 'sterge', cu: d.sterge });
      }
    } catch { /* lista arată starea reală */ }
    randeazaPrieteni();
  });
  // Caută: după 3 litere, până la 5 jucători al căror ID începe așa; atingi unul (sau Caută)
  // și vezi întâi cine e. Cererea pleacă doar după ce confirmi.
  let ceasCauta = 0, cautare = 0, sugestii = [];
  // numele ca ID: fără diacritice, litere mici, fără spații („Cătălin Pop" -> catalinpop)
  const idDin = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_.]/g, '');
  const ascundeSugestii = () => { const u = document.getElementById('pr-sug'); if (u) { u.hidden = true; u.innerHTML = ''; } };
  document.getElementById('pr-in').addEventListener('input', e => {
    if (!e.target.closest('#pr-adauga')) return;
    // mesajul de jos (peste pagină) pleacă când scrii din nou
    document.getElementById('pr-err').hidden = true;
    const q = e.target.value.trim().replace(/^@/, ''), n = ++cautare;
    clearTimeout(ceasCauta);
    sugestii = [];   // cele vechi erau pentru alt text: nici Enter, nici atingerea nu le mai iau
    { const u = document.getElementById('pr-sug'); if (u) u.classList.add('is-vechi'); }
    if (idDin(q).length < 3) { ascundeSugestii(); return; }
    ceasCauta = setTimeout(async () => {
      let r;
      try { r = await FrqCloud.prieteni({ actiune: 'cauta', q }); } catch { if (n === cautare) ascundeSugestii(); return; }
      const u = document.getElementById('pr-sug');
      if (n !== cautare || !u) return;
      u.classList.remove('is-vechi');
      const l = (r && r.rezultate) || [];
      sugestii = l.map(x => ({ ...x, q: idDin(q) }));
      u.innerHTML = l.map(x => `<li><button type="button" data-alege="${esc(x.id_public)}" data-q="${esc(idDin(q))}"><span class="pr-sug-av" aria-hidden="true">${esc((x.nume || '?').trim().charAt(0).toUpperCase())}</span><span><b>${esc(x.nume)}</b><small>${x.masini === 1 ? '1 mașină' : `${x.masini || 0} mașini`}</small></span></button></li>`).join('');
      u.hidden = !l.length;
    }, 300);
  });
  document.getElementById('pr-in').addEventListener('click', e => {
    const b = e.target.closest('[data-alege]');
    if (b) {
      // doar o sugestie pentru textul scris acum (una rămasă de la căutarea dinainte nu se ia)
      if (b.closest('.is-vechi') || b.dataset.q !== idDin(document.querySelector('#pr-adauga input').value.trim().replace(/^@/, ''))) return;
      document.querySelector('#pr-adauga input').value = b.querySelector('b').textContent; cautaPrieten(b.dataset.alege); return;
    }
  });
  // lista de sugestii se închide la orice atingere în afara căutării (și cu Escape)
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#pr-adauga')) ascundeSugestii(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ascundeSugestii(); });
  document.getElementById('pr-in').addEventListener('submit', e => {
    if (e.target.id !== 'pr-adauga') return;
    e.preventDefault();
    // Caută (Enter): potrivirea exactă sau prima sugestie pentru textul de acum, altfel numele scris, ca ID
    const v = e.target.querySelector('input').value.trim(), cod = idDin(v.replace(/^@/, ''));
    const aleTale = sugestii.filter(x => x.q === cod && x.id_public.startsWith(cod));
    const prima = aleTale.find(x => x.id_public === cod) || aleTale[0];
    cautaPrieten(prima ? prima.id_public : cod);
  });
  async function cautaPrieten(cod) {
    const f = document.getElementById('pr-adauga'), err = document.getElementById('pr-err');
    const arata = (t, ok = false) => { err.hidden = false; err.classList.toggle('is-ok', ok); err.textContent = t; };
    ascundeSugestii();
    clearTimeout(ceasCauta); cautare++;
    f.querySelector('button').disabled = true;
    let c;
    try { c = await FrqCloud.prieteni({ actiune: 'cine', cod }); } catch { c = { eroare: 'retea' }; }
    f.querySelector('button').disabled = false;
    if (c.eroare) { arata(I18n.t(c.eroare === 'cod' ? 'Niciun jucător cu numele ăsta.' : 'Nu se poate căuta acum.')); return; }
    if (c.propriu) { arata(I18n.t('E numele tău.')); return; }
    if (c.deja) { arata(I18n.t('Sunteți deja prieteni.'), true); return; }
    const cine = c.nume || cod;
    if (!(await Shared.intreaba(I18n.t('Îi trimiți lui {n} o cerere de prietenie?', { n: cine }), { titlu: I18n.t('Prieteni'), da: 'Trimite cererea', nu: 'Nu', primar: 'da' }))) return;
    f.querySelector('button').disabled = true;
    const ERORI = { cod: 'Niciun jucător cu numele ăsta.', propriu: 'E numele tău.', deja: 'Sunteți deja prieteni.', trimisa: 'I-ai trimis deja o cerere.', 'prea multi': 'Ai atins numărul maxim de prieteni.', 'prea multe': 'Prea multe cereri într-o oră. Mai încearcă.', 'el nelegat': 'Jucătorul ăsta nu și-a salvat încă garajul pe mail.', 'cont nelegat': 'Salvează-ți garajul pe mail ca să ai prieteni.' };
    try {
      const r = await FrqCloud.prieteni({ actiune: 'cere', cod: c.id_public || cod });
      if (window.FrqNotif) setTimeout(() => FrqNotif.propune('prieten'), 1200);
      await randeazaPrieteni();
      const e2 = document.getElementById('pr-err');
      e2.hidden = false; e2.classList.add('is-ok');
      e2.textContent = I18n.t(r.prieteni ? 'Acum ești prieten cu {n}.' : 'Cerere trimisă lui {n}.', { n: r.nume });
    } catch (x) {
      const k = await FrqCloud.codEroare(x);
      err.hidden = false; err.textContent = I18n.t(ERORI[k] || 'Nu s-a putut trimite acum.');
      f.querySelector('button').disabled = false;
    }
  }

  // ---------- Profilul ----------
  // Statisticile vin din profil_meu (o singură cerere), realizările se socotesc aici
  // din ele, fiecare cu progresul spre țintă: aproape de țintă, omul trage mai tare.
  const CAT_N = { mix: 'Mixt', hp: 'Cai putere', weight: 'Greutate', accel: '0-100 km/h' };
  const REALIZARI = [
    ['Prima provocare', 'Termină o Provocare a zilei', p => p.provocari, 1, 'zi'],
    ['O săptămână', 'Joacă provocări în 7 zile diferite', p => p.zile, 7, 'zi'],
    ['O lună pe pistă', 'Joacă provocări în 30 de zile diferite', p => p.zile, 30, 'ale'],
    ['Colecționar', 'Strânge 50 de mașini', p => p.garaj.masini, 50, 'colectie'],
    ['Garaj plin', 'Strânge 200 de mașini', p => p.garaj.masini, 200, 'garaj'],
    ['Toate', 'Strânge toate mașinile', p => p.garaj.masini, 714, 'garaj'],
    ['Legendar', 'Scoate o mașină legendară', p => p.garaj.legendare, 1, 'rapid'],
    ['Primul set', 'Completează un set', p => p.seturi, 1, 'seturi'],
    ['Zece seturi', 'Completează 10 seturi', p => p.seturi, 10, 'seturi'],
    ['Ochi de expert', 'Fă 15 în Sus sau jos, cu cronometru', p => bestJoc(p, 'sus-sau-jos'), 15, 'misiuni'],
    ['Enciclopedie', 'Fă 25 în Sus sau jos, cu cronometru', p => bestJoc(p, 'sus-sau-jos'), 25, 'misiuni'],
    ['Ordine perfectă', 'Pune 10 mașini la locul lor în În ordine', p => bestJoc(p, 'ordine'), 10, 'cat'],
    ['Primul duel', 'Câștigă un duel în Startul', p => p.dueluri.castigate, 1, 'cls'],
    ['Pilot de duel', 'Câștigă 25 de dueluri', p => p.dueluri.castigate, 25, 'cls'],
    ['Pe acte', 'Câștigă o mașină într-un duel pe acte', p => p.dueluri.acte, 1, 'cod'],
    ['Cu gașca', 'Câștigă 10 partide cu prietenii', p => (p.stat.camere_castigate || 0) + (p.stat.live_castigate || 0), 10, 'prieten'],
    ['Mecanic', 'Duce o piesă a unei mașini la nivelul 5', p => p.garaj.nivel5, 1, 'setari'],
    ['Pilot de test', 'Fă un record cu 25 de mașini', p => p.recorduri, 25, 'ceas'],
    ['Om de încredere', 'Termină 50 de misiuni', p => p.misiuni, 50, 'cum'],
    ['Pe podium', 'Un loc 1-3 la premiile săptămânii sau la Cupă', p => p.podium_saptamana + p.podium_cupa, 1, 'cls'],
  ];
  // fără recordurile mutate deoparte (cat cu „:”, ca În ordine dinainte de vieți)
  function bestJoc(p, joc) { return Math.max(0, ...(p.general || []).filter(x => x.joc === joc && !x.cat.includes(':')).map(x => x.scor)); }
  // Profilul: cine ești, sus, apoi locurile lui (Prieteni, Recorduri, Setări)
  let profilCache = null;
  async function incarcaProfil() {
    if (!window.FrqCloud || !FrqCloud.areCont()) return null;
    try { profilCache = await FrqCloud.profil(); } catch { return profilCache; }
    const p = profilCache;
    if (!p) return null;
    p.garaj = p.garaj || { masini: 0, legendare: 0, nivel5: 0 };
    p.dueluri = p.dueluri || { jucate: 0, castigate: 0, acte: 0 };
    p.stat = p.stat || {};
    return p;
  }
  // o realizare, ca medalie: se umple cu aur de jos în sus, cât ai făcut din ea
  const cat = (v, t, p) => Math.min((p && v(p)) || 0, t);
  const medalie = ([t, d, v, tinta, ic], p, lunga) => {
    const x = cat(v, tinta, p), gata = x >= tinta;
    return `<span class="md${gata ? ' is-gata' : ''}" style="--p:${Math.round((100 * x) / tinta)}%">${Shared.icon(ic)}</span><span class="md-t"><b>${t}</b>${lunga ? `<small>${d}</small>` : ''}<em>${gata ? 'Gata' : `${x} din ${tinta}`}</em></span>`;
  };
  // Profil: cele trei realizări cele mai aproape de gata, apoi Recorduri și Setări
  function randeazaMeniuProfil(p) {
    const ramase = REALIZARI.filter(([, , v, t]) => cat(v, t, p) < t).sort((a, b) => cat(b[2], b[3], p) / b[3] - cat(a[2], a[3], p) / a[3]).slice(0, 3);
    const l = ramase.length === 3 ? ramase : [...ramase, ...REALIZARI.slice(-3)].slice(0, 3), facute = REALIZARI.length - REALIZARI.filter(([, , v, t]) => cat(v, t, p) < t).length;
    document.getElementById('pf-meniu').innerHTML = `<button type="button" class="pf-md3" data-mj="recorduri" aria-label="Realizări">${l.map(r => `<span>${medalie(r, p)}</span>`).join('')}</button>
      <div class="hub-cs"><button type="button" class="hub-c c-recorduri" data-mj="recorduri"><span class="hub-c-i">${Shared.icon('recorduri')}</span><span class="hub-c-t"><b>Recorduri</b><small>${facute} din ${REALIZARI.length} realizări</small></span></button>
      <button type="button" class="hub-c c-setari" data-mj="setari"><span class="hub-c-i">${Shared.icon('setari')}</span><span class="hub-c-t"><b>Setări</b><small>Limbă și sunet</small></span></button></div>`;
  }
  document.getElementById('pf-meniu').addEventListener('click', e => {
    const r = e.target.closest('[data-mj]');
    if (r) { Shared.haptic(); Shared.mergi('#' + r.dataset.mj); }
  });
  // intrarea în Profil: contul și antetul; după o schimbare în cont, doar antetul (contul și-a scris deja mesajul)
  function randeazaProfil() { if (cont) cont.randeaza(); capProfil(); randeazaPrieteni(); }
  // Cartea de pilot: mașina ta (aceeași ca în Garaj și Cursa) în spate, numele și patru cifre.
  // Se desenează pe loc din ce știe telefonul; profilul de pe server completează cifrele.
  function capulProfilului(p) {
    const e = Shared.esc, cap = document.getElementById('pf-cap');
    const nume = (p && p.nume && !/^Jucător /.test(p.nume) && p.nume) || (window.FrqCloud && FrqCloud.numeLocal()) || '';
    const salvat = window.FrqCloud ? FrqCloud.portofelSalvat() : null;
    const masini = p ? p.garaj.masini : salvat && salvat.garaj ? salvat.garaj.length : 0;
    const h = `<span class="pf-av" aria-hidden="true">${nume ? e(nume.trim().charAt(0).toUpperCase()) : Shared.icon('echipa')}</span>
      ${nume ? `<p class="pf-nume">${e(nume)}</p><button class="pf-schimba" type="button" id="pf-schimba" aria-label="Schimbă numele"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg></button>` : '<button class="pf-nume pf-nume-alege" type="button" id="pf-schimba">Alege-ți numele</button>'}`;
    if (cap.dataset.h !== h) { cap.dataset.h = h; cap.innerHTML = h; }
    const castigate = p ? p.dueluri.castigate + (p.stat.camere_castigate || 0) + (p.stat.live_castigate || 0) : 0;
    document.getElementById('pf-cifre').innerHTML = [['Mașini', masini], ['Zile jucate', p ? p.zile : 0], ['Victorii', castigate], ['Seturi', p ? p.seturi : 0]].map(([t, n]) => `<span><b>${n || 0}</b><small>${t}</small></span>`).join('');
    masinaProfil(salvat);
  }
  // Poza mașinii tale: datele mașinilor se iau doar acum, aici sunt singurul lucru care le cere.
  let pozaPusa = '', dateMasini = null;
  async function masinaProfil(salvat) {
    const g = (salvat && salvat.garaj) || [];
    if (!g.length) return;
    let k = '';
    try { k = (localStorage.getItem('frq_cursa_masina') || '').split('#')[0]; } catch { /* fără stocare */ }
    if (!g.some(x => x.masina === k)) k = g.slice().sort((a, b) => b.raritate - a.raritate || (b.nivel || 0) - (a.nivel || 0))[0].masina;
    if (k === pozaPusa) return;
    pozaPusa = k;
    if (!window.CARS) dateMasini = dateMasini || new Promise(gata => { const s = document.createElement('script'); s.src = 'data/cars.js?v=' + versiune; s.onload = s.onerror = gata; document.head.appendChild(s); });
    await dateMasini;
    const c = (window.CARS || []).find(x => `${x.name}|${x.years}` === k);
    if (!c || pozaPusa !== k) return;
    const el = document.getElementById('pf-foto');
    el.querySelectorAll('.art').forEach(x => x.remove());
    el.insertAdjacentHTML('beforeend', Shared.thumbHTML(c));
    Shared.wirePhotos(el);
  }
  document.getElementById('pf-in').addEventListener('click', e => {
    if (!e.target.closest('#pf-schimba') || !cont) return;
    Shared.haptic();
    cont.schimbaNume();
  });
  // venit pentru mail sau cu un cod de scris: căsuța contului stă imediat sub mașina ta
  async function capProfil() {
    const eu = window.FrqCloud;
    document.getElementById('ecran-profil').classList.toggle('mail-sus', !!(pentruMail || (eu && (eu.codAsteptat() || eu.codDinLink()))));
    randeazaMeniuProfil(profilCache);
    capulProfilului(profilCache);
    if (!window.FrqCloud || !FrqCloud.areCont()) return;
    incarcaPrieteni().then(() => { if (location.hash === '#profil') capulProfilului(profilCache); });
    const p = await incarcaProfil();
    if (location.hash !== '#profil' || !p) return;
    capulProfilului(p);
    randeazaMeniuProfil(p);
  }
  // Trei jocuri cu recordul lor mare, cifrele tale, apoi medaliile: întâi cele luate, apoi
  // cele mai aproape. Fără cont, același ecran, gol.
  const GOL = { general: [], garaj: { masini: 0, legendare: 0, nivel5: 0 }, dueluri: { jucate: 0, castigate: 0, acte: 0 }, stat: {}, provocari: 0, zile: 0, seturi: 0, recorduri: 0, misiuni: 0, lazi: 0, podium_saptamana: 0, podium_cupa: 0 };
  async function randeazaRecorduri() {
    const el = document.getElementById('rec-in'), areCont = window.FrqCloud && FrqCloud.areCont();
    if (areCont && !profilCache) el.innerHTML = Shared.schelet(6);
    const p = areCont ? await incarcaProfil() : GOL;
    if (location.hash !== '#recorduri') return;
    if (!p) { el.innerHTML = '<p class="pf-gol">Recordurile nu se pot încărca acum.</p><button class="btn btn-ghost iar-b" type="button">Încearcă din nou</button>'; el.querySelector('.iar-b').onclick = randeazaRecorduri; return; }
    const f = Shared.fmt, scor = (joc, k) => { const r = (p.general || []).find(x => x.joc === joc && x.cat === k); return r ? r.scor : 0; };
    const joc = (href, poza, nume, mare, sub, alte) => `<a class="rc" href="${href}"><img src="img/hub-${poza}-640.webp" alt="" loading="lazy" decoding="async"><span class="rc-t"><b>${nume}</b><small>${sub}</small></span><strong>${mare || '–'}</strong>${alte.length ? `<span class="rc-a">${alte.map(([t, v]) => `<span><small>${t}</small><b>${v || '–'}</b></span>`).join('')}</span>` : ''}</a>`;
    const cuCat = (id, cats) => { const l = cats.map(k => [CAT_N[k], scor(id, k)]), m = l.reduce((a, b) => (b[1] > a[1] ? b : a)); return [m[1], m[1] ? m[0] : 'Fără record încă', l]; };
    const s = cuCat('sus-sau-jos', ['mix', 'hp', 'weight', 'accel']), o = cuCat('ordine', ['hp', 'weight', 'accel']);
    const prieteni = (p.stat.camere_castigate || 0) + (p.stat.live_castigate || 0);
    const cifre = [['Provocări', p.provocari], ['Misiuni', p.misiuni], ['Lăzi deschise', p.lazi], ['Podiumuri', p.podium_saptamana + p.podium_cupa], ['Dueluri câștigate', p.dueluri.castigate], ['Luate pe acte', p.dueluri.acte], ['Cu prietenii', prieteni], ['Zile jucate', p.zile]];
    const parte = r => cat(r[2], r[3], p) / r[3], ord = REALIZARI.slice().sort((a, b) => (parte(b) >= 1) - (parte(a) >= 1) || parte(b) - parte(a)), facute = ord.filter(r => parte(r) >= 1).length;
    el.innerHTML = `
      <div class="rc-l">${joc('sus-sau-jos.html?online', 'sus-sau-jos', 'Sus sau jos', s[0], s[1], s[2])}${joc('ordine.html?online', 'ordine', 'În ordine', o[0], o[1], o[2])}
        ${joc('drag.html?online', 'drag', 'Startul', p.cursa_zilei ? `${f(p.cursa_zilei / 1000, 3)} s` : 0, p.cursa_zilei ? 'Startul zilei' : 'Fără record încă', [])}</div>
      <div class="rc-n">${cifre.map(([t, n]) => `<span><b>${n || 0}</b><small>${t}</small></span>`).join('')}</div>
      <h3 class="rc-h">Realizări <span>${facute} din ${REALIZARI.length}</span></h3>
      <ul class="rc-md">${ord.map(r => `<li>${medalie(r, p, true)}</li>`).join('')}</ul>`;
  }

  // Testerul vede exact datele copiate sau trimise către meniul de distribuire.
  const formular = document.getElementById('fb-form');
  const jocFeedback = document.getElementById('fb-joc');
  const descriere = document.getElementById('fb-text');
  const raport = document.getElementById('fb-preview');
  const mesaj = document.getElementById('fb-stare');
  const distribuie = document.getElementById('fb-share');
  for (const card of cards) jocFeedback.add(new Option(card.querySelector('.game-title').textContent));
  jocFeedback.add(new Option(I18n.t('Cel mai bun samsar')));
  const versiune = new URL(document.currentScript.src).searchParams.get('v');
  document.getElementById('fb-versiune').textContent = 'v' + versiune;
  // Telefonul și browserul: fără ele nu putem reface o problemă. Android spune modelul
  // doar la cerere; iPhone nu-l spune deloc.
  let model = '';
  if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
    navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']).then(d => {
      model = [d.platform === 'Android' && parseInt(d.platformVersion, 10) || '', d.model].filter(Boolean).join(' ');
      if (location.hash === '#feedback') previzualizare();
    }).catch(() => {});
  }
  function dispozitiv() {
    const ua = navigator.userAgent;
    const os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad'
      : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '?';
    const gasit = [['Instagram', /Instagram ([\d]+)/], ['Facebook', /FBAV\/(\d+)/], ['Samsung Internet', /SamsungBrowser\/([\d.]+)/], ['Edge', /Edg(?:A|iOS)?\/(\d+)/], ['Opera', /OPR\/(\d+)/],
      ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/([\d.]+)/]].map(([n, r]) => [n, ua.match(r)]).find(([, m]) => m);
    const instalat = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    return [[os, model].filter(Boolean).join(' '), gasit ? `${gasit[0]} ${gasit[1][1]}` : '', I18n.t(instalat ? 'Aplicație instalată' : 'În browser')].filter(Boolean).join(' · ');
  }
  function previzualizare() {
    descriere.setCustomValidity('');
    mesaj.textContent = I18n.t('Raportul rămâne pe dispozitiv până alegi cui îl trimiți.');
    mesaj.classList.remove('is-spus');
    raport.value = [
      'FRQ v' + versiune + ' · ' + jocFeedback.selectedOptions[0].textContent,
      dispozitiv(),
      innerWidth + '×' + innerHeight + ' · ' + I18n.lang.toUpperCase() + ' · ' + (navigator.onLine ? 'Online' : 'Offline'),
      descriere.value.trim()
    ].join('\n');
  }
  formular.addEventListener('input', previzualizare);
  for (const eveniment of ['resize', 'online', 'offline']) {
    window.addEventListener(eveniment, () => {
      if (location.hash === '#feedback') previzualizare();
    });
  }
  formular.addEventListener('change', previzualizare);
  // confirmarea ia locul notei de deasupra butoanelor: se vede și pe ecranele mici
  function spuneFb(t) { mesaj.textContent = I18n.t(t); mesaj.classList.add('is-spus'); }
  function verifica() {
    descriere.setCustomValidity(descriere.value.trim() ? '' : I18n.t('Adaugă o descriere.'));
    return formular.reportValidity();
  }
  formular.addEventListener('submit', async e => {
    e.preventDefault();
    if (!verifica()) return;
    try {
      await navigator.clipboard.writeText(raport.value);
      spuneFb('Raport copiat. Trimite-l echipei FRQ.');
    } catch {
      raport.focus();
      raport.select();
      spuneFb('Copiază manual textul selectat.');
    }
  });
  distribuie.hidden = typeof navigator.share !== 'function';
  distribuie.addEventListener('click', async () => {
    if (!verifica()) return;
    try { await navigator.share({ text: raport.value }); }
    catch (e) {
      if (e.name !== 'AbortError') spuneFb('Distribuirea nu este disponibilă. Copiază raportul.');
    }
  });

  // ---------- Setări ----------
  function randeazaSetari() {
    document.getElementById('st-sunet').checked = store.get('drg_sunet', true) !== false;
    document.getElementById('st-sunete').checked = store.get('frq_sunete', true) !== false;
    document.getElementById('st-volum').value = Math.round(100 * Number(store.get('frq_volum', 1)));
    document.getElementById('st-vibratii').checked = store.get('frq_vibratii', true) !== false;
  }
  document.getElementById('st-sunet').addEventListener('change', e => store.set('drg_sunet', e.target.checked));
  document.getElementById('st-sunete').addEventListener('change', e => { store.set('frq_sunete', e.target.checked); if (e.target.checked && window.Sunete) Sunete.corect(); });
  document.getElementById('st-volum').addEventListener('input', e => store.set('frq_volum', Math.round(+e.target.value) / 100));
  document.getElementById('st-vibratii').addEventListener('change', e => { store.set('frq_vibratii', e.target.checked); Shared.haptic(); });
  FrqNotif.monteaza(document.getElementById('st-notif'));

  ecran();
})();
