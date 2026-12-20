// Partidele online din Sus sau jos și În ordine: toate cu cronometru (10 s pe mașină).
//   { actiune: 'start', joc, cat, nume }  -> { id, seed }       (clasamentul general)
//   { actiune: 'start', joc, zi, nume }   -> { id }             (Provocarea zilei)
//   { actiune: 'gata', id, raspunsuri, timp_ms } -> { scor, timp, record, valid, ... }
//   { actiune: 'nume', nume } -> { nume }
// Serverul dă seed-ul și ține ora de start; la final reface partida din răspunsuri
// și verifică pe ceasul lui că a încăput în secundele date pe fiecare mașină. Așa nu
// se poate juca o partidă aleasă dinainte și nici căuta răspunsurile pe îndelete.
import { createClient } from 'npm:@supabase/supabase-js@2';
import '../_shared/sus-model.js';
import '../_shared/ordine-model.js';
import CARS from '../_shared/masini.json' with { type: 'json' };
import { asiguraPortofel, bonusZi, misiuni, recompenseZi } from '../_shared/recompense.ts';
import '../_shared/economie.js';
// deno-lint-ignore no-explicit-any
const E = (globalThis as any).Economie;

// deno-lint-ignore no-explicit-any
const G = globalThis as any;
// `secunde`: cronometrul de pe fiecare mașină; `pauza`: cât ține animația dintre două
// mașini (aceeași ca în joc), plus o marjă pentru telefoane lente.
const JOCURI: Record<string, {
  cat: string[]; secunde: number; pauza: number;
  valid: (r: unknown[]) => boolean; refa: (seed: number, cat: string, r: unknown[]) => number;
  refaZi: (data: string, r: unknown[]) => number;
}> = {
  'sus-sau-jos': {
    cat: ['mix', 'hp', 'weight', 'accel'], secunde: 10, pauza: 4,
    valid: r => r.every(x => x === 'u' || x === 'd' || x === 'x'),
    refa: (seed, cat, r) => G.SusModel.refaPartida(CARS, seed, cat, r),
    refaZi: (data, r) => G.SusModel.refa(CARS, data, r),
  },
  'ordine': {
    cat: ['hp', 'weight', 'accel'], secunde: 10, pauza: 3,
    valid: r => r.every(x => Number.isInteger(x) && (x as number) >= -1 && (x as number) <= 2000),
    refa: (seed, cat, r) => G.OrdineModel.refaPartida(CARS, seed, cat, r),
    refaZi: (data, r) => G.OrdineModel.refa(CARS, data, r),
  },
};

const ORIGINI = ['https://frincu13.github.io', 'http://localhost:3470'];
const LIMITA = { partide: 40, minute: 10 };
const MARJA_MS = 30_000;            // încărcare, rețea, o poză care vine greu
const MIN_MS_PE_RASPUNS = 150;      // sub atât nu se poate juca de mână
const INTERZISE = /(pula|pizd|muie|futu|fut |cacat|curv|nigg|fuck|shit|bitch|hitler|nazi)/;

function cors(origine: string) {
  return {
    'Access-Control-Allow-Origin': ORIGINI.includes(origine) ? origine : ORIGINI[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
function numeCurat(n: unknown) {
  const s = String(n ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  const simplu = s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return s && !INTERZISE.test(simplu + ' ') ? s : null;
}

Deno.serve(async req => {
  const h = cors(req.headers.get('origin') ?? '');
  const raspuns = (corp: unknown, status = 200) =>
    new Response(JSON.stringify(corp), { status, headers: { ...h, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  if (req.method !== 'POST') return raspuns({ eroare: 'metoda' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: cine, error: eroareCont } = await admin.auth.getUser(jwt);
  if (eroareCont || !cine?.user) return raspuns({ eroare: 'neautentificat' }, 401);
  const id = cine.user.id;

  let b: { actiune?: string; joc?: string; cat?: string; zi?: string; nume?: string; id?: string; raspunsuri?: unknown[]; timp_ms?: number; alege?: boolean };
  try { b = await req.json(); } catch { return raspuns({ eroare: 'json' }, 400); }
  const acum = Date.now();

  if (b.actiune === 'start') {
    const joc = JOCURI[b.joc ?? ''];
    if (!joc) return raspuns({ eroare: 'joc' }, 422);
    // Provocarea zilei: ziua jucătorului (ieri, azi sau mâine față de ora serverului)
    let cat = b.cat ?? '';
    if (b.zi != null) {
      const zile = [-1, 0, 1].map(d => new Date(acum + d * 864e5).toISOString().slice(0, 10));
      if (typeof b.zi !== 'string' || !zile.includes(b.zi)) return raspuns({ eroare: 'ziua' }, 422);
      cat = `zi:${b.zi}`;
    } else if (!joc.cat.includes(cat)) return raspuns({ eroare: 'categorie' }, 422);

    const deLa = new Date(acum - LIMITA.minute * 60e3).toISOString();
    const { count } = await admin.from('partide').select('id', { count: 'exact', head: true })
      .eq('jucator', id).gte('inceput', deLa);
    if ((count ?? 0) >= LIMITA.partide) return raspuns({ eroare: 'prea multe' }, 429);

    // numele se pune doar la primul joc; se schimbă numai cu acțiunea `nume` (Setări),
    // altfel fiecare telefon l-ar întoarce la ce are el salvat
    const nume = numeCurat(b.nume) ?? `Jucător ${id.slice(0, 4).toUpperCase()}`;
    const { error: eroareJucator } = await admin.from('jucatori')
      .upsert({ id, nume, actualizat: new Date(acum).toISOString() }, { onConflict: 'id', ignoreDuplicates: true });
    if (eroareJucator) return raspuns({ eroare: 'jucator' }, 500);

    // partidele neterminate de ieri încolo nu mai pot intra: le strângem (nu și pe cele
    // ale provocărilor zilei, care arată că ziua a fost deja începută)
    await admin.from('partide').delete().eq('jucator', id).is('terminat', null).not('cat', 'like', 'zi:%')
      .lt('inceput', new Date(acum - 864e5).toISOString());

    const seed = crypto.getRandomValues(new Int32Array(1))[0];
    const { data: p, error } = await admin.from('partide')
      .insert({ jucator: id, joc: b.joc, cat, seed }).select('id').single();
    if (error || !p) return raspuns({ eroare: 'salvare' }, 500);
    return raspuns({ id: p.id, seed });
  }

  if (b.actiune === 'gata') {
    if (typeof b.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(b.id)) return raspuns({ eroare: 'partida' }, 422);
    const { data: p } = await admin.from('partide').select('*').eq('id', b.id).eq('jucator', id).maybeSingle();
    if (!p) return raspuns({ eroare: 'partida' }, 404);
    if (p.terminat) return raspuns({ eroare: 'terminata' }, 409);
    const joc = JOCURI[p.joc];
    if (!joc) return raspuns({ eroare: 'partida' }, 422);
    const r = b.raspunsuri;
    if (!Array.isArray(r) || r.length < 1 || r.length > 1000 || !joc.valid(r)) return raspuns({ eroare: 'raspunsuri' }, 422);
    const timp = b.timp_ms;
    if (!Number.isInteger(timp) || timp! < 0 || timp! > 86400000) return raspuns({ eroare: 'timp' }, 422);

    const zi = p.cat.startsWith('zi:') ? p.cat.slice(3) : null;
    const scor = zi ? joc.refaZi(zi, r) : joc.refa(p.seed, p.cat, r);
    // Ceasul serverului: de la start până acum, cel mult secundele de pe fiecare mașină
    // jucată plus pauzele dintre ele. Timpul de gândire trimis nu poate fi mai mare
    // decât cronometrul, nici decât a trecut de fapt.
    const trecut = acum - new Date(p.inceput).getTime();
    const n = r.length;
    const valid = trecut <= n * (joc.secunde + joc.pauza) * 1000 + MARJA_MS
      && timp! <= n * joc.secunde * 1000 + 500
      && timp! <= trecut + 2000
      && timp! >= MIN_MS_PE_RASPUNS * n;

    const { data: inchisa } = await admin.from('partide')
      .update({ terminat: new Date(acum).toISOString(), scor: valid ? scor : null, timp_ms: valid ? timp : null })
      .eq('id', p.id).is('terminat', null).select('id');
    if (!inchisa?.length) return raspuns({ eroare: 'terminata' }, 409);
    if (!valid) return raspuns({ scor, timp, record: false, valid: false });

    // banii din partidă, după scor, cu plafonul zilei (economie.js)
    let castig = 0;
    try {
      await asiguraPortofel(admin, id);   // cine n-a deschis încă Garajul meu
      const { data: c } = await admin.rpc('castig_joc', {
        p_jucator: id, p_mil: E.CASTIG.partida(p.joc, scor), p_plafon: E.CASTIG.plafon, p_praguri: E.BONUS.praguri,
        p_motiv: 'partida', p_cheie: `partida:${p.id}`, p_data: E.ziua(),
      });
      castig = c ?? 0;
    } catch { /* fără bani de data asta */ }
    // ca finalul să spună limpede: cât ai luat acum, cât azi din jocuri, din cât
    let aziJocuri = 0;
    try {
      const { data: m } = await admin.from('miscari').select('mil').eq('jucator', id).in('motiv', ['partida', 'victorie']).filter('detalii->>zi', 'eq', E.ziua());
      aziJocuri = (m ?? []).reduce((s: number, x: { mil: number }) => s + x.mil, 0);
    } catch { /* fără total */ }
    // peste plafon: cum stă bara lăzilor de bonus
    const arFi = E.CASTIG.partida(p.joc, scor);
    const bonus_zi = castig < arFi ? await bonusZi(admin, id).catch(() => null) : null;
    const bani = { castig, ar_fi: E.CASTIG.partida(p.joc, scor), bonus: E.CASTIG.bonusPartida(p.joc, scor), azi: aziJocuri, plafon: E.CASTIG.plafon, bonus_zi };
    // misiunile pe care le-a mișcat partida asta, plus orice misiune terminată chiar acum
    // (plătite pe loc; o lăsăm în listă, ca ecranul de premii s-o arate)
    let mis = null;
    try {
      const tip = p.joc === 'sus-sau-jos' ? 'ssj' : 'ord';
      mis = (await misiuni(admin, id)).filter((m: { id: string; noua?: boolean }) => {
        const d = E.MISIUNI[m.id];
        return d && (d.tip === tip || d.tip === 'partide' || m.noua);
      });
    } catch { /* fără misiuni acum */ }

    // Provocarea zilei: contează doar prima partidă a zilei (aceleași mașini pentru
    // toți, deci a doua ar fi cu răspunsurile știute). Prima *pornită*, nu prima
    // terminată: altfel o partidă începută prost se lăsa neterminată și se relua
    // știind mașinile. 30 s de toleranță, cât să se poată reîncerca un start al cărui
    // răspuns s-a pierdut. Recompensele, o dată.
    if (zi) {
      const { data: alta } = await admin.from('partide').select('id').eq('jucator', id).eq('joc', p.joc).eq('cat', p.cat)
        .neq('id', p.id).lt('inceput', new Date(new Date(p.inceput).getTime() - 30000).toISOString()).limit(1);
      let prima = false;
      if (!alta?.length) {
        const { data: pus } = await admin.from('scoruri_zi').upsert({
          jucator: id, joc: p.joc, data: zi, scor, timp_ms: timp, raspunsuri: r, creat: new Date(acum).toISOString(),
        }, { onConflict: 'jucator,joc,data', ignoreDuplicates: true }).select('jucator');
        prima = !!pus?.length;
      }
      const { data: j } = await admin.from('jucatori').select('nume').eq('id', id).single();
      let recompense = null;
      try { recompense = await recompenseZi(admin, id, p.joc, zi); } catch { /* fără recompense de data asta */ }
      return raspuns({ scor, timp, record: prima, prima, valid: true, nume: j?.nume, recompense, bani, misiuni: mis });
    }

    const { data: vechi } = await admin.from('scoruri_general').select('scor, timp_ms')
      .eq('jucator', id).eq('joc', p.joc).eq('cat', p.cat).maybeSingle();
    const record = scor > 0 && (!vechi || scor > vechi.scor || (scor === vechi.scor && timp! < vechi.timp_ms));
    if (record) {
      const { error } = await admin.from('scoruri_general').upsert({
        jucator: id, joc: p.joc, cat: p.cat, scor, timp_ms: timp, partida: p.id, creat: new Date(acum).toISOString(),
      });
      if (error) return raspuns({ eroare: 'salvare' }, 500);
    }
    return raspuns({ scor, timp, record, valid: true, bani, misiuni: mis });
  }

  // Numele (unic, e și ID-ul). `alege`: ales de om (Profil, „Cum te cheamă?"): dacă e luat,
  // răspunsul spune și propune altul. Fără `alege` (aplicațiile vechi, numele de pe telefon):
  // se salvează, iar dacă e luat baza îi pune singură o cifră la coadă; răspunsul are numele
  // așa cum a rămas, ca telefonul să-l ia.
  if (b.actiune === 'nume') {
    const nume = numeCurat(b.nume);
    if (!nume) return raspuns({ eroare: 'nume' }, 422);
    if (b.alege === true) {
      const { data: r, error } = await admin.rpc('seteaza_nume', { p_jucator: id, p_nume: nume });
      if (error) return raspuns({ eroare: 'jucator' }, 500);
      if (!r?.ok) return raspuns({ eroare: r?.eroare ?? 'nume', sugestie: r?.sugestie ?? null }, 409);
      return raspuns({ nume: r.nume, id_public: r.id_public });
    }
    const { data: j, error } = await admin.from('jucatori').upsert({ id, nume, actualizat: new Date(acum).toISOString() }).select('nume, id_public').single();
    if (error) return raspuns({ eroare: 'jucator' }, 500);
    return raspuns({ nume: j?.nume ?? nume, id_public: j?.id_public ?? null });
  }

  return raspuns({ eroare: 'actiune' }, 422);
});
