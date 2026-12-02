// Partenariats influenceurs : source unique assets/partenaires.json, pages générées à jour, mention de transparence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lirePartenariats, actifs, appliquerPage, scriptCartes } from '../partenaires/generer.mjs';
import { donneesEspace } from '../connexion/generer.mjs';

const racine = new URL('../../', import.meta.url);
const lire = (f) => readFile(new URL(f, racine), 'utf8');

test('partenaires.json : champs obligatoires et mention de transparence', async () => {
  const liste = await lirePartenariats();
  assert.ok(liste.length >= 1);
  for (const p of liste) {
    assert.match(p.nom, /^QME × /);
    assert.equal(p.mention, 'Partenariat');
    assert.doesNotMatch(JSON.stringify(p), /rémunér/i);
    for (const r of p.reseaux || []) if (r.url) assert.match(r.url, /^https:\/\//);
  }
});

test('pages de détail et script des cartes générés à jour', async () => {
  const liste = await lirePartenariats();
  assert.equal(await lire('assets/partenaires.js'), scriptCartes(liste));
  for (const p of actifs(liste)) {
    // Template pas encore fusionné (page absente) : rien à vérifier ; dès que la page existe, le bloc est exigé.
    const page = await lire(`catalogue/${p.slug}/index.html`).catch(() => null);
    if (page === null) continue;
    assert.equal(appliquerPage(page, p), page, `relancer node outils/partenaires/generer.mjs (${p.slug})`);
    assert.ok(page.includes(p.nom) && page.includes(p.mention) && page.includes('id="partenariat"'));
    assert.doesNotMatch(page, /rémunér/i);
    if (!p.photo && !p.logo) assert.match(page, /partenariat sans-visuel/, 'sans accord écrit, aucun visuel ni emplacement');
    assert.doesNotMatch(page, /pt-vide/);
  }
});

test('Mon espace porte la pastille des templates en partenariat', async () => {
  const { produits } = await donneesEspace();
  for (const p of actifs(await lirePartenariats())) {
    const pr = Object.values(produits).find((x) => x.slug === p.slug);
    if (pr) assert.equal(pr.partenaire, p.nom);
  }
});

test('appliquerPage retire le bloc d\'un partenariat inactif', () => {
  const page = '<section>\n  <div class="section-head">\n    <h1>X</h1>\n  </div>\n</section>';
  const p = { id: 'x', slug: 'x', nom: 'QME × Test', court: 'Test', personne: 'Jean Test', role: 'r', texte: ['t'], mention: 'Partenariat', reseaux: [] };
  const avec = appliquerPage(page, p);
  assert.match(avec, /QME × Test/);
  assert.equal(appliquerPage(avec, p), avec);
  assert.equal(appliquerPage(avec, null), page);
});

test('catalogue : filtre « Partenariat » généré depuis partenaires.json', async () => {
  const { appliquerCatalogue } = await import('../partenaires/generer.mjs');
  const liste = await lirePartenariats(), page = await lire('templates/index.html');
  assert.equal(appliquerCatalogue(page, liste), page, 'relancer node outils/partenaires/generer.mjs');
  const slugs = (page.match(/data-pour="partenariat" data-slugs="([^"]*)"/) || [])[1];
  assert.equal(slugs, actifs(liste).map((p) => p.slug).join(' '));
  assert.ok(!appliquerCatalogue(page, []).includes('data-pour="partenariat"'));
});
