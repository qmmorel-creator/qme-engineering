// Tests du proxy de recherche d'œuvres du Suivi culturel (netlify/lib/oeuvres.mjs) : sources simulées, aucun appel réel.
// Films et séries : Wikidata (SPARQL), depuis le 28/11/2026 (TMDB retiré : usage commercial interdit sans accord).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { traiterOeuvres, LIMITE_DEMO, scoreRecherche, requeteRepli, VERSION_CACHE, termeWikidata, requeteWikidata, WIKIDATA, CLE_PAUSE, UA as UA_PROXY, DUREE_CACHE_WIKIDATA } from '../../netlify/lib/oeuvres.mjs';
import { genererCode } from '../../netlify/lib/templates-acces.mjs';

const SECRET = 'secret-de-test-oeuvres-0123456789abcdef';
const CODE = genererCode(SECRET, 'PGS');
const AUTRE = genererCode(SECRET, 'REV');
const UA = 'QME-SuiviCulturel/1.0 (https://qm-engineering.fr; quentin.morel@qm-engineering.fr)';

function memoire() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : null), set: async (k, v) => { m.set(k, structuredClone(v)); } };
}
// Réponse SPARQL au format de query.wikidata.org.
const sparqlRep = (lignes) => new Response(JSON.stringify({ results: { bindings: lignes.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { type: 'literal', value: String(v) }]))) } }), { status: 200 });
const ENTITE = 'http://www.wikidata.org/entity/';
// Wikidata simulé à partir de données réelles (relevées le 28/11/2026) : la recherche plein texte ne tolère pas les
// fautes ; le repli « intouch* » retrouve le film.
const FILMS = [
  { o: `${ENTITE}Q595`, titreFr: 'Intouchables', titreEn: 'The Intouchables', annee: 2011, createurs: 'Éric Toledano, Olivier Nakache', secondes: 6720 },
  { o: `${ENTITE}Q1114345`, titreFr: 'Les Intouchables', annee: 1969, createurs: 'Giuliano Montaldo', secondes: 5460 },
];
const SERIE = { o: `${ENTITE}Q19593743`, titreFr: 'Le Bureau des légendes', titreEn: 'The Bureau', annee: 2015, createurs: 'Éric Rochant', secondes: 3120, saisons: 5, episodes: 50 };
function sources({ saisons = [{ n: 1, episodes: 10 }, { n: 2, episodes: 10 }, { n: 3 }, { n: 4 }, { n: 5 }] } = {}) {
  const appels = [];
  const f = async (url, init = {}) => {
    const u = new URL(url);
    const requete = u.hostname === 'query.wikidata.org' ? new URLSearchParams(init.body).get('query') : '';
    appels.push({ url: u, init, requete });
    const rep = (o) => new Response(JSON.stringify(o), { status: 200 });
    if (u.hostname === 'openlibrary.org') return rep({ docs: [{ key: '/works/OL1W', title: 'Les Misérables', author_name: ['Victor Hugo'], first_publish_year: 1862, number_of_pages_median: 1463 }, { key: 'javascript:x', title: 'Piège' }] });
    if (u.hostname === 'itunes.apple.com') return rep({ results: [{ collectionId: 42, collectionName: 'Les Petites Questions', artistName: 'Studio', releaseDate: '2023-04-01T00:00:00Z' }] });
    if (u.hostname === 'query.wikidata.org') {
      if (requete.includes('ps:P179 wd:Q19593743')) return sparqlRep(saisons);
      const terme = (requete.match(/mwapi:srsearch "([^"]*)"/) || [])[1] || '';
      if (requete.includes('wd:Q11424')) return sparqlRep(/^intouchables$|^intouch\*$/.test(terme) ? FILMS : []);
      if (requete.includes('wd:Q5398426')) return sparqlRep(/bureau/.test(terme) ? [SERIE] : []);
    }
    return new Response('{}', { status: 404 });
  };
  return { f, appels };
}
const req = (chemin, { code = CODE, methode = 'GET', corps, ip = '1.2.3.4' } = {}) => new Request(`https://qm-engineering.fr/api/oeuvres/${chemin}`, {
  method: methode, headers: { ...(code ? { 'x-code': code } : {}), 'x-nf-client-connection-ip': ip, 'content-type': 'application/json' }, body: corps ? JSON.stringify(corps) : undefined,
});
const appeler = async (r, opts) => { const x = await traiterOeuvres(r, { secret: SECRET, ...opts }); return { statut: x.status, corps: await x.json() }; };

test('sources : Open Library, Wikidata (CC0) et iTunes ; plus aucune trace de TMDB', async () => {
  const r = await appeler(req('sources'), { stockage: memoire() });
  assert.deepEqual(r.corps.sources.map((s) => [s.nom, s.licence]), [['Open Library', 'données ouvertes (Internet Archive)'], ['Wikidata', 'CC0'], ['Recherche iTunes (Apple)', 'noms et années seulement']]);
  assert.ok(!/tmdb/i.test(JSON.stringify(r.corps)));
});

test('livres : Open Library, fiche propre, cache de 7 jours insensible aux accents et à la casse', async () => {
  const st = memoire();
  const { f, appels } = sources();
  const r = await appeler(req('recherche?media=livre&q=Misérables'), { stockage: st, fetchImpl: f });
  assert.equal(r.statut, 200);
  assert.deepEqual(r.corps.resultats, [{ media: 'livre', titre: 'Les Misérables', auteur: 'Victor Hugo', source: { s: 'ol', id: 'OL1W' }, annee: 1862, total: 1463 }], 'identifiant suspect écarté');
  assert.match(appels[0].init.headers['user-agent'], /QME/);
  await appeler(req('recherche?media=livre&q=MISERABLES'), { stockage: st, fetchImpl: f });
  assert.equal(appels.length, 1, 'deuxième recherche servie par le cache');
  const plusTard = Date.now() + 8 * 86400000;
  await appeler(req('recherche?media=livre&q=miserables'), { stockage: st, fetchImpl: f, maintenant: () => plusTard });
  assert.equal(appels.length, 2, 'cache expiré au-delà de 7 jours');
});

test('films : « Intouchables » trouvé sur Wikidata (titre français, année, réalisation, durée en minutes)', async () => {
  const { f, appels } = sources();
  const r = await appeler(req('recherche?media=film&q=intouchables'), { stockage: memoire(), fetchImpl: f });
  assert.deepEqual(r.corps.resultats[0], { media: 'film', titre: 'Intouchables', auteur: 'Éric Toledano, Olivier Nakache', source: { s: 'wd', id: 'Q595' }, annee: 2011, total: 112 });
  // Une seule requête, POST sur le point SPARQL, User-Agent identifiable conforme à la politique Wikimedia.
  assert.equal(appels.length, 1);
  assert.equal(String(appels[0].url), WIKIDATA);
  assert.equal(appels[0].init.method, 'POST');
  assert.equal(appels[0].init.headers['user-agent'], UA);
  assert.match(appels[0].requete, /wdt:P31\/wdt:P279\* wd:Q11424/, 'sous-classes de film comprises');
  assert.match(appels[0].requete, /hint:optimizer "None"/, 'recherche avant filtre (sinon plus de 10 s)');
});

test('films et séries : requête de secours si Wikidata tarde, résultat partiel non gardé, Server-Timing', async () => {
  // Anomalie du 28/11/2026 : depuis Netlify, la requête complète dépasse parfois 5 s pour les mots courts et courants
  // (« Dark », « Alien ») et la recherche répondait « indisponible ». Ici, la requête complète ne répond jamais (jusqu'à
  // son annulation) ; la requête de secours (recherche par libellé seule) répond aussitôt.
  const AVATAR = { o: `${ENTITE}Q24871`, titreMul: 'Avatar', annee: 2009, createurs: 'James Cameron', liens: 122, ordre: 101 };
  const lent = () => {
    const appels = [];
    const f = (url, init = {}) => {
      const requete = new URLSearchParams(init.body).get('query');
      const complete = requete.includes('wikibase:api "Search"');
      appels.push(complete ? 'complete' : 'secours');
      if (!complete) return Promise.resolve(sparqlRep([AVATAR]));
      return new Promise((_, rejeter) => init.signal.addEventListener('abort', () => rejeter(new Error('annulée'))));
    };
    return { f, appels };
  };
  const st = memoire();
  const { f, appels } = lent();
  const d = Date.now();
  const x = await traiterOeuvres(req('recherche?media=film&q=Avatar'), { secret: SECRET, stockage: st, fetchImpl: f, relaisWikidata: 50 });
  const corps = await x.json();
  assert.ok(Date.now() - d < 1500, `réponse en ${Date.now() - d} ms (attendu : relais 50 ms, pas le délai de 7 s)`);
  assert.equal(corps.indisponible, undefined);
  assert.equal(corps.resultats[0]?.annee, 2009);
  assert.deepEqual(appels, ['complete', 'secours']);
  assert.ok(![...st.m.keys()].some((k) => k.startsWith(`q${VERSION_CACHE}/film/`)), 'résultat partiel non gardé en cache');
  assert.ok([...st.m.keys()].some((k) => k.startsWith(`vu${VERSION_CACHE}/film/wd/`)), 'fiche lue mémorisée (ajout possible)');
  assert.match(x.headers.get('server-timing') || '', /source;dur=\d+.*partiel;dur=1.*total;dur=\d+/);

  // Requête complète rapide : pas de secours, résultat gardé en cache.
  const st2 = memoire();
  const appels2 = [];
  const rapide = async (url, init = {}) => { appels2.push(new URLSearchParams(init.body).get('query').includes('wikibase:api "Search"') ? 'complete' : 'secours'); return sparqlRep([AVATAR]); };
  const y = await traiterOeuvres(req('recherche?media=film&q=Avatar'), { secret: SECRET, stockage: st2, fetchImpl: rapide, relaisWikidata: 200 });
  assert.equal((await y.json()).resultats[0]?.annee, 2009);
  await new Promise((r) => setTimeout(r, 250));
  assert.deepEqual(appels2, ['complete'], 'aucune requête de secours quand la complète répond à temps');
  assert.ok([...st2.m.keys()].some((k) => k.startsWith(`q${VERSION_CACHE}/film/`)), 'résultat complet gardé en cache');

  // Écritures différées (context.waitUntil) : la réponse n'attend pas le stockage.
  const differees = [];
  const z = await traiterOeuvres(req('recherche?media=film&q=Avatar'), { secret: SECRET, stockage: memoire(), fetchImpl: rapide, differer: (p) => differees.push(p) });
  assert.equal(z.status, 200);
  assert.equal(differees.length, 1);
});

test('séries : un secours sans résultat ne l\'emporte pas sur la requête complète (« bureau des legendes »)', async () => {
  // Mesure du 28/11/2026 sur l'aperçu : le secours (libellé seul) répondait vide pour « bureau des legendes » (libellé
  // en « Le ») avant la requête complète, et la recherche rendait 0 résultat en 6,6 s.
  const st = memoire();
  const appels = [];
  const f = (url, init = {}) => {
    const requete = new URLSearchParams(init.body).get('query');
    const complete = requete.includes('wikibase:api "Search"');
    appels.push(complete ? 'complete' : 'secours');
    if (!complete) return Promise.resolve(sparqlRep([]));
    return new Promise((resoudre) => setTimeout(() => resoudre(sparqlRep([SERIE])), 150));
  };
  const x = await traiterOeuvres(req('recherche?media=serie&q=bureau des legendes'), { secret: SECRET, stockage: st, fetchImpl: f, relaisWikidata: 20 });
  const corps = await x.json();
  assert.equal(corps.resultats[0]?.titre, 'Le Bureau des légendes');
  assert.deepEqual(appels, ['complete', 'secours']);
  assert.doesNotMatch(x.headers.get('server-timing') || '', /partiel/);
  assert.ok([...st.m.keys()].some((k) => k.startsWith(`q${VERSION_CACHE}/serie/`)), 'résultat complet gardé en cache');
});

test('films : candidats aussi par la recherche par libellé en anglais (« Heat » 1995, « Seven » 1995)', async () => {
  // Anomalie du 28/11/2026, données réelles : Heat (Q42198, Michael Mann) et Seven (Q190908, David Fincher) n'ont qu'un
  // libellé « mul » ; ni la recherche plein texte ni la recherche par libellé en français ne les trouvent, la recherche
  // par libellé en anglais si (rangs 38 et 28). Sans elle, « Les Flingueuses » et « Blanche-Neige » sortaient premiers.
  const AUTRES = {
    Heat: { o: `${ENTITE}Q2088316`, titreFr: 'Les Flingueuses', titreEn: 'The Heat', annee: 2013, liens: 31, ordre: 1 },
    Seven: { o: `${ENTITE}Q134430`, titreFr: 'Blanche-Neige et les Sept Nains', titreEn: 'Snow White and the Seven Dwarfs', annee: 1937, liens: 100, ordre: 1 },
  };
  const ANGLAIS = {
    Heat: { o: `${ENTITE}Q42198`, titreMul: 'Heat', annee: 1995, createurs: 'Michael Mann', liens: 60, ordre: 238 },
    Seven: { o: `${ENTITE}Q190908`, titreMul: 'Seven', annee: 1995, createurs: 'David Fincher', liens: 70, ordre: 228 },
  };
  const requetes = [];
  const f = async (url, init = {}) => {
    const requete = new URLSearchParams(init.body).get('query');
    requetes.push(requete);
    const terme = (requete.match(/mwapi:search "([^"]*)"/) || [])[1] || '';
    const lignes = [AUTRES[terme]];
    if (/mwapi:language "en"/.test(requete)) lignes.push(ANGLAIS[terme]);
    return sparqlRep(lignes.filter(Boolean));
  };
  for (const [q, titre] of [['Heat', 'Heat'], ['Seven', 'Seven']]) {
    const r = await appeler(req(`recherche?media=film&q=${q}`), { stockage: memoire(), fetchImpl: f });
    assert.deepEqual([r.corps.resultats[0]?.titre, r.corps.resultats[0]?.annee], [titre, 1995], `« ${q} » : le film de 1995 d'abord`);
  }
  // Requête de secours (libellé seul) : français et anglais.
  const secours = requeteWikidata('film', 'Heat', { libelleSeul: true });
  assert.match(secours, /mwapi:language "fr"/);
  assert.match(secours, /mwapi:language "en"/);
  assert.doesNotMatch(secours, /wikibase:api "Search"/);
});

test('films : classement par notoriété et titre exact, libellé « mul » lu (Avatar 2009, Titanic 1997, Le Parrain 1972)', async () => {
  // Anomalie du 28/11/2026, données réelles de Wikidata : Avatar (2009) et Titanic (1997) n'ont plus qu'un libellé
  // « mul » (aucun fr ni en) et n'apparaissent que par la recherche par libellé (rang 100 et plus) ; ils étaient écartés,
  // et le film de 1916 sortait premier. « Le Parrain » : un documentaire peu cité arrivait avant le film.
  const CAS = {
    Avatar: [
      { o: `${ENTITE}Q2069547`, titreFr: 'Avatar', annee: 1916, createurs: 'Carmine Gallone', liens: 12, ordre: 1 },
      { o: `${ENTITE}Q24871`, titreMul: 'Avatar', annee: 2009, createurs: 'James Cameron', liens: 122, ordre: 101 },
    ],
    Titanic: [
      { o: `${ENTITE}Q1194486`, titreFr: 'Titanic', annee: 1953, liens: 28, ordre: 1 },
      { o: `${ENTITE}Q44578`, titreMul: 'Titanic', annee: 1997, createurs: 'James Cameron', liens: 138, ordre: 102 },
    ],
    'Le Parrain': [
      { o: `${ENTITE}Q99999901`, titreEn: 'Corleone: A History of La Cosa Nostra', annee: 2019, liens: 1, ordre: 1 },
      { o: `${ENTITE}Q47703`, titreFr: 'Le Parrain', titreMul: 'The Godfather', annee: 1972, createurs: 'Francis Ford Coppola', liens: 133, ordre: 2 },
    ],
  };
  const requetes = [];
  const f = async (url, init = {}) => {
    const requete = new URLSearchParams(init.body).get('query');
    requetes.push(requete);
    const terme = (requete.match(/mwapi:srsearch "([^"]*)"/) || [])[1] || '';
    return sparqlRep(CAS[terme] || []);
  };
  for (const [q, annee] of [['Avatar', 2009], ['Titanic', 1997], ['Le Parrain', 1972]]) {
    const r = await appeler(req(`recherche?media=film&q=${encodeURIComponent(q)}`), { stockage: memoire(), fetchImpl: f });
    assert.equal(r.corps.resultats[0]?.annee, annee, `« ${q} » : le film de ${annee} d'abord`);
  }
  // Candidats aussi par la recherche par libellé, et titre « mul » demandé.
  assert.match(requetes[0], /wikibase:api "EntitySearch"/);
  assert.match(requetes[0], /LANG\(\?tm\) = "mul"/);
  assert.match(requetes[0], /wikibase:sitelinks/);
  assert.match(requetes[0], /LANG\(\?ncm\) = "mul"/, 'réalisateur : libellé « mul » à défaut du français (James Cameron, Christopher Nolan)');
});

test('films et séries : une seule page de recherche Wikidata (sinon « Inception » prend 9 s et dépasse le délai)', () => {
  // Anomalie du 28/11/2026 : srlimit ne fixe que la taille d'une page ; sans wikibase:limit "once", le service mwapi
  // enchaîne toutes les pages (1 509 résultats pour « Inception »), la requête dépasse 5 s et la recherche répond
  // « indisponible » pour tout titre courant.
  for (const media of ['film', 'serie']) {
    const service = /SERVICE wikibase:mwapi \{([^}]*)\}/.exec(requeteWikidata(media, 'Inception'))?.[1] || '';
    assert.match(service, /wikibase:limit "once"/, `${media} : une seule page de résultats`);
    assert.match(service, /mwapi:srlimit "50"/, `${media} : 50 résultats au plus`);
  }
});

test('séries : « Le Bureau des légendes » trouvé (création, année, 5 saisons, 50 épisodes) ; saisons détaillées si complètes', async () => {
  const st = memoire();
  const { f } = sources();
  const r = await appeler(req('recherche?media=serie&q=bureau des legendes'), { stockage: st, fetchImpl: f });
  assert.deepEqual(r.corps.resultats[0], { media: 'serie', titre: 'Le Bureau des légendes', auteur: 'Éric Rochant', source: { s: 'wd', id: 'Q19593743' }, annee: 2015, total: 50, nbSaisons: 5 });
  // Détail : Wikidata ne donne les épisodes que des saisons 1 et 2 → pas de découpage inventé, le total suffit.
  const d = await appeler(req('detail?media=serie&s=wd&id=Q19593743'), { stockage: st, fetchImpl: f });
  assert.deepEqual(d.corps.fiche, { media: 'serie', titre: 'Le Bureau des légendes', auteur: 'Éric Rochant', source: { s: 'wd', id: 'Q19593743' }, annee: 2015, total: 50 });
  // Saisons toutes renseignées : découpage repris, total recalculé.
  const st2 = memoire();
  const complet = sources({ saisons: [{ n: 2, episodes: 10 }, { n: 1, episodes: 10 }, { n: 3, episodes: 10 }, { n: 4, episodes: 10 }, { n: 5, episodes: 10 }] });
  await appeler(req('recherche?media=serie&q=bureau'), { stockage: st2, fetchImpl: complet.f });
  const d2 = await appeler(req('detail?media=serie&s=wd&id=Q19593743'), { stockage: st2, fetchImpl: complet.f });
  assert.deepEqual(d2.corps.fiche.saisons.map((x) => x.n), [1, 2, 3, 4, 5]);
  assert.equal(d2.corps.fiche.total, 50);
  // Le détail est gardé en cache : pas de deuxième requête des saisons.
  const n = complet.appels.length;
  await appeler(req('detail?media=serie&s=wd&id=Q19593743'), { stockage: st2, fetchImpl: complet.f });
  assert.equal(complet.appels.length, n);
});

test('faute de frappe : « intouchabls » retrouve « Intouchables » par le repli « intouch* »', async () => {
  const { f, appels } = sources();
  const r = await appeler(req('recherche?media=film&q=intouchabls'), { stockage: memoire(), fetchImpl: f });
  assert.deepEqual(appels.map((a) => (a.requete.match(/mwapi:srsearch "([^"]*)"/) || [])[1]), ['intouchabls', 'intouch*']);
  assert.equal(r.corps.resultats[0].titre, 'Intouchables');
  assert.equal(requeteRepli('les miserabls', true), 'les misera*');
  assert.equal(requeteRepli('harry poter', false), 'harr pote');
  assert.equal(requeteRepli('le roi', true), '', 'rien à tronquer');
});

test('Wikidata : la saisie ne peut pas modifier la requête (guillemets, syntaxe de recherche)', () => {
  assert.equal(termeWikidata('le "bureau" } haswbstatement:P31=Q5 légendes*'), 'le bureau haswbstatement P31 Q5 légendes*');
  const q = requeteWikidata('serie', 'x" } . ?o ?p ?v . { "');
  assert.equal((q.match(/"/g) || []).length % 2, 0);
  assert.ok(!q.includes('?o ?p ?v'));
});

test('index partagé : une œuvre ajoutée revient en tête, même avec des fautes ; pas d\'empoisonnement', async () => {
  const st = memoire();
  const { f } = sources();
  const opts = { stockage: st, fetchImpl: f };
  await appeler(req('recherche?media=podcast&q=petites questions'), opts);
  assert.deepEqual((await appeler(req('ajout', { methode: 'POST', corps: { media: 'podcast', s: 'itunes', id: 42 } }), opts)).corps, { ok: true });
  // Fiche jamais lue par le serveur : refusée (un navigateur ne peut pas écrire dans le cache partagé).
  assert.deepEqual((await appeler(req('ajout', { methode: 'POST', corps: { media: 'podcast', s: 'itunes', id: 999, titre: 'Pub' } }), opts)).corps, { ok: false });
  assert.deepEqual((await appeler(req('ajout', { methode: 'POST', corps: { media: 'film', s: 'tmdb', id: 603 } }), opts)).statut, 400, 'source TMDB refusée');
  assert.equal((await st.get(`index${VERSION_CACHE}/podcast`)).length, 1);
  assert.equal((await st.get(`index${VERSION_CACHE}/podcast`))[0].annee, undefined, 'pas d\'année pour un podcast (date du dernier épisode chez iTunes)');
  const panne = async () => { throw new Error('hors ligne'); };
  const r = await appeler(req('recherche?media=podcast&q=petittes questons'), { stockage: st, fetchImpl: panne });
  assert.equal(r.corps.indisponible, true);
  assert.equal(r.corps.resultats[0].titre, 'Les Petites Questions');
});

test('accès : code PGS ou démo limitée ; code d\'un autre template refusé ; paramètres contrôlés', async () => {
  const st = memoire();
  const { f } = sources();
  const opts = { stockage: st, fetchImpl: f };
  assert.equal((await appeler(req('recherche?media=livre&q=hugo', { code: AUTRE }), opts)).statut, 401);
  assert.equal((await appeler(req('recherche?media=livre&q=hugo', { code: 'PGS-0000-0000-0000-0000' }), opts)).statut, 401);
  assert.equal((await appeler(req('recherche?media=vinyle&q=hugo'), opts)).statut, 400);
  assert.equal((await appeler(req('recherche?media=livre&q=h'), opts)).statut, 400);
  for (let i = 0; i < LIMITE_DEMO; i++) assert.equal((await appeler(req('recherche?media=livre&q=hugo', { code: '' }), opts)).statut, 200);
  assert.equal((await appeler(req('recherche?media=livre&q=hugo', { code: '' }), opts)).statut, 429);
  assert.equal((await appeler(req('recherche?media=livre&q=hugo', { code: '', ip: '5.6.7.8' }), opts)).statut, 200, 'autre adresse');
  assert.equal((await appeler(req('recherche?media=livre&q=hugo'), opts)).statut, 200, 'acheteur jamais limité');
  assert.ok(![...st.m.keys()].some((k) => k.includes('1.2.3.4')));
});

test('Wikidata saturé (429) : « indisponible », Retry-After respecté, les autres sources répondent', async () => {
  const st = memoire();
  const { f } = sources();
  let t = 1_000_000_000_000, appelsWd = 0;
  const sature = async (url, init) => { if (String(url).startsWith(WIKIDATA)) { appelsWd++; return new Response('Too many requests', { status: 429, headers: { 'retry-after': '120' } }); } return f(url, init); };
  const opts = { stockage: st, fetchImpl: sature, maintenant: () => t };
  const r = await appeler(req('recherche?media=film&q=intouchables'), opts);
  assert.equal(r.statut, 200);
  assert.deepEqual(r.corps, { resultats: [], indisponible: true });
  assert.equal(appelsWd, 1);
  assert.equal(await st.get(CLE_PAUSE), t + 120_000, 'pause de 120 s (Retry-After)');
  // Pendant la pause, aucun appel à Wikidata, même pour une autre recherche ou une série.
  t += 60_000;
  assert.deepEqual((await appeler(req('recherche?media=serie&q=bureau'), opts)).corps, { resultats: [], indisponible: true });
  assert.equal(appelsWd, 1);
  // Open Library et iTunes ne sont pas touchés par la pause.
  assert.equal((await appeler(req('recherche?media=livre&q=miserables'), opts)).corps.resultats.length, 1);
  assert.equal((await appeler(req('recherche?media=podcast&q=questions'), opts)).corps.resultats.length, 1);
  // Pause finie, Wikidata répond : la recherche refonctionne (rien d'erroné n'avait été gardé en cache).
  t += 61_000;
  assert.equal((await appeler(req('recherche?media=film&q=intouchables'), { ...opts, fetchImpl: f })).corps.resultats[0].titre, 'Intouchables');
});

test('Wikidata : réponses gardées 30 jours ; détail des saisons retenté après un échec', async () => {
  const st = memoire();
  const { f, appels } = sources();
  let t = 1_000_000_000_000;
  await appeler(req('recherche?media=film&q=intouchables'), { stockage: st, fetchImpl: f, maintenant: () => t });
  t += 20 * 86400000;
  await appeler(req('recherche?media=film&q=intouchables'), { stockage: st, fetchImpl: f, maintenant: () => t });
  assert.equal(appels.length, 1, 'encore en cache après 20 jours');
  assert.equal(DUREE_CACHE_WIKIDATA, 30 * 86400000);
  // Saisons : un 429 au détail ne fige pas la fiche ; le détail est refait ensuite.
  const st2 = memoire();
  await appeler(req('recherche?media=serie&q=bureau'), { stockage: st2, fetchImpl: f, maintenant: () => t });
  const echoue = async (url, init) => (new URLSearchParams(init?.body || '').get('query')?.includes('ps:P179') ? new Response('', { status: 429, headers: { 'retry-after': '5' } }) : f(url, init));
  const d1 = await appeler(req('detail?media=serie&s=wd&id=Q19593743'), { stockage: st2, fetchImpl: echoue, maintenant: () => t });
  assert.equal(d1.corps.fiche.total, 50);
  t += 10_000;
  const complet = sources({ saisons: [1, 2, 3, 4, 5].map((n) => ({ n, episodes: 10 })) });
  const d2 = await appeler(req('detail?media=serie&s=wd&id=Q19593743'), { stockage: st2, fetchImpl: complet.f, maintenant: () => t });
  assert.equal(d2.corps.fiche.saisons.length, 5);
});

test('aucune trace de TMDB dans le template, le proxy, le catalogue et le serveur local', () => {
  assert.equal(UA_PROXY, UA);
  const racine = new URL('../../', import.meta.url);
  const fichiers = [];
  const parcourir = (chemin) => {
    for (const n of readdirSync(new URL(chemin, racine))) {
      const c = `${chemin}${n}`;
      if (statSync(new URL(c, racine)).isDirectory()) parcourir(`${c}/`); else fichiers.push(c);
    }
  };
  ['templates/lecture/', 'netlify/', 'catalogue/lecture/'].forEach(parcourir);
  fichiers.push('outils/templates/serveur-local.mjs', 'outils/templates/lecture.test.mjs', 'netlify.toml');
  const traces = fichiers.filter((c) => !/\.(png|webp|ico)$/.test(c) && /tmdb|themoviedb/i.test(readFileSync(new URL(c, racine), 'utf8')));
  assert.deepEqual(traces, []);
});

test('cache : une réponse vide n\'est pas gardée, les clés portent la version du format', async () => {
  const st = memoire();
  let n = 0;
  const vide = async () => { n++; return new Response(JSON.stringify({ docs: [] }), { status: 200 }); };
  await appeler(req('recherche?media=livre&q=introuvable'), { stockage: st, fetchImpl: vide });
  await appeler(req('recherche?media=livre&q=introuvable'), { stockage: st, fetchImpl: vide });
  assert.equal(n, 4, 'deux recherches, chacune avec son repli : rien servi depuis le cache');
  const { f } = sources();
  await appeler(req('recherche?media=livre&q=miserables'), { stockage: st, fetchImpl: f });
  assert.ok([...st.m.keys()].some((k) => k.startsWith(`q${VERSION_CACHE}/livre/`)));
});

test('recherche tolérante côté serveur identique à celle de l\'application', () => {
  assert.ok(scoreRecherche('misreables', 'Les Misérables') > 0);
  assert.equal(scoreRecherche('balzac', 'Les Misérables'), 0);
});
