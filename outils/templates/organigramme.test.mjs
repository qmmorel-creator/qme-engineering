// Tests des règles métier de l'organigramme (templates/organigramme/regles.js et donnees.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dossier = new URL('../../templates/organigramme/', import.meta.url);
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('donnees.js', dossier), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('regles.js', dossier), 'utf8'), ctx);
const R = ctx.window.RGN;
const B = ctx.window.BASE;
const simple = (o) => JSON.parse(JSON.stringify(o));
// Les tableaux viennent du contexte vm (autre « realm ») : comparaison par valeur.
const eq = (a, b, m) => assert.deepEqual(simple(a), simple(b), m);

// Petite structure : A dirige B et C ; B dirige D ; E sans responsable ; une unité Direction et un service.
function petite() {
  return R.normaliserEtat({
    nom: 'Test', modele: 'entreprise',
    unites: [{ id: 'u1', nom: 'Direction', type: 'direction', responsable: 'a' }, { id: 'u2', nom: 'Commercial', type: 'service', parent: 'u1', couleur: 'rouge' }],
    personnes: [
      { id: 'a', nom: 'Anne Arnaud', poste: 'Directrice', unites: ['u1'] },
      { id: 'b', nom: 'Bruno Blanc', poste: 'Responsable commercial', manager: 'a', unites: ['u2'] },
      { id: 'c', nom: 'Chloé Carré', poste: 'Assistante', manager: 'a', unites: ['u1'], fonctionnels: ['b'] },
      { id: 'd', nom: '', poste: 'Commercial terrain', manager: 'b', unites: ['u2'], vacant: true, interimPar: 'b' },
      { id: 'e', nom: 'Eva Évrard', poste: 'Graphiste', unites: ['u2'], statut: 'prestataire' },
    ],
  }, B);
}

test('normalisation tolérante : liens vers des absents, soi-même, doublons et boucles d\'unités nettoyés', () => {
  const e = R.normaliserEtat({
    modele: 'inconnu',
    unites: [{ id: 'x', nom: 'X', parent: 'y' }, { id: 'y', nom: 'Y', parent: 'x' }, { id: 'x', nom: 'Doublon' }],
    personnes: [{ id: 'p', nom: 'P', manager: 'p', fonctionnels: ['p', 'zz'], unites: ['x', 'zz'], statut: 'pirate', temps: '250', interimPar: 'p', photo: 'http://exemple/photo.png' }],
  }, B);
  assert.equal(e.modele, 'entreprise');
  assert.equal(e.vocab.unite, 'service');
  const p = e.personnes[0];
  assert.equal(p.manager, null);
  eq(simple(p.fonctionnels), []);
  eq(simple(p.unites), ['x']);
  assert.equal(p.statut, 'salarie');
  assert.equal(p.temps, 100);
  assert.equal(p.interimPar, null);
  assert.equal(p.photo, '', 'seules les images en data URL sont gardées');
  assert.notEqual(e.unites[0].id, e.unites[2].id, 'identifiant en double remplacé');
  assert.ok(e.unites.some((u) => u.parent === null), 'la boucle entre unités est rompue');
  assert.equal(R.normaliserEtat(null, B).personnes.length, 0);
  assert.equal(R.normaliserEtat({ tutorielVu: true }, B).tutorielVu, true, 'tutorielVu survit à la normalisation');
});

test('rattacher refuse les boucles, supprimer fait remonter les subordonnés', () => {
  const e = petite();
  assert.match(R.rattacher(e, 'a', 'd'), /boucle/);
  assert.match(R.rattacher(e, 'b', 'b'), /boucle/);
  assert.equal(R.rattacher(e, 'e', 'c'), null);
  assert.equal(R.personne(e, 'e').manager, 'c');
  assert.equal(R.rattacher(e, 'c', 'b'), null);
  eq(simple(R.personne(e, 'c').fonctionnels), [], 'le lien fonctionnel vers le nouveau responsable disparaît');
  R.supprimerPersonne(e, 'b');
  assert.equal(R.personne(e, 'd').manager, 'a');
  assert.equal(R.personne(e, 'd').interimPar, null);
  assert.equal(R.personne(e, 'c').manager, 'a');
  eq(R.chaine(e, 'e').map((p) => p.id), ['c', 'a']);
});

test('supprimer une unité : ses sous-unités remontent, les personnes perdent ce rattachement', () => {
  const e = petite();
  R.supprimerUnite(e, 'u1');
  assert.equal(R.unite(e, 'u2').parent, null);
  eq(simple(R.personne(e, 'a').unites), []);
  eq(R.membres(e, 'u2').map((p) => p.id), ['b', 'd', 'e']);
});

test('alertes : poste vacant, personne et unité sans responsable, boucle hiérarchique', () => {
  const e = petite();
  const types = (x) => R.alertes(x).map((a) => `${a.type}:${a.personne || a.unite}`).sort();
  eq(types(e), ['rattache-par-defaut:e', 'unite-sans-responsable:u2', 'vacant:d']);
  // Sans unité, aucun rattachement par défaut possible : l'alerte « sans responsable » reste.
  const h = petite(); R.personne(h, 'e').unites = [];
  assert.ok(types(h).includes('sans-responsable:e'));
  // Une boucle (import abîmé) : A sous D, D sous B, B sous A.
  const f = petite();
  R.personne(f, 'a').manager = 'd';
  const al = R.alertes(f);
  eq(al.filter((a) => a.type === 'boucle').map((a) => a.personne).sort(), ['a', 'b', 'd']);
  assert.equal(al[0].gravite, 3, 'les boucles sont en tête');
  // Plusieurs têtes responsables d'unités de premier niveau : pas d'alerte.
  const g = petite();
  g.unites.push(R.normaliserUnite({ id: 'u3', nom: 'Studio', type: 'pole', responsable: 'e' }, B));
  assert.ok(!R.alertes(g).some((a) => a.type === 'sans-responsable'));
});

test('recherche et filtres : les trouvés et le chemin qui y mène', () => {
  const e = petite();
  assert.equal(R.filtrer(e, {}), null);
  const f = R.filtrer(e, { texte: 'commercial terrain' });
  eq([...f.trouves], ['d']);
  eq([...f.visibles].sort(), ['a', 'b', 'd']);
  eq([...R.filtrer(e, { texte: 'eVRARD' }).trouves], ['e'], 'sans accents ni casse');
  eq([...R.filtrer(e, { unite: 'u1' }).trouves].sort(), ['a', 'b', 'c', 'd', 'e'], 'une unité inclut ses sous-unités');
  eq([...R.filtrer(e, { vacants: true }).trouves], ['d']);
  eq([...R.filtrer(e, { statut: 'prestataire' }).trouves], ['e']);
});

const chevauchent = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function sansChevauchement(lay) {
  for (let i = 0; i < lay.noeuds.length; i++) for (let j = i + 1; j < lay.noeuds.length; j++) {
    assert.ok(!chevauchent(lay.noeuds[i], lay.noeuds[j]), `${lay.noeuds[i].id} et ${lay.noeuds[j].id} se chevauchent`);
  }
  for (const n of lay.noeuds) assert.ok(n.x >= 0 && n.y >= 0 && n.x + n.w <= lay.largeur + 0.01 && n.y + n.h <= lay.hauteur + 0.01, `${n.id} sort du cadre`);
}

test('dispositions : chaque personne placée une fois, sans chevauchement, dans le cadre', () => {
  const e = petite();
  for (const mode of ['verticale', 'horizontale', 'compacte', 'eventail']) {
    const lay = R.disposition(e, { mode });
    eq(lay.noeuds.map((n) => n.id).sort(), ['a', 'b', 'c', 'd', 'e'], mode);
    assert.equal(lay.liens.length, 4, mode); // dont le rattachement par défaut d'Eva au responsable de la Direction
    assert.equal(lay.liens.filter((l) => l.implicite).length, 1, mode);
    assert.equal(lay.fonctionnels.length, 1, mode);
    sansChevauchement(lay);
  }
  const v = R.disposition(e, { mode: 'verticale' });
  const pos = Object.fromEntries(v.noeuds.map((n) => [n.id, n]));
  assert.ok(pos.b.y > pos.a.y && pos.d.y > pos.b.y, 'verticale : de haut en bas');
  assert.equal(pos.a.x + pos.a.w / 2, (pos.b.x + pos.e.x) / 2 + pos.b.w / 2, 'le responsable est centré sur son équipe (Bruno, Chloé, Eva par défaut)');
  const h = R.disposition(e, { mode: 'horizontale' });
  const ph = Object.fromEntries(h.noeuds.map((n) => [n.id, n]));
  assert.ok(ph.b.x > ph.a.x, 'horizontale : de gauche à droite');
});

test('dispositions : plis, filtre, sous-ensemble et boucle hiérarchique', () => {
  const e = petite();
  eq(R.disposition(e, { plies: new Set(['b']) }).noeuds.map((n) => n.id).sort(), ['a', 'b', 'c', 'e']);
  const f = R.filtrer(e, { texte: 'terrain' });
  eq(R.disposition(e, { visibles: f.visibles }).noeuds.map((n) => n.id).sort(), ['a', 'b', 'd']);
  eq(R.disposition(e, { ids: ['b', 'd'] }).noeuds.map((n) => n.id).sort(), ['b', 'd']);
  const g = petite();
  R.personne(g, 'a').manager = 'd';
  const lay = R.disposition(g, { mode: 'verticale' });
  eq(lay.noeuds.map((n) => n.id).sort(), ['a', 'b', 'c', 'd', 'e'], 'personne n\'est perdu dans une boucle');
  sansChevauchement(lay);
});

test('exemples de la démo : liens résolus, PME de 35 postes, disposition compacte sans chevauchement', () => {
  for (const [cle, x] of Object.entries(B.exemples)) {
    const noms = new Set(x.personnes.map((p) => p[0]).filter(Boolean));
    const unites = new Set(x.unites.map((u) => u[0]));
    for (const [nom, , u, resp, statut, o] of x.personnes) {
      assert.ok(!resp || noms.has(resp), `${cle} : responsable ${resp} inconnu`);
      u.split('+').forEach((k) => assert.ok(unites.has(k), `${cle} : unité ${k} inconnue`));
      assert.ok(B.statuts.some((s) => s.id === statut), `${cle} : statut ${statut}`);
      (o.f || []).concat(o.i || []).forEach((n) => assert.ok(noms.has(n), `${cle} : ${n} inconnu`));
      assert.ok(nom || o.v, 'une ligne sans nom est un poste vacant');
    }
    for (const n of Object.values(x.responsables)) assert.ok(noms.has(n), `${cle} : responsable d'unité ${n} inconnu`);
  }
  assert.equal(B.exemples.pme.personnes.length, 35);
  for (const m of B.modeles) {
    assert.ok(m.postes.every(([, cle, rang]) => m.unites.some((u) => u[0] === cle) && (rang === null || rang < m.postes.length)), m.id);
    assert.ok(Object.entries(m.responsables).every(([cle, rang]) => m.unites.some((u) => u[0] === cle) && rang < m.postes.length), m.id);
  }
});

test('récits : unité et structure en une phrase, accords et contractions', () => {
  const e = petite();
  assert.equal(R.recitUnite(e, 'u2', B), 'Le service Commercial réunit 3 postes : 1 salarié, 1 prestataire et 1 poste à pourvoir. Il dépend de la Direction. Aucun responsable n\'est désigné.');
  assert.match(R.recitUnite(e, 'u1', B), /^La Direction, dirigée par Anne Arnaud \(Directrice\), réunit 5 postes .* Elle regroupe 1 service \(Commercial\)\.$/);
  e.unites.push(R.normaliserUnite({ id: 'u3', nom: 'Ventes', type: 'equipe', parent: 'u2' }, B));
  assert.match(R.recitUnite(e, 'u3', B), /dépend du service Commercial/);
  assert.equal(R.recitStructure(e, B), 'Test compte 4 personnes et 1 poste à pourvoir, réparties en 3 services, sous la responsabilité de Anne Arnaud (Directrice). On y trouve 3 salariés et 1 prestataire.');
  e.personnes.forEach((p) => { p.temps = 50; });
  assert.match(R.recitStructure(e, B), /Soit 2 équivalents temps plein\.$/);
});

test('coller une liste : responsables par nom ou poste, postes à pourvoir, unités créées, avertissements', () => {
  const e = R.normaliserEtat({ modele: 'association' }, B);
  const r = R.importer(e, [
    'Martine Lebrun;Présidente;;Bureau;élue',
    'Samia Aït;Trésorière;martine lebrun;Bureau;Élu',
    ';Secrétaire;Présidente;Bureau;élu',
    'Rémi Jacob;Compost;Samia Ait;Jardins',
    'Lina Benoît;Ateliers;Inconnu Total;Jardins;bénévole',
    'Hugo;Ateliers;;Jardins;pirate',
  ].join('\n'), B);
  assert.equal(r.ajoutees, 6);
  assert.equal(r.unitesCreees, 2);
  assert.equal(e.unites[0].type, 'commission', 'type d\'unité par défaut du modèle');
  const par = (n) => e.personnes.find((p) => p.nom === n || p.poste === n);
  assert.equal(par('Samia Aït').manager, par('Martine Lebrun').id);
  assert.equal(par('Secrétaire').vacant, true);
  assert.equal(par('Secrétaire').manager, par('Martine Lebrun').id, 'responsable trouvé par son poste');
  assert.equal(par('Rémi Jacob').manager, par('Samia Aït').id, 'nom sans accent reconnu');
  assert.equal(par('Martine Lebrun').statut, 'elu');
  assert.equal(par('Lina Benoît').manager, null);
  assert.equal(r.avertissements.length, 2);
  assert.match(r.avertissements.join(' '), /Inconnu Total/);
  assert.match(r.avertissements.join(' '), /pirate/);
});

test('CSV : export puis import avec en-tête redonnent la même structure', () => {
  const e = petite();
  const csv = R.versCsv(e, B);
  assert.equal(csv.split('\n')[0], 'Nom;Poste;Responsable;Unités;Statut;Temps (%);E-mail;Téléphone;Poste vacant;Intérim par;Responsables fonctionnels;Note');
  const f = R.normaliserEtat({}, B);
  const r = R.importer(f, csv, B);
  assert.equal(r.ajoutees, 5);
  eq(r.avertissements, []);
  const sig = (x) => x.personnes.map((p) => [p.nom || p.poste, R.personne(x, p.manager)?.poste || '', p.unites.map((u) => R.unite(x, u).nom).join('+'), p.statut, p.vacant, R.personne(x, p.interimPar)?.nom || '', p.fonctionnels.map((id) => R.personne(x, id).nom).join('+')].join('|')).sort();
  eq(sig(f), sig(e));
  assert.equal(R.lireTableau('"Dupont; fils";"Gérant ""senior""";x')[0][1], 'Gérant "senior"');
});

test('sorties : SVG échappé et complet, instantané de partage sans photo ni note', () => {
  const e = petite();
  R.personne(e, 'a').nom = 'Anne <script>';
  R.personne(e, 'a').photo = 'data:image/jpeg;base64,AAAA';
  R.personne(e, 'a').note = 'confidentiel';
  R.personne(e, 'a').email = 'anne@exemple.fr';
  const svg = R.svgOrganigramme(e, R.disposition(e, {}), B, { titre: 'Test & co' });
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('Test &amp; co'));
  assert.ok(svg.includes('Commercial terrain') && svg.includes('Bruno Blanc'));
  const i = R.instantane(e);
  assert.equal(i.personnes[0].photo, '');
  assert.equal(i.personnes[0].note, '');
  assert.equal(i.personnes[0].email, '');
  assert.equal(R.instantane(e, { contacts: true }).personnes[0].email, 'anne@exemple.fr');
  assert.equal(R.initiales('jean-marc tessier'), 'JT');
  assert.equal(R.initiales(''), '?');
});

test('aucun texte tronqué : les cartes s\'élargissent puis passent à la ligne, le SVG reprend chaque mot', () => {
  const e = petite();
  const base = R.tailleCartes(e);
  assert.ok(base.w >= 232 && base.w <= 320);
  R.personne(e, 'b').poste = 'Responsable du développement commercial grands comptes et partenariats internationaux';
  R.personne(e, 'c').nom = 'Marie-Bérénice de La Rochefoucauld-Montbazon';
  const t = R.tailleCartes(e);
  assert.ok(t.w > base.w || t.h > base.h, 'la carte grandit');
  const svg = R.svgOrganigramme(e, R.disposition(e, {}), B);
  for (const mot of 'Responsable du développement commercial grands comptes et partenariats internationaux'.split(' ')) assert.ok(svg.includes(mot), mot);
  assert.ok(!svg.includes('…'), 'aucune ellipse');
  for (const l of R.lignes('Un texte assez long pour tenir sur plusieurs lignes', 80, 7)) assert.ok(l.length <= Math.floor(80 / 7));
});

test('sans rattachement : seuls les isolés sans unité de référence, sans équipe ni rôle de tête', () => {
  const e = petite();
  eq(R.isoles(e).map((p) => p.id), [], 'Eva est rattachée par défaut au responsable de son unité');
  R.personne(e, 'e').unites = [];
  eq(R.isoles(e).map((p) => p.id), ['e']);
  assert.match(R.alertes(e).find((a) => a.personne === 'e').texte, /Sans rattachement/);
  R.personne(e, 'c').manager = 'e'; // e encadre désormais quelqu'un : ce n'est plus une personne isolée
  eq(R.isoles(e).map((p) => p.id), []);
  const f = R.normaliserEtat({ personnes: [{ id: 'x', nom: 'X' }, { id: 'y', nom: 'Y', manager: 'x' }, { id: 'z', nom: 'Z' }] }, B);
  eq([...R.tetes(f)], ['x'], 'sans unité, la tête est la racine qui encadre le plus');
  eq(R.isoles(f).map((p) => p.id), ['z']);
});

test('rattachement par défaut : responsable de l\'unité, sinon de l\'unité mère, jamais en boucle ; lot sans responsable admis', () => {
  const e = petite();
  // Eva (Commercial, sans responsable d'unité) remonte à la Direction, dirigée par Anne.
  eq([...R.rattachementsParDefaut(e)], [['e', { manager: 'a', unite: 'u1' }]]);
  R.unite(e, 'u2').responsable = 'b';
  eq(R.rattachementsParDefaut(e).get('e'), { manager: 'b', unite: 'u2' }, 'responsable de son unité en priorité');
  eq(R.managersEffectifs(e).get('e'), 'b');
  eq(R.chaine(e, 'e', R.managersEffectifs(e)).map((p) => p.id), ['b', 'a']);
  assert.equal(R.personne(e, 'e').manager, null, 'rien n\'est enregistré');
  // Garde-fou : X dirige l'unité de Y et Y celle de X, sans responsable explicite : un seul rattachement, pas de boucle.
  const f = R.normaliserEtat({ unites: [{ id: 'ux', nom: 'UX', responsable: 'y' }, { id: 'uy', nom: 'UY', responsable: 'x' }], personnes: [{ id: 'x', nom: 'X', unites: ['ux'] }, { id: 'y', nom: 'Y', unites: ['uy'] }] }, B);
  assert.equal(R.rattachementsParDefaut(f).size, 1);
  eq(R.disposition(f, {}).noeuds.map((n) => n.id).sort(), ['x', 'y']);
  // Un lot sans responsable : ni alerte, ni phrase « aucun responsable » dans son récit.
  const g = petite();
  g.unites.push(R.normaliserUnite({ id: 'l1', nom: 'Lot 1', type: 'lot', parent: 'u1' }, B));
  assert.ok(!R.alertes(g).some((a) => a.unite === 'l1'));
  assert.ok(!/Aucun responsable/.test(R.recitUnite(g, 'l1', B)));
});

test('éventail (façon Nexora) : tête dans une orbe à gauche, une colonne par niveau, courbes, plis respectés', () => {
  const e = petite();
  const lay = R.disposition(e, { mode: 'eventail', visibles: new Set(['a', 'b', 'c', 'd']) });
  const pos = Object.fromEntries(lay.noeuds.map((n) => [n.id, n]));
  assert.equal(lay.orbe, 'a');
  assert.ok(pos.a.orbe && pos.a.w === pos.a.h, 'la tête est une orbe ronde');
  assert.ok(pos.a.x < pos.b.x && pos.b.x === pos.c.x && pos.d.x > pos.b.x, 'une colonne par niveau, de gauche à droite');
  assert.ok(Math.abs(pos.a.y + pos.a.h / 2 - (pos.b.y + pos.c.y + pos.b.h) / 2) < 0.01, 'la tête est centrée sur son équipe');
  assert.ok(lay.liens.every((l) => l.courbe && /^M[\d.]+ [\d.]+ C/.test(l.d)), 'courbes de Bézier');
  sansChevauchement(lay);
  eq(R.disposition(e, { mode: 'eventail', plies: new Set(['b']) }).noeuds.map((n) => n.id).sort(), ['a', 'b', 'c', 'e']);
  const svg = R.svgOrganigramme(e, lay, B, { titre: 'Test' });
  assert.ok(svg.includes('<circle') && svg.includes('Anne Arnaud'));
});

test('compte : plusieurs organigrammes, ancien format repris comme premier organigramme', () => {
  const ancien = { nom: 'Ancien', personnes: [{ id: 'x', nom: 'X' }], tutorielVu: true, majLe: '2026-11-30T10:00:00Z' };
  const c = R.normaliserCompte(ancien, B);
  assert.equal(c.organigrammes.length, 1);
  assert.equal(c.organigrammes[0].nom, 'Ancien');
  assert.equal(c.actif, c.organigrammes[0].id);
  assert.equal(c.tutorielVu, true, 'le guide déjà vu le reste');
  assert.equal(c.style, 'encadree', 'rendu des cases par défaut : Encadrée');
  assert.equal(R.normaliserCompte({ organigrammes: [], style: 'blocs' }, B).style, 'blocs');
  assert.equal(R.normaliserCompte({ organigrammes: [], style: 'officielle' }, B).style, 'encadree', 'rendu retiré : retour à Encadrée');
  assert.equal(c.majLe, '2026-11-30T10:00:00Z', 'la version du serveur est gardée (conflits)');
  assert.equal(c.organigrammes[0].majLe, undefined);
  const d = R.normaliserCompte({ organigrammes: [{ id: 'o1', nom: 'A' }, { id: 'o1', nom: 'B' }], actif: 'o1' }, B);
  assert.equal(d.organigrammes.length, 2);
  assert.notEqual(d.organigrammes[0].id, d.organigrammes[1].id, 'identifiants en double séparés');
  assert.equal(d.actif, 'o1');
  const e2 = R.normaliserCompte({ organigrammes: [{ id: 'z', nom: 'A' }], actif: 'inconnu' }, B);
  assert.equal(e2.actif, 'z', 'organigramme actif inconnu : le premier');
  eq(R.normaliserCompte(null, B).organigrammes, []);
});

test('blocs de lots : chaque lot est un bloc titré, même sans responsable, ses personnes rangées dessous', () => {
  const e = R.normaliserEtat({
    nom: 'Projet', modele: 'projet',
    unites: [
      { id: 'eq', nom: 'Équipe projet', type: 'equipe', responsable: 'q' },
      { id: 'h', nom: 'Hydraulique', type: 'lot', parent: 'eq', responsable: 'a', couleur: 'bleu' },
      { id: 'g', nom: 'Géotechnique et GC', type: 'lot', parent: 'eq', couleur: 'orange' },
      { id: 'v', nom: 'Environnement', type: 'lot', parent: 'eq', couleur: 'vert' },
    ],
    personnes: [
      { id: 'q', nom: 'Quentin', unites: ['eq'] },
      { id: 'c', nom: 'Coralie', unites: ['eq'], manager: 'q' },
      { id: 'a', nom: 'Axelle', unites: ['h'] },
      { id: 'd', nom: 'Damien', unites: ['h'] },
      { id: 'r', nom: 'Romain', unites: ['g'] },
      { id: 'm', nom: 'Mathieu', unites: ['g'], manager: 'q' },
    ],
  }, B);
  const mgr = R.managersEffectifs(e);
  assert.equal(mgr.get('a'), 'lot:h', 'la responsable du lot est en tête de son bloc');
  assert.equal(mgr.get('d'), 'a', 'un membre sans supérieur va sous la responsable du lot');
  assert.equal(mgr.get('r'), 'lot:g', 'lot sans responsable : directement dans le bloc');
  assert.equal(mgr.get('m'), 'lot:g', 'supérieur hors du lot : la personne reste rangée dans son lot');
  assert.equal(mgr.get('lot:h'), 'q', 'le bloc se place sous le responsable de l\'unité mère');
  assert.equal(mgr.get('lot:g'), 'q');
  eq(R.chaine(e, 'd', mgr).map((p) => p.id), ['a', 'q'], 'la chaîne traverse le bloc sans le compter');
  eq(R.descendants(e, 'q', mgr).map((p) => p.id).sort(), ['a', 'c', 'd', 'm', 'r']);
  assert.equal(R.isoles(e).length, 0);
  for (const mode of ['horizontale', 'compacte', 'eventail']) {
    const lay = R.disposition(e, { mode });
    const blocs = lay.noeuds.filter((n) => n.bloc).map((n) => n.bloc).sort();
    eq(blocs, ['g', 'h', 'v'], `${mode} : un bloc par lot, le lot vide compris`);
    sansChevauchement(lay);
    const cadre = lay.cadres.find((k) => k.unite === 'g');
    const dans = (id) => { const n = lay.noeuds.find((k) => k.id === id); return n.x >= cadre.x && n.y >= cadre.y && n.x + n.w <= cadre.x + cadre.w && n.y + n.h <= cadre.y + cadre.h; };
    assert.ok(dans('lot:g') && dans('r') && dans('m'), `${mode} : le cadre du lot entoure ses personnes`);
    assert.ok(!dans('c') && !dans('a'), `${mode} : et seulement elles`);
  }
  const lay = R.disposition(e, { mode: 'eventail' });
  assert.equal(lay.orbe, 'q', 'l\'orbe reste une personne');
  // Filtre : le bloc ne s'affiche que s'il contient une personne visible.
  eq(R.disposition(e, { mode: 'horizontale', visibles: new Set(['q', 'r']) }).noeuds.map((n) => n.id).sort(), ['lot:g', 'q', 'r']);
  const svg = R.svgOrganigramme(e, lay, B, { titre: 'Projet' });
  assert.ok(svg.includes('GÉOTECHNIQUE ET GC') && svg.includes('Sans responsable de lot') && svg.includes('Responsable : Axelle'));
  // Alertes : la responsable de son lot n'est pas signalée ; un membre rangé dans un lot sans responsable l'est (info).
  const al = R.alertes(e);
  assert.ok(!al.some((x) => x.personne === 'a'));
  assert.ok(al.some((x) => x.personne === 'r' && x.gravite === 1 && /bloc du lot Géotechnique/.test(x.texte)));
  // Garde-fou : deux lots qui se désignent mutuellement par leurs responsables ne bouclent pas.
  const f = R.normaliserEtat({ unites: [{ id: 'l1', nom: 'L1', type: 'lot', responsable: 'y' }, { id: 'l2', nom: 'L2', type: 'lot', responsable: 'x' }], personnes: [{ id: 'x', nom: 'X', unites: ['l1'] }, { id: 'y', nom: 'Y', unites: ['l2'] }] }, B);
  const lf = R.disposition(f, { mode: 'horizontale' });
  eq(lf.noeuds.map((n) => n.id).sort(), ['lot:l1', 'lot:l2', 'x', 'y']);
});

test('exports : chaque lot devient un panneau (bandeau puis une ligne par personne), sans carte par personne', () => {
  const e = R.normaliserEtat({
    nom: 'Projet', modele: 'projet',
    unites: [{ id: 'eq', nom: 'Équipe projet', type: 'equipe', responsable: 'q' }, { id: 'h', nom: 'Hydraulique', type: 'lot', parent: 'eq', responsable: 'a' }, { id: 'g', nom: 'Géotechnique', type: 'lot', parent: 'eq' }],
    personnes: [{ id: 'q', nom: 'Quentin', unites: ['eq'] }, { id: 'a', nom: 'Axelle', unites: ['h'] }, { id: 'd', nom: 'Damien', poste: 'Hydrologue', unites: ['h'] }, { id: 'r', nom: 'Romain', unites: ['g'] }, { id: 'm', nom: 'Mathieu', unites: ['g'] }],
  }, B);
  for (const mode of ['compacte', 'verticale', 'horizontale', 'eventail']) {
    const lay = R.disposition(e, { mode, panneaux: true });
    eq(lay.noeuds.map((n) => n.id).sort(), ['lot:g', 'lot:h', 'q'], `${mode} : une carte hors lots, un panneau par lot`);
    sansChevauchement(lay);
    const h = lay.noeuds.find((n) => n.id === 'lot:h');
    eq(h.panneau.rangs.map((r) => [r.id, r.niv]), [['a', 0], ['d', 1]], `${mode} : hiérarchie interne en retrait`);
    assert.equal(h.h, h.panneau.h);
    assert.equal(lay.cadres.length, 0);
  }
  const svg = R.svgOrganigramme(e, R.disposition(e, { mode: 'compacte', panneaux: true }), B, { titre: 'Projet' });
  assert.ok(svg.includes('HYDRAULIQUE') && svg.includes('Damien') && svg.includes('Hydrologue') && svg.includes('Sans responsable de lot'));
});
