// Meniul de dinainte de joc, la jocurile care aveau un formular (Licitația, Mașina
// perfectă, Turometrul, Garaj sau presă): același ca la celelalte jocuri. Sus poza
// jocului cu Joacă, dedesubt câte un rând pe setare („Adversar · Bot ușor ›"). Un rând
// deschide un pas (#adversar, #jucatori...) cu controalele care erau deja în pagină;
// alegerea dintr-o listă te întoarce singură la meniu. Logica jocurilor rămâne a lor:
// aici doar se mută controalele și se apasă butoanele lor.
(() => {
  'use strict';
  const PAGINI = {
    'licitatie.html': {
      poza: 'img/hub-licitatie-640.webp', eticheta: 'Pe același telefon · 1 la 1', sub: '12 mașini la licitație, 10 mil. fiecare',
      online: 'camera.html?joc=licitatie',
      porneste: () => document.getElementById('a-form').requestSubmit(),
      scena: 'licitatie',
      randuri: [
        { id: 'adversar', titlu: 'Cu cine joci', pas: ['#a-adv'], din: '#a-adv' },
        { id: 'jucatori', icon: 'prieten', titlu: 'Jucători', pas: ['#a-form'], val: () => nume('#a-form input') },
      ],
    },
    'draft.html': {
      poza: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/1987-11-15_Fiorano_Ferrari_F40_espo.jpg/960px-1987-11-15_Fiorano_Ferrari_F40_espo.jpg', eticheta: 'Pe același telefon · 2 jucători', sub: 'Opt sloturi, o singură mașină perfectă',
      online: 'camera.html?joc=draft',
      porneste: () => document.getElementById('setup-form').requestSubmit(),
      scena: 'draft',
      randuri: [
        { id: 'adversar', titlu: 'Cu cine joci', pas: ['#d-adv'], din: '#d-adv' },
        { id: 'cronometru', titlu: 'Cronometru', pas: ['#d-timer'], din: '#d-timer' },
        { id: 'jucatori', icon: 'prieten', titlu: 'Jucători', pas: ['#setup-form'], val: () => nume('#setup-form input') },
      ],
    },
    'turometru.html': {
      poza: 'img/hub-turometru-640.webp', eticheta: 'Un telefon · 2 sau mai mulți', sub: 'Unul pune o mașină pe turometru, restul ghicesc',
      porneste: () => document.getElementById('setup-form').requestSubmit(),
      scena: 'turometru',
      randuri: [
        { id: 'runde', titlu: 'Runde', pas: ['#setup-form'], din: '#rounds' },
        { id: 'jucatori', titlu: 'Jucători', pas: ['#setup-form'], val: () => nume('#names input') },
      ],
    },
    'garaj.html': {
      poza: 'img/hub-garaj-640.webp', eticheta: 'Singur sau cu prietenii', sub: 'Una în garaj, una vândută, una la presă',
      porneste: () => document.getElementById('g-start').click(),
      scena: 'presa',
      randuri: [
        { id: 'tema', titlu: 'Ce mașini', pas: ['#g-themes'], din: '#g-themes' },
        { id: 'cate', titlu: 'Runde', pas: ['#g-runde'], din: '#g-runde' },
      ],
    },
  };
  const PAGINA = location.pathname.split('/').pop() || 'index.html';
  const cfg = PAGINI[PAGINA];
  if (!cfg || !window.Shared) return;
  const $ = s => document.querySelector(s);
  const start = $('#screen-setup > .start');
  if (!start) return;

  // Setarea vine din lista care era deja în pagină (butoane sau select): aceleași variante, la
  // vedere în meniu; alegerea apasă butonul jocului, deci logica rămâne a lui.
  function dinPagina(r) {
    const el = $(r.din), lista = el ? [...(el.options || el.querySelectorAll('[role="radio"]'))] : [];
    const text = b => ((b.querySelector && b.querySelector('.cat-name')) || b).textContent.trim();
    let bot = 0;
    return {
      ales: lista.findIndex(b => b.selected || b.getAttribute('aria-checked') === 'true'),
      opt: lista.map((b, v) => { const t = text(b), n = t.replace(/\bbot\b/i, '').trim(); return n !== t ? { v, n: n[0].toUpperCase() + n.slice(1), niv: ++bot } : { v, n: t }; }),
      alege: v => {
        if (el.options) { el.selectedIndex = v; el.dispatchEvent(new Event('change', { bubbles: true })); Shared.store.set(`mf_${PAGINA}_${r.id}`, el.value); } else el.querySelectorAll('[role="radio"]')[v].click();
        randeaza();
      },
    };
  }
  // numele jucătorilor (sau cât sunt, dacă sunt mulți)
  function nume(sel) {
    const v = [...document.querySelectorAll(sel)].filter(i => i.offsetParent !== null || i.closest('[data-mf-pas]')).map(i => i.value.trim() || i.placeholder);
    return v.length > 2 ? `${v.length} jucători` : v.join(', ');
  }

  // meniul: pus după titlu; restul paginii (titlu, liste, formular) stă ascuns cât e meniul
  const meniu = document.createElement('nav');
  meniu.className = 'mj';
  meniu.id = 'mf-meniu';
  meniu.setAttribute('aria-label', 'Meniul jocului');
  start.insertBefore(meniu, start.firstChild);
  document.body.classList.add('are-hub', 'are-mf');
  // fiecare element dintr-un pas primește numele pasului (un element poate fi în mai mulți)
  cfg.randuri.forEach(r => r.pas.forEach(s => {
    const el = $(s);
    if (!el) return;
    const pasi = new Set((el.dataset.mfPas || '').split(' ').filter(Boolean));
    pasi.add(r.id);
    el.dataset.mfPas = [...pasi].join(' ');
    // titlul de deasupra listei („Adversar"), dacă e chiar înainte
    const t = el.previousElementSibling;
    if (t && t.matches('h2.label')) t.dataset.mfPas = el.dataset.mfPas;
  }));

  // un select din pagină nu-și ține singur minte alegerea
  cfg.randuri.forEach(r => { const el = r.din && $(r.din), v = el && el.options && Shared.store.get(`mf_${PAGINA}_${r.id}`, null); if (v && [...el.options].some(o => o.value === v)) el.value = v; });

  function randeaza() {
    const continua = $('[data-continua]:not([hidden])');
    Shared.monteazaHub(meniu, {
      erou: { id: 'joaca', titlu: '', sub: cfg.sub, buton: 'Joacă', poza: `<img src="${cfg.poza}" alt="" decoding="async">`, scena: Scene[cfg.scena]() },
      bara: cfg.randuri.map(r => ({ id: r.id, titlu: r.titlu, ...(r.din ? dinPagina(r) : { val: r.val() || null }) })),
      dale: [
        ...(continua ? [{ id: 'continua', titlu: 'Continuă partida', sub: (continua.querySelector('small') || {}).textContent || '', poza: `<img src="${cfg.poza}" alt="">` }] : []),
        // celălalt mod: camera online, fiecare de pe telefonul lui
        ...(cfg.online ? [{ id: 'online', icon: 'live', titlu: 'Cu un prieten, online', sub: 'Fiecare pe telefonul lui, cu cod', href: cfg.online }] : []),
      ],
    });
  }
  function pas() {
    const h = location.hash.slice(1);
    const r = cfg.randuri.find(x => x.id === h);
    document.body.dataset.mf = r ? r.id : '';
    if (!r) randeaza();
  }
  meniu.addEventListener('click', e => {
    const b = e.target.closest('[data-mj]');
    if (!b) return;
    Shared.haptic();
    const id = b.dataset.mj;
    if (id === 'joaca') cfg.porneste();
    else if (id === 'continua') { const c = $('[data-continua]'); if (c) c.click(); }
    else Shared.mergi('#' + id);
  });
  // o alegere dintr-o listă te întoarce la meniu
  start.addEventListener('click', e => {
    const h = document.body.dataset.mf;
    if (!h || h === 'jucatori' || h === 'runde') return;
    if (e.target.closest('[role="radio"], .cat, .gsp-theme')) setTimeout(() => Shared.inapoi('#'), 180);
  });
  // „Start" din formular nu mai e nevoie de el: pornești din meniu (Enter din câmpuri merge)
  window.addEventListener('hashchange', pas);
  pas();
  setTimeout(randeaza, 400);   // după ce jocul și-a desenat listele și „Continuă"
})();
