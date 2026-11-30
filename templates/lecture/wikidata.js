// Wikidata (films, séries) du Suivi culturel : requête SPARQL, classement et lecture des fiches. Module unique, utilisé
// par le proxy du site (netlify/lib/oeuvres.mjs) et par l'application dans le navigateur (window.PGS_WD) : secours quand
// le proxy répond « indisponible » (le point SPARQL répond parfois plus de 7 s aux IP partagées de Netlify). Secours
// validé par Quentin le 28/11/2026 : l'adresse IP de l'utilisateur est alors transmise à Wikimedia pour cette recherche
// (mention dans Réglages › Sources, Données personnelles et la politique de confidentialité du site).

// User-Agent de toutes les sources, conforme à la politique User-Agent de Wikimedia (nom/version, contact) : contact
// choisi par Quentin le 28/11/2026. Dans le navigateur, il part dans l'en-tête Api-User-Agent (User-Agent non modifiable).
export const UA = 'QME-SuiviCulturel/1.0 (https://qm-engineering.fr; quentin.morel@qm-engineering.fr)';
export const WIKIDATA = 'https://query.wikidata.org/sparql';
export const CLASSES = { film: 'Q11424', serie: 'Q5398426', jeu: 'Q7889' };

const plat = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mots = (t) => plat(t).split(/[^a-z0-9]+/).filter(Boolean);
const txt = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const entier = (v, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
const annee = (d) => { const a = Number(String(d ?? '').slice(0, 4)); return a >= 1000 && a <= 2999 ? a : 0; };
const idOk = (v) => /^[\w/.-]{1,60}$/.test(String(v ?? ''));
function fiche(media, s, id, { titre, auteur, annee: a }) {
  const f = { media, titre: txt(titre, 140), auteur: txt(auteur, 100), source: { s, id: String(id) } };
  if (a) f.annee = a;
  return f.titre && idOk(id) ? f : null;
}

// Mots cherchés, sans guillemets ni syntaxe de recherche (« haswbstatement: », etc.) : lettres, chiffres, apostrophes,
// tirets, espaces et joker final « * » seulement.
export const termeWikidata = (q) => String(q).replace(/[^\p{L}\p{N}'’* -]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
export function requeteWikidata(media, q, { libelleSeul = false } = {}) {
  const classe = CLASSES[media];
  const createur = media === 'film' ? 'wdt:P57' : media === 'jeu' ? 'wdt:P178' : 'wdt:P170';
  // hint:optimizer "None" : la recherche passe avant le filtre de classe ; sans lui, la requête prenait plus de 10 s.
  // wikibase:limit "once" : une seule page de résultats (50). Sans lui, le service enchaîne toutes les pages
  // (« Inception » : 1 509 résultats, 9 s), dépasse le délai de 5 s et rend la recherche indisponible (28/11/2026).
  // Candidats : recherche plein texte (« Search », mots dans le désordre, article initial facultatif) + recherche par
  // libellé (« EntitySearch », classée par Wikidata, qui trouve les titres très courants : « Avatar » 2009 et « Titanic »
  // 1997 n'étaient pas dans les 50 premiers résultats plein texte), en anglais (elle lit aussi les libellés « mul » :
  // « Heat » 1995 et « Seven » 1995 n'arrivent que par elle, rangs 38 et 28). Une recherche par libellé en français en plus
  // ne changeait aucun premier résultat sur 19 titres et alourdissait la requête (+15 %) : elle ne sert qu'au secours,
  // avec l'anglais, sans recherche plein texte (titres français comme « La Haine »). Titre : fr, sinon « mul » (libellé commun à toutes les
  // langues, seul libellé d'Avatar ou de Titanic depuis 2025), sinon en. Classement : trierWikidata().
  const terme = termeWikidata(q);
  return `SELECT ?o (SAMPLE(?tf) AS ?titreFr) (SAMPLE(?tm) AS ?titreMul) (SAMPLE(?te) AS ?titreEn) (MAX(?sl) AS ?liens) (MIN(?a) AS ?annee) (GROUP_CONCAT(DISTINCT ?nc; separator=", ") AS ?createurs) (GROUP_CONCAT(DISTINCT ?nomPlateforme; separator=" | ") AS ?consoles) (MAX(?sec) AS ?secondes) (MAX(?s) AS ?saisons) (MAX(?e) AS ?episodes) (MIN(?rang) AS ?ordre) WHERE {
  hint:Query hint:optimizer "None" .
${libelleSeul ? '' : `  { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "Search"; wikibase:endpoint "www.wikidata.org"; mwapi:srsearch "${terme}"; mwapi:srlimit "50"; wikibase:limit "once". ?titre wikibase:apiOutput mwapi:title. ?rang wikibase:apiOrdinal true. }
    BIND(IRI(CONCAT(STR(wd:), ?titre)) AS ?o) }
  UNION
`}${libelleSeul ? `  { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "EntitySearch"; wikibase:endpoint "www.wikidata.org"; mwapi:search "${terme.replace(/\*/g, '')}"; mwapi:language "fr"; mwapi:limit "50"; wikibase:limit "once". ?o wikibase:apiOutputItem mwapi:item. ?rangLibelle wikibase:apiOrdinal true. }
    BIND(?rangLibelle + 100 AS ?rang) }
  UNION
` : ''}  { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "EntitySearch"; wikibase:endpoint "www.wikidata.org"; mwapi:search "${terme.replace(/\*/g, '')}"; mwapi:language "en"; mwapi:limit "50"; wikibase:limit "once". ?o wikibase:apiOutputItem mwapi:item. ?rangLibelleEn wikibase:apiOrdinal true. }
    BIND(?rangLibelleEn + 200 AS ?rang) }
  ?o wdt:P31/wdt:P279* wd:${classe} .
  OPTIONAL { ?o rdfs:label ?tf FILTER(LANG(?tf) = "fr") }
  OPTIONAL { ?o rdfs:label ?tm FILTER(LANG(?tm) = "mul") }
  OPTIONAL { ?o rdfs:label ?te FILTER(LANG(?te) = "en") }
  OPTIONAL { ?o wikibase:sitelinks ?sl }
  OPTIONAL { ?o wdt:P577|wdt:P580 ?d BIND(YEAR(?d) AS ?a) }
  OPTIONAL { ?o ${createur} ?c . OPTIONAL { ?c rdfs:label ?ncf FILTER(LANG(?ncf) = "fr") } OPTIONAL { ?c rdfs:label ?ncm FILTER(LANG(?ncm) = "mul") } BIND(COALESCE(?ncf, ?ncm) AS ?nc) }
  OPTIONAL { ?o p:P2047/psn:P2047/wikibase:quantityAmount ?sec }
  OPTIONAL { ?o wdt:P2437 ?s }
  OPTIONAL { ?o wdt:P1113 ?e }
  ${media === 'jeu' ? 'OPTIONAL { ?o wdt:P400 ?plateforme . ?plateforme rdfs:label ?nomPlateforme FILTER(LANG(?nomPlateforme) = "fr") }' : ''}
} GROUP BY ?o ORDER BY ?ordre LIMIT 60`;
}
// Classement des candidats Wikidata : notoriété (nombre de liens de site, + 1), doublée si un titre (fr, mul ou en)
// correspond exactement à la saisie, puis ordre de la recherche. Ex. : « Avatar » → film de 2009 (122 liens) avant celui
// de 1916 (12) ; « Le Parrain » → film de 1972 avant le documentaire « Corleone » ; « le seigneur des anneaux » → La
// Communauté de l'anneau (97) avant le film d'animation de 1978 (40 × 2).
export function trierWikidata(q, lignes) {
  const cible = mots(q).join(' ');
  const exact = (x) => [x.titreFr, x.titreMul, x.titreEn].some((t) => t && mots(t).join(' ') === cible);
  const poids = (x) => ((Number(x.liens) || 0) + 1) * (exact(x) ? 2 : 1);
  return [...lignes].sort((a, b) => poids(b) - poids(a) || (Number(a.ordre) || 0) - (Number(b.ordre) || 0));
}
const qid = (uri) => (String(uri).match(/(Q\d{1,12})$/) || [])[1] || '';
export function ficheWikidata(media, x) {
  const id = qid(x.o);
  const titre = x.titreFr || x.titreMul || x.titreEn;
  if (!id || !titre) return null;
  const f = fiche(media, 'wd', id, { titre, auteur: x.createurs, annee: annee(x.annee) });
  if (!f) return null;
  if (media === 'jeu' && x.consoles) f.console = txt(x.consoles.split(' | ')[0], 60);
  if (media === 'film') { const min = Math.round(Number(x.secondes) / 60); if (min > 0 && min < 2000) f.total = min; }
  else { const e = entier(x.episodes, 100000); if (e) f.total = e; const n = entier(x.saisons, 500); if (n) f.nbSaisons = n; }
  return f;
}

// Requête de repli quand la source ne trouve rien (faute de frappe : les sources ne tolèrent pas les fautes). Chaque mot
// de 5 lettres ou plus est tronqué aux 60 % de sa longueur (4 lettres au moins), suivi d'un joker pour Open Library
// (Solr) et Wikidata (CirrusSearch) ; iTunes, sans joker, cherche déjà par début de mot. Ex. : « les miserabls » →
// « les misera* ».
export function requeteRepli(q, joker) {
  const m = mots(q);
  const r = m.map((w) => (w.length >= 5 ? `${w.slice(0, Math.max(4, Math.ceil(w.length * 0.6)))}${joker ? '*' : ''}` : w)).join(' ');
  return r !== m.join(' ') ? r : '';
}

// ---------- Secours depuis le navigateur ----------
// Même requête et même tri que le proxy, envoyés directement à query.wikidata.org (CORS ouvert). Sans résultat, repli
// tolérant aux fautes (« incepton » → « incep* »), trié par `score` (regles.js, même règle que le proxy). Délai `delai`,
// puis échec : l'application propose la saisie à la main.
export const DELAI_NAVIGATEUR = 8000;
async function sparqlNavigateur(fetchImpl, requete, signal) {
  const r = await fetchImpl(WIKIDATA, {
    method: 'POST',
    headers: { 'api-user-agent': UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ query: requete }).toString(),
    signal,
  });
  if (!r.ok) throw new Error(`wikidata ${r.status}`);
  return ((await r.json()).results?.bindings || []).map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}
export async function chercherNavigateur(media, q, { fetchImpl = globalThis.fetch.bind(globalThis), signal = null, delai = DELAI_NAVIGATEUR, score = null } = {}) {
  if (!CLASSES[media]) return [];
  // Délai : minuterie ordinaire (setTimeout), annulée à la fin ; annulation aussi par `signal` (nouvelle frappe).
  const ctrl = new AbortController();
  const minuterie = setTimeout(() => ctrl.abort(new Error('délai Wikidata dépassé')), delai);
  const relayer = () => ctrl.abort(signal.reason);
  if (signal) { if (signal.aborted) relayer(); else signal.addEventListener('abort', relayer, { once: true }); }
  try {
    const lire = async (terme) => trierWikidata(terme, await sparqlNavigateur(fetchImpl, requeteWikidata(media, terme), ctrl.signal)).map((x) => ficheWikidata(media, x)).filter(Boolean).slice(0, 10);
    const directs = await lire(q);
    if (directs.length) return directs;
    const repli = requeteRepli(q, true);
    if (!repli) return [];
    const larges = await lire(repli);
    return score ? larges.map((f) => ({ f, sc: score(q, `${f.titre} ${f.auteur}`) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).map((x) => x.f) : larges;
  } finally {
    clearTimeout(minuterie);
    signal?.removeEventListener('abort', relayer);
  }
}

if (typeof window !== 'undefined') window.PGS_WD = { chercherNavigateur, DELAI_NAVIGATEUR };
