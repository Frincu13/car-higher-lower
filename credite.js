// Creditele pozelor: pentru fiecare mașină, autorul, licența și pagina pozei. Stau aici, nu pe
// poze, ca în jocuri o atingere pe poză să nu scoată omul din joc.
(() => {
  'use strict';
  const { esc, brandOf, modelOf } = window.Shared, $ = id => document.getElementById(id);
  const CC = 'https://creativecommons.org/';
  // „CC BY-SA 3.0 de" -> adresa textului licenței
  function licenta(l) {
    if (l === 'CC0') return `${CC}publicdomain/zero/1.0/`;
    if (/^public domain$/i.test(l)) return `${CC}publicdomain/mark/1.0/`;
    const m = /^CC (BY(?:-SA)?) (\d\.\d)(?: (\w\w))?$/.exec(l);
    return m ? `${CC}licenses/${m[1].toLowerCase()}/${m[2]}/${m[3] ? `${m[3]}/` : ''}` : '';
  }
  const legatura = (url, text) => (/^https:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text));
  const autor = a => String(a).replace(/\[https?:\S+ ([^\]]+)\]/g, '$1');   // „[adresă Nume]" rămas din wiki
  const cu = (window.CARS || []).filter(c => c.image);
  $('cr-lic').innerHTML = [...new Set(cu.map(c => c.license))].sort().map(l => `<li>${legatura(licenta(l), l)}</li>`).join('')
    + `<li>${legatura('https://unsplash.com/license', 'Unsplash')}</li>`;
  const marci = new Map();
  for (const c of cu.slice().sort((a, b) => a.name.localeCompare(b.name, 'ro'))) {
    const m = brandOf(c.name);
    if (!marci.has(m)) marci.set(m, []);
    marci.get(m).push(c);
  }
  $('cr-lista').innerHTML = [...marci].map(([m, l]) => `<section class="cr-m"><h3>${esc(m)}</h3><ul>${l.map(c =>
    `<li>${legatura(c.source, modelOf(c.name) || c.name)}<small>${esc(autor(c.credit))}, ${esc(c.license)}</small></li>`).join('')}</ul></section>`).join('');
})();
