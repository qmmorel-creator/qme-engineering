// Test Etsy (voie A, 07/12/2026) : page d'activation /etsy/, script outils/etsy/acces.mjs et templates concernés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ETSY, produitDepuis, idRevocation, inscrire, commandeInscrite } from '../etsy/acces.mjs';
import { PRODUITS, genererCode, verifierCode } from '../../netlify/lib/templates-acces.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lire = (f) => readFileSync(join(RACINE, f), 'utf8');
const page = lire('etsy/index.html');
const produitsPage = Object.fromEntries([...page.match(/const PRODUITS = \{([\s\S]*?)\};/)[1].matchAll(/(\w{3}): '([^']+)'/g)].map((m) => [m[1], m[2]]));

test('la page /etsy/ ouvre les 5 templates du test, aux bonnes adresses', () => {
  assert.deepEqual(Object.keys(produitsPage).sort(), Object.keys(ETSY).sort());
  for (const [k, url] of Object.entries(produitsPage)) {
    assert.equal(url, PRODUITS[k].url, k);
    assert.equal(url, `/templates/${ETSY[k].slug}/`, k);
  }
});

test('la page /etsy/ range le code sous la clé lue par chaque template', () => {
  assert.match(page, /localStorage\.setItem\(`qme-\$\{pre\.toLowerCase\(\)\}-code`, JSON\.stringify\(code\)\)/);
  for (const k of Object.keys(ETSY)) {
    assert.match(lire(`templates/${ETSY[k].slug}/app.js`), new RegExp(`CLE_CODE = 'qme-${k.toLowerCase()}-code'`), k);
  }
});

test('la page /etsy/ : ni prix, ni Gumroad, ni catalogue, jamais indexée', () => {
  assert.doesNotMatch(page, /gumroad/i);
  assert.doesNotMatch(page, /€|\beur\b/i);
  assert.doesNotMatch(page, /href="\/(templates|catalogue|packs)\//);
  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(lire('netlify.toml'), /for = "\/etsy\/\*"\s+\[headers\.values\]\s+X-Robots-Tag = "noindex, nofollow"/);
});

test('acces.mjs : produit, identifiant de révocation, registre', () => {
  assert.equal(produitDepuis('budget'), 'BDG');
  assert.equal(produitDepuis('hbt'), 'HBT');
  assert.equal(produitDepuis('micro-entreprise'), null);
  assert.equal(idRevocation('BDG-1HXB-5B1B-9ZBV-DS0T'), '1HXB5B1B');
  const registre = lire('docs/templates/codes-gratuits.md');
  const ligne = '| 07/12/2026 | Mon Budget (BDG) | `BDG-AAAA-BBBB-CCCC-DDDD` | `AAAABBBB` | 3012345678 | Etsy | actif |';
  const apres = inscrire(registre, ligne);
  assert.equal(apres.split('\n').length, registre.split('\n').length + 1);
  assert.ok(apres.indexOf(ligne) > apres.indexOf('## Codes Etsy'));
  assert.equal(commandeInscrite(apres, '3012345678'), true);
  assert.equal(commandeInscrite(registre, '3012345678'), false);
});

test('un code Etsy généré est accepté par le site', () => {
  const secret = 'x'.repeat(40);
  for (const k of Object.keys(ETSY)) {
    const code = genererCode(secret, k);
    assert.ok(verifierCode(secret, code, []), k);
  }
});
