// Liste d'achats QME (PNR) : liste partagée par lien, avec « réservé par » pour les cadeaux.
//
// Le propriétaire (jeton du template dans l'en-tête X-Code, comme /api/templates/donnees) publie un instantané de
// l'une de ses listes ; l'identifiant public est dérivé de son accès, de la liste et d'un sel (HMAC) : changer le sel
// crée un nouveau lien et l'ancien cesse de fonctionner. Les invités, sans compte, lisent la liste et réservent un
// article sous un prénom ; chacun reçoit un jeton qui lui permet d'annuler sa propre réservation.
// Aucune donnée n'est envoyée ailleurs ; aucune IA. Stockage : clé `partage/<id>`.
//
// Routes (préfixe /api/liste-achats) :
//  PUT    /partage                   { listeId, sel, liste }  (X-Code)  → { ok, id, reservations }
//  POST   /partage/lire              { listeId, sel }         (X-Code)  → { id, reservations } (404 si non publié)
//  POST   /partage/retirer           { listeId, sel }         (X-Code)  → { ok }
//  GET    /partage/<id>                                                 → { liste, reservations } (public)
//  POST   /partage/<id>/reserver     { article, nom }                   → { ok, jeton } ou 409 déjà réservé
//  POST   /partage/<id>/liberer      { article, jeton }                 → { ok }
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { verifierCode, verifierCodeEssai } from './templates-acces.mjs';

export const PRODUIT_LISTE = 'PNR';
export const LIMITES = { corps: 200_000, articles: 300, liens: 8, texte: 120, nom: 40, url: 600 };

const json = (statut, corps) => new Response(JSON.stringify(corps), {
  status: statut,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const texte = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const montant = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e7 ? Math.round(v * 100) / 100 : null);
const urlSure = (u) => { const s = texte(u, LIMITES.url); return /^https?:\/\/[^\s"<>]+$/i.test(s) ? s : ''; };
const hacher = (secret, jeton) => createHmac('sha256', secret).update(`pnr-resa:${jeton}`).digest('hex');

// Accès du propriétaire : code interne PNR (acheteur, pack, administrateur) ou code d'essai PNR.
export function proprietaire(secret, jeton, revoques = []) {
  const a = verifierCode(secret, jeton, revoques) || verifierCodeEssai(secret, jeton, revoques);
  return a && a.produit === PRODUIT_LISTE ? a : null;
}
export const idPartage = (secret, acces, listeId, sel) => createHmac('sha256', secret).update(`pnr-partage:${acces.produit}:${acces.id}:${listeId}:${sel}`).digest('hex').slice(0, 32);

// Instantané reçu du client, réduit à ce qu'un invité doit voir (jamais de note ni de prix payé).
export function nettoyerListe(l) {
  if (!l || typeof l !== 'object' || !Array.isArray(l.articles)) return null;
  return {
    nom: texte(l.nom, 60) || 'Liste',
    prenom: texte(l.prenom, LIMITES.nom),
    articles: l.articles.slice(0, LIMITES.articles).filter((a) => a && typeof a === 'object' && texte(a.id, 40)).map((a) => ({
      id: texte(a.id, 40),
      nom: texte(a.nom, LIMITES.texte) || 'Article',
      cat: texte(a.cat, 40),
      prio: [1, 2, 3].includes(a.prio) ? a.prio : 2,
      qte: Number.isInteger(a.qte) && a.qte > 0 && a.qte < 1000 ? a.qte : 1,
      prix: montant(a.prix),
      liens: (Array.isArray(a.liens) ? a.liens : []).slice(0, LIMITES.liens).map((x) => ({ magasin: texte(x?.magasin, 60), url: urlSure(x?.url), prix: montant(x?.prix) })).filter((x) => x.url),
      achete: a.achete === true,
    })),
  };
}
// Réservations publiques : prénom et date, jamais le jeton (seul son empreinte est gardée).
const publiques = (r = {}) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { nom: v.nom, le: v.le }]));

export async function traiterListeAchats(requete, { secret, revoques = [], stockage, maintenant = () => new Date() }) {
  if (!secret) return json(503, { erreur: 'Service non configuré' });
  const chemin = new URL(requete.url).pathname.replace(/^\/api\/liste-achats/, '').replace(/\/$/, '');
  let corps = {};
  if (requete.method === 'POST' || requete.method === 'PUT') {
    const t = await requete.text();
    if (t.length > LIMITES.corps) return json(413, { erreur: 'Liste trop volumineuse' });
    try { corps = JSON.parse(t || '{}') || {}; } catch { return json(400, { erreur: 'JSON invalide' }); }
  }

  // ----- Propriétaire -----
  if (['/partage', '/partage/lire', '/partage/retirer'].includes(chemin)) {
    const acces = proprietaire(secret, requete.headers.get('x-code'), revoques);
    if (!acces) return json(401, { erreur: 'Accès refusé' });
    const listeId = texte(corps.listeId, 40), sel = texte(corps.sel, 40);
    if (!listeId || !/^[a-z0-9]{8,40}$/.test(sel)) return json(400, { erreur: 'Liste ou sel manquant' });
    const id = idPartage(secret, acces, listeId, sel);
    const cle = `partage/${id}`;
    const actuel = await stockage.get(cle);
    if (chemin === '/partage' && requete.method === 'PUT') {
      const liste = nettoyerListe(corps.liste);
      if (!liste) return json(400, { erreur: 'Liste invalide' });
      // Réservations gardées seulement pour les articles encore présents.
      const ids = new Set(liste.articles.map((a) => a.id));
      const reservations = Object.fromEntries(Object.entries(actuel?.reservations || {}).filter(([k]) => ids.has(k)));
      await stockage.set(cle, { liste, reservations, majLe: maintenant().toISOString() });
      return json(200, { ok: true, id, reservations: publiques(reservations) });
    }
    if (chemin === '/partage/lire' && requete.method === 'POST') {
      if (!actuel) return json(404, { erreur: 'Liste non publiée' });
      return json(200, { id, reservations: publiques(actuel.reservations) });
    }
    if (chemin === '/partage/retirer' && requete.method === 'POST') {
      if (actuel) await stockage.supprimer(cle);
      return json(200, { ok: true });
    }
    return json(405, { erreur: 'Méthode non permise' });
  }

  // ----- Invités -----
  const m = chemin.match(/^\/partage\/([a-f0-9]{32})(?:\/(reserver|liberer))?$/);
  if (!m) return json(404, { erreur: 'Route inconnue' });
  const cle = `partage/${m[1]}`;
  const donnees = await stockage.get(cle);
  if (!donnees) return json(404, { erreur: 'Cette liste n\'est plus partagée.' });
  if (!m[2]) {
    if (requete.method !== 'GET') return json(405, { erreur: 'Méthode non permise' });
    return json(200, { liste: donnees.liste, reservations: publiques(donnees.reservations) });
  }
  if (requete.method !== 'POST') return json(405, { erreur: 'Méthode non permise' });
  const article = texte(corps.article, 40);
  const cible = donnees.liste.articles.find((a) => a.id === article);
  if (!cible) return json(404, { erreur: 'Article introuvable : la liste a changé, recharge la page.' });
  donnees.reservations = donnees.reservations || {};
  if (m[2] === 'reserver') {
    const nom = texte(corps.nom, LIMITES.nom);
    if (!nom) return json(400, { erreur: 'Indique ton prénom.' });
    if (cible.achete) return json(409, { erreur: 'Cet article est déjà acheté.' });
    if (donnees.reservations[article]) return json(409, { erreur: `Déjà réservé par ${donnees.reservations[article].nom}.`, reservations: publiques(donnees.reservations) });
    const jeton = randomBytes(16).toString('hex');
    donnees.reservations[article] = { nom, le: maintenant().toISOString(), empreinte: hacher(secret, jeton) };
    await stockage.set(cle, donnees);
    return json(200, { ok: true, jeton, reservations: publiques(donnees.reservations) });
  }
  // Libérer : seulement avec le jeton reçu au moment de la réservation.
  const r = donnees.reservations[article];
  if (!r) return json(200, { ok: true, reservations: publiques(donnees.reservations) });
  const attendue = Buffer.from(r.empreinte || '', 'hex');
  const donnee = Buffer.from(hacher(secret, texte(corps.jeton, 64)), 'hex');
  if (attendue.length !== donnee.length || !timingSafeEqual(attendue, donnee)) return json(403, { erreur: 'Seule la personne qui a réservé peut annuler, depuis le même appareil.' });
  delete donnees.reservations[article];
  await stockage.set(cle, donnees);
  return json(200, { ok: true, reservations: publiques(donnees.reservations) });
}
