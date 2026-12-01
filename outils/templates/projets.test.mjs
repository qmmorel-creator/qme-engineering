// Tests des règles métier du gestionnaire de projets complet (templates/projets/regles.js et donnees.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dossier = new URL('../../templates/projets/', import.meta.url);
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('donnees.js', dossier), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('regles.js', dossier), 'utf8'), ctx);
const R = ctx.window.PJT;
const B = ctx.window.BASE;
const AUJ = '2026-12-01';
const simple = (o) => JSON.parse(JSON.stringify(o));
const etat = (d = {}) => R.normaliserEtat({ projets: [{ id: 'p1', nom: 'Salon', phases: [{ id: 'ph1', nom: 'Préparation' }] }, { id: 'p2', nom: 'Site web' }], personnes: [{ id: 'a', nom: 'Alice' }, { id: 'b', nom: 'Bruno' }], ...d }, AUJ, B);

test('état vide : statuts par défaut, un statut clos, aucune donnée', () => {
  const e = R.normaliserEtat(null, AUJ, B);
  assert.deepEqual(simple(e.statuts.map((s) => s.nom)), ['À faire', 'En cours', 'En attente', 'Terminé']);
  assert.equal(R.statutClos(e), 'termine');
  assert.equal(e.projets.length, 0);
  assert.equal(e.tutorielVu, false);
});

test('normalisation : tâche orpheline retirée, responsable inconnu effacé, échéance avant le début corrigée, sous-tâche de sous-tâche ramenée', () => {
  const e = etat({ taches: [
    { id: 't1', projet: 'p1', titre: 'A', responsable: 'zz', debut: '2026-12-10', echeance: '2026-12-05' },
    { id: 't2', projet: 'inconnu', titre: 'B' },
    { id: 't3', projet: 'p1', parent: 't1', titre: 'C' },
    { id: 't4', projet: 'p1', parent: 't3', titre: 'D' },
    { id: 't5', projet: 'p2', parent: 't1', titre: 'E' },
  ] });
  assert.equal(e.taches.length, 4);
  const t1 = e.taches.find((t) => t.id === 't1');
  assert.equal(t1.responsable, '');
  assert.equal(t1.echeance, '2026-12-10');
  assert.equal(e.taches.find((t) => t.id === 't3').parent, 't1');
  assert.equal(e.taches.find((t) => t.id === 't4').parent, '');
  assert.equal(e.taches.find((t) => t.id === 't5').parent, '');
});

test('terminer et rouvrir : la date de fin suit le statut', () => {
  const e = etat({ taches: [{ id: 't1', projet: 'p1', titre: 'A' }] });
  const t = e.taches[0];
  R.terminer(e, t, AUJ, 1);
  assert.equal(t.statut, 'termine'); assert.equal(t.faitLe, AUJ); assert.equal(t.maj, 1);
  R.rouvrir(e, t, AUJ, 2);
  assert.equal(t.statut, 'a-faire'); assert.equal(t.faitLe, '');
});

test('+1 semaine : début et échéance décalés ensemble ; sans date, échéance dans 7 jours', () => {
  const t = { debut: '2026-12-01', echeance: '2026-12-04' };
  R.decaler(t, 7, AUJ, 1);
  assert.deepEqual([t.debut, t.echeance], ['2026-12-08', '2026-12-11']);
  const u = { debut: '', echeance: '' };
  R.decaler(u, 7, AUJ, 1);
  assert.equal(u.echeance, '2026-12-08');
});

test('échéances : retard, aujourd\'hui, bientôt, ok ; rien pour une tâche close', () => {
  const e = etat({ taches: [
    { id: 'r', projet: 'p1', echeance: '2026-11-30' }, { id: 'j', projet: 'p1', echeance: AUJ },
    { id: 'b', projet: 'p1', echeance: '2026-12-04' }, { id: 'o', projet: 'p1', echeance: '2026-12-05' },
    { id: 'c', projet: 'p1', echeance: '2026-11-01', statut: 'termine' },
  ] });
  const ee = (id) => R.etatEcheance(e, e.taches.find((t) => t.id === id), AUJ);
  assert.deepEqual(['r', 'j', 'b', 'o', 'c'].map(ee), ['retard', 'aujourdhui', 'bientot', 'ok', '']);
});

test('avancement : pondéré par la charge, sous-tâches et check-list comptées, jalons exclus', () => {
  const e = etat({ taches: [
    { id: 'a', projet: 'p1', charge: 3, statut: 'termine' },
    { id: 'b', projet: 'p1', charge: 1 },
    { id: 'm', projet: 'p1', jalon: true },
    { id: 'c', projet: 'p1', checklist: [{ texte: 'x', fait: true }, { texte: 'y', fait: false }] },
    { id: 'p', projet: 'p1' }, { id: 'p-1', projet: 'p1', parent: 'p', statut: 'termine' }, { id: 'p-2', projet: 'p1', parent: 'p' },
  ] });
  // feuilles : a (3, fait), b (1, 0), c (1, 0,5), p-1 (1, 1), p-2 (1, 0) → (3 + 0,5 + 1) / 7
  assert.equal(R.avancementProjet(e, 'p1').toFixed(4), (4.5 / 7).toFixed(4));
  assert.equal(R.avancementTache(e, e.taches.find((t) => t.id === 'p')), 0.5);
  assert.equal(R.avancementProjet(e, 'p2'), 0);
});

test('résumé et santé d\'un projet', () => {
  const e = etat({ taches: [
    { id: 'a', projet: 'p1', echeance: '2026-11-28' }, { id: 'b', projet: 'p1', echeance: '2026-12-10', jalon: true },
    { id: 'c', projet: 'p2', echeance: '2026-12-02' },
  ] });
  const r = R.resumeProjet(e, 'p1', AUJ);
  assert.equal(r.retard, 1); assert.equal(r.prochainJalon.id, 'b'); assert.equal(r.finPrevue, '2026-12-10');
  assert.equal(R.santeProjet(e, e.projets[0], AUJ), 'retard');
  assert.equal(R.santeProjet(e, e.projets[1], AUJ), 'vigilance');
  e.projets[1].fin = '2026-12-01';
  assert.equal(R.santeProjet(e, e.projets[1], AUJ), 'retard');
});

test('mes tâches : groupes, personne, projets archivés et tâches parentes exclus', () => {
  const e = etat({ taches: [
    { id: 'r', projet: 'p1', responsable: 'a', echeance: '2026-11-20' },
    { id: 'j', projet: 'p1', responsable: 'a', echeance: AUJ },
    { id: 's', projet: 'p1', responsable: 'a', echeance: '2026-12-06', priorite: 'urgente' },
    { id: 's2', projet: 'p1', responsable: 'a', echeance: '2026-12-03' },
    { id: 'e', projet: 'p1', responsable: 'a', statut: 'en-cours' },
    { id: 'x', projet: 'p1', responsable: 'b', echeance: AUJ },
    { id: 'z', projet: 'p2', responsable: 'a', echeance: AUJ },
    { id: 'par', projet: 'p1', responsable: 'a', echeance: AUJ }, { id: 'f', projet: 'p1', parent: 'par', responsable: 'b' },
  ] });
  e.projets[1].archive = true;
  const g = R.mesTaches(e, 'a', AUJ);
  assert.deepEqual(simple([g.retard, g.aujourdhui, g.semaine, g.enCours].map((l) => l.map((t) => t.id))), [['r'], ['j'], ['s', 's2'], ['e']]);
  assert.equal(R.mesTaches(e, '', AUJ).aujourdhui.length, 2);
});

test('filtres : projet, personne sans responsable, étiquette, retard, terminées masquées', () => {
  const e = etat({ taches: [
    { id: 'a', projet: 'p1', responsable: 'a', etiquettes: ['Client'], echeance: '2026-11-01' },
    { id: 'b', projet: 'p1', statut: 'termine' },
    { id: 'c', projet: 'p2' },
  ] });
  const ids = (f) => R.tachesFiltrees(e, f, AUJ).map((t) => t.id).sort();
  assert.deepEqual(ids({ projet: 'p1' }), ['a', 'b']);
  assert.deepEqual(ids({ personne: 'personne' }), ['b', 'c']);
  assert.deepEqual(ids({ etiquette: 'Client' }), ['a']);
  assert.deepEqual(ids({ echeance: 'retard' }), ['a']);
  assert.deepEqual(ids({ masquerClos: true }), ['a', 'c']);
});

test('Kanban : déplacement entre colonnes et ordre conservé', () => {
  const e = etat({ taches: [{ id: 'a', projet: 'p1', ordre: 0 }, { id: 'b', projet: 'p1', ordre: 1 }, { id: 'c', projet: 'p1', statut: 'en-cours', ordre: 0 }] });
  R.deplacerKanban(e, 'a', 'en-cours', 'c', AUJ, 5);
  const col = R.colonnesKanban(e, e.taches).find((k) => k.statut.id === 'en-cours').taches.map((t) => t.id);
  assert.deepEqual(col, ['a', 'c']);
  R.deplacerKanban(e, 'a', 'termine', null, AUJ, 6);
  assert.equal(e.taches.find((t) => t.id === 'a').faitLe, AUJ);
});

test('nouvelle sous-tâche : hérite du projet, de la phase et du responsable ; un seul niveau', () => {
  const e = etat({ taches: [{ id: 'p', projet: 'p1', phase: 'ph1', responsable: 'b' }] });
  const s = R.nouvelleTache(e, { titre: 'Sous', parent: 'p' }, AUJ, 1);
  assert.deepEqual([s.projet, s.phase, s.responsable, s.parent], ['p1', 'ph1', 'b', 'p']);
  const s2 = R.nouvelleTache(e, { titre: 'Sous-sous', parent: s.id, projet: 'p1' }, AUJ, 1);
  assert.equal(s2.parent, '');
});

test('recherche : projets, tâches (titre, note, check-list) et personnes, sans accents', () => {
  const e = etat({ taches: [{ id: 'a', projet: 'p1', titre: 'Réserver le stand' }, { id: 'b', projet: 'p1', titre: 'Badges', note: 'stand B12' }] });
  const r = R.rechercher(e, 'STAND');
  assert.deepEqual(simple(r.map((x) => x.id)), ['a', 'b']);
  assert.equal(R.rechercher(e, 'alic')[0].type, 'personne');
  assert.equal(R.rechercher(e, 's').length, 0);
});

test('suppressions : sous-tâches emportées, responsables effacés, pierres tombales posées', () => {
  const e = etat({ taches: [{ id: 'p', projet: 'p1', responsable: 'a' }, { id: 'f', projet: 'p1', parent: 'p' }, { id: 'g', projet: 'p2' }] });
  assert.equal(R.supprimerTache(e, 'p', 9), 2);
  assert.deepEqual(Object.keys(e.supprimes).sort(), ['f', 'p']);
  R.supprimerPersonne(e, 'a', 9);
  assert.equal(R.supprimerProjet(e, 'p2', 9), 1);
  assert.equal(e.taches.length, 0);
});

test('fusion entre appareils : la modification la plus récente gagne, entité par entité', () => {
  const base = etat({ taches: [{ id: 'a', projet: 'p1', titre: 'A', maj: 1 }, { id: 'b', projet: 'p1', titre: 'B', maj: 1 }] });
  const local = structuredClone(base); const serveur = structuredClone(base);
  local.taches[0].titre = 'A local'; local.taches[0].maj = 5;
  serveur.taches[1].titre = 'B serveur'; serveur.taches[1].maj = 6;
  local.taches.push(R.normaliserTache({ id: 'n', projet: 'p1', titre: 'Nouvelle', maj: 7 }, local));
  R.supprimerTache(serveur, 'a', 3); // supprimée avant la modification locale : la modification gagne
  const f = R.fusionner(local, serveur);
  assert.deepEqual(simple(f.taches.map((t) => t.titre).sort()), ['A local', 'B serveur', 'Nouvelle']);
  const s2 = structuredClone(serveur); delete s2.supprimes.a; R.supprimerTache(s2, 'a', 10);
  assert.ok(!R.fusionner(local, s2).taches.some((t) => t.id === 'a'));
  // Projet supprimé d'un côté : ses tâches disparaissent aussi.
  const s3 = structuredClone(base); R.supprimerProjet(s3, 'p1', 10);
  assert.equal(R.fusionner(local, s3).taches.length, 0);
});

test('fusion : réglages de la version la plus récente, guide vu conservé', () => {
  const a = etat(); const b = etat();
  a.etiquettes = ['X']; a.majReglages = 2; b.etiquettes = ['Y']; b.majReglages = 1; b.tutorielVu = true;
  const f = R.fusionner(a, b);
  assert.deepEqual(simple(f.etiquettes), ['X']);
  assert.equal(f.tutorielVu, true);
});

test('export CSV : en-tête, sous-tâche nommée, point-virgule échappé', () => {
  const e = etat({ taches: [{ id: 'p', projet: 'p1', titre: 'Parent' }, { id: 'f', projet: 'p1', parent: 'p', titre: 'A;B', responsable: 'a' }] });
  const l = R.versCsv(e).split('\n');
  assert.match(l[0], /^Projet;Phase;Lot;Tâche/);
  assert.ok(l.some((x) => x.includes('"A;B";Parent') && x.includes('Alice')));
});

// ---------- Lot 2 : équipe, organigramme, budget ----------
// Le moteur de l'Organigramme QME est chargé tel quel, comme dans le navigateur.
const ctxOrg = { window: {} };
vm.createContext(ctxOrg);
vm.runInContext(readFileSync(new URL('../../templates/organigramme/regles.js', import.meta.url), 'utf8'), ctxOrg);
const RGN = ctxOrg.window.RGN;

const etat2 = (d = {}) => R.normaliserEtat({
  personnes: [{ id: 'chef', nom: 'Claire', cout: 50 }, { id: 'h', nom: 'Hugo', cout: 40, capacite: 35 }, { id: 's', nom: 'Sarah' }, { id: 'l', nom: 'Lucas' }],
  projets: [{ id: 'p1', nom: 'Salon', responsable: 'chef', debut: '2026-11-01', fin: '2026-12-31', phases: [{ id: 'ph1', nom: 'Préparation' }], lots: [{ id: 'L1', nom: 'Stand', responsable: 'h' }], membres: [{ personne: 'l', role: 'Menuisier', lot: 'L1' }], budget: 10000 }],
  taches: [
    { id: 't1', projet: 'p1', titre: 'Plans', responsable: 'h', lot: 'L1', phase: 'ph1', charge: 10, debut: '2026-12-01', echeance: '2026-12-10' },
    { id: 't2', projet: 'p1', titre: 'Affiches', responsable: 's', charge: 4, echeance: '2026-11-20' },
  ],
  postes: [{ id: 'po1', projet: 'p1', nom: 'Mobilier', categorie: 'Matériel et fournitures', phase: 'ph1', lot: 'L1', prevu: 5000 }, { id: 'po2', projet: 'p1', nom: 'Impression', categorie: 'Communication', prevu: 1000 }],
  depenses: [
    { id: 'd1', projet: 'p1', poste: 'po1', libelle: 'Comptoir', montant: 3000, statut: 'payee', date: '2026-11-10', dateFacture: '2026-11-12' },
    { id: 'd2', projet: 'p1', poste: 'po1', libelle: 'Écran', montant: 2500, statut: 'engagee', date: '2026-11-25' },
    { id: 'd3', projet: 'p1', poste: 'po2', libelle: 'Flyers', montant: 920, statut: 'facturee', date: '2026-11-15', dateFacture: '2026-11-18' },
    { id: 'd4', projet: 'p1', poste: '', libelle: 'Badges', montant: 80, statut: 'payee', date: '2026-11-05' },
    { id: 'd5', projet: 'zz', libelle: 'Orpheline', montant: 10 },
  ],
  ...d,
}, AUJ, B);

test('normalisation lot 2 : lots, membres, postes et dépenses gardés ; orphelins et références inconnues retirés', () => {
  const e = etat2({ equipes: [{ id: 'q', nom: 'Atelier', responsable: 'inconnu' }] });
  assert.equal(e.projets[0].lots.length, 1);
  assert.equal(e.projets[0].membres.length, 1);
  assert.equal(e.depenses.length, 4);
  assert.equal(e.equipes[0].responsable, '');
  assert.equal(e.seuilBudget, 90);
  assert.ok(e.categoriesBudget.includes('Sous-traitance'));
  const f = etat2({ taches: [{ id: 'x', projet: 'p1', titre: 'X', lot: 'inconnu' }] });
  assert.equal(f.taches[0].lot, '');
});

test('membres effectifs : déclarés, chef de projet, responsables de lot et de tâches, sans doublon', () => {
  const m = R.membresProjet(etat2(), 'p1');
  assert.deepEqual(simple(m.map((x) => [x.personne, x.role, x.lot])), [['l', 'Menuisier', 'L1'], ['chef', 'Chef de projet', ''], ['h', 'Responsable de lot', 'L1'], ['s', 'Membre de l\'équipe', '']]);
});

test('rattachement de membre : boucle refusée, sous-tâche héritant du lot', () => {
  const e = etat2();
  assert.ok(R.definirMembre(e, 'p1', { personne: 's', role: 'Graphiste', rattache: 'l' }));
  assert.equal(R.definirMembre(e, 'p1', { personne: 'l', role: 'Menuisier', rattache: 's' }), false);
  const st = R.nouvelleTache(e, { titre: 'Sous', parent: 't1' }, AUJ);
  assert.equal(st.lot, 'L1');
  assert.ok(R.retirerMembre(e, 'p1', 's'));
  assert.equal(e.projets[0].membres.find((x) => x.personne === 'l').rattache, '');
});

test('charge : heures restantes réparties sur 4 semaines, tâche échue comptée en entier, capacité', () => {
  const e = etat2();
  const h = R.chargePersonne(e, 'h', { auj: AUJ });
  assert.equal(h.ouvertes, 1);
  assert.equal(h.periode, 10);
  assert.equal(h.capacite, 140);
  const s = R.chargePersonne(e, 's', { auj: AUJ });
  assert.equal(s.retard, 1);
  assert.equal(s.periode, 4);
});

test('organigramme du projet par le moteur de l\'Organigramme : lot en bloc sous le chef, membres sous le responsable du lot', () => {
  const e = etat2();
  const O = RGN.normaliserEtat(R.donneesOrganigramme(e, 'p1'), B.org);
  const mgr = RGN.managersEffectifs(O);
  assert.equal(mgr.get('h'), 'lot:L1');
  assert.equal(mgr.get('lot:L1'), 'chef');
  assert.equal(mgr.get('l'), 'h');
  assert.equal(mgr.get('s'), 'chef');
  assert.equal(RGN.hierarchie(O).blocs.length, 1);
  for (const mode of ['horizontale', 'compacte', 'eventail', 'verticale']) {
    const lay = RGN.disposition(O, { mode });
    assert.equal(lay.noeuds.filter((n) => !n.bloc).length, 4, mode);
  }
  const svg = RGN.svgOrganigramme(O, RGN.disposition(O, { mode: 'compacte', panneaux: true, extraH: 12 }), B.org, { titre: 'Salon' });
  assert.match(svg, /^<svg[^>]*viewBox="0 0 [\d.]+ [\d.]+"/);
  assert.ok(svg.includes('STAND'));
  const org = RGN.normaliserEtat(R.donneesOrganigramme(etat2({ personnes: [{ id: 'a', nom: 'A' }, { id: 'b', nom: 'B', manager: 'a', equipe: 'q' }], equipes: [{ id: 'q', nom: 'Atelier', responsable: 'a' }] }), 'organisation'), B.org);
  assert.equal(RGN.managersEffectifs(org).get('b'), 'a');
});

test('budget : prévu, engagé, réel, payé, écart, dépassement par poste et hors poste', () => {
  const e = etat2();
  const s = R.syntheseBudget(e, 'p1');
  const mob = s.lignes.find((l) => l.id === 'po1');
  assert.deepEqual([mob.prevu, mob.engage, mob.reel, mob.paye, mob.ecart, mob.etat], [5000, 5500, 3000, 3000, 500, 'depasse']);
  const imp = s.lignes.find((l) => l.id === 'po2');
  assert.equal(imp.etat, 'vigilance');
  assert.equal(s.lignes.find((l) => l.type === 'hors').engage, 80);
  assert.deepEqual([s.total.prevu, s.total.engage, s.total.reel, s.aPayer], [6000, 6500, 4000, 920]);
  const a = R.alertesBudget(e, 'p1');
  assert.equal(a[0].niveau, 'depasse');
  assert.ok(a.some((x) => x.niveau === 'info' && x.texte.includes('à payer')));
});

test('budget : regroupements par catégorie, phase et lot ; main-d\'œuvre interne au prorata de l\'avancement', () => {
  const e = etat2();
  const s = R.syntheseBudget(e, 'p1');
  assert.deepEqual(simple(R.regrouperBudget(e, 'p1', s.lignes, 'lot').map((g) => [g.nom, g.prevu, g.engage])), [['Stand', 5000, 5500], ['Sans lot', 1000, 1000]]);
  assert.deepEqual(simple(R.regrouperBudget(e, 'p1', s.lignes, 'phase').map((g) => g.nom)), ['Préparation', 'Sans phase']);
  e.projets[0].moInterne = true;
  e.taches[0].checklist = [{ id: 'c1', texte: 'a', fait: true }, { id: 'c2', texte: 'b', fait: false }];
  const mo = R.lignesBudget(e, 'p1').find((l) => l.type === 'mo');
  assert.equal(mo.prevu, 400);
  assert.equal(mo.engage, 200);
  assert.equal(mo.sansCout, 1);
});

test('courbe de consommation : prévu cumulé jusqu\'au total, engagé et réel en marches jusqu\'à aujourd\'hui', () => {
  const c = R.courbeBudget(etat2(), 'p1', AUJ);
  assert.equal(c.total, 6000);
  assert.equal(c.points[c.points.length - 1].prevu, 6000);
  const a = c.points.find((x) => x.date === AUJ);
  assert.deepEqual([a.engage, a.reel], [6500, 4000]);
  assert.equal(c.points.filter((x) => x.date > AUJ).every((x) => x.engage === null), true);
  for (let i = 1; i < c.points.length; i++) assert.ok(c.points[i].prevu >= c.points[i - 1].prevu);
});

test('fusion lot 2 : dépenses et postes fusionnés un par un, suppression du projet retire son budget', () => {
  const a = etat2(), b = etat2();
  a.depenses.find((d) => d.id === 'd2').montant = 2600; a.depenses.find((d) => d.id === 'd2').maj = 10;
  b.postes.find((x) => x.id === 'po2').prevu = 1200; b.postes.find((x) => x.id === 'po2').maj = 10;
  const f = R.fusionner(a, b);
  assert.equal(f.depenses.find((d) => d.id === 'd2').montant, 2600);
  assert.equal(f.postes.find((x) => x.id === 'po2').prevu, 1200);
  R.supprimerProjet(a, 'p1', 20);
  assert.equal(a.postes.length + a.depenses.length, 0);
  assert.ok(a.supprimes.d1 && a.supprimes.po1);
});

test('suppression d\'une personne : retirée des membres, des lots, des équipes et des rattachements', () => {
  const e = etat2({ equipes: [{ id: 'q', nom: 'Atelier', responsable: 'h' }] });
  e.personnes.find((p) => p.id === 's').manager = 'h';
  R.supprimerPersonne(e, 'h');
  assert.equal(e.projets[0].lots[0].responsable, '');
  assert.equal(e.equipes[0].responsable, '');
  assert.equal(e.personnes.find((p) => p.id === 's').manager, '');
});

test('export CSV du budget : postes chiffrés puis dépenses, montants à la française', () => {
  const l = R.versCsvBudget(etat2(), 'p1').split('\n');
  assert.match(l[0], /^Projet;Poste;Catégorie/);
  assert.ok(l.some((x) => x.startsWith('Salon;Mobilier;Matériel et fournitures;Préparation;Stand;5000;5500;3000')));
  assert.ok(l.some((x) => x.includes('Badges') && x.includes('Hors poste')));
});
