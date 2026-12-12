// Tests de la Liste d'achats (templates/liste-achats/regles.js, donnees.js) et de son partage par lien
// (netlify/lib/liste-achats-partage.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { traiterListeAchats, idPartage, nettoyerListe } from '../../netlify/lib/liste-achats-partage.mjs';
import { genererCode, normaliser, PRODUITS } from '../../netlify/lib/templates-acces.mjs';

const dossier = new URL('../../templates/liste-achats/', import.meta.url);
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('donnees.js', dossier), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('regles.js', dossier), 'utf8'), ctx);
const R = ctx.window.PNR;
const B = ctx.window.BASE;
const AUJ = '2026-12-12';
const simple = (o) => JSON.parse(JSON.stringify(o));
const etat = (articles = [], plus = {}) => R.normaliserEtat({ articles, ...plus }, AUJ, B);

test('produit déclaré côté serveur, sans fiche Gumroad tant que Quentin n\'a pas donné son feu vert', () => {
  assert.equal(PRODUITS.PNR.url, '/templates/liste-achats/');
  assert.equal(PRODUITS.PNR.gumroad, undefined);
});

test('état par défaut : 10 catégories, une liste « Mes achats », délais de 14 jours, 3 jours, 30 jours', () => {
  const e = etat();
  assert.deepEqual(simple(e.categories.map((c) => c.nom)), ['Maison', 'High-tech', 'Vêtements', 'Sport', 'Cadeaux', 'Voiture', 'Bureau', 'Santé', 'Loisirs', 'Autre']);
  assert.deepEqual(simple(e.listes.map((l) => l.nom)), ['Mes achats']);
  assert.equal(e.retourJours, 14);
  assert.equal(e.alerteRetourJours, 3);
  assert.equal(e.alerteGarantieJours, 30);
  assert.equal(e.tutorielVu, false);
});

test('normalisation tolérante : valeurs invalides corrigées, tutorielVu gardé, montants en virgule', () => {
  const e = R.normaliserEtat({ tutorielVu: true, articles: [{ nom: '', statut: 'xx', prio: 9, qte: -3, prixEstime: '12,50', budgetMax: 'abc', lien: 'javascript:alert(1)', liste: 'inconnue', cat: 'inconnue', liens: [{ url: 'ftp://x', prix: '9,9' }] }] }, AUJ, B);
  const a = e.articles[0];
  assert.equal(e.tutorielVu, true);
  assert.equal(a.nom, 'Article');
  assert.equal(a.statut, 'a-acheter');
  assert.equal(a.prio, 2);
  assert.equal(a.qte, 1);
  assert.equal(a.prixEstime, 12.5);
  assert.equal(a.budgetMax, null);
  assert.equal(a.lien, '', 'lien non http refusé');
  assert.equal(a.liste, e.listes[0].id);
  assert.equal(a.cat, e.categories.at(-1).id, 'catégorie inconnue : « Autre »');
  assert.equal(a.liens[0].url, '');
  assert.equal(a.liens[0].prix, 9.9);
  assert.equal(R.normaliserEtat(null, AUJ, B).articles.length, 0);
  assert.equal(R.montant('1 299 €'), 1299);
});

test('montants : prévu = prix unitaire × quantité, sinon moins cher relevé, sinon budget max ; payé une fois acheté', () => {
  const e = etat([
    { id: 'a', nom: 'A', prixEstime: 10, qte: 3 },
    { id: 'b', nom: 'B', liens: [{ magasin: 'X', prix: 40 }, { magasin: 'Y', prix: 35 }], qte: 2 },
    { id: 'c', nom: 'C', budgetMax: 150 },
    { id: 'd', nom: 'D', prixEstime: 100, prixPaye: 80, statut: 'recu' },
  ]);
  const [a, b, c, d] = e.articles;
  assert.equal(R.prevu(a), 30);
  assert.equal(R.lienMoinsCher(b).magasin, 'Y');
  assert.equal(R.prevu(b), 70);
  assert.equal(R.prevu(c), 150);
  assert.equal(R.engage(d), 80);
});

test('retard et dépassement du budget max', () => {
  const e = etat([
    { id: 'a', nom: 'A', datePrevue: '2026-12-08', statut: 'a-acheter' },
    { id: 'b', nom: 'B', datePrevue: '2026-12-08', statut: 'recu' },
    { id: 'c', nom: 'C', datePrevue: '2026-12-08', statut: 'idee' },
    { id: 'd', nom: 'D', prixEstime: 279, budgetMax: 250 },
    { id: 'e', nom: 'E', prixEstime: 200, budgetMax: 250, prixPaye: 260, statut: 'recu' },
  ]);
  assert.deepEqual(e.articles.map((a) => R.enRetard(a, AUJ)), [true, false, false, false, false]);
  assert.equal(R.joursRetard(e.articles[0], AUJ), 4);
  assert.equal(R.depasseBudget(e.articles[3]), true);
  assert.equal(R.depasseBudget(e.articles[4]), true, 'payé au-dessus du max');
});

test('bouton « Acheté » : reçu aujourd\'hui, date d\'achat et prix payé remplis, magasin du moins cher, retour à J+14', () => {
  const e = etat([{ id: 'a', nom: 'Casque', prixEstime: 279, liens: [{ magasin: 'Darty', url: 'https://darty.example/x', prix: 279 }, { magasin: 'Amazon', url: 'https://amazon.example/y', prix: 239 }] }]);
  const a = e.articles[0];
  R.marquerAchete(a, AUJ);
  assert.equal(a.statut, 'recu');
  assert.equal(a.dateAchat, AUJ);
  assert.equal(a.dateReception, AUJ);
  assert.equal(a.prixPaye, 279, 'le prix estimé saisi prime');
  assert.equal(a.magasin, 'Amazon');
  assert.equal(R.limiteRetour(a), '2026-12-26');
  assert.equal(R.alerteRetour(a, '2026-12-23', 3).urgent, true);
  assert.equal(R.alerteRetour(a, '2026-12-20', 3).urgent, false);
  assert.equal(R.alerteRetour(a, '2026-12-27', 3), null, 'limite passée');
  // Une saisie existante n'est pas écrasée.
  const b = etat([{ id: 'b', nom: 'B', prixEstime: 50, prixPaye: 42, dateAchat: '2026-12-01', statut: 'commande' }]).articles[0];
  R.changerStatut(b, 'recu', AUJ);
  assert.equal(b.prixPaye, 42);
  assert.equal(b.dateAchat, '2026-12-01');
  assert.equal(b.dateReception, AUJ);
});

test('garantie : fin à date d\'achat + durée, rappel dans les 30 jours, fin de mois sans débordement', () => {
  const e = etat([{ id: 'a', nom: 'PC', statut: 'recu', dateAchat: '2024-12-31', garantieMois: 24 }]);
  assert.equal(R.finGarantie(e.articles[0]), '2026-12-31');
  assert.equal(R.alerteGarantie(e.articles[0], AUJ, 30).jours, 19);
  assert.equal(R.alerteGarantie(e.articles[0], '2026-11-01', 30), null);
  assert.equal(R.ajoutMois('2026-01-31', 1), '2026-02-28');
});

test('prix cible : alerte quand le moins cher relevé passe au niveau de la cible ; historique sans doublon par jour et magasin', () => {
  const e = etat([{ id: 'a', nom: 'A', prixCible: 240, liens: [{ magasin: 'X', prix: 250 }] }]);
  const a = e.articles[0];
  assert.equal(R.cibleAtteinte(a), null);
  a.liens.push({ magasin: 'Y', prix: 238.9, url: '' });
  assert.equal(R.cibleAtteinte(a).magasin, 'Y');
  R.noterPrix(a, 250, 'X', '2026-12-10');
  R.noterPrix(a, 245, 'X', '2026-12-10');
  R.noterPrix(a, 238.9, 'Y', '2026-12-11');
  assert.deepEqual(simple(a.historique.map((h) => [h.le, h.prix])), [['2026-12-10', 245], ['2026-12-11', 238.9]]);
  a.statut = 'recu';
  assert.equal(R.cibleAtteinte(a), null, 'plus d\'alerte une fois acheté');
});

test('achats récurrents : la suite est créée une seule fois, une période plus tard, en « À acheter »', () => {
  const e = etat([{ id: 'a', nom: 'Filtres', statut: 'recu', datePrevue: '2026-11-30', dateAchat: '2026-11-29', prixPaye: 25, recurrence: { n: 3, unite: 'mois' } }, { id: 'b', nom: 'Révision', statut: 'a-acheter', datePrevue: '2027-02-01', recurrence: { n: 1, unite: 'an' } }]);
  const crees = R.regenererRecurrents(e, AUJ);
  assert.equal(crees.length, 1);
  assert.equal(crees[0].statut, 'a-acheter');
  assert.equal(crees[0].datePrevue, '2027-02-28');
  assert.equal(crees[0].prixPaye, null);
  assert.equal(e.articles[0].suite, crees[0].id);
  assert.equal(R.regenererRecurrents(e, AUJ).length, 0, 'pas de doublon');
  assert.equal(R.prochaineDate({ recurrence: { n: 2, unite: 'semaine' }, datePrevue: '2026-12-12' }), '2026-12-26');
});

test('indicateurs : reste à acheter (hors idées), payé ce mois-ci, prévu sous 30 jours, retards', () => {
  const e = etat([
    { nom: 'A', prixEstime: 100, datePrevue: '2026-12-20' },
    { nom: 'B', prixEstime: 50, datePrevue: '2027-02-01', statut: 'promo' },
    { nom: 'C', prixEstime: 30, datePrevue: '2026-12-01' },
    { nom: 'D', prixEstime: 999, statut: 'idee' },
    { nom: 'E', prixPaye: 40, dateAchat: '2026-12-03', statut: 'recu' },
    { nom: 'F', prixPaye: 60, dateAchat: '2026-11-28', statut: 'commande' },
  ]);
  assert.deepEqual(simple(R.indicateurs(e, AUJ)), { resteMontant: 180, resteNombre: 3, idees: 1, payeMois: 40, prevu30: 100, prevu30Nombre: 1, retards: 1 });
});

test('budget : jauge du mois (payé + prévu restant), niveaux ok / attention / dépassé, budgets par catégorie', () => {
  const e = etat([
    { nom: 'A', prixPaye: 300, dateAchat: '2026-12-02', statut: 'recu', cat: 'c1' },
    { nom: 'B', prixEstime: 250, datePrevue: '2026-12-28', cat: 'c2' },
    { nom: 'C', prixEstime: 999, datePrevue: '2027-01-05', cat: 'c2' },
  ], { budgetMensuel: 500, categories: [{ id: 'c1', nom: 'Maison', budget: 280 }, { id: 'c2', nom: 'Tech' }] });
  const b = R.budgetMois(e, AUJ);
  assert.equal(b.total, 550);
  assert.equal(b.jauge.niveau, 'depasse');
  assert.equal(R.jauge(460, 500).niveau, 'attention');
  assert.equal(R.jauge(100, 500).niveau, 'ok');
  assert.equal(R.jauge(100, null), null);
  const c = R.budgetsCategories(e, AUJ);
  assert.equal(c[0].jauge.niveau, 'depasse');
  assert.equal(c[1].jauge, null);
});

test('courbe sur 12 mois : 6 passés, le mois en cours, 5 à venir ; prévu par date prévue, payé par date d\'achat', () => {
  const e = etat([
    { nom: 'A', prixEstime: 100, datePrevue: '2026-12-20' },
    { nom: 'B', prixEstime: 80, prixPaye: 70, datePrevue: '2026-10-05', dateAchat: '2026-10-07', statut: 'recu' },
    { nom: 'C', prixEstime: 500, datePrevue: '2026-12-01', statut: 'abandonne' },
  ]);
  const d = R.douzeMois(e, AUJ);
  assert.equal(d.length, 12);
  assert.equal(d[0].mois, '2026-06');
  assert.equal(d[6].mois, '2026-12');
  assert.equal(d[11].mois, '2027-05');
  assert.equal(d[6].prevu, 100, 'abandonné exclu');
  assert.equal(d[4].prevu, 80);
  assert.equal(d[4].paye, 70);
});

test('économies, répartitions et échéancier', () => {
  const e = etat([
    { nom: 'A', prixEstime: 100, prixPaye: 80, statut: 'recu', dateAchat: '2026-12-01', cat: 'c1' },
    { nom: 'B', prixEstime: 50, statut: 'abandonne', cat: 'c1' },
    { nom: 'C', prixEstime: 20, datePrevue: '2027-01-10', cat: 'c2' },
    { nom: 'D', prixEstime: 30, datePrevue: '2027-01-02', cat: 'c2' },
    { nom: 'E', prixEstime: 10, cat: 'c2', statut: 'idee' },
  ], { categories: [{ id: 'c1', nom: 'Maison' }, { id: 'c2', nom: 'Tech' }] });
  assert.deepEqual(simple(R.economies(e)), { ecart: 20, nombre: 1, abandonnes: 50, nombreAbandonnes: 1 });
  assert.deepEqual(simple(R.repartitionCategories(e).map((r) => [r.cat.nom, r.montant])), [['Maison', 80], ['Tech', 60]]);
  const ech = R.echeancier(e, AUJ);
  assert.deepEqual(simple(ech.map((g) => [g.mois, g.total, g.articles.map((a) => a.nom)])), [['2027-01', 50, ['D', 'C']], ['sans', 10, ['E']]]);
  assert.equal(R.repartitionStatuts(e).find((s) => s.statut === 'recu').nombre, 1);
});

test('filtres, recherche sans accents et tri (retards en tête)', () => {
  const e = etat([
    { nom: 'Écran', magasin: 'Boulanger', prio: 3, datePrevue: '2026-12-20', prixEstime: 200 },
    { nom: 'Câble', prio: 1, datePrevue: '2026-12-01', prixEstime: 10 },
    { nom: 'Lampe', prio: 2, statut: 'recu' },
  ]);
  assert.deepEqual(simple(R.filtrer(e, { recherche: 'ecran' }).map((a) => a.nom)), ['Écran']);
  assert.deepEqual(simple(R.filtrer(e, { recherche: 'boulanger' }).map((a) => a.nom)), ['Écran']);
  assert.deepEqual(simple(R.filtrer(e, { statut: 'recu' }).map((a) => a.nom)), ['Lampe']);
  assert.deepEqual(simple(R.filtrer(e, { masquerClos: true }).map((a) => a.nom)), ['Écran', 'Câble'], 'reçu hors délai de retour masqué');
  assert.deepEqual(simple(R.trier(e.articles, 'date', AUJ).map((a) => a.nom)), ['Câble', 'Écran', 'Lampe']);
  assert.deepEqual(simple(R.trier(e.articles, 'prix', AUJ).map((a) => a.nom)), ['Écran', 'Câble', 'Lampe']);
  assert.deepEqual(simple(R.trier(e.articles, 'nom', AUJ).map((a) => a.nom)), ['Câble', 'Écran', 'Lampe']);
});

test('calendrier : achats prévus, limites de retour et fins de garantie au bon jour', () => {
  const e = etat([
    { id: 'a', nom: 'A', datePrevue: '2026-12-20' },
    { id: 'b', nom: 'B', statut: 'recu', dateAchat: '2026-12-01', dateReception: '2026-12-02', garantieMois: 1 },
  ]);
  const ev = R.evenements(e);
  assert.equal(ev['2026-12-20'][0].type, 'achat');
  assert.equal(ev['2026-12-16'][0].type, 'retour');
  assert.equal(ev['2027-01-01'][0].type, 'garantie');
  assert.equal(R.grilleMois('2026-12-01')[0][0], '2026-11-30', 'semaine du lundi');
});

test('alertes triées : retour, prix cible, retard, garantie, budget', () => {
  const e = etat([
    { nom: 'Retard', datePrevue: '2026-12-01' },
    { nom: 'Retour', statut: 'recu', dateAchat: '2026-11-27', dateReception: '2026-11-28' },
    { nom: 'Cible', prixCible: 100, liens: [{ magasin: 'X', prix: 99 }] },
    { nom: 'Budget', prixEstime: 300, budgetMax: 200 },
    { nom: 'Garantie', statut: 'recu', dateAchat: '2025-01-01', garantieMois: 24 },
  ]);
  assert.deepEqual(simple(R.alertes(e, AUJ).map((x) => x.type)), ['retour', 'cible', 'retard', 'garantie', 'budget']);
});

test('partage : l\'instantané ne contient ni notes, ni prix payés, ni articles abandonnés ; prix masquables', () => {
  const e = etat([
    { id: 'a', nom: 'Jeu', note: 'secret', prixEstime: 40, prixPaye: 38, statut: 'recu', liens: [{ magasin: 'Fnac', url: 'https://www.fnac.com/x', prix: 39.9 }] },
    { id: 'b', nom: 'Écharpe', prixEstime: 35 },
    { id: 'c', nom: 'Abandonné', statut: 'abandonne' },
  ], { prenom: 'Camille' });
  const i = R.instantanePartage(e, e.listes[0].id);
  assert.equal(i.prenom, 'Camille');
  assert.deepEqual(i.articles.map((a) => a.id), ['a', 'b']);
  assert.equal(i.articles[0].achete, true);
  assert.equal(JSON.stringify(i).includes('secret'), false);
  assert.equal(JSON.stringify(i).includes('38'), false);
  const sansPrix = R.instantanePartage(e, e.listes[0].id, { prix: false });
  assert.equal(sansPrix.articles[0].prix, null);
  assert.equal(sansPrix.articles[0].liens[0].prix, null);
});

test('CSV : en-tête, séparateur « ; », virgule décimale, guillemets échappés', () => {
  const e = etat([{ nom: 'Lampe "LED"; blanche', prixEstime: 12.5 }]);
  const l = R.versCsv(e).split('\n');
  assert.ok(l[0].startsWith('Liste;Article;Catégorie;Statut'));
  assert.ok(l[1].includes('"Lampe ""LED""; blanche"'));
  assert.ok(l[1].includes('12,5'));
});

// ---------- Service de partage ----------
const SECRET = 'secret-de-test-liste-achats-0123456789-abcdef';
function memoire() { const m = new Map(); return { m, get: async (c) => structuredClone(m.get(c) ?? null), set: async (c, v) => { m.set(c, structuredClone(v)); }, supprimer: async (c) => { m.delete(c); } }; }
const req = (methode, chemin, corps, code) => new Request(`https://qm-engineering.fr/api/liste-achats${chemin}`, { method: methode, headers: { 'content-type': 'application/json', ...(code ? { 'x-code': code } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
const LISTE = { nom: 'Noël', prenom: 'Camille', articles: [{ id: 'a', nom: 'Jeu', prio: 1, qte: 1, prix: 39.9, liens: [{ magasin: 'Fnac', url: 'https://www.fnac.com/x', prix: 39.9 }, { magasin: 'X', url: 'javascript:alert(1)' }], achete: false }, { id: 'b', nom: 'Thé', prio: 2, qte: 1, prix: 26, liens: [], achete: true }] };

test('partage : seul un accès PNR publie ; l\'invité lit, réserve, ne double pas, annule avec son jeton seulement', async () => {
  const s = memoire();
  const code = genererCode(SECRET, 'PNR');
  const autre = genererCode(SECRET, 'PQT');
  const opts = { secret: SECRET, stockage: s };
  assert.equal((await traiterListeAchats(req('PUT', '/partage', { listeId: 'l2', sel: 'abcdefgh12', liste: LISTE }, autre), opts)).status, 401, 'code d\'un autre template refusé');
  assert.equal((await traiterListeAchats(req('PUT', '/partage', { listeId: 'l2', sel: 'abcdefgh12', liste: LISTE }), opts)).status, 401);
  const r = await traiterListeAchats(req('PUT', '/partage', { listeId: 'l2', sel: 'abcdefgh12', liste: LISTE }, code), opts);
  assert.equal(r.status, 200);
  const { id } = await r.json();
  assert.match(id, /^[a-f0-9]{32}$/);
  const lu = await (await traiterListeAchats(req('GET', `/partage/${id}`), opts)).json();
  assert.equal(lu.liste.articles[0].liens.length, 1, 'lien javascript: retiré');
  // Réservation
  const r1 = await traiterListeAchats(req('POST', `/partage/${id}/reserver`, { article: 'a', nom: 'Sophie' }), opts);
  assert.equal(r1.status, 200);
  const { jeton } = await r1.json();
  assert.equal((await traiterListeAchats(req('POST', `/partage/${id}/reserver`, { article: 'a', nom: 'Marc' }), opts)).status, 409);
  assert.equal((await traiterListeAchats(req('POST', `/partage/${id}/reserver`, { article: 'b', nom: 'Marc' }), opts)).status, 409, 'déjà acheté');
  assert.equal((await traiterListeAchats(req('POST', `/partage/${id}/reserver`, { article: 'a', nom: '' }), opts)).status, 400, 'prénom obligatoire');
  const public1 = await (await traiterListeAchats(req('GET', `/partage/${id}`), opts)).json();
  assert.equal(public1.reservations.a.nom, 'Sophie');
  assert.equal(JSON.stringify(public1).includes('empreinte'), false);
  // Le propriétaire relit ses réservations ; une republication les garde pour les articles encore présents.
  const lire = await (await traiterListeAchats(req('POST', '/partage/lire', { listeId: 'l2', sel: 'abcdefgh12' }, code), opts)).json();
  assert.equal(lire.reservations.a.nom, 'Sophie');
  // Annulation : mauvais jeton refusé, bon jeton accepté.
  assert.equal((await traiterListeAchats(req('POST', `/partage/${id}/liberer`, { article: 'a', jeton: 'faux' }), opts)).status, 403);
  assert.equal((await traiterListeAchats(req('POST', `/partage/${id}/liberer`, { article: 'a', jeton }), opts)).status, 200);
  // Arrêt du partage : le lien ne marche plus.
  assert.equal((await traiterListeAchats(req('POST', '/partage/retirer', { listeId: 'l2', sel: 'abcdefgh12' }, code), opts)).status, 200);
  assert.equal((await traiterListeAchats(req('GET', `/partage/${id}`), opts)).status, 404);
});

test('partage : identifiant propre à l\'acheteur, à la liste et au sel ; réservations d\'un article retiré oubliées', async () => {
  const s = memoire();
  const code = genererCode(SECRET, 'PNR');
  const n = normaliser(code);
  const acces = { produit: 'PNR', id: n.slice(3, 11) };
  assert.notEqual(idPartage(SECRET, acces, 'l2', 'sel1sel1'), idPartage(SECRET, acces, 'l2', 'sel2sel2'));
  assert.notEqual(idPartage(SECRET, acces, 'l2', 'sel1sel1'), idPartage(SECRET, acces, 'l3', 'sel1sel1'));
  const opts = { secret: SECRET, stockage: s };
  const { id } = await (await traiterListeAchats(req('PUT', '/partage', { listeId: 'l2', sel: 'abcdefgh12', liste: LISTE }, code), opts)).json();
  assert.equal(id, idPartage(SECRET, acces, 'l2', 'abcdefgh12'));
  await traiterListeAchats(req('POST', `/partage/${id}/reserver`, { article: 'a', nom: 'Sophie' }), opts);
  const sansA = { ...LISTE, articles: LISTE.articles.filter((a) => a.id !== 'a') };
  const r = await (await traiterListeAchats(req('PUT', '/partage', { listeId: 'l2', sel: 'abcdefgh12', liste: sansA }, code), opts)).json();
  assert.deepEqual(r.reservations, {});
  assert.equal(nettoyerListe({ articles: 'x' }), null);
  assert.equal((await traiterListeAchats(req('GET', '/partage/zzz'), opts)).status, 404);
  assert.equal((await traiterListeAchats(req('GET', '/partage/0123456789abcdef0123456789abcdef'), opts)).status, 404);
});
