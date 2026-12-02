// Verrou par mot de passe d'Aménagement de Van (netlify/edge-functions/verrou-van.js), avec un secret et un mot de
// passe de test (variable VERROU_VAN_MOT_DE_PASSE) : le vrai mot de passe n'apparaît nulle part dans le dépôt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeAdmin } from '../../netlify/lib/templates-acces.mjs';

const SECRET = 'secret-de-test-'.padEnd(40, 'x');
const MDP = 'mot-de-passe-de-test';
const env = { TEMPLATES_SECRET: SECRET, VERROU_VAN_MOT_DE_PASSE: MDP };
globalThis.Netlify = { env: { get: (k) => env[k] } };
const { default: verrou } = await import('../../netlify/edge-functions/verrou-van.js');

const CONTENU = 'window.BASE={modeles:[{id:"angelique"}]}';
const ctx = { next: async () => new Response(CONTENU, { status: 200, headers: { 'cache-control': 'public, max-age=3600' } }) };
const B = 'https://qm-engineering.fr';
const post = (chemin, corps) => new Request(B + chemin, { method: 'POST', body: new URLSearchParams(corps), headers: { 'content-type': 'application/x-www-form-urlencoded' } });

test('verrou : page de saisie sans contenu, mot de passe, code ADM, cookie signé, cache privé', async () => {
  for (const chemin of ['/catalogue/amenagement-van/', '/templates/amenagement-van/donnees.js', '/templates/amenagement-van/', '/demo/angelique-van', '/assets/templates-amenagement-van-etapes.webp']) {
    const r = await verrou(new Request(B + chemin), ctx);
    const t = await r.text();
    assert.equal(r.status, 401, chemin);
    assert.ok(!t.includes('angelique"') && t.includes('Mot de passe'), chemin);
    assert.equal(r.headers.get('cache-control'), 'private, no-store');
  }
  let r = await verrou(post('/demo/angelique-van', { verrou: '1', suivant: '/demo/angelique-van', mot_de_passe: 'faux' }), ctx);
  assert.equal(r.status, 401);
  assert.ok((await r.text()).includes('incorrect'));

  r = await verrou(post('/demo/angelique-van', { verrou: '1', suivant: 'https://ailleurs.example/x', mot_de_passe: MDP }), ctx);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/demo/angelique-van');
  const cookies = r.headers.getSetCookie();
  assert.deepEqual(cookies.map((c) => c.match(/Path=[^;]+/)[0]), ['Path=/catalogue/amenagement-van', 'Path=/demo/angelique-van', 'Path=/templates/amenagement-van', 'Path=/assets']);
  assert.ok(cookies.every((c) => /Max-Age=2592000; HttpOnly; Secure; SameSite=Lax/.test(c)));

  const cookie = cookies[0].split(';')[0];
  r = await verrou(new Request(B + '/templates/amenagement-van/donnees.js', { headers: { cookie } }), ctx);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), CONTENU);
  assert.equal(r.headers.get('cache-control'), 'private, no-store');

  const [exp, sig] = cookie.split('=')[1].split('.');
  r = await verrou(new Request(B + '/templates/amenagement-van/', { headers: { cookie: `qme_verrou_van=${exp}.${'A'.repeat(sig.length)}` } }), ctx);
  assert.equal(r.status, 401, 'cookie falsifié');
  r = await verrou(new Request(B + '/templates/amenagement-van/', { headers: { cookie: `qme_verrou_van=1000000000.${sig}` } }), ctx);
  assert.equal(r.status, 401, 'cookie expiré');

  r = await verrou(post('/templates/amenagement-van/', { verrou: '1', suivant: '/templates/amenagement-van/', mot_de_passe: codeAdmin(SECRET).toLowerCase() }), ctx);
  assert.equal(r.status, 303, 'code ADM accepté');
  assert.equal(r.headers.get('location'), '/templates/amenagement-van/');
  r = await verrou(post('/templates/amenagement-van/', { verrou: '1', mot_de_passe: 'ADM-0000-0000-0000-0000' }), ctx);
  assert.equal(r.status, 401, 'faux code ADM');

  // La page produit est verrouillée : après saisie, retour sur elle.
  r = await verrou(post('/catalogue/amenagement-van/', { verrou: '1', suivant: '/catalogue/amenagement-van/', mot_de_passe: MDP }), ctx);
  assert.equal(r.headers.get('location'), '/catalogue/amenagement-van/');

  delete env.TEMPLATES_SECRET;
  r = await verrou(new Request(B + '/demo/angelique-van', { headers: { cookie } }), ctx);
  assert.equal(r.status, 503, 'sans secret, le verrou reste fermé');
});
