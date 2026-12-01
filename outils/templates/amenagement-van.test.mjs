// Tests des règles métier d'Aménagement de Van (templates/amenagement-van/regles.js et donnees.js).
// Date de référence fixe : aucun test ne dépend du jour où il est lancé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dossier = new URL('../../templates/amenagement-van/', import.meta.url);
globalThis.window = globalThis.window || {};
vm.runInThisContext(readFileSync(new URL('donnees.js', dossier), 'utf8'));
vm.runInThisContext(readFileSync(new URL('regles.js', dossier), 'utf8'));
const R = globalThis.window.VAN;
const B = globalThis.window.BASE;
const AUJ = '2026-12-01'; // mardi
let n = 0;
const uid = () => `x${++n}`;

const projet = (o = {}) => {
  const E = R.normaliserEtat({ projet: { debut: '2026-12-07', imprevus: 10 } }, AUJ);
  E.etapes = R.appliquerModele(B.modeles.find((m) => m.id === 'qme'), uid);
  return Object.assign(E, o);
};

test('base intégrée : deux modèles de 10 étapes, codes uniques, vidéos YouTube du seul modèle d\'Angélique', () => {
  assert.deepEqual(B.modeles.map((m) => m.id), ['angelique', 'qme']);
  for (const m of B.modeles) {
    const codes = m.etapes.map((e) => e.code);
    assert.equal(new Set(codes).size, codes.length, m.id);
    assert.equal(m.etapes.length, 10, m.id);
    for (const e of m.etapes) for (const gr of e.groupes) {
      assert.ok(gr.nom && gr.taches.length, `${m.id} : groupe vide dans ${e.nom}`);
      for (const t of gr.taches) {
        assert.ok(Number.isInteger(t.duree) && t.duree >= 1, t.nom);
        if (m.id === 'qme') assert.ok(!t.video, `${t.nom} : le modèle QME n'a pas de vidéo`);
        else if (t.video) assert.match(t.video, /^https:\/\/youtu\.be\/[\w-]{11}$/);
      }
    }
  }
  const ang = B.modeles[0];
  assert.equal(ang.etapes.reduce((s, e) => s + e.groupes.reduce((x, g) => x + g.taches.length, 0), 0), 270);
  assert.equal(ang.etapes.flatMap((e) => e.groupes.flatMap((g) => g.taches)).filter((t) => t.video).length, 26);
  const tous = new Set(B.modeles.flatMap((m) => m.etapes.map((e) => e.code)));
  for (const p of B.pieces) assert.ok(!p.code || tous.has(p.code), p.id);
  for (const s of B.parcours) for (const id of s.sources) assert.ok(B.sourcesVasp.some((x) => x.id === id), id);
});

test('modèle d\'Angélique : le calendrier type tient en jours de chantier, tâches du même jour en parallèle', () => {
  const E = R.normaliserEtat({ projet: { debut: '2026-12-07', jours: [true, true, true, true, true, true, true] } }, AUJ);
  E.etapes = R.appliquerModele(B.modeles[0], uid);
  const T = R.tachesOrdonnees(E).map((x) => x.t);
  assert.ok(T.some((t) => t.avecPrecedente));
  const P = R.planning(E, AUJ);
  const jours = R.ecart(P.debut, P.fin) + 1;
  assert.ok(jours >= 60 && jours <= 120, `durée totale ${jours} jours`);
});

test('jours de chantier : week-ends seulement', () => {
  const we = [false, false, false, false, false, true, true];
  assert.equal(R.prochainJour('2026-12-01', we), '2026-12-05');
  assert.equal(R.finApres('2026-12-05', 3, we), '2026-12-12');
  assert.equal(R.joursChantier('2026-12-01', '2026-12-13', we), 4);
  assert.equal(R.finApres('2026-12-07', 1), '2026-12-07');
});

test('planning : enchaînement, en même temps, après, pas avant', () => {
  const E = projet();
  const T = R.tachesOrdonnees(E).map((x) => x.t);
  T.forEach((t) => { t.duree = 2; });
  let P = R.planning(E, AUJ);
  assert.deepEqual([P.taches.get(T[0].id).debut, P.taches.get(T[0].id).fin], ['2026-12-07', '2026-12-08']);
  assert.equal(P.taches.get(T[1].id).debut, '2026-12-09');
  T[1].avecPrecedente = true;
  P = R.planning(E, AUJ);
  assert.equal(P.taches.get(T[1].id).debut, '2026-12-07');
  assert.equal(P.taches.get(T[2].id).debut, '2026-12-09');
  T[3].pasAvant = '2026-12-20';
  P = R.planning(E, AUJ);
  assert.equal(P.taches.get(T[3].id).debut, '2026-12-20');
  assert.equal(P.taches.get(T[4].id).debut, '2026-12-22');
  // dépendance « après » : sans boucle
  assert.equal(R.dependanceValide(E, T[2].id, T[2].id), false);
  T[5].apres = T[6].id;
  assert.equal(R.dependanceValide(E, T[6].id, T[5].id), false);
  assert.equal(R.dependanceValide(E, T[7].id, T[5].id), true);
});

test('planning : le retard fait glisser la suite, une tâche faite garde sa date', () => {
  const E = projet({});
  E.projet.debut = '2026-11-23';
  const T = R.tachesOrdonnees(E).map((x) => x.t);
  T.forEach((t) => { t.duree = 1; });
  T[0].statut = 'fait'; T[0].faitLe = '2026-11-23';
  // T[1] prévue le 24/11, non faite : en retard, replanifiée aujourd'hui
  const P = R.planning(E, AUJ);
  const p1 = P.taches.get(T[1].id);
  assert.equal(p1.reference.fin, '2026-11-24');
  assert.equal(p1.retard, true);
  assert.equal(p1.debut, AUJ);
  assert.equal(P.taches.get(T[2].id).debut, '2026-12-02');
  assert.equal(P.taches.get(T[0].id).fin, '2026-11-23');
  const S = R.semaine(E, P, AUJ);
  assert.equal(S.lundi, '2026-11-30');
  assert.ok(S.retard.length >= 1);
});

test('réordonner deux étapes et en masquer une : avancement et planning recalculés', () => {
  const E = projet();
  const [a, b] = [E.etapes[1].id, E.etapes[2].id];
  assert.equal(R.deplacer(E.etapes, a, 1), true);
  assert.deepEqual([E.etapes[1].id, E.etapes[2].id], [b, a]);
  assert.equal(R.deplacer(E.etapes, E.etapes[0].id, -1), false);
  const avant = R.tachesOrdonnees(E).length;
  const eauGaz = E.etapes.find((e) => e.code === 'eau-gaz');
  eauGaz.masquee = true;
  assert.equal(R.tachesOrdonnees(E).length, avant - R.tachesEtape(eauGaz).length);
  const P = R.planning(E, AUJ);
  assert.equal(P.taches.has(R.tachesEtape(eauGaz)[0].id), false);
  R.tachesEtape(E.etapes[0]).forEach((t) => { t.statut = 'fait'; });
  assert.equal(R.avancementEtape(E.etapes[0]).pct, 100);
  const g = R.avancementGlobal(E);
  assert.ok(g.pct > 0 && g.pct < 100);
});

test('budget : prévu, engagé, payé, reste et écarts par étape', () => {
  const E = projet();
  const elec = E.etapes.find((e) => e.code === 'electricite');
  const gaz = E.etapes.find((e) => e.code === 'eau-gaz');
  elec.budget = 2000; gaz.budget = 800;
  E.devis = [
    { id: 'd1', etapeId: gaz.id, artisan: 'Gaz Pro', ttc: 450, retenu: true },
    { id: 'd2', etapeId: gaz.id, artisan: 'Autre', ttc: 600, retenu: false },
  ];
  E.achats = [
    { id: 'a1', etapeId: elec.id, ttc: 1290.5, paye: true },
    { id: 'a2', etapeId: elec.id, ttc: 310, paye: false },
    { id: 'a3', etapeId: gaz.id, ttc: 120, paye: true },
  ];
  E.paiements = [{ id: 'p1', devisId: 'd1', montant: 150 }];
  E.imprevus = [{ id: 'i1', etapeId: gaz.id, montant: 60 }];
  const be = R.budgetEtape(elec, E);
  assert.deepEqual([be.prevu, be.engage, be.paye, be.reste, be.ecart, be.depasse], [2000, 1600.5, 1290.5, 310, -399.5, false]);
  const bg = R.budgetEtape(gaz, E);
  assert.deepEqual([bg.engage, bg.paye, bg.reste, bg.ecart, bg.depasse], [630, 270, 360, -170, false]);
  const G = R.budgetGlobal(E);
  assert.equal(G.prevu, 2800);
  assert.equal(G.provision, 280);
  assert.equal(G.engage, 2230.5);
  assert.equal(G.paye, 1560.5);
  assert.equal(G.reste, 670);
  assert.equal(G.disponible, 849.5);
  assert.equal(G.consommation, 21);
  // étape masquée : ses dépenses restent comptées, à part
  gaz.masquee = true;
  const G2 = R.budgetGlobal(E);
  assert.equal(G2.engage, 2230.5);
  assert.equal(G2.autres.engage, 630);
});

test('courses : total, acheté, restant', () => {
  const E = projet();
  E.courses = [{ etapeId: 'e', quantite: 3, prix: 12.5, achete: true }, { etapeId: 'e', quantite: 2, prix: 40, achete: false }];
  const C = R.courses(E, 'e');
  assert.deepEqual([C.total, C.achete, C.restant, C.aAcheter], [117.5, 37.5, 80, 1]);
});

test('lecture de facture : net à payer, total TTC, repli sur le plus grand montant', () => {
  assert.equal(R.lireFacture('Lanterneau 40x40 1 129,90\nTotal HT 108,25\nTVA 20 % 21,65\nTotal TTC 129,90 €').montant, 129.9);
  assert.equal(R.lireFacture('Sous-total 1 250,00\nRemise 50,00\nNet à payer : 1 200,00 €').montant, 1200);
  const r = R.lireFacture('Vis inox 4,20\nPanneau 89,00');
  assert.deepEqual([r.montant, r.fiable], [89, false]);
  assert.equal(R.lireFacture('aucun montant'), null);
  assert.equal(R.dateFacture('Facture du 03/11/2026'), '2026-11-03');
  assert.equal(R.dateFacture('le 31/02/2026'), null);
});

test('normalisation : tutorielVu, valeurs hors bornes, photos refusées si ce ne sont pas des images', () => {
  const E = R.normaliserEtat({ tutorielVu: true, projet: { imprevus: 90, jours: [false, false, false, false, false, false, false] }, etapes: [{ id: 'e', groupes: [{ id: 'g', taches: [{ id: 't', duree: -3, statut: 'x', photo: 'javascript:1' }] }] }] }, AUJ);
  assert.equal(E.tutorielVu, true);
  assert.equal(E.projet.imprevus, 50);
  assert.equal(E.projet.jours.every(Boolean), true);
  const t = E.etapes[0].groupes[0].taches[0];
  assert.deepEqual([t.duree, t.statut, t.photo], [1, 'a-faire', null]);
  assert.equal(R.normaliserEtat(null, AUJ).tutorielVu, false);
});
