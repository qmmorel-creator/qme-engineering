// netlify.toml doit rester un TOML valide : une erreur de syntaxe bloque tout déploiement Netlify
// (incident du 14/11/2026 : deux lignes « for = » dans un même bloc après une fusion).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const texte = readFileSync(new URL('../../netlify.toml', import.meta.url), 'utf8');

test('netlify.toml : chaque bloc [[headers]] ou [[redirects]] a une seule clé de chaque nom', () => {
  const blocs = texte.split(/^\[\[/m).slice(1);
  for (const bloc of blocs) {
    // clés du niveau du bloc et de chaque sous-table, séparément
    for (const partie of bloc.split(/^\s*\[(?!\[)/m)) {
      const cles = [...partie.matchAll(/^\s*([A-Za-z0-9_-]+)\s*=/gm)].map((m) => m[1]);
      const doublons = cles.filter((c, i) => cles.indexOf(c) !== i);
      assert.deepEqual(doublons, [], `clé en double dans le bloc : [[${bloc.split('\n').slice(0, 2).join(' ').trim()}`);
    }
  }
});

test('netlify.toml : pas de marqueur de conflit ni de chemin en double', () => {
  assert.ok(!/^(<{7}|={7}|>{7})/m.test(texte));
  const chemins = [...texte.matchAll(/^\s*for = "([^"]+)"/gm)].map((m) => m[1]);
  assert.deepEqual(chemins.filter((c, i) => chemins.indexOf(c) !== i), []);
});

test('netlify.toml : chaque application de templates/ est en noindex et son sw.js en no-cache', async () => {
  const { readdirSync } = await import('node:fs');
  const racine = new URL('../../templates/', import.meta.url);
  const slugs = readdirSync(racine, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const manquants = slugs.filter((s) => {
    const bloc = texte.split(/^\[\[/m).find((b) => b.includes(`for = "/templates/${s}/*"`));
    return !bloc || !bloc.includes('X-Robots-Tag = "noindex, nofollow"') || !texte.includes(`for = "/templates/${s}/sw.js"`);
  });
  assert.deepEqual(manquants, []);
});

// Version anglaise et campagne X retirées (décision de Quentin du 07/12/2026) : les anciennes adresses /en/… et /x
// renvoient en 301 vers l'accueil, et aucune page publique ne pointe encore vers /en/.
test('netlify.toml : /en, /en/* et /x redirigent en 301 vers l\'accueil, sans page anglaise restante', async () => {
  const blocs = texte.split(/^\[\[redirects\]\]/m).slice(1);
  for (const de of ['/en', '/en/*', '/x']) {
    const b = blocs.find((x) => new RegExp(`^\\s*from = "${de.replace(/[*/]/g, '\\$&')}"\\s*$`, 'm').test(x));
    assert.ok(b, `redirection ${de} absente`);
    assert.match(b, /^\s*to = "\/"\s*$/m, `${de} doit renvoyer à /`);
    assert.match(b, /^\s*status = 301\s*$/m, `${de} doit être en 301`);
  }
  const { existsSync } = await import('node:fs');
  const { execSync } = await import('node:child_process');
  const racine = new URL('../../', import.meta.url).pathname;
  assert.ok(!existsSync(new URL('../../en', import.meta.url)), 'le dossier en/ doit rester supprimé');
  const liens = execSync("grep -rlE 'href=\"/en/|hreflang=\"en\"' --include=*.html --exclude-dir=node_modules --exclude-dir=docs --exclude-dir=.git . || true", { cwd: racine, encoding: 'utf8' }).trim();
  assert.equal(liens, '', `pages qui pointent encore vers /en/ :\n${liens}`);
});
