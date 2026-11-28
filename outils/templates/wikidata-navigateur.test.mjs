// Suivi culturel : secours Wikidata depuis le navigateur (validé par Quentin le 28/11/2026). Quand le proxy répond
// « indisponible » pour un film ou une série, l'application interroge directement query.wikidata.org avec la même
// requête et le même tri que le proxy (module unique templates/lecture/wikidata.js). Sources simulées, aucun appel réel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as WD from '../../templates/lecture/wikidata.js';
import * as PROXY from '../../netlify/lib/oeuvres.mjs';

const lire = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const ENTITE = 'http://www.wikidata.org/entity/';
const sparqlRep = (lignes) => new Response(JSON.stringify({ results: { bindings: lignes.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { type: 'literal', value: String(v) }]))) } }), { status: 200 });

test('une seule requête et un seul tri : le proxy utilise les fonctions du module partagé', () => {
  assert.equal(PROXY.requeteWikidata, WD.requeteWikidata);
  assert.equal(PROXY.trierWikidata, WD.trierWikidata);
  assert.equal(PROXY.requeteRepli, WD.requeteRepli);
  assert.equal(PROXY.UA, WD.UA);
});

test('secours navigateur : POST sur query.wikidata.org, en-tête Api-User-Agent QME, même tri que le proxy', async () => {
  const appels = [];
  const f = async (url, init) => {
    appels.push({ url: String(url), init, requete: new URLSearchParams(init.body).get('query') });
    return sparqlRep([
      { o: `${ENTITE}Q99999901`, titreEn: 'Haine (court métrage)', annee: 2001, liens: 0, ordre: 1 },
      { o: `${ENTITE}Q474098`, titreFr: 'La Haine', annee: 1995, createurs: 'Mathieu Kassovitz', secondes: 5880, liens: 60, ordre: 2 },
    ]);
  };
  const r = await WD.chercherNavigateur('film', 'La Haine', { fetchImpl: f });
  assert.deepEqual(r[0], { media: 'film', titre: 'La Haine', auteur: 'Mathieu Kassovitz', source: { s: 'wd', id: 'Q474098' }, annee: 1995, total: 98 });
  assert.equal(appels.length, 1);
  assert.equal(appels[0].url, 'https://query.wikidata.org/sparql');
  assert.equal(appels[0].init.method, 'POST');
  assert.equal(appels[0].init.headers['api-user-agent'], WD.UA);
  assert.equal(appels[0].init.headers['user-agent'], undefined, 'User-Agent non modifiable dans un navigateur');
  assert.equal(appels[0].requete, PROXY.requeteWikidata('film', 'La Haine'), 'requête identique à celle du proxy');
});

test('secours navigateur : repli tolérant aux fautes, délai puis échec, autres médias ignorés', async () => {
  const termes = [];
  const f = async (url, init) => {
    const q = new URLSearchParams(init.body).get('query');
    const t = (q.match(/mwapi:srsearch "([^"]*)"/) || [])[1];
    termes.push(t);
    return sparqlRep(t === 'incep*' ? [{ o: `${ENTITE}Q25188`, titreMul: 'Inception', annee: 2010, createurs: 'Christopher Nolan', liens: 97, ordre: 1 }] : []);
  };
  const score = (q, texte) => (/incep/i.test(texte) ? 1 : 0);
  const r = await WD.chercherNavigateur('film', 'incepton', { fetchImpl: f, score });
  assert.deepEqual(termes, ['incepton', 'incep*']);
  assert.equal(r[0].titre, 'Inception');

  const jamais = (url, init) => new Promise((_, rejeter) => init.signal.addEventListener('abort', () => rejeter(new DOMException('délai', 'TimeoutError'))));
  const d = Date.now();
  await assert.rejects(WD.chercherNavigateur('serie', 'Dark', { fetchImpl: jamais, delai: 50 }));
  assert.ok(Date.now() - d < 1000, 'le délai coupe la recherche');
  assert.deepEqual(await WD.chercherNavigateur('livre', 'Dune', { fetchImpl: () => { throw new Error('appel inattendu'); } }), []);
});

test('application : secours branché sur « indisponible » (films et séries), module chargé, mentions de confidentialité', () => {
  const app = lire('templates/lecture/app.js');
  assert.match(app, /corps\.indisponible && \(m === 'film' \|\| m === 'serie'\) && window\.PGS_WD/);
  assert.match(app, /window\.PGS_WD\.chercherNavigateur\(m, q, \{ signal: ctrl\.signal, score: R\.scoreRecherche \}\)/);
  assert.match(app, /ton adresse IP lui est transmise/);
  assert.match(app, /Secours : si la recherche de films et séries est saturée/);
  const html = lire('templates/lecture/index.html');
  const v = /app\.js\?v=(\w+)/.exec(html)[1];
  assert.match(html, new RegExp(`<script type="module" src="wikidata\\.js\\?v=${v}"></script>`));
  assert.match(lire('templates/lecture/sw.js'), new RegExp(`'wikidata\\.js\\?v=${v}'`), 'module dans la coquille hors ligne');
  const conf = lire('confidentialite/index.html');
  assert.match(conf, /id="suivi-culturel"/);
  assert.match(conf, /Wikimedia Foundation, Inc\.<\/strong> \(États-Unis\)/);
  // Textes publics exacts : en secours, l'adresse IP part chez Wikimedia (FAQ visible et données structurées du
  // catalogue, carte anglaise, fiche Gumroad du dépôt, À propos de l'application).
  const cat = lire('catalogue/lecture/index.html');
  assert.equal((cat.match(/Wikidata \(Wikimedia\), qui reçoit alors votre adresse IP/g) || []).length, 2, 'FAQ visible et JSON-LD');
  assert.match(lire('en/templates/index.html'), /straight from your browser to Wikidata \(Wikimedia\), which then sees your IP address/);
  assert.match(JSON.parse(lire('docs/templates/communication/lecture/gumroad.json')).description, /directement de ton navigateur vers Wikidata \(Wikimedia\), avec ton adresse IP/);
  assert.match(app, /directement de ton appareil vers Wikidata, avec ton adresse IP/);
  // Aucune CSP ne bloque l'appel (si une CSP est ajoutée un jour, connect-src doit autoriser query.wikidata.org).
  const toml = lire('netlify.toml');
  if (/content-security-policy/i.test(toml)) assert.match(toml, /connect-src[^"]*query\.wikidata\.org/);
});
