// Tests de la liaison v2 Budget commun (BCM) → Mon Budget (BDG) : une opération par dépense commune,
// à la quote-part du membre, en lecture seule (décision de Quentin du 20/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const charger = (chemin, nom) => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL(chemin, import.meta.url), 'utf8'), ctx);
  return ctx[nom];
};
const C = charger('../../templates/budget-commun/regles.js', 'BCM');
const R = charger('../../templates/budget/regles.js', 'BDG');
const simple = (o) => JSON.parse(JSON.stringify(o));
const somme = (o) => Object.values(o).reduce((s, v) => s + v, 0);

// Foyer commun : Camille (2 600 €) et Sami (1 900 €), mode avances.
function commun() {
  return {
    foyer: { nom: 'Camille et Sami' },
    reglages: { fonctionnement: 'avances', cle: { mode: 'prorata', parts: {} } },
    membres: [{ id: 'cam', nom: 'Camille', revenu: 260000 }, { id: 'sam', nom: 'Sami', revenu: 190000 }],
    categories: [{ id: 'logement', nom: 'Logement' }, { id: 'courses', nom: 'Courses' }, { id: 'maison', nom: 'Maison' }, { id: 'perso1', nom: 'Bricolage' }],
    depenses: [
      { id: 'd1', date: '2026-11-05', libelle: 'Loyer', montant: 100000, payeur: 'cam', categorie: 'logement', repartition: { mode: 'prorata' } },
      { id: 'd2', date: '2026-11-12', libelle: 'Courses', montant: 10001, payeur: 'sam', categorie: 'courses', repartition: { mode: 'egale' } },
      { id: 'd3', date: '2026-12-03', libelle: 'Restaurant', montant: 6400, payeur: 'sam', categorie: 'maison', repartition: { mode: 'montants', montants: { cam: 4000, sam: 2400 } } },
      { id: 'd4', date: '2026-12-08', libelle: 'Cadeau pour Sami', montant: 3000, payeur: 'cam', categorie: 'perso1', repartition: { mode: 'egale', participants: ['sam'] } },
    ],
    recurrentes: [],
    virements: [{ id: 'v1', date: '2026-12-01', de: 'sam', a: 'cam', montant: 20000 }],
    versements: [], alimentations: [], supprimes: {},
  };
}
const lignes = (etat, membre = 'cam', depuis = '2026-11', jusqua = '2026-12-20') => C.lignesMembre(etat, membre, { depuis, jusqua });

test('prorata : quote-part au prorata des revenus, somme exacte au centime', () => {
  const lc = lignes(commun(), 'cam'), ls = lignes(commun(), 'sam');
  const loyer = (l) => l.find((x) => x.id === 'd1').montant;
  assert.equal(loyer(lc), 57778); // 1 000 € × 2 600 / 4 500, plus fort reste
  assert.equal(loyer(lc) + loyer(ls), 100000);
  // 100,01 € à parts égales : 50,01 + 50,00, jamais 100,02 ni 100,00.
  const courses = (l) => l.find((x) => x.id === 'd2').montant;
  assert.equal(courses(lc) + courses(ls), 10001);
  assert.deepEqual([courses(lc), courses(ls)].sort((a, b) => a - b), [5000, 5001]);
});

test('parts personnalisées et dépense pour une seule personne', () => {
  const lc = lignes(commun(), 'cam'), ls = lignes(commun(), 'sam');
  assert.equal(lc.find((x) => x.id === 'd3').montant, 4000);
  assert.equal(ls.find((x) => x.id === 'd3').montant, 2400);
  // Cadeau payé par Camille pour Sami : rien pour Camille, tout pour Sami.
  assert.equal(lc.some((x) => x.id === 'd4'), false);
  assert.equal(ls.find((x) => x.id === 'd4').montant, 3000);
});

test('dépense payée par un seul : chacun compte sa quote-part, quel que soit le payeur', () => {
  const ls = lignes(commun(), 'sam');
  const loyer = ls.find((x) => x.id === 'd1');
  assert.equal(loyer.montant, 42222);
  assert.equal(loyer.payeur, 'Camille');
  assert.equal(loyer.total, 100000);
});

test('virements d\'équilibrage jamais repris ; membre inconnu → null', () => {
  assert.equal(lignes(commun()).some((x) => x.id === 'v1'), false);
  assert.equal(lignes(commun(), 'inconnu'), null);
});

test('fenêtre de mois : départ et date limite respectés', () => {
  assert.deepEqual(simple(lignes(commun(), 'cam', '2026-12').map((x) => x.id)), ['d3']);
  assert.deepEqual(simple(lignes(commun(), 'cam', '2026-11', '2026-11-30').map((x) => x.id)), ['d1', 'd2']);
});

test('récurrentes dues incluses sans doublon, même si personne n\'a ouvert le commun', () => {
  const e = commun();
  e.recurrentes = [{ id: 'box', libelle: 'Internet', montant: 3000, payeur: 'sam', categorie: 'courses', jour: 8, debut: '2026-11', fin: null, actif: true, repartition: { mode: 'egale' } }];
  const avant = lignes(e).filter((x) => x.id.startsWith('r-box'));
  assert.deepEqual(simple(avant.map((x) => x.id)), ['r-box-2026-11', 'r-box-2026-12']);
  // Le commun génère ensuite ses dépenses : mêmes identifiants, rien de compté deux fois.
  e.depenses.push(...C.genererRecurrentes(e.recurrentes, e.depenses, e.supprimes, '2026-12-20', e.membres));
  const apres = lignes(e).filter((x) => x.id.startsWith('r-box'));
  assert.deepEqual(simple(apres), simple(avant));
  // Échéance supprimée dans le commun : plus reprise.
  e.depenses = e.depenses.filter((d) => d.id !== 'r-box-2026-12');
  e.supprimes['r-box-2026-12'] = '2026-12-09T10:00:00Z';
  assert.deepEqual(simple(lignes(e).filter((x) => x.id.startsWith('r-box')).map((x) => x.id)), ['r-box-2026-11']);
});

test('compte commun : dépense du foyer selon la clé (revenus du mois), dépense « pour » une personne à 100 %', () => {
  const e = commun();
  e.reglages.fonctionnement = 'compte';
  e.depenses = [
    { id: 'k1', date: '2026-12-02', libelle: 'Loyer', montant: 90000, payeur: 'compte', pour: 'foyer', categorie: 'logement', repartition: { mode: 'egale' } },
    { id: 'k2', date: '2026-12-04', libelle: 'Mutuelle de Sami', montant: 4500, payeur: 'compte', pour: 'sam', categorie: 'logement', repartition: { mode: 'egale', participants: ['sam'] } },
  ];
  e.alimentations = [{ id: 'a-2026-12', mois: '2026-12', revenus: { cam: 300000, sam: 150000 } }];
  const lc = lignes(e, 'cam', '2026-12'), ls = lignes(e, 'sam', '2026-12');
  assert.equal(lc.find((x) => x.id === 'k1').montant, 60000); // clé prorata, revenus du mois (2/3)
  assert.equal(ls.find((x) => x.id === 'k1').montant, 30000);
  assert.equal(lc.some((x) => x.id === 'k2'), false);
  assert.equal(ls.find((x) => x.id === 'k2').montant, 4500);
  assert.equal(lc.find((x) => x.id === 'k1').payeur, 'Compte commun');
});

// ---------- Côté Mon Budget ----------
const categoriesPerso = () => [
  { id: 'logement', nom: 'Logement', groupe: 'besoins', enveloppe: 90000, sous: [] },
  { id: 'alimentation', nom: 'Alimentation', groupe: 'besoins', enveloppe: 50000, sous: [{ id: 'sc', nom: 'Courses' }] },
  { id: 'shopping', nom: 'Shopping', groupe: 'envies', enveloppe: 10000, sous: [{ id: 'sm', nom: 'Maison et décoration' }] },
  { id: 'bricolage', nom: 'Bricolage', groupe: 'envies', enveloppe: 0, sous: [] },
  { id: 'dc', nom: 'Dépenses communes', groupe: 'besoins', enveloppe: 0, sous: [] },
];
const MOIS = ['2026-11', '2026-12'];
const perso = () => [
  { id: 'p1', type: 'depense', montant: 2500, categorieId: 'alimentation', sousId: null, sourceId: null, libelle: 'Boulangerie', date: '2026-11-03' },
  { id: 'p2', type: 'revenu', montant: 200000, categorieId: null, sousId: null, sourceId: 's1', libelle: 'Salaire', date: '2026-12-01' },
];
const appliquer = (ops, etat, opts = {}) => R.appliquerDetailCommun(ops, lignes(etat), MOIS,
  { mode: 'auto', categorieId: 'dc', categories: categoriesPerso(), foyer: 'Camille et Sami', ...opts });

test('une opération par dépense, en lecture seule, opérations perso intactes', () => {
  const ops = appliquer(perso(), commun());
  const com = ops.filter(R.estCommun);
  assert.deepEqual(simple(com.map((o) => o.id).sort()), ['commun-d1', 'commun-d2', 'commun-d3']);
  assert.deepEqual(simple(ops.find((o) => o.id === 'commun-d1')), {
    id: 'commun-d1', type: 'depense', montant: 57778, categorieId: 'logement', sousId: null, sourceId: null, libelle: 'Loyer', date: '2026-11-05',
    origine: 'commun', commun: { total: 100000, payeur: 'Camille', categorie: 'Logement', foyer: 'Camille et Sami' } });
  assert.deepEqual(simple(ops.filter((o) => !R.estCommun(o))), simple(perso()));
  // Lecture seule : une modification locale d'une ligne reprise est écrasée à la lecture suivante.
  ops.find((o) => o.id === 'commun-d1').montant = 1;
  assert.equal(appliquer(ops, commun()).find((o) => o.id === 'commun-d1').montant, 57778);
  // Et l'application dirige toute ouverture d'une ligne commune vers la fenêtre en lecture seule.
  const app = readFileSync(new URL('../../templates/budget/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(o\?\.origine === 'commun'\) return modaleOperationCommun\(o\);/);
});

test('modification et suppression côté commun répercutées ; réapplication idempotente', () => {
  const e = commun();
  let ops = appliquer(perso(), e);
  assert.deepEqual(simple(appliquer(ops, e)), simple(ops));
  e.depenses.find((d) => d.id === 'd1').montant = 110000;
  e.depenses = e.depenses.filter((d) => d.id !== 'd2');
  ops = appliquer(ops, e);
  assert.equal(ops.find((o) => o.id === 'commun-d1').montant, 63556); // 1 100 € × 2 600 / 4 500
  assert.equal(ops.some((o) => o.id === 'commun-d2'), false);
  assert.equal(ops.filter((o) => !R.estCommun(o)).length, 2);
});

test('catégories : correspondance automatique, repli par nom, puis catégorie par défaut ; mode unique', () => {
  const ops = appliquer([], commun());
  const cat = (id) => ops.find((o) => o.id === id);
  assert.equal(cat('commun-d1').categorieId, 'logement');
  assert.deepEqual([cat('commun-d2').categorieId, cat('commun-d2').sousId], ['alimentation', 'sc']);
  assert.deepEqual([cat('commun-d3').categorieId, cat('commun-d3').sousId], ['shopping', 'sm']);
  const ls = R.appliquerDetailCommun([], lignes(commun(), 'sam'), MOIS, { mode: 'auto', categorieId: 'dc', categories: categoriesPerso() });
  assert.equal(ls.find((o) => o.id === 'commun-d4').categorieId, 'bricolage'); // même nom des deux côtés
  const unique = appliquer([], commun(), { mode: 'unique' });
  assert.ok(unique.every((o) => o.categorieId === 'dc' && o.sousId === null));
  // Catégorie par défaut supprimée entre-temps : première catégorie, jamais une catégorie inexistante.
  const sansDefaut = appliquer([], commun(), { mode: 'unique', categorieId: 'disparue' });
  assert.ok(sansDefaut.every((o) => o.categorieId === 'logement'));
});

test('migration v1 → v2 : opérations agrégées remplacées par le détail, même total, mois hors fenêtre gardés', () => {
  let ops = R.appliquerPartsCommun(perso(), [{ mois: '2026-10', montant: 50000, mode: 'avances' }, { mois: '2026-11', montant: 62779, mode: 'avances' }], { categorieId: 'dc' });
  const v1Nov = C.partDuMois(commun(), 'cam', '2026-11').montant;
  ops = appliquer(ops, commun());
  assert.equal(ops.some((o) => o.id === 'commun-2026-11'), false);
  assert.equal(ops.find((o) => o.id === 'commun-2026-10').montant, 50000); // hors de la fenêtre relue
  const detailNov = ops.filter((o) => R.estCommun(o) && o.date.startsWith('2026-11')).reduce((s, o) => s + o.montant, 0);
  assert.equal(detailNov, v1Nov);
});

test('ancien compte sans liaison : aucun changement de calcul ni de graphique', () => {
  const E = { debut: '2026-11', categories: categoriesPerso(), sources: [{ id: 's1', nom: 'Salaire', prevu: 200000 }], ajustements: {}, operations: perso(), fixes: [] };
  assert.equal(R.communDuMois(E, '2026-11').total, 0);
  assert.deepEqual(simple(R.fluxSankey(E, '2026-11')), simple(R.fluxSankey(E, '2026-11', { separerCommun: false })));
  assert.ok(E.operations.every((o) => R.garderOrigine(o, 'perso') && !R.garderOrigine(o, 'commun')));
  assert.equal(R.serieMois(E, '2026-11', 1)[0].commun, 0);
});

test('Sankey : colonne Commun / Perso après les catégories, plus de nœud « Budget commun »', () => {
  const E = { debut: '2026-11', categories: categoriesPerso(), sources: [{ id: 's1', nom: 'Salaire', prevu: 200000 }], ajustements: {}, fixes: [],
    operations: appliquer(perso(), commun()) };
  const f = R.fluxSankey(E, '2026-11'), brut = R.fluxSankey(E, '2026-11', { separerCommun: false });
  assert.equal(f.categories.some((c) => c.commun || String(c.id).startsWith('commun-')), false);
  // Catégories à leur valeur totale (perso + commun), groupes inchangés.
  assert.deepEqual(simple(f.categories), simple(brut.categories));
  assert.deepEqual(simple(f.groupes), simple(brut.groupes));
  const pc = lignes(commun()).find((x) => x.id === 'd2').montant; // 50,00 ou 50,01 € selon le plus fort reste
  assert.equal(f.categories.find((c) => c.id === 'alimentation').valeur, 2500 + pc);
  // Chaque catégorie se divise vers Commun et Perso ; totaux exacts.
  const com = R.communDuMois(E, '2026-11').total;
  assert.deepEqual(simple(f.origines.map((o) => [o.id, o.valeur])), [['commun', com], ['perso', 2500]]);
  const vers = (cat, o) => f.liensCO.find((l) => l.de === cat && l.vers === o)?.valeur || 0;
  assert.equal(vers('alimentation', 'commun'), pc);
  assert.equal(vers('alimentation', 'perso'), 2500);
  assert.equal(vers('logement', 'commun'), 57778);
  assert.equal(vers('logement', 'perso'), 0);
  for (const c of f.categories) assert.equal(vers(c.id, 'commun') + vers(c.id, 'perso'), c.valeur);
  // Disposition : quatre colonnes, nœuds Commun et Perso tout à droite.
  const d = R.dispositionSankey(f, { largeur: 1100 });
  assert.equal(d.quatre, true);
  const col3 = d.noeuds.filter((n) => n.col === 3);
  assert.deepEqual(simple(col3.map((n) => n.id)), ['commun', 'perso']);
  assert.ok(col3.every((n) => n.x + n.w <= d.L && n.x > Math.max(...d.noeuds.filter((x) => x.col === 2).map((x) => x.x))));
  assert.equal(d.liens.filter((l) => l.c0 === 2).length, f.liensCO.length);
  // Sans dépense commune : trois colonnes, comme avant.
  const sans = { ...E, operations: perso() };
  assert.equal(R.dispositionSankey(R.fluxSankey(sans, '2026-11'), { largeur: 1100 }).quatre, false);
  // Récap par catégorie : part commune et part perso.
  const ecart = R.ecartsCategories(E, ['2026-11']).find((x) => x.id === 'alimentation');
  assert.deepEqual([ecart.commun, ecart.total - ecart.commun], [pc, 2500]);
});

test('catégories regroupées dans « Autres » : la part commune les suit', () => {
  const cats = Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, nom: `C${i}`, groupe: 'besoins', enveloppe: 0, sous: [] }));
  const ops = cats.map((c, i) => ({ id: `o${i}`, type: 'depense', montant: 1000 * (8 - i), categorieId: c.id, date: '2026-11-02' }));
  ops.push({ id: 'commun-z', type: 'depense', montant: 300, categorieId: 'c7', date: '2026-11-03', origine: 'commun' });
  const f = R.fluxSankey({ categories: cats, sources: [], operations: ops }, '2026-11');
  const autres = f.categories.find((c) => c.id === 'autres-besoins');
  assert.ok(autres.regroupe.includes('c7'));
  assert.equal(f.liensCO.find((l) => l.de === 'autres-besoins' && l.vers === 'commun').valeur, 300);
});

test('Sankey sur téléphone (compact) : sans colonne des revenus, petits postes regroupés, épargne hors Commun / Perso', () => {
  const cats = [
    ...Array.from({ length: 7 }, (_, i) => ({ id: `b${i}`, nom: `Besoin ${i}`, groupe: 'besoins', enveloppe: 0, sous: [] })),
    { id: 'ep', nom: 'Épargne de précaution', groupe: 'epargne', enveloppe: 0, sous: [] },
  ];
  const montants = [40000, 20000, 10000, 8000, 900, 800, 700];
  const ops = montants.map((m, i) => ({ id: `o${i}`, type: 'depense', montant: m, categorieId: `b${i}`, date: '2026-11-02' }));
  ops.push({ id: 'oe', type: 'depense', montant: 15000, categorieId: 'ep', date: '2026-11-02' });
  ops.push({ id: 'commun-x', type: 'depense', montant: 5000, categorieId: 'b0', date: '2026-11-03', origine: 'commun' });
  const E = { categories: cats, sources: [{ id: 's1', nom: 'Salaire', prevu: 150000 }], operations: ops };
  const f = R.fluxSankey(E, '2026-11', { compact: true }), large = R.fluxSankey(E, '2026-11');
  // Moins de nœuds, mêmes totaux.
  assert.ok(f.categories.length < large.categories.length);
  assert.ok(f.categories.filter((c) => c.groupe === 'besoins').length <= 4);
  const somme = (t) => t.reduce((s, x) => s + x.valeur, 0);
  assert.equal(somme(f.categories), somme(large.categories));
  // Les postes sous 3 % des dépenses sont dans « Autres ».
  const autres = f.categories.find((c) => c.id === 'autres-besoins');
  assert.ok(['b4', 'b5', 'b6'].every((id) => autres.regroupe.includes(id)));
  // L'épargne ne se divise pas vers Commun / Perso.
  assert.equal(f.liensCO.some((l) => l.de === 'ep'), false);
  assert.equal(somme(f.origines), somme(f.liensCO));
  // Disposition : pas de colonne des revenus, lignes lisibles, rien ne déborde.
  const d = R.dispositionSankey(f, { largeur: 358 });
  assert.equal(d.sansSources, true);
  assert.equal(d.noeuds.some((n) => n.col === 0), false);
  assert.ok(d.noeuds.filter((n) => n.col === 2).every((n) => n.slot >= 42));
  assert.ok(d.noeuds.every((n) => n.x >= 0 && n.x + n.w <= d.L));
});
