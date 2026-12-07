import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traiter, genererCode, genererCodePack, verifierCodePack, verifierCode, codePackProduit, codePackDepuisLicence, PRODUITS, PACKS, SUR_MESURE } from '../../netlify/lib/templates-acces.mjs';
import { remise, prixPack } from '../../netlify/lib/packs.mjs';

const SECRET = 'x'.repeat(40);
const memoire = () => { const m = new Map(); return { get: async (c) => m.get(c) ?? null, set: async (c, v) => { m.set(c, v); } }; };
const connexion = (code, options = {}) => traiter(new Request('http://t/api/templates/connexion', {
  method: 'POST', body: JSON.stringify({ code }),
}), { secret: SECRET, stockage: memoire(), ...options });

test('remise progressive de 10 à 25 % et prix arrondi à l’euro inférieur', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(remise), [0, 0, 10, 15, 20, 25, 25]);
  assert.deepEqual(prixPack([1200, 2500, 2900, 2500, 1900, 2900]), { valeur: 13900, pct: 25, prix: 10400, economie: 3500 });
  assert.deepEqual(prixPack([1490, 1500, 1200]), { valeur: 4190, pct: 15, prix: 3500, economie: 690 });
  assert.deepEqual(prixPack([1900]), { valeur: 1900, pct: 0, prix: 1900, economie: 0 });
});

test('les packs sont cohérents : préfixes uniques, sans I L O U, slugs uniques', async () => {
  const prefixes = [...Object.keys(PACKS), SUR_MESURE];
  const { PREVUS } = await import('../packs/donnees.mjs');
  for (const p of [...prefixes, ...Object.keys(PREVUS)]) {
    assert.match(p, /^[A-HJKMNP-TV-Z]{3}$/, p);
  }
  for (const p of prefixes) assert.ok(!PRODUITS[p] && !PREVUS[p], `${p} est déjà un template`);
  for (const p of Object.keys(PREVUS)) assert.ok(!PRODUITS[p], `${p} existe : le retirer de PREVUS et l’ajouter à TEMPLATES et aux packs`);
  const tous = [...prefixes, ...Object.keys(PREVUS)];
  assert.equal(new Set(tous).size, tous.length, 'préfixes en double');
  const slugs = Object.values(PACKS).map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const { PAGES, TEMPLATES } = await import('../packs/donnees.mjs');
  for (const [code, p] of Object.entries(PACKS)) {
    const prevus = PAGES[code]?.prevus || [];
    assert.ok(p.produits.length + prevus.length >= 2, p.slug);
    // Un template déjà en ligne peut être annoncé dans un pack (prevus) avant d'y entrer : sa fiche courte suffit.
    for (const x of prevus) assert.ok(PREVUS[x]?.prix >= 1200 || (PRODUITS[x] && TEMPLATES[x] && !p.produits.includes(x)), `${x} : fiche et prix (12 € minimum), ou template existant annoncé hors de produits`);
    for (const x of p.produits) assert.ok(PRODUITS[x], `${x} du pack ${p.slug} : seulement des templates existants (les autres dans prevus)`);
  }
});

test('un code de pack est valide, falsifié il est refusé, révoqué aussi', () => {
  const code = genererCodePack(SECRET, 'PFG');
  assert.match(code, /^PFG-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  const ok = verifierCodePack(SECRET, code.toLowerCase());
  assert.equal(ok.pack, 'PFG');
  assert.deepEqual(ok.produits, PACKS.PFG.produits.filter((p) => PRODUITS[p]));
  assert.equal(verifierCodePack(SECRET, code.slice(0, -1) + (code.at(-1) === 'A' ? 'B' : 'A')), null);
  assert.equal(verifierCodePack(SECRET, code, [code.slice(4, 13)]), null);
  assert.equal(verifierCodePack('y'.repeat(40), code), null);
  // Un code de pack n'ouvre pas directement un template, et inversement.
  assert.equal(verifierCode(SECRET, code), null);
  assert.equal(verifierCodePack(SECRET, genererCode(SECRET, 'REV')), null);
});

test('pack sur mesure : la composition est signée et ne peut pas être modifiée', () => {
  const code = genererCodePack(SECRET, SUR_MESURE, ['BDG', 'ABN', 'DTT']);
  assert.match(code, /^SMP-BDGABNDTT-/);
  assert.deepEqual(verifierCodePack(SECRET, code).produits, ['BDG', 'ABN', 'DTT']);
  assert.equal(verifierCodePack(SECRET, code.replace('BDGABNDTT', 'BDGABNGNT')), null);
  assert.throws(() => genererCodePack(SECRET, SUR_MESURE, ['BDG']));
  assert.throws(() => genererCodePack(SECRET, SUR_MESURE, ['BDG', 'ZZZ']));
});

test('connexion avec un code de pack : liste des templates, chacun avec un code valide et stable', async () => {
  const code = genererCodePack(SECRET, 'PAR');
  const r = await connexion(code);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.pack, 'PAR');
  assert.equal(j.slug, 'argent');
  assert.deepEqual(j.templates.map((t) => t.produit), PACKS.PAR.produits.filter((p) => PRODUITS[p]));
  for (const t of j.templates) {
    assert.deepEqual(verifierCode(SECRET, t.code)?.produit, t.produit);
    assert.equal(t.url, PRODUITS[t.produit].url);
    // Le template s'ouvre avec ce code, comme avec un code acheté seul.
    const rt = await connexion(t.code);
    assert.equal((await rt.json()).produit, t.produit);
  }
  const j2 = await (await connexion(code)).json();
  assert.deepEqual(j2.templates.map((t) => t.code), j.templates.map((t) => t.code));
  const v = verifierCodePack(SECRET, code);
  assert.equal(codePackProduit(SECRET, 'PAR', v.id, 'TDV'), j.templates.find((t) => t.produit === 'TDV').code);
});

test('licence Gumroad d’un pack : convertie en code de pack', async () => {
  const LICENCE = 'ABCDEF01-23456789-ABCDEF01-23456789';
  const sauve = PACKS.PFC.gumroad;
  PACKS.PFC.gumroad = 'pack-pfc';
  try {
    const verifierLicence = async (produit) => ({ ok: produit === 'pack-pfc', achat: { variants: '', sale_timestamp: '2026-11-20T10:00:00Z' } });
    const j = await (await connexion(LICENCE, { verifierLicence })).json();
    assert.equal(j.pack, 'PFC');
    assert.equal(j.code, LICENCE);
    assert.equal(j.option, undefined, 'plus d’option « Pack évolutif »');
    assert.ok(j.templates.length >= 2);
  } finally {
    if (sauve === undefined) delete PACKS.PFC.gumroad; else PACKS.PFC.gumroad = sauve;
  }
});

test('le site connaît tous les packs : connexion, pages générées, textes', async () => {
  const { readFile } = await import('node:fs/promises');
  const racine = new URL('../../', import.meta.url);
  const connexion = await readFile(new URL('connexion/index.html', racine), 'utf8');
  const liste = JSON.parse(connexion.match(/const PACKS=(\[[^\]]*\])/)[1].replace(/'/g, '"'));
  assert.deepEqual(liste.sort(), Object.keys(PACKS).sort());
  const { PAGES, TEMPLATES } = await import('../packs/donnees.mjs');
  const { calculerPack } = await import('../packs/generer.mjs');
  for (const [code, pack] of Object.entries(PACKS)) {
    assert.ok(PAGES[code], `textes du pack ${code}`);
    // Pack retiré : plus de page publique, son adresse redirige vers un autre pack (netlify.toml).
    if (pack.retire) {
      const { existsSync } = await import('node:fs');
      assert.ok(!existsSync(new URL(`packs/${pack.slug}/index.html`, racine)), `page du pack retiré ${pack.slug} supprimée`);
      const toml = await readFile(new URL('netlify.toml', racine), 'utf8');
      assert.ok(toml.includes(`from = "/packs/${pack.slug}/*"`), `redirection du pack retiré ${pack.slug}`);
      continue;
    }
    const p = calculerPack(code);
    // Le prix publié est celui du barème ; la page générée l'affiche.
    const page = await readFile(new URL(`packs/${pack.slug}/index.html`, racine), 'utf8');
    assert.ok(page.includes(`data-interet="pack-${pack.slug}"`) || p.enVente, `bouton d'intérêt ${pack.slug}`);
    assert.ok(page.includes(`>${(p.prix / 100)} €<`), `prix affiché ${pack.slug}`);
  }
  for (const pre of Object.keys(PRODUITS)) if (pre !== 'SNT') assert.ok(TEMPLATES[pre], `fiche courte du template ${pre} dans outils/packs/donnees.mjs`);
});

test('achat Gumroad du pack sur mesure : composition lue dans l’achat, montant contrôlé', async () => {
  const { ACHAT_SUR_MESURE } = await import('../../netlify/lib/templates-acces.mjs');
  const { compositionDepuisAchat } = await import('../../netlify/lib/packs.mjs');
  assert.deepEqual(compositionDepuisAchat({ custom_fields: ['Templates: bdg, ABN,DTT, ZZZ, BDG'] }, PRODUITS), ['BDG', 'ABN', 'DTT']);
  assert.deepEqual(compositionDepuisAchat({ custom_fields: { Templates: 'TJM PRX' } }, PRODUITS), ['TJM', 'PRX']);
  const LICENCE = '0A1B2C3D-4E5F6071-8293A4B5-C6D7E8F9';
  ACHAT_SUR_MESURE.gumroad = 'pack-smp';
  try {
    const achat = (price, custom_fields = ['Templates: BDG,ABN,DTT']) => async (produit) => produit === 'pack-smp' ? { ok: true, achat: { price, currency: 'eur', custom_fields } } : { ok: false, raison: 'inconnue' };
    // BDG 15 + ABN 9 + DTT 12 = 36 € ; −15 % → 30,60 → 30 €.
    const ok = await connexion(LICENCE, { verifierLicence: achat(3000) });
    assert.equal(ok.status, 200);
    const j = await ok.json();
    assert.equal(j.pack, SUR_MESURE);
    assert.deepEqual(j.templates.map((t) => t.produit), ['BDG', 'ABN', 'DTT']);
    const j2 = await (await connexion(LICENCE, { verifierLicence: achat(3000) })).json();
    assert.equal(j2.code, j.code);
    assert.equal((await connexion(LICENCE, { verifierLicence: achat(2900) })).status, 403);
    assert.equal((await connexion(LICENCE, { verifierLicence: achat(3000, ['Templates: BDG']) })).status, 422);
  } finally { delete ACHAT_SUR_MESURE.gumroad; }
});

test('sans option « Pack évolutif » (23/11/2026) : un pack ouvre tous ses templates, ajouts compris', async () => {
  const mod = await import('../../netlify/lib/packs.mjs');
  assert.equal(mod.OPTION, undefined);
  assert.equal(mod.prixOption, undefined);
  for (const code of Object.keys(PACKS)) assert.equal(PACKS[code].ajouts, undefined, `${code} : plus de dates d'ajout`);
  const tous = PACKS.PAR.produits.filter((p) => PRODUITS[p]);
  // Quelle que soit la date d'achat, tout le pack est ouvert.
  assert.deepEqual(mod.produitsAccessibles('PAR', { date: '2020-01-01' }, PRODUITS), tous);
  assert.deepEqual(verifierCodePack(SECRET, genererCodePack(SECRET, 'PAR')).produits, tous);
  // Un ancien code « pack+ » (option évolutive, avant le 23/11/2026) reste valide et ouvre le même pack.
  const { createHmac } = await import('node:crypto');
  const { ALPHABET: A } = await import('../../netlify/lib/templates-acces.mjs');
  const b32 = (o) => { let bits = 0, v = 0, out = ''; for (const x of o) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += A[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += A[(v << (5 - bits)) & 31]; return out; };
  const id = 'ABCDEFGH';
  const sig = b32(createHmac('sha256', SECRET).update(`pack+:PAR:${id}`).digest().subarray(0, 5));
  const ancien = verifierCodePack(SECRET, `PAR-${id.slice(0, 4)}-${id.slice(4)}-${sig.slice(0, 4)}-${sig.slice(4)}`);
  assert.ok(ancien, 'ancien code évolutif accepté');
  assert.deepEqual(ancien.produits, tous);
  // Licence Gumroad : la version achetée (ancienne « Pack évolutif » ou non) ne change rien.
  const LICENCE = '11111111-22222222-33333333-44444444';
  PACKS.PAR.gumroad = 'pack-par';
  try {
    const achat = (variants) => async (p) => p === 'pack-par' ? { ok: true, achat: { variants, sale_timestamp: '2026-11-20T09:00:00Z' } } : { ok: false, raison: 'inconnue' };
    const base = await (await connexion(LICENCE, { verifierLicence: achat('(Pack)') })).json();
    const evo = await (await connexion(LICENCE, { verifierLicence: achat('(Pack évolutif)') })).json();
    assert.deepEqual(base.templates.map((t) => t.produit), tous);
    assert.deepEqual(evo.templates, base.templates);
  } finally { delete PACKS.PAR.gumroad; }
});

test('chaque étape de parcours d’un pack cite un template existant ou annoncé', async () => {
  const { PAGES, PREVUS } = await import('../packs/donnees.mjs');
  for (const [code, page] of Object.entries(PAGES)) {
    for (const etape of page.parcours) {
      assert.equal(etape.length, 2, `${code} : étape sans préfixe « ${etape[0]} »`);
      assert.ok(PRODUITS[etape[0]] || PREVUS[etape[0]], `${code} : préfixe inconnu ${etape[0]}`);
    }
    const pres = page.parcours.map((e) => e[0]);
    assert.equal(new Set(pres).size, pres.length, `${code} : étape en double`);
  }
});

test('le menu de chaque page en français mène aux packs', async () => {
  const { readFile } = await import('node:fs/promises');
  const { execSync } = await import('node:child_process');
  const racine = new URL('../../', import.meta.url);
  const pages = execSync("grep -rl '<nav aria-label=\"Navigation principale\">' --include=index.html . | grep -v '^./en/' | grep -v '^./.claude' | grep -v '^./docs'", { cwd: racine, encoding: 'utf8' }).split('\n').filter(Boolean);
  for (const f of pages) {
    const s = await readFile(new URL(f, racine), 'utf8');
    const nav = s.slice(s.indexOf('<nav aria-label="Navigation principale">'), s.indexOf('</nav>', s.indexOf('<nav aria-label="Navigation principale">')));
    if (nav.includes('href="/templates/"')) assert.ok(nav.includes('href="/packs/"'), `${f} : lien Packs absent du menu`);
  }
});

test('pages de pack en vente : essai gratuit annoncé sous l’achat et proposé sur chaque outil ouvert à l’essai', async () => {
  const { readFileSync } = await import('node:fs');
  const { PRODUITS_ESSAI } = await import('../../netlify/lib/essais.mjs');
  for (const slug of ['etudiant', 'budget-perso-famille']) {
    const html = readFileSync(new URL(`../../packs/${slug}/index.html`, import.meta.url), 'utf8');
    const k = Object.keys(PACKS).find((c) => PACKS[c].slug === slug);
    assert.match(html, /<p class="essai-pack">[^<]*14 jours gratuitement, sans carte bancaire/, slug);
    for (const p of PACKS[k].produits.filter((x) => PRODUITS_ESSAI.includes(x))) {
      const s = PRODUITS[p].url.split('/')[2];
      assert.ok(html.includes(`<a href="/essai/?t=${s}" data-goatcounter-click="essai-pack-${slug}-${s}">Essai gratuit</a>`), `${slug} : essai de ${s}`);
    }
  }
  const css = readFileSync(new URL('../../assets/packs.css', import.meta.url), 'utf8');
  assert.match(css, /\.t-pied a\{[^}]*min-height:44px/, 'liens des cartes : 44 px au doigt');
});

test('Pack Chef de projet (fusion du 02/12/2026) : une clé achetée avant la fusion ouvre toujours le Gantt et le compte rendu, plus les nouveaux templates', () => {
  for (const code of [genererCodePack(SECRET, 'PBT'), codePackDepuisLicence(SECRET, 'PBT', 'ABCD1234-EF567890-AB12CD34-EF56AB78')]) {
    const acces = verifierCodePack(SECRET, code);
    for (const p of ['GNT', 'CRA', 'VSA', 'RSV', 'NCF', 'CHT', 'RDE', 'STR', 'PJT', 'TMP', 'PCM']) assert.ok(acces.produits.includes(p), p);
    for (const p of acces.produits) assert.ok(verifierCode(SECRET, codePackProduit(SECRET, 'PBT', acces.id, p)), `code de ${p}`);
  }
  assert.deepEqual(PACKS.PBT.produits.filter((p) => ['GNT', 'CRA', 'RGN'].includes(p)), [], 'aucun doublon avec Pilote de projets dans le pack vendu');
  assert.equal(prixPack(PACKS.PBT.produits.map((p) => ({ PJT: 7900, VSA: 3900, CHT: 4000, NCF: 2000, RSV: 3900, RDE: 2900, STR: 2900, TMP: 1900, PCM: 1900 })[p])).prix, 23400);
});
