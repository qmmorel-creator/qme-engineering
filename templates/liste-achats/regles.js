// Liste d'achats QME · règles métier pures (aucun accès au DOM, au stockage ni au réseau).
// Chargé tel quel par le navigateur (window.PNR) et par les tests Node (vm). Aucune IA : que du calcul.
// Dates locales « AAAA-MM-JJ », comparables comme des chaînes ; montants en euros (nombres, centimes arrondis).
//
// Un article : { id, liste, nom, cat, statut, prio (1 haute, 2 moyenne, 3 basse), qte, prixEstime (unitaire),
// budgetMax (total de la ligne), prixPaye (total), dateAchat, datePrevue, magasin, lien, note,
// liens: [{ id, magasin, url, prix, le }] (prix relevés à la main), prixCible, historique: [{ le, prix, magasin }],
// dateReception, retourJours, garantieMois, recurrence: { n, unite: 'semaine' | 'mois' | 'an' } | null,
// suite (id de l'achat récurrent suivant, déjà créé), creeLe }.
(function (racine) {
  'use strict';

  const STATUTS = ['idee', 'a-acheter', 'promo', 'commande', 'recu', 'abandonne'];
  const ACHETES = ['commande', 'recu'];
  const A_FAIRE = ['a-acheter', 'promo'];
  const UNITES = ['semaine', 'mois', 'an'];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const versDate = (s) => { const [a, m, j] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, j); };
  const ajout = (s, n) => { const d = versDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const ecart = (a, b) => Math.round((versDate(b) - versDate(a)) / 86400000);
  // Ajout de mois sans débordement : le 31 janvier + 1 mois donne le 28 (ou 29) février.
  const ajoutMois = (s, n) => {
    const d = versDate(s), jour = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const dernier = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(jour, dernier));
    return iso(d);
  };
  const nouvelId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const texte = (v, max = 200) => String(v ?? '').trim().slice(0, max);
  const estDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const date = (s) => (estDate(s) ? String(s) : '');
  const cleNom = (s) => texte(s).toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const arrondi = (n) => Math.round(n * 100) / 100;
  // Montant saisi : nombre positif ou null (« 12,50 », « 12.5 », « 1 299 € » acceptés).
  function montant(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : Number(String(v).replace(/[\s €]/g, '').replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? arrondi(n) : null;
  }
  const entier = (v, min, max, defaut) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut; };
  const lienValide = (u) => /^https?:\/\/[^\s]+$/i.test(String(u || '').trim());

  // ---------- Montants d'un article ----------
  // Prix relevé le plus bas parmi les liens (le « moins cher », mis en avant), ou null.
  function lienMoinsCher(a) {
    const l = (a.liens || []).filter((x) => x.prix !== null && x.prix !== undefined);
    if (!l.length) return null;
    return l.reduce((m, x) => (x.prix < m.prix ? x : m));
  }
  // Prix unitaire de référence : estimé saisi, sinon le prix relevé le plus bas.
  const prixUnitaire = (a) => (a.prixEstime ?? lienMoinsCher(a)?.prix ?? null);
  // Montant prévu de la ligne : prix unitaire × quantité, sinon le budget max, sinon 0.
  function prevu(a) {
    const u = prixUnitaire(a);
    if (u !== null) return arrondi(u * (a.qte || 1));
    return a.budgetMax ?? 0;
  }
  const estAchete = (a) => ACHETES.includes(a.statut);
  const estAFaire = (a) => A_FAIRE.includes(a.statut);
  const estActif = (a) => a.statut !== 'abandonne';
  // Montant engagé : le prix payé s'il est connu une fois acheté, sinon le prévu.
  const engage = (a) => (estAchete(a) && a.prixPaye !== null && a.prixPaye !== undefined ? a.prixPaye : prevu(a));
  // Dépassement du budget max : le montant engagé (payé, sinon prévu) le dépasse.
  const depasseBudget = (a) => a.budgetMax !== null && a.budgetMax !== undefined && a.budgetMax > 0 && engage(a) > a.budgetMax + 0.004;
  // En retard : encore à acheter (ou en attente de promo) et date prévue dépassée.
  const enRetard = (a, t) => estAFaire(a) && !!a.datePrevue && a.datePrevue < t;
  const joursRetard = (a, t) => (enRetard(a, t) ? ecart(a.datePrevue, t) : 0);

  // ---------- Retour, garantie, prix cible ----------
  // Date limite de retour : réception + délai (14 jours par défaut, 0 = pas de retour possible).
  function limiteRetour(a) {
    if (a.statut !== 'recu' || !a.dateReception || !a.retourJours) return '';
    return ajout(a.dateReception, a.retourJours);
  }
  // Alerte de retour : { jours restants, niveau } tant que la limite n'est pas passée et qu'elle approche.
  function alerteRetour(a, t, seuil = 3) {
    const l = limiteRetour(a);
    if (!l || l < t) return null;
    const jours = ecart(t, l);
    return { limite: l, jours, urgent: jours <= seuil };
  }
  // Fin de garantie : date d'achat (ou de réception) + durée en mois.
  function finGarantie(a) {
    const depart = a.dateAchat || a.dateReception;
    if (!estAchete(a) || !depart || !a.garantieMois) return '';
    return ajoutMois(depart, a.garantieMois);
  }
  function alerteGarantie(a, t, seuil = 30) {
    const f = finGarantie(a);
    if (!f || f < t) return null;
    const jours = ecart(t, f);
    return jours <= seuil ? { fin: f, jours } : null;
  }
  // Prix cible atteint : encore à acheter, et le prix relevé le plus bas est au niveau de la cible ou en dessous.
  function cibleAtteinte(a) {
    if (!estAFaire(a) && a.statut !== 'idee') return null;
    if (a.prixCible === null || a.prixCible === undefined) return null;
    const m = lienMoinsCher(a);
    const dernier = (a.historique || []).at(-1);
    const actuel = m ? m.prix : dernier ? dernier.prix : null;
    if (actuel === null || actuel > a.prixCible) return null;
    return { prix: actuel, magasin: m ? m.magasin : dernier.magasin, cible: a.prixCible };
  }
  // Ajoute un relevé de prix à l'historique (un seul relevé par jour et par magasin : le dernier remplace).
  function noterPrix(a, prix, magasin, le) {
    const p = montant(prix);
    if (p === null || !estDate(le)) return false;
    a.historique = (a.historique || []).filter((h) => !(h.le === le && cleNom(h.magasin) === cleNom(magasin)));
    a.historique.push({ le, prix: p, magasin: texte(magasin, 60) });
    a.historique.sort((x, y) => (x.le < y.le ? -1 : x.le > y.le ? 1 : 0));
    return true;
  }

  // ---------- Actions ----------
  // Changement de statut : remplit ce qui manque (date d'achat, réception, prix payé) sans écraser une saisie.
  function changerStatut(a, statut, t) {
    if (!STATUTS.includes(statut)) return;
    a.statut = statut;
    if (estAchete(a)) {
      if (!a.dateAchat) a.dateAchat = t;
      if (a.prixPaye === null || a.prixPaye === undefined) { const p = prevu(a); a.prixPaye = p > 0 ? p : null; }
      if (!a.magasin) { const m = lienMoinsCher(a); if (m) { a.magasin = m.magasin; if (!a.lien) a.lien = m.url; } }
    }
    if (statut === 'recu' && !a.dateReception) a.dateReception = t;
  }
  // Bouton « Acheté » : un clic, l'article est reçu aujourd'hui, date d'achat et prix payé remplis.
  function marquerAchete(a, t) { changerStatut(a, 'recu', t); }

  // Achat récurrent : une fois acheté, l'achat suivant est créé (« À acheter », date décalée d'une période).
  function prochaineDate(a) {
    const r = a.recurrence;
    if (!r) return '';
    const depart = a.datePrevue || a.dateAchat;
    if (!depart) return '';
    if (r.unite === 'semaine') return ajout(depart, 7 * r.n);
    if (r.unite === 'an') return ajoutMois(depart, 12 * r.n);
    return ajoutMois(depart, r.n);
  }
  function regenererRecurrents(etat, t) {
    const crees = [];
    for (const a of [...etat.articles]) {
      if (!a.recurrence || a.suite || !estAchete(a)) continue;
      const suivant = {
        ...structuredCloneSimple(a), id: nouvelId(), statut: 'a-acheter', prixPaye: null, dateAchat: '', dateReception: '',
        datePrevue: prochaineDate(a) || t, suite: '', creeLe: t,
      };
      a.suite = suivant.id;
      etat.articles.push(suivant);
      crees.push(suivant);
    }
    return crees;
  }
  const structuredCloneSimple = (o) => JSON.parse(JSON.stringify(o));

  // ---------- Filtres et tri ----------
  function filtrer(etat, { liste = '', statut = '', cat = '', recherche = '', masquerClos = false } = {}) {
    const q = cleNom(recherche);
    return etat.articles.filter((a) => (!liste || a.liste === liste)
      && (!statut || (statut === 'actifs' ? estAFaire(a) || a.statut === 'idee' : a.statut === statut))
      && (!cat || a.cat === cat)
      && (!masquerClos || !(a.statut === 'abandonne' || (a.statut === 'recu' && !limiteRetour(a))))
      && (!q || cleNom([a.nom, a.magasin, a.note, ...(a.liens || []).map((l) => l.magasin)].join(' ')).includes(q)));
  }
  const RANG_STATUT = Object.fromEntries(STATUTS.map((s, i) => [s, i]));
  function trier(liste, tri, t) {
    const parDate = (a, b) => (a.datePrevue || '9999') < (b.datePrevue || '9999') ? -1 : (a.datePrevue || '9999') > (b.datePrevue || '9999') ? 1 : 0;
    const f = {
      date: (a, b) => parDate(a, b) || a.prio - b.prio,
      prio: (a, b) => a.prio - b.prio || parDate(a, b),
      prix: (a, b) => engage(b) - engage(a),
      nom: (a, b) => a.nom.localeCompare(b.nom, 'fr'),
      statut: (a, b) => RANG_STATUT[a.statut] - RANG_STATUT[b.statut] || parDate(a, b),
    }[tri] || ((a, b) => parDate(a, b));
    // Tri par date ou priorité : retards en tête, puis ce qui reste à acheter, les idées, les commandés, les reçus,
    // les abandonnés ; les achats faits du plus récent au plus ancien.
    const groupe = (a) => (enRetard(a, t) ? 0 : estAFaire(a) ? 1 : a.statut === 'idee' ? 2 : a.statut === 'commande' ? 3 : a.statut === 'recu' ? 4 : 5);
    const recent = (a, b) => (a.dateAchat < b.dateAchat ? 1 : a.dateAchat > b.dateAchat ? -1 : 0);
    if (tri === 'date' || tri === 'prio') return [...liste].sort((a, b) => groupe(a) - groupe(b) || (groupe(a) >= 3 ? recent(a, b) : f(a, b)));
    return [...liste].sort(f);
  }

  // ---------- Indicateurs et budget ----------
  const moisDe = (s) => String(s || '').slice(0, 7);
  function indicateurs(etat, t) {
    const L = etat.articles;
    const aFaire = L.filter(estAFaire);
    const mois = moisDe(t), d30 = ajout(t, 30);
    return {
      resteMontant: arrondi(aFaire.reduce((s, a) => s + prevu(a), 0)),
      resteNombre: aFaire.length,
      idees: L.filter((a) => a.statut === 'idee').length,
      payeMois: arrondi(L.filter((a) => estAchete(a) && moisDe(a.dateAchat) === mois).reduce((s, a) => s + engage(a), 0)),
      prevu30: arrondi(aFaire.filter((a) => a.datePrevue && a.datePrevue >= t && a.datePrevue <= d30).reduce((s, a) => s + prevu(a), 0)),
      prevu30Nombre: aFaire.filter((a) => a.datePrevue && a.datePrevue >= t && a.datePrevue <= d30).length,
      retards: aFaire.filter((a) => enRetard(a, t)).length,
    };
  }
  // Montant d'un mois : payé (achetés ce mois-là) + prévu restant (à acheter, date dans ce mois).
  function montantMois(etat, mois, filtre = () => true) {
    let paye = 0, aVenir = 0;
    for (const a of etat.articles) {
      if (!filtre(a)) continue;
      if (estAchete(a) && moisDe(a.dateAchat) === mois) paye += engage(a);
      else if (estAFaire(a) && moisDe(a.datePrevue) === mois) aVenir += prevu(a);
    }
    return { paye: arrondi(paye), aVenir: arrondi(aVenir), total: arrondi(paye + aVenir) };
  }
  // Jauge de budget : { engagé, budget, part (0–1+), niveau : ok | attention (≥ 90 %) | depasse }.
  function jauge(engageMontant, budget) {
    if (!budget) return null;
    const part = engageMontant / budget;
    return { engage: engageMontant, budget, part, niveau: part > 1 ? 'depasse' : part >= 0.9 ? 'attention' : 'ok' };
  }
  function budgetMois(etat, t) { const m = montantMois(etat, moisDe(t)); return { ...m, jauge: jauge(m.total, etat.budgetMensuel) }; }
  function budgetsCategories(etat, t) {
    return etat.categories.map((c) => { const m = montantMois(etat, moisDe(t), (a) => a.cat === c.id); return { cat: c, ...m, jauge: jauge(m.total, c.budget) }; });
  }
  // Courbe sur 12 mois (6 passés, le mois en cours, 5 à venir) : prévu par mois (date prévue, hors abandonnés) et payé (date d'achat).
  function douzeMois(etat, t) {
    const premier = `${moisDe(t)}-01`;
    const mois = [];
    for (let i = -6; i <= 5; i++) mois.push(moisDe(ajoutMois(premier, i)));
    return mois.map((m) => ({
      mois: m,
      prevu: arrondi(etat.articles.filter((a) => estActif(a) && moisDe(a.datePrevue) === m).reduce((s, a) => s + prevu(a), 0)),
      paye: arrondi(etat.articles.filter((a) => estAchete(a) && moisDe(a.dateAchat) === m).reduce((s, a) => s + engage(a), 0)),
    }));
  }
  function repartitionStatuts(etat) {
    return STATUTS.map((s) => { const l = etat.articles.filter((a) => a.statut === s); return { statut: s, nombre: l.length, montant: arrondi(l.reduce((x, a) => x + engage(a), 0)) }; });
  }
  function repartitionCategories(etat) {
    return etat.categories.map((c) => { const l = etat.articles.filter((a) => a.cat === c.id && estActif(a)); return { cat: c, nombre: l.length, montant: arrondi(l.reduce((x, a) => x + engage(a), 0)) }; })
      .filter((r) => r.nombre).sort((a, b) => b.montant - a.montant);
  }
  // Économies : écart prévu − payé sur les achats dont on connaît une estimation ; montant des achats abandonnés.
  function economies(etat) {
    const compares = etat.articles.filter((a) => estAchete(a) && a.prixPaye !== null && a.prixPaye !== undefined && (prixUnitaire(a) !== null || a.budgetMax));
    const ecartTotal = arrondi(compares.reduce((s, a) => s + (prevu(a) - a.prixPaye), 0));
    const abandonnes = etat.articles.filter((a) => a.statut === 'abandonne');
    return { ecart: ecartTotal, nombre: compares.length, abandonnes: arrondi(abandonnes.reduce((s, a) => s + prevu(a), 0)), nombreAbandonnes: abandonnes.length };
  }

  // ---------- Échéancier et calendrier ----------
  function echeancier(etat, t, liste = '') {
    const L = etat.articles.filter((a) => (estAFaire(a) || a.statut === 'idee') && (!liste || a.liste === liste));
    const groupes = new Map();
    for (const a of trier(L, 'date', t)) {
      const k = a.datePrevue ? moisDe(a.datePrevue) : 'sans';
      if (!groupes.has(k)) groupes.set(k, []);
      groupes.get(k).push(a);
    }
    const cles = [...groupes.keys()].sort((a, b) => (a === 'sans' ? 1 : b === 'sans' ? -1 : a < b ? -1 : 1));
    return cles.map((k) => ({ mois: k, articles: groupes.get(k), total: arrondi(groupes.get(k).reduce((s, a) => s + prevu(a), 0)) }));
  }
  const premierDuMois = (s) => `${String(s).slice(0, 7)}-01`;
  const moisSuivant = (s, n) => ajoutMois(premierDuMois(s), n);
  function grilleMois(premier) {
    const d = versDate(premierDuMois(premier));
    const decalage = (d.getDay() + 6) % 7;
    const debut = ajout(iso(d), -decalage);
    const nbJours = ecart(iso(d), moisSuivant(premier, 1));
    const total = Math.ceil((decalage + nbJours) / 7) * 7;
    const semaines = [];
    for (let i = 0; i < total; i++) { if (i % 7 === 0) semaines.push([]); semaines.at(-1).push(ajout(debut, i)); }
    return semaines;
  }
  // Événements du calendrier : achat prévu (à faire ou idée), limite de retour, fin de garantie.
  function evenements(etat, liste = '') {
    const ev = {};
    const pousser = (d, e) => { if (!d) return; (ev[d] = ev[d] || []).push(e); };
    for (const a of etat.articles) {
      if (liste && a.liste !== liste) continue;
      if (estAFaire(a) || a.statut === 'idee') pousser(a.datePrevue, { type: 'achat', article: a });
      pousser(limiteRetour(a), { type: 'retour', article: a });
      pousser(finGarantie(a), { type: 'garantie', article: a });
    }
    return ev;
  }

  // ---------- Alertes ----------
  function alertes(etat, t) {
    const l = [];
    for (const a of etat.articles) {
      if (enRetard(a, t)) l.push({ type: 'retard', article: a, jours: joursRetard(a, t) });
      const r = alerteRetour(a, t, etat.alerteRetourJours);
      if (r && r.urgent) l.push({ type: 'retour', article: a, ...r });
      const g = alerteGarantie(a, t, etat.alerteGarantieJours);
      if (g) l.push({ type: 'garantie', article: a, ...g });
      const c = cibleAtteinte(a);
      if (c) l.push({ type: 'cible', article: a, ...c });
      if (estAFaire(a) && depasseBudget(a)) l.push({ type: 'budget', article: a });
    }
    const ordre = { retour: 0, cible: 1, retard: 2, garantie: 3, budget: 4 };
    return l.sort((x, y) => ordre[x.type] - ordre[y.type]);
  }

  // ---------- Partage ----------
  // Instantané publié pour une liste partagée : ni notes, ni prix payés, ni dates d'achat. Les achats déjà faits
  // apparaissent comme « déjà acheté » pour qu'un invité ne les offre pas en double ; les abandonnés sont retirés.
  function instantanePartage(etat, listeId, { prix = true } = {}) {
    const liste = etat.listes.find((l) => l.id === listeId);
    if (!liste) return null;
    const cats = Object.fromEntries(etat.categories.map((c) => [c.id, c.nom]));
    return {
      nom: liste.nom,
      prenom: texte(etat.prenom, 40),
      articles: etat.articles.filter((a) => a.liste === listeId && a.statut !== 'abandonne').map((a) => ({
        id: a.id, nom: a.nom, cat: cats[a.cat] || '', prio: a.prio, qte: a.qte,
        prix: prix ? prixUnitaire(a) : null,
        liens: (a.liens || []).filter((x) => lienValide(x.url)).map((x) => ({ magasin: x.magasin, url: x.url, prix: prix ? x.prix : null })).slice(0, 8),
        achete: estAchete(a),
      })),
    };
  }

  // ---------- Normalisation ----------
  function couleurDuRang(i, couleurs) { return couleurs[i % couleurs.length]; }
  function normaliserArticle(x, etat, t) {
    const a = x && typeof x === 'object' ? x : {};
    const cats = etat.categories.map((c) => c.id);
    const listes = etat.listes.map((l) => l.id);
    const r = a.recurrence && typeof a.recurrence === 'object' && UNITES.includes(a.recurrence.unite) ? { n: entier(a.recurrence.n, 1, 99, 1), unite: a.recurrence.unite } : null;
    return {
      id: texte(a.id, 40) || nouvelId(),
      liste: listes.includes(a.liste) ? a.liste : listes[0],
      nom: texte(a.nom, 120) || 'Article',
      cat: cats.includes(a.cat) ? a.cat : (cats.at(-1) || ''),
      statut: STATUTS.includes(a.statut) ? a.statut : 'a-acheter',
      prio: [1, 2, 3].includes(Number(a.prio)) ? Number(a.prio) : 2,
      qte: entier(a.qte, 1, 999, 1),
      prixEstime: montant(a.prixEstime),
      budgetMax: montant(a.budgetMax),
      prixPaye: montant(a.prixPaye),
      dateAchat: date(a.dateAchat),
      datePrevue: date(a.datePrevue),
      magasin: texte(a.magasin, 60),
      lien: lienValide(a.lien) ? texte(a.lien, 600) : '',
      note: texte(a.note, 600),
      liens: (Array.isArray(a.liens) ? a.liens : []).filter((l) => l && typeof l === 'object').slice(0, 20).map((l) => ({
        id: texte(l.id, 40) || nouvelId(), magasin: texte(l.magasin, 60), url: lienValide(l.url) ? texte(l.url, 600) : '', prix: montant(l.prix), le: date(l.le),
      })),
      prixCible: montant(a.prixCible),
      historique: (Array.isArray(a.historique) ? a.historique : []).filter((h) => h && estDate(h.le) && montant(h.prix) !== null).slice(-120)
        .map((h) => ({ le: h.le, prix: montant(h.prix), magasin: texte(h.magasin, 60) })).sort((p, q) => (p.le < q.le ? -1 : p.le > q.le ? 1 : 0)),
      dateReception: date(a.dateReception),
      retourJours: a.retourJours === undefined || a.retourJours === null || a.retourJours === '' ? etat.retourJours : entier(a.retourJours, 0, 365, etat.retourJours),
      garantieMois: a.garantieMois ? entier(a.garantieMois, 0, 240, 0) : 0,
      recurrence: r,
      suite: texte(a.suite, 40),
      creeLe: date(a.creeLe) || t,
    };
  }
  function normaliserEtat(d, t, B) {
    const s = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    const etat = {
      version: 1,
      prenom: texte(s.prenom, 40),
      tutorielVu: s.tutorielVu === true,
      budgetMensuel: montant(s.budgetMensuel),
      retourJours: entier(s.retourJours, 0, 365, B.retourJours),
      alerteRetourJours: entier(s.alerteRetourJours, 0, 60, B.alerteRetourJours),
      alerteGarantieJours: entier(s.alerteGarantieJours, 0, 365, B.alerteGarantieJours),
      categories: [],
      listes: [],
      articles: [],
    };
    const cats = Array.isArray(s.categories) && s.categories.length ? s.categories : B.categories.map((nom, i) => ({ id: `c${i + 1}`, nom }));
    const vus = new Set();
    cats.forEach((c, i) => {
      if (!c || typeof c !== 'object') return;
      const id = texte(c.id, 40) || nouvelId();
      if (vus.has(id)) return; vus.add(id);
      etat.categories.push({ id, nom: texte(c.nom, 40) || 'Catégorie', couleur: B.couleurs.some((x) => x.id === c.couleur) ? c.couleur : couleurDuRang(i, B.couleurs).id, budget: montant(c.budget) });
    });
    if (!etat.categories.length) etat.categories.push({ id: 'c1', nom: 'Autre', couleur: B.couleurs[0].id, budget: null });
    const listes = Array.isArray(s.listes) && s.listes.length ? s.listes : [{ id: 'l1', nom: 'Mes achats' }];
    listes.forEach((l, i) => {
      if (!l || typeof l !== 'object') return;
      const id = texte(l.id, 40) || nouvelId();
      if (etat.listes.some((x) => x.id === id)) return;
      const p = l.partage && typeof l.partage === 'object' ? l.partage : null;
      etat.listes.push({
        id, nom: texte(l.nom, 60) || 'Liste', couleur: B.couleurs.some((x) => x.id === l.couleur) ? l.couleur : couleurDuRang(i, B.couleurs).id,
        partage: p && /^[a-z0-9]{8,40}$/.test(String(p.sel || '')) ? {
          sel: p.sel, id: /^[a-f0-9]{16,64}$/.test(String(p.id || '')) ? p.id : '', prix: p.prix !== false, masquerNoms: p.masquerNoms === true,
          reservations: p.reservations && typeof p.reservations === 'object' ? Object.fromEntries(Object.entries(p.reservations).slice(0, 500).map(([k, v]) => [texte(k, 40), { nom: texte(v?.nom, 40), le: texte(v?.le, 30) }])) : {},
        } : null,
      });
    });
    if (!etat.listes.length) etat.listes.push({ id: 'l1', nom: 'Mes achats', couleur: B.couleurs[0].id, partage: null });
    etat.articles = (Array.isArray(s.articles) ? s.articles : []).slice(0, 3000).map((a) => normaliserArticle(a, etat, t));
    if (s.majLe) etat.majLe = s.majLe;
    return etat;
  }

  // ---------- Export CSV ----------
  function versCsv(etat, articles = etat.articles) {
    const champ = (v) => { const x = String(v ?? ''); return /[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const num = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
    const cat = (id) => etat.categories.find((c) => c.id === id)?.nom || '';
    const liste = (id) => etat.listes.find((l) => l.id === id)?.nom || '';
    const nomStatut = { idee: 'Idée', 'a-acheter': 'À acheter', promo: 'Attente promo', commande: 'Commandé', recu: 'Reçu', abandonne: 'Abandonné' };
    const tete = ['Liste', 'Article', 'Catégorie', 'Statut', 'Priorité', 'Quantité', 'Prix estimé unitaire', 'Budget max', 'Montant prévu', 'Prix payé total', 'Date prévue', 'Date d\'achat', 'Magasin', 'Lien', 'Moins cher relevé', 'Prix cible', 'Limite de retour', 'Fin de garantie', 'Note'];
    const lignes = articles.map((a) => { const m = lienMoinsCher(a); return [liste(a.liste), a.nom, cat(a.cat), nomStatut[a.statut], ['', 'Haute', 'Moyenne', 'Basse'][a.prio], a.qte, num(a.prixEstime), num(a.budgetMax), num(prevu(a)), num(a.prixPaye), a.datePrevue, a.dateAchat, a.magasin, a.lien, m ? `${m.magasin} ${num(m.prix)}` : '', num(a.prixCible), limiteRetour(a), finGarantie(a), a.note]; });
    return [tete, ...lignes].map((l) => l.map(champ).join(';')).join('\n');
  }

  racine.PNR = {
    STATUTS, ACHETES, A_FAIRE, UNITES, iso, versDate, ajout, ajoutMois, ecart, nouvelId, cleNom, montant, lienValide, texte,
    lienMoinsCher, prixUnitaire, prevu, engage, estAchete, estAFaire, estActif, depasseBudget, enRetard, joursRetard,
    limiteRetour, alerteRetour, finGarantie, alerteGarantie, cibleAtteinte, noterPrix,
    changerStatut, marquerAchete, prochaineDate, regenererRecurrents,
    filtrer, trier, indicateurs, montantMois, jauge, budgetMois, budgetsCategories, douzeMois, repartitionStatuts, repartitionCategories, economies,
    echeancier, premierDuMois, moisSuivant, grilleMois, evenements, alertes, instantanePartage,
    couleurDuRang, normaliserArticle, normaliserEtat, versCsv,
  };
})(typeof window !== 'undefined' ? window : globalThis);
