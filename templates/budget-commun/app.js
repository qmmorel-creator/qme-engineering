// Gestion Dépenses Communes QME : dépenses partagées d'un foyer, soldes et équilibrage, synchronisés par clé.
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.BCM;
  const API = '/api/templates';
  const PRODUIT = 'BCM';
  const CLE_CODE = 'qme-bcm-code';
  const CLE_CACHE = 'qme-bcm-cache';
  const CLE_DEMO = 'qme-bcm-demo';
  const CODE_DEMO = 'DEMO';
  const CLE_ACCUEIL = 'qme-bcm-ecran-accueil';
  const MAX_MEMBRES = 6;

  // ---------- Outils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pluriel = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
  const maintenant = () => new Date().toISOString();
  const eur = (c, o) => R.euros(c, o);
  // Valeur d'un champ montant : 1234,5 (sans symbole), pour la saisie.
  // Montant négatif (compte à découvert) : « -12,50 ».
  const versSaisie = (c) => (Number.isInteger(c) ? `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, '0')}` : '');
  const stock = {
    lire(cle) { try { const v = localStorage.getItem(cle) ?? sessionStorage.getItem(cle); return v ? JSON.parse(v) : null; } catch { return null; } },
    ecrire(cle, v, session = false) { try { (session ? sessionStorage : localStorage).setItem(cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
    suppr(cle) { try { localStorage.removeItem(cle); sessionStorage.removeItem(cle); } catch { /* idem */ } },
  };

  // Dates locales AAAA-MM-JJ (comparables comme des chaînes).
  const deux = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
  const versDate = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j || 1); };
  const auj = () => iso(new Date());
  const moisCourant = () => auj().slice(0, 7);
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => versDate(s).toLocaleDateString('fr-FR', o);
  const nomMois = (m, court = false) => versDate(`${m}-01`).toLocaleDateString('fr-FR', court ? { month: 'short' } : { month: 'long', year: 'numeric' });
  const quand = (s) => {
    const t = auj();
    if (s === t) return 'aujourd\'hui';
    if (s === iso(new Date(Date.now() - 86400000))) return 'hier';
    return fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  };

  // « compte » : couleur neutre du compte commun dans les graphiques (distincte des six couleurs des membres).
  const hex = (id) => (id === 'compte' ? '#8C857A' : (B.couleurs.find((c) => c.id === id) || B.couleurs[6]).hex);
  const texteSur = (id) => (id === 'jaune' ? 'var(--encre)' : '#fff');
  const modeInfo = (id) => B.modes.find((m) => m.id === id) || B.modes[0];

  // ---------- État ----------
  let E = null;
  // code : ce que l'acheteur a saisi (clé Gumroad ou code BCM) ; jeton : code interne pour les données.
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true };
  let vue = 'soldes';
  let moisVue = null;
  let modeBilan = 'mois';
  let anneeVue = Number(moisCourant().slice(0, 4));
  let filtres = { mois: null, payeur: '', categorie: '' };
  let annulation = null;

  // Deux fonctionnements (réglage du foyer) :
  // - « avances » : chacun paie de son côté, l'outil calcule qui rembourse qui (soldes, équilibrage) ;
  // - « compte » : un compte commun paie les dépenses, l'outil calcule combien chacun y verse chaque mois.
  // Les données d'avant cette option n'ont pas de réglage : elles restent en « avances ».
  const COMPTE = R.COMPTE;
  const CLES = ['egale', 'prorata', 'parts'];
  const etatVide = () => ({
    version: 1, tutorielVu: false, foyer: { nom: '', modele: null, modifLe: '' },
    reglages: { modeDefaut: 'egale', fonctionnement: 'avances', cle: { mode: 'prorata', parts: {} }, modifLe: '' },
    membres: [], categories: [], depenses: [], recurrentes: [], virements: [], versements: [], alimentations: [], supprimes: {},
  });
  const normaliser = (d) => {
    const v = etatVide();
    if (!d || typeof d !== 'object') return v;
    const tab = (x) => (Array.isArray(x) ? x : []);
    const reglages = { ...v.reglages, ...(d.reglages || {}) };
    if (!['avances', 'compte'].includes(reglages.fonctionnement)) reglages.fonctionnement = 'avances';
    if (!reglages.cle || typeof reglages.cle !== 'object' || !CLES.includes(reglages.cle.mode)) {
      reglages.cle = { mode: CLES.includes(reglages.modeDefaut) ? reglages.modeDefaut : 'egale', parts: {} };
    }
    return {
      ...v, ...d,
      foyer: { ...v.foyer, ...(d.foyer || {}) }, reglages,
      membres: tab(d.membres), categories: tab(d.categories), depenses: tab(d.depenses).filter((x) => Number.isInteger(x?.montant)),
      recurrentes: tab(d.recurrentes), virements: tab(d.virements),
      versements: tab(d.versements).filter((x) => Number.isInteger(x?.montant)), alimentations: tab(d.alimentations),
      supprimes: d.supprimes && typeof d.supprimes === 'object' ? d.supprimes : {},
    };
  };
  const modeCompte = () => E?.reglages.fonctionnement === 'compte';
  const membre = (id) => E.membres.find((m) => m.id === id);
  const nom = (id) => (id === COMPTE ? 'Compte commun' : membre(id)?.nom || 'Ancien membre');
  const pourQui = (x) => (x.pour && x.pour !== 'foyer' ? `pour ${nom(x.pour)}` : 'pour le foyer');
  const categorie = (id) => E.categories.find((c) => c.id === id);
  const nomCat = (id) => categorie(id)?.nom || 'Sans catégorie';
  const categoriePrevision = (x) => (categorie(x?.categorie) ? x.categorie : (categorie('divers') ? 'divers' : E.categories[0]?.id));
  const clePrevision = (x) => x.budgetId || `${categoriePrevision(x) || ''}::${String(x.libelle || '').trim().toLocaleLowerCase('fr-FR')}`;
  const toucher = (x) => { x.modifLe = maintenant(); return x; };
  function supprimer(cle, id) {
    E[cle] = E[cle].filter((x) => x.id !== id);
    E.supprimes[id] = maintenant();
  }

  // Dépenses récurrentes dues jusqu'à aujourd'hui (au lancement et au retour sur l'onglet).
  function generer() {
    if (!E) return 0;
    const n = R.genererRecurrentes(E.recurrentes, E.depenses, E.supprimes, auj(), E.membres);
    if (n.length) E.depenses.push(...n);
    return n.length;
  }

  // Les dépenses payées par le compte commun n'entrent pas dans les soldes entre personnes.
  const soldesActuels = () => R.soldes(E.membres, E.depenses.filter((d) => d.payeur !== COMPTE), E.virements);

  // ---------- Compte commun : calcul d'un mois ----------
  const idAlim = (m) => `a-${m}`;
  const alim = (m) => E.alimentations.find((x) => x.id === idAlim(m)) || null;
  function assurerAlimentation(m) {
    let a = alim(m);
    if (!a) {
      const b = R.besoinCompte(E, m);
      a = { id: idAlim(m), mois: m, courantes: b.courantes, autres: b.autres, solde: null, modifLe: maintenant() };
      E.alimentations.push(a);
    }
    return a;
  }
  function calculCompte(m) {
    const aMois = alim(m);
    const membres = E.membres.map((mb) => ({ ...mb, revenu: Number.isInteger(aMois?.revenus?.[mb.id]) ? aMois.revenus[mb.id] : mb.revenu }));
    const recurrentesMois = Object.entries(aMois?.chargesPerso || {}).filter(([, montant]) => Number.isInteger(montant) && montant > 0).map(([id, montant]) => ({
      id: `perso-${m}-${id}`, libelle: 'Charge personnelle prévue', montant, payeur: COMPTE, pour: id, categorie: 'divers', jour: 1, debut: m, fin: m, actif: true,
    }));
    const etatMois = { ...E, membres, recurrentes: [...E.recurrentes, ...recurrentesMois] };
    const { ch, courantes, autres, solde, ...res } = R.besoinCompte(etatMois, m);
    const deja = R.verses(E.versements, m, E.membres);
    const reste = Object.fromEntries(E.membres.map((mb) => [mb.id, Math.max(0, res.versements[mb.id] - deja[mb.id])]));
    // Estimation de fin du mois précédent, proposée comme solde de départ.
    const p = alim(R.ajoutMois(m, -1));
    const estimePrec = Number.isInteger(p?.solde) ? R.soldeEstime(p.solde, E.versements, E.depenses, p.mois) : null;
    const estime = solde === null ? null : R.soldeEstime(solde, E.versements, E.depenses, m, m === moisCourant() ? auj() : `${m}-31`);
    const depCompte = E.depenses.filter((d) => d.payeur === COMPTE && R.moisDe(d.date) === m).reduce((s, d) => s + d.montant, 0);
    return { ...res, ch, courantes, autres, solde, deja, reste, estimePrec, estime, depCompte };
  }
  const moisAvecDonnees = () => [...new Set([...E.depenses.map((d) => R.moisDe(d.date)), moisCourant()])].sort().reverse();

  // ---------- Stockage et synchronisation ----------
  let minuterie = null, envoiEnCours = false, aRenvoyer = false, etatSync = 'ok';

  function cache(nonEnvoye = false) {
    if (session.demo) { stock.ecrire(CLE_DEMO, E); return; }
    stock.ecrire(CLE_CACHE, { code: session.code, jeton: session.jeton, etat: E, base: session.base, nonEnvoye }, !session.memoriser);
  }

  function sauver() {
    cache(true);
    if (session.demo) return;
    majSync('attente');
    clearTimeout(minuterie);
    minuterie = setTimeout(envoyer, 600);
  }

  async function appel(chemin, options = {}) {
    const r = await fetch(API + chemin, { ...options, headers: { 'content-type': 'application/json', ...(session.jeton ? { 'x-code': session.jeton } : {}), ...(options.headers || {}) } });
    let corps = null;
    try { corps = await r.json(); } catch { /* corps vide */ }
    return { statut: r.status, corps };
  }

  // Conflit : un autre appareil du foyer a écrit entre-temps. On fusionne les deux versions
  // (aucune dépense perdue), on prévient, puis on renvoie la version fusionnée.
  function fusionnerAvec(serveur) {
    const { etat, conflits } = R.fusionner(E, serveur);
    E = normaliser(etat);
    session.base = serveur.majLe;
    generer();
    cache(true);
    rendre();
    const texte = conflits
      ? `Un autre appareil a modifié le budget en même temps. Les deux versions sont réunies ; pour ${pluriel(conflits, 'élément modifié')} des deux côtés, la modification la plus récente est gardée.`
      : 'Un autre appareil a enregistré en même temps : ses modifications sont réunies aux tiennes.';
    toast(texte);
  }

  async function envoyer() {
    if (session.demo) return;
    if (envoiEnCours) { aRenvoyer = true; return; }
    envoiEnCours = true;
    majSync('envoi');
    try {
      const { statut, corps } = await appel('/donnees', { method: 'PUT', body: JSON.stringify({ donnees: E, base: session.base }) });
      if (statut === 409 && corps?.donnees) {
        fusionnerAvec(corps.donnees);
        aRenvoyer = true;
      } else if (statut === 401) {
        deconnecter('Ce code d\'accès n\'est plus valide.');
        return;
      } else if (statut !== 200) {
        throw new Error(String(statut));
      } else {
        session.base = corps.majLe;
        cache(false);
        majSync('ok');
      }
    } catch {
      majSync('horsligne');
    } finally {
      envoiEnCours = false;
      if (aRenvoyer) { aRenvoyer = false; envoyer(); }
    }
  }

  async function rafraichir() {
    // Retour sur l'onglet ou relève périodique : récupère la version d'un autre appareil du foyer.
    if (session.demo || !session.jeton || envoiEnCours) return;
    try {
      const { statut, corps } = await appel('/donnees');
      if (statut !== 200 || !corps?.donnees || corps.donnees.majLe === session.base) return;
      if (etatSync === 'attente' || etatSync === 'horsligne') { fusionnerAvec(corps.donnees); envoyer(); return; }
      E = normaliser(corps.donnees);
      session.base = corps.donnees.majLe;
      const n = generer();
      cache(n > 0);
      if (!modale().open) rendre();
      if (n) sauver();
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
  // Code BCM-XXXX-XXXX-XXXX-XXXX ou clé de licence Gumroad XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX.
  // Code interne QME (BCM, REV…) : 3 lettres dont au moins une hors A-F (une clé Gumroad est hexadécimale).
  // Les codes d'autres templates sont reconnus pour être refusés avec un message clair.
  const interne = (n) => /^[A-Z]{3}/.test(n) && /[G-Z]/.test(n.slice(0, 3));
  function formaterCode(v) {
    const n = v.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (n === 'DEMO' || 'DEMO'.startsWith(n)) return n;
    if (interne(n)) { const r = n.slice(0, 19); return [r.slice(0, 3), r.slice(3, 7), r.slice(7, 11), r.slice(11, 15), r.slice(15, 19)].filter(Boolean).join('-'); }
    const l = n.slice(0, 32);
    return [l.slice(0, 8), l.slice(8, 16), l.slice(16, 24), l.slice(24, 32)].filter(Boolean).join('-');
  }
  const codeComplet = (c) => { const n = c.replace(/-/g, ''); return (interne(n) && n.length === 19) || (/^[0-9A-F]{32}$/.test(n)); };

  async function connecter(code, memoriser) {
    if (code.replace(/-/g, '') === CODE_DEMO) return ouvrirDemo();
    const { statut, corps } = await appel('/connexion', { method: 'POST', body: JSON.stringify({ code, produit: PRODUIT }) });
    if (statut === 401) throw new Error('Clé ou code inconnu. Copie-le depuis l\'e-mail reçu après l\'achat.');
    if (statut !== 200) throw new Error(corps?.erreur || 'Le service ne répond pas. Réessaie dans un instant.');
    // Clé d'un autre template : ne jamais écrire nos données dans son espace.
    if (corps.produit !== PRODUIT) throw new Error('Cette clé ouvre un autre template QME : utilise la page qm-engineering.fr/connexion/.');
    session.code = code; session.jeton = corps.jeton; session.demo = false; session.memoriser = memoriser;
    stock.suppr(CLE_CODE);
    stock.ecrire(CLE_CODE, code, !memoriser);
    chargerDepuisServeur(corps.donnees);
  }

  function chargerDepuisServeur(donnees) {
    const c = stock.lire(CLE_CACHE);
    // Modifications faites hors ligne : gardées telles quelles si le serveur n'a pas bougé,
    // sinon fusionnées avec la version d'un autre appareil (rien n'est perdu).
    if (c && c.code === session.code && c.nonEnvoye && c.etat) {
      if (!donnees || c.base === donnees.majLe) { E = normaliser(c.etat); session.base = donnees?.majLe ?? null; }
      else { E = normaliser(R.fusionner(normaliser(c.etat), donnees).etat); session.base = donnees.majLe; }
      generer();
      demarrer(); envoyer();
      return;
    }
    E = donnees ? normaliser(donnees) : null;
    session.base = donnees?.majLe ?? null;
    if (E && E.membres.length) {
      const n = generer();
      cache(n > 0); demarrer();
      if (n) sauver();
    } else ecranAccueil();
  }

  // variante : 'compte' ou 'avances' force des données neuves de ce fonctionnement.
  function ouvrirDemo(memoriser = true, variante = null) {
    session.demo = true; session.code = null; session.jeton = null;
    if (memoriser) stock.ecrire(CLE_CODE, CODE_DEMO);
    // `?demo&reinit` : repartir des données d'exemple, datées d'aujourd'hui.
    if (new URLSearchParams(location.search).has('reinit')) stock.suppr(CLE_DEMO);
    if (variante) E = normaliser(variante === 'compte' ? donneesDemoCompte() : donneesDemo());
    else E = normaliser(stock.lire(CLE_DEMO) || donneesDemo());
    generer();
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

  // ---------- Données de démonstration (relatives à aujourd'hui) ----------
  // Couple au prorata des revenus ; loyer et factures récurrents depuis 3 mois ; un week-end
  // partagé en parts ; un restaurant en montants ; un virement d'équilibrage fait au début du mois ;
  // le mois le plus ancien du graphique est vide (avant l'installation).
  function donneesDemo() {
    E = etatVide();
    const t = auj(), m0 = moisCourant();
    const m = (n) => R.ajoutMois(m0, n);
    const jour = (mois, j) => `${mois}-${deux(Math.min(j, R.joursDansMois(mois)))}`;
    E.foyer = { nom: 'Camille et Sami', modele: 'couple', modifLe: '' };
    // Réglages complets (fonctionnement et clé) : sans eux, « Changer de fonctionnement » vers le compte commun plantait la démo.
    E.reglages = { modeDefaut: 'prorata', fonctionnement: 'avances', cle: { mode: 'prorata', parts: {} }, modifLe: '' };
    E.membres = [
      { id: 'cam', nom: 'Camille', couleur: 'bleu', revenu: 260000, modifLe: '' },
      { id: 'sam', nom: 'Sami', couleur: 'jaune', revenu: 190000, modifLe: '' },
    ];
    const modele = B.modeles[0];
    E.categories = modele.categories.map((id) => ({ id, nom: B.categories.find((c) => c.id === id).nom, modifLe: '' }));
    const tous = ['cam', 'sam'];
    E.recurrentes = [
      { id: 'loyer', libelle: 'Loyer et charges', montant: 98000, payeur: 'cam', categorie: 'logement', jour: 5, debut: m(-3), fin: null, actif: true, repartition: { mode: 'prorata', participants: tous }, modifLe: '' },
      { id: 'elec', libelle: 'Électricité', montant: 7400, payeur: 'sam', categorie: 'energie', jour: 10, debut: m(-3), fin: null, actif: true, repartition: { mode: 'prorata', participants: tous }, modifLe: '' },
      { id: 'box', libelle: 'Internet', montant: 2999, payeur: 'sam', categorie: 'abonnements', jour: 8, debut: m(-3), fin: null, actif: true, repartition: { mode: 'egale', participants: tous }, modifLe: '' },
      { id: 'assu', libelle: 'Assurance habitation', montant: 1840, payeur: 'cam', categorie: 'assurances', jour: 15, debut: m(-3), fin: null, actif: true, repartition: { mode: 'egale', participants: tous }, modifLe: '' },
    ];
    const ajouter = (date, libelle, montant, payeur, cat, repartition = { mode: 'prorata', participants: tous }) => {
      if (date > t) return;
      const res = R.repartir(montant, E.membres.filter((x) => repartition.participants.includes(x.id)), repartition.mode, repartition);
      E.depenses.push({ id: uid(), date, libelle, montant, payeur, categorie: cat, repartition, quotes: res.quotes, modifLe: '' });
    };
    // Installation (mois −4) : achats ponctuels, aucune récurrente encore.
    ajouter(jour(m(-4), 18), 'Meubles de cuisine', 62000, 'cam', 'maison', { mode: 'egale', participants: tous });
    ajouter(jour(m(-4), 22), 'Déménagement (location du camion)', 14900, 'sam', 'transport', { mode: 'egale', participants: tous });
    ajouter(jour(m(-4), 27), 'Premières courses', 11870, 'sam', 'courses');
    // Courses régulières, payées à tour de rôle.
    const courses = [8420, 6315, 10290, 4785, 9160, 7340, 5590, 11205, 6880, 8045, 7710, 9930, 5240, 10480];
    let k = 0;
    for (let i = -3; i <= 0; i++) {
      for (const j of [3, 11, 19, 26]) ajouter(jour(m(i), j), k % 3 === 2 ? 'Marché' : 'Courses de la semaine', courses[k % courses.length], k++ % 2 ? 'sam' : 'cam', 'courses');
    }
    ajouter(jour(m(-2), 14), 'Week-end à la mer (avec le frère de Sami)', 45000, 'sam', 'sorties', { mode: 'parts', participants: tous, parts: { cam: 1, sam: 2 } });
    ajouter(jour(m(-1), 21), 'Restaurant', 6400, 'cam', 'sorties', { mode: 'montants', participants: tous, montants: { cam: 4000, sam: 2400 } });
    ajouter(jour(m(-1), 9), 'Pharmacie', 2360, 'cam', 'sante', { mode: 'egale', participants: tous });
    ajouter(jour(m(-3), 24), 'Lampe du salon', 8900, 'sam', 'maison', { mode: 'egale', participants: tous });
    ajouter(jour(m(0), 2), 'Cinéma', 2380, 'sam', 'sorties', { mode: 'egale', participants: tous });
    ajouter(t, 'Boulangerie', 840, 'cam', 'courses', { mode: 'egale', participants: tous });
    // Récurrentes jusqu'à aujourd'hui, avec les vraies règles.
    E.depenses.push(...R.genererRecurrentes(E.recurrentes, E.depenses, {}, t, E.membres));
    // Virement d'équilibrage : solde de fin du mois dernier réglé le 1er du mois.
    const avant = E.depenses.filter((d) => d.date < `${m0}-01`);
    for (const v of R.equilibrer(R.soldes(E.membres, avant, []))) {
      E.virements.push({ id: uid(), date: `${m0}-01`, de: v.de, a: v.a, montant: v.montant, note: 'Équilibrage du mois dernier', modifLe: '' });
    }
    E.depenses.sort((a, b) => a.date.localeCompare(b.date));
    return E;
  }

  // Démo du fonctionnement « compte commun » : le même couple alimente un compte joint au prorata
  // des revenus. Récurrentes payées par le compte depuis 3 mois, dont le forfait de Sami (charge
  // personnelle) ; mois passés renseignés et alimentés ; ce mois-ci, Camille a versé, pas Sami.
  function donneesDemoCompte() {
    E = etatVide();
    const t = auj(), m0 = moisCourant();
    const m = (n) => R.ajoutMois(m0, n);
    const jour = (mois, j) => `${mois}-${deux(Math.min(j, R.joursDansMois(mois)))}`;
    E.foyer = { nom: 'Camille et Sami', modele: 'couple', modifLe: '' };
    E.reglages = { modeDefaut: 'prorata', fonctionnement: 'compte', cle: { mode: 'prorata', parts: {} }, modifLe: '' };
    E.tutorielVu = false;
    E.membres = [
      { id: 'cam', nom: 'Camille', couleur: 'bleu', revenu: 260000, modifLe: '' },
      { id: 'sam', nom: 'Sami', couleur: 'jaune', revenu: 190000, modifLe: '' },
    ];
    E.categories = B.modeles[0].categories.map((id) => ({ id, nom: B.categories.find((c) => c.id === id).nom, modifLe: '' }));
    const tous = ['cam', 'sam'];
    const rep = (pour) => ({ mode: 'egale', participants: pour === 'foyer' ? tous : [pour] });
    const r = (id, libelle, montant, categorie, j, pour = 'foyer') => ({ id, libelle, montant, payeur: COMPTE, pour, categorie, jour: j, debut: m(-3), fin: null, actif: true, repartition: rep(pour), modifLe: '' });
    E.recurrentes = [
      r('loyer', 'Loyer et charges', 98000, 'logement', 5), r('elec', 'Électricité', 7400, 'energie', 10),
      r('box', 'Internet', 2999, 'abonnements', 8), r('assu', 'Assurance habitation', 1840, 'assurances', 15),
      r('tel-sam', 'Forfait téléphone de Sami', 1599, 'abonnements', 12, 'sam'),
    ];
    const ajouter = (date, libelle, montant, cat, pour = 'foyer') => {
      if (date > t) return;
      const repartition = rep(pour);
      E.depenses.push({ id: uid(), date, libelle, montant, payeur: COMPTE, pour, categorie: cat, repartition, quotes: R.repartir(montant, E.membres.filter((x) => repartition.participants.includes(x.id)), 'egale').quotes, modifLe: '' });
    };
    const courses = [8420, 6315, 10290, 4785, 9160, 7340, 5590, 11205, 6880, 8045, 7710, 9930, 5240, 10480];
    let k = 0;
    for (let i = -3; i <= 0; i++) for (const j of [3, 11, 19, 26]) ajouter(jour(m(i), j), k % 3 === 2 ? 'Marché' : 'Courses de la semaine', courses[k++ % courses.length], 'courses');
    ajouter(jour(m(-2), 14), 'Week-end à la mer', 32000, 'sorties');
    ajouter(jour(m(-1), 21), 'Restaurant', 6400, 'sorties');
    ajouter(jour(m(-1), 9), 'Pharmacie', 2360, 'sante');
    ajouter(jour(m(0), 2), 'Cinéma', 2380, 'sorties');
    E.depenses.push(...R.genererRecurrentes(E.recurrentes, E.depenses, {}, t, E.membres));
    E.depenses.sort((a, b) => a.date.localeCompare(b.date));
    // Mois passés : solde saisi en début de mois (estimation du mois d'avant), versements faits la veille du 1er.
    let solde = 15000;
    for (let i = -3; i <= 0; i++) {
      const mm = m(i);
      E.alimentations.push({ id: idAlim(mm), mois: mm, solde, courantes: 50000, autres: i === -1 ? 9000 : 0, modifLe: '' });
      const c = calculCompte(mm);
      const veille = `${R.ajoutMois(mm, -1)}-${deux(R.joursDansMois(R.ajoutMois(mm, -1)))}`;
      for (const mb of E.membres) {
        if (i === 0 && mb.id === 'sam') continue; // ce mois-ci, Sami n'a pas encore versé
        if (c.versements[mb.id] > 0) E.versements.push({ id: uid(), date: veille, mois: mm, de: mb.id, montant: c.versements[mb.id], note: '', modifLe: '' });
      }
      solde = R.soldeEstime(solde, E.versements, E.depenses, mm);
    }
    return E;
  }

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;

  function ecranConnexion(message = '') {
    document.title = 'Gestion Dépenses Communes · QME';
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        <svg class="formes" viewBox="0 0 560 300" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <circle cx="120" cy="150" r="120" fill="#1D4E89"/>
          <circle cx="250" cy="150" r="120" fill="#F5B400"/>
          <path d="M185 49.1 A120 120 0 0 1 185 250.9 A120 120 0 0 1 185 49.1 Z" fill="#141414"/>
          <rect x="390" y="30" width="160" height="240" fill="#D9302A"/>
          <rect x="390" y="140" width="160" height="20" fill="#F0EDE6"/>
        </svg>
        <div class="accroche">
          <p class="surtitre">Gestion Dépenses Communes · couple, colocation, famille</p>
          <h1>Qui doit combien à qui, sans calculette.</h1>
          <p>Chacun note ce qu'il paie, à parts égales, au prorata des revenus ou en parts. Les soldes se tiennent à jour et l'équilibrage tient en un virement.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre ton budget commun</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après l'achat. Pour y faire entrer les autres membres, tu leur donneras ensuite le code de partage de l'onglet Foyer : tout le foyer verra les mêmes comptes.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir le budget</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec des données d'exemple</button>
        <p class="mention">Pas encore de budget commun ? <a href="/templates/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans l'e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
      </section>
    </div>`;
    const champ = $('#code');
    champ.addEventListener('input', () => {
      const fin = champ.selectionStart === champ.value.length;
      champ.value = formaterCode(champ.value);
      if (fin) champ.setSelectionRange(champ.value.length, champ.value.length);
    });
    $('#form-code').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = formaterCode(champ.value);
      const err = $('#erreur-code');
      const bouton = e.target.querySelector('button[type=submit]');
      if (!codeComplet(code) && code !== CODE_DEMO) { err.textContent = interne(code) ? 'Code incomplet : 3 lettres suivies de 4 blocs de 4 caractères.' : 'Clé incomplète : elle compte 4 blocs de 8 caractères (copie-la depuis l\'e-mail de Gumroad).'; champ.focus(); return; }
      bouton.disabled = true; bouton.textContent = 'Vérification…'; err.textContent = '';
      try { await connecter(code, $('#memoriser').checked); } catch (x) {
        err.textContent = x.message === 'Failed to fetch' ? 'Pas de connexion internet. Réessaie une fois en ligne.' : x.message;
        bouton.disabled = false; bouton.textContent = 'Ouvrir le budget'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  let accueil = { etape: 1, modele: null, nomFoyer: '', membres: [], mode: 'egale', fonctionnement: 'avances' };
  const FONCTIONNEMENTS = [
    { id: 'avances', nom: 'Avances et remboursements', detail: 'Chacun paie de son côté ; l\'outil calcule qui rembourse qui.' },
    { id: 'compte', nom: 'Compte commun', detail: 'Un compte joint paie les dépenses ; l\'outil calcule combien chacun y verse chaque mois.' },
  ];
  const fonctionnementInfo = (id) => FONCTIONNEMENTS.find((f) => f.id === id) || FONCTIONNEMENTS[0];
  const segmentsFonctionnement = (choisi) => `<div class="segments fonctionnements">${FONCTIONNEMENTS.map((f) => `<label><input type="radio" name="fonctionnement" value="${f.id}" ${choisi === f.id ? 'checked' : ''}><span><b>${esc(f.nom)}</b><small>${esc(f.detail)}</small></span></label>`).join('')}</div>`;

  function choisirModele(id) {
    const mo = B.modeles.find((x) => x.id === id);
    accueil.modele = id;
    accueil.mode = mo ? mo.mode : 'egale';
    const noms = mo ? mo.membres : ['Personne 1', 'Personne 2'];
    accueil.membres = noms.map((n, i) => ({ nom: accueil.membres[i]?.nom || '', place: n, revenu: accueil.membres[i]?.revenu || '' }));
  }

  function ecranAccueil() {
    document.body.classList.remove('app');
    const a = accueil;
    const etapes = `<div class="etapes-accueil" aria-label="Étape ${a.etape} sur 2"><span class="actif"></span><span class="${a.etape === 2 ? 'actif' : ''}"></span></div>`;
    const tete = `<div class="accueil-tete"><span class="marque">${MARQUE}</span>${etapes}</div>`;
    let corps;
    if (a.etape === 1) {
      corps = `
        <p class="surtitre">Bienvenue</p>
        <h1>On prépare ton budget commun.</h1>
        <p class="intro">Choisis le modèle le plus proche de ton foyer : il règle le nombre de personnes, la répartition par défaut et les catégories. Tout reste modifiable.</p>
        <div class="filieres" role="group" aria-label="Modèle de foyer">
          ${B.modeles.map((x, i) => `<button type="button" class="filiere" style="--c:${['#1D4E89', '#F5B400', '#D9302A'][i]}" data-action="modele" data-id="${x.id}" aria-pressed="${a.modele === x.id}"><b>${esc(x.nom)}</b><span>${esc(x.detail)}</span></button>`).join('')}
          <button type="button" class="filiere" style="--c:var(--trait)" data-action="modele" data-id="libre" aria-pressed="${a.modele === 'libre'}"><b>Autre foyer</b><span>Je règle tout moi-même</span></button>
        </div>
        <div class="accueil-pied"><span></span><button class="btn primaire" data-action="accueil-suivant" ${a.modele ? '' : 'disabled'}>Continuer</button></div>`;
    } else {
      corps = `
        <p class="surtitre">${esc(B.modeles.find((x) => x.id === a.modele)?.nom || 'Foyer personnalisé')}</p>
        <h1>Qui partage les dépenses ?</h1>
        <p class="intro">De 2 à ${MAX_MEMBRES} personnes. Les revenus sont facultatifs : ils servent seulement à la répartition au prorata.</p>
        <form id="form-accueil" novalidate>
          <div class="membres-saisie">
            ${a.membres.map((m, i) => `
              <div class="membre-saisie" style="--c:${B.couleurs[i].hex}">
                <i aria-hidden="true"></i>
                <label class="champ">Prénom<input name="nom-${i}" data-i="${i}" data-champ="nom" value="${esc(m.nom)}" placeholder="${esc(m.place)}" maxlength="30" autocomplete="off"></label>
                <label class="champ">Revenu mensuel net<small>Facultatif</small><input name="revenu-${i}" data-i="${i}" data-champ="revenu" value="${esc(m.revenu)}" inputmode="decimal" placeholder="Ex. : 2 100" autocomplete="off"></label>
                ${a.membres.length > 2 ? `<button type="button" class="btn-icone" data-action="accueil-retirer" data-i="${i}" aria-label="Retirer ${esc(m.nom || m.place)}">×</button>` : '<span></span>'}
              </div>`).join('')}
          </div>
          ${a.membres.length < MAX_MEMBRES ? '<button type="button" class="btn petit" data-action="accueil-ajouter">+ Ajouter une personne</button>' : ''}
          <fieldset class="champ choix-mode"><legend>Comment le foyer paie-t-il ?</legend>
            ${segmentsFonctionnement(a.fonctionnement)}
            <small>Modifiable à tout moment dans les réglages, sans rien perdre.</small>
          </fieldset>
          <fieldset class="champ choix-mode"><legend>${a.fonctionnement === 'compte' ? 'Répartition des versements sur le compte' : 'Répartition par défaut des nouvelles dépenses'}</legend>
            <div class="segments">${B.modes.filter((x) => x.id !== 'montants').map((x) => `<label><input type="radio" name="mode" value="${x.id}" ${a.mode === x.id ? 'checked' : ''}><span>${esc(x.nom)}</span></label>`).join('')}</div>
            <small>${a.fonctionnement === 'compte' ? 'Les parts se règlent ensuite dans l\'onglet Foyer.' : 'Modifiable pour chaque dépense, et à tout moment dans l\'onglet Foyer.'}</small>
          </fieldset>
          <p class="erreur" id="erreur-accueil" role="alert"></p>
        </form>
        <div class="accueil-pied">
          <button class="btn" data-action="accueil-retour">Retour</button>
          <button class="btn primaire" data-action="accueil-fin">Créer le budget commun</button>
        </div>`;
    }
    $('#racine').innerHTML = `<div class="accueil">${tete}${corps}</div>`;
    $('#form-accueil')?.addEventListener('input', (e) => {
      const el = e.target;
      if (el.name === 'mode') accueil.mode = el.value;
      else if (el.name === 'fonctionnement') {
        accueil.fonctionnement = el.value;
        const bloc = el.form.querySelectorAll('.choix-mode')[1];
        if (bloc) {
          bloc.querySelector('legend').textContent = el.value === 'compte' ? 'Répartition des versements sur le compte' : 'Répartition par défaut des nouvelles dépenses';
          bloc.querySelector('small').textContent = el.value === 'compte' ? 'Les parts se règlent ensuite dans l\'onglet Foyer.' : 'Modifiable pour chaque dépense, et à tout moment dans l\'onglet Foyer.';
        }
      } else if (el.dataset.champ) accueil.membres[Number(el.dataset.i)][el.dataset.champ] = el.value;
    });
    $('#form-accueil')?.addEventListener('submit', (e) => { e.preventDefault(); terminerAccueil(); });
  }

  function terminerAccueil() {
    const a = accueil;
    const err = $('#erreur-accueil');
    const membres = [];
    for (const [i, m] of a.membres.entries()) {
      const revenu = String(m.revenu).trim() ? R.versCentimes(m.revenu) : null;
      if (revenu !== null && (revenu === null || revenu < 0)) { err.textContent = `Revenu illisible pour la personne ${i + 1}.`; return; }
      if (String(m.revenu).trim() && revenu === null) { err.textContent = `Revenu illisible pour la personne ${i + 1}.`; return; }
      membres.push({ id: uid(), nom: (m.nom.trim() || m.place).slice(0, 30), couleur: B.couleurs[i].id, revenu, modifLe: maintenant() });
    }
    if (new Set(membres.map((m) => m.nom.toLowerCase())).size !== membres.length) { err.textContent = 'Deux personnes portent le même prénom : différencie-les.'; return; }
    const mo = B.modeles.find((x) => x.id === a.modele);
    E = etatVide();
    E.foyer = { nom: '', modele: a.modele, modifLe: maintenant() };
    E.reglages = { modeDefaut: a.mode, fonctionnement: a.fonctionnement, cle: { mode: CLES.includes(a.mode) ? a.mode : 'egale', parts: {} }, modifLe: maintenant() };
    E.membres = membres;
    E.categories = (mo ? mo.categories : B.categories.map((c) => c.id)).map((id) => ({ id, nom: B.categories.find((c) => c.id === id).nom, modifLe: maintenant() }));
    accueil = { etape: 1, modele: null, nomFoyer: '', membres: [], mode: 'egale', fonctionnement: 'avances' };
    vue = premierOnglet();
    sauver();
    demarrer(); // le guide « Comment ça marche » s'ouvre, puis propose d'ajouter la première dépense
  }

  // ---------- Rendu : application ----------
  const ICONES = {
    soldes: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="var(--rouge)"/></svg>',
    depenses: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><rect width="10" height="10" fill="var(--bleu)"/></svg>',
    mois: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10V5h5V0h5v10Z" fill="var(--vert)"/></svg>',
    recurrentes: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 0 10 10H0Z" fill="var(--jaune)"/></svg>',
    foyer: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10A5 5 0 0 1 10 10Z" fill="var(--rouge)"/></svg>',
    reglages: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    plus: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><rect width="10" height="10" fill="var(--bleu)"/></svg>',
  };
  ICONES.compte = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="9" width="20" height="12" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2 22 8H2Z" fill="currentColor"/><rect x="6" y="12" width="3" height="6" fill="currentColor"/><rect x="15" y="12" width="3" height="6" fill="currentColor"/></svg>';
  // Le premier onglet dépend du fonctionnement : Soldes (avances) ou Compte (compte commun).
  const onglets = () => [modeCompte() ? ['compte', 'Compte'] : ['soldes', 'Soldes'], ['depenses', 'Dépenses'], ['mois', 'Mois'], ['recurrentes', 'Récurrentes'], ['foyer', 'Foyer']];
  const premierOnglet = () => onglets()[0][0];
  const navOnglets = () => onglets().map(([id, n]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${n}</span></button>`).join('');
  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><circle cx="30" cy="48" r="30" fill="#1D4E89"/><circle cx="62" cy="48" r="30" fill="#F5B400"/><path d="M46 22.6a30 30 0 0 1 0 50.8a30 30 0 0 1 0-50.8Z" fill="#141414"/></svg>';

  function demarrer() {
    document.body.classList.add('app');
    const depuisUrl = location.hash.slice(1);
    if (onglets().some(([id]) => id === depuisUrl)) vue = depuisUrl;
    const autreDemo = modeCompte() ? ['demo-avances', 'Voir le mode avances'] : ['demo-compte', 'Voir le mode compte commun'];
    $('#racine').innerHTML = `
      ${session.demo ? `<div class="bandeau-demo"><div><b>Mode démo</b><span>Données d'exemple, gardées sur cet appareil uniquement.</span><button id="bascule-demo" data-action="${autreDemo[0]}">${autreDemo[1]}</button><button data-action="demo-reinit">Recommencer la démo</button><button data-action="deconnexion">J'ai un code d'accès</button></div></div>` : ''}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Gestion dépenses<br>communes</span>
        <nav class="onglets" aria-label="Sections">${navOnglets()}</nav>
        <span class="sync" data-etat="ok" role="status"><i></i><b>Enregistré</b></span>
        <button class="btn-icone" data-action="tutoriel" aria-label="Comment ça marche" title="Comment ça marche">${ICONES.aide}</button>
        <button class="btn-icone" data-action="reglages" aria-label="Réglages et sauvegarde" title="Réglages">${ICONES.reglages}</button>
      </div></header>
      <main class="vue" id="vue" tabindex="-1"></main>`;
    majSync(session.demo ? 'demo' : (stock.lire(CLE_CACHE)?.nonEnvoye ? 'attente' : 'ok'));
    rendre();
    premiersPas();
  }

  function rendre() {
    if (!E || !$('#vue')) return;
    // Fonctionnement changé (ici ou sur un autre appareil) : onglets et vue suivent.
    const ids = onglets().map(([id]) => id);
    if ([...document.querySelectorAll('.onglet')].map((b) => b.dataset.vue).join() !== ids.join()) $('.onglets').innerHTML = navOnglets();
    if (!ids.includes(vue)) vue = premierOnglet();
    const bascule = $('#bascule-demo');
    if (bascule) { bascule.dataset.action = modeCompte() ? 'demo-avances' : 'demo-compte'; bascule.textContent = modeCompte() ? 'Voir le mode avances' : 'Voir le mode compte commun'; }
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.title = `${Object.fromEntries(onglets())[vue]} · Gestion Dépenses Communes`;
    $('#vue').innerHTML = { soldes: vueSoldes, compte: vueCompte, depenses: vueDepenses, mois: vueMois, recurrentes: vueRecurrentes, foyer: vueFoyer }[vue]();
    if (vue === 'mois') brancherGraphique();
  }

  function changerVue(v) {
    vue = v;
    history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const pastille = (id) => `<i class="pastille" style="--c:${hex(membre(id)?.couleur)}" aria-hidden="true"></i>`;
  const AVERTISSEMENT = '<p class="avertissement"><b>À savoir.</b> Les soldes sont calculés uniquement à partir de ce que le foyer saisit : vérifie-les avant tout virement. Cet outil ne se connecte à aucune banque et ne donne pas de conseil financier.</p>';

  // Soldes
  function vueSoldes() {
    const s = soldesActuels();
    const plan = R.equilibrer(s);
    const t = auj();
    const total = (id) => E.depenses.filter((d) => d.payeur === id).reduce((x, d) => x + d.montant, 0);
    const titre = !E.depenses.length ? 'Ajoute ta première dépense.'
      : !plan.length ? '<mark>Tout est équilibré.</mark>'
        : plan.length === 1 ? `${esc(nom(plan[0].de))} doit <mark>${eur(plan[0].montant)}</mark> à ${esc(nom(plan[0].a))}.`
          : `<mark>${pluriel(plan.length, 'virement')}</mark> pour tout équilibrer.`;
    const max = Math.max(1, ...Object.values(s).map(Math.abs));
    const cartes = E.membres.map((m) => {
      const v = s[m.id] || 0;
      return `<li class="solde ${v > 0 ? 'credit' : v < 0 ? 'dette' : ''}" style="--c:${hex(m.couleur)}">
        <div class="solde-nom"><i></i><b>${esc(m.nom)}</b></div>
        <div class="solde-montant">${v === 0 ? '0,00 €' : eur(v, { signe: true })}</div>
        <p>${v > 0 ? 'Le foyer lui doit cette somme.' : v < 0 ? 'Doit cette somme au foyer.' : 'À jour.'} A payé ${eur(total(m.id))} en tout.</p>
        <div class="jauge" aria-hidden="true"><span style="${v >= 0 ? 'left:50%' : `right:50%`};width:${(Math.abs(v) / max) * 50}%"></span></div>
      </li>`;
    }).join('');
    const virements = plan.map((v, i) => `<li class="virement-prevu">
        <span class="de">${pastille(v.de)}${esc(nom(v.de))}</span><span class="fleche" aria-label="paie à">→</span><span class="a">${pastille(v.a)}${esc(nom(v.a))}</span>
        <b>${eur(v.montant)}</b>
        <button class="btn petit" data-action="virement-fait" data-i="${i}">C'est fait</button></li>`).join('');
    const mc = R.bilanMois(E.depenses, moisCourant(), E.membres);
    const recents = [...E.virements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    return `
      <section class="jour">
        <div class="jour-titre">
          <p class="surtitre">${esc(E.foyer.nom || 'Gestion Dépenses Communes')} · ${fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>${titre}</h1>
          <p class="sous">Ce mois-ci : ${eur(mc.total)} de dépenses communes (${pluriel(mc.nb, 'dépense')}).</p>
          <div class="actions">
            <button class="btn primaire" data-action="depense-nouvelle">${ICONES.plus}Ajouter une dépense</button>
            <button class="btn" data-action="virement-nouveau">Noter un virement</button>
          </div>
        </div>
        <aside class="equilibre-carte ${plan.length ? '' : 'calme'}">
          <p class="surtitre">Pour équilibrer</p>
          ${plan.length ? `<ul>${virements}</ul><p class="petit-texte">Le moins de virements possible. « C'est fait » l'enregistre et remet les soldes à zéro.</p>` : '<p class="vide-equilibre">Aucun virement à faire : les comptes sont à jour.</p>'}
        </aside>
      </section>
      <h2 class="titre-section">Soldes <span>Positif : on lui doit de l'argent. Négatif : il ou elle en doit.</span></h2>
      <ul class="soldes">${cartes}</ul>
      <h2 class="titre-section">Virements enregistrés <span>${E.virements.length ? pluriel(E.virements.length, 'virement') : ''}</span></h2>
      ${recents.length ? `<div class="liste">${recents.map((v) => `
        <div class="ligne"><i style="--c:${hex(membre(v.de)?.couleur)}"></i><div><b>${esc(nom(v.de))} → ${esc(nom(v.a))}</b><span>${quand(v.date)}${v.note ? ` · ${esc(v.note)}` : ''}</span></div>
        <div class="ligne-droite"><b class="montant">${eur(v.montant)}</b><button class="btn lien" data-action="virement-suppr" data-id="${v.id}" aria-label="Supprimer ce virement">Supprimer</button></div></div>`).join('')}</div>`
        : '<p class="vide-texte">Aucun virement pour l\'instant. Quand quelqu\'un rembourse, note-le ici ou touche « C\'est fait ».</p>'}
      ${AVERTISSEMENT}`;
  }

  // Compte commun : combien chacun verse ce mois-ci.
  const AVERTISSEMENT_COMPTE = '<p class="avertissement"><b>À savoir.</b> Les montants à verser sont calculés uniquement à partir de ce que le foyer saisit (charges prévues, solde du compte) : vérifie-les avant tout virement. Cet outil ne se connecte à aucune banque et ne donne pas de conseil financier.</p>';
  // Nom de la clé ; en minuscule au milieu d'une phrase (les prénoms gardent leur majuscule).
  const libelleCle = (minuscule = false) => {
    const c = E.reglages.cle;
    const n = minuscule ? modeInfo(c.mode).nom.toLowerCase() : modeInfo(c.mode).nom;
    if (c.mode === 'parts') return `${esc(n)} (${E.membres.map((m) => `${esc(m.nom)} ${String(c.parts?.[m.id] ?? 1).replace('.', ',')}`).join(', ')})`;
    return esc(n);
  };

  function vueCompte() {
    const m = moisVue || moisCourant();
    const c = calculCompte(m);
    const restants = E.membres.filter((mb) => c.reste[mb.id] > 0);
    const totalReste = restants.reduce((s, mb) => s + c.reste[mb.id], 0);
    const titre = !c.total ? `Rien à verser en ${nomMois(m)}.`
      : !restants.length ? `<mark>Versements de ${nomMois(m)} faits.</mark>`
        : restants.length === 1 ? `${esc(nom(restants[0].id))} verse <mark>${eur(c.reste[restants[0].id])}</mark> sur le compte.`
          : `<mark>${eur(totalReste)}</mark> à verser sur le compte.`;
    const nav = `<div class="nav-mois"><button class="btn-icone" data-action="mois-prec" aria-label="Mois précédent">‹</button><h2>${nomMois(m)}</h2><button class="btn-icone" data-action="mois-suiv" aria-label="Mois suivant" ${m >= R.ajoutMois(moisCourant(), 1) ? 'disabled' : ''}>›</button></div>`;
    const aVerser = E.membres.map((mb) => {
      const r = c.reste[mb.id];
      return `<li class="virement-prevu">
        <span class="de">${pastille(mb.id)}${esc(mb.nom)}</span><span class="fleche" aria-label="verse sur">→</span><span class="a">Compte</span>
        <b>${r ? eur(r) : '<span class="fait">Fait</span>'}</b>
        ${r ? `<button class="btn petit" data-action="versement-fait" data-id="${mb.id}">C'est fait</button>` : `<span class="petit-texte">${eur(c.deja[mb.id])} versés</span>`}</li>`;
    }).join('');
    const total = (x) => Object.values(x).reduce((s, v) => s + v, 0);
    const cartes = E.membres.map((mb) => {
      const v = c.versements[mb.id], d = c.deja[mb.id];
      const partCle = c.base ? Math.round((c.parts[mb.id] / c.base) * 1000) / 10 : 0;
      return `<li class="solde ${v && d >= v ? 'credit' : ''}" style="--c:${hex(mb.couleur)}">
        <div class="solde-nom"><i></i><b>${esc(mb.nom)}</b></div>
        <div class="solde-montant">${eur(v)}</div>
        <p>${eur(c.parts[mb.id])} de part commune${c.base ? ` (${String(partCle).replace('.', ',')} %)` : ''}${c.perso[mb.id] ? ` + ${eur(c.perso[mb.id])} de charges personnelles` : ''}. Déjà versé : ${eur(d)}.</p>
        <div class="jauge versee" aria-hidden="true"><span style="left:0;width:${v ? Math.min(100, (d / v) * 100) : (d ? 100 : 0)}%"></span></div>
      </li>`;
    }).join('');
    const lignesCh = c.ch.lignes.map((l) => `<li><span>${esc(l.libelle)}${l.pour !== 'foyer' ? ` <small>· ${esc(nom(l.pour))}</small>` : ''}</span><b>${eur(l.montant)}</b></li>`).join('');
    const v = (x) => (Number.isInteger(x) ? versSaisie(x) : '');
    const alimentation = alim(m);
    const depensesPrevues = Array.isArray(alimentation?.depensesPrevues) ? alimentation.depensesPrevues : [];
    const salairesMois = E.membres.map((mb) => {
      const revenu = Number.isInteger(alimentation?.revenus?.[mb.id]) ? alimentation.revenus[mb.id] : mb.revenu;
      return `<label class="champ">${esc(mb.nom)}<small>Salaire net de ${nomMois(m)}</small><input name="revenu-${esc(mb.id)}" data-revenu-mensuel data-membre="${esc(mb.id)}" inputmode="decimal" value="${v(revenu)}" placeholder="Revenu mensuel" aria-label="Salaire réel de ${esc(mb.nom)} en ${nomMois(m)}" autocomplete="off"></label>`;
    }).join('');
    const chargesPersoMois = E.membres.map((mb) => {
      const montant = alimentation?.chargesPerso?.[mb.id];
      return `<label class="champ">${esc(mb.nom)}<small>Charges fixes de ${nomMois(m)}</small><input name="charge-perso-${esc(mb.id)}" data-charge-perso data-membre="${esc(mb.id)}" inputmode="decimal" value="${Number.isInteger(montant) && montant ? v(montant) : ''}" placeholder="0,00" aria-label="Charges fixes personnelles de ${esc(mb.nom)} en ${nomMois(m)}" autocomplete="off"></label>`;
    }).join('');
    const precedent = alim(R.ajoutMois(m, -1));
    const lignesPrevues = depensesPrevues.map((x) => `<div class="depense-prevue"><label class="champ"><span class="sr-only">Libellé de la dépense prévue</span><input name="libelle-${esc(x.id)}" value="${esc(x.libelle)}" maxlength="80" placeholder="Ex. Courses" aria-label="Libellé de la dépense prévue"></label><label class="champ"><span class="sr-only">Montant en euros</span><input name="montant-${esc(x.id)}" inputmode="decimal" value="${v(x.montant)}" placeholder="0,00" aria-label="Montant de ${esc(x.libelle || 'la dépense prévue')}"></label><label class="champ"><span class="sr-only">Catégorie</span><select name="categorie-${esc(x.id)}" aria-label="Catégorie de ${esc(x.libelle || 'la dépense prévue')}">${E.categories.map((cat) => `<option value="${esc(cat.id)}" ${categoriePrevision(x) === cat.id ? 'selected' : ''}>${esc(cat.nom)}</option>`).join('')}</select></label><button class="btn lien" type="button" data-action="prevision-supprimer" data-id="${esc(x.id)}" aria-label="Supprimer cette prévision">Supprimer</button></div>`).join('');
    const versementsMois = E.versements.filter((x) => (x.mois || R.moisDe(x.date)) === m).sort((a, b) => b.date.localeCompare(a.date));
    return `
      <section class="jour">
        <div class="jour-titre">
          <p class="surtitre">${esc(E.foyer.nom || 'Gestion Dépenses Communes')} · compte commun · ${nomMois(m)}</p>
          <h1>${titre}</h1>
          <p class="sous">${c.aCouvrir >= 0 ? `À couvrir : ${eur(c.aCouvrir)}` : `Excédent sur le compte : ${eur(-c.aCouvrir)}`} (charges prévues ${eur(c.charges)}${c.solde !== null ? `, solde ${eur(c.solde)}` : ', solde non saisi'})${total(c.perso) ? `, plus ${eur(total(c.perso))} de charges personnelles` : ''}.</p>
          <div class="actions">
            <button class="btn primaire" data-action="depense-nouvelle">${ICONES.plus}Ajouter une dépense</button>
            <button class="btn" data-action="versement-nouveau">Noter un versement</button>
          </div>
        </div>
        <aside class="equilibre-carte ${restants.length ? '' : 'calme'}">
          <p class="surtitre">À verser en ${versDate(`${m}-01`).toLocaleDateString('fr-FR', { month: 'long' })}</p>
          ${E.membres.length ? `<ul>${aVerser}</ul>` : ''}
          <p class="petit-texte">${restants.length ? '« C\'est fait » note le versement et met le compte à jour.' : 'Chacun a versé sa part du mois.'}</p>
        </aside>
      </section>
      ${nav}
      <h2 class="titre-section">Versement de chacun <span>Clé : ${libelleCle()} · <button class="btn lien" data-action="cle-modifier">Modifier la clé</button></span></h2>
      ${c.note ? `<p class="aide">${esc(c.note)}</p>` : ''}
      <ul class="soldes">${cartes}</ul>
      <div class="deux-colonnes">
        <section class="bloc calcul"><h2 class="bloc-titre">Calcul du mois</h2>
          <form id="form-alim" data-mois="${m}" novalidate>
            <section class="salaires-mois"><h3 class="sous-titre">Salaires réels du mois</h3><p class="petit-texte">Le prorata des versements est recalculé avec ces revenus. La valeur de base du foyer est reprise si un salaire reste vide.</p><div class="salaires-mois-champs">${salairesMois}</div></section>
            <section class="salaires-mois"><h3 class="sous-titre">Charges fixes personnelles du mois</h3><p class="petit-texte">Hors calcul du prorata : chaque montant s'ajoute tel quel au versement de la personne et au total à verser.</p><div class="salaires-mois-champs">${chargesPersoMois}</div></section>
            <div class="calcul-ligne"><span>Charges récurrentes communes<small>${c.ch.lignes.length ? `${pluriel(c.ch.lignes.filter((l) => l.pour === 'foyer').length, 'récurrente')} pour le foyer · détail ci-dessous` : 'À ajouter dans Récurrentes'}</small></span><b>${eur(c.ch.communes)}</b></div>
            <div class="calcul-ligne"><span>Dépenses courantes prévues<small>Prévisions détaillées du mois, distinctes des dépenses déjà payées</small></span><b>${eur(depensesPrevues.length ? depensesPrevues.reduce((s, x) => s + (Number.isInteger(x.montant) ? x.montant : 0), 0) : c.courantes)}</b></div>
            <div class="previsions-mois">${lignesPrevues || `<p class="vide-texte">Aucune dépense prévue détaillée pour ce mois.</p>`}<div class="actions"><button class="btn petit" type="button" data-action="prevision-ajouter">Ajouter une ligne</button><button class="btn petit" type="button" data-action="prevision-copier" ${precedent ? '' : 'disabled'}>Récupérer ${nomMois(R.ajoutMois(m, -1), true).replace('.', '')}</button></div></div>
            <input type="hidden" name="courantes" value="${v(c.courantes)}">
            <label class="calcul-ligne"><span>Autres sorties à prévoir<small>Débit différé de carte, facture annuelle…</small></span><input name="autres" inputmode="decimal" value="${v(c.autres || null)}" placeholder="0,00" autocomplete="off"></label>
            <label class="calcul-ligne"><span>Solde du compte avant les versements<small>${c.estimePrec !== null && c.solde === null ? `Estimation de fin ${nomMois(R.ajoutMois(m, -1), true).replace('.', '')} : <button type="button" class="btn lien" data-action="solde-estime" data-montant="${c.estimePrec}">${eur(c.estimePrec)}</button>` : 'Lu sur l\'appli de la banque'}</small></span><input name="solde" inputmode="decimal" value="${v(c.solde)}" placeholder="0,00" autocomplete="off"></label>
            <div class="calcul-ligne total"><span>${c.aCouvrir >= 0 ? 'À couvrir par les versements' : 'Excédent sur le compte'}<small>Charges communes + courantes + autres − solde</small></span><b>${eur(Math.abs(c.aCouvrir))}</b></div>
            ${total(c.perso) ? `<div class="calcul-ligne"><span>Charges personnelles<small>Ajoutées au versement de la personne concernée</small></span><b>${eur(total(c.perso))}</b></div>` : ''}
            <p class="erreur" role="alert"></p>
          </form>
          ${c.ch.lignes.length ? `<details class="detail-charges"><summary>Détail des charges récurrentes</summary><ul>${lignesCh}</ul></details>` : ''}
          <details class="detail-charges"><summary>Comment c'est calculé</summary><p class="aide">À couvrir = charges récurrentes communes payées par le compte + dépenses courantes prévues + autres sorties − solde du compte avant les versements du mois. Ce montant est réparti selon la clé du foyer (${libelleCle(true)}), au centime près. Chacun y ajoute ses charges personnelles (une récurrente du compte faite pour lui seul, ou une charge fixe saisie pour le mois), hors prorata, que le solde ne diminue pas. Si le solde dépasse les charges, il ne reste à verser que les charges personnelles.</p></details>
        </section>
        <section class="bloc"><h2 class="bloc-titre">Suivi du compte</h2>
          <div class="calcul-ligne"><span>Solde avant les versements</span><b>${c.solde !== null ? eur(c.solde) : '–'}</b></div>
          <div class="calcul-ligne"><span>Versements du mois</span><b>+ ${eur(total(c.deja))}</b></div>
          <div class="calcul-ligne"><span>Dépenses payées par le compte<small>Notées dans Dépenses${m === moisCourant() ? ', jusqu\'à aujourd\'hui' : ''}</small></span><b>− ${eur(c.depCompte)}</b></div>
          <div class="calcul-ligne total"><span>Solde estimé${m === moisCourant() ? ' aujourd\'hui' : ' en fin de mois'}<small>${c.solde === null ? 'Saisis le solde du compte pour l\'estimer' : 'À comparer avec la banque'}</small></span><b class="${c.estime < 0 ? 'neg' : ''}">${c.estime !== null ? eur(c.estime) : '–'}</b></div>
          ${c.estime !== null && totalReste ? `<div class="calcul-ligne"><span>Après les versements restants<small>${eur(totalReste)} encore à verser ce mois-ci</small></span><b class="${c.estime + totalReste < 0 ? 'neg' : ''}">${eur(c.estime + totalReste)}</b></div>` : ''}
          <h3 class="sous-titre">Versements notés</h3>
          ${versementsMois.length ? `<div class="liste">${versementsMois.map((x) => `
            <div class="ligne"><i style="--c:${hex(membre(x.de)?.couleur)}"></i><div><b>${esc(nom(x.de))}</b><span>${quand(x.date)}${x.note ? ` · ${esc(x.note)}` : ''}</span></div>
            <div class="ligne-droite"><b class="montant">${eur(x.montant)}</b><button class="btn lien" data-action="versement-suppr" data-id="${x.id}" aria-label="Supprimer ce versement">Supprimer</button></div></div>`).join('')}</div>`
            : '<p class="vide-texte">Aucun versement noté pour ce mois.</p>'}
        </section>
      </div>
      ${AVERTISSEMENT_COMPTE}`;
  }

  // Saisie du calcul du mois (enregistrée à chaque changement de champ).
  function majAlimentation(form, actualiser = true) {
    const focusName = form.contains(document.activeElement) ? document.activeElement.name : '';
    const m = form.dataset.mois;
    const err = form.querySelector('.erreur');
    const lire = (n) => { const s = String(form.elements[n].value || '').trim(); return s ? R.versCentimes(s) : null; };
    const anciennesPrevues = Array.isArray(alim(m)?.depensesPrevues) ? alim(m).depensesPrevues : [];
    const lignes = [...form.querySelectorAll('.depense-prevue')].map((row) => {
      const montantTexte = row.querySelector('[name^="montant-"]').value.trim();
      const id = row.querySelector('[name^="libelle-"]').name.slice(8);
      const libelle = row.querySelector('[name^="libelle-"]').value.trim().slice(0, 80);
      const categorie = row.querySelector('[name^="categorie-"]').value;
      return { id, budgetId: clePrevision({ ...anciennesPrevues.find((x) => x.id === id), libelle, categorie }), libelle, categorie, montant: montantTexte ? R.versCentimes(montantTexte) : 0 };
    });
    const revenus = { ...(alim(m)?.revenus || {}) };
    for (const input of form.querySelectorAll('[data-revenu-mensuel]')) {
      const brut = input.value.trim(), revenu = brut ? R.versCentimes(brut) : null;
      if (brut && (revenu === null || revenu < 0)) { err.textContent = `Salaire illisible pour ${nom(input.dataset.membre)} : écris par exemple 2 450,00.`; return; }
      if (revenu === null) delete revenus[input.dataset.membre]; else revenus[input.dataset.membre] = revenu;
    }
    const chargesPerso = { ...(alim(m)?.chargesPerso || {}) };
    for (const input of form.querySelectorAll('[data-charge-perso]')) {
      const brut = input.value.trim(), montant = brut ? R.versCentimes(brut) : null;
      if (brut && (montant === null || montant < 0)) { err.textContent = `Charge personnelle illisible pour ${nom(input.dataset.membre)} : écris par exemple 120,00.`; return; }
      if (!montant) delete chargesPerso[input.dataset.membre]; else chargesPerso[input.dataset.membre] = montant;
    }
    if ([...form.querySelectorAll('[name^="montant-"]')].some((x) => x.value.trim() && R.versCentimes(x.value) === null)) { err.textContent = 'Montant illisible dans une dépense prévue : écris par exemple 45,90.'; return; }
    if (lignes.some((x) => x.montant < 0)) { err.textContent = 'Les dépenses prévues ne peuvent pas être négatives.'; return; }
    const courantes = lignes.length ? lignes.reduce((s, x) => s + x.montant, 0) : lire('courantes');
    const champs = { courantes, autres: lire('autres'), solde: lire('solde') };
    for (const [k, x] of Object.entries(champs)) {
      const brut = k === 'courantes' && lignes.length ? '' : String(form.elements[k].value || '').trim();
      if (brut && x === null) { err.textContent = 'Montant illisible : écris par exemple 1 250,00.'; return; }
      if (k !== 'solde' && x !== null && x < 0) { err.textContent = 'Les charges prévues ne peuvent pas être négatives.'; return; }
    }
    const a = alim(m);
    const rec = { id: idAlim(m), mois: m, courantes: champs.courantes ?? 0, autres: champs.autres ?? 0, solde: champs.solde, revenus, chargesPerso, depensesPrevues: lignes, modifLe: maintenant() };
    if (a) Object.assign(a, rec); else E.alimentations.push(rec);
    delete E.supprimes[rec.id];
    sauver();
    if (actualiser) rendre();
    if (actualiser && focusName) {
      const nouveau = $('#form-alim');
      [...(nouveau?.elements || [])].find((x) => x.name === focusName)?.focus({ preventScroll: true });
    }
  }

  function modaleVersement(de, montant) {
    if (!E.membres.length) return;
    const m = moisVue || moisCourant();
    const corps = `
      <div class="rang-champs">
        <label class="champ">Versé par<select name="de">${E.membres.map((mb) => `<option value="${mb.id}" ${mb.id === (de || E.membres[0].id) ? 'selected' : ''}>${esc(mb.nom)}</option>`).join('')}</select></label>
        <label class="champ">Montant (€)<input name="montant" inputmode="decimal" value="${versSaisie(montant)}" placeholder="0,00" required autocomplete="off"></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Date<input type="date" name="date" value="${auj()}" required></label>
        <label class="champ">Pour le mois de<input type="month" name="mois" value="${m}" required></label>
      </div>
      <label class="champ">Note<small>Facultative</small><input name="note" maxlength="80" autocomplete="off"></label>
      <p class="aide">Un virement d'une personne vers le compte commun. Il compte dans le mois choisi : un versement fait le 30 pour le mois suivant compte pour le mois suivant.</p>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale('Noter un versement', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const c = R.versCentimes(fd.get('montant'));
      if (!c || c <= 0) return 'Montant illisible : écris par exemple 842,50.';
      const date = fd.get('date'), mois = fd.get('mois');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'Indique la date.';
      if (!/^\d{4}-\d{2}$/.test(mois || '')) return 'Indique le mois alimenté.';
      annulable(() => E.versements.push({ id: uid(), date, mois, de: fd.get('de'), montant: c, note: String(fd.get('note') || '').trim().slice(0, 80), modifLe: maintenant() }));
      sauver(); rendre(); toast(`Versement de ${eur(c)} enregistré.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  // Clé de répartition des versements (égale, prorata des revenus, parts).
  function modaleCle() {
    const c = E.reglages.cle;
    const corps = `
      <fieldset class="champ repartition"><legend>Répartition de ce qui reste à couvrir</legend>
        <div class="segments">${B.modes.filter((x) => CLES.includes(x.id)).map((x) => `<label><input type="radio" name="mode" value="${x.id}" ${c.mode === x.id ? 'checked' : ''}><span>${esc(x.court)}</span></label>`).join('')}</div>
        <p class="mode-explication">${esc(modeInfo(c.mode).principe)}</p>
        <div class="participants">${E.membres.map((mb) => `
          <div class="participant" style="--c:${hex(mb.couleur)}">
            <span class="case"><i class="pastille"></i>${esc(mb.nom)}</span>
            <label class="si-parts" ${c.mode === 'parts' ? '' : 'hidden'}><input name="parts-${mb.id}" inputmode="decimal" value="${esc(String(c.parts?.[mb.id] ?? 1).replace('.', ','))}" aria-label="Parts de ${esc(mb.nom)}"><small>part(s)</small></label>
            <output class="quote">${c.mode === 'prorata' ? (mb.revenu ? eur(mb.revenu) : 'revenu ?') : ''}</output>
          </div>`).join('')}</div>
      </fieldset>
      <p class="aide">Des parts 60 et 40 font une répartition en pourcentages. Les revenus se règlent dans l'onglet Foyer ; s'il en manque un, la répartition se fait à parts égales. Les versements déjà notés ne changent pas.</p>
      <p class="erreur" role="alert"></p>`;
    const form = ouvrirModale('Clé de répartition', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const mode = fd.get('mode');
      const parts = {};
      if (mode === 'parts') {
        for (const mb of E.membres) {
          const p = Number(String(fd.get(`parts-${mb.id}`) || '').replace(',', '.'));
          if (!Number.isFinite(p) || p < 0) return `Parts illisibles pour ${mb.nom}.`;
          parts[mb.id] = p;
        }
        if (!Object.values(parts).some((p) => p > 0)) return 'Indique au moins une part.';
      }
      E.reglages = { ...E.reglages, cle: { mode, parts: mode === 'parts' ? parts : (c.parts || {}) }, modifLe: maintenant() };
      sauver(); rendre(); toast('Clé de répartition enregistrée.');
    });
    form.addEventListener('change', () => {
      const mode = new FormData(form).get('mode');
      form.querySelectorAll('.si-parts').forEach((x) => { x.hidden = mode !== 'parts'; });
      form.querySelector('.mode-explication').textContent = modeInfo(mode).principe;
      form.querySelectorAll('.quote').forEach((o, i) => { const mb = E.membres[i]; o.textContent = mode === 'prorata' ? (mb.revenu ? eur(mb.revenu) : 'revenu ?') : ''; });
    });
  }

  // Dépenses
  function vueDepenses() {
    const mois = moisAvecDonnees();
    if (filtres.mois === null) filtres.mois = moisCourant();
    const liste = E.depenses.filter((d) => (filtres.mois === 'tout' || R.moisDe(d.date) === filtres.mois)
      && (!filtres.payeur || d.payeur === filtres.payeur) && (!filtres.categorie || d.categorie === filtres.categorie))
      .sort((a, b) => b.date.localeCompare(a.date) || (b.modifLe || '').localeCompare(a.modifLe || ''));
    const total = liste.reduce((s, d) => s + d.montant, 0);
    const parJour = {};
    liste.forEach((d) => { (parJour[d.date] ||= []).push(d); });
    const lignes = Object.entries(parJour).map(([j, ds]) => `
      <h2 class="jour-groupe">${quand(j)}</h2>
      ${ds.map((d) => `<button class="ligne depense" data-action="depense-modifier" data-id="${d.id}">
        <i style="--c:${hex(d.payeur === COMPTE ? 'compte' : membre(d.payeur)?.couleur)}"></i>
        <div><b>${esc(d.libelle)}</b><span>${esc(nomCat(d.categorie))} · ${d.payeur === COMPTE ? `compte commun · ${esc(pourQui(d))}` : `payé par ${esc(nom(d.payeur))} · ${esc(modeInfo(d.repartition?.mode).court)}`}${d.recurrente ? ' · récurrente' : ''}</span></div>
        <b class="montant">${eur(d.montant)}</b></button>`).join('')}`).join('');
    return `
      <div class="vue-tete"><div><h1>Dépenses</h1><p>${modeCompte() ? 'Tout ce que le compte commun paie. Touche une dépense pour la modifier.' : 'Tout ce qui est payé pour le foyer. Touche une dépense pour la modifier ou changer sa répartition.'}</p></div>
        <div class="actions"><button class="btn primaire" data-action="depense-nouvelle">${ICONES.plus}Dépense</button></div></div>
      <form class="filtres" id="filtres" aria-label="Filtres">
        <label class="champ">Mois<select name="mois"><option value="tout" ${filtres.mois === 'tout' ? 'selected' : ''}>Tous les mois</option>${mois.map((m) => `<option value="${m}" ${filtres.mois === m ? 'selected' : ''}>${nomMois(m)}</option>`).join('')}</select></label>
        <label class="champ">Payé par<select name="payeur"><option value="">Tout le monde</option>${modeCompte() || E.depenses.some((d) => d.payeur === COMPTE) ? `<option value="${COMPTE}" ${filtres.payeur === COMPTE ? 'selected' : ''}>Compte commun</option>` : ''}${E.membres.map((m) => `<option value="${m.id}" ${filtres.payeur === m.id ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>
        <label class="champ">Catégorie<select name="categorie"><option value="">Toutes</option>${E.categories.map((c) => `<option value="${c.id}" ${filtres.categorie === c.id ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>
      </form>
      <p class="total-filtre"><b>${eur(total)}</b> · ${pluriel(liste.length, 'dépense')}</p>
      ${liste.length ? `<div class="liste">${lignes}</div>` : `<div class="vide-etat">${FORME_VIDE}<div><h3>Aucune dépense ici</h3><p>${filtres.mois !== 'tout' && filtres.mois ? `Rien n'est noté pour ${nomMois(filtres.mois)} avec ces filtres.` : 'Rien ne correspond à ces filtres.'}</p><div class="actions"><button class="btn primaire" data-action="depense-nouvelle">${ICONES.plus}Ajouter une dépense</button></div></div></div>`}`;
  }

  function previsionsAnnee(annee) {
    const rows = new Map();
    for (let n = 1; n <= 12; n++) {
      const mois = `${annee}-${deux(n)}`, a = alim(mois);
      let lignes = Array.isArray(a?.depensesPrevues) ? a.depensesPrevues : [];
      if (!lignes.length && Number.isInteger(a?.courantes) && a.courantes > 0) {
        lignes = [{ id: `ancien-${mois}`, budgetId: `ancien-${mois}`, libelle: 'Budget courant', categorie: categoriePrevision({}), montant: a.courantes }];
      }
      for (const x of lignes) {
        const cat = categoriePrevision(x), libelle = String(x.libelle || '').trim();
        const cle = clePrevision({ ...x, categorie: cat, libelle });
        let row = rows.get(cle);
        if (!row) { row = { cle, budgetId: x.budgetId || '', categorie: cat, libelle, montants: {} }; rows.set(cle, row); }
        row.montants[mois] = (row.montants[mois] || 0) + (Number.isInteger(x.montant) ? x.montant : 0);
      }
    }
    return [...rows.values()].sort((a, b) => E.categories.findIndex((x) => x.id === a.categorie) - E.categories.findIndex((x) => x.id === b.categorie) || a.libelle.localeCompare(b.libelle, 'fr'));
  }

  function vueAnnee(annee) {
    const mois = Array.from({ length: 12 }, (_, i) => `${annee}-${deux(i + 1)}`);
    const lignes = previsionsAnnee(annee);
    const totalMois = Object.fromEntries(mois.map((m) => [m, 0]));
    lignes.forEach((x) => mois.forEach((m) => { totalMois[m] += x.montants[m] || 0; }));
    const totalAn = (x) => mois.reduce((s, m) => s + (x[m] || 0), 0);
    const catRows = E.categories.map((cat, i) => {
      const groupe = lignes.filter((x) => x.categorie === cat.id);
      const parMois = Object.fromEntries(mois.map((m) => [m, groupe.reduce((s, x) => s + (x.montants[m] || 0), 0)]));
      const bande = `<tr class="ligne-categorie-annuelle" style="--c:${B.couleurs[i % B.couleurs.length].hex}"><th scope="row"><i></i>${esc(cat.nom)}</th>${mois.map((m) => `<td class="nb" data-label="${nomMois(m, true).replace('.', '')}">${eur(parMois[m])}</td>`).join('')}<td class="nb" data-label="Total">${eur(totalAn(parMois))}</td></tr>`;
      const detail = groupe.map((x) => `<tr class="ligne-prevision-annuelle"><th scope="row"><input name="libelle-${esc(x.cle)}" data-prevision-libelle data-prevision-cle="${esc(x.cle)}" data-prevision-budgetid="${esc(x.budgetId)}" data-prevision-categorie="${esc(cat.id)}" value="${esc(x.libelle)}" maxlength="80" placeholder="Nouvelle dépense" aria-label="Libellé, ${esc(cat.nom)}"></th>${mois.map((m) => `<td data-label="${nomMois(m, true).replace('.', '')}"><input name="montant-${esc(x.cle)}-${m}" data-prevision-montant data-prevision-cle="${esc(x.cle)}" data-prevision-budgetid="${esc(x.budgetId)}" data-prevision-categorie="${esc(cat.id)}" data-prevision-libelle-val="${esc(x.libelle)}" data-mois="${m}" inputmode="decimal" value="${Number.isInteger(x.montants[m]) && x.montants[m] !== 0 ? esc(versSaisie(x.montants[m])) : ''}" placeholder="–" aria-label="${esc(cat.nom)} · ${esc(x.libelle || 'Nouvelle dépense')} · ${nomMois(m)}"></td>`).join('')}<td class="nb" data-label="Total">${eur(totalAn(x.montants))}</td></tr>`).join('');
      const ajouter = `<tr class="ajout-prevision-annuelle"><td colspan="14"><button class="btn lien" type="button" data-action="annee-ajouter" data-id="${esc(cat.id)}">+ Ajouter une dépense ${esc(cat.nom.toLowerCase())}</button></td></tr>`;
      return `${bande}${detail}${ajouter}`;
    }).join('');
    const entete = `<thead><tr><th scope="col">Poste</th>${mois.map((m) => `<th scope="col"><button type="button" data-action="mois-selectionner" data-mois="${m}" aria-label="Ouvrir ${nomMois(m)}">${nomMois(m, true).replace('.', '')}</button></th>`).join('')}<th scope="col" class="nb">Total</th></tr></thead>`;
    const lignesPerso = (champ, titre, aide) => `<table class="tableau tableau-annuel tableau-revenus"><caption>${titre}<small>${aide}</small></caption>${entete}<tbody>${E.membres.map((mb) => `<tr><th scope="row">${esc(mb.nom)}</th>${mois.map((m) => {
      const a = alim(m), valeur = champ === 'revenus' ? (Number.isInteger(a?.revenus?.[mb.id]) ? a.revenus[mb.id] : mb.revenu) : (a?.chargesPerso?.[mb.id] || 0);
      return `<td data-label="${nomMois(m, true).replace('.', '')}"><input name="${champ}-${esc(mb.id)}-${m}" data-annuel-${champ} data-membre="${esc(mb.id)}" data-mois="${m}" inputmode="decimal" value="${Number.isInteger(valeur) && (champ === 'revenus' || valeur) ? esc(versSaisie(valeur)) : ''}" placeholder="–" aria-label="${titre} · ${esc(mb.nom)} · ${nomMois(m)}"></td>`;
    }).join('')}<td class="nb" data-label="Total">${eur(mois.reduce((s, m) => s + (champ === 'revenus' ? (Number.isInteger(alim(m)?.revenus?.[mb.id]) ? alim(m).revenus[mb.id] : (Number.isInteger(mb.revenu) ? mb.revenu : 0)) : (alim(m)?.chargesPerso?.[mb.id] || 0)), 0))}</td></tr>`).join('')}</tbody></table>`;
    return `<div class="vue-tete"><div><h1>Budget annuel</h1><p>Prévisions mensuelles par catégorie. Les dépenses réellement payées restent dans l’onglet Dépenses.</p></div><div class="actions"><button class="btn-icone" data-action="annee-prec" aria-label="Année précédente">‹</button><h2>${annee}</h2><button class="btn-icone" data-action="annee-suiv" aria-label="Année suivante">›</button></div></div>
      <div class="actions choix-periode" role="group" aria-label="Période du bilan"><button class="btn" data-action="periode-mois">Mois</button><button class="btn primaire" data-action="periode-annee" aria-pressed="true">Année</button></div>
      ${lignesPerso('revenus', 'Salaires réels par mois', 'Le prorata des versements est recalculé pour chaque mois. Une case vide reprend le revenu de base du foyer.')}
      ${lignesPerso('charges', 'Charges personnelles ajoutées au versement', 'Ces montants s’ajoutent à la part commune de chaque personne, sans créer de dépense payée.')}
      <div class="defile tableau-annuel-defile" role="region" aria-label="Prévisions annuelles des dépenses communes"><table class="tableau tableau-annuel">${entete}<tbody>${catRows}<tr class="total-annuel"><th scope="row">Total commun prévu</th>${mois.map((m) => `<td class="nb" data-label="${nomMois(m, true).replace('.', '')}">${eur(totalMois[m])}</td>`).join('')}<td class="nb" data-label="Total">${eur(totalAn(totalMois))}</td></tr></tbody></table></div>
      <div class="actions"><button class="btn" data-action="reglages">Gérer les catégories dans Réglages</button></div><p class="erreur" id="erreur-annuelle" role="alert"></p>`;
  }

  // Mois
  function vueMois() {
    if (modeBilan === 'annee') return vueAnnee(anneeVue);
    const m = moisVue || moisCourant();
    const b = R.bilanMois(E.depenses, m, E.membres);
    const cats = Object.entries(b.parCategorie).sort((x, y) => y[1] - x[1]);
    const alimentation = modeCompte() ? alim(m) : null;
    const sourcePrevues = Array.isArray(alimentation?.depensesPrevues) ? alimentation.depensesPrevues : [];
    const prevues = sourcePrevues.filter((x) => Number.isInteger(x.montant) && x.montant > 0);
    if (!sourcePrevues.length && Number.isInteger(alimentation?.courantes) && alimentation.courantes > 0) {
      prevues.push({ libelle: 'Budget courant', categorie: categoriePrevision({}), montant: alimentation.courantes });
    }
    const totalPrevu = prevues.reduce((s, x) => s + x.montant, 0);
    const categoriesPrevues = Object.entries(prevues.reduce((totaux, x) => {
      const cat = categoriePrevision(x);
      totaux[cat] = (totaux[cat] || 0) + x.montant;
      return totaux;
    }, {})).sort((x, y) => y[1] - x[1]);
    const maxCatPrevue = Math.max(1, ...categoriesPrevues.map(([, montant]) => montant));
    const verseMois = E.versements.filter((v) => (v.mois || R.moisDe(v.date)) === m);
    const deja = R.verses(E.versements, m, E.membres);
    const maxCat = Math.max(1, ...cats.map(([, v]) => v));
    const nav = `<div class="nav-mois"><button class="btn-icone" data-action="mois-prec" aria-label="Mois précédent">‹</button><h2>${nomMois(m)}</h2><button class="btn-icone" data-action="mois-suiv" aria-label="Mois suivant" ${m >= moisCourant() ? 'disabled' : ''}>›</button></div>`;
    const basculePeriode = '<div class="actions choix-periode" role="group" aria-label="Période du bilan"><button class="btn primaire" data-action="periode-mois" aria-pressed="true">Mois</button><button class="btn" data-action="periode-annee">Année</button></div>';
    const virementsMois = E.virements.filter((v) => R.moisDe(v.date) === m);
    const tuiles = [
      [modeCompte() ? 'Dépenses payées' : 'Dépensé ensemble', eur(b.total), pluriel(b.nb, 'dépense'), 'var(--rouge)', 'rond'],
      modeCompte()
        ? ['Budget prévu', eur(totalPrevu), pluriel(prevues.length, 'poste prévu'), 'var(--jaune)', '']
        : ['Première catégorie', cats[0] ? esc(nomCat(cats[0][0])) : '–', cats[0] ? `${eur(cats[0][1])} · ${Math.round((cats[0][1] / b.total) * 100)} %` : 'Aucune dépense', 'var(--jaune)', ''],
      modeCompte()
        ? ['Versements du mois', eur(verseMois.reduce((s, v) => s + v.montant, 0)), pluriel(verseMois.length, 'versement'), 'var(--bleu)', '']
        : ['Virements du mois', eur(virementsMois.reduce((s, v) => s + v.montant, 0)), pluriel(virementsMois.length, 'virement'), 'var(--bleu)', ''],
    ].map(([lib, v, d, c, f]) => `<div class="tuile ${f}" style="--c:${c}"><p class="surtitre">${lib}</p><b>${v}</b><span>${d}</span></div>`).join('');
    const synthesePrevue = modeCompte() ? `
      <section class="bloc prevision-mois" aria-labelledby="titre-previsions-mois">
        <div class="prevision-mois-entete"><div><h2 class="bloc-titre" id="titre-previsions-mois">Prévisions du compte commun</h2><p class="petit-texte">${nomMois(m)} · séparées des dépenses déjà payées</p></div><strong class="prevision-mois-total">${eur(totalPrevu)}</strong></div>
        ${prevues.length ? `<div class="deux-colonnes prevision-mois-detail">
          <section><h3 class="sous-titre">Par catégorie</h3><ul class="barres-cat">${categoriesPrevues.map(([id, montant]) => `<li><span class="cat-nom">${esc(nomCat(id))}</span><span class="cat-barre" aria-hidden="true"><i style="width:${(montant / maxCatPrevue) * 100}%"></i></span><b>${eur(montant)}</b></li>`).join('')}</ul></section>
          <section><h3 class="sous-titre">Postes prévus</h3><ul class="liste-previsions-mois">${prevues.map((x) => `<li><span>${esc(x.libelle || 'Dépense sans libellé')}<small>${esc(nomCat(categoriePrevision(x)))}</small></span><b>${eur(x.montant)}</b></li>`).join('')}</ul></section>
        </div>` : `<p class="petit-texte">Aucune prévision détaillée pour ce mois. Tu peux les saisir dans l’onglet Compte.</p>`}
      </section>` : '';
    const parPersonne = E.membres.map((mb) => {
      const p = b.parMembre[mb.id] || { paye: 0, part: 0 };
      const apporte = modeCompte() ? deja[mb.id] : p.paye;
      const ecart = apporte - p.part;
      return `<tr><td><span class="nom-matiere" style="--c:${hex(mb.couleur)}"><i></i>${esc(mb.nom)}</span></td><td class="nb">${eur(apporte)}</td><td class="nb">${eur(p.part)}</td><td class="nb ${ecart < 0 ? 'neg' : ''}">${ecart === 0 ? '0,00 €' : eur(ecart, { signe: true })}</td></tr>`;
    }).join('');
    const corps = b.nb ? `
      <div class="deux-colonnes">
        <section class="bloc"><h2 class="bloc-titre">Par personne</h2>
          <div class="defile" tabindex="0" role="region" aria-label="Payé et part de chacun"><table class="tableau"><thead><tr><th>Personne</th><th class="nb">${modeCompte() ? 'A versé' : 'A payé'}</th><th class="nb">Sa part</th><th class="nb">Écart</th></tr></thead><tbody>${parPersonne}</tbody></table></div>
          <p class="petit-texte">${modeCompte() ? 'Sa part : les dépenses du compte faites pour le foyer (partagées à parts égales) ou pour lui seul. Écart positif : a versé plus que sa part des dépenses du mois. Les versements dus sont dans l\'onglet Compte.' : 'Écart positif : a avancé plus que sa part ce mois-ci. Le solde global, virements compris, est dans l\'onglet Soldes.'}</p>
        </section>
        <section class="bloc"><h2 class="bloc-titre">Par catégorie</h2>
          <ul class="barres-cat">${cats.map(([id, v]) => `<li><span class="cat-nom">${esc(nomCat(id))}</span><span class="cat-barre" aria-hidden="true"><i style="width:${(v / maxCat) * 100}%"></i></span><b>${eur(v)}</b></li>`).join('')}</ul>
        </section>
      </div>`
      : `<div class="vide-etat">${FORME_VIDE}<div><h3>${modeCompte() ? `Aucun paiement saisi en ${nomMois(m)}` : `Aucune dépense en ${nomMois(m)}`}</h3><p>${modeCompte() ? 'Les prévisions sont affichées séparément au-dessus. Les dépenses récurrentes apparaissent dans Dépenses à leur date de paiement.' : 'Rien n\'a été noté ce mois-là. Les dépenses récurrentes apparaissent d\'elles-mêmes à leur date.'}</p><div class="actions"><button class="btn primaire" data-action="depense-nouvelle">${ICONES.plus}Ajouter une dépense</button></div></div></div>`;
    return `
      <div class="vue-tete"><div><h1>Bilan du mois</h1><p>${modeCompte() ? 'Dépenses payées et prévisions du compte commun, présentées séparément.' : 'Combien le foyer a dépensé, qui a payé quoi et où va l\'argent.'}</p></div></div>
      ${basculePeriode}
      ${nav}
      <div class="tuiles trois">${tuiles}</div>
      ${synthesePrevue}
      ${corps}
      <h2 class="titre-section">6 derniers mois <span>${modeCompte() ? 'Dépenses du compte commun : payé et prévu' : 'Dépenses communes, par personne qui a payé'}</span></h2>
      ${graphique(m)}`;
  }

  // Séries du graphique : le compte commun (s'il a payé quelque chose), puis chaque membre.
  // En mode compte, seuls les membres qui ont eux-mêmes payé quelque chose (anciennes avances) apparaissent.
  const payeursGraph = () => [...(E.depenses.some((d) => d.payeur === COMPTE) ? [{ id: COMPTE, nom: 'Compte commun', couleur: 'compte' }] : []),
    ...E.membres.filter((m) => !modeCompte() || E.depenses.some((d) => d.payeur === m.id))];

  function serieMois(fin) {
    return Array.from({ length: 6 }, (_, i) => {
      const m = R.ajoutMois(fin, i - 5);
      const parPayeur = {};
      payeursGraph().forEach((mb) => { parPayeur[mb.id] = 0; });
      E.depenses.filter((d) => R.moisDe(d.date) === m).forEach((d) => { parPayeur[d.payeur] = (parPayeur[d.payeur] || 0) + d.montant; });
      const besoin = modeCompte() ? R.besoinCompte(E, m) : null;
      const prevu = besoin ? besoin.ch.lignes.reduce((s, x) => s + x.montant, 0) + besoin.courantes + besoin.autres : 0;
      return { m, parPayeur, total: Object.values(parPayeur).reduce((s, c) => s + c, 0), prevu };
    });
  }

  // Colonnes empilées par payeur : couleurs fixes des membres, contour encre, écart de 2 px,
  // légende, infobulle au survol et tableau accessible (la palette Bauhaus sort de la bande de
  // luminance : contours, légende et tableau compensent).
  function graphique(fin) {
    const serie = serieMois(fin);
    const compte = modeCompte();
    const L = Math.round(Math.min(760, Math.max(300, window.innerWidth - 64))), H = L < 500 ? 210 : 240, g = L < 500 ? 46 : 60, b = 26, hz = H - b - 10;
    const maxV = Math.max(10000, ...serie.map((x) => Math.max(x.total, x.prevu)));
    // Graduations rondes en euros.
    const brut = maxV / 4 / 100;
    const puiss = 10 ** Math.floor(Math.log10(brut));
    const pas = [1, 2, 2.5, 5, 10].map((k) => k * puiss).find((v) => v >= brut) * 100;
    const haut = pas * 4;
    const y = (v) => 10 + hz - (v / haut) * hz;
    const grilles = [0, 1, 2, 3, 4].map((i) => `<line class="${i ? 'grille' : 'base'}" x1="${g}" x2="${L}" y1="${y(i * pas)}" y2="${y(i * pas)}"/><text class="axe" x="${g - 6}" y="${y(i * pas) + 4}" text-anchor="end">${Math.round((i * pas) / 100).toLocaleString('fr-FR')} €</text>`).join('');
    const larg = (L - g) / serie.length;
    const cols = serie.map((s, i) => {
      const w = Math.min(compte ? 30 : 64, larg * (compte ? 0.34 : 0.62));
      const centre = g + i * larg + larg / 2;
      const x = compte ? centre - w - 4 : centre - w / 2;
      let cumul = 0;
      const rects = payeursGraph().map((mb) => {
        const v = s.parPayeur[mb.id];
        if (!v) return '';
        const y1 = y(cumul + v), h = y(cumul) - y1 - (cumul ? 2 : 0);
        cumul += v;
        return `<rect x="${x}" y="${y1}" width="${w}" height="${Math.max(1, h)}" fill="${hex(mb.couleur)}" stroke="#141414" stroke-width="1.5"/>`;
      }).join('');
      const plan = compte && s.prevu ? `<rect class="prevu" x="${centre + 4}" y="${y(s.prevu)}" width="${w}" height="${Math.max(1, y(0) - y(s.prevu))}" fill="#DCA94A" stroke="#24221F" stroke-width="1.5"/>` : '';
      const vide = s.total || (compte && s.prevu) ? '' : `<text class="axe" x="${centre}" y="${y(0) - 6}" text-anchor="middle">0</text>`;
      return `<rect class="zone" data-i="${i}" x="${g + i * larg}" y="0" width="${larg}" height="${H - b}"/><g class="colonne ${s.m === fin ? 'courante' : ''}" data-i="${i}">${rects}${plan}</g>${vide}<text class="axe ${s.m === fin ? 'fort' : ''}" x="${centre}" y="${H - 8}" text-anchor="middle">${nomMois(s.m, true).replace('.', '')}</text>`;
    }).join('');
    return `<figure class="graphique" id="graphique">
      <div class="graphique-tete"><h2>${compte ? 'Dépenses payées et prévues par mois' : 'Dépenses par mois'}</h2><div class="legende">${payeursGraph().map((mb) => `<span><i style="background:${hex(mb.couleur)}"></i>${mb.id === COMPTE ? 'Payé par le compte commun' : `Payé par ${esc(mb.nom)}`}</span>`).join('')}${compte ? '<span><i class="legende-prevu"></i>Prévu</span>' : ''}</div></div>
      <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${compte ? 'Dépenses payées et prévues du compte commun' : 'Dépenses communes'} par mois sur 6 mois, détail dans le tableau ci-dessous">${grilles}${cols}</svg>
      <div class="infobulle" hidden></div>
      <table class="sr-only"><caption>Dépenses par mois et par personne qui a payé</caption><thead><tr><th>Mois</th>${payeursGraph().map((mb) => `<th>${esc(mb.nom)}</th>`).join('')}${compte ? '<th>Prévu</th>' : ''}<th>Total payé</th></tr></thead><tbody>${serie.map((s) => `<tr><td>${nomMois(s.m)}</td>${payeursGraph().map((mb) => `<td>${eur(s.parPayeur[mb.id] || 0)}</td>`).join('')}${compte ? `<td>${eur(s.prevu)}</td>` : ''}<td>${eur(s.total)}</td></tr>`).join('')}</tbody></table>
    </figure>`;
  }

  function brancherGraphique() {
    const fig = $('#graphique');
    if (!fig) return;
    const bulle = fig.querySelector('.infobulle');
    const serie = serieMois(moisVue || moisCourant());
    const montrer = (zone) => {
      const i = Number(zone.dataset.i), s = serie[i];
      fig.querySelectorAll('.colonne').forEach((g) => g.classList.toggle('active', g.dataset.i === String(i)));
      bulle.innerHTML = `<b>${nomMois(s.m)} · ${eur(s.total)} payé</b>${s.total ? payeursGraph().map((mb) => `<div><i style="background:${hex(mb.couleur)}"></i>${esc(mb.nom)} : ${eur(s.parPayeur[mb.id] || 0)}</div>`).join('') : '<div>Aucun paiement saisi</div>'}${modeCompte() ? `<div><i class="legende-prevu"></i>Prévu : ${eur(s.prevu)}</div>` : ''}`;
      bulle.hidden = false;
      const rz = zone.getBoundingClientRect(), rf = fig.getBoundingClientRect();
      let x = rz.left - rf.left + rz.width / 2 + 12;
      if (x + bulle.offsetWidth > rf.width - 8) x = rz.left - rf.left - bulle.offsetWidth + rz.width / 2 - 12;
      bulle.style.left = `${Math.max(8, x)}px`;
      bulle.style.top = '52px';
    };
    fig.querySelectorAll('.zone').forEach((z) => {
      z.addEventListener('pointerenter', () => montrer(z));
      z.addEventListener('click', () => montrer(z));
    });
    fig.addEventListener('pointerleave', () => { bulle.hidden = true; fig.querySelectorAll('.colonne').forEach((g) => g.classList.remove('active')); });
  }

  // Récurrentes
  function vueRecurrentes() {
    const total = E.recurrentes.filter((r) => r.actif !== false).reduce((s, r) => s + r.montant, 0);
    const cartes = E.recurrentes.map((r) => {
      const derniere = E.depenses.filter((d) => d.recurrente === r.id).sort((a, b) => b.date.localeCompare(a.date))[0];
      const qui = r.payeur === COMPTE ? `compte commun · ${esc(pourQui(r))}` : `payé par ${esc(nom(r.payeur))} · ${esc(modeInfo(r.repartition?.mode).nom.toLowerCase())}`;
      return `<button class="recurrente ${r.actif === false ? 'pause' : ''}" data-action="recurrente-modifier" data-id="${r.id}" style="--c:${hex(r.payeur === COMPTE ? 'compte' : membre(r.payeur)?.couleur)}">
        <span class="rec-jour"><b>${r.jour}</b><small>du mois</small></span>
        <span class="rec-texte"><b>${esc(r.libelle)}</b><span>${esc(nomCat(r.categorie))} · ${qui}</span>
        <span>${r.actif === false ? 'En pause' : `Depuis ${nomMois(r.debut)}${r.fin ? ` jusqu'à ${nomMois(r.fin)}` : ''}`}${derniere ? ` · dernière le ${fmt(derniere.date)}` : ''}</span></span>
        <b class="montant">${eur(r.montant)}</b></button>`;
    }).join('');
    return `
      <div class="vue-tete"><div><h1>Récurrentes</h1><p>Loyer, énergie, abonnements : chaque dépense récurrente est ajoutée d'elle-même à sa date, chaque mois. Tu peux ensuite corriger le montant d'un mois dans Dépenses.${modeCompte() ? ' Celles du compte commun forment les charges prévues de l\'onglet Compte.' : ''}</p></div>
        <div class="actions"><button class="btn primaire" data-action="recurrente-nouvelle">${ICONES.plus}Récurrente</button></div></div>
      ${E.recurrentes.length ? `<p class="total-filtre"><b>${eur(total)}</b> par mois · ${pluriel(E.recurrentes.filter((r) => r.actif !== false).length, 'récurrente active', 'récurrentes actives')}</p><div class="recurrentes">${cartes}</div>`
        : `<div class="vide-etat">${FORME_VIDE}<div><h3>Aucune dépense récurrente</h3><p>Ajoute le loyer ou les factures une fois : ils seront notés chaque mois à leur date, avec la bonne répartition.</p><div class="actions"><button class="btn primaire" data-action="recurrente-nouvelle">${ICONES.plus}Ajouter une récurrente</button></div></div></div>`}`;
  }

  // Foyer
  function vueFoyer() {
    const revTotal = E.membres.reduce((s, m) => s + (m.revenu || 0), 0);
    const tousRevenus = E.membres.every((m) => m.revenu > 0);
    const compte = modeCompte();
    // Part de chacun selon la clé du compte (calculée sur 100 000 € pour la précision).
    const partsCle = compte && E.membres.length ? R.alimentation({ membres: E.membres, cle: E.reglages.cle, communes: 10000000 }).parts : {};
    const pct = (x) => `${Math.round(x * 1000) / 10} %`.replace('.', ',');
    const cartes = E.membres.map((m) => `
      <article class="matiere" style="--c:${hex(m.couleur)};--t:${texteSur(m.couleur)}">
        <div class="matiere-tete"><div><h2>${esc(m.nom)}</h2><p>${m.revenu ? `Revenu : ${eur(m.revenu)} par mois` : 'Revenu non renseigné'}</p></div><button data-action="membre-modifier" data-id="${m.id}">Modifier</button></div>
        <div class="matiere-chiffres">${compte
          ? `<div><b>${pct((partsCle[m.id] || 0) / 10000000)}</b><span>part des versements</span></div><div><b>${E.versements.filter((v) => v.de === m.id).length}</b><span>versements notés</span></div>`
          : `<div><b>${tousRevenus ? pct(m.revenu / revTotal) : '–'}</b><span>part au prorata</span></div><div><b>${E.depenses.filter((d) => d.payeur === m.id).length}</b><span>dépenses payées</span></div>`}</div>
      </article>`).join('');
    return `
      <div class="vue-tete"><div><h1>Foyer</h1><p>Les personnes qui partagent les dépenses, leurs revenus (pour le prorata), le fonctionnement et les catégories.</p></div>
        <div class="actions">${E.membres.length < MAX_MEMBRES ? `<button class="btn" data-action="membre-nouveau">${ICONES.plus}Personne</button>` : ''}<button class="btn" data-action="reglages">Réglages</button></div></div>
      <div class="matieres">${cartes}</div>
      ${!tousRevenus && E.membres.length && (!compte || E.reglages.cle.mode === 'prorata') ? `<p class="aide" style="margin-top:16px">Il manque au moins un revenu : ${compte ? 'les versements sont répartis' : 'les dépenses « au prorata » sont partagées'} à parts égales tant qu'il n'est pas renseigné.</p>` : ''}
      <section class="bloc fonctionnement"><div><p class="surtitre">Fonctionnement</p><h2>${esc(fonctionnementInfo(E.reglages.fonctionnement).nom)}</h2><p>${esc(fonctionnementInfo(E.reglages.fonctionnement).detail)}${compte ? ` Clé des versements : ${libelleCle(true)}.` : ''}</p></div>
        <div class="actions">${compte ? '<button class="btn" data-action="cle-modifier">Modifier la clé</button>' : ''}<button class="btn" data-action="reglages">Changer de fonctionnement</button></div></section>
      <section class="partage">
        <div><p class="surtitre">Partager avec ton foyer</p>
        <h2>Un code, les mêmes comptes pour tous.</h2>
        <p>Copie le code de partage et envoie-le aux membres du foyer. Chacun ouvre <b>qm-engineering.fr/connexion</b> sur son téléphone et le saisit : tout le monde voit et modifie les mêmes dépenses. Si deux personnes enregistrent en même temps, les deux versions sont réunies.</p>
        <p><b>Ce code n'ouvre que ce budget commun.</b> Si tu as acheté un pack, ton budget perso et tes autres templates restent privés. Ne donne jamais la clé de licence d'un pack : elle ouvre tous ses templates.</p>
        <p><b>Et ton budget perso ?</b> Colle ce même code dans Mon Budget (Réglages, Gestion Dépenses Communes) : chaque dépense du foyer s'y ajoute à ta quote-part, et une modification ici s'y répercute, sans que le foyer voie ton budget.</p>
        <p><b>Attention :</b> le code donne un accès complet (ajouter, modifier, supprimer). Ne le donne qu'aux personnes du foyer.</p></div>
        ${session.demo ? '' : `<button class="btn jaune" data-action="copier-cle">Copier le code de partage</button>`}
      </section>
      <h2 class="titre-section">Catégories <span>${pluriel(E.categories.length, 'catégorie')}</span></h2>
      <div class="puces">${E.categories.map((c) => `<button class="puce" data-action="categorie-modifier" data-id="${c.id}">${esc(c.nom)}</button>`).join('')}<button class="puce ajout" data-action="categorie-nouvelle">+ Catégorie</button></div>
      <h2 class="titre-section">Règles de répartition <span>${compte ? `Versements : ${libelleCle(true)}` : `Par défaut : ${esc(modeInfo(E.reglages.modeDefaut).nom.toLowerCase())}`}</span></h2>
      <div class="methodes">${B.modes.filter((x) => !compte || CLES.includes(x.id)).map((x, i) => `
        <article class="methode" style="--c:${['#1D4E89', '#F5B400', '#D9302A', '#141414'][i]};--t:${i === 1 ? 'var(--encre)' : '#fff'}">
          <div class="methode-tete"><h2>${esc(x.nom)}</h2>${(compte ? E.reglages.cle.mode : E.reglages.modeDefaut) === x.id ? `<span>${compte ? 'Clé du compte' : 'Par défaut'}</span>` : ''}</div>
          <p>${esc(x.principe)}</p><p class="exemple">${esc(x.exemple)}</p>
        </article>`).join('')}</div>
      ${compte ? AVERTISSEMENT_COMPTE : AVERTISSEMENT}`;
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
      if (typeof err === 'string') { const p = d.querySelector('.erreur'); if (p) p.textContent = err; return; }
      d.close();
    });
    if (!d.open) d.showModal();
    d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea')?.focus();
    return d.querySelector('form');
  }

  // Bloc de répartition partagé par les dépenses et les récurrentes.
  function champsRepartition(rep) {
    const mode = rep?.mode || E.reglages.modeDefaut;
    const participants = rep?.participants?.length ? rep.participants : E.membres.map((m) => m.id);
    return `
      <fieldset class="champ repartition"><legend>Répartition</legend>
        <div class="segments">${B.modes.map((x) => `<label><input type="radio" name="mode" value="${x.id}" ${mode === x.id ? 'checked' : ''}><span>${esc(x.court)}</span></label>`).join('')}</div>
        <p class="mode-explication">${esc(modeInfo(mode).principe)}</p>
        <div class="participants">${E.membres.map((m) => `
          <div class="participant" style="--c:${hex(m.couleur)}">
            <label class="case"><input type="checkbox" name="participant" value="${m.id}" ${participants.includes(m.id) ? 'checked' : ''}><i class="pastille"></i>${esc(m.nom)}</label>
            <label class="si-parts" ${mode === 'parts' ? '' : 'hidden'}><span class="sr-only">Parts de ${esc(m.nom)}</span><input name="parts-${m.id}" inputmode="decimal" value="${esc(String(rep?.parts?.[m.id] ?? 1).replace('.', ','))}" aria-label="Parts de ${esc(m.nom)}"><small>part(s)</small></label>
            <label class="si-montants" ${mode === 'montants' ? '' : 'hidden'}><input name="montant-${m.id}" inputmode="decimal" value="${rep?.montants?.[m.id] !== undefined ? versSaisie(rep.montants[m.id]) : ''}" placeholder="0,00" aria-label="Montant pour ${esc(m.nom)}"><small>€</small></label>
            <output class="quote" data-quote="${m.id}"></output>
          </div>`).join('')}</div>
        <p class="apercu" aria-live="polite"></p>
      </fieldset>`;
  }

  function lireRepartition(form) {
    const fd = new FormData(form);
    const mode = fd.get('mode') || 'egale';
    const participants = fd.getAll('participant');
    const parts = {}, montants = {};
    for (const id of participants) {
      // Part illisible (« abc », « 1/2 ») ou négative : signalée comme invalide, jamais comptée 0 en silence.
      const p = Number(String(fd.get(`parts-${id}`) || '1').replace(/\s/g, '').replace(',', '.'));
      parts[id] = Number.isFinite(p) && p >= 0 ? p : NaN;
      const c = R.versCentimes(fd.get(`montant-${id}`) || '0');
      montants[id] = c ?? -1;
    }
    const rep = { mode, participants };
    if (mode === 'parts') rep.parts = parts;
    if (mode === 'montants') rep.montants = montants;
    return rep;
  }

  function calculer(form, montant) {
    const rep = lireRepartition(form);
    const res = R.repartir(montant, E.membres.filter((m) => rep.participants.includes(m.id)), rep.mode, rep);
    return { rep, res };
  }

  function brancherRepartition(form) {
    const maj = () => {
      const montant = R.versCentimes(form.elements.montant.value);
      const mode = new FormData(form).get('mode');
      form.querySelectorAll('.si-parts').forEach((x) => { x.hidden = mode !== 'parts'; });
      form.querySelectorAll('.si-montants').forEach((x) => { x.hidden = mode !== 'montants'; });
      form.querySelector('.mode-explication').textContent = modeInfo(mode).principe;
      const ap = form.querySelector('.apercu');
      form.querySelectorAll('.quote').forEach((o) => { o.textContent = ''; });
      if (!montant || montant <= 0) { ap.textContent = 'Indique le montant pour voir la part de chacun.'; ap.className = 'apercu'; return; }
      const { res } = calculer(form, montant);
      if (res.erreur) { ap.textContent = res.erreur; ap.className = 'apercu ko'; return; }
      Object.entries(res.quotes).forEach(([id, c]) => { const o = form.querySelector(`[data-quote="${id}"]`); if (o) o.textContent = eur(c); });
      ap.textContent = res.note || `Total réparti : ${eur(montant)}, au centime près.`;
      ap.className = res.note ? 'apercu ko' : 'apercu ok';
    };
    form.addEventListener('input', maj);
    form.addEventListener('change', maj);
    maj();
  }

  // Dépense ou récurrente du compte commun : nouvelle en mode compte, ou déjà payée par le compte.
  const estCompte = (x) => (x ? x.payeur === COMPTE : modeCompte());

  function champsCommuns(x, avecDate, compte = false) {
    const t = auj();
    return `
      <label class="champ">Libellé<input name="libelle" required maxlength="80" value="${esc(x?.libelle || '')}" placeholder="Ex. : Courses de la semaine" autocomplete="off"></label>
      <div class="rang-champs">
        <label class="champ">Montant (€)<input name="montant" required inputmode="decimal" value="${versSaisie(x?.montant)}" placeholder="0,00" autocomplete="off"></label>
        ${avecDate ? `<label class="champ">Date<input type="date" name="date" value="${x?.date || t}" required></label>`
          : `<label class="champ">Jour du mois<input type="number" name="jour" min="1" max="31" value="${x?.jour || 1}" required></label>`}
      </div>
      <div class="rang-champs">
        ${compte ? `<label class="champ">Pour<select name="pour"><option value="foyer">Tout le foyer</option>${E.membres.map((m) => `<option value="${m.id}" ${x?.pour === m.id ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>`
          : `<label class="champ">Payé par<select name="payeur">${E.membres.map((m) => `<option value="${m.id}" ${(x?.payeur || E.membres[0].id) === m.id ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>`}
        <label class="champ">Catégorie<select name="categorie">${E.categories.map((c) => `<option value="${c.id}" ${(x?.categorie || E.categories[0]?.id) === c.id ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>
      </div>
      ${compte ? '<p class="aide">Payée par le compte commun. « Pour le foyer » : elle entre dans les charges communes. Pour une seule personne : elle s\'ajoute à son versement.</p>' : ''}`;
  }

  function lireCommuns(fd, form, compte = false) {
    const libelle = String(fd.get('libelle') || '').trim();
    const montant = R.versCentimes(fd.get('montant'));
    if (!libelle) return 'Indique un libellé.';
    if (montant === 0) return 'Le montant doit être supérieur à 0.';
    if (montant !== null && montant < 0) return 'Écris le montant sans signe moins.';
    if (!montant) return 'Montant illisible : écris par exemple 42,50.';
    if (montant > 100000000) return 'Montant trop élevé.';
    if (compte) {
      const pour = E.membres.some((m) => m.id === fd.get('pour')) ? fd.get('pour') : 'foyer';
      const repartition = { mode: 'egale', participants: pour === 'foyer' ? E.membres.map((m) => m.id) : [pour] };
      const res = R.repartir(montant, E.membres.filter((m) => repartition.participants.includes(m.id)), 'egale');
      return { libelle: libelle.slice(0, 80), montant, payeur: COMPTE, pour, categorie: fd.get('categorie'), repartition, quotes: res.quotes };
    }
    const { rep, res } = calculer(form, montant);
    if (res.erreur) return res.erreur;
    return { libelle: libelle.slice(0, 80), montant, payeur: fd.get('payeur'), categorie: fd.get('categorie'), repartition: rep, quotes: res.quotes };
  }

  function modaleDepense(id) {
    if (!E.membres.length) return;
    const d = id ? E.depenses.find((x) => x.id === id) : null;
    const compte = estCompte(d);
    const corps = `${champsCommuns(d, true, compte)}${compte ? '' : champsRepartition(d?.repartition)}
      ${d?.recurrente ? '<p class="aide">Générée par une dépense récurrente : la modifier ici ne change que ce mois-ci.</p>' : ''}
      <p class="erreur" role="alert"></p>`;
    const pied = d ? '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn danger gauche" value="supprimer">Supprimer</button>'
      : '<button class="btn primaire" value="ok">Ajouter</button><button class="btn" value="annuler">Annuler</button>';
    const form = ouvrirModale(d ? 'Modifier la dépense' : 'Nouvelle dépense', corps, pied, (fd, action) => {
      if (action === 'supprimer') {
        annulable(() => supprimer('depenses', d.id));
        sauver(); rendre(); toast(`« ${d.libelle} » supprimée.`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const v = lireCommuns(fd, form, compte);
      if (typeof v === 'string') return v;
      const date = fd.get('date');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return 'Indique la date.';
      annulable(() => {
        if (d) Object.assign(d, v, { date }, { modifLe: maintenant() });
        else E.depenses.push({ id: uid(), date, ...v, modifLe: maintenant() });
      });
      sauver(); rendre();
      toast(d ? 'Dépense enregistrée.' : `Ajoutée : ${eur(v.montant)} payés par ${compte ? 'le compte commun' : nom(v.payeur)}.`, { libelle: 'Annuler', faire: annuler });
    });
    if (!compte) brancherRepartition(form);
  }

  function modaleRecurrente(id) {
    const r = id ? E.recurrentes.find((x) => x.id === id) : null;
    const compte = estCompte(r);
    const m0 = moisCourant();
    const corps = `${champsCommuns(r, false, compte)}
      <div class="rang-champs">
        <label class="champ">À partir de<input type="month" name="debut" value="${r?.debut || m0}" required></label>
        <label class="champ">Jusqu'à<small>Facultatif</small><input type="month" name="fin" value="${r?.fin || ''}"></label>
      </div>
      ${compte ? '' : champsRepartition(r?.repartition)}
      ${r ? `<label class="case"><input type="checkbox" name="actif" ${r.actif !== false ? 'checked' : ''}> Active (décoche pour la mettre en pause)</label>` : ''}
      <p class="aide">Les mois passés depuis la date de début sont ajoutés aussitôt ; ensuite, une dépense par mois à sa date. Les mois déjà notés ne sont pas modifiés.</p>
      <p class="erreur" role="alert"></p>`;
    const pied = r ? '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn danger gauche" value="supprimer">Supprimer</button>'
      : '<button class="btn primaire" value="ok">Ajouter</button><button class="btn" value="annuler">Annuler</button>';
    const form = ouvrirModale(r ? 'Modifier la récurrente' : 'Nouvelle dépense récurrente', corps, pied, (fd, action) => {
      if (action === 'supprimer') {
        annulable(() => supprimer('recurrentes', r.id));
        sauver(); rendre(); toast(`« ${r.libelle} » ne sera plus ajoutée. Les mois déjà notés restent.`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const v = lireCommuns(fd, form, compte);
      if (typeof v === 'string') return v;
      const jour = Number(fd.get('jour'));
      if (!Number.isInteger(jour) || jour < 1 || jour > 31) return 'Jour du mois : entre 1 et 31.';
      const debut = fd.get('debut'), fin = fd.get('fin') || null;
      if (!/^\d{4}-\d{2}$/.test(debut || '')) return 'Indique le mois de début.';
      if (debut < R.ajoutMois(m0, -24)) return 'Début : pas plus de 24 mois en arrière.';
      if (fin && fin < debut) return 'La fin doit suivre le début.';
      const { quotes, ...sansQuotes } = v;
      annulable(() => {
        const champs = { ...sansQuotes, jour, debut, fin, actif: r ? fd.get('actif') === 'on' : true, modifLe: maintenant() };
        if (r) Object.assign(r, champs); else E.recurrentes.push({ id: uid(), ...champs });
        generer();
      });
      sauver(); rendre(); toast(r ? 'Récurrente enregistrée.' : 'Récurrente ajoutée.', { libelle: 'Annuler', faire: annuler });
    });
    if (!compte) brancherRepartition(form);
  }

  function modaleVirement(prevu) {
    if (E.membres.length < 2) return;
    const de = prevu?.de || E.membres[1].id, a = prevu?.a || E.membres[0].id;
    const corps = `
      <div class="rang-champs">
        <label class="champ">De<select name="de">${E.membres.map((m) => `<option value="${m.id}" ${m.id === de ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>
        <label class="champ">À<select name="a">${E.membres.map((m) => `<option value="${m.id}" ${m.id === a ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Montant (€)<input name="montant" inputmode="decimal" value="${versSaisie(prevu?.montant)}" placeholder="0,00" required autocomplete="off"></label>
        <label class="champ">Date<input type="date" name="date" value="${auj()}" required></label>
      </div>
      <label class="champ">Note<small>Facultative</small><input name="note" maxlength="80" value="${prevu ? 'Équilibrage' : ''}" autocomplete="off"></label>
      <p class="aide">Un remboursement entre membres du foyer : il ne compte pas comme une dépense, il ajuste seulement les soldes.</p>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale('Noter un virement', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const montant = R.versCentimes(fd.get('montant'));
      if (!montant || montant <= 0) return 'Montant illisible : écris par exemple 42,50.';
      if (fd.get('de') === fd.get('a')) return 'Choisis deux personnes différentes.';
      const date = fd.get('date');
      if (!date) return 'Indique la date.';
      annulable(() => E.virements.push({ id: uid(), date, de: fd.get('de'), a: fd.get('a'), montant, note: String(fd.get('note') || '').trim(), modifLe: maintenant() }));
      sauver(); rendre(); toast(`Virement de ${eur(montant)} enregistré.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  function modaleMembre(id) {
    const m = id ? membre(id) : null;
    const utilisees = new Set(E.membres.map((x) => x.couleur));
    const defaut = m?.couleur || (B.couleurs.find((c) => !utilisees.has(c.id)) || B.couleurs[0]).id;
    const lie = m && (E.depenses.some((d) => d.payeur === m.id || d.quotes?.[m.id] || d.pour === m.id) || E.virements.some((v) => v.de === m.id || v.a === m.id)
      || E.versements.some((v) => v.de === m.id) || E.recurrentes.some((r) => r.payeur === m.id || r.pour === m.id));
    const corps = `
      <label class="champ">Prénom<input name="nom" required maxlength="30" value="${esc(m?.nom || '')}" autocomplete="off"></label>
      <label class="champ">Revenu mensuel net (€)<small>Facultatif. Sert seulement à la répartition au prorata (dépenses ou versements sur le compte) ; visible par tout le foyer.</small><input name="revenu" inputmode="decimal" value="${versSaisie(m?.revenu)}" placeholder="Ex. : 2 100" autocomplete="off"></label>
      <fieldset class="champ" style="border:0;padding:0;margin:0"><legend style="padding:0;margin-bottom:6px">Couleur</legend><div class="pastilles">${B.couleurs.map((c) => `<label title="${c.nom}"><input type="radio" name="couleur" value="${c.id}" ${c.id === defaut ? 'checked' : ''} aria-label="${c.nom}"><span style="--c:${c.hex}"></span></label>`).join('')}</div></fieldset>
      ${m ? '<p class="aide">Changer un revenu ne modifie pas les dépenses déjà notées : seules les nouvelles (et les récurrentes à venir) suivent le nouveau prorata.</p>' : ''}
      <p class="erreur" role="alert"></p>`;
    const pied = m ? `<button class="btn primaire" value="ok">Enregistrer</button>${E.membres.length > 2 ? '<button class="btn danger gauche" value="supprimer">Retirer</button>' : ''}`
      : '<button class="btn primaire" value="ok">Ajouter</button><button class="btn" value="annuler">Annuler</button>';
    ouvrirModale(m ? `Modifier ${esc(m.nom)}` : 'Nouvelle personne', corps, pied, (fd, action) => {
      if (action === 'supprimer') {
        if (lie) return `${m.nom} apparaît dans des dépenses, des récurrentes, des virements ou des versements : impossible de retirer cette personne sans fausser les comptes.`;
        annulable(() => supprimer('membres', m.id));
        sauver(); rendre(); toast(`${m.nom} retiré du foyer.`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const n = String(fd.get('nom') || '').trim();
      if (!n) return 'Indique le prénom.';
      if (E.membres.some((x) => x.id !== m?.id && x.nom.toLowerCase() === n.toLowerCase())) return 'Ce prénom existe déjà dans le foyer.';
      const brut = String(fd.get('revenu') || '').trim();
      const revenu = brut ? R.versCentimes(brut) : null;
      if (brut && (revenu === null || revenu < 0)) return 'Revenu illisible : écris par exemple 2 100.';
      annulable(() => {
        if (m) Object.assign(m, { nom: n, revenu, couleur: fd.get('couleur'), modifLe: maintenant() });
        else E.membres.push({ id: uid(), nom: n, revenu, couleur: fd.get('couleur'), modifLe: maintenant() });
      });
      sauver(); rendre(); toast(m ? 'Enregistré.' : `${n} ajouté au foyer.`);
    });
  }

  function modaleCategorie(id) {
    const c = id ? categorie(id) : null;
    const nb = c ? E.depenses.filter((d) => d.categorie === c.id).length : 0;
    const libres = B.categories.filter((x) => !E.categories.some((y) => y.id === x.id));
    const corps = `
      <label class="champ">Nom<input name="nom" required maxlength="40" value="${esc(c?.nom || '')}" list="sugg-cat" autocomplete="off"></label>
      ${!c && libres.length ? `<datalist id="sugg-cat">${libres.map((x) => `<option value="${esc(x.nom)}">`).join('')}</datalist>` : ''}
      ${c ? `<p class="aide">${pluriel(nb, 'dépense')} dans cette catégorie.</p>` : ''}
      <p class="erreur" role="alert"></p>`;
    const pied = c ? `<button class="btn primaire" value="ok">Enregistrer</button>${nb ? '' : '<button class="btn danger gauche" value="supprimer">Supprimer</button>'}`
      : '<button class="btn primaire" value="ok">Ajouter</button><button class="btn" value="annuler">Annuler</button>';
    ouvrirModale(c ? 'Modifier la catégorie' : 'Nouvelle catégorie', corps, pied, (fd, action) => {
      if (action === 'supprimer') { annulable(() => supprimer('categories', c.id)); sauver(); rendre(); toast(`« ${c.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler }); return; }
      const n = String(fd.get('nom') || '').trim();
      if (!n) return 'Indique un nom.';
      if (E.categories.some((x) => x.id !== c?.id && x.nom.toLowerCase() === n.toLowerCase())) return 'Cette catégorie existe déjà.';
      if (c) Object.assign(c, { nom: n, modifLe: maintenant() });
      else {
        const base = B.categories.find((x) => x.nom.toLowerCase() === n.toLowerCase());
        E.categories.push({ id: base && !categorie(base.id) ? base.id : uid(), nom: n, modifLe: maintenant() });
      }
      sauver(); rendre(); toast('Catégorie enregistrée.');
    });
  }

  // Ce que change le passage d'un fonctionnement à l'autre (rien n'est supprimé).
  function avisFonctionnement(choisi) {
    if (choisi === E.reglages.fonctionnement) return 'Changer de fonctionnement ne supprime rien : dépenses, récurrentes, virements et versements restent enregistrés.';
    if (choisi === 'compte') {
      const plan = R.equilibrer(soldesActuels());
      return `Les nouvelles dépenses et récurrentes seront payées par le compte commun ; l'onglet Compte calcule le versement de chacun.${plan.length ? ` Il reste ${pluriel(plan.length, 'remboursement')} en attente (onglet Soldes) : fais-${plan.length > 1 ? 'les' : 'le'} avant, ils réapparaîtront si tu reviens au mode avances.` : ''}`;
    }
    return 'Les nouvelles dépenses seront avancées par une personne et partagées ; l\'onglet Soldes calcule qui rembourse qui. Les dépenses déjà payées par le compte commun n\'entrent pas dans les soldes.';
  }

  function modaleReglages() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const corps = `
      <label class="champ">Nom du foyer<small>Facultatif, affiché en haut des soldes.</small><input name="nomFoyer" maxlength="40" value="${esc(E.foyer.nom)}" placeholder="Ex. : Appartement rue des Lilas" autocomplete="off"></label>
      <fieldset class="champ choix-mode"><legend>Fonctionnement du foyer</legend>
        ${segmentsFonctionnement(E.reglages.fonctionnement)}
        <small class="avis-fonctionnement">${avisFonctionnement(E.reglages.fonctionnement)}</small>
      </fieldset>
      <label class="champ">Répartition par défaut<small>Mode avances : pour chaque nouvelle dépense.</small><select name="modeDefaut">${B.modes.filter((x) => x.id !== 'montants').map((x) => `<option value="${x.id}" ${E.reglages.modeDefaut === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <div class="groupe"><h3>Catégories des dépenses communes</h3><p class="aide">Ces catégories apparaissent dans les dépenses et le budget annuel. Tu peux les renommer, en ajouter ou en supprimer.</p><div class="puces">${E.categories.map((c) => `<button class="puce" type="button" data-action="categorie-modifier" data-id="${esc(c.id)}">${esc(c.nom)}</button>`).join('')}<button class="puce ajout" type="button" data-action="categorie-nouvelle">+ Catégorie</button></div></div>
      <p class="erreur" role="alert"></p>
      <div class="groupe"><h3>Sauvegarde</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Les données du foyer sont enregistrées en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
        <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label></div></div>
      <div class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p>`}
        <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button></div></div>
      <div class="groupe"><h3>Comment ça marche</h3><p class="aide">Les grands principes du budget commun, en une page.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></div>
      <div class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></div>`;
    const formReg = ouvrirModale('Réglages', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      const avant = E.reglages.fonctionnement;
      const fonctionnement = f.get('fonctionnement') === 'compte' ? 'compte' : 'avances';
      E.foyer = { ...E.foyer, nom: String(f.get('nomFoyer') || '').trim().slice(0, 40), modifLe: maintenant() };
      E.reglages = { ...E.reglages, modeDefaut: f.get('modeDefaut'), fonctionnement, modifLe: maintenant() };
      if (fonctionnement !== avant) { vue = premierOnglet(); moisVue = null; history.replaceState(null, '', `#${vue}`); }
      sauver(); rendre();
      toast(fonctionnement !== avant ? `Fonctionnement : ${fonctionnementInfo(fonctionnement).nom.toLowerCase()}. Rien n'a été supprimé.` : 'Réglages enregistrés.');
    });
    formReg.addEventListener('change', (e) => {
      if (e.target.name === 'fonctionnement') formReg.querySelector('.avis-fonctionnement').textContent = avisFonctionnement(e.target.value);
    });
    $('#import').addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const d = JSON.parse(await fichier.text());
        if (!Array.isArray(d.membres) || !Array.isArray(d.depenses)) throw new Error();
        if (!confirm(`Remplacer le budget actuel par cette copie (${pluriel(d.membres.length, 'personne')}, ${pluriel(d.depenses.length, 'dépense')}) ? Tout le foyer verra la copie.`)) return;
        E = normaliser(d); delete E.majLe;
        modale().close(); sauver(); rendre(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide du budget commun.'); }
    });
  }

  function exporter() {
    const blob = new Blob([JSON.stringify(E, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `budget-commun-${auj()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- Comment ça marche ----------
  // Guide des grands principes : s'ouvre seul une fois par compte (E.tutorielVu, synchronisé avec les
  // données), puis reste accessible par le bouton « ? » de l'en-tête et par les réglages.
  function modaleTutoriel(auto = false) {
    if (modeCompte()) return modaleTutorielCompte(auto);
    const blocs = [
      ['rose', 'Note qui a payé', `Chaque dépense commune s'ajoute avec son montant, sa catégorie et la personne qui l'a payée. Elle est partagée entre les personnes concernées selon la répartition par défaut (${esc(modeInfo(E.reglages.modeDefaut).nom.toLowerCase())}), que tu peux changer pour chaque dépense.`],
      ['beurre', 'Quatre façons de partager', `À parts égales, au prorata des revenus (renseignés dans <b>Foyer</b>&nbsp;; s'il en manque un, la dépense est partagée à parts égales), en parts (2 pour un adulte, 1 pour un enfant…) ou en montants précis. Les centimes tombent juste : la somme des parts vaut exactement la dépense.`],
      ['ciel', 'Les soldes', `<b>Soldes</b> compare, pour chacun, ce qu'il a payé et sa part des dépenses. Positif : le foyer lui doit cette somme. Négatif : il ou elle la doit au foyer. Les virements notés entre vous sont pris en compte.`],
      ['sable', 'Équilibrer en peu de virements', `L'encadré «&nbsp;Pour équilibrer&nbsp;» propose le moins de virements possible pour remettre tout le monde à zéro. Une fois le virement fait, touche <b>C'est fait</b> : il est enregistré et les soldes se mettent à jour.`],
      ['rose', 'Les récurrentes s\'ajoutent seules', `Loyer, énergie, abonnements : une dépense <b>récurrente</b> est ajoutée d'elle-même chaque mois à sa date, avec sa répartition. Tu peux corriger le montant d'un mois dans <b>Dépenses</b>.`],
    ];
    const corps = `
      <p>L'outil calcule qui doit combien à qui, à partir de ce que chacun a payé pour le foyer. Ton rôle : noter chaque dépense commune et qui l'a payée, puis faire les virements proposés.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide"><b>Mois</b> fait le bilan de chaque mois, par personne et par catégorie. ${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Les données du foyer sont enregistrées en ligne avec ta clé : chaque membre qui la saisit voit et modifie les mêmes comptes.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiereDepense = auto && !E.depenses.length;
    const pied = premiereDepense
      ? '<button class="btn primaire" value="depense">Ajouter ma première dépense</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'depense') setTimeout(() => modaleDepense(), 0); });
  }

  function modaleTutorielCompte(auto) {
    const blocs = [
      ['rose', 'Le compte commun paie', `Loyer, factures, courses : les dépenses du foyer sont payées par le compte commun. Note-les dans <b>Dépenses</b>, pour tout le foyer ou pour une seule personne. Les charges fixes s'ajoutent une fois dans <b>Récurrentes</b> et reviennent seules chaque mois.`],
      ['beurre', 'Ce qu\'il faut couvrir', `Dans <b>Compte</b>, chaque mois : charges récurrentes communes + dépenses courantes prévues (un budget courses et sorties) + autres sorties (débit différé…) − solde du compte avant les versements. Le résultat est ce que les versements doivent apporter.`],
      ['ciel', 'La part de chacun', `Ce montant est réparti selon la clé du foyer (${libelleCle(true)}), au centime près. Une récurrente faite pour une seule personne (son forfait, son assurance) s'ajoute entièrement à son versement.`],
      ['sable', 'Verser et suivre', `Quand quelqu'un a fait son virement, touche <b>C'est fait</b> : le versement est noté pour le mois et le solde estimé du compte se met à jour (solde + versements − dépenses notées).`],
      ['rose', 'Deux fonctionnements', `Si chacun préfère payer de son côté et se rembourser, choisis <b>Avances et remboursements</b> dans les réglages. Rien n'est supprimé en changeant.`],
    ];
    const corps = `
      <p>L'outil calcule combien chacun verse sur le compte commun ce mois-ci. Ton rôle : renseigner les charges et le solde du compte, noter les dépenses, puis faire les versements proposés.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide"><b>Mois</b> fait le bilan de chaque mois : ce que chacun a versé et les dépenses par catégorie. ${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Les données du foyer sont enregistrées en ligne avec ta clé : chaque membre qui la saisit voit et modifie les mêmes comptes.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiere = auto && !E.recurrentes.length;
    const pied = premiere
      ? '<button class="btn primaire" value="recurrente">Ajouter le loyer ou une facture</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'recurrente') setTimeout(() => modaleRecurrente(), 0); });
  }

  // Premier lancement : le guide d'abord, puis (sur téléphone) la fenêtre « Comme une application ».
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
  // Explique comment enregistrer le template comme une application sur téléphone ou tablette.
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
      <p>Enregistre cet outil sur ton écran d'accueil : il s'ouvre ensuite d'un geste, en plein écran, comme une application, sans rien télécharger dans un magasin d'applications.</p>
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

  // ---------- Toast et annulation ----------
  let minuterieToast = null;
  function toast(texte, action) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(texte)}</span>${action ? `<button type="button">${esc(action.libelle)}</button>` : ''}`;
    el.hidden = false;
    if (action) el.querySelector('button').onclick = () => { el.hidden = true; action.faire(); };
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => { el.hidden = true; }, action ? 7000 : 4500);
  }

  // Photographie l'état avant une action ; « Annuler » le rétablit. Les éléments ainsi restaurés
  // reçoivent une date de modification récente pour l'emporter sur leur suppression.
  function annulable(faire) {
    annulation = structuredClone(E);
    faire();
  }
  function annuler() {
    if (!annulation) return;
    const avant = annulation;
    annulation = null;
    const t = maintenant();
    for (const cle of ['membres', 'categories', 'depenses', 'recurrentes', 'virements', 'versements', 'alimentations']) {
      const actuels = new Map(E[cle].map((x) => [x.id, x]));
      avant[cle].forEach((x) => { const y = actuels.get(x.id); if (!y || JSON.stringify(x) !== JSON.stringify(y)) { x.modifLe = t; delete avant.supprimes[x.id]; } });
    }
    E = avant;
    sauver(); rendre();
    toast('Action annulée.');
  }

  // ---------- Actions ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'demo': ouvrirDemo(); break;
      case 'demo-reinit': if (confirm('Effacer les données de démo et repartir de l\'exemple ?')) { stock.suppr(CLE_DEMO); E = normaliser(modeCompte() ? donneesDemoCompte() : donneesDemo()); E.tutorielVu = true; cache(); rendre(); } break;
      case 'demo-compte': case 'demo-avances': if (modale().open) modale().close(); moisVue = null; vue = action === 'demo-compte' ? 'compte' : 'soldes'; history.replaceState(null, '', `#${vue}`); ouvrirDemo(true, action === 'demo-compte' ? 'compte' : 'avances'); break;
      case 'deconnexion': if (modale().open) modale().close(); deconnecter(); break;
      case 'modele': choisirModele(id); ecranAccueil(); break;
      case 'accueil-suivant': if (!accueil.membres.length) choisirModele(accueil.modele); accueil.etape = 2; ecranAccueil(); window.scrollTo({ top: 0 }); break;
      case 'accueil-retour': accueil.etape = 1; ecranAccueil(); break;
      case 'accueil-ajouter': if (accueil.membres.length < MAX_MEMBRES) accueil.membres.push({ nom: '', place: `Personne ${accueil.membres.length + 1}`, revenu: '' }); ecranAccueil(); $(`[name="nom-${accueil.membres.length - 1}"]`)?.focus(); break;
      case 'accueil-retirer': accueil.membres.splice(Number(el.dataset.i), 1); ecranAccueil(); break;
      case 'accueil-fin': terminerAccueil(); break;
      case 'vue': if (modale().open) modale().close(); changerVue(el.dataset.vue); break;
      case 'reglages': modaleReglages(); break;
      case 'ecran-accueil': modaleEcranAccueil(); break;
      case 'tutoriel': modaleTutoriel(); break;
      case 'installer': installer(); break;
      case 'exporter': exporter(); break;
      case 'fermer': modale().close(); break;
      case 'depense-nouvelle': modaleDepense(); break;
      case 'depense-modifier': modaleDepense(id); break;
      case 'recurrente-nouvelle': modaleRecurrente(); break;
      case 'recurrente-modifier': modaleRecurrente(id); break;
      case 'virement-nouveau': modaleVirement(); break;
      case 'virement-fait': {
        const v = R.equilibrer(soldesActuels())[Number(el.dataset.i)];
        if (!v) break;
        annulable(() => E.virements.push({ id: uid(), date: auj(), de: v.de, a: v.a, montant: v.montant, note: 'Équilibrage', modifLe: maintenant() }));
        sauver(); rendre(); toast(`${nom(v.de)} → ${nom(v.a)} : ${eur(v.montant)} enregistré.`, { libelle: 'Annuler', faire: annuler });
        break;
      }
      case 'virement-suppr': { const v = E.virements.find((x) => x.id === id); if (!v) break; annulable(() => supprimer('virements', id)); sauver(); rendre(); toast(`Virement de ${eur(v.montant)} supprimé.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'membre-nouveau': modaleMembre(); break;
      case 'membre-modifier': modaleMembre(id); break;
      case 'categorie-nouvelle': modaleCategorie(); break;
      case 'categorie-modifier': modaleCategorie(id); break;
      case 'mois-prec': moisVue = R.ajoutMois(moisVue || moisCourant(), -1); rendre(); break;
      case 'periode-annee': modeBilan = 'annee'; anneeVue = Number((moisVue || moisCourant()).slice(0, 4)); rendre(); break;
      case 'periode-mois': modeBilan = 'mois'; rendre(); break;
      case 'annee-prec': anneeVue--; rendre(); break;
      case 'annee-suiv': anneeVue++; rendre(); break;
      case 'mois-selectionner': moisVue = el.dataset.mois; modeBilan = 'mois'; rendre(); break;
      case 'annee-ajouter': {
        const m = `${anneeVue}-01`, a = assurerAlimentation(m);
        const lignes = [...(a.depensesPrevues || [])];
        if (!lignes.length && a.courantes > 0) lignes.push({ id: uid(), budgetId: uid(), libelle: 'Budget courant', categorie: categoriePrevision({}), montant: a.courantes });
        const idLigne = uid();
        lignes.push({ id: idLigne, budgetId: idLigne, libelle: '', categorie: id, montant: 0 });
        a.depensesPrevues = lignes; a.courantes = lignes.reduce((s, x) => s + (Number.isInteger(x.montant) ? x.montant : 0), 0); a.modifLe = maintenant();
        sauver(); rendre(); break;
      }
      case 'mois-suiv': {
        // L'onglet Compte peut préparer le mois prochain ; le bilan s'arrête au mois en cours.
        const limite = vue === 'compte' ? R.ajoutMois(moisCourant(), 1) : moisCourant();
        moisVue = R.ajoutMois(moisVue || moisCourant(), 1); if (moisVue > limite) moisVue = limite; rendre(); break;
      }
      case 'versement-nouveau': modaleVersement(); break;
      case 'versement-fait': {
        const m = moisVue || moisCourant();
        const c = calculCompte(m);
        const montant = c.reste[id];
        if (!montant) break;
        annulable(() => E.versements.push({ id: uid(), date: auj(), mois: m, de: id, montant, note: '', modifLe: maintenant() }));
        sauver(); rendre(); toast(`${nom(id)} → compte commun : ${eur(montant)} enregistré.`, { libelle: 'Annuler', faire: annuler });
        break;
      }
      case 'versement-suppr': { const v = E.versements.find((x) => x.id === id); if (!v) break; annulable(() => supprimer('versements', id)); sauver(); rendre(); toast(`Versement de ${eur(v.montant)} supprimé.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'cle-modifier': modaleCle(); break;
      case 'solde-estime': { const f = $('#form-alim'); if (!f) break; f.elements.solde.value = versSaisie(Number(el.dataset.montant)); majAlimentation(f); break; }
      case 'prevision-ajouter': {
        const m = moisVue || moisCourant();
        let a = alim(m);
        if (!a) { a = { id: idAlim(m), mois: m, courantes: 0, autres: 0, solde: null, depensesPrevues: [], modifLe: maintenant() }; E.alimentations.push(a); }
        const lignes = [...(a.depensesPrevues || [])];
        if (!lignes.length && a.courantes > 0) lignes.push({ id: uid(), budgetId: uid(), libelle: 'Budget courant', categorie: categoriePrevision({}), montant: a.courantes });
        const idLigne = uid();
        a.depensesPrevues = [...lignes, { id: idLigne, budgetId: idLigne, libelle: '', categorie: E.categories[0]?.id || 'divers', montant: 0 }];
        sauver(); rendre(); break;
      }
      case 'prevision-supprimer': {
        const m = moisVue || moisCourant(), a = alim(m); if (!a) break;
        a.depensesPrevues = (a.depensesPrevues || []).filter((x) => x.id !== id);
        a.courantes = a.depensesPrevues.reduce((s, x) => s + (Number.isInteger(x.montant) ? x.montant : 0), 0);
        a.modifLe = maintenant(); sauver(); rendre(); break;
      }
      case 'prevision-copier': {
        const m = moisVue || moisCourant(), p = alim(R.ajoutMois(m, -1)); if (!p) break;
        const source = Array.isArray(p.depensesPrevues) && p.depensesPrevues.length
          ? p.depensesPrevues.map((x) => ({ id: uid(), budgetId: x.budgetId || clePrevision(x), libelle: x.libelle, categorie: categoriePrevision(x), montant: x.montant }))
          : p.courantes ? [{ id: uid(), budgetId: uid(), libelle: 'Budget courant', categorie: categoriePrevision({}), montant: p.courantes }] : [];
        if (!source.length) { toast('Aucune prévision à récupérer du mois précédent.'); break; }
        const a = alim(m);
        if ((a?.depensesPrevues?.length || a?.courantes > 0) && !confirm('Remplacer les prévisions de ce mois par celles du mois précédent ?')) break;
        if (a) { a.depensesPrevues = source; a.courantes = source.reduce((s, x) => s + x.montant, 0); a.modifLe = maintenant(); }
        else E.alimentations.push({ id: idAlim(m), mois: m, courantes: source.reduce((s, x) => s + x.montant, 0), autres: 0, solde: null, depensesPrevues: source, modifLe: maintenant() });
        sauver(); rendre(); toast(`Prévisions de ${nomMois(R.ajoutMois(m, -1))} récupérées.`); break;
      }
      case 'copier-cle': navigator.clipboard?.writeText(session.code || '').then(() => toast('Code copié : envoie-le seulement aux membres du foyer.'), () => toast(`Code de partage : ${session.code}`)); break;
      default: break;
    }
  });

  document.addEventListener('change', (e) => {
    const champAnnuel = e.target.closest('[data-annuel-revenus], [data-annuel-charges], [data-prevision-libelle], [data-prevision-montant]');
    if (champAnnuel) {
      const input = champAnnuel, m = input.dataset.mois || `${anneeVue}-01`, erreur = $('#erreur-annuelle');
      let a = alim(m);
      const focusName = input.name;
      if (erreur) erreur.textContent = '';
      if (input.hasAttribute('data-annuel-revenus') || input.hasAttribute('data-annuel-charges')) {
        const texte = input.value.trim(), valeur = texte ? R.versCentimes(texte) : null;
        if (texte && valeur === null) { if (erreur) erreur.textContent = 'Montant illisible : écris par exemple 2 450,00.'; return; }
        if (valeur !== null && valeur < 0) { if (erreur) erreur.textContent = 'Le salaire ou la charge ne peut pas être négatif.'; return; }
        a ||= assurerAlimentation(m);
        const cible = input.hasAttribute('data-annuel-revenus') ? 'revenus' : 'chargesPerso';
        a[cible] ||= {};
        if (valeur === null) delete a[cible][input.dataset.membre]; else a[cible][input.dataset.membre] = valeur;
      } else {
        const categorie = input.dataset.previsionCategorie, cle = input.dataset.previsionCle;
        const budgetId = input.dataset.previsionBudgetid || cle;
        const libelle = input.hasAttribute('data-prevision-libelle') ? input.value.trim().slice(0, 80) : input.dataset.previsionLibelleVal;
        if (input.hasAttribute('data-prevision-libelle') && !libelle) { if (erreur) erreur.textContent = 'Indique le libellé de la dépense avant de saisir ses montants.'; return; }
        const moisAnnee = Array.from({ length: 12 }, (_, i) => `${anneeVue}-${deux(i + 1)}`);
        if (input.hasAttribute('data-prevision-libelle')) {
          for (const mois of moisAnnee) {
            const moisAlim = alim(mois); if (!moisAlim?.depensesPrevues) continue;
            for (const x of moisAlim.depensesPrevues) if (x.budgetId === budgetId || clePrevision(x) === cle) { x.budgetId = budgetId; x.libelle = libelle; x.categorie = categorie; x.modifLe = maintenant(); }
          }
        } else {
          const texte = input.value.trim(), montant = texte ? R.versCentimes(texte) : null;
          if (texte && montant === null) { if (erreur) erreur.textContent = 'Montant illisible : écris par exemple 45,90.'; return; }
          if (texte && !String(libelle || '').trim()) { if (erreur) erreur.textContent = 'Indique le libellé de la dépense avant de saisir ses montants.'; return; }
          if (montant !== null && montant < 0) { if (erreur) erreur.textContent = 'Une prévision ne peut pas être négative.'; return; }
          const moisAlim = assurerAlimentation(m); a = moisAlim;
          let lignes = Array.isArray(moisAlim.depensesPrevues) ? moisAlim.depensesPrevues : [];
          if (!lignes.length && moisAlim.courantes > 0) lignes = [{ id: uid(), budgetId: `ancien-${m}`, libelle: 'Budget courant', categorie: categoriePrevision({}), montant: moisAlim.courantes }];
          const index = lignes.findIndex((x) => x.budgetId === budgetId || clePrevision(x) === cle);
          if (montant === null) { if (index >= 0) lignes.splice(index, 1); }
          else if (index >= 0) Object.assign(lignes[index], { budgetId, categorie, libelle, montant });
          else lignes.push({ id: uid(), budgetId, categorie, libelle, montant });
          moisAlim.depensesPrevues = lignes;
          moisAlim.courantes = lignes.reduce((s, x) => s + (Number.isInteger(x.montant) ? x.montant : 0), 0);
        }
      }
      if (a) a.modifLe = maintenant(); sauver(); rendre();
      const champ = [...document.querySelectorAll('[name]')].find((x) => x.name === focusName); champ?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('#form-alim')) { majAlimentation(e.target.closest('#form-alim'), !e.target.name.startsWith('libelle-')); return; }
    if (e.target.closest('#filtres')) {
      const f = new FormData($('#filtres'));
      filtres = { mois: f.get('mois'), payeur: f.get('payeur'), categorie: f.get('categorie') };
      rendre();
    }
  });

  // Fermer la modale en cliquant sur le fond.
  document.addEventListener('click', (e) => { if (e.target === modale()) modale().close(); });

  window.addEventListener('online', () => { if (etatSync === 'horsligne' || etatSync === 'attente') envoyer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !E) return;
    rafraichir();
    if (generer()) { sauver(); if (!modale().open) rendre(); }
  });
  // Relève toutes les 30 s quand l'onglet est visible : les ajouts du reste du foyer arrivent seuls.
  setInterval(() => { if (document.visibilityState === 'visible' && E && etatSync === 'ok') rafraichir(); }, 30000);
  window.addEventListener('beforeunload', (e) => { if (etatSync === 'attente' || etatSync === 'envoi') { envoyer(); e.preventDefault(); } });

  // ---------- Démarrage ----------
  async function init() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    const code = stock.lire(CLE_CODE);
    const demandeDemo = new URLSearchParams(location.search).get('demo');
    // L'adresse n'est nettoyée qu'après l'ouverture de la démo, qui lit `&reinit`.
    const nettoyer = () => { if (demandeDemo !== null) history.replaceState(null, '', location.pathname + location.hash); };
    if (demandeDemo !== null && !code) { ouvrirDemo(false, demandeDemo === 'compte' ? 'compte' : null); return nettoyer(); }
    if (code === CODE_DEMO) { ouvrirDemo(true, demandeDemo === 'compte' ? 'compte' : null); return nettoyer(); }
    nettoyer();
    if (!code) return ecranConnexion();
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
      // Hors ligne : on reprend la dernière version gardée sur l'appareil.
      const c = stock.lire(CLE_CACHE);
      if (c && c.code === code && c.etat && c.jeton) {
        E = normaliser(c.etat); session.base = c.base; session.jeton = c.jeton;
        generer();
        demarrer(); majSync(c.nonEnvoye ? 'attente' : 'horsligne');
        if (c.nonEnvoye) majSync('horsligne');
      } else ecranConnexion('Pas de connexion internet. Réessaie une fois en ligne.');
    }
  }

  // Exposé pour les tests automatisés uniquement (aucune donnée sensible).
  window.__budget = { etat: () => E, regles: R };
  init();
})();
