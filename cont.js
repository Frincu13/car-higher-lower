// „Salvează-ți garajul", în Profil (și în Garajul meu, unde te întoarce linkul din mail):
// mailul și codul de 6 cifre primit pe mail; numele (unic, e și ID-ul) dacă n-are încă unul. Fără mail
// se joacă oricum (contul fără mail se face singur la primul joc online). Numele se schimbă
// din capul Profilului („Schimbă" -> `schimbaNume`). Pe alt telefon intri la fel: mailul, codul.
window.FrqCont = (() => {
  'use strict';

  const { esc } = window.Shared;
  const formMail = (id, buton, mail = '') => `<form class="col-mail" id="${id}"><input type="email" required autocomplete="email" placeholder="mailul tău" aria-label="Mailul tău" value="${esc(mail)}"><button class="btn btn-primary" type="submit">${buton}</button></form>`;
  // cele 6 cifre: un singur câmp (ca lipirea și completarea din mail să meargă), arătat ca 6 căsuțe
  const formCod = `<form class="cont-cod" id="c-cod"><label class="cont-casute"><input name="cod" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" required aria-label="Codul din mail"><span aria-hidden="true">${'<i></i>'.repeat(6)}</span></label><button class="btn btn-primary" type="submit">Confirmă</button></form>`;
  // codul lung pe care îl arată browserul după link (când linkul s-a deschis în browser, nu în aplicație)
  const formCodLung = `<form class="col-mail" id="c-cod-lung"><input type="text" required autocapitalize="off" spellcheck="false" maxlength="80" placeholder="codul din browser" aria-label="Codul din browser"><button class="btn btn-ghost" type="submit">Confirmă</button></form>`;
  const TITLU = '<p class="cont-titlu">Salvează-ți garajul</p>';
  const numeAles = n => (n && !/^Jucător /.test(n) ? n : '');

  // `areGaraj()`: dacă pe telefonul ăsta e deja un garaj (se înlocuiește la intrare).
  // `laSchimbare()`: după ce s-a schimbat numele sau ID-ul (pagina își reface antetul).
  function monteaza(el, { areGaraj = () => false, laSchimbare = () => {} } = {}) {
    let mesaj = '', editezNume = false, ocupat = null;
    async function randeaza() {
      let eu = null;
      try { eu = await FrqCloud.cineSunt(); } catch { /* fără server acum */ }
      const m = mesaj ? `<p class="col-cont-mesaj">${esc(mesaj)}</p>` : '';
      const ast = FrqCloud.codAsteptat(), dinLink = FrqCloud.codDinLink(), legat = !!(eu && !eu.anonim);
      if (dinLink) {
        // linkul deschis în browser, nu în aplicație: codul se mută de mână
        // linkul a ajuns la aplicație prin server: omul doar se întoarce în ea
        const trimis = await FrqCloud.linkTrimisAplicatiei();
        el.innerHTML = trimis
          ? `<p class="cont-gata"><b>Gata.</b> Întoarce-te în aplicația FRQ: te conectează singură.</p><details class="col-intra"><summary>Nu s-a conectat?</summary><p>Pune codul ăsta în aplicație, la Profil.</p><p class="col-cod">${esc(dinLink)}</p><button class="btn btn-ghost" type="button" id="c-copiaza">Copiază codul</button></details>`
          : `<p><b>Pune codul ăsta în aplicația FRQ</b>, la Profil.</p><p class="col-cod">${esc(dinLink)}</p><button class="btn btn-primary" type="button" id="c-copiaza">Copiază codul</button>`;
      } else if (ast && !legat) {
        // pasul 2: codul din mail
        el.innerHTML = `${TITLU}<p>Ți-am trimis un cod la <b>${esc(ast.mail)}</b>.</p>${m}${formCod}
          <p class="col-nota">Merge și linkul din mail.${ast.tip === 'intra' && areGaraj() ? ' Garajul de acum de pe telefon se înlocuiește cu cel de pe mail.' : ''}</p>
          <p class="cont-linkuri"><button class="col-link" type="button" id="c-retrimite">Trimite din nou</button><button class="col-link" type="button" id="c-alt">Alt mail</button></p>
          <details class="col-intra"><summary>Ai deschis linkul în browser?</summary>${formCodLung}</details>`;
      } else if (!legat) {
        // pasul 1: mailul (și, pentru cine joacă fără cont, doar numele)
        const iesit = !eu && !FrqCloud.poateFaceCont();
        const sus = iesit ? '<p class="cont-titlu">Ai ieșit din cont</p><p>Intră din nou cu mailul.</p>'
          : `${TITLU}<p>Pune mailul și nu-ți pierzi mașinile dacă schimbi telefonul. Pe alt telefon intri cu același mail.</p>`;
        const conflict = ocupat ? `<div class="cont-ocupat"><p>Mailul <b>${esc(ocupat)}</b> are deja un garaj.</p><button class="btn btn-primary" type="button" id="c-intra-acum">Intră în el</button>${areGaraj() ? '<p class="col-nota">Garajul de acum de pe telefon se înlocuiește cu cel de pe mail.</p>' : ''}</div>` : '';
        // numele, fără mail: doar când apeși „Schimbă" sus
        el.innerHTML = editezNume
          ? `<p class="cont-titlu">Numele tău</p><p>Așa apari în clasamente și așa te găsesc prietenii.</p>${m}<div id="c-nume-loc"></div><button class="col-link" type="button" id="c-nume-gata">Renunță</button>`
          : `${sus}${m}${conflict}${formMail('c-mail', 'Trimite codul', ocupat || (eu && eu.mailNou) || '')}
          ${iesit ? '<button class="col-link" type="button" id="c-nou">Garaj nou pe acest telefon</button>' : ''}`;
      } else {
        // garajul salvat: mailul și ieșirea; numele (unic, e și ID-ul) se schimbă din „Schimbă"
        let pr = null;
        try { pr = (await FrqCloud.prieteni({ actiune: 'profil' })).eu; } catch { /* fără server acum */ }
        const faraNume = !!pr && !numeAles(pr.nume);
        el.innerHTML = faraNume || editezNume
          ? `<p class="cont-titlu">${faraNume ? 'Cum te cheamă?' : 'Numele tău'}</p><p>Așa apari în clasamente și așa te găsesc prietenii.</p>${m}<div id="c-nume-loc"></div>${faraNume ? `<p class="col-nota">Garaj salvat pe ${esc(eu.mail)}.</p>` : '<button class="col-link" type="button" id="c-nume-gata">Renunță</button>'}`
          : `<p class="cont-salvat">Garaj salvat pe <b>${esc(eu.mail)}</b>.</p>${m}<button class="col-link" type="button" id="c-iesi">Ieși din cont</button>`;
      }
      // câmpul numelui, cu „liber / luat" pe loc (același ca în „Cum te cheamă?")
      const loc = el.querySelector('#c-nume-loc');
      if (loc) {
        const f = FrqCloud.formularNume(loc, { nume: numeAles(FrqCloud.numeLocal()), buton: 'Salvează', laGata: async () => {
          editezNume = false;
          Shared.haptic('success');
          await randeaza();
          laSchimbare();
        } });
        if (editezNume) { f.input.focus(); f.input.select(); }
      }
      el.hidden = false;
      mesaj = '';
      const c = el.querySelector('#c-cod input');
      if (c) arataCasute(c);
    }
    // Trimite codul: fără cont se face contul cu mailul (sau intri în cel care există);
    // cu un cont fără mail, mailul se leagă de garajul de acum.
    async function trimiteMail(mail, tip) {
      if (tip === 'intra') await FrqCloud.intraSauCont(mail);
      else await FrqCloud.leagaMail(mail);
      FrqCloud.asteaptaCod({ tip, mail });
    }
    async function laMail(f) {
      const mail = f.querySelector('input').value.trim(), b = f.querySelector('button');
      b.disabled = true;
      ocupat = null;
      try { await trimiteMail(mail, FrqCloud.areCont() && FrqCloud.poateFaceCont() ? 'leaga' : 'intra'); }
      catch (e) {
        const t = String((e && (e.message || e.code)) || '').toLowerCase();
        if (/already|registered|exists/.test(t)) ocupat = mail; else mesaj = I18n.t(FrqCloud.eroareCont(e));
      }
      await randeaza();
      const i = el.querySelector('#c-cod input');
      if (i) i.focus();
    }
    async function trimiteCod(form) {
      const b = form.querySelector('button');
      b.disabled = true;
      try { await FrqCloud.confirmaCod(form.querySelector('input').value); location.reload(); return; }
      catch (e) { mesaj = I18n.t(FrqCloud.eroareCont(e)); }
      await randeaza();
    }
    // cifrele, în căsuțe; la a șasea se trimite singur
    function arataCasute(i) {
      const v = i.value.replace(/\D/g, '').slice(0, 6);
      if (v !== i.value) i.value = v;
      i.parentElement.querySelectorAll('i').forEach((c, k) => { c.textContent = v[k] || ''; c.classList.toggle('is-aici', k === v.length || (k === 5 && v.length === 6)); });
    }
    el.addEventListener('input', e => {
      const t = e.target;
      if (t.closest('#c-cod')) { arataCasute(t); if (t.value.length === 6) t.form.requestSubmit(); }
    });
    el.addEventListener('submit', e => {
      const f = e.target;
      if (f.classList.contains('nm-f')) return;   // numele: formularul lui (FrqCloud.formularNume)
      e.preventDefault();
      if (f.id === 'c-mail') laMail(f);
      if (f.id === 'c-cod' || f.id === 'c-cod-lung') trimiteCod(f);
    });
    el.addEventListener('click', async e => {
      if (e.target.closest('#c-iesi')) {
        if (!(await Shared.intreaba(I18n.t('Ieși din cont pe acest telefon? Garajul rămâne salvat pe mail.'), { da: 'Ieși', nu: 'Rămân' }))) return;
        await FrqCloud.iesi();
        location.reload();
      }
      const cp = e.target.closest('#c-copiaza');
      if (cp) {
        try { await navigator.clipboard.writeText(FrqCloud.codDinLink()); cp.textContent = I18n.t('Copiat'); }
        catch { getSelection().selectAllChildren(el.querySelector('.col-cod')); }
      }
      const intra = e.target.closest('#c-intra-acum');
      if (intra) {
        intra.disabled = true;
        const mail = ocupat;
        ocupat = null;
        try { await trimiteMail(mail, 'intra'); } catch (x) { mesaj = I18n.t(FrqCloud.eroareCont(x)); }
        randeaza();
      }
      const din = e.target.closest('#c-retrimite');
      if (din) {
        din.disabled = true;
        const v = FrqCloud.codAsteptat();
        try { if (v) await trimiteMail(v.mail, v.tip); mesaj = I18n.t('Ți-am trimis un cod nou.'); } catch (x) { mesaj = I18n.t(FrqCloud.eroareCont(x)); }
        randeaza();
      }
      if (e.target.closest('#c-nume-gata')) { editezNume = false; randeaza(); return; }
      if (e.target.closest('#c-alt')) { FrqCloud.asteaptaCod(null); randeaza(); }
      if (e.target.closest('#c-nou')) { FrqCloud.contNou(); location.reload(); }
    });
    // „Schimbă" din capul Profilului: numele (unic, e și ID-ul)
    async function schimbaNume() {
      editezNume = true;
      await randeaza();
      el.scrollIntoView({ block: 'nearest' });
      const i = el.querySelector('input[name=nume]');
      if (i) { i.focus(); i.select(); }
    }
    return { randeaza, schimbaNume };
  }

  return { monteaza };
})();
