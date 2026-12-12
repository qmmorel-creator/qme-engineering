// Liste d'achats QME : achats prévus, liens et prix relevés, statuts, budget mensuel et par catégorie, courbe sur 12 mois,
// échéancier et calendrier, listes multiples, liste partagée par lien (« réservé par »), garanties, achats récurrents.
// Données synchronisées par clé de licence. Aucune IA intégrée (décision de Quentin du 12/12/2026) : les recherches
// sont de simples liens vers les sites marchands, les prix sont relevés à la main.
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.PNR;
  const API = '/api/templates';
  const API_LISTE = '/api/liste-achats';
  const PRODUIT = 'PNR';
  const CLE_CODE = 'qme-pnr-code';
  const CLE_CACHE = 'qme-pnr-cache';
  const CLE_DEMO = 'qme-pnr-demo';
  const CLE_AFFICHAGE = 'qme-pnr-affichage';
  const CLE_ACCUEIL = 'qme-pnr-ecran-accueil';
  const CLE_RESA = 'qme-pnr-reservations';
  const CLE_INVITE = 'qme-pnr-invite';
  const CODE_DEMO = 'DEMO';

  // ---------- Outils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pluriel = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
  const stock = {
    lire(cle) { try { const v = localStorage.getItem(cle) ?? sessionStorage.getItem(cle); return v ? JSON.parse(v) : null; } catch { return null; } },
    ecrire(cle, v, session = false) { try { (session ? sessionStorage : localStorage).setItem(cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
    suppr(cle) { try { localStorage.removeItem(cle); sessionStorage.removeItem(cle); } catch { /* idem */ } },
  };
  const auj = () => R.iso(new Date());
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => R.versDate(s).toLocaleDateString('fr-FR', o);
  const fmtLong = (s) => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
  const euros = (n) => (n === null || n === undefined ? '—' : n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }));
  const nombreSaisie = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const majuscule = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const nomMois = (m, o = { month: 'long', year: 'numeric' }) => majuscule(R.versDate(`${m}-01`).toLocaleDateString('fr-FR', o));
  const MQ_TEL = matchMedia('(max-width: 720px)');
  const estTel = () => MQ_TEL.matches;
  const teinte = (id) => B.couleurs.find((c) => c.id === id) || B.couleurs[0];
  const styleCouleur = (id) => { const c = teinte(id); return `--c:${c.hex};--p:${c.teinte};--t:${c.texte}`; };
  const STATUT = Object.fromEntries(B.statuts.map((s) => [s.id, s]));
  const PRIO = { 1: 'haute', 2: 'moyenne', 3: 'basse' };
  const article = (id) => E.articles.find((a) => a.id === id);
  const categorie = (id) => E.categories.find((c) => c.id === id);
  const listeDe = (id) => E.listes.find((l) => l.id === id);
  const pastilleStatut = (s, mini = false) => `<span class="statut${mini ? ' mini' : ''}" style="${styleCouleur(STATUT[s].couleur)}"><i></i>${esc(STATUT[s].nom)}</span>`;

  // ---------- État ----------
  let E = null;
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true };
  let vue = 'liste';
  let annulation = null;
  // Préférences d'affichage propres à cet appareil (jamais enregistrées dans les données).
  const affichage = Object.assign({ liste: '', statut: '', cat: '', tri: 'date', masquerClos: false, recherche: '', echeancier: 'mois' }, stock.lire(CLE_AFFICHAGE) || {});
  const garderAffichage = () => stock.ecrire(CLE_AFFICHAGE, { liste: affichage.liste, statut: affichage.statut, cat: affichage.cat, tri: affichage.tri, masquerClos: affichage.masquerClos, echeancier: affichage.echeancier });
  let moisCal = R.premierDuMois(auj());

  const etatVide = () => R.normaliserEtat(null, auj(), B);
  const normaliser = (d) => R.normaliserEtat(d, auj(), B);

  function retenir() { annulation = structuredClone(E); }
  function annuler() {
    if (!annulation) return;
    E = annulation; annulation = null;
    sauver(); rendre();
    toast('Modification annulée.');
  }

  // ---------- Stockage et synchronisation ----------
  let minuterie = null, envoiEnCours = false, aRenvoyer = false, etatSync = 'ok';

  function cache(nonEnvoye = false) {
    if (session.demo) { stock.ecrire(CLE_DEMO, E); return; }
    stock.ecrire(CLE_CACHE, { code: session.code, jeton: session.jeton, etat: E, base: session.base, nonEnvoye }, !session.memoriser);
  }

  function sauver() {
    // Achats récurrents : l'achat suivant est créé dès que l'achat en cours est fait.
    const crees = R.regenererRecurrents(E, auj());
    if (crees.length) toast(`${pluriel(crees.length, 'achat récurrent ajouté', 'achats récurrents ajoutés')} pour la prochaine fois.`);
    cache(true);
    publierPartagesPlusTard();
    if (session.demo) return;
    majSync('attente');
    clearTimeout(minuterie);
    minuterie = setTimeout(envoyer, 600);
  }

  async function appel(chemin, options = {}, base = API) {
    const r = await fetch(base + chemin, { ...options, headers: { 'content-type': 'application/json', ...(session.jeton ? { 'x-code': session.jeton } : {}), ...(options.headers || {}) } });
    let corps = null;
    try { corps = await r.json(); } catch { /* corps vide */ }
    return { statut: r.status, corps };
  }

  async function envoyer() {
    if (session.demo) return;
    if (envoiEnCours) { aRenvoyer = true; return; }
    envoiEnCours = true;
    majSync('envoi');
    try {
      const { statut, corps } = await appel('/donnees', { method: 'PUT', body: JSON.stringify({ donnees: E, base: session.base }) });
      if (statut === 409) {
        E = normaliser(corps.donnees);
        session.base = corps.donnees.majLe;
        cache(false);
        rendre();
        toast('Un autre appareil a modifié ta liste entre-temps : sa version est affichée. Refais ta dernière action si elle manque.');
      } else if (statut === 401) {
        deconnecter('Ce code d\'accès n\'est plus valide.');
        return;
      } else if (statut !== 200) {
        throw new Error(String(statut));
      } else {
        session.base = corps.majLe;
        cache(false);
      }
      majSync('ok');
    } catch {
      majSync('horsligne');
    } finally {
      envoiEnCours = false;
      if (aRenvoyer) { aRenvoyer = false; envoyer(); }
    }
  }

  async function rafraichir() {
    if (session.demo || !session.code || etatSync !== 'ok' || envoiEnCours) return;
    try {
      const { statut, corps } = await appel('/donnees');
      if (statut === 200 && corps.donnees && corps.donnees.majLe !== session.base) {
        E = normaliser(corps.donnees);
        session.base = corps.donnees.majLe;
        cache(false);
        if (!modale().open) rendre();
      }
    } catch { majSync('horsligne'); }
  }

  function majSync(etat) {
    etatSync = etat;
    const el = $('.sync');
    if (!el) return;
    const libelles = { ok: 'Enregistré', attente: 'Modifié', envoi: 'Enregistrement…', horsligne: 'Hors ligne', demo: 'Démo locale' };
    el.dataset.etat = etat;
    el.querySelector('b').textContent = libelles[etat];
    el.title = etat === 'horsligne' ? 'Pas de connexion : tes modifications sont gardées sur cet appareil et seront envoyées au retour du réseau.' : libelles[etat];
  }

  // ---------- Connexion ----------
  const estCodeInterne = (n) => /^[A-Z]{3}/.test(n) && /[G-Z]/.test(n.slice(0, 3));
  function formaterCode(v) {
    const n = v.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (n === 'DEMO' || 'DEMO'.startsWith(n)) return n;
    if (estCodeInterne(n)) { const r = n.slice(0, 19); return [r.slice(0, 3), r.slice(3, 7), r.slice(7, 11), r.slice(11, 15), r.slice(15, 19)].filter(Boolean).join('-'); }
    const l = n.slice(0, 32);
    return [l.slice(0, 8), l.slice(8, 16), l.slice(16, 24), l.slice(24, 32)].filter(Boolean).join('-');
  }
  const codeComplet = (c) => { const n = c.replace(/-/g, ''); return (estCodeInterne(n) && n.length === 19) || (/^[0-9A-F]{32}$/.test(n)); };

  async function connecter(code, memoriser) {
    if (code.replace(/-/g, '') === CODE_DEMO) return ouvrirDemo();
    const { statut, corps } = await appel('/connexion', { method: 'POST', body: JSON.stringify({ code, produit: PRODUIT }) });
    if (statut === 401) throw new Error('Clé ou code inconnu. Copie-le depuis l\'e-mail reçu après ton achat.');
    if (statut !== 200) throw new Error(corps?.erreur || 'Le service ne répond pas. Réessaie dans un instant.');
    if (corps.produit !== PRODUIT) throw new Error('Cette clé ouvre un autre template QME : utilise la page qm-engineering.fr/connexion/.');
    session.code = code; session.jeton = corps.jeton; session.demo = false; session.memoriser = memoriser;
    stock.suppr(CLE_CODE);
    stock.ecrire(CLE_CODE, code, !memoriser);
    chargerDepuisServeur(corps.donnees);
  }

  function chargerDepuisServeur(donnees) {
    const c = stock.lire(CLE_CACHE);
    if (c && c.code === session.code && c.nonEnvoye && (!donnees || c.base === donnees.majLe)) {
      E = normaliser(c.etat); session.base = donnees?.majLe ?? null;
      demarrer(); envoyer();
      return;
    }
    E = donnees ? normaliser(donnees) : null;
    session.base = donnees?.majLe ?? null;
    if (E) { cache(false); demarrer(); } else ecranAccueil();
  }

  function ouvrirDemo(memoriser = true) {
    session.demo = true; session.code = null; session.jeton = null;
    if (memoriser) stock.ecrire(CLE_CODE, CODE_DEMO);
    if (new URLSearchParams(location.search).has('reinit')) stock.suppr(CLE_DEMO);
    E = stock.lire(CLE_DEMO) ? normaliser(stock.lire(CLE_DEMO)) : donneesDemo();
    cache();
    demarrer();
  }

  function deconnecter(message) {
    stock.suppr(CLE_CODE);
    if (!session.demo) stock.suppr(CLE_CACHE);
    session.code = null; session.jeton = null; session.demo = false; session.base = null; E = null;
    document.body.classList.remove('app');
    ecranConnexion(message);
  }

  // ---------- Données de démonstration ----------
  // Foyer fictif : une liste courante, une liste de Noël partagée (deux réservations) et une liste de déménagement.
  // Dates relatives à aujourd'hui ; achats payés sur six mois pour la courbe ; au moins un article dans chaque statut,
  // un retard, un dépassement de budget max, un prix cible atteint, un retour à faire sous 3 jours, une garantie
  // qui finit bientôt et deux achats récurrents.
  function donneesDemo() {
    const t = auj();
    const j = (n) => R.ajout(t, n);
    const m = (n) => R.ajoutMois(t, n);
    const cats = B.categories.map((nom, i) => ({ id: `c${i + 1}`, nom }));
    const C = Object.fromEntries(cats.map((c) => [c.nom, c.id]));
    cats.find((c) => c.nom === 'High-tech').budget = 400;
    cats.find((c) => c.nom === 'Maison').budget = 250;
    cats.find((c) => c.nom === 'Cadeaux').budget = 300;
    const listes = [
      { id: 'l1', nom: 'Mes achats' },
      { id: 'l2', nom: 'Noël', partage: { sel: 'demo0noel00', id: '', prix: true, masquerNoms: false, reservations: { n2: { nom: 'Tante Sophie', le: `${j(-3)}T18:20` }, n4: { nom: 'Marc', le: `${j(-1)}T09:05` } } } },
      { id: 'l3', nom: 'Déménagement' },
    ];
    const lien = (magasin, url, prix, n) => ({ magasin, url, prix, le: j(-n) });
    const h = (points) => points.map(([n, prix, magasin]) => ({ le: j(-n), prix, magasin }));
    const A = [
      // Mes achats
      { id: 'a1', liste: 'l1', nom: 'Casque à réduction de bruit', cat: C['High-tech'], statut: 'promo', prio: 2, prixEstime: 279, budgetMax: 250, prixCible: 240, datePrevue: j(12),
        liens: [lien('Darty', 'https://www.darty.com/nav/recherche?text=casque%20reduction%20de%20bruit', 279, 2), lien('Boulanger', 'https://www.boulanger.com/resultats?tr=casque%20reduction%20de%20bruit', 289, 2), lien('Amazon.fr', 'https://www.amazon.fr/s?k=casque+reduction+de+bruit', 238.9, 1)],
        historique: h([[62, 329, 'Darty'], [41, 299, 'Darty'], [20, 289, 'Boulanger'], [2, 279, 'Darty'], [1, 238.9, 'Amazon.fr']]), note: 'Comparer l\'autonomie et le confort avec lunettes.' },
      { id: 'a2', liste: 'l1', nom: 'Aspirateur balai', cat: C.Maison, statut: 'a-acheter', prio: 1, prixEstime: 349, budgetMax: 300, datePrevue: j(-4),
        liens: [lien('Boulanger', 'https://www.boulanger.com/resultats?tr=aspirateur%20balai', 349, 6), lien('Darty', 'https://www.darty.com/nav/recherche?text=aspirateur%20balai', 359, 6)], historique: h([[30, 369, 'Boulanger'], [6, 349, 'Boulanger']]) },
      { id: 'a3', liste: 'l1', nom: 'Chaussures de trail', cat: C.Sport, statut: 'a-acheter', prio: 2, prixEstime: 120, datePrevue: j(5), liens: [lien('Decathlon', 'https://www.decathlon.fr/search?Ntt=chaussures%20trail', 119.99, 4)] },
      { id: 'a4', liste: 'l1', nom: 'Lampe de bureau LED', cat: C.Bureau, statut: 'recu', prio: 3, prixEstime: 45, prixPaye: 39.9, dateAchat: j(-12), dateReception: j(-11), magasin: 'Ikea', lien: 'https://www.ikea.com/fr/fr/search/?q=lampe%20bureau' },
      { id: 'a5', liste: 'l1', nom: 'Jean brut', cat: C['Vêtements'], statut: 'recu', prio: 2, prixEstime: 80, prixPaye: 89, dateAchat: j(-13), dateReception: j(-12), magasin: 'Site de la marque', note: 'Taille un peu juste : retour possible.' },
      { id: 'a6', liste: 'l1', nom: 'Filtres de hotte', cat: C.Maison, statut: 'recu', prio: 3, qte: 2, prixEstime: 12.5, prixPaye: 25, dateAchat: m(-1), dateReception: m(-1), datePrevue: m(-1), magasin: 'Leroy Merlin', recurrence: { n: 3, unite: 'mois' } },
      { id: 'a7', liste: 'l1', nom: 'Lentilles de contact (3 mois)', cat: C['Santé'], statut: 'commande', prio: 1, prixEstime: 64, prixPaye: 58.5, dateAchat: j(-2), datePrevue: j(-2), magasin: 'Opticien en ligne', recurrence: { n: 3, unite: 'mois' } },
      { id: 'a8', liste: 'l1', nom: 'Ordinateur portable', cat: C['High-tech'], statut: 'recu', prio: 1, prixEstime: 1150, prixPaye: 1049, dateAchat: R.ajout(m(-24), 20), dateReception: R.ajout(m(-24), 22), garantieMois: 24, magasin: 'Fnac', retourJours: 14 },
      { id: 'a9', liste: 'l1', nom: 'Pneus hiver', cat: C.Voiture, statut: 'recu', prio: 1, qte: 4, prixEstime: 95, prixPaye: 356, dateAchat: m(-2), dateReception: m(-2), datePrevue: m(-2), magasin: 'Centre auto' },
      { id: 'a10', liste: 'l1', nom: 'Robot pâtissier', cat: C.Maison, statut: 'abandonne', prio: 3, prixEstime: 399, datePrevue: m(-1), note: 'Finalement pas utile.' },
      { id: 'a11', liste: 'l1', nom: 'Liseuse', cat: C.Loisirs, statut: 'idee', prio: 3, budgetMax: 150 },
      { id: 'a12', liste: 'l1', nom: 'Écran 27 pouces', cat: C.Bureau, statut: 'recu', prio: 2, prixEstime: 260, prixPaye: 229, dateAchat: m(-4), dateReception: m(-4), datePrevue: m(-4), garantieMois: 24, magasin: 'Boulanger' },
      { id: 'a13', liste: 'l1', nom: 'Veste de pluie', cat: C['Vêtements'], statut: 'recu', prio: 2, prixEstime: 90, prixPaye: 74.99, dateAchat: m(-5), dateReception: m(-5), datePrevue: m(-5), magasin: 'Decathlon' },
      { id: 'a14', liste: 'l1', nom: 'Disque dur externe 2 To', cat: C['High-tech'], statut: 'recu', prio: 2, prixEstime: 85, prixPaye: 79, dateAchat: m(-3), dateReception: m(-3), datePrevue: m(-3), magasin: 'Amazon.fr' },
      { id: 'a15', liste: 'l1', nom: 'Vélo d\'appartement', cat: C.Sport, statut: 'recu', prio: 2, prixEstime: 320, prixPaye: 299, dateAchat: m(-6), dateReception: m(-6), datePrevue: m(-6), magasin: 'Decathlon' },
      { id: 'a16', liste: 'l1', nom: 'Révision de la voiture', cat: C.Voiture, statut: 'a-acheter', prio: 2, prixEstime: 230, datePrevue: m(2), recurrence: { n: 1, unite: 'an' } },
      // Noël (liste partagée)
      { id: 'n1', liste: 'l2', nom: 'Jeu de société coopératif', cat: C.Cadeaux, statut: 'a-acheter', prio: 1, prixEstime: 39.9, datePrevue: j(9), liens: [lien('Fnac', 'https://www.fnac.com/SearchResult/ResultList.aspx?Search=jeu%20cooperatif', 39.9, 3)] },
      { id: 'n2', liste: 'l2', nom: 'Écharpe en laine', cat: C.Cadeaux, statut: 'a-acheter', prio: 2, prixEstime: 35, datePrevue: j(9) },
      { id: 'n3', liste: 'l2', nom: 'Coffret de thés', cat: C.Cadeaux, statut: 'recu', prio: 2, prixEstime: 28, prixPaye: 26, dateAchat: j(-6), dateReception: j(-5), magasin: 'Épicerie fine' },
      { id: 'n4', liste: 'l2', nom: 'Enceinte Bluetooth', cat: C['High-tech'], statut: 'a-acheter', prio: 2, prixEstime: 69, datePrevue: j(10), liens: [lien('Boulanger', 'https://www.boulanger.com/resultats?tr=enceinte%20bluetooth', 69, 5), lien('idealo', 'https://www.idealo.fr/prechcat.html?q=enceinte+bluetooth', 62.5, 5)] },
      { id: 'n5', liste: 'l2', nom: 'Livre de recettes', cat: C.Cadeaux, statut: 'idee', prio: 3, prixEstime: 25 },
      // Déménagement
      { id: 'd1', liste: 'l3', nom: 'Cartons de déménagement (lot de 20)', cat: C.Maison, statut: 'a-acheter', prio: 1, qte: 2, prixEstime: 34, datePrevue: m(1), liens: [lien('Leroy Merlin', 'https://www.leroymerlin.fr/resultats/?q=cartons%20demenagement', 34, 8)] },
      { id: 'd2', liste: 'l3', nom: 'Canapé convertible', cat: C.Maison, statut: 'idee', prio: 2, budgetMax: 900, datePrevue: m(2), liens: [lien('Ikea', 'https://www.ikea.com/fr/fr/search/?q=canape%20convertible', 649, 10)] },
      { id: 'd3', liste: 'l3', nom: 'Perceuse-visseuse', cat: C.Maison, statut: 'a-acheter', prio: 2, prixEstime: 89, budgetMax: 100, datePrevue: m(1), liens: [lien('Leroy Merlin', 'https://www.leroymerlin.fr/resultats/?q=perceuse%20visseuse', 89, 8)] },
      { id: 'd4', liste: 'l3', nom: 'Rideaux occultants', cat: C.Maison, statut: 'a-acheter', prio: 3, qte: 3, prixEstime: 29.99, datePrevue: m(3) },
    ];
    // Les achats déjà faits et récurrents ont déjà leur suite (créée à l'achat) : on la laisse se générer.
    const e = R.normaliserEtat({ prenom: 'Camille', tutorielVu: false, budgetMensuel: 600, categories: cats, listes, articles: A.map((a) => ({ creeLe: j(-30), ...a })) }, t, B);
    R.regenererRecurrents(e, t);
    e.tutorielVu = false;
    return e;
  }

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;

  function ecranConnexion(message = '') {
    document.title = 'Liste d\'achats · QME';
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        <svg class="formes" viewBox="0 0 560 200" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <rect x="20" y="70" width="110" height="110" fill="#1D4E89"/>
          <path d="M20 70h110v26H20Z" fill="#141414" opacity=".25"/>
          <path d="M180 180V90a60 60 0 0 1 120 0v90Z" fill="#F5B400"/>
          <circle cx="240" cy="92" r="18" fill="#F0EDE6"/>
          <path d="M350 180 440 30 530 180Z" fill="#D9302A"/>
          <rect x="420" y="120" width="40" height="40" fill="#F0EDE6"/>
        </svg>
        <div class="accroche">
          <p class="surtitre">Liste d'achats · budget · échéancier</p>
          <h1>Achète au bon moment, au bon prix.</h1>
          <p>Note ce que tu dois acheter et quand, relève les prix de plusieurs sites, suis ton budget du mois et n'oublie plus une date de retour ou une fin de garantie.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre ta liste</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après ton achat. Ta liste est enregistrée en ligne et te suit sur tous tes appareils.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir ma liste</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec des données d'exemple</button>
        <p class="mention">Pas encore de liste ? <a href="/catalogue/liste-achats/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans ton e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
      </section>
    </div>`;
    const champ = $('#code');
    champ.addEventListener('input', () => {
      const pos = champ.selectionStart === champ.value.length;
      champ.value = formaterCode(champ.value);
      if (pos) champ.setSelectionRange(champ.value.length, champ.value.length);
    });
    $('#form-code').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = formaterCode(champ.value);
      const err = $('#erreur-code');
      const bouton = e.target.querySelector('button[type=submit]');
      if (!codeComplet(code) && code !== CODE_DEMO) { err.textContent = 'Clé incomplète : elle compte 4 blocs de 8 caractères (copie-la depuis l\'e-mail de Gumroad).'; champ.focus(); return; }
      bouton.disabled = true; bouton.textContent = 'Vérification…'; err.textContent = '';
      try { await connecter(code, $('#memoriser').checked); } catch (x) {
        err.textContent = x.message === 'Failed to fetch' ? 'Pas de connexion internet. Réessaie une fois en ligne.' : x.message;
        bouton.disabled = false; bouton.textContent = 'Ouvrir ma liste'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  function ecranAccueil() {
    $('#racine').innerHTML = `<div class="accueil">
      <div class="accueil-tete"><span class="marque">${MARQUE}</span></div>
      <p class="surtitre">Bienvenue</p>
      <h1>On prépare ta liste.</h1>
      <p class="intro">Choisis les catégories qui te servent : tu pourras les renommer, en ajouter et leur donner un budget dans les réglages. Ta première liste s'appelle « Mes achats » ; crée-en d'autres (Noël, déménagement, rentrée…) quand tu veux.</p>
      <label class="champ" style="max-width:360px">Ton prénom <small>Facultatif : il s'affiche sur les listes que tu partages.</small>
        <input id="prenom" autocomplete="given-name" maxlength="40">
      </label>
      <label class="champ" style="max-width:360px">Budget du mois (€) <small>Facultatif : la jauge du mois et l'alerte de dépassement s'en servent.</small>
        <input id="budget" inputmode="decimal" placeholder="Ex. 500">
      </label>
      <fieldset class="choix-reseaux"><legend>Catégories</legend>
        ${B.categories.map((c) => `<label class="case"><input type="checkbox" name="cat" value="${esc(c)}" checked> ${esc(c)}</label>`).join('')}
      </fieldset>
      <div class="accueil-pied"><button class="btn primaire" data-action="accueil-fin">Créer ma liste</button></div>
    </div>`;
  }

  function terminerAccueil() {
    const choisies = [...document.querySelectorAll('input[name=cat]:checked')].map((i) => i.value);
    const base = { prenom: String($('#prenom')?.value || '').trim().slice(0, 40), budgetMensuel: R.montant($('#budget')?.value) };
    if (choisies.length) base.categories = choisies.map((nom, i) => ({ id: `c${i + 1}`, nom }));
    E = normaliser(base);
    vue = 'liste';
    sauver();
    demarrer();
  }

  // ---------- Rendu : application ----------
  const MARQUEUR = (forme, couleur, taille = 9) => `<svg class="marqueur" viewBox="0 0 10 10" width="${taille}" height="${taille}" aria-hidden="true">${{ rond: `<circle cx="5" cy="5" r="5" fill="${couleur}"/>`, carre: `<rect width="10" height="10" fill="${couleur}"/>`, quart: `<path d="M0 10V0a10 10 0 0 1 10 10Z" fill="${couleur}"/>`, triangle: `<path d="M5 0 10 10H0Z" fill="${couleur}"/>`, losange: `<path d="M5 0 10 5 5 10 0 5Z" fill="${couleur}"/>` }[forme]}</svg>`;
  const ICONES = {
    liste: MARQUEUR('rond', 'var(--rouge)'),
    suivi: MARQUEUR('quart', 'var(--bleu)'),
    echeancier: MARQUEUR('losange', '#7A5A8C'),
    reglages: MARQUEUR('triangle', 'var(--jaune)'),
    regler: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    haut: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>',
    suppr: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    gauche: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    droite: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    lien: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    partage: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
  };
  const ONGLETS = [['liste', 'Liste'], ['suivi', 'Suivi et budget'], ['echeancier', 'Échéancier'], ['reglages', 'Réglages']];

  function demarrer() {
    document.body.classList.add('app');
    const depuisUrl = location.hash.slice(1);
    if (ONGLETS.some(([id]) => id === depuisUrl)) vue = depuisUrl;
    if (affichage.liste && !listeDe(affichage.liste)) affichage.liste = '';
    $('#racine').innerHTML = `
      ${session.demo ? '<div class="bandeau-demo"><div><b>Mode démo</b><span>Données d\'exemple, gardées sur cet appareil uniquement.</span><a class="bientot-demo" href="/catalogue/liste-achats/">Bientôt en vente · Être prévenu de la sortie</a><button data-action="demo-reinit">Recommencer la démo</button><button data-action="deconnexion">J\'ai un code d\'accès</button></div></div>' : ''}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Liste<br>d'achats</span>
        <nav class="onglets" aria-label="Sections">${ONGLETS.map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${nom}</span></button>`).join('')}</nav>
        <span class="sync" data-etat="ok" role="status"><i></i><b>Enregistré</b></span>
        <button class="btn-icone" data-action="tutoriel" aria-label="Comment ça marche" title="Comment ça marche">${ICONES.aide}</button>
        <button class="btn-icone" data-action="reglages" aria-label="Compte et sauvegarde" title="Compte et sauvegarde">${ICONES.regler}</button>
      </div></header>
      <main class="vue" id="vue" tabindex="-1"></main>`;
    majSync(session.demo ? 'demo' : (stock.lire(CLE_CACHE)?.nonEnvoye ? 'attente' : 'ok'));
    rendre();
    premiersPas();
    lireReservations();
  }

  function rendre() {
    if (!E || !$('#vue')) return;
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const titres = { liste: 'Liste', suivi: 'Suivi et budget', echeancier: 'Échéancier', reglages: 'Réglages' };
    document.title = `${titres[vue]} · Liste d'achats`;
    $('#vue').className = `vue vue-${vue}`;
    $('#vue').innerHTML = { liste: vueListe, suivi: vueSuivi, echeancier: vueEcheancier, reglages: vueReglages }[vue]();
    if (vue === 'liste') brancherListe();
    if (vue === 'suivi') brancherSuivi();
    if (vue === 'reglages') brancherReglages();
  }

  function changerVue(v) {
    vue = v;
    history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" class="forme-vide"><rect x="0" y="40" width="56" height="56" fill="var(--bleu)" opacity=".18"/><circle cx="62" cy="34" r="34" fill="var(--jaune)" opacity=".28"/><path d="M56 96 96 96 96 56Z" fill="var(--rouge)" opacity=".22"/></svg>';
  const options = (liste, choisi, vide) => `${vide !== undefined ? `<option value="">${vide}</option>` : ''}${liste.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${String(v) === String(choisi) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}`;

  // Choix de la liste affichée (toutes, ou une seule) : commun à la liste et à l'échéancier.
  function choixListes() {
    const n = (id) => E.articles.filter((a) => (!id || a.liste === id) && a.statut !== 'abandonne').length;
    return `<div class="choix-listes" role="group" aria-label="Liste affichée">
      <button type="button" class="puce-liste" data-action="voir-liste" data-liste="" aria-pressed="${!affichage.liste}">Toutes <small>${n('')}</small></button>
      ${E.listes.map((l) => `<button type="button" class="puce-liste" style="${styleCouleur(l.couleur)}" data-action="voir-liste" data-liste="${l.id}" aria-pressed="${affichage.liste === l.id}"><i></i>${esc(l.nom)}${l.partage ? `<span class="sr-only"> (partagée)</span>${ICONES.partage}` : ''} <small>${n(l.id)}</small></button>`).join('')}
    </div>`;
  }

  // ---------- Liste ----------
  function tuilesIndicateurs() {
    const k = R.indicateurs(E, auj());
    return `<div class="tuiles">
      <div class="tuile" style="--c:var(--encre)"><span class="surtitre">Reste à acheter</span><b>${euros(k.resteMontant)}</b><span>${pluriel(k.resteNombre, 'achat', 'achats')}${k.idees ? ` · ${pluriel(k.idees, 'idée', 'idées')} à part` : ''}</span></div>
      <div class="tuile" style="--c:var(--vert)"><span class="surtitre">Payé ce mois-ci</span><b>${euros(k.payeMois)}</b><span>${E.budgetMensuel ? `sur un budget de ${euros(E.budgetMensuel)}` : 'achats commandés ou reçus'}</span></div>
      <div class="tuile" style="--c:var(--jaune)"><span class="surtitre">Prévu sous 30 jours</span><b>${euros(k.prevu30)}</b><span>${pluriel(k.prevu30Nombre, 'achat', 'achats')}</span></div>
      <div class="tuile ${k.retards ? 'alerte' : ''}" style="--c:var(--rouge)"><span class="surtitre">En retard</span><b>${k.retards}</b><span>date prévue dépassée</span></div>
    </div>`;
  }

  function blocAlertes() {
    const t = auj();
    const l = R.alertes(E, t).filter((x) => !affichage.liste || x.article.liste === affichage.liste);
    if (!l.length) return '';
    const texte = (x) => ({
      retour: `Retour possible jusqu'au ${fmt(x.limite)} (${x.jours === 0 ? 'dernier jour' : `encore ${pluriel(x.jours, 'jour')}`})`,
      cible: `Prix cible atteint : ${euros(x.prix)}${x.magasin ? ` chez ${esc(x.magasin)}` : ''} (cible ${euros(x.cible)})`,
      retard: `Prévu le ${fmt(x.article.datePrevue)} : en retard de ${pluriel(x.jours, 'jour')}`,
      garantie: `Garantie jusqu'au ${fmtLong(x.fin)} (dans ${pluriel(x.jours, 'jour')})`,
      budget: `Au-dessus du budget max (${euros(R.engage(x.article))} pour ${euros(x.article.budgetMax)})`,
    }[x.type]);
    const forme = { retour: 'triangle', cible: 'rond', retard: 'carre', garantie: 'losange', budget: 'quart' };
    const couleur = { retour: 'var(--rouge)', cible: 'var(--vert)', retard: 'var(--rouge)', garantie: '#7A5A8C', budget: 'var(--jaune)' };
    const max = 6;
    return `<section class="alertes" aria-label="À surveiller"><h2>À surveiller <small>${l.length}</small></h2><ul>${l.slice(0, affichage.toutesAlertes ? l.length : max).map((x) => `<li class="alerte-ligne">${MARQUEUR(forme[x.type], couleur[x.type], 12)}<span><button type="button" class="lien-article" data-action="detail-article" data-id="${x.article.id}">${esc(x.article.nom)}</button><small>${texte(x)}</small></span></li>`).join('')}</ul>
      ${l.length > max && !affichage.toutesAlertes ? `<button type="button" class="btn petit lien" data-action="voir-alertes">Voir les ${l.length} alertes</button>` : ''}</section>`;
  }

  function vueListe() {
    const t = auj();
    const filtres = { liste: affichage.liste, statut: affichage.statut, cat: affichage.cat, recherche: affichage.recherche, masquerClos: affichage.masquerClos };
    const L = R.trier(R.filtrer(E, filtres), affichage.tri, t);
    const l = affichage.liste ? listeDe(affichage.liste) : null;
    return `
      <div class="vue-tete"><div><h1>${l ? esc(l.nom) : 'Liste d\'achats'}</h1><p>${E.prenom ? `Bonjour ${esc(E.prenom)}. ` : ''}Note ce que tu dois acheter, relève les prix, coche quand c'est acheté.</p></div>
        <div class="actions">${l ? `<button class="btn" data-action="partager" data-liste="${l.id}">${ICONES.partage} ${l.partage ? 'Liste partagée' : 'Partager'}</button>` : ''}<button class="btn primaire" data-action="nouveau">Fiche complète</button></div></div>
      ${choixListes()}
      ${tuilesIndicateurs()}
      ${blocAlertes()}
      <form class="ajout-rapide" id="ajout-rapide" novalidate aria-label="Ajout rapide">
        <label class="champ large">Article<input name="nom" maxlength="120" placeholder="Ex. casque à réduction de bruit" autocomplete="off"></label>
        <label class="champ">Date prévue<input type="date" name="datePrevue"></label>
        <label class="champ">Budget max (€)<input name="budgetMax" inputmode="decimal" placeholder="0,00"></label>
        <label class="champ">Catégorie<select name="cat">${options(E.categories.map((c) => [c.id, c.nom]), affichage.cat || E.categories[0]?.id)}</select></label>
        <button class="btn primaire">Ajouter</button>
      </form>
      <div class="outils-liste">
        <label class="champ recherche"><span class="sr-only">Rechercher</span><input type="search" id="recherche" placeholder="Rechercher un article, un magasin…" value="${esc(affichage.recherche)}"></label>
        <label class="champ"><span class="sr-only">Statut</span><select data-filtre="statut">${options([['actifs', 'Idées et à acheter'], ...B.statuts.map((s) => [s.id, s.nom])], affichage.statut, 'Tous les statuts')}</select></label>
        <label class="champ"><span class="sr-only">Catégorie</span><select data-filtre="cat">${options(E.categories.map((c) => [c.id, c.nom]), affichage.cat, 'Toutes les catégories')}</select></label>
        <label class="champ"><span class="sr-only">Tri</span><select data-filtre="tri">${options([['date', 'Tri : date prévue'], ['prio', 'Tri : priorité'], ['prix', 'Tri : prix'], ['nom', 'Tri : nom'], ['statut', 'Tri : statut']], affichage.tri)}</select></label>
        <label class="case"><input type="checkbox" data-action="filtre-clos" ${affichage.masquerClos ? 'checked' : ''}> Masquer les achats terminés</label>
        <span class="outils-droite"><button class="btn petit" data-action="csv">CSV</button><button class="btn petit" data-action="imprimer">Imprimer</button></span>
      </div>
      <p class="compte-liste" aria-live="polite">${pluriel(L.length, 'article', 'articles')} · ${euros(L.reduce((s, a) => s + (a.statut === 'abandonne' ? 0 : R.engage(a)), 0))}</p>
      ${L.length ? `<ul class="liste-articles">${L.map((a) => carteArticle(a, t)).join('')}</ul>` : E.articles.length
    ? `<div class="vide-liste">Aucun article avec ces filtres. <button class="btn petit" data-action="filtres-effacer">Effacer les filtres</button></div>`
    : `<div class="vide-etat">${FORME_VIDE}<h2>Ta liste est vide</h2><p>Ajoute un premier article avec l'ajout rapide ci-dessus, ou ouvre une fiche complète.</p><button class="btn primaire" data-action="nouveau">Ajouter mon premier achat</button></div>`}`;
  }

  function carteArticle(a, t) {
    const c = categorie(a.cat);
    const retard = R.joursRetard(a, t);
    const depasse = R.depasseBudget(a);
    const moins = R.lienMoinsCher(a);
    const cible = R.cibleAtteinte(a);
    const retour = R.alerteRetour(a, t, E.alerteRetourJours);
    const garantie = R.finGarantie(a);
    const l = listeDe(a.liste);
    const resa = l?.partage?.reservations?.[a.id];
    const montantTexte = R.estAchete(a) && a.prixPaye !== null ? `${euros(a.prixPaye)} <small>payé</small>` : R.prevu(a) ? `${euros(R.prevu(a))} <small>${R.prixUnitaire(a) !== null ? 'prévu' : 'budget max'}</small>` : '<small>prix à relever</small>';
    return `<li class="article ${a.statut === 'abandonne' || (a.statut === 'recu' && !retour) ? 'clos' : ''} ${retard ? 'en-retard' : ''}" style="${styleCouleur(c?.couleur)}">
      <div class="article-tete">
        <div class="article-titre"><h3><button type="button" class="lien-article" data-action="detail-article" data-id="${a.id}">${esc(a.nom)}</button></h3>
          <p>${esc(c?.nom || '')} · priorité ${PRIO[a.prio]}${a.qte > 1 ? ` · ×${a.qte}` : ''}${!affichage.liste && E.listes.length > 1 ? ` · ${esc(l?.nom || '')}` : ''}${a.recurrence ? ` · tous les ${a.recurrence.n > 1 ? `${a.recurrence.n} ` : ''}${{ semaine: a.recurrence.n > 1 ? 'semaines' : 'semaine', mois: 'mois', an: a.recurrence.n > 1 ? 'ans' : 'an' }[a.recurrence.unite]}` : ''}</p></div>
        ${pastilleStatut(a.statut)}
      </div>
      <div class="article-corps">
        <p class="montant ${depasse ? 'depasse' : ''}">${montantTexte}${a.budgetMax && R.prixUnitaire(a) !== null ? ` <span class="max">max ${euros(a.budgetMax)}</span>` : ''}${depasse ? ' <span class="badge-alerte">au-dessus du budget max</span>' : ''}</p>
        ${a.datePrevue && !R.estAchete(a) ? `<p class="quand">Prévu le ${fmtLong(a.datePrevue)}${retard ? ` <span class="badge-retard">en retard de ${pluriel(retard, 'jour')}</span>` : ''}</p>` : ''}
        ${R.estAchete(a) && a.dateAchat ? `<p class="quand">Acheté le ${fmtLong(a.dateAchat)}${a.magasin ? ` · ${esc(a.magasin)}` : ''}</p>` : ''}
        ${retour ? `<p class="quand ${retour.urgent ? 'urgent' : ''}">Retour possible jusqu'au ${fmt(retour.limite)}${retour.urgent ? ` <span class="badge-alerte">${retour.jours === 0 ? 'dernier jour' : `J−${retour.jours}`}</span>` : ''}</p>` : ''}
        ${garantie && garantie >= t ? `<p class="quand">Garantie jusqu'au ${fmtLong(garantie)}</p>` : ''}
        ${moins && !R.estAchete(a) ? `<p class="moins-cher">${moins.url ? `<a href="${esc(moins.url)}" target="_blank" rel="noopener">` : '<span>'}Moins cher : <b>${esc(moins.magasin || 'lien')}</b> ${euros(moins.prix)}${moins.url ? ` ${ICONES.lien}</a>` : '</span>'}${(a.liens || []).length > 1 ? ` <small>sur ${a.liens.length} relevés</small>` : ''}</p>` : ''}
        ${cible ? `<p class="cible">Prix cible atteint (${euros(a.prixCible)})</p>` : ''}
        ${resa ? `<p class="reserve">${l.partage.masquerNoms ? 'Réservé par un invité' : `Réservé par <b>${esc(resa.nom)}</b>`}</p>` : ''}
      </div>
      <div class="article-pied">
        ${!R.estAchete(a) && a.statut !== 'abandonne' ? `<button class="btn petit primaire" data-action="achete" data-id="${a.id}">Acheté</button>` : ''}
        ${a.statut === 'commande' ? `<button class="btn petit" data-action="recu" data-id="${a.id}">Reçu</button>` : ''}
        <button class="btn petit lien" data-action="detail-article" data-id="${a.id}">Fiche</button>
      </div>
    </li>`;
  }

  function brancherListe() {
    const f = $('#ajout-rapide');
    f?.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(f);
      const nom = String(d.get('nom') || '').trim();
      if (!nom) { f.querySelector('[name=nom]').focus(); return toast('Indique le nom de l\'article.'); }
      const max = String(d.get('budgetMax') || '').trim();
      if (max && R.montant(max) === null) return toast('Budget max invalide : saisis un nombre, par exemple 120 ou 89,90.');
      retenir();
      const a = R.normaliserArticle({ nom, datePrevue: d.get('datePrevue'), budgetMax: max, cat: d.get('cat'), liste: affichage.liste || E.listes[0].id, statut: 'a-acheter' }, E, auj());
      E.articles.push(a);
      sauver(); rendre();
      $('#ajout-rapide [name=nom]')?.focus();
      toast(`« ${a.nom} » ajouté.`, { libelle: 'Compléter la fiche', faire: () => modaleArticle(a.id) });
    });
    const champ = $('#recherche');
    champ?.addEventListener('input', () => {
      affichage.recherche = champ.value;
      const pos = champ.selectionStart;
      rendre();
      const n = $('#recherche'); n.focus(); n.setSelectionRange(pos, pos);
    });
    document.querySelectorAll('[data-filtre]').forEach((s) => s.addEventListener('change', () => { affichage[s.dataset.filtre] = s.value; garderAffichage(); rendre(); }));
  }

  // ---------- Fiche article ----------
  const ligneLien = (l = {}, moins = false) => `<li class="ligne-lien${moins ? ' moins' : ''}"${moins ? ' title="Le moins cher"' : ''}>
      <label class="champ"><span class="sr-only">Magasin</span><input name="l-magasin" maxlength="60" value="${esc(l.magasin || '')}" placeholder="Magasin"></label>
      <label class="champ"><span class="sr-only">Lien</span><input name="l-url" maxlength="600" value="${esc(l.url || '')}" placeholder="https://…" inputmode="url"></label>
      <label class="champ"><span class="sr-only">Prix relevé (€)</span><input name="l-prix" inputmode="decimal" value="${nombreSaisie(l.prix)}" placeholder="Prix"></label>
      <label class="champ"><span class="sr-only">Relevé le</span><input type="date" name="l-le" value="${esc(l.le || auj())}"></label>
      <input type="hidden" name="l-id" value="${esc(l.id || '')}">
      <button type="button" class="btn-icone petit" data-action="ligne-retirer" aria-label="Retirer ce lien">${ICONES.suppr}</button>
    </li>`;
  const lignePrix = (h = {}) => `<li class="ligne-prix">
      <label class="champ"><span class="sr-only">Date</span><input type="date" name="h-le" value="${esc(h.le || auj())}"></label>
      <label class="champ"><span class="sr-only">Prix (€)</span><input name="h-prix" inputmode="decimal" value="${nombreSaisie(h.prix)}" placeholder="Prix"></label>
      <label class="champ"><span class="sr-only">Magasin</span><input name="h-magasin" maxlength="60" value="${esc(h.magasin || '')}" placeholder="Magasin"></label>
      <button type="button" class="btn-icone petit" data-action="ligne-retirer" aria-label="Retirer ce relevé">${ICONES.suppr}</button>
    </li>`;
  const lienRecherche = (r, nom) => r.url.replace('{q}', encodeURIComponent(nom || ''));

  // Petite courbe de l'historique de prix, avec la ligne du prix cible.
  function courbePrix(a) {
    const h = a.historique || [];
    if (h.length < 2) return '';
    const W = 320, H = 90, p = { l: 6, r: 6, t: 10, b: 16 };
    const prix = h.map((x) => x.prix).concat(a.prixCible ?? []);
    const min = Math.min(...prix), max = Math.max(...prix);
    const y = (v) => p.t + (max === min ? 0.5 : (max - v) / (max - min)) * (H - p.t - p.b);
    const x = (i) => p.l + (i / (h.length - 1)) * (W - p.l - p.r);
    const pts = h.map((pt, i) => `${x(i).toFixed(1)},${y(pt.prix).toFixed(1)}`).join(' ');
    return `<svg class="courbe-prix" viewBox="0 0 ${W} ${H}" role="img" aria-label="Historique de prix : de ${euros(h[0].prix)} le ${fmt(h[0].le)} à ${euros(h.at(-1).prix)} le ${fmt(h.at(-1).le)}${a.prixCible !== null ? `, prix cible ${euros(a.prixCible)}` : ''}">
      ${a.prixCible !== null ? `<line x1="${p.l}" x2="${W - p.r}" y1="${y(a.prixCible)}" y2="${y(a.prixCible)}" stroke="var(--vert)" stroke-width="1.5" stroke-dasharray="5 4"/>` : ''}
      <polyline fill="none" stroke="var(--bleu)" stroke-width="2" points="${pts}"/>
      ${h.map((pt, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(pt.prix).toFixed(1)}" r="3" fill="var(--bleu)"><title>${fmt(pt.le)} : ${euros(pt.prix)}${pt.magasin ? ` (${pt.magasin})` : ''}</title></circle>`).join('')}
      <text x="${p.l}" y="${H - 3}" font-size="11">${esc(fmt(h[0].le))}</text><text x="${W - p.r}" y="${H - 3}" font-size="11" text-anchor="end">${esc(fmt(h.at(-1).le))}</text>
    </svg>`;
  }

  function modaleArticle(id, depart = {}) {
    const a = id ? article(id) : null;
    const v = a || R.normaliserArticle({ liste: affichage.liste || E.listes[0].id, cat: affichage.cat || E.categories[0].id, statut: 'a-acheter', ...depart }, E, auj());
    const moins = R.lienMoinsCher(v);
    const corps = `
      <label class="champ">Article<input name="nom" maxlength="120" value="${esc(a ? v.nom : depart.nom || '')}" placeholder="Ex. aspirateur balai" required></label>
      <div class="rang-champs trois">
        <label class="champ">Liste<select name="liste">${options(E.listes.map((l) => [l.id, l.nom]), v.liste)}</select></label>
        <label class="champ">Catégorie<select name="cat">${options(E.categories.map((c) => [c.id, c.nom]), v.cat)}</select></label>
        <label class="champ">Priorité<select name="prio">${options(B.priorites.map((p) => [p.id, p.nom]), v.prio)}</select></label>
      </div>
      <div class="rang-champs trois">
        <label class="champ">Statut<select name="statut">${options(B.statuts.map((s) => [s.id, s.nom]), v.statut)}</select></label>
        <label class="champ">Date prévue<input type="date" name="datePrevue" value="${esc(v.datePrevue)}"></label>
        <label class="champ">Quantité<input name="qte" type="number" min="1" max="999" step="1" inputmode="numeric" value="${v.qte}"></label>
      </div>
      <div class="rang-champs trois">
        <label class="champ">Prix estimé unitaire (€)<input name="prixEstime" inputmode="decimal" value="${nombreSaisie(v.prixEstime)}" placeholder="${moins ? nombreSaisie(moins.prix) : '0,00'}"></label>
        <label class="champ">Budget max (€) <small>Total de la ligne.</small><input name="budgetMax" inputmode="decimal" value="${nombreSaisie(v.budgetMax)}" placeholder="0,00"></label>
        <label class="champ">Prix cible (€) <small>Alerte quand un prix relevé passe dessous.</small><input name="prixCible" inputmode="decimal" value="${nombreSaisie(v.prixCible)}" placeholder="0,00"></label>
      </div>

      <h3 class="titre-fiche">Liens et prix relevés</h3>
      <p class="aide">Note chaque site où tu as vu l'article et son prix du jour : le moins cher est mis en avant, et chaque prix rejoint l'historique.</p>
      <div class="tete-liens" aria-hidden="true"><span>Magasin</span><span>Lien</span><span>Prix (€)</span><span>Relevé le</span></div>
      <ul class="lignes-liens" id="lignes-liens">${(v.liens.length ? v.liens : [{}]).map((l) => ligneLien(l, moins && l.id === moins.id && v.liens.length > 1)).join('')}</ul>
      ${moins && v.liens.length > 1 ? `<p class="aide">Le moins cher : <b>${esc(moins.magasin || 'lien')} à ${euros(moins.prix)}</b> (ligne en vert).</p>` : ''}
      <div class="rang"><button type="button" class="btn petit" data-action="ligne-lien">Ajouter un lien</button></div>
      <details class="recherches"><summary>Chercher l'article sur…</summary>
        <p class="aide">Ouvre la page de recherche du site, dans un nouvel onglet. Rien n'est lu automatiquement : recopie ici le lien et le prix qui t'intéressent.</p>
        <div class="liens-recherche">${B.recherches.map((r) => `<a class="btn petit" data-recherche="${esc(r.url)}" href="${esc(lienRecherche(r, v.nom))}" target="_blank" rel="noopener">${esc(r.nom)} ${ICONES.lien}</a>`).join('')}</div>
      </details>

      <h3 class="titre-fiche">Achat</h3>
      <div class="rang-champs trois">
        <label class="champ">Prix payé total (€)<input name="prixPaye" inputmode="decimal" value="${nombreSaisie(v.prixPaye)}" placeholder="0,00"></label>
        <label class="champ">Date d'achat<input type="date" name="dateAchat" value="${esc(v.dateAchat)}"></label>
        <label class="champ">Magasin<input name="magasin" maxlength="60" value="${esc(v.magasin)}" list="magasins" autocomplete="off"><datalist id="magasins">${[...new Set(E.articles.flatMap((x) => [x.magasin, ...x.liens.map((l) => l.magasin)]).filter(Boolean))].map((m) => `<option value="${esc(m)}">`).join('')}</datalist></label>
      </div>
      <label class="champ">Lien d'achat<input name="lien" maxlength="600" value="${esc(v.lien)}" placeholder="https://…" inputmode="url"></label>
      <div class="rang-champs trois">
        <label class="champ">Date de réception <small>Remplie au passage à « Reçu ».</small><input type="date" name="dateReception" value="${esc(v.dateReception)}"></label>
        <label class="champ">Délai de retour (jours) <small>0 = pas de retour.</small><input name="retourJours" type="number" min="0" max="365" inputmode="numeric" value="${v.retourJours}"></label>
        <label class="champ">Garantie (mois) <small>Rappel ${E.alerteGarantieJours} jours avant la fin.</small><input name="garantieMois" type="number" min="0" max="240" inputmode="numeric" value="${v.garantieMois || ''}" placeholder="Ex. 24"></label>
      </div>
      ${a && R.limiteRetour(a) ? `<p class="aide">Retour possible jusqu'au <b>${fmtLong(R.limiteRetour(a))}</b>.</p>` : ''}
      ${a && R.finGarantie(a) ? `<p class="aide">Garantie jusqu'au <b>${fmtLong(R.finGarantie(a))}</b>.</p>` : ''}

      <h3 class="titre-fiche">Achat récurrent</h3>
      <div class="rang-champs trois">
        <label class="case"><input type="checkbox" name="recurrent" id="case-recurrent" ${v.recurrence ? 'checked' : ''}> À racheter régulièrement</label>
        <label class="champ bloc-recurrence" ${v.recurrence ? '' : 'hidden'}>Tous les<input name="recN" type="number" min="1" max="99" inputmode="numeric" value="${v.recurrence?.n || 1}"></label>
        <label class="champ bloc-recurrence" ${v.recurrence ? '' : 'hidden'}><span class="sr-only">Unité</span>&nbsp;<select name="recUnite">${options([['semaine', 'semaine(s)'], ['mois', 'mois'], ['an', 'an(s)']], v.recurrence?.unite || 'mois')}</select></label>
      </div>
      <p class="aide bloc-recurrence" ${v.recurrence ? '' : 'hidden'}>Une fois acheté, le suivant est ajouté tout seul en « À acheter », une période plus tard.</p>

      <h3 class="titre-fiche">Historique de prix</h3>
      ${a ? courbePrix(a) : ''}
      <div class="tete-prix" aria-hidden="true"><span>Date</span><span>Prix (€)</span><span>Magasin</span></div>
      <ul class="lignes-prix" id="lignes-prix">${[...v.historique].reverse().map(lignePrix).join('')}</ul>
      <div class="rang"><button type="button" class="btn petit" data-action="ligne-prix">Ajouter un relevé</button></div>

      <label class="champ">Note<textarea name="note" rows="2" maxlength="600">${esc(v.note)}</textarea></label>
      <p class="erreur" role="alert"></p>`;
    const pied = `<button class="btn primaire" value="ok">${a ? 'Enregistrer' : 'Ajouter'}</button><button class="btn" value="annuler">Annuler</button>${a ? `<button class="btn danger gauche" type="button" data-action="article-suppr" data-id="${a.id}">Supprimer</button>` : ''}`;
    ouvrirModale(a ? 'Fiche de l\'achat' : 'Nouvel achat', corps, pied, (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Indique le nom de l\'article.';
      for (const [champ, lib] of [['prixEstime', 'Prix estimé'], ['budgetMax', 'Budget max'], ['prixPaye', 'Prix payé'], ['prixCible', 'Prix cible']]) {
        const x = String(f.get(champ) || '').trim();
        if (x && R.montant(x) === null) return `${lib} invalide : saisis un nombre, par exemple 89,90.`;
      }
      const liens = [...modale().querySelectorAll('.ligne-lien')].map((li) => ({
        id: li.querySelector('[name=l-id]').value || R.nouvelId(), magasin: li.querySelector('[name=l-magasin]').value.trim(), url: li.querySelector('[name=l-url]').value.trim(),
        prix: R.montant(li.querySelector('[name=l-prix]').value), le: li.querySelector('[name=l-le]').value || auj(),
      })).filter((l) => l.magasin || l.url || l.prix !== null);
      const mauvais = liens.find((l) => l.url && !R.lienValide(l.url));
      if (mauvais) return `Lien invalide (${mauvais.url.slice(0, 40)}) : il doit commencer par https://`;
      const lienAchat = String(f.get('lien') || '').trim();
      if (lienAchat && !R.lienValide(lienAchat)) return 'Le lien d\'achat doit commencer par https://';
      const historique = [...modale().querySelectorAll('.ligne-prix')].map((li) => ({ le: li.querySelector('[name=h-le]').value, prix: R.montant(li.querySelector('[name=h-prix]').value), magasin: li.querySelector('[name=h-magasin]').value.trim() })).filter((h) => h.le && h.prix !== null);
      retenir();
      const cible = a || { id: R.nouvelId(), creeLe: auj() };
      const statutAvant = a ? a.statut : null;
      Object.assign(cible, {
        nom, liste: f.get('liste'), cat: f.get('cat'), prio: Number(f.get('prio')), qte: f.get('qte'), datePrevue: f.get('datePrevue'),
        prixEstime: f.get('prixEstime'), budgetMax: f.get('budgetMax'), prixCible: f.get('prixCible'), prixPaye: f.get('prixPaye'),
        dateAchat: f.get('dateAchat'), magasin: String(f.get('magasin') || '').trim(), lien: lienAchat, dateReception: f.get('dateReception'),
        retourJours: f.get('retourJours'), garantieMois: f.get('garantieMois'), note: String(f.get('note') || '').trim(),
        recurrence: f.get('recurrent') === 'on' ? { n: f.get('recN'), unite: f.get('recUnite') } : null,
        liens, historique,
      });
      // Chaque prix relevé sur un lien rejoint l'historique (un relevé par jour et par magasin).
      Object.assign(cible, R.normaliserArticle(cible, E, auj()));
      for (const l of cible.liens) if (l.prix !== null) R.noterPrix(cible, l.prix, l.magasin, l.le || auj());
      const statut = String(f.get('statut'));
      if (statut !== statutAvant) R.changerStatut(cible, statut, auj()); else cible.statut = statut;
      if (!a) E.articles.push(cible);
      sauver(); rendre();
      toast(a ? 'Fiche enregistrée.' : `« ${cible.nom} » ajouté.`, { libelle: 'Annuler', faire: annuler });
      return undefined;
    });
    const caseRec = $('#case-recurrent');
    caseRec.addEventListener('change', () => modale().querySelectorAll('.bloc-recurrence').forEach((b) => { b.hidden = !caseRec.checked; }));
    // Les boutons de recherche suivent le nom saisi.
    const champNom = modale().querySelector('[name=nom]');
    champNom.addEventListener('input', () => modale().querySelectorAll('[data-recherche]').forEach((x) => { x.href = x.dataset.recherche.replace('{q}', encodeURIComponent(champNom.value.trim())); }));
  }

  // ---------- Suivi et budget ----------
  function jaugeHtml(j, libelle) {
    if (!j) return '';
    const part = Math.min(1, j.part);
    return `<div class="jauge ${j.niveau}" role="meter" aria-valuemin="0" aria-valuemax="${j.budget}" aria-valuenow="${j.engage}" aria-label="${esc(libelle)}"><i style="width:${(part * 100).toFixed(1)}%"></i></div>`;
  }
  // Courbe sur 12 mois : barres du prévu, ligne du payé, ligne pointillée du budget mensuel.
  function courbeDouzeMois() {
    const t = auj();
    const d = R.douzeMois(E, t);
    const W = estTel() ? 360 : 1100, H = estTel() ? 230 : 280, p = { l: estTel() ? 44 : 64, r: 10, t: 14, b: 28 };
    const budget = E.budgetMensuel || 0;
    const max = Math.max(100, budget, ...d.map((x) => Math.max(x.prevu, x.paye))) * 1.1;
    const pas = (W - p.l - p.r) / 12;
    const x = (i) => p.l + (i + 0.5) * pas;
    const y = (v) => H - p.b - (v / max) * (H - p.t - p.b);
    const bw = Math.max(8, pas * 0.56);
    const actuel = d.findIndex((m) => m.mois === t.slice(0, 7));
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = (max * k) / 4; g += `<line x1="${p.l}" x2="${W - p.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--trait)"/><text x="${p.l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${Math.round(v).toLocaleString('fr-FR')} €</text>`; }
    g += d.map((m, i) => `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(m.prevu).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - p.b - y(m.prevu)).toFixed(1)}" rx="2" fill="var(--bleu)" opacity="${i === actuel ? 0.85 : 0.45}"><title>${nomMois(m.mois)} : prévu ${euros(m.prevu)}</title></rect>`).join('');
    if (budget) g += `<line x1="${p.l}" x2="${W - p.r}" y1="${y(budget).toFixed(1)}" y2="${y(budget).toFixed(1)}" stroke="var(--jaune)" stroke-width="2" stroke-dasharray="6 4"/>`;
    g += `<polyline fill="none" stroke="var(--rouge)" stroke-width="2.5" points="${d.slice(0, actuel + 1).map((m, i) => `${x(i).toFixed(1)},${y(m.paye).toFixed(1)}`).join(' ')}"/>`;
    g += d.slice(0, actuel + 1).map((m, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(m.paye).toFixed(1)}" r="4" fill="var(--rouge)" stroke="var(--surface)" stroke-width="1.5"><title>${nomMois(m.mois)} : payé ${euros(m.paye)}</title></circle>`).join('');
    g += d.map((m, i) => ((!estTel() || i % 2 === actuel % 2) ? `<text x="${x(i).toFixed(1)}" y="${H - 9}" text-anchor="middle" class="${i === actuel ? 'actuel' : ''}">${esc(R.versDate(`${m.mois}-01`).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''))}</text>` : '')).join('');
    return `<svg class="courbe" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="titre-courbe">${g}</svg>
      <ul class="legende"><li><i class="l-prevu"></i>Prévu (date prévue)</li><li><i class="l-paye"></i>Payé (date d'achat)</li>${budget ? `<li><i class="l-budget"></i>Budget mensuel ${euros(budget)}</li>` : ''}</ul>
      <details class="chiffres"><summary>Voir les chiffres</summary><table class="tableau tableau-stats"><caption class="sr-only">Prévu et payé par mois</caption><thead><tr><th scope="col">Mois</th><th scope="col" class="nb">Prévu</th><th scope="col" class="nb">Payé</th></tr></thead>
        <tbody>${d.map((m) => `<tr><th scope="row">${nomMois(m.mois)}</th><td class="nb" data-label="Prévu">${euros(m.prevu)}</td><td class="nb" data-label="Payé">${euros(m.paye)}</td></tr>`).join('')}</tbody></table></details>`;
  }

  function vueSuivi() {
    const t = auj();
    const bm = R.budgetMois(E, t);
    const eco = R.economies(E);
    const cats = R.budgetsCategories(E, t);
    const rep = R.repartitionCategories(E);
    const st = R.repartitionStatuts(E);
    const maxCat = Math.max(1, ...rep.map((r) => r.montant));
    const maxSt = Math.max(1, ...st.map((r) => r.montant));
    const prixSuivis = E.articles.filter((a) => (R.estAFaire(a) || a.statut === 'idee') && (a.prixCible !== null || a.historique.length > 1));
    const texteBudget = bm.jauge
      ? `${euros(bm.total)} engagés sur ${euros(E.budgetMensuel)} (${Math.round(bm.jauge.part * 100)} %) : ${euros(bm.paye)} payés et ${euros(bm.aVenir)} encore prévus ce mois-ci.`
      : 'Fixe un budget mensuel pour suivre le mois en cours.';
    return `
      <div class="vue-tete"><div><h1>Suivi et budget</h1><p>Le mois en cours, les douze derniers et prochains mois, tes catégories et tes économies.</p></div></div>
      ${tuilesIndicateurs()}
      <section class="bloc-stats carte-bloc"><h2 class="titre-section" id="titre-courbe">Prévu et payé sur 12 mois</h2>${courbeDouzeMois()}</section>
      <div class="deux-colonnes">
        <section class="bloc-stats carte-bloc"><h2 class="titre-section">Budget de ${esc(nomMois(t.slice(0, 7), { month: 'long' }).toLowerCase())}</h2>
          <label class="champ">Budget mensuel (€)<input id="budget-mensuel" inputmode="decimal" value="${nombreSaisie(E.budgetMensuel)}" placeholder="Ex. 500"></label>
          <p class="texte-jauge">${texteBudget}</p>
          ${jaugeHtml(bm.jauge, 'Budget du mois')}
          ${bm.jauge?.niveau === 'depasse' ? `<p class="alerte-budget">Budget dépassé de ${euros(bm.total - E.budgetMensuel)}.</p>` : bm.jauge?.niveau === 'attention' ? '<p class="alerte-budget attention">Plus de 90 % du budget est déjà engagé.</p>' : ''}
          <h3 class="sous-titre">Par catégorie, ce mois-ci</h3>
          <ul class="budgets-cat">${cats.filter((c) => c.cat.budget || c.total).map((c) => `<li style="${styleCouleur(c.cat.couleur)}"><span class="nom-cat"><i></i>${esc(c.cat.nom)}</span><span class="valeur">${euros(c.total)}${c.cat.budget ? ` / ${euros(c.cat.budget)}` : ''}</span>${c.jauge ? jaugeHtml(c.jauge, `Budget ${c.cat.nom}`) : ''}</li>`).join('') || '<li class="aide">Rien d\'engagé ce mois-ci.</li>'}</ul>
          <p class="aide">Budgets par catégorie : onglet <b>Réglages</b>.</p>
        </section>
        <section class="bloc-stats carte-bloc"><h2 class="titre-section">Par catégorie</h2><p class="aide">Montant engagé (payé ou prévu), hors abandonnés.</p>
          ${rep.length ? `<ul class="barres">${rep.map((r) => `<li style="${styleCouleur(r.cat.couleur)}"><span>${esc(r.cat.nom)}</span><i style="width:${((r.montant / maxCat) * 100).toFixed(1)}%"></i><b>${euros(r.montant)}</b></li>`).join('')}</ul>` : '<p class="aide">Aucun article.</p>'}</section>
      </div>
      <div class="deux-colonnes">
        <section class="bloc-stats carte-bloc"><h2 class="titre-section">Par statut</h2>
          <ul class="barres">${st.map((r) => `<li style="${styleCouleur(STATUT[r.statut].couleur)}"><span>${esc(STATUT[r.statut].nom)} <small>${r.nombre}</small></span><i style="width:${((r.montant / maxSt) * 100).toFixed(1)}%"></i><b>${euros(r.montant)}</b></li>`).join('')}</ul></section>
      <section class="bloc-stats carte-bloc"><h2 class="titre-section">Économies</h2>
        <div class="tuiles deux">
          <div class="tuile" style="--c:var(--vert)"><span class="surtitre">Estimé − payé</span><b>${euros(eco.ecart)}</b><span>${eco.ecart >= 0 ? 'économisés' : 'de plus que prévu'} sur ${pluriel(eco.nombre, 'achat', 'achats')}</span></div>
          <div class="tuile" style="--c:var(--encre)"><span class="surtitre">Achats abandonnés</span><b>${euros(eco.abandonnes)}</b><span>non dépensés (${pluriel(eco.nombreAbandonnes, 'article', 'articles')})</span></div>
        </div><p class="aide">Écart entre le montant prévu (prix estimé ou relevé × quantité) et le prix payé, sur les achats faits.</p></section>
      </div>
      <section class="bloc-stats"><h2 class="titre-section">Suivi des prix</h2><p class="aide">Articles encore à acheter avec un prix cible ou plusieurs relevés. Relève les prix dans la fiche : l'alerte apparaît quand le moins cher passe sous la cible.</p>
        ${prixSuivis.length ? `<ul class="suivi-prix">${prixSuivis.map((a) => { const m = R.lienMoinsCher(a); const c = R.cibleAtteinte(a); const der = a.historique.at(-1); return `<li class="${c ? 'atteint' : ''}"><button type="button" class="lien-article" data-action="detail-article" data-id="${a.id}">${esc(a.nom)}</button>
          <span>Actuel : <b>${euros(m ? m.prix : der?.prix ?? null)}</b>${m?.magasin ? ` (${esc(m.magasin)})` : ''}${a.prixCible !== null ? ` · cible ${euros(a.prixCible)}` : ''}${c ? ' <span class="badge-ok">cible atteinte</span>' : ''}</span>${courbePrix(a)}</li>`; }).join('')}</ul>` : '<p class="vide-liste">Aucun prix suivi pour l\'instant.</p>'}</section>`;
  }

  function brancherSuivi() {
    $('#budget-mensuel')?.addEventListener('change', (e) => {
      const v = e.target.value.trim();
      const n = R.montant(v);
      if (v && n === null) { e.target.value = nombreSaisie(E.budgetMensuel); return toast('Budget invalide : saisis un nombre, par exemple 500.'); }
      retenir(); E.budgetMensuel = n; sauver(); rendre();
      toast('Budget mensuel enregistré.', { libelle: 'Annuler', faire: annuler });
    });
  }

  // ---------- Échéancier ----------
  const JOURS_SEMAINE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const FORMES_EV = { achat: ['rond', 'Achat prévu'], retour: ['triangle', 'Limite de retour'], garantie: ['carre', 'Fin de garantie'] };
  function puceEvenement(ev, t) {
    const a = ev.article;
    const retard = ev.type === 'achat' && R.enRetard(a, t);
    const coul = ev.type === 'achat' ? STATUT[a.statut].couleur : ev.type === 'retour' ? 'terracotta' : 'prune';
    return `<button type="button" class="puce-ev ${retard ? 'en-retard' : ''}" style="${styleCouleur(coul)}" data-action="detail-article" data-id="${a.id}" title="${esc(`${FORMES_EV[ev.type][1]} · ${a.nom}${ev.type === 'achat' && R.prevu(a) ? ` · ${euros(R.prevu(a))}` : ''}`)}">${MARQUEUR(FORMES_EV[ev.type][0], 'var(--t)', 8)}<span>${esc(a.nom)}</span><span class="sr-only"> (${FORMES_EV[ev.type][1]}${retard ? ', en retard' : ''})</span></button>`;
  }
  function vueEcheancier() {
    const t = auj();
    const mode = affichage.echeancier === 'calendrier' ? 'calendrier' : 'mois';
    const segments = `<div class="segments" role="group" aria-label="Présentation"><button type="button" class="segment" data-action="filtre-echeancier" data-valeur="mois" aria-pressed="${mode === 'mois'}">Par mois</button><button type="button" class="segment" data-action="filtre-echeancier" data-valeur="calendrier" aria-pressed="${mode === 'calendrier'}">Calendrier</button></div>`;
    return `
      <div class="vue-tete"><div><h1>Échéancier</h1><p>Tes achats à venir, mois par mois, avec le total de chaque mois.${mode === 'calendrier' ? ' Le calendrier montre aussi les limites de retour et les fins de garantie.' : ''}</p></div>${segments}</div>
      ${choixListes()}
      ${mode === 'mois' ? echeancierMois(t) : calendrier(t)}`;
  }
  function echeancierMois(t) {
    const g = R.echeancier(E, t, affichage.liste);
    if (!g.length) return '<p class="vide-liste">Aucun achat à venir. Les articles « Idée », « À acheter » et « Attente promo » apparaissent ici.</p>';
    return `<div class="echeancier">${g.map((m) => `<section class="mois-ech"><h2><span>${m.mois === 'sans' ? 'Sans date' : esc(nomMois(m.mois))}</span><b>${euros(m.total)}</b></h2>
      <ul>${m.articles.map((a) => `<li class="${R.enRetard(a, t) ? 'en-retard' : ''}" style="${styleCouleur(categorie(a.cat)?.couleur)}"><span class="date">${a.datePrevue ? esc(fmt(a.datePrevue, { weekday: 'short', day: 'numeric' })) : '—'}</span>
        <span class="quoi"><button type="button" class="lien-article" data-action="detail-article" data-id="${a.id}">${esc(a.nom)}</button><small>${esc(categorie(a.cat)?.nom || '')}${R.enRetard(a, t) ? ` · <span class="en-retard">en retard de ${pluriel(R.joursRetard(a, t), 'jour')}</span>` : ''}</small></span>
        ${pastilleStatut(a.statut, true)}<b class="combien">${R.prevu(a) ? euros(R.prevu(a)) : '—'}</b></li>`).join('')}</ul></section>`).join('')}</div>`;
  }
  function calendrier(t) {
    const ev = R.evenements(E, affichage.liste);
    const semaines = R.grilleMois(moisCal);
    const titre = nomMois(moisCal.slice(0, 7));
    const joursDuMois = semaines.flat().filter((d) => d.slice(0, 7) === moisCal.slice(0, 7) && ev[d]);
    const totalMois = R.montantMois(E, moisCal.slice(0, 7), (a) => !affichage.liste || a.liste === affichage.liste);
    return `
      <div class="nav-calendrier" role="group" aria-label="Choix du mois">
        <button class="btn-icone" data-action="mois-prec" aria-label="Mois précédent">${ICONES.gauche}</button>
        <h2 aria-live="polite">${esc(titre)}</h2>
        <button class="btn-icone" data-action="mois-suiv" aria-label="Mois suivant">${ICONES.droite}</button>
        <button class="btn petit" data-action="mois-auj" ${moisCal === R.premierDuMois(t) ? 'disabled' : ''}>Aujourd'hui</button>
        <span class="total-mois">${euros(totalMois.total)} <small>payé ${euros(totalMois.paye)} · à venir ${euros(totalMois.aVenir)}</small></span>
      </div>
      <table class="calendrier" aria-label="${esc(titre)}">
        <thead><tr>${JOURS_SEMAINE.map((j) => `<th scope="col">${j}</th>`).join('')}</tr></thead>
        <tbody>${semaines.map((sem) => `<tr>${sem.map((d) => {
          const hors = d.slice(0, 7) !== moisCal.slice(0, 7);
          const l = ev[d] || [];
          return `<td class="${hors ? 'hors' : ''} ${d === t ? 'auj' : ''}"><button type="button" class="jour-num" data-action="jour" data-date="${d}" aria-label="${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))} : ${pluriel(l.length, 'événement', 'événements')}">${Number(d.slice(8))}</button>
            <div class="puces-jour">${l.slice(0, 3).map((x) => puceEvenement(x, t)).join('')}${l.length > 3 ? `<button type="button" class="plus-jour" data-action="jour" data-date="${d}">+ ${l.length - 3} autre${l.length - 3 > 1 ? 's' : ''}</button>` : ''}</div></td>`;
        }).join('')}</tr>`).join('')}</tbody>
      </table>
      <div class="calendrier-liste">${joursDuMois.length ? joursDuMois.map((d) => `<section class="jour-liste ${d === t ? 'auj' : ''}"><h3><button type="button" data-action="jour" data-date="${d}">${esc(majuscule(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</button>${d === t ? ' <small>aujourd\'hui</small>' : ''}</h3><div class="puces-jour">${ev[d].map((x) => puceEvenement(x, t)).join('')}</div></section>`).join('') : '<p class="vide-liste">Rien de prévu ce mois-ci.</p>'}</div>
      <ul class="legende legende-calendrier">${Object.values(FORMES_EV).map(([f, n]) => `<li>${MARQUEUR(f, 'var(--encre)', 10)} ${n}</li>`).join('')}<li><span class="puce-retard-ex"></span> Achat en retard</li></ul>`;
  }
  function modaleJour(d) {
    const t = auj();
    const l = R.evenements(E, affichage.liste)[d] || [];
    const corps = l.length
      ? `<ul class="liste-jour">${l.map((x) => `<li>${MARQUEUR(FORMES_EV[x.type][0], teinte(x.type === 'achat' ? STATUT[x.article.statut].couleur : x.type === 'retour' ? 'terracotta' : 'prune').hex, 12)}<span><b>${esc(x.article.nom)}</b><small>${FORMES_EV[x.type][1]}${x.type === 'achat' && R.prevu(x.article) ? ` · ${euros(R.prevu(x.article))}` : ''}${x.type === 'achat' && R.enRetard(x.article, t) ? ' · en retard' : ''}</small></span><button type="button" class="btn petit lien" data-action="detail-article" data-id="${x.article.id}">Ouvrir</button></li>`).join('')}</ul>`
      : '<p>Rien ce jour-là.</p>';
    ouvrirModale(esc(majuscule(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))), corps, '<button class="btn primaire" value="ok">Fermer</button>');
  }

  // ---------- Réglages ----------
  function vueReglages() {
    const utilisees = (cle, id) => E.articles.filter((a) => a[cle] === id).length;
    return `
      <div class="vue-tete"><div><h1>Réglages</h1><p>Tes listes, tes catégories et leurs budgets, tes délais. Chaque changement est enregistré aussitôt.</p></div></div>
      <div class="grille-reglages">
        <section class="groupe"><h3>Listes</h3><p class="aide">Noël, déménagement, rentrée… Une liste avec des articles ne peut pas être supprimée : déplace-les d'abord.</p>
          <ul class="liste-reglable">${E.listes.map((l, i) => `<li style="${styleCouleur(l.couleur)}">
            <label class="champ"><span class="sr-only">Nom de la liste ${i + 1}</span><input data-champ="liste-nom" data-i="${i}" value="${esc(l.nom)}" maxlength="60"></label>
            <label class="champ couleur"><span class="sr-only">Couleur de « ${esc(l.nom)} »</span><select data-champ="liste-couleur" data-i="${i}">${B.couleurs.map((c) => `<option value="${c.id}" ${c.id === l.couleur ? 'selected' : ''}>${c.nom}</option>`).join('')}</select><i aria-hidden="true"></i></label>
            <span class="boutons-ligne"><button class="btn-icone petit" data-action="partager" data-liste="${l.id}" aria-label="Partager « ${esc(l.nom)} »" title="${l.partage ? 'Liste partagée' : 'Partager'}">${ICONES.partage}</button><button class="btn-icone petit" data-action="liste-suppr" data-i="${i}" ${E.listes.length <= 1 || utilisees('liste', l.id) ? 'disabled' : ''} aria-label="Supprimer « ${esc(l.nom)} »" title="${utilisees('liste', l.id) ? `${pluriel(utilisees('liste', l.id), 'article')} dans cette liste` : 'Supprimer'}">${ICONES.suppr}</button></span>
            ${l.partage ? '<small class="etiquette">partagée par lien</small>' : ''}</li>`).join('')}</ul>
          <form class="ajout" data-ajout="liste"><label class="champ"><span class="sr-only">Nouvelle liste</span><input name="nom" placeholder="Nouvelle liste (ex. Rentrée)" maxlength="60"></label><button class="btn petit">Ajouter</button></form></section>
        <section class="groupe"><h3>Catégories et budgets mensuels</h3><p class="aide">Le budget d'une catégorie (facultatif) a sa jauge dans <b>Suivi et budget</b>. Une catégorie utilisée ne peut pas être supprimée.</p>
          <ul class="liste-reglable cats">${E.categories.map((c, i) => `<li style="${styleCouleur(c.couleur)}">
            <label class="champ"><span class="sr-only">Nom de la catégorie ${i + 1}</span><input data-champ="cat-nom" data-i="${i}" value="${esc(c.nom)}" maxlength="40"></label>
            <label class="champ"><span class="sr-only">Budget mensuel de « ${esc(c.nom)} » (€)</span><input data-champ="cat-budget" data-i="${i}" value="${nombreSaisie(c.budget)}" inputmode="decimal" placeholder="Budget €"></label>
            <label class="champ couleur"><span class="sr-only">Couleur de « ${esc(c.nom)} »</span><select data-champ="cat-couleur" data-i="${i}">${B.couleurs.map((x) => `<option value="${x.id}" ${x.id === c.couleur ? 'selected' : ''}>${x.nom}</option>`).join('')}</select><i aria-hidden="true"></i></label>
            <span class="boutons-ligne"><button class="btn-icone petit" data-action="cat-monter" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Monter « ${esc(c.nom)} »">${ICONES.haut}</button><button class="btn-icone petit" data-action="cat-suppr" data-i="${i}" ${E.categories.length <= 1 || utilisees('cat', c.id) ? 'disabled' : ''} aria-label="Supprimer « ${esc(c.nom)} »" title="${utilisees('cat', c.id) ? `Utilisée par ${pluriel(utilisees('cat', c.id), 'article')}` : 'Supprimer'}">${ICONES.suppr}</button></span></li>`).join('')}</ul>
          <form class="ajout" data-ajout="cat"><label class="champ"><span class="sr-only">Nouvelle catégorie</span><input name="nom" placeholder="Nouvelle catégorie" maxlength="40"></label><button class="btn petit">Ajouter</button></form></section>
        <section class="groupe"><h3>Délais et rappels</h3>
          <div class="champs-nombre">
            <label class="champ">Budget mensuel (€)<input data-champ="budget" value="${nombreSaisie(E.budgetMensuel)}" inputmode="decimal" placeholder="Ex. 500"></label>
            <label class="champ">Délai de retour par défaut (jours) <small>Pour les nouveaux articles. 14 jours : délai de rétractation courant d'un achat à distance ; vérifie les conditions du vendeur.</small><input data-champ="retourJours" type="number" min="0" max="365" value="${E.retourJours}"></label>
            <label class="champ">Alerte de retour (jours avant la limite)<input data-champ="alerteRetourJours" type="number" min="0" max="60" value="${E.alerteRetourJours}"></label>
            <label class="champ">Rappel de garantie (jours avant la fin)<input data-champ="alerteGarantieJours" type="number" min="0" max="365" value="${E.alerteGarantieJours}"></label>
          </div></section>
        <section class="groupe"><h3>Compte et sauvegarde</h3><p class="aide">Prénom, copie de tes données, export CSV, compte et guide.</p><div class="rang"><button class="btn petit" type="button" data-action="reglages">Ouvrir</button></div></section>
      </div>`;
  }

  function brancherReglages() {
    const vueEl = $('#vue');
    vueEl.addEventListener('change', (e) => {
      const el = e.target;
      const { champ } = el.dataset;
      const i = Number(el.dataset.i);
      if (!champ) return;
      const v = el.value.trim();
      retenir();
      if (champ === 'liste-nom') { if (!v) { el.value = E.listes[i].nom; return; } E.listes[i].nom = v.slice(0, 60); }
      else if (champ === 'liste-couleur') E.listes[i].couleur = el.value;
      else if (champ === 'cat-nom') { if (!v) { el.value = E.categories[i].nom; return; } E.categories[i].nom = v.slice(0, 40); }
      else if (champ === 'cat-couleur') E.categories[i].couleur = el.value;
      else if (champ === 'cat-budget' || champ === 'budget') {
        const n = R.montant(v);
        if (v && n === null) { el.value = nombreSaisie(champ === 'budget' ? E.budgetMensuel : E.categories[i].budget); return toast('Montant invalide : saisis un nombre, par exemple 300.'); }
        if (champ === 'budget') E.budgetMensuel = n; else E.categories[i].budget = n;
      } else if (['retourJours', 'alerteRetourJours', 'alerteGarantieJours'].includes(champ)) {
        const n = Math.round(Number(v));
        if (!Number.isFinite(n) || n < 0) { el.value = E[champ]; return; }
        E[champ] = Math.min(Number(el.max) || 365, n);
      }
      sauver(); rendre();
      toast('Réglage enregistré.', { libelle: 'Annuler', faire: annuler });
    });
    vueEl.addEventListener('submit', (e) => {
      const f = e.target.closest('form.ajout');
      if (!f) return;
      e.preventDefault();
      const nom = String(new FormData(f).get('nom') || '').trim();
      if (!nom) return;
      const cle = f.dataset.ajout === 'liste' ? 'listes' : 'categories';
      if (E[cle].some((x) => R.cleNom(x.nom) === R.cleNom(nom))) return toast('Ce nom existe déjà.');
      retenir();
      E[cle].push(cle === 'listes' ? { id: R.nouvelId(), nom: nom.slice(0, 60), couleur: R.couleurDuRang(E.listes.length, B.couleurs).id, partage: null } : { id: R.nouvelId(), nom: nom.slice(0, 40), couleur: R.couleurDuRang(E.categories.length, B.couleurs).id, budget: null });
      sauver(); rendre();
      toast(`« ${nom} » ajouté.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  function modaleCompte() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const corps = `<div class="groupes-compte">
        <section class="groupe"><h3>Profil</h3><label class="champ">Prénom <small>Affiché sur les listes que tu partages.</small><input name="prenom" maxlength="40" value="${esc(E.prenom)}"></label></section>
        <section class="groupe"><h3>Sauvegarde et export</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
          <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie (JSON)</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label><button class="btn petit" type="button" data-action="csv">Articles en CSV</button></div></section>
        <section class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p>`}
          <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></section>
        <section class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application.</p>
          <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></section>
        <section class="groupe"><h3>À savoir</h3><p class="aide">Aucune intelligence artificielle et aucun relevé automatique : les prix sont ceux que tu notes. Les boutons de recherche ouvrent simplement la page de recherche des sites marchands, sans lien commercial avec eux. Le délai de retour de 14 jours est le délai de rétractation courant d'un achat à distance ; il ne s'applique pas à tout (achat en magasin, produits exclus) : vérifie les conditions du vendeur.</p></section>
      </div>`;
    ouvrirModale('Compte et sauvegarde', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Fermer</button>', (f) => {
      E.prenom = String(f.get('prenom') || '').trim().slice(0, 40);
      sauver(); rendre(); toast('Réglages enregistrés.');
    });
    $('#import')?.addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const d = JSON.parse(await fichier.text());
        if (!Array.isArray(d.articles) || !Array.isArray(d.listes)) throw new Error();
        if (!confirm(`Remplacer ta liste actuelle par cette copie (${pluriel(d.articles.length, 'article')}) ?`)) return;
        const vu = E.tutorielVu;
        E = normaliser(d); delete E.majLe; E.tutorielVu = E.tutorielVu || vu;
        modale().close(); sauver(); rendre(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide de la liste d\'achats.'); }
    });
  }

  // ---------- Partage par lien ----------
  const lienPublic = (id) => `${location.origin}${location.pathname}?liste=${id}`;
  const empreintes = {};
  let minuteriePartage = null, derniereLecture = 0;
  function publierPartagesPlusTard() {
    if (session.demo || !session.jeton) return;
    clearTimeout(minuteriePartage);
    minuteriePartage = setTimeout(publierPartages, 2000);
  }
  // Republie chaque liste partagée dont le contenu visible a changé (l'invité voit toujours la liste à jour).
  async function publierPartages(forcer = false) {
    for (const l of E.listes.filter((x) => x.partage)) {
      const inst = R.instantanePartage(E, l.id, { prix: l.partage.prix });
      const emp = JSON.stringify(inst);
      if (!forcer && empreintes[l.id] === emp) continue;
      try {
        const { statut, corps } = await appel('/partage', { method: 'PUT', body: JSON.stringify({ listeId: l.id, sel: l.partage.sel, liste: inst }) }, API_LISTE);
        if (statut !== 200) continue;
        empreintes[l.id] = emp;
        majReservations(l, corps.id, corps.reservations);
      } catch { /* hors ligne : nouvel essai au prochain enregistrement */ }
    }
  }
  function majReservations(l, id, reservations) {
    const avant = JSON.stringify([l.partage.id, l.partage.reservations]);
    l.partage.id = id || l.partage.id;
    l.partage.reservations = reservations || {};
    if (JSON.stringify([l.partage.id, l.partage.reservations]) !== avant) { cache(true); if (!session.demo) { majSync('attente'); clearTimeout(minuterie); minuterie = setTimeout(envoyer, 600); } if (!modale().open) rendre(); }
  }
  // Relit les réservations des invités (au plus une fois par minute, à l'ouverture et au retour sur l'onglet).
  async function lireReservations() {
    if (session.demo || !session.jeton || Date.now() - derniereLecture < 60_000) return;
    derniereLecture = Date.now();
    for (const l of E.listes.filter((x) => x.partage)) {
      try {
        const { statut, corps } = await appel('/partage/lire', { method: 'POST', body: JSON.stringify({ listeId: l.id, sel: l.partage.sel }) }, API_LISTE);
        if (statut === 200) majReservations(l, corps.id, corps.reservations);
        else if (statut === 404) publierPartages(true);
      } catch { /* hors ligne */ }
    }
  }
  function nouveauSel() { return (R.nouvelId() + R.nouvelId()).replace(/[^a-z0-9]/g, '').slice(0, 20); }

  function modalePartage(listeId) {
    const l = listeDe(listeId);
    if (!l) return;
    const resas = Object.entries(l.partage?.reservations || {}).map(([id, r]) => ({ a: article(id), ...r })).filter((x) => x.a);
    const lien = l.partage?.id ? lienPublic(l.partage.id) : '';
    const corps = l.partage ? `
      <p>« ${esc(l.nom)} » est partagée. Toute personne qui a le lien voit les articles (sans tes notes, ni tes prix payés) et peut en réserver un sous son prénom, pour éviter les cadeaux en double. Les achats déjà faits y sont marqués « déjà acheté ».</p>
      ${session.demo ? '<p class="aide">En démo, aucun lien n\'est créé : l\'aperçu montre ce que voient tes invités.</p>' : lien ? `<label class="champ">Lien à envoyer<input id="lien-partage" readonly value="${esc(lien)}"></label>
      <div class="rang"><button class="btn primaire" type="button" data-action="copier-lien">Copier le lien</button><a class="btn" href="${esc(lien)}" target="_blank" rel="noopener">Ouvrir comme un invité ${ICONES.lien}</a></div>` : '<p class="aide">Lien en cours de création… S\'il n\'apparaît pas, vérifie ta connexion et rouvre cette fenêtre.</p>'}
      <label class="case"><input type="checkbox" id="partage-prix" ${l.partage.prix ? 'checked' : ''}> Montrer les prix aux invités</label>
      <label class="case"><input type="checkbox" id="partage-noms" ${l.partage.masquerNoms ? 'checked' : ''}> Ne pas me montrer qui a réservé (surprise)</label>
      <h3 class="titre-fiche">Réservations ${resas.length ? `<small>${resas.length}</small>` : ''}</h3>
      ${resas.length ? `<ul class="liste-jour">${resas.map((r) => `<li>${MARQUEUR('rond', 'var(--vert)', 10)}<span><b>${esc(r.a.nom)}</b><small>${l.partage.masquerNoms ? 'Réservé par un invité' : `Réservé par ${esc(r.nom)}`}${r.le ? ` · ${esc(fmt(r.le.slice(0, 10)))}` : ''}</small></span></li>`).join('')}</ul>` : '<p class="aide">Aucune réservation pour l\'instant.</p>'}
      <div class="rang"><button class="btn petit" type="button" data-action="voir-apercu" data-liste="${l.id}">Aperçu de la page invité</button>${session.demo ? '' : `<button class="btn petit" type="button" data-action="partage-nouveau" data-liste="${l.id}">Nouveau lien</button>`}<button class="btn petit danger" type="button" data-action="partage-arreter" data-liste="${l.id}">Arrêter le partage</button></div>
      ${session.demo ? '' : '<p class="aide">« Nouveau lien » rend l\'ancien inutilisable (les réservations repartent de zéro). « Arrêter le partage » le supprime.</p>'}`
      : `
      <p>Partage « ${esc(l.nom)} » par un simple lien : tes proches voient les articles et réservent ce qu'ils offrent, sans compte. Idéal pour une liste de Noël, d'anniversaire ou de naissance.</p>
      <ul class="points"><li>Visibles : nom, catégorie, priorité, quantité, liens relevés et, si tu le veux, les prix.</li><li>Jamais visibles : tes notes, tes prix payés et tes dates d'achat. Les articles abandonnés sont retirés.</li><li>La page se met à jour toute seule quand tu modifies la liste.</li></ul>
      <label class="case"><input type="checkbox" id="partage-prix" checked> Montrer les prix aux invités</label>
      ${session.demo ? '<p class="aide">En démo, le lien n\'est pas créé (rien ne quitte cet appareil) ; l\'aperçu montre ce que verraient tes invités.</p>' : ''}`;
    const pied = l.partage ? '<button class="btn primaire" value="ok">Fermer</button>' : `<button class="btn primaire" type="button" data-action="partage-creer" data-liste="${l.id}">${session.demo ? 'Activer (démo)' : 'Créer le lien'}</button><button class="btn" value="annuler">Annuler</button>`;
    ouvrirModale(`Partager « ${esc(l.nom)} »`, corps, pied);
    const reglage = (id, cle, inverse = false) => $(id)?.addEventListener('change', (e) => { if (!l.partage) return; l.partage[cle] = inverse ? !e.target.checked : e.target.checked; sauver(); if (cle === 'masquerNoms') modalePartage(l.id); });
    reglage('#partage-prix', 'prix');
    reglage('#partage-noms', 'masquerNoms');
  }
  async function creerPartage(listeId, renouveler = false) {
    const l = listeDe(listeId);
    if (!l) return;
    const prix = $('#partage-prix') ? $('#partage-prix').checked : true;
    if (renouveler && l.partage && !session.demo) {
      if (!confirm('Créer un nouveau lien ? L\'ancien ne fonctionnera plus et les réservations repartent de zéro.')) return;
      try { await appel('/partage/retirer', { method: 'POST', body: JSON.stringify({ listeId: l.id, sel: l.partage.sel }) }, API_LISTE); } catch { /* le nouveau lien remplace l'ancien de toute façon */ }
    }
    l.partage = { sel: nouveauSel(), id: '', prix, masquerNoms: l.partage?.masquerNoms || false, reservations: {} };
    sauver();
    modalePartage(l.id);
    if (session.demo) return;
    delete empreintes[l.id];
    await publierPartages();
    if (!l.partage?.id) toast('Le lien n\'a pas pu être créé : vérifie ta connexion, puis rouvre « Partager ».');
    modalePartage(l.id);
  }
  async function arreterPartage(listeId) {
    const l = listeDe(listeId);
    if (!l?.partage || !confirm(`Arrêter le partage de « ${l.nom} » ? Le lien ne fonctionnera plus.`)) return;
    if (!session.demo) {
      try { await appel('/partage/retirer', { method: 'POST', body: JSON.stringify({ listeId: l.id, sel: l.partage.sel }) }, API_LISTE); } catch { return toast('Pas de connexion : le partage n\'a pas pu être arrêté. Réessaie une fois en ligne.'); }
    }
    l.partage = null; delete empreintes[l.id];
    sauver(); modale().close(); rendre();
    toast('Partage arrêté.');
  }

  // ---------- Page de l'invité (liste partagée) ----------
  // Ouverte par ?liste=<id>, sans clé : lecture de la liste, réservation sous un prénom, annulation depuis le même appareil.
  function pageInvite(donnees, { apercu = false } = {}) {
    const { liste, reservations = {} } = donnees;
    const mesResas = apercu ? {} : (stock.lire(CLE_RESA) || {});
    const parCat = new Map();
    for (const a of [...liste.articles].sort((x, y) => x.achete - y.achete || x.prio - y.prio)) { const k = a.cat || 'Autre'; if (!parCat.has(k)) parCat.set(k, []); parCat.get(k).push(a); }
    const etat = (a) => {
      if (a.achete) return '<span class="statut mini" style="' + styleCouleur('vert') + '"><i></i>Déjà acheté</span>';
      const r = reservations[a.id];
      const mien = !apercu && mesResas[a.id];
      if (r) return `<span class="statut mini" style="${styleCouleur('ocre')}"><i></i>Réservé par ${esc(r.nom)}</span>${mien ? ` <button class="btn petit lien" data-action="invite-liberer" data-id="${esc(a.id)}">Annuler ma réservation</button>` : ''}`;
      return `<button class="btn petit primaire" data-action="invite-reserver" data-id="${esc(a.id)}" ${apercu ? 'disabled' : ''}>Je le réserve</button>`;
    };
    return `<div class="invite">
      <header class="invite-tete"><span class="marque">${MARQUE}</span><p class="surtitre">Liste partagée${liste.prenom ? ` par ${esc(liste.prenom)}` : ''}</p><h1>${esc(liste.nom)}</h1>
        <p>Réserve ce que tu comptes offrir : les autres invités le verront et éviteront le doublon. Aucun compte n'est nécessaire.</p></header>
      ${[...parCat.entries()].map(([cat, l]) => `<section class="invite-cat"><h2>${esc(cat)}</h2><ul>${l.map((a) => { const m = a.liens.filter((x) => x.prix !== null).reduce((p, x) => (!p || x.prix < p.prix ? x : p), null); return `<li class="${a.achete || reservations[a.id] ? 'pris' : ''}">
        <div class="invite-art"><h3>${esc(a.nom)}${a.qte > 1 ? ` <small>×${a.qte}</small>` : ''}</h3><p>${a.prio === 1 ? 'Très envie · ' : ''}${a.prix !== null ? `environ ${euros(a.prix)}` : ''}</p>
          ${a.liens.length ? `<p class="invite-liens">${a.liens.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener nofollow" class="${m && x === m && a.liens.length > 1 ? 'moins' : ''}">${esc(x.magasin || 'Voir')}${x.prix !== null ? ` ${euros(x.prix)}` : ''}${m && x === m && a.liens.length > 1 ? ' (moins cher)' : ''}</a>`).join('')}</p>` : ''}</div>
        <div class="invite-etat">${etat(a)}</div></li>`; }).join('')}</ul></section>`).join('') || '<p class="vide-liste">Cette liste est vide pour l\'instant.</p>'}
      <footer class="invite-pied">${apercu ? '<p class="aide">Aperçu : les boutons sont désactivés.</p>' : ''}<p>Liste tenue avec la <a href="/catalogue/liste-achats/">Liste d'achats QME</a>.</p></footer>
    </div>`;
  }
  async function ouvrirInvite(id) {
    document.title = 'Liste partagée · QME';
    document.body.classList.add('page-invite');
    $('#racine').innerHTML = '<p class="chargement">Chargement de la liste…</p>';
    let donnees;
    try {
      const r = await fetch(`${API_LISTE}/partage/${encodeURIComponent(id)}`);
      donnees = await r.json();
      if (!r.ok) throw new Error(donnees?.erreur || 'Liste introuvable.');
    } catch (x) {
      $('#racine').innerHTML = `<div class="invite"><header class="invite-tete"><span class="marque">${MARQUE}</span><h1>Liste introuvable</h1><p>${esc(x.message === 'Failed to fetch' ? 'Pas de connexion internet. Réessaie une fois en ligne.' : x.message)}</p></header></div>`;
      return;
    }
    document.title = `${donnees.liste.nom} · liste partagée`;
    const afficher = () => { $('#racine').innerHTML = pageInvite(donnees); };
    afficher();
    $('#racine').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-action^="invite-"]');
      if (!b) return;
      const art = b.dataset.id;
      if (b.dataset.action === 'invite-reserver') {
        const prenom = prompt('Ton prénom (visible par les autres invités) :', stock.lire(CLE_INVITE) || '');
        if (!prenom || !prenom.trim()) return;
        stock.ecrire(CLE_INVITE, prenom.trim().slice(0, 40));
        b.disabled = true;
        const r = await fetch(`${API_LISTE}/partage/${encodeURIComponent(id)}/reserver`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article: art, nom: prenom.trim() }) }).then((x) => x.json().then((j) => ({ ok: x.ok, j }))).catch(() => ({ ok: false, j: { erreur: 'Pas de connexion internet.' } }));
        if (r.j.reservations) donnees.reservations = r.j.reservations;
        if (r.ok) { const m = stock.lire(CLE_RESA) || {}; m[art] = r.j.jeton; stock.ecrire(CLE_RESA, m); toast('C\'est réservé. Merci !'); } else toast(r.j.erreur || 'Réservation impossible.');
        afficher();
      } else if (b.dataset.action === 'invite-liberer') {
        const m = stock.lire(CLE_RESA) || {};
        const r = await fetch(`${API_LISTE}/partage/${encodeURIComponent(id)}/liberer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ article: art, jeton: m[art] }) }).then((x) => x.json().then((j) => ({ ok: x.ok, j }))).catch(() => ({ ok: false, j: { erreur: 'Pas de connexion internet.' } }));
        if (r.j.reservations) donnees.reservations = r.j.reservations;
        if (r.ok) { delete m[art]; stock.ecrire(CLE_RESA, m); toast('Réservation annulée.'); } else toast(r.j.erreur || 'Annulation impossible.');
        afficher();
      }
    });
  }
  function apercuInvite(listeId) {
    const l = listeDe(listeId);
    const inst = R.instantanePartage(E, listeId, { prix: l.partage ? l.partage.prix : ($('#partage-prix')?.checked ?? true) });
    const resas = l.partage?.reservations || {};
    ouvrirModale('Aperçu de la page invité', `<div class="apercu-invite">${pageInvite({ liste: inst, reservations: resas }, { apercu: true })}</div>`, '<button class="btn primaire" value="ok">Fermer</button>');
  }

  // ---------- Modales ----------
  const modale = () => $('#modale');
  function ouvrirModale(titre, corps, pied, auValider) {
    const d = modale();
    d.innerHTML = `<form method="dialog" novalidate><div class="modale-tete"><h2 id="modale-titre">${titre}</h2><button type="button" data-action="fermer" aria-label="Fermer">×</button></div><div class="modale-corps">${corps}</div><div class="modale-pied">${pied}</div></form>`;
    d.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (e.submitter?.value === 'annuler') return d.close();
      const err = auValider?.(new FormData(e.target), e.submitter?.value);
      if (typeof err === 'string') { const p = d.querySelector('.erreur'); if (p) { p.textContent = err; p.scrollIntoView({ block: 'nearest' }); } return; }
      if (d.open) d.close();
    });
    if (!d.open) d.showModal();
    d.querySelector('.modale-corps').scrollTop = 0;
    if (!estTel()) d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([readonly]),select,textarea')?.focus();
  }

  function telecharger(contenu, type, nom) {
    const blob = new Blob([contenu], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- Comment ça marche ----------
  function modaleTutoriel(auto = false) {
    const blocs = [
      ['rose', 'Note ce que tu dois acheter', 'L\'<b>ajout rapide</b> suffit : article, date prévue, budget max, catégorie. La <b>fiche complète</b> ajoute priorité, quantité, prix estimé, prix cible, magasin, notes. Range tes articles dans plusieurs listes : Noël, déménagement, rentrée…'],
      ['beurre', 'Relève les prix', 'Dans la fiche, les boutons <b>Chercher l\'article sur…</b> ouvrent la recherche de Google Shopping, Amazon, Fnac, Darty, Boulanger, Decathlon, Leroy Merlin, Ikea ou idealo. Note chaque lien avec son prix du jour : le <b>moins cher</b> est mis en avant et chaque prix rejoint l\'historique. Sous ton <b>prix cible</b>, une alerte s\'affiche. Rien n\'est relevé automatiquement.'],
      ['ciel', 'Coche quand c\'est acheté', `<b>Acheté</b> passe l'article en « Reçu » en un clic, avec la date du jour et le prix payé (le prix prévu, à corriger si besoin). Le retour reste possible ${E.retourJours}&nbsp;jours après la réception (réglable) : une alerte apparaît ${E.alerteRetourJours}&nbsp;jours avant. Note la durée de garantie pour un rappel ${E.alerteGarantieJours}&nbsp;jours avant sa fin. Un achat <b>récurrent</b> revient tout seul une période plus tard.`],
      ['sable', 'Suis ton budget', '<b>Suivi et budget</b> : la jauge du mois (payé + prévu), les budgets par catégorie, la courbe sur 12 mois, les économies (estimé contre payé, achats abandonnés) et tes prix suivis. L\'<b>Échéancier</b> range les achats à venir par mois, avec un calendrier.'],
      ['rose', 'Partage une liste', 'Le bouton <b>Partager</b> d\'une liste crée un lien : tes proches voient les articles et réservent ce qu\'ils offrent sous leur prénom, sans compte. Tes notes et tes prix payés ne sont jamais montrés.'],
    ];
    const corps = `
      <p>Ta liste rassemble tout ce que tu prévois d'acheter, avec dates, prix relevés et budget. Ton rôle : noter les articles, relever les prix quand tu compares, et cocher ce que tu as acheté. Les calculs, les alertes et l'échéancier suivent tout seuls.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé : tu les retrouves sur tous tes appareils.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiere = auto && !E.articles.length;
    const pied = premiere
      ? '<button class="btn primaire" value="nouveau">Ajouter mon premier achat</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'nouveau') setTimeout(() => modaleArticle(null), 0); });
  }

  function premiersPas() {
    if (E.tutorielVu) return proposerEcranAccueil();
    setTimeout(() => {
      if (!E || E.tutorielVu || modale().open) return;
      E.tutorielVu = true; sauver();
      modaleTutoriel(true);
      modale().addEventListener('close', proposerEcranAccueil, { once: true });
    }, 300);
  }

  // ---------- Ajout à l'écran d'accueil ----------
  const appareil = () => {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/.test(ua)) return 'android';
    return 'autre';
  };
  const dejaInstalle = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let inviteInstallation = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); inviteInstallation = e; });
  window.addEventListener('appinstalled', () => { inviteInstallation = null; stock.ecrire(CLE_ACCUEIL, 'installe'); });

  const ETAPES_IOS = `<ol class="etapes-accueil">
      <li>Ouvre cette page dans <b>Safari</b>.</li>
      <li>Touche le bouton <b>Partager</b> (carré avec une flèche vers le haut). S'il n'est pas visible, touche d'abord <b>···</b>.</li>
      <li>Fais défiler et choisis <b>Sur l'écran d'accueil</b>.</li>
      <li>Laisse <b>Ouvrir comme app web</b> activé si l'option s'affiche, puis touche <b>Ajouter</b>.</li>
    </ol>`;
  const ETAPES_ANDROID = `<ol class="etapes-accueil">
      <li>Ouvre cette page dans <b>Chrome</b>.</li>
      <li>Touche le menu <b>⋮</b> en haut à droite.</li>
      <li>Choisis <b>Ajouter à l'écran d'accueil</b> (ou <b>Installer l'application</b>), puis <b>Installer</b>.</li>
    </ol>
    <p class="aide">Autre navigateur : cherche la même option dans son menu.</p>`;

  function modaleEcranAccueil(auto = false) {
    const a = appareil();
    const installable = a !== 'ios' && inviteInstallation;
    const blocs = a === 'ios' ? ETAPES_IOS
      : a === 'android' ? ETAPES_ANDROID
      : `<h3 class="titre-etapes">Sur iPhone ou iPad</h3>${ETAPES_IOS}<h3 class="titre-etapes">Sur Android</h3>${ETAPES_ANDROID}`;
    const corps = `
      <p>Enregistre ta liste sur ton écran d'accueil : elle s'ouvre ensuite d'un geste, en plein écran, comme une application, sans rien télécharger dans un magasin d'applications. Pratique en magasin pour relever un prix.</p>
      ${installable ? '<div class="rang"><button class="btn primaire" type="button" data-action="installer">Ajouter à l\'écran d\'accueil</button></div><p class="aide">Ou à la main :</p>' : ''}
      ${blocs}
      <p class="aide">Tes données restent les mêmes : l'icône ouvre cette page avec ta clé déjà enregistrée sur cet appareil.${a === 'autre' ? ' Sur ordinateur, la page fonctionne aussi directement dans le navigateur.' : ''}</p>`;
    const pied = auto
      ? '<button class="btn primaire" value="plus-tard">Plus tard</button><button class="btn" value="jamais">Ne plus afficher</button>'
      : '<button class="btn primaire" value="ok">Fermer</button>';
    ouvrirModale('Comme une application', corps, pied, (_, choix) => { if (choix === 'jamais') stock.ecrire(CLE_ACCUEIL, 'masque'); });
  }

  function proposerEcranAccueil() {
    if (dejaInstalle() || stock.lire(CLE_ACCUEIL)) return;
    if (appareil() === 'autre' && !matchMedia('(max-width:720px)').matches) return;
    setTimeout(() => { if (!modale().open && !dejaInstalle()) modaleEcranAccueil(true); }, 900);
  }

  async function installer() {
    if (!inviteInstallation) return;
    const invite = inviteInstallation; inviteInstallation = null;
    if (modale().open) modale().close();
    invite.prompt();
    const { outcome } = await invite.userChoice.catch(() => ({}));
    if (outcome === 'accepted') stock.ecrire(CLE_ACCUEIL, 'installe');
  }

  // ---------- Toast ----------
  let minuterieToast = null;
  function toast(texte, action) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(texte)}</span>${action ? `<button type="button">${esc(action.libelle)}</button>` : ''}`;
    el.hidden = false;
    if (action) el.querySelector('button').onclick = () => { el.hidden = true; action.faire(); };
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => { el.hidden = true; }, action ? 7000 : 5000);
  }

  // ---------- Actions ----------
  function gerer(el) {
    const { action, id } = el.dataset;
    if (action?.startsWith('invite-')) return;
    const a = id && E ? article(id) : null;
    const i = Number(el.dataset.i);
    switch (action) {
      case 'demo': ouvrirDemo(); break;
      case 'demo-reinit': if (confirm('Effacer les données de démo et repartir de l\'exemple ?')) { stock.suppr(CLE_DEMO); E = donneesDemo(); E.tutorielVu = true; cache(); rendre(); } break;
      case 'deconnexion': if (modale().open) modale().close(); deconnecter(); break;
      case 'accueil-fin': terminerAccueil(); break;
      case 'vue': if (modale().open) modale().close(); changerVue(el.dataset.vue); break;
      case 'reglages': modaleCompte(); break;
      case 'ecran-accueil': modaleEcranAccueil(); break;
      case 'tutoriel': modaleTutoriel(); break;
      case 'installer': installer(); break;
      case 'exporter': telecharger(JSON.stringify(E, null, 2), 'application/json', `liste-achats-${auj()}.json`); break;
      case 'csv': telecharger('﻿' + R.versCsv(E, vue === 'liste' ? R.trier(R.filtrer(E, affichage), affichage.tri, auj()) : E.articles), 'text/csv;charset=utf-8', `liste-achats-${auj()}.csv`); break;
      case 'imprimer': window.print(); break;
      case 'fermer': modale().close(); break;
      case 'nouveau': modaleArticle(null); break;
      case 'detail-article': if (a) modaleArticle(a.id); break;
      case 'achete': if (a) { retenir(); R.marquerAchete(a, auj()); sauver(); rendre(); toast(`« ${a.nom} » acheté et reçu aujourd'hui${a.prixPaye !== null ? ` (${euros(a.prixPaye)})` : ''}.`, { libelle: 'Annuler', faire: annuler }); } break;
      case 'recu': if (a) { retenir(); R.changerStatut(a, 'recu', auj()); sauver(); rendre(); toast(`« ${a.nom} » reçu.`, { libelle: 'Annuler', faire: annuler }); } break;
      case 'article-suppr': if (a) { retenir(); E.articles = E.articles.filter((x) => x.id !== a.id); modale().close(); sauver(); rendre(); toast(`« ${a.nom} » supprimé.`, { libelle: 'Annuler', faire: annuler }); } break;
      case 'ligne-lien': $('#lignes-liens').insertAdjacentHTML('beforeend', ligneLien({})); $('#lignes-liens li:last-child input')?.focus(); break;
      case 'ligne-prix': $('#lignes-prix').insertAdjacentHTML('afterbegin', lignePrix({})); $('#lignes-prix li:first-child [name=h-prix]')?.focus(); break;
      case 'ligne-retirer': el.closest('li')?.remove(); break;
      case 'voir-liste': affichage.liste = el.dataset.liste; garderAffichage(); rendre(); break;
      case 'voir-alertes': affichage.toutesAlertes = true; rendre(); break;
      case 'filtre-clos': affichage.masquerClos = el.checked; garderAffichage(); rendre(); break;
      case 'filtres-effacer': Object.assign(affichage, { statut: '', cat: '', recherche: '', masquerClos: false }); garderAffichage(); rendre(); break;
      case 'filtre-echeancier': affichage.echeancier = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'mois-prec': moisCal = R.moisSuivant(moisCal, -1); rendre(); break;
      case 'mois-suiv': moisCal = R.moisSuivant(moisCal, 1); rendre(); break;
      case 'mois-auj': moisCal = R.premierDuMois(auj()); rendre(); break;
      case 'jour': modaleJour(el.dataset.date); break;
      case 'partager': modalePartage(el.dataset.liste); break;
      case 'partage-creer': creerPartage(el.dataset.liste); break;
      case 'partage-nouveau': creerPartage(el.dataset.liste, true); break;
      case 'partage-arreter': arreterPartage(el.dataset.liste); break;
      case 'voir-apercu': apercuInvite(el.dataset.liste); break;
      case 'copier-lien': { const c = $('#lien-partage'); if (!c) break; navigator.clipboard?.writeText(c.value).then(() => toast('Lien copié.'), () => { c.select(); toast('Sélectionne le lien et copie-le.'); }); break; }
      case 'liste-suppr': { const l = E.listes[i]; if (E.articles.some((x) => x.liste === l.id)) break; retenir(); E.listes.splice(i, 1); if (affichage.liste === l.id) affichage.liste = ''; sauver(); rendre(); toast(`Liste « ${l.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'cat-monter': if (i > 0) { retenir(); [E.categories[i - 1], E.categories[i]] = [E.categories[i], E.categories[i - 1]]; sauver(); rendre(); } break;
      case 'cat-suppr': { const c = E.categories[i]; if (E.articles.some((x) => x.cat === c.id)) break; retenir(); E.categories.splice(i, 1); if (affichage.cat === c.id) affichage.cat = ''; sauver(); rendre(); toast(`Catégorie « ${c.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler }); break; }
      default: break;
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.tagName === 'INPUT') return;
    gerer(el);
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('input[data-action]'); if (el) gerer(el); });
  document.addEventListener('click', (e) => { if (e.target === modale()) modale().close(); });
  MQ_TEL.addEventListener('change', () => { if (E && $('#vue') && !modale().open) rendre(); });

  window.addEventListener('online', () => { if (etatSync === 'horsligne' || etatSync === 'attente') envoyer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !E) return;
    rafraichir();
    lireReservations();
    if (!modale().open && $('#vue')) rendre(); // retards et alertes ont pu changer
  });
  window.addEventListener('beforeunload', (e) => { if (etatSync === 'attente' || etatSync === 'envoi') { envoyer(); e.preventDefault(); } });

  // ---------- Démarrage ----------
  async function init() {
    const partage = new URLSearchParams(location.search).get('liste');
    if (partage) return ouvrirInvite(partage);
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    const code = stock.lire(CLE_CODE);
    const demoDemandee = new URLSearchParams(location.search).has('demo');
    if (demoDemandee && code !== CODE_DEMO && !code) { ouvrirDemo(false); history.replaceState(null, '', location.pathname + location.hash); return; }
    if (demoDemandee) history.replaceState(null, '', location.pathname + location.hash);
    if (!code) return ecranConnexion();
    if (code === CODE_DEMO) return ouvrirDemo();
    session.code = code;
    try { session.memoriser = localStorage.getItem(CLE_CODE) !== null; } catch { session.memoriser = false; }
    try {
      const { statut, corps } = await appel('/connexion', { method: 'POST', body: JSON.stringify({ code, produit: PRODUIT }) });
      if (statut === 401 || statut === 403) return deconnecter(corps?.erreur || 'Ce code d\'accès n\'est plus valide.');
      if (statut !== 200) throw new Error();
      if (corps.produit !== PRODUIT) return deconnecter('Cette clé ouvre un autre template QME.');
      session.jeton = corps.jeton;
      chargerDepuisServeur(corps.donnees);
    } catch {
      const c = stock.lire(CLE_CACHE);
      if (c && c.code === code && c.etat && c.jeton) {
        E = normaliser(c.etat); session.base = c.base; session.jeton = c.jeton;
        demarrer(); majSync('horsligne');
      } else ecranConnexion('Pas de connexion internet. Réessaie une fois en ligne.');
    }
  }

  // Exposé pour les tests automatisés uniquement (aucune donnée sensible).
  window.__listeAchats = { etat: () => E, regles: R };
  init();
})();
