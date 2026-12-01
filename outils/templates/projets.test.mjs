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
  assert.match(l[0], /^Projet;Phase;Tâche/);
  assert.ok(l.some((x) => x.includes('"A;B";Parent') && x.includes('Alice')));
});
