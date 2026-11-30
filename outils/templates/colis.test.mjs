// Tests des règles métier du suivi des colis (templates/colis/regles.js et donnees.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dossier = new URL('../../templates/colis/', import.meta.url);
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('donnees.js', dossier), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('regles.js', dossier), 'utf8'), ctx);
const R = ctx.window.PQT;
const B = ctx.window.BASE;
const AUJ = '2026-11-30';
const simple = (o) => JSON.parse(JSON.stringify(o));
const etat = (colis = []) => R.normaliserEtat({ colis }, AUJ, B);

test('statuts par défaut : deux listes de quatre, couleurs alignées par rang, dernier statut = clôture', () => {
  const e = etat();
  assert.deepEqual(simple(e.statuts.recu.map((s) => s.nom)), ['Commandé', 'En livraison', 'Prêt au retrait', 'Terminé']);
  assert.deepEqual(simple(e.statuts.envoye.map((s) => s.nom)), ['À préparer', 'Déposé', 'En livraison', 'Livré']);
  assert.deepEqual(simple(e.statuts.recu.map((s) => s.couleur)), simple(e.statuts.envoye.map((s) => s.couleur)));
  assert.equal(R.statutFinal(e, 'recu').nom, 'Terminé');
  assert.equal(R.couleurDuRang(4, B.couleurs).id, B.couleurs[4].id);
  assert.deepEqual([...e.reseaux], ['La Poste', 'Mondial Relais', 'Vinted Go', 'Relais Colis', 'Chronopost Pickup', 'UPS Access Point', 'DPD Pickup', 'Amazon Locker']);
});

test('normalisation tolérante : fichier vide, champs inconnus, statut absent, colis non relais nettoyé', () => {
  const e = etat([{ sens: 'bizarre', statut: 'inconnu', relais: false, reseau: 'La Poste', limite: '2026-12-01', adresse: { lat: 'x' }, montant: '12.5' }]);
  const c = e.colis[0];
  assert.equal(c.sens, 'recu');
  assert.equal(c.statut, 'commande');
  assert.equal(c.reseau, '');
  assert.equal(c.limite, '');
  assert.equal(c.adresse.lat, null);
  assert.equal(c.montant, 12.5);
  assert.equal(c.historique.length, 1, 'un historique est créé à la date de création');
  assert.equal(R.normaliserEtat(null, AUJ, B).colis.length, 0);
});

test('changement de statut daté, sans doublon', () => {
  const e = etat([{ sens: 'recu' }]);
  const c = e.colis[0];
  assert.equal(R.changerStatut(c, 'livraison', '2026-11-30T09:00'), true);
  assert.equal(R.changerStatut(c, 'livraison', '2026-11-30T10:00'), false);
  assert.deepEqual(simple(c.historique.at(-1)), { statut: 'livraison', le: '2026-11-30T09:00' });
});

test('date limite de retrait : alerte 2 jours avant, dépassée, rien pour un colis clos ou sans relais', () => {
  const e = etat([
    { sens: 'recu', relais: true, statut: 'retrait', limite: '2026-12-02' },
    { sens: 'recu', relais: true, statut: 'retrait', limite: '2026-12-03' },
    { sens: 'recu', relais: true, statut: 'retrait', limite: '2026-11-28' },
    { sens: 'recu', relais: true, statut: 'termine', limite: '2026-11-28' },
    { sens: 'recu', relais: false, statut: 'livraison', limite: '2026-12-01' },
  ]);
  const a = e.colis.map((c) => R.alerteRetrait(e, c, AUJ, 2));
  assert.deepEqual({ ...a[0] }, { jours: 2, niveau: 'urgente' });
  assert.equal(a[1].niveau, 'ok');
  assert.deepEqual({ ...a[2] }, { jours: -2, niveau: 'depassee' });
  assert.equal(a[3], null);
  assert.equal(a[4], null);
  assert.equal(R.compteRebours(0), 'dernier jour aujourd\'hui');
  assert.equal(R.compteRebours(1), 'plus que demain');
  assert.equal(R.compteRebours(-2), 'dépassée de 2 jours');
  assert.equal(R.trier(e, e.colis, AUJ)[0].limite, '2026-11-28', 'la plus urgente en tête');
});

test('lien de suivi : numéro inséré et encodé, lien sans {n} gardé, rien sans numéro', () => {
  const t = { lien: 'https://www.laposte.fr/outils/suivre-vos-envois?code={n}' };
  assert.equal(R.lienSuivi(t, ' 6A 2341 '), 'https://www.laposte.fr/outils/suivre-vos-envois?code=6A2341');
  assert.equal(R.lienSuivi(t, ''), '');
  assert.equal(R.lienSuivi({ lien: 'https://vintedgo.com/fr/' }, ''), 'https://vintedgo.com/fr/');
  assert.equal(R.lienSuivi(null, '123'), '');
  for (const tr of B.transporteurs) assert.match(tr.lien, /^https:\/\//, tr.nom);
});

test('délais moyens par transporteur et par relais, du plus rapide au plus lent', () => {
  const h = (...l) => l.map(([statut, le]) => ({ statut, le }));
  const e = etat([
    { sens: 'recu', relais: true, relaisNom: 'Presse', adresse: { ville: 'Lyon', lat: 45, lon: 4 }, transporteur: 'colissimo', statut: 'termine', historique: h(['commande', '2026-11-01T10:00'], ['termine', '2026-11-05T10:00']) },
    { sens: 'recu', relais: true, relaisNom: 'Presse', adresse: { ville: 'Lyon', lat: 45, lon: 4 }, transporteur: 'colissimo', statut: 'termine', historique: h(['commande', '2026-11-10T10:00'], ['termine', '2026-11-12T10:00']) },
    { sens: 'envoye', transporteur: 'ups', statut: 'livre', historique: h(['preparer', '2026-11-10T10:00'], ['livre', '2026-11-11T10:00']) },
    { sens: 'recu', transporteur: 'ups', statut: 'livraison', historique: h(['commande', '2026-11-10T10:00'], ['livraison', '2026-11-11T10:00']) },
  ]);
  const t = R.statsDelais(e, (c) => c.transporteur);
  assert.deepEqual(simple(t.map((x) => [x.nom, x.n, x.moyenne, x.min, x.max])), [['ups', 1, 1, 1, 1], ['colissimo', 2, 3, 2, 4]]);
  assert.deepEqual(simple(R.statsDelais(e, R.nomRelais, 'recu').map((x) => [x.nom, x.moyenne])), [['Presse (Lyon)', 3]]);
  assert.equal(R.delai(e, e.colis[3]), null, 'colis en cours : pas de délai');
});

test('carte : regroupement au même relais, forme selon le sens, filtres et masquage des colis clos', () => {
  const p = { lat: 45.77441, lon: 4.83021 };
  const e = etat([
    { id: 'a', sens: 'recu', relais: true, adresse: p, statut: 'retrait' },
    { id: 'b', sens: 'recu', relais: true, adresse: { lat: 45.774412, lon: 4.830208 }, statut: 'termine' },
    { id: 'c', sens: 'envoye', adresse: { lat: 48.85, lon: 2.37 }, statut: 'depose' },
    { id: 'd', sens: 'envoye', adresse: p, statut: 'preparer' },
    { id: 'e', sens: 'recu', adresse: { libelle: 'sans point' } },
  ]);
  const g = R.grouperParLieu(R.colisVisibles(e, 'tous'));
  assert.equal(g.length, 2);
  const relais = g.find((x) => x.colis.length === 3);
  assert.equal(R.formeGroupe(relais), 'mixte');
  assert.equal(R.formeGroupe(R.grouperParLieu(R.colisVisibles(e, 'recu'))[0]), 'goutte');
  assert.equal(R.formeGroupe(g.find((x) => x.colis.length === 1)), 'carre');
  assert.equal(R.colisVisibles(e, 'recu', true).map((c) => c.id).join(), 'a,e');
  assert.equal(R.colisPrioritaire(e, relais).id !== 'b', true, 'un colis clos ne donne pas la couleur du groupe');
});

test('listes réglables : ajout sans doublon (casse et accents), déplacement borné', () => {
  const l = ['Vinted'];
  assert.equal(R.ajouterNom(l, ' vinted '), false);
  assert.equal(R.ajouterNom(l, 'Décathlon'), true);
  assert.equal(R.ajouterNom(l, 'decathlon'), false);
  assert.equal(R.ajouterNom(l, ''), false);
  assert.equal(R.deplacer(l, 0, -1), false);
  assert.equal(R.deplacer(l, 1, -1), true);
  assert.deepEqual(l, ['Décathlon', 'Vinted']);
});

test('export CSV : en-tête, point-virgule, champs échappés', () => {
  const e = etat([{ sens: 'envoye', contenu: 'Sac; "rouge"', montant: 12.5, typeMontant: 'rembourser' }]);
  const csv = R.versCsv(e).split('\n');
  assert.match(csv[0], /^Sens;Contenu;/);
  assert.match(csv[1], /^Envoyé;"Sac; ""rouge""";;;12,5;À rembourser;À préparer;non/);
});

test('Pack Maison et famille : PQT inclus, prix imposé de 69 € (−30 %), les autres packs gardent la formule', async () => {
  const { PACKS, prixDuPack, prixPack } = await import('../../netlify/lib/packs.mjs');
  const { TEMPLATES } = await import('../packs/donnees.mjs');
  const pfa = PACKS.PFA;
  assert.ok(pfa.produits.includes('PQT'));
  assert.equal(TEMPLATES.PQT.prix, 900);
  const p = prixDuPack(pfa, pfa.produits.map((x) => TEMPLATES[x].prix));
  assert.deepEqual(p, { valeur: 9900, pct: 30, prix: 6900, economie: 3000 });
  const autres = Object.values(PACKS).filter((k) => k !== pfa && !k.retire);
  for (const k of autres) assert.deepEqual(prixDuPack(k, [1200, 1300]), prixPack([1200, 1300]));
});

test('livraison estimée : migration sans perte, retard au-delà de la date, rien pour un colis clos ou attendu au relais', () => {
  const e = etat([
    { id: 'a', sens: 'recu', statut: 'livraison', livraison: '2026-11-28' },
    { id: 'b', sens: 'envoye', statut: 'livre', livraison: '2026-11-20' },
    { id: 'c', sens: 'recu', relais: true, statut: 'retrait', livraison: '2026-11-25' },
    { id: 'd', sens: 'recu', statut: 'commande', livraison: '2026-11-30' },
    { id: 'e', sens: 'recu', statut: 'commande', livraison: 'pas une date' },
    { id: 'f', sens: 'recu', statut: 'commande' },
  ]);
  const r = Object.fromEntries(e.colis.map((c) => [c.id, R.retardLivraison(e, c, AUJ)]));
  assert.equal(r.a, 2);
  assert.equal(r.b, null, 'colis clos');
  assert.equal(r.c, null, 'déjà au relais : alerte de retrait, pas de retard');
  assert.equal(r.d, null, 'aujourd\'hui : pas encore en retard');
  assert.equal(e.colis[4].livraison, '');
  assert.equal(e.colis[5].livraison, '', 'ancienne donnée sans le champ : migrée vide');
  const ancien = R.normaliserEtat(JSON.parse(JSON.stringify({ colis: [{ sens: 'recu', contenu: 'X', statut: 'livraison', numero: '42' }] })), AUJ, B);
  assert.equal(ancien.colis[0].numero, '42');
});

test('calendrier : semaines du lundi au dimanche, colis rangés par jour de livraison estimée', () => {
  const g = R.grilleMois('2026-11-17');
  assert.equal(g.length, 6);
  assert.equal(g[0][0], '2026-10-26');
  assert.equal(g.at(-1)[6], '2026-12-06');
  assert.ok(g.every((s) => s.length === 7));
  assert.equal(R.grilleMois('2027-02-01').length, 4);
  assert.equal(R.moisSuivant('2026-12-15', 1), '2027-01-01');
  assert.equal(R.moisSuivant('2026-01-31', -1), '2025-12-01');
  const e = etat([{ contenu: 'B', livraison: '2026-12-02' }, { contenu: 'A', livraison: '2026-12-02' }, { contenu: 'C' }]);
  const j = R.colisParJour(e.colis);
  assert.deepEqual(simple(Object.keys(j)), ['2026-12-02']);
  assert.deepEqual(simple(j['2026-12-02'].map((c) => c.contenu)), ['A', 'B']);
});

test('Kanban : une colonne par statut dans l\'ordre des réglages, dernière colonne marquée finale, tri par livraison', () => {
  const e = etat([
    { id: 'a', sens: 'recu', statut: 'livraison', contenu: 'B', livraison: '2026-12-03' },
    { id: 'b', sens: 'recu', statut: 'livraison', contenu: 'A', livraison: '2026-12-01' },
    { id: 'c', sens: 'recu', statut: 'termine', contenu: 'C' },
    { id: 'd', sens: 'envoye', statut: 'depose', contenu: 'D' },
  ]);
  const cols = R.colonnesKanban(e, 'recu', e.colis);
  assert.deepEqual(simple(cols.map((c) => [c.statut.id, c.colis.map((x) => x.id), c.final])), [['commande', [], false], ['livraison', ['b', 'a'], false], ['retrait', [], false], ['termine', ['c'], true]]);
  assert.equal(R.colonnesKanban(e, 'envoye', e.colis)[1].colis[0].id, 'd', 'chaque couloir ne prend que son sens');
});
