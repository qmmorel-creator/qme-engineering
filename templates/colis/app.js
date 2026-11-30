// Suivi des colis QME : colis reçus et envoyés, points relais et dates limites de retrait, carte des colis,
// délais par transporteur et par relais, données synchronisées par clé de licence.
// Aucun suivi automatique : le numéro ouvre la page publique du transporteur. Adresses : API Adresse de l'État.
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.PQT;
  const API = '/api/templates';
  const PRODUIT = 'PQT';
  const CLE_CODE = 'qme-pqt-code';
  const CLE_CACHE = 'qme-pqt-cache';
  const CLE_DEMO = 'qme-pqt-demo';
  const CLE_VUE_CARTE = 'qme-pqt-carte';
  const CODE_DEMO = 'DEMO';
  const CLE_ACCUEIL = 'qme-pqt-ecran-accueil';
  // API Adresse (Base Adresse Nationale), servie par la Géoplateforme de l'IGN depuis 2025 ; l'ancienne adresse
  // api-adresse.data.gouv.fr reste en secours. Gratuite, sans clé, France uniquement.
  const API_ADRESSE = ['https://data.geopf.fr/geocodage/search', 'https://api-adresse.data.gouv.fr/search/'];
  const TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>';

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
  const maintenant = () => R.instant(new Date());
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => R.versDate(s).toLocaleDateString('fr-FR', o);
  const fmtInstant = (s) => `${fmt(s, { weekday: 'short', day: 'numeric', month: 'short' })} à ${s.slice(11, 13)} h ${s.slice(14, 16)}`;
  const euros = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const jours = (n) => `${String(n).replace('.', ',')} j`;
  const MQ_TEL = matchMedia('(max-width: 720px)');
  const estTel = () => MQ_TEL.matches;
  const teinte = (id) => B.couleurs.find((c) => c.id === id) || B.couleurs[0];
  const colis = (id) => E.colis.find((c) => c.id === id);
  const transporteur = (id) => E.transporteurs.find((t) => t.id === id);
  const styleStatut = (s) => { const c = teinte(s?.couleur); return `--c:${c.hex};--p:${c.teinte};--t:${c.texte}`; };
  const SENS_NOM = { recu: 'Reçu', envoye: 'Envoyé' };

  // ---------- État ----------
  let E = null;
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true };
  let vue = 'colis';
  let annulation = null;
  // Préférences d'affichage propres à cet appareil (jamais enregistrées dans les données).
  const affichage = Object.assign({ mode: 'liste', liste: 'tous', carte: 'tous', calendrier: 'tous', masquerClos: false, recherche: '' }, stock.lire(CLE_VUE_CARTE) || {});
  const garderAffichage = () => stock.ecrire(CLE_VUE_CARTE, { mode: affichage.mode, liste: affichage.liste, carte: affichage.carte, calendrier: affichage.calendrier, masquerClos: affichage.masquerClos });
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
        toast('Un autre appareil a modifié ton suivi entre-temps : sa version est affichée. Refais ta dernière action si elle manque.');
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
  // Code interne (PQT-…, ou celui d'un autre template, refusé ensuite avec un message clair) :
  // 3 lettres dont au moins une hors de A–F, ce qu'une clé Gumroad hexadécimale ne peut pas être.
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
    // Clé d'un autre template : ne jamais écrire nos données dans son espace.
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
    detruireCartes();
    document.body.classList.remove('app');
    ecranConnexion(message);
  }

  // ---------- Données de démonstration ----------
  // Personne fictive à Lyon : achats et ventes entre particuliers, trois points relais du quartier (dont un qui
  // garde deux colis), un casier, des envois vers Bordeaux, Paris, Marseille et Lille. Dates relatives à aujourd'hui,
  // historiques datés pour les statistiques, deux retraits à faire d'urgence.
  function donneesDemo() {
    const t = auj();
    const L = {
      croixRousse: { libelle: '102 Boulevard de la Croix-Rousse 69004 Lyon', ville: 'Lyon', cp: '69004', lat: 45.77440, lon: 4.83020 },
      saintJean: { libelle: '5 Place Saint-Jean 69005 Lyon', ville: 'Lyon', cp: '69005', lat: 45.76080, lon: 4.82740 },
      jaures: { libelle: '120 Avenue Jean Jaurès 69007 Lyon', ville: 'Lyon', cp: '69007', lat: 45.74560, lon: 4.84150 },
      partDieu: { libelle: '5 Place Charles Béraudier 69003 Lyon', ville: 'Lyon', cp: '69003', lat: 45.76040, lon: 4.85960 },
      maison: { libelle: '24 Rue Paul Bert 69003 Lyon', ville: 'Lyon', cp: '69003', lat: 45.75910, lon: 4.84700 },
      bordeaux: { libelle: '62 Quai des Chartrons 33000 Bordeaux', ville: 'Bordeaux', cp: '33000', lat: 44.85410, lon: -0.57050 },
      paris: { libelle: '14 Rue de la Roquette 75011 Paris', ville: 'Paris', cp: '75011', lat: 48.85410, lon: 2.37280 },
      marseille: { libelle: '8 Rue de la République 13002 Marseille', ville: 'Marseille', cp: '13002', lat: 43.29920, lon: 5.36980 },
      lille: { libelle: '31 Rue de Béthune 59000 Lille', ville: 'Lille', cp: '59000', lat: 50.63380, lon: 3.06210 },
      villeurbanne: { libelle: '3 Avenue Henri Barbusse 69100 Villeurbanne', ville: 'Villeurbanne', cp: '69100', lat: 45.76630, lon: 4.88010 },
    };
    // Étapes : [statut, il y a n jours, heure].
    const h = (etapes) => etapes.map(([statut, n, heure = '10:00']) => ({ statut, le: `${R.ajout(t, -n)}T${heure}` }));
    const brut = [
      // Reçus
      { sens: 'recu', contenu: 'Veste en jean Levi\'s taille M', tiers: 'Vinted', plateforme: 'Vinted', montant: 18.5, typeMontant: 'paye', relais: true, reseau: 'Mondial Relais', relaisNom: 'Presse du Plateau', adresse: L.croixRousse, transporteur: 'mondial-relay', numero: '48271539', statut: 'retrait', limite: R.ajout(t, 1), historique: h([['commande', 8, '21:14'], ['livraison', 5], ['retrait', 3, '16:40']]) },
      { sens: 'recu', contenu: 'Lot de 3 romans de poche', tiers: 'Particulier', plateforme: 'Leboncoin', montant: 9, typeMontant: 'paye', relais: true, reseau: 'Mondial Relais', relaisNom: 'Presse du Plateau', adresse: L.croixRousse, transporteur: 'mondial-relay', numero: '48302217', statut: 'retrait', limite: R.ajout(t, 6), historique: h([['commande', 6, '09:02'], ['livraison', 3], ['retrait', 1, '11:25']]) },
      { sens: 'recu', contenu: 'Chaussures de trail', tiers: 'Decathlon', plateforme: 'Site du vendeur', montant: 89.99, typeMontant: 'paye', relais: true, reseau: 'La Poste', relaisNom: 'Tabac Saint-Jean', adresse: L.saintJean, transporteur: 'colissimo', numero: '6A23418867452', statut: 'retrait', limite: R.ajout(t, 2), historique: h([['commande', 7, '18:30'], ['livraison', 4], ['retrait', 2, '14:05']]) },
      { sens: 'recu', contenu: 'Coque de téléphone (retour à faire)', tiers: 'Amazon', plateforme: 'Amazon', montant: 14.9, typeMontant: 'rembourser', relais: true, reseau: 'Amazon Locker', relaisNom: 'Casier Gare Part-Dieu', adresse: L.partDieu, transporteur: 'amazon', numero: '', statut: 'livraison', limite: '', historique: h([['commande', 2, '22:41'], ['livraison', 0, '07:12']]) },
      { sens: 'recu', contenu: 'Cafetière italienne', tiers: 'Fnac', plateforme: 'Site du vendeur', montant: 34.99, typeMontant: 'paye', relais: false, adresse: L.maison, transporteur: 'chronopost', numero: 'XY482917365FR', statut: 'commande', historique: h([['commande', 1, '12:48']]) },
      { sens: 'recu', contenu: 'Robe d\'été', tiers: 'Vinted', plateforme: 'Vinted', montant: 12, typeMontant: 'paye', relais: true, reseau: 'Vinted Go', relaisNom: 'Casier Jean Jaurès', adresse: L.jaures, transporteur: 'vinted-go', numero: 'VG93018475', statut: 'termine', limite: R.ajout(t, -6), historique: h([['commande', 16], ['livraison', 14], ['retrait', 12, '13:10'], ['termine', 11, '18:20']]) },
      { sens: 'recu', contenu: 'Câble USB-C', tiers: 'Amazon', plateforme: 'Amazon', montant: 9.99, typeMontant: 'paye', relais: false, adresse: L.maison, transporteur: 'amazon', numero: '', statut: 'termine', historique: h([['commande', 20, '23:05'], ['livraison', 19], ['termine', 18, '11:40']]) },
      { sens: 'recu', contenu: 'Jeu de société d\'occasion', tiers: 'Particulier', plateforme: 'Leboncoin', montant: 15, typeMontant: 'paye', relais: true, reseau: 'Mondial Relais', relaisNom: 'Presse du Plateau', adresse: L.croixRousse, transporteur: 'mondial-relay', numero: '47715260', statut: 'termine', limite: R.ajout(t, -18), historique: h([['commande', 32], ['livraison', 29], ['retrait', 27, '15:00'], ['termine', 26, '17:45']]) },
      { sens: 'recu', contenu: 'Pantalon de randonnée', tiers: 'Zalando', plateforme: 'Site du vendeur', montant: 49.95, typeMontant: 'paye', relais: true, reseau: 'Relais Colis', relaisNom: 'Pressing Barbusse', adresse: L.villeurbanne, transporteur: 'relais-colis', numero: 'RC51838201', statut: 'termine', limite: R.ajout(t, -30), historique: h([['commande', 44], ['livraison', 41], ['retrait', 39, '10:30'], ['termine', 37, '12:10']]) },
      // Envoyés
      { sens: 'envoye', contenu: 'Sac à dos vendu', tiers: 'Acheteuse Vinted', plateforme: 'Vinted', montant: 22, typeMontant: 'rembourser', relais: true, reseau: 'Mondial Relais', relaisNom: 'Relais des Chartrons', adresse: L.bordeaux, transporteur: 'mondial-relay', numero: '48299013', statut: 'livraison', limite: '', historique: h([['preparer', 4], ['depose', 3, '08:50'], ['livraison', 1]]) },
      { sens: 'envoye', contenu: 'Cadeau d\'anniversaire de Mamie', tiers: 'Mamie Jacqueline', plateforme: '', montant: 13.15, typeMontant: 'paye', relais: false, adresse: L.marseille, transporteur: 'colissimo', numero: '6A23511094387', statut: 'depose', historique: h([['preparer', 2], ['depose', 0, '09:15']]) },
      { sens: 'envoye', contenu: 'Console rétro vendue', tiers: 'Acheteur Leboncoin', plateforme: 'Leboncoin', montant: 65, typeMontant: 'rembourser', relais: true, reseau: 'Mondial Relais', relaisNom: 'Presse du Plateau', adresse: L.croixRousse, transporteur: 'mondial-relay', numero: '', statut: 'preparer', historique: h([['preparer', 0, '08:05']]) },
      { sens: 'envoye', contenu: 'Livres de cours vendus', tiers: 'Acheteuse Vinted', plateforme: 'Vinted', montant: 24, typeMontant: 'rembourser', relais: true, reseau: 'Vinted Go', relaisNom: 'Casier Béthune', adresse: L.lille, transporteur: 'vinted-go', numero: 'VG92844120', statut: 'livre', historique: h([['preparer', 15], ['depose', 14, '17:30'], ['livraison', 13], ['livre', 11, '16:00']]) },
      { sens: 'envoye', contenu: 'Retour d\'une taille trop petite', tiers: 'Zalando', plateforme: 'Site du vendeur', montant: 49.95, typeMontant: 'rembourser', relais: false, adresse: L.paris, transporteur: 'colissimo', numero: '6A23109977314', statut: 'livre', historique: h([['preparer', 25], ['depose', 24, '12:20'], ['livraison', 23], ['livre', 21, '10:00']]) },
    ];
    // Livraison estimée (jours relatifs à aujourd'hui), dans l'ordre de `brut` : deux retards (coque et sac à dos).
    const estimees = [-3, -1, -2, -1, 3, -14, -18, -29, -41, -2, 2, 6, -11, -21];
    brut.forEach((c, i) => { c.livraison = R.ajout(t, estimees[i]); });
    const e = R.normaliserEtat({ prenom: 'Camille', tutorielVu: false, colis: brut.map((c) => ({ ...c, creeLe: c.historique[0].le.slice(0, 10) })) }, t, B);
    e.tutorielVu = false;
    return e;
  }

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;

  function ecranConnexion(message = '') {
    document.title = 'Suivi des colis · QME';
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        <svg class="formes" viewBox="0 0 560 200" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <rect x="20" y="60" width="120" height="120" fill="#1D4E89"/>
          <path d="M20 60 h120 v30 h-120Z" fill="#141414" opacity=".25"/>
          <path d="M210 150 C 260 40, 330 190, 390 80" fill="none" stroke="#2E5A88" stroke-width="4" stroke-dasharray="8 8"/>
          <path d="M440 20 C 400 20, 372 50, 372 86 C 372 134, 440 190, 440 190 C 440 190, 508 134, 508 86 C 508 50, 480 20, 440 20Z" fill="#D9302A"/>
          <circle cx="440" cy="86" r="26" fill="#F0EDE6"/>
          <circle cx="210" cy="150" r="16" fill="#F5B400"/>
        </svg>
        <div class="accroche">
          <p class="surtitre">Suivi des colis · reçus et envoyés</p>
          <h1>Plus aucun colis oublié au relais.</h1>
          <p>Note chaque colis en quelques secondes, vois où il t'attend sur la carte, et sois prévenu deux jours avant que le point relais ne le renvoie.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre ton suivi</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après ton achat. Ton suivi est enregistré en ligne et te suit sur tous tes appareils.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir mon suivi</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec des données d'exemple</button>
        <p class="mention">Pas encore de suivi ? <a href="/templates/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans ton e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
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
        bouton.disabled = false; bouton.textContent = 'Ouvrir mon suivi'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  function ecranAccueil() {
    $('#racine').innerHTML = `<div class="accueil">
      <div class="accueil-tete"><span class="marque">${MARQUE}</span></div>
      <p class="surtitre">Bienvenue</p>
      <h1>On prépare ton suivi.</h1>
      <p class="intro">Coche les réseaux de points relais que tu utilises : ce sont eux qui te seront proposés dans la liste déroulante. Tout reste modifiable dans les réglages, comme les statuts et la liste de tes expéditeurs.</p>
      <label class="champ" style="max-width:360px">Ton prénom <small>Facultatif, pour personnaliser l'accueil.</small>
        <input id="prenom" autocomplete="given-name" maxlength="40">
      </label>
      <fieldset class="choix-reseaux"><legend>Réseaux de points relais</legend>
        ${B.reseaux.map((r) => `<label class="case"><input type="checkbox" name="reseau" value="${esc(r)}" checked> ${esc(r)}</label>`).join('')}
      </fieldset>
      <div class="accueil-pied"><button class="btn primaire" data-action="accueil-fin">Créer mon suivi</button></div>
    </div>`;
  }

  function terminerAccueil() {
    const choisis = [...document.querySelectorAll('input[name=reseau]:checked')].map((i) => i.value);
    E = etatVide();
    E.prenom = String($('#prenom')?.value || '').trim().slice(0, 40);
    if (choisis.length) E.reseaux = choisis;
    vue = 'colis';
    sauver();
    demarrer();
    toast('Ton suivi est prêt. Ajoute ton premier colis.');
  }

  // ---------- Rendu : application ----------
  const MARQUEUR = (forme, couleur) => `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">${{ rond: `<circle cx="5" cy="5" r="5" fill="${couleur}"/>`, carre: `<rect width="10" height="10" fill="${couleur}"/>`, quart: `<path d="M0 10V0a10 10 0 0 1 10 10Z" fill="${couleur}"/>`, triangle: `<path d="M5 0 10 10H0Z" fill="${couleur}"/>`, losange: `<path d="M5 0 10 5 5 10 0 5Z" fill="${couleur}"/>` }[forme]}</svg>`;
  const ICONES = {
    colis: MARQUEUR('rond', 'var(--rouge)'),
    carte: MARQUEUR('quart', 'var(--bleu)'),
    calendrier: MARQUEUR('losange', '#7A5A8C'),
    stats: MARQUEUR('carre', 'var(--vert)'),
    reglages: MARQUEUR('triangle', 'var(--jaune)'),
    regler: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    haut: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>',
    bas: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    suppr: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    gauche: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    droite: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
    lien: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  };
  const ONGLETS = [['colis', 'Colis'], ['carte', 'Carte'], ['calendrier', 'Calendrier'], ['stats', 'Statistiques'], ['reglages', 'Réglages']];

  // Formes des épingles : goutte = colis reçu, carré à pointe = colis envoyé, rond = les deux au même endroit.
  function svgForme(forme, couleur, nombre = 0, taille = 1) {
    const n = nombre > 1 ? `<text x="12" y="${forme === 'carre' ? 15.5 : 15}" text-anchor="middle" font-size="10" font-weight="700" fill="#24221F">${nombre}</text>` : '';
    const w = Math.round(24 * taille), hgt = Math.round(32 * taille);
    if (forme === 'carre') return `<svg viewBox="0 0 24 32" width="${w}" height="${hgt}" aria-hidden="true"><path d="M2 2h20v20h-7l-3 7-3-7H2Z" fill="${couleur}" stroke="#FBF7F1" stroke-width="1.5" stroke-linejoin="round"/><rect x="6.5" y="6.5" width="11" height="11" fill="#FBF7F1"/>${n}</svg>`;
    if (forme === 'mixte') return `<svg viewBox="0 0 24 32" width="${w}" height="${hgt}" aria-hidden="true"><path d="M12 1C5.9 1 1 5.9 1 12c0 5.3 3.7 9.7 8.7 10.8L12 30l2.3-7.2C19.3 21.7 23 17.3 23 12 23 5.9 18.1 1 12 1Z" fill="${couleur}" stroke="#FBF7F1" stroke-width="1.5"/><path d="M12 1v22" stroke="#FBF7F1" stroke-width="1.2"/><circle cx="12" cy="12" r="6" fill="#FBF7F1"/>${n}</svg>`;
    return `<svg viewBox="0 0 24 32" width="${w}" height="${hgt}" aria-hidden="true"><path d="M12 1C5.9 1 1 5.7 1 11.6 1 19.6 12 31 12 31s11-11.4 11-19.4C23 5.7 18.1 1 12 1Z" fill="${couleur}" stroke="#FBF7F1" stroke-width="1.5"/><circle cx="12" cy="11.5" r="6" fill="#FBF7F1"/>${n}</svg>`;
  }
  const formeColis = (c) => (c.sens === 'envoye' ? 'carre' : 'goutte');

  function demarrer() {
    document.body.classList.add('app');
    const depuisUrl = location.hash.slice(1);
    if (ONGLETS.some(([id]) => id === depuisUrl)) vue = depuisUrl;
    $('#racine').innerHTML = `
      ${session.demo ? '<div class="bandeau-demo"><div><b>Mode démo</b><span>Données d\'exemple, gardées sur cet appareil uniquement.</span><button data-action="demo-reinit">Recommencer la démo</button><button data-action="deconnexion">J\'ai un code d\'accès</button></div></div>' : ''}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Suivi<br>des colis</span>
        <nav class="onglets" aria-label="Sections">${ONGLETS.map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${nom}</span></button>`).join('')}</nav>
        <span class="sync" data-etat="ok" role="status"><i></i><b>Enregistré</b></span>
        <button class="btn-icone" data-action="tutoriel" aria-label="Comment ça marche" title="Comment ça marche">${ICONES.aide}</button>
        <button class="btn-icone" data-action="reglages" aria-label="Compte et sauvegarde" title="Compte et sauvegarde">${ICONES.regler}</button>
      </div></header>
      <main class="vue" id="vue" tabindex="-1"></main>`;
    majSync(session.demo ? 'demo' : (stock.lire(CLE_CACHE)?.nonEnvoye ? 'attente' : 'ok'));
    rendre();
    premiersPas();
  }

  function rendre() {
    if (!E || !$('#vue')) return;
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const titres = { colis: 'Colis', carte: 'Carte', calendrier: 'Calendrier', stats: 'Statistiques', reglages: 'Réglages' };
    document.title = `${titres[vue]} · Suivi des colis`;
    detruireCartes();
    $('#vue').className = `vue vue-${vue}`;
    $('#vue').innerHTML = { colis: vueColis, carte: vueCarte, calendrier: vueCalendrier, stats: vueStats, reglages: vueReglages }[vue]();
    if (vue === 'carte') monterCarte();
    if (vue === 'reglages') brancherReglages();
    if (vue === 'colis') { brancherRecherche(); brancherKanban(); }
  }

  function changerVue(v) {
    vue = v;
    history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" class="forme-vide"><rect x="0" y="40" width="56" height="56" fill="var(--bleu)" opacity=".18"/><circle cx="62" cy="34" r="34" fill="var(--jaune)" opacity=".28"/><path d="M56 96 96 96 96 56Z" fill="var(--rouge)" opacity=".22"/></svg>';
  const filtreSens = (nom, valeur, choix) => `<div class="segments" role="group" aria-label="${nom}">${[['recu', 'Reçus'], ['envoye', 'Envoyés'], ['tous', 'Les deux']].map(([v, l]) => `<button type="button" class="segment" data-action="${valeur}" data-valeur="${v}" aria-pressed="${choix === v}">${v !== 'tous' ? svgForme(v === 'recu' ? 'goutte' : 'carre', 'var(--encre)', 0, 0.5) : ''}${l}</button>`).join('')}</div>`;
  const pastilleStatut = (c) => { const s = R.statutDe(E, c); return `<span class="statut" style="${styleStatut(s)}"><i></i>${esc(s?.nom || '')}</span>`; };

  // ---------- Colis (liste) ----------
  function vueColis() {
    const t = auj();
    const alertes = R.trier(E, E.colis.filter((c) => { const a = R.alerteRetrait(E, c, t, B.alerteJours); return a && a.niveau !== 'ok'; }), t);
    const tot = R.totaux(E);
    const bonjour = E.prenom ? `Bonjour ${esc(E.prenom)}` : 'Tes colis';
    if (!E.colis.length) {
      return `<div class="vue-tete"><div><h1>${bonjour}</h1><p>Aucun colis pour l'instant.</p></div></div>
        <div class="vide-etat">${FORME_VIDE}<div><h3>Ton premier colis</h3><p>Note un colis que tu attends ou que tu envoies : son point relais, son numéro de suivi, sa date limite de retrait. Il apparaîtra aussi sur la carte.</p>
        <div class="actions"><button class="btn primaire" data-action="nouveau" data-sens="recu">Je reçois un colis</button><button class="btn" data-action="nouveau" data-sens="envoye">J'envoie un colis</button></div></div></div>`;
    }
    return `
      <div class="vue-tete"><div><h1>${bonjour}</h1><p>${pluriel(tot.enCours, 'colis en cours', 'colis en cours')} · ${pluriel(E.colis.filter((c) => c.sens === 'recu').length, 'reçu')} · ${pluriel(E.colis.filter((c) => c.sens === 'envoye').length, 'envoyé')}</p></div>
        <div class="actions"><button class="btn primaire" data-action="nouveau" data-sens="recu">Je reçois un colis</button><button class="btn" data-action="nouveau" data-sens="envoye">J'envoie un colis</button></div></div>
      ${alertes.length ? `<section class="alertes" aria-label="Retraits à faire"><h2>${alertes.length > 1 ? `${alertes.length} colis à retirer vite` : 'Un colis à retirer vite'}</h2><ul>${alertes.map((c) => { const a = R.alerteRetrait(E, c, t, B.alerteJours); return `<li class="alerte-ligne ${a.niveau}"><b class="rebours">${a.jours < 0 ? 'Dépassée' : a.jours === 0 ? 'Aujourd\'hui' : `J-${a.jours}`}</b><span><b>${esc(c.contenu || 'Colis')}</b> · ${esc(c.relaisNom || c.reseau)} · ${esc(R.compteRebours(a.jours))} (${fmt(c.limite, { weekday: 'long', day: 'numeric', month: 'long' })})</span><button class="btn petit" data-action="voir-lieu" data-id="${c.id}">Voir sur la carte</button></li>`; }).join('')}</ul></section>` : ''}
      <div class="outils-liste">
        <div class="segments" role="group" aria-label="Affichage des colis">${[['liste', 'Liste'], ['kanban', 'Kanban']].map(([v, l]) => `<button type="button" class="segment" data-action="filtre-mode" data-valeur="${v}" aria-pressed="${affichage.mode === v}">${l}</button>`).join('')}</div>
        ${filtreSens('Sens des colis affichés', 'filtre-liste', affichage.liste)}
        <label class="champ recherche"><span class="sr-only">Rechercher un colis</span><input type="search" id="recherche" placeholder="Rechercher : contenu, relais, numéro…" value="${esc(affichage.recherche)}"></label>
        <label class="case"><input type="checkbox" data-action="filtre-clos" ${affichage.masquerClos ? 'checked' : ''}> Masquer les colis terminés ou livrés</label>
      </div>
      <div id="zone-colis">${contenuColis()}</div>`;
  }

  // Colis filtrés par sens et recherche ; `avecClos` garde les colis clos (le Kanban les replie dans sa colonne).
  function colisFiltres(avecClos = false) {
    const q = R.cleNom(affichage.recherche);
    return R.colisVisibles(E, affichage.liste, affichage.masquerClos && !avecClos).filter((c) => !q || R.cleNom([c.contenu, c.tiers, c.plateforme, c.relaisNom, c.adresse.libelle, c.numero].join(' ')).includes(q));
  }
  function contenuColis() {
    if (affichage.mode === 'kanban') return vueKanban();
    const liste = R.trier(E, colisFiltres(), auj());
    return `<ul class="liste-colis" id="liste-colis">${liste.length ? liste.map(carteColis).join('') : '<li class="vide-liste">Aucun colis ne correspond à ces filtres.</li>'}</ul>`;
  }

  // ---------- Kanban ----------
  // Une colonne par statut ; en « Les deux », un couloir Reçus et un couloir Envoyés, colonnes alignées par rang.
  // Glisser une carte dans une autre colonne du même couloir change son statut ; « Déplacer vers… » fait de même au
  // clavier et sur téléphone. « Masquer les terminés » replie la dernière colonne (son compteur reste visible).
  function vueKanban() {
    const t = auj();
    const tous = colisFiltres(true);
    const sens = affichage.liste === 'tous' ? ['recu', 'envoye'] : [affichage.liste];
    const nbCol = Math.max(...sens.map((x) => R.statutsDe(E, x).length));
    return `<div class="kanban" style="--nb:${nbCol}">${sens.map((x) => `
      <section class="couloir" aria-label="${x === 'recu' ? 'Colis reçus' : 'Colis envoyés'}">
        ${sens.length > 1 ? `<h2 class="couloir-titre">${svgForme(x === 'recu' ? 'goutte' : 'carre', 'var(--encre)', 0, 0.6)} ${x === 'recu' ? 'Reçus' : 'Envoyés'}</h2>` : ''}
        <div class="colonnes">${R.colonnesKanban(E, x, tous).map((col) => {
          const replie = col.final && affichage.masquerClos;
          return `<section class="colonne ${replie ? 'repliee' : ''}" style="${styleStatut(col.statut)}" data-sens="${x}" data-statut="${col.statut.id}" aria-label="${esc(col.statut.nom)} : ${pluriel(col.colis.length, 'colis', 'colis')}">
            <h3 class="colonne-tete"><span class="statut" style="${styleStatut(col.statut)}"><i></i>${esc(col.statut.nom)}</span><b class="compteur-col">${col.colis.length}</b></h3>
            ${replie ? `<button type="button" class="btn petit lien" data-action="filtre-clos-afficher">Afficher</button>` : `<ul class="cartes-kanban">${col.colis.map((c) => carteKanban(c, t)).join('') || '<li class="vide-col">Aucun colis</li>'}</ul>`}
          </section>`;
        }).join('')}</div>
      </section>`).join('')}</div>`;
  }

  function carteKanban(c, t) {
    const retard = R.retardLivraison(E, c, t);
    const a = R.alerteRetrait(E, c, t, B.alerteJours);
    const lieu = c.relais ? (c.relaisNom || c.reseau) : (c.adresse.ville || c.adresse.libelle || '');
    return `<li class="carte-kanban" draggable="true" data-id="${c.id}" style="${styleStatut(R.statutDe(E, c))}">
      <div class="ck-tete">${svgForme(formeColis(c), teinte(R.statutDe(E, c)?.couleur).hex, 0, 0.55)}<button type="button" class="lien-colis" data-action="detail-colis" data-id="${c.id}">${esc(c.contenu || 'Colis')}</button></div>
      <p class="ck-ligne">${c.sens === 'recu' ? 'De' : 'Pour'} ${esc(c.tiers || '—')}${lieu ? ` · ${esc(lieu)}` : ''}</p>
      ${c.livraison ? `<p class="ck-ligne">Livraison ${fmt(c.livraison)}${retard ? ` <span class="badge-retard">+${retard} j</span>` : ''}</p>` : ''}
      ${a && !R.estTermine(E, c) ? `<p class="ck-ligne limite ${a.niveau}">Retrait avant le ${fmt(c.limite)}</p>` : ''}
      <button type="button" class="btn petit deplacer" data-action="deplacer" data-id="${c.id}" aria-label="Déplacer « ${esc(c.contenu || 'Colis')} » vers un autre statut">Déplacer vers…</button>
    </li>`;
  }

  function modaleDeplacer(c) {
    const statuts = R.statutsDe(E, c.sens);
    const corps = `<p>« ${esc(c.contenu || 'Colis')} » (${SENS_NOM[c.sens].toLowerCase()}) est au statut <b>${esc(R.statutDe(E, c)?.nom || '')}</b>. Choisis le nouveau statut : le changement est daté dans l'historique.</p>
      <div class="choix-statuts">${statuts.map((st) => `<button type="button" class="statut grand" style="${styleStatut(st)}" data-action="deplacer-vers" data-id="${c.id}" data-statut="${st.id}" ${st.id === c.statut ? 'disabled aria-current="true"' : ''}><i></i>${esc(st.nom)}</button>`).join('')}</div>`;
    ouvrirModale('Déplacer vers…', corps, '<button class="btn" value="annuler">Annuler</button>');
  }

  // Glisser-déposer (souris) : seulement dans le couloir du même sens.
  let glisse = null;
  function brancherKanban() {
    const k = $('.kanban');
    if (!k) return;
    k.addEventListener('dragstart', (e) => { const li = e.target.closest('.carte-kanban'); if (!li) return; glisse = colis(li.dataset.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', li.dataset.id); li.classList.add('glisse'); });
    k.addEventListener('dragend', () => { glisse = null; k.querySelectorAll('.glisse,.cible').forEach((x) => x.classList.remove('glisse', 'cible')); });
    k.addEventListener('dragover', (e) => { const col = e.target.closest('.colonne'); if (!col || !glisse || col.dataset.sens !== glisse.sens) return; e.preventDefault(); k.querySelectorAll('.cible').forEach((x) => x !== col && x.classList.remove('cible')); col.classList.add('cible'); });
    k.addEventListener('drop', (e) => { const col = e.target.closest('.colonne'); if (!col || !glisse || col.dataset.sens !== glisse.sens) return; e.preventDefault(); const c = glisse; glisse = null; changerStatutColis(c, col.dataset.statut); });
  }

  function carteColis(c) {
    const t = auj();
    const statuts = R.statutsDe(E, c.sens);
    const rang = R.rangStatut(E, c);
    const suivant = statuts[rang + 1];
    const tr = transporteur(c.transporteur);
    const lien = R.lienSuivi(tr, c.numero);
    const a = R.alerteRetrait(E, c, t, B.alerteJours);
    const clos = R.estTermine(E, c);
    const retard = R.retardLivraison(E, c, t);
    const lieu = c.relais ? `<b>${esc(c.relaisNom || 'Point relais')}</b>${c.reseau ? ` · ${esc(c.reseau)}` : ''}` : `<b>${c.sens === 'recu' ? 'Livraison à l\'adresse' : 'Chez le destinataire'}</b>`;
    return `<li class="colis ${clos ? 'clos' : ''}" style="${styleStatut(R.statutDe(E, c))}">
      <div class="colis-tete">
        <span class="sens" title="${SENS_NOM[c.sens]}">${svgForme(formeColis(c), teinte(R.statutDe(E, c)?.couleur).hex, 0, 0.75)}<span class="sr-only">${SENS_NOM[c.sens]}</span></span>
        <div class="colis-titre"><h3><button class="lien-colis" data-action="detail-colis" data-id="${c.id}">${esc(c.contenu || 'Colis sans description')}</button></h3>
          <p>${c.sens === 'recu' ? 'De' : 'Pour'} ${esc(c.tiers || '—')}${c.plateforme ? ` · ${esc(c.plateforme)}` : ''}${c.montant !== null ? ` · <span class="montant ${c.typeMontant}">${euros(c.montant)}${c.typeMontant === 'rembourser' ? ' à rembourser' : ''}</span>` : ''}</p></div>
        ${pastilleStatut(c)}
      </div>
      <ol class="frise" aria-label="Étapes : ${esc(statuts.map((s) => s.nom).join(', '))}">${statuts.map((s, i) => `<li class="${i < rang ? 'passe' : i === rang ? 'actuel' : ''}" ${i === rang ? 'aria-current="step"' : ''}><span class="sr-only">${esc(s.nom)}${i === rang ? ' (étape actuelle)' : ''}</span></li>`).join('')}</ol>
      <div class="colis-corps">
        <p class="lieu">${lieu}<br><span>${esc(c.adresse.libelle || 'Adresse non renseignée')}</span>${!R.aUnPoint(c) && c.adresse.libelle ? ' <small class="etiquette">pas sur la carte</small>' : ''}</p>
        ${c.livraison ? `<p class="livraison ${retard ? 'en-retard' : ''}">Livraison estimée le <b>${fmt(c.livraison, { weekday: 'short', day: 'numeric', month: 'short' })}</b>${retard ? ` · <span class="badge-retard">En retard de ${pluriel(retard, 'jour')}</span>` : ''}</p>` : ''}
        ${c.relais && c.limite && !clos ? `<p class="limite ${a?.niveau || ''}">Retrait avant le <b>${fmt(c.limite, { weekday: 'short', day: 'numeric', month: 'short' })}</b> · ${esc(R.compteRebours(a.jours))}</p>` : ''}
        <p class="suivi">${tr ? esc(tr.nom) : 'Transporteur non renseigné'}${c.numero ? ` · <span class="numero">${esc(c.numero)}</span>` : ''}${lien ? ` <a class="btn lien petit" href="${esc(lien)}" target="_blank" rel="noopener">Suivre ${ICONES.lien}<span class="sr-only"> (page du transporteur, nouvel onglet)</span></a>` : ''}</p>
      </div>
      <div class="colis-pied">
        ${suivant ? `<button class="btn petit primaire" data-action="etape" data-id="${c.id}">Passer à « ${esc(suivant.nom)} »</button>` : '<span class="discret">Colis clos</span>'}
        ${R.aUnPoint(c) ? `<button class="btn petit" data-action="voir-lieu" data-id="${c.id}">Voir sur la carte</button>` : ''}
        <button class="btn petit lien" data-action="colis" data-id="${c.id}">Modifier</button>
      </div>
    </li>`;
  }

  let minuterieRecherche = null;
  function brancherRecherche() {
    $('#recherche')?.addEventListener('input', (e) => {
      affichage.recherche = e.target.value;
      clearTimeout(minuterieRecherche);
      minuterieRecherche = setTimeout(() => { $('#zone-colis').innerHTML = contenuColis(); brancherKanban(); }, 150);
    });
  }


  // Passe un colis à l'étape suivante ; un colis qui arrive au relais reçoit une date limite estimée s'il n'en a pas.
  function etapeSuivante(c) {
    const suivant = R.statutsDe(E, c.sens)[R.rangStatut(E, c) + 1];
    if (suivant) changerStatutColis(c, suivant.id);
  }

  // Change le statut (historique daté, annulable) ; un colis reçu qui arrive au relais reçoit une date limite estimée.
  function changerStatutColis(c, statutId) {
    const statuts = R.statutsDe(E, c.sens);
    const suivant = statuts.find((x) => x.id === statutId);
    if (!suivant || c.statut === statutId) return;
    retenir();
    R.changerStatut(c, suivant.id, maintenant());
    let extra = '';
    const avantDernier = statuts.length >= 2 && suivant.id === statuts[statuts.length - 2].id;
    if (c.sens === 'recu' && c.relais && avantDernier && !c.limite) {
      c.limite = R.ajout(auj(), B.gardeJours);
      extra = ` Date limite estimée au ${fmt(c.limite, { day: 'numeric', month: 'long' })} : corrige-la avec celle du message du relais.`;
    }
    sauver(); rendre();
    toast(`« ${c.contenu || 'Colis'} » : ${suivant.nom}.${extra}`, { libelle: 'Annuler', faire: annuler });
  }

  // ---------- Carte ----------
  let carte = null, couche = null, marqueurs = new Map(), miniCarte = null;
  function detruireCartes() {
    if (carte) { carte.remove(); carte = null; couche = null; marqueurs = new Map(); }
    if (miniCarte) { miniCarte.remove(); miniCarte = null; }
  }

  function vueCarte() {
    const groupes = R.grouperParLieu(R.colisVisibles(E, affichage.carte, affichage.masquerClos));
    const sansPoint = R.colisVisibles(E, affichage.carte, affichage.masquerClos).filter((c) => !R.aUnPoint(c)).length;
    return `
      <div class="vue-tete"><div><h1>Carte des colis</h1><p>Chaque épingle est un point relais ou une adresse de livraison. Sa couleur suit le statut du colis.</p></div></div>
      <div class="outils-carte">
        ${filtreSens('Colis affichés sur la carte', 'filtre-carte', affichage.carte)}
        <label class="case"><input type="checkbox" data-action="filtre-clos" ${affichage.masquerClos ? 'checked' : ''}> Masquer les colis terminés ou livrés</label>
        <button class="btn petit" data-action="voir-tout">Recadrer sur tous les colis</button>
      </div>
      <div class="carte-mise">
        <div class="carte-zone"><div id="carte" class="carte" role="region" aria-label="Carte des colis (la liste à côté donne le même contenu)"></div>
          <div class="legende-carte" id="legende-carte">${legende()}</div></div>
        <aside class="lieux" aria-label="Lieux affichés">
          <h2>${pluriel(groupes.length, 'lieu', 'lieux')} sur la carte</h2>
          ${sansPoint ? `<p class="aide">${pluriel(sansPoint, 'colis', 'colis')} sans adresse placée : choisis l'adresse dans la liste proposée pour l'ajouter à la carte.</p>` : ''}
          <ul id="liste-lieux">${listeLieux(groupes)}</ul>
        </aside>
      </div>`;
  }

  function legende() {
    const sens = affichage.carte === 'tous' ? ['recu', 'envoye'] : [affichage.carte];
    const formes = affichage.carte === 'tous'
      ? `<li>${svgForme('goutte', 'var(--encre)', 0, 0.6)} Reçu</li><li>${svgForme('carre', 'var(--encre)', 0, 0.6)} Envoyé</li><li>${svgForme('mixte', 'var(--encre)', 0, 0.6)} Reçu et envoyé au même endroit</li>`
      : `<li>${svgForme(affichage.carte === 'recu' ? 'goutte' : 'carre', 'var(--encre)', 0, 0.6)} ${affichage.carte === 'recu' ? 'Reçu' : 'Envoyé'}</li>`;
    const couleurs = sens.map((s) => `<li class="legende-statuts"><span>${s === 'recu' ? 'Reçus' : 'Envoyés'} :</span>${R.statutsDe(E, s).map((st) => `<span class="statut mini" style="${styleStatut(st)}"><i></i>${esc(st.nom)}</span>`).join('')}</li>`).join('');
    return `<h2 class="sr-only">Légende</h2><ul>${formes}<li><span class="grappe-ex">3</span> Plusieurs lieux proches : touche pour zoomer</li>${couleurs}</ul>`;
  }

  function listeLieux(groupes) {
    if (!groupes.length) return '<li class="vide-liste">Aucun colis à afficher avec ces filtres.</li>';
    return groupes.sort((a, b) => b.colis.length - a.colis.length || a.colis[0].adresse.libelle.localeCompare(b.colis[0].adresse.libelle, 'fr')).map((g) => {
      const p = R.colisPrioritaire(E, g);
      const relais = g.colis.find((c) => c.relais);
      return `<li><button class="lieu-bouton" data-action="voir-groupe" data-cle="${g.cle}">
        ${svgForme(R.formeGroupe(g), teinte(R.statutDe(E, p)?.couleur).hex, g.colis.length, 0.8)}
        <span><b>${esc(relais ? relais.relaisNom || relais.reseau : g.colis[0].sens === 'recu' ? 'Livraison à l\'adresse' : 'Chez le destinataire')}</b><small>${esc(g.colis[0].adresse.libelle)}</small><small>${g.colis.map((c) => esc(c.contenu || 'Colis')).join(' · ')}</small></span></button></li>`;
    }).join('');
  }

  function ficheGroupe(g) {
    const t = auj();
    const relais = g.colis.find((c) => c.relais);
    return `<div class="fiche-lieu"><h3>${esc(relais ? relais.relaisNom || relais.reseau : 'Adresse de livraison')}</h3>
      <p class="discret">${relais?.reseau ? `${esc(relais.reseau)} · ` : ''}${esc(g.colis[0].adresse.libelle)}</p>
      ${g.colis.length > 1 ? `<p class="nb-lieu">${pluriel(g.colis.length, 'colis', 'colis')} à cet endroit</p>` : ''}
      <ul>${g.colis.map((c) => { const a = R.alerteRetrait(E, c, t, B.alerteJours); return `<li>${svgForme(formeColis(c), teinte(R.statutDe(E, c)?.couleur).hex, 0, 0.55)}<span><b>${esc(c.contenu || 'Colis')}</b> ${pastilleStatut(c)}<small>${SENS_NOM[c.sens]} · ${c.sens === 'recu' ? 'de' : 'pour'} ${esc(c.tiers || '—')}</small>${c.livraison ? `<small class="${R.retardLivraison(E, c, t) ? 'en-retard' : ''}">Livraison estimée le ${fmt(c.livraison)}${R.retardLivraison(E, c, t) ? ' · en retard' : ''}</small>` : ''}${a ? `<small class="limite ${a.niveau}">Retrait avant le ${fmt(c.limite)} · ${esc(R.compteRebours(a.jours))}</small>` : ''}</span><button class="btn petit lien" data-action="detail-colis" data-id="${c.id}">Ouvrir</button></li>`; }).join('')}</ul></div>`;
  }

  function monterCarte() {
    if (!window.L || !$('#carte')) { const z = $('#carte'); if (z) z.innerHTML = '<p class="aide">La carte n\'a pas pu se charger. Vérifie ta connexion.</p>'; return; }
    carte = L.map('carte', { zoomControl: !estTel(), scrollWheelZoom: !estTel(), tap: true }).setView([46.6, 2.4], 5);
    L.tileLayer(TUILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(carte);
    carte.on('popupopen', (e) => {
      const el = e.popup.getElement();
      el?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-action]'); if (b) { ev.preventDefault(); gerer(b); } });
    });
    majCarte(true);
  }

  // Met à jour épingles, liste et légende sans recharger la carte (filtres immédiats).
  function majCarte(recadrer = true) {
    if (!carte) return;
    if (couche) carte.removeLayer(couche);
    marqueurs = new Map();
    couche = L.markerClusterGroup ? L.markerClusterGroup({
      maxClusterRadius: 44, showCoverageOnHover: false, spiderfyOnMaxZoom: true,
      iconCreateFunction: (grappe) => {
        const n = grappe.getAllChildMarkers().reduce((s, m) => s + (m.options.nbColis || 1), 0);
        const taille = n < 5 ? 36 : n < 15 ? 44 : 52;
        return L.divIcon({ html: `<span>${n}</span>`, className: 'grappe', iconSize: [taille, taille] });
      },
    }) : L.featureGroup();
    const groupes = R.grouperParLieu(R.colisVisibles(E, affichage.carte, affichage.masquerClos));
    for (const g of groupes) {
      const p = R.colisPrioritaire(E, g);
      const forme = R.formeGroupe(g);
      const relais = g.colis.find((c) => c.relais);
      const titre = `${relais ? relais.relaisNom || relais.reseau : g.colis[0].adresse.libelle} : ${pluriel(g.colis.length, 'colis', 'colis')}`;
      const m = L.marker([g.lat, g.lon], {
        icon: L.divIcon({ html: svgForme(forme, teinte(R.statutDe(E, p)?.couleur).hex, g.colis.length, 1.15), className: 'epingle', iconSize: [28, 37], iconAnchor: [14, forme === 'carre' ? 34 : 36], popupAnchor: [0, -32] }),
        title: titre, alt: titre, keyboard: true, nbColis: g.colis.length, riseOnHover: true,
      });
      m.bindPopup(() => ficheGroupe(g), { maxWidth: estTel() ? 280 : 320, minWidth: estTel() ? 220 : 240, maxHeight: estTel() ? 260 : 300, autoPanPadding: [12, 12] });
      couche.addLayer(m);
      marqueurs.set(g.cle, m);
    }
    couche.addTo(carte);
    const l = $('#liste-lieux'); if (l) l.innerHTML = listeLieux(groupes);
    const lg = $('#legende-carte'); if (lg) lg.innerHTML = legende();
    if (recadrer) recadrerCarte();
  }

  function recadrerCarte() {
    if (!carte || !couche) return;
    const b = couche.getBounds();
    if (b.isValid()) carte.fitBounds(b, { padding: [36, 36], maxZoom: 15 });
    else carte.setView([46.6, 2.4], 5);
  }

  function zoomerSur(cle) {
    const m = marqueurs.get(cle);
    if (!m || !carte) return;
    // Zoom d'abord (sans animation), puis MarkerCluster affiche l'épingle et la fiche s'ouvre : recentrer pendant
    // son animation relancerait le regroupement et refermerait la fiche.
    carte.setView(m.getLatLng(), Math.max(carte.getZoom(), 16), { animate: false });
    if (couche.zoomToShowLayer) couche.zoomToShowLayer(m, () => m.openPopup()); else m.openPopup();
    if (estTel()) $('#carte').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function voirColisSurCarte(c) {
    if (!R.aUnPoint(c)) return toast('Ce colis n\'a pas d\'adresse placée sur la carte.');
    if (affichage.carte !== 'tous' && affichage.carte !== c.sens) affichage.carte = c.sens;
    if (affichage.masquerClos && R.estTermine(E, c)) affichage.masquerClos = false;
    garderAffichage();
    if (vue !== 'carte') changerVue('carte'); else majCarte(false);
    setTimeout(() => zoomerSur(R.cleLieu(c)), 120);
  }

  // ---------- Calendrier ----------
  // Vue mensuelle : chaque colis au jour de sa livraison estimée, couleur de son statut, forme selon le sens.
  // Sous 560 px, la grille laisse place à une liste par jour (CSS) : les deux sont rendues.
  const JOURS_SEMAINE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const colisCalendrier = () => R.colisVisibles(E, affichage.calendrier, affichage.masquerClos);
  function puceColis(c, t) {
    const s = R.statutDe(E, c);
    const retard = R.retardLivraison(E, c, t);
    return `<button type="button" class="puce-colis ${retard ? 'en-retard' : ''}" style="${styleStatut(s)}" data-action="detail-colis" data-id="${c.id}" title="${esc(`${SENS_NOM[c.sens]} · ${c.contenu || 'Colis'} · ${s?.nom || ''}${retard ? ` · en retard de ${pluriel(retard, 'jour')}` : ''}`)}">${svgForme(formeColis(c), 'var(--t)', 0, 0.42)}<span>${esc(c.contenu || 'Colis')}</span><span class="sr-only"> (${SENS_NOM[c.sens]}, ${esc(s?.nom || '')}${retard ? ', en retard' : ''})</span></button>`;
  }
  function vueCalendrier() {
    const t = auj();
    const parJour = R.colisParJour(colisCalendrier());
    const semaines = R.grilleMois(moisCal);
    const titre = majusculeMois(moisCal);
    const sansDate = colisCalendrier().filter((c) => !c.livraison).length;
    const joursDuMois = semaines.flat().filter((d) => d.slice(0, 7) === moisCal.slice(0, 7) && parJour[d]);
    const nbMois = joursDuMois.reduce((n, d) => n + parJour[d].length, 0);
    const sensLegende = affichage.calendrier === 'tous' ? ['recu', 'envoye'] : [affichage.calendrier];
    return `
      <div class="vue-tete"><div><h1>Calendrier</h1><p>Chaque colis au jour de sa livraison estimée. ${pluriel(nbMois, 'colis prévu', 'colis prévus')} en ${esc(titre.toLowerCase())}.</p></div></div>
      <div class="outils-carte">
        ${filtreSens('Colis affichés dans le calendrier', 'filtre-calendrier', affichage.calendrier)}
        <label class="case"><input type="checkbox" data-action="filtre-clos" ${affichage.masquerClos ? 'checked' : ''}> Masquer les colis terminés ou livrés</label>
      </div>
      <div class="nav-calendrier" role="group" aria-label="Choix du mois">
        <button class="btn-icone" data-action="mois-prec" aria-label="Mois précédent">${ICONES.gauche}</button>
        <h2 aria-live="polite">${esc(titre)}</h2>
        <button class="btn-icone" data-action="mois-suiv" aria-label="Mois suivant">${ICONES.droite}</button>
        <button class="btn petit" data-action="mois-auj" ${moisCal === R.premierDuMois(t) ? 'disabled' : ''}>Aujourd'hui</button>
      </div>
      <table class="calendrier" aria-label="${esc(titre)}">
        <thead><tr>${JOURS_SEMAINE.map((j) => `<th scope="col">${j}</th>`).join('')}</tr></thead>
        <tbody>${semaines.map((sem) => `<tr>${sem.map((d) => {
          const hors = d.slice(0, 7) !== moisCal.slice(0, 7);
          const liste = parJour[d] || [];
          return `<td class="${hors ? 'hors' : ''} ${d === t ? 'auj' : ''}"><button type="button" class="jour-num" data-action="jour" data-date="${d}" aria-label="${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))} : ${pluriel(liste.length, 'colis', 'colis')}">${Number(d.slice(8))}</button>
            <div class="puces-jour">${liste.slice(0, 3).map((c) => puceColis(c, t)).join('')}${liste.length > 3 ? `<button type="button" class="plus-jour" data-action="jour" data-date="${d}">+ ${liste.length - 3} autre${liste.length - 3 > 1 ? 's' : ''}</button>` : ''}</div></td>`;
        }).join('')}</tr>`).join('')}</tbody>
      </table>
      <div class="calendrier-liste">${joursDuMois.length ? joursDuMois.map((d) => `<section class="jour-liste ${d === t ? 'auj' : ''}"><h3><button type="button" data-action="jour" data-date="${d}">${esc(majuscule(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })))}</button>${d === t ? ' <small>aujourd\'hui</small>' : ''}</h3><div class="puces-jour">${parJour[d].map((c) => puceColis(c, t)).join('')}</div></section>`).join('') : '<p class="vide-liste">Aucun colis prévu ce mois-ci avec ces filtres.</p>'}</div>
      <div class="legende-carte legende-calendrier"><ul>
        ${affichage.calendrier !== 'envoye' ? `<li>${svgForme('goutte', 'var(--encre)', 0, 0.6)} Reçu</li>` : ''}${affichage.calendrier !== 'recu' ? `<li>${svgForme('carre', 'var(--encre)', 0, 0.6)} Envoyé</li>` : ''}
        <li><span class="puce-retard-ex"></span> En retard (date estimée dépassée)</li>
        ${sensLegende.map((x) => `<li class="legende-statuts"><span>${x === 'recu' ? 'Reçus' : 'Envoyés'} :</span>${R.statutsDe(E, x).map((st) => `<span class="statut mini" style="${styleStatut(st)}"><i></i>${esc(st.nom)}</span>`).join('')}</li>`).join('')}
      </ul></div>
      ${sansDate ? `<p class="aide">${pluriel(sansDate, 'colis', 'colis')} sans date de livraison estimée : ajoute-la dans sa fiche pour le voir ici.</p>` : ''}`;
  }
  const majuscule = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const majusculeMois = (m) => majuscule(R.versDate(m).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));

  function modaleJour(d) {
    const t = auj();
    const liste = R.colisParJour(colisCalendrier())[d] || [];
    const corps = liste.length
      ? `<ul class="liste-jour">${liste.map((c) => { const r = R.retardLivraison(E, c, t); return `<li>${svgForme(formeColis(c), teinte(R.statutDe(E, c)?.couleur).hex, 0, 0.6)}<span><b>${esc(c.contenu || 'Colis')}</b> ${pastilleStatut(c)}<small>${SENS_NOM[c.sens]} · ${c.sens === 'recu' ? 'de' : 'pour'} ${esc(c.tiers || '—')}${c.relais ? ` · ${esc(c.relaisNom || c.reseau)}` : ''}</small>${r ? `<small class="en-retard">En retard de ${pluriel(r, 'jour')}</small>` : ''}</span><button type="button" class="btn petit lien" data-action="detail-colis" data-id="${c.id}">Ouvrir</button></li>`; }).join('')}</ul>`
      : '<p>Aucun colis prévu ce jour-là avec ces filtres.</p>';
    ouvrirModale(esc(majuscule(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))), corps, '<button class="btn primaire" value="ok">Fermer</button>');
  }

  // ---------- Statistiques ----------
  function vueStats() {
    const tot = R.totaux(E);
    const aRetirer = E.colis.filter((c) => c.sens === 'recu' && R.enAttenteDeRetrait(E, c) && R.rangStatut(E, c) === R.statutsDe(E, 'recu').length - 2).length;
    const parTransporteur = R.statsDelais(E, (c) => transporteur(c.transporteur)?.nom);
    const parRelais = R.statsDelais(E, R.nomRelais, 'recu');
    const tableau = (titre, lignes, col) => `<section class="bloc-stats"><h2 class="titre-section">${titre}</h2>${lignes.length ? `
      <table class="tableau tableau-stats"><caption class="sr-only">${titre}, du plus rapide au plus lent</caption><thead><tr><th scope="col">${col}</th><th scope="col" class="nb">Colis clos</th><th scope="col" class="nb">Délai moyen</th><th scope="col" class="nb">Plus court · plus long</th></tr></thead>
      <tbody>${lignes.map((l) => `<tr><th scope="row">${esc(l.nom)}</th><td class="nb" data-label="Colis clos">${l.n}</td><td class="nb" data-label="Délai moyen"><b>${jours(l.moyenne)}</b></td><td class="nb" data-label="Court · long">${jours(l.min)} · ${jours(l.max)}</td></tr>`).join('')}</tbody></table>` : '<p class="aide">Pas encore de colis clos avec un historique daté : les délais apparaîtront au premier colis terminé.</p>'}</section>`;
    const parStatut = (sens) => R.statutsDe(E, sens).map((s) => `<li><span class="statut" style="${styleStatut(s)}"><i></i>${esc(s.nom)}</span><b>${E.colis.filter((c) => c.sens === sens && c.statut === s.id).length}</b></li>`).join('');
    return `
      <div class="vue-tete"><div><h1>Statistiques</h1><p>Délai = de la première étape notée jusqu'au statut final (« ${esc(R.statutFinal(E, 'recu')?.nom || '')} » ou « ${esc(R.statutFinal(E, 'envoye')?.nom || '')} »).</p></div></div>
      <div class="tuiles">
        <div class="tuile" style="--c:var(--bleu)"><span class="surtitre">En cours</span><b>${tot.enCours}</b><span>sur ${pluriel(tot.nombre, 'colis', 'colis')}</span></div>
        <div class="tuile" style="--c:var(--rouge)"><span class="surtitre">À retirer</span><b>${aRetirer}</b><span>au point relais</span></div>
        <div class="tuile" style="--c:var(--jaune)"><span class="surtitre">Payé</span><b>${euros(tot.paye)}</b><span>montants notés « payé »</span></div>
        <div class="tuile" style="--c:var(--vert)"><span class="surtitre">À rembourser</span><b>${euros(tot.rembourser)}</b><span>ventes et retours</span></div>
      </div>
      <div class="deux-colonnes">
        <section class="bloc-stats"><h2 class="titre-section">Colis reçus par statut</h2><ul class="repartition-statuts">${parStatut('recu')}</ul></section>
        <section class="bloc-stats"><h2 class="titre-section">Colis envoyés par statut</h2><ul class="repartition-statuts">${parStatut('envoye')}</ul></section>
      </div>
      ${tableau('Délai moyen par transporteur', parTransporteur, 'Transporteur')}
      ${tableau('Délai moyen par point relais (colis reçus)', parRelais, 'Point relais')}
      <p class="aide">Calculé à partir des dates de changement de statut que tu as notées : un statut mis à jour en retard allonge le délai.</p>`;
  }

  // ---------- Réglages ----------
  function listeStatuts(sens) {
    const l = R.statutsDe(E, sens);
    return `<ol class="liste-reglable" data-liste="statuts-${sens}">${l.map((s, i) => {
      const utilises = E.colis.filter((c) => c.sens === sens && c.statut === s.id).length;
      return `<li style="${styleStatut(s)}"><span class="rang">${i + 1}</span>
        <label class="champ"><span class="sr-only">Nom du statut ${i + 1}</span><input data-champ="statut-nom" data-sens="${sens}" data-i="${i}" value="${esc(s.nom)}" maxlength="40"></label>
        <label class="champ couleur"><span class="sr-only">Couleur de « ${esc(s.nom)} »</span><select data-champ="statut-couleur" data-sens="${sens}" data-i="${i}">${B.couleurs.map((c) => `<option value="${c.id}" ${c.id === s.couleur ? 'selected' : ''}>${c.nom}</option>`).join('')}</select><i aria-hidden="true"></i></label>
        <span class="boutons-ligne"><button class="btn-icone petit" data-action="statut-monter" data-sens="${sens}" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Monter « ${esc(s.nom)} »">${ICONES.haut}</button><button class="btn-icone petit" data-action="statut-descendre" data-sens="${sens}" data-i="${i}" ${i === l.length - 1 ? 'disabled' : ''} aria-label="Descendre « ${esc(s.nom)} »">${ICONES.bas}</button><button class="btn-icone petit" data-action="statut-suppr" data-sens="${sens}" data-i="${i}" ${l.length <= 2 || utilises ? 'disabled' : ''} aria-label="Supprimer « ${esc(s.nom)} »" title="${utilises ? `Utilisé par ${pluriel(utilises, 'colis', 'colis')}` : l.length <= 2 ? 'Il faut au moins deux statuts' : 'Supprimer'}">${ICONES.suppr}</button></span>
        ${i === l.length - 1 ? '<small class="etiquette">clôt le colis</small>' : ''}</li>`;
    }).join('')}</ol>
    <form class="ajout" data-ajout="statut" data-sens="${sens}"><label class="champ"><span class="sr-only">Nouveau statut</span><input name="nom" placeholder="Nouveau statut" maxlength="40"></label><button class="btn petit">Ajouter</button></form>`;
  }

  function listeNoms(cle, titre, aide) {
    return `<div class="groupe"><h3>${titre}</h3><p class="aide">${aide}</p>
      <ul class="liste-noms">${E[cle].map((n, i) => `<li><span>${esc(n)}</span><button class="btn-icone petit" data-action="nom-monter" data-liste="${cle}" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Monter ${esc(n)}">${ICONES.haut}</button><button class="btn-icone petit" data-action="nom-suppr" data-liste="${cle}" data-i="${i}" aria-label="Retirer ${esc(n)}">${ICONES.suppr}</button></li>`).join('')}</ul>
      <form class="ajout" data-ajout="nom" data-liste="${cle}"><label class="champ"><span class="sr-only">Ajouter à « ${titre} »</span><input name="nom" placeholder="Ajouter…" maxlength="60"></label><button class="btn petit">Ajouter</button></form></div>`;
  }

  function vueReglages() {
    return `
      <div class="vue-tete"><div><h1>Réglages</h1><p>Tes listes, tes statuts et ta sauvegarde. Chaque changement est enregistré aussitôt.</p></div></div>
      <div class="grille-reglages">
        <section class="groupe"><h3>Statuts des colis reçus</h3><p class="aide">Dans l'ordre des étapes. Le dernier clôt le colis. Les couleurs sont alignées par rang avec les colis envoyés.</p>${listeStatuts('recu')}</section>
        <section class="groupe"><h3>Statuts des colis envoyés</h3><p class="aide">Même principe. Un statut utilisé par un colis ne peut pas être supprimé.</p>${listeStatuts('envoye')}</section>
        ${listeNoms('reseaux', 'Réseaux de points relais', 'La liste déroulante « Réseau » quand la case « Point relais » est cochée.')}
        ${listeNoms('expediteurs', 'Expéditeurs', 'Proposés pour un colis reçu. Un nom saisi à la main y est ajouté tout seul.')}
        ${listeNoms('plateformes', 'Plateformes', 'Vinted, Leboncoin… Un nom saisi à la main y est ajouté tout seul.')}
        <section class="groupe"><h3>Transporteurs et liens de suivi</h3><p class="aide">Le lien ouvre la page publique du transporteur ; <code>{n}</code> est remplacé par le numéro de suivi. Aucun suivi n'est lu automatiquement.</p>
          <ul class="liste-transporteurs">${E.transporteurs.map((t, i) => `<li><label class="champ"><span class="sr-only">Nom du transporteur ${i + 1}</span><input data-champ="tr-nom" data-i="${i}" value="${esc(t.nom)}" maxlength="60"></label><label class="champ"><span class="sr-only">Lien de suivi de ${esc(t.nom)}</span><input data-champ="tr-lien" data-i="${i}" value="${esc(t.lien)}" placeholder="https://…{n}" inputmode="url"></label><button class="btn-icone petit" data-action="tr-suppr" data-i="${i}" ${E.colis.some((c) => c.transporteur === t.id) ? 'disabled title="Utilisé par un colis"' : ''} aria-label="Retirer ${esc(t.nom)}">${ICONES.suppr}</button></li>`).join('')}</ul>
          <div class="rang"><button class="btn petit" data-action="tr-ajout">Ajouter un transporteur</button></div></section>
        <section class="groupe"><h3>Compte et sauvegarde</h3><p class="aide">Prénom, copie de tes données, export CSV, compte et guide.</p><div class="rang"><button class="btn petit" type="button" data-action="reglages">Ouvrir</button></div></section>
      </div>`;
  }

  function brancherReglages() {
    const vueEl = $('#vue');
    vueEl.addEventListener('change', (e) => {
      const el = e.target;
      const { champ, sens } = el.dataset;
      const i = Number(el.dataset.i);
      if (!champ) return;
      if (champ === 'statut-nom') { const v = el.value.trim(); if (!v) { el.value = E.statuts[sens][i].nom; return; } E.statuts[sens][i].nom = v.slice(0, 40); }
      else if (champ === 'statut-couleur') { E.statuts[sens][i].couleur = el.value; el.closest('li').setAttribute('style', styleStatut(E.statuts[sens][i])); }
      else if (champ === 'tr-nom') { const v = el.value.trim(); if (!v) { el.value = E.transporteurs[i].nom; return; } E.transporteurs[i].nom = v.slice(0, 60); }
      else if (champ === 'tr-lien') { const v = el.value.trim(); if (v && !/^https:\/\//.test(v)) { el.value = E.transporteurs[i].lien; return toast('Le lien doit commencer par https://'); } E.transporteurs[i].lien = v; }
      sauver();
      toast('Réglage enregistré.');
    });
    vueEl.addEventListener('submit', (e) => {
      const f = e.target.closest('form.ajout');
      if (!f) return;
      e.preventDefault();
      const nom = String(new FormData(f).get('nom') || '').trim();
      if (!nom) return;
      retenir();
      if (f.dataset.ajout === 'statut') {
        const l = E.statuts[f.dataset.sens];
        // Nouveau statut inséré avant le statut final, qui reste la clôture du colis.
        l.splice(Math.max(l.length - 1, 0), 0, { id: R.nouvelId(), nom: nom.slice(0, 40), couleur: R.couleurDuRang(Math.max(l.length - 1, 0), B.couleurs).id });
      } else if (!R.ajouterNom(E[f.dataset.liste], nom)) return toast('Ce nom est déjà dans la liste.');
      sauver(); rendre();
      toast(`« ${nom} » ajouté.`, { libelle: 'Annuler', faire: annuler });
    });
  }


  function modaleCompte() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const corps = `<div class="groupes-compte">
        <section class="groupe"><h3>Profil</h3><label class="champ">Prénom<input name="prenom" maxlength="40" value="${esc(E.prenom)}"></label></section>
        <section class="groupe"><h3>Sauvegarde et partage</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
          <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie (JSON)</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label><button class="btn petit" type="button" data-action="csv">Colis en CSV</button></div></section>
        <section class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p>`}
          <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></section>
        <section class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application.</p>
          <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></section>
        <section class="groupe"><h3>Sources</h3><p class="aide">Adresses : API Adresse de l'État (Base Adresse Nationale, Licence Ouverte), France uniquement. Carte : © contributeurs OpenStreetMap (ODbL), affichée avec Leaflet. Les liens de suivi ouvrent les sites des transporteurs, sans lien commercial avec eux.</p></section>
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
        if (!Array.isArray(d.colis) || typeof d.statuts !== 'object') throw new Error();
        if (!confirm(`Remplacer ton suivi actuel par cette copie (${pluriel(d.colis.length, 'colis', 'colis')}) ?`)) return;
        E = normaliser(d); delete E.majLe;
        modale().close(); sauver(); rendre(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide du suivi des colis.'); }
    });
  }

  // ---------- Modales ----------
  const modale = () => $('#modale');
  function ouvrirModale(titre, corps, pied, auValider) {
    const d = modale();
    if (miniCarte) { miniCarte.remove(); miniCarte = null; }
    d.innerHTML = `<form method="dialog" novalidate><div class="modale-tete"><h2 id="modale-titre">${titre}</h2><button type="button" data-action="fermer" aria-label="Fermer">×</button></div><div class="modale-corps">${corps}</div><div class="modale-pied">${pied}</div></form>`;
    d.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (e.submitter?.value === 'annuler') return d.close();
      const err = auValider?.(new FormData(e.target), e.submitter?.value);
      if (typeof err === 'string') { const p = d.querySelector('.erreur'); if (p) p.textContent = err; return; }
      if (d.open) d.close();
    });
    if (!d.open) d.showModal();
    if (!estTel()) d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea')?.focus();
  }

  const options = (liste, choisi, vide) => `${vide !== undefined ? `<option value="">${vide}</option>` : ''}${liste.map((x) => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${v === choisi ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}`;

  // Fiche d'un colis : création ou modification. `sens` décide de ce qui est demandé (expéditeur ou destinataire).
  function modaleColis(id, sensNouveau = 'recu') {
    const c = id ? colis(id) : null;
    const sens = c?.sens || sensNouveau;
    const v = c || { sens, contenu: '', tiers: '', plateforme: '', montant: null, typeMontant: sens === 'envoye' ? 'rembourser' : 'paye', relais: false, reseau: E.reseaux[0] || '', relaisNom: '', adresse: { libelle: '', lat: null, lon: null, ville: '', cp: '' }, numero: '', transporteur: '', statut: R.statutsDe(E, sens)[0]?.id, limite: '', livraison: '', historique: [], note: '' };
    const recu = sens === 'recu';
    const libAdresse = (relais) => (relais ? 'Adresse du point relais' : recu ? 'Adresse de livraison' : 'Adresse du destinataire');
    const corps = `
      <p class="sens-fiche">${svgForme(recu ? 'goutte' : 'carre', 'var(--encre)', 0, 0.6)} ${recu ? 'Colis que je reçois' : 'Colis que j\'envoie'}</p>
      <label class="champ">Contenu<input name="contenu" maxlength="120" value="${esc(v.contenu)}" placeholder="${recu ? 'Ex. veste en jean, chargeur…' : 'Ex. sac vendu, cadeau…'}"></label>
      <div class="rang-champs">
        ${recu
    ? `<label class="champ">Expéditeur <small>Choisis ou saisis un nom : il rejoint ta liste.</small><input name="tiers" list="liste-expediteurs" maxlength="80" value="${esc(v.tiers)}" autocomplete="off"><datalist id="liste-expediteurs">${E.expediteurs.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>`
    : `<label class="champ">Destinataire <small>Nom ou pseudo de la personne.</small><input name="tiers" maxlength="80" value="${esc(v.tiers)}"></label>`}
        <label class="champ">Plateforme <small>Facultatif.</small><input name="plateforme" list="liste-plateformes" maxlength="60" value="${esc(v.plateforme)}" autocomplete="off"><datalist id="liste-plateformes">${E.plateformes.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Montant (€) <small>Facultatif.</small><input name="montant" inputmode="decimal" value="${v.montant === null ? '' : String(v.montant).replace('.', ',')}" placeholder="0,00"></label>
        <fieldset class="champ"><legend>Ce montant est…</legend><div class="pastilles-texte">
          <label><input type="radio" name="typeMontant" value="paye" ${v.typeMontant === 'paye' ? 'checked' : ''}><span>payé</span></label>
          <label><input type="radio" name="typeMontant" value="rembourser" ${v.typeMontant === 'rembourser' ? 'checked' : ''}><span>à rembourser ou à encaisser</span></label></div></fieldset>
      </div>
      <h3 class="titre-fiche">${recu ? 'Où le récupérer' : 'Où il va'}</h3>
      <label class="case"><input type="checkbox" name="relais" id="case-relais" ${v.relais ? 'checked' : ''}> Point relais ou casier</label>
      <div class="rang-champs bloc-relais" ${v.relais ? '' : 'hidden'}>
        <label class="champ">Réseau<select name="reseau">${options(E.reseaux.includes(v.reseau) || !v.reseau ? E.reseaux : [...E.reseaux, v.reseau], v.reseau)}</select></label>
        <label class="champ">Nom du relais<input name="relaisNom" maxlength="80" value="${esc(v.relaisNom)}" placeholder="Ex. Tabac de la Place"></label>
      </div>
      <div class="champ adresse-champ">
        <label for="adresse" id="lib-adresse">${libAdresse(v.relais)}</label>
        <div class="autocompletion">
          <input id="adresse" name="adresse" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="suggestions" aria-describedby="etat-adresse" autocomplete="off" value="${esc(v.adresse.libelle)}" placeholder="Numéro, rue, ville…">
          <ul id="suggestions" class="suggestions" role="listbox" aria-label="Adresses proposées" hidden></ul>
        </div>
        <small id="etat-adresse" class="etat-adresse">${R.aUnPoint(v) ? 'Adresse placée sur la carte.' : 'Choisis une adresse proposée pour la placer sur la carte.'}</small>
        <input type="hidden" name="lat" value="${v.adresse.lat ?? ''}"><input type="hidden" name="lon" value="${v.adresse.lon ?? ''}"><input type="hidden" name="ville" value="${esc(v.adresse.ville)}"><input type="hidden" name="cp" value="${esc(v.adresse.cp)}">
        <div id="mini-carte" class="mini-carte" ${R.aUnPoint(v) ? '' : 'hidden'} aria-hidden="true"></div>
      </div>
      <h3 class="titre-fiche">Suivi</h3>
      <div class="rang-champs">
        <label class="champ">Transporteur<select name="transporteur">${options(E.transporteurs.map((t) => [t.id, t.nom]), v.transporteur, 'Non renseigné')}</select></label>
        <label class="champ">Numéro de suivi<input name="numero" maxlength="60" value="${esc(v.numero)}" autocomplete="off" spellcheck="false"></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Livraison estimée <small>Facultatif. Le colis passe « en retard » si elle est dépassée.</small><input type="date" name="livraison" value="${esc(v.livraison || '')}"></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Statut<select name="statut">${options(R.statutsDe(E, sens).map((s) => [s.id, s.nom]), v.statut)}</select></label>
        <label class="champ bloc-relais" ${v.relais ? '' : 'hidden'}>Date limite de retrait <small>Sur le message du relais. Alerte ${B.alerteJours} jours avant.</small><input type="date" name="limite" value="${esc(v.limite)}"></label>
      </div>
      <label class="champ">Note <small>Facultatif.</small><textarea name="note" rows="2" maxlength="400">${esc(v.note)}</textarea></label>
      ${c ? `<details class="historique" open><summary>Historique des statuts</summary><ol>${[...c.historique].reverse().map((h) => `<li><span class="statut mini" style="${styleStatut(R.statutsDe(E, c.sens).find((s) => s.id === h.statut))}"><i></i>${esc(R.statutsDe(E, c.sens).find((s) => s.id === h.statut)?.nom || '')}</span> ${fmtInstant(h.le)}</li>`).join('')}</ol></details>` : ''}
      <p class="erreur" role="alert"></p>`;
    const pied = `<button class="btn primaire" value="ok">${c ? 'Enregistrer' : 'Ajouter le colis'}</button><button class="btn" value="annuler">Annuler</button>${c ? '<button class="btn danger gauche" type="button" data-action="colis-suppr" data-id="' + c.id + '">Supprimer</button>' : ''}`;
    ouvrirModale(c ? 'Modifier le colis' : recu ? 'Nouveau colis reçu' : 'Nouveau colis envoyé', corps, pied, (f) => {
      const montantTexte = String(f.get('montant') || '').replace(/\s/g, '').replace(',', '.');
      if (montantTexte && !Number.isFinite(Number(montantTexte))) return 'Montant invalide : saisis un nombre, par exemple 12,50.';
      const relais = f.get('relais') === 'on';
      if (!String(f.get('contenu') || '').trim() && !String(f.get('tiers') || '').trim()) return 'Indique au moins le contenu ou ' + (recu ? 'l\'expéditeur.' : 'le destinataire.');
      retenir();
      const cible = c || { id: R.nouvelId(), sens, historique: [], creeLe: auj() };
      const libelle = String(f.get('adresse') || '').trim();
      const garderPoint = libelle && f.get('lat') !== '';
      Object.assign(cible, {
        contenu: String(f.get('contenu') || '').trim(),
        tiers: String(f.get('tiers') || '').trim(),
        plateforme: String(f.get('plateforme') || '').trim(),
        montant: montantTexte ? Math.round(Number(montantTexte) * 100) / 100 : null,
        typeMontant: f.get('typeMontant') === 'rembourser' ? 'rembourser' : 'paye',
        relais,
        reseau: relais ? String(f.get('reseau') || '') : '',
        relaisNom: relais ? String(f.get('relaisNom') || '').trim() : '',
        adresse: { libelle, lat: garderPoint ? Number(f.get('lat')) : null, lon: garderPoint ? Number(f.get('lon')) : null, ville: garderPoint ? String(f.get('ville') || '') : '', cp: garderPoint ? String(f.get('cp') || '') : '' },
        transporteur: String(f.get('transporteur') || ''),
        numero: String(f.get('numero') || '').trim(),
        limite: relais ? String(f.get('limite') || '') : '',
        livraison: String(f.get('livraison') || ''),
        note: String(f.get('note') || '').trim(),
      });
      if (!c) { cible.statut = null; E.colis.push(cible); }
      R.changerStatut(cible, String(f.get('statut')), maintenant());
      if (recu) R.ajouterNom(E.expediteurs, cible.tiers);
      R.ajouterNom(E.plateformes, cible.plateforme);
      const norm = R.normaliserColis(cible, E, auj());
      Object.assign(cible, norm);
      sauver(); rendre();
      toast(c ? 'Colis enregistré.' : `Colis ajouté${R.aUnPoint(cible) ? ' et placé sur la carte' : ''}.`, { libelle: 'Annuler', faire: annuler });
      return undefined;
    });
    // Case « point relais » : affiche réseau, nom et date limite, et change le libellé de l'adresse.
    $('#case-relais').addEventListener('change', (e) => {
      modale().querySelectorAll('.bloc-relais').forEach((b) => { b.hidden = !e.target.checked; });
      $('#lib-adresse').textContent = libAdresse(e.target.checked);
    });
    brancherAutocompletion(v);
  }

  // ---------- Autocomplétion d'adresse (API Adresse) ----------
  async function chercherAdresses(q) {
    for (const base of API_ADRESSE) {
      try {
        const r = await fetch(`${base}?q=${encodeURIComponent(q)}&limit=5&autocomplete=1`);
        if (!r.ok) continue;
        const j = await r.json();
        return (j.features || []).map((f) => ({ libelle: f.properties.label, ville: f.properties.city || '', cp: f.properties.postcode || '', lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], contexte: f.properties.context || '' }));
      } catch { /* adresse suivante */ }
    }
    throw new Error('indisponible');
  }

  function placerMiniCarte(lat, lon) {
    const zone = $('#mini-carte');
    if (!zone || !window.L) return;
    zone.hidden = false;
    if (!miniCarte) {
      miniCarte = L.map(zone, { zoomControl: false, attributionControl: true, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false });
      L.tileLayer(TUILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(miniCarte);
    }
    miniCarte.eachLayer((l) => { if (l instanceof L.Marker) miniCarte.removeLayer(l); });
    miniCarte.invalidateSize();
    miniCarte.setView([lat, lon], 16);
    const sens = modale().querySelector('.sens-fiche svg path')?.getAttribute('d')?.startsWith('M2 2') ? 'carre' : 'goutte';
    L.marker([lat, lon], { icon: L.divIcon({ html: svgForme(sens, 'var(--rouge)', 0, 1.15), className: 'epingle', iconSize: [28, 37], iconAnchor: [14, 36] }), keyboard: false }).addTo(miniCarte);
  }

  function brancherAutocompletion(v) {
    const champ = $('#adresse');
    const liste = $('#suggestions');
    const etat = $('#etat-adresse');
    const f = champ.form;
    let resultats = [], actif = -1, minuterieAdresse = null, demande = 0;
    if (R.aUnPoint(v)) requestAnimationFrame(() => placerMiniCarte(v.adresse.lat, v.adresse.lon));
    const fermer = () => { liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); actif = -1; };
    const montrer = () => {
      liste.innerHTML = resultats.map((r, i) => `<li id="sugg-${i}" role="option" aria-selected="${i === actif}" data-i="${i}"><b>${esc(r.libelle)}</b><small>${esc(r.contexte)}</small></li>`).join('');
      liste.hidden = !resultats.length;
      champ.setAttribute('aria-expanded', String(!!resultats.length));
      if (actif >= 0) champ.setAttribute('aria-activedescendant', `sugg-${actif}`); else champ.removeAttribute('aria-activedescendant');
    };
    const choisir = (i) => {
      const r = resultats[i];
      if (!r) return;
      champ.value = r.libelle;
      f.lat.value = r.lat; f.lon.value = r.lon; f.ville.value = r.ville; f.cp.value = r.cp;
      etat.textContent = 'Adresse placée sur la carte.';
      fermer();
      placerMiniCarte(r.lat, r.lon);
    };
    champ.addEventListener('input', () => {
      f.lat.value = ''; f.lon.value = '';
      etat.textContent = 'Choisis une adresse proposée pour la placer sur la carte.';
      clearTimeout(minuterieAdresse);
      const q = champ.value.trim();
      if (q.length < 3) { resultats = []; return fermer(); }
      minuterieAdresse = setTimeout(async () => {
        const n = ++demande;
        etat.textContent = 'Recherche…';
        try {
          const r = await chercherAdresses(q);
          if (n !== demande) return;
          resultats = r; actif = -1; montrer();
          etat.textContent = r.length ? `${pluriel(r.length, 'adresse proposée', 'adresses proposées')} : flèches pour choisir, Entrée pour valider.` : 'Aucune adresse trouvée en France.';
        } catch { if (n === demande) etat.textContent = 'Service d\'adresses indisponible : l\'adresse est gardée sans être placée sur la carte.'; }
      }, 250);
    });
    champ.addEventListener('keydown', (e) => {
      if (liste.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); actif = (actif + 1) % resultats.length; montrer(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); actif = (actif - 1 + resultats.length) % resultats.length; montrer(); }
      else if (e.key === 'Enter') { e.preventDefault(); choisir(actif >= 0 ? actif : 0); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); }
    });
    liste.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); choisir(Number(li.dataset.i)); } });
    champ.addEventListener('blur', () => setTimeout(fermer, 150));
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
  // Guide des grands principes : s'ouvre seul une fois par compte (E.tutorielVu, synchronisé avec les
  // données), puis reste accessible par le bouton « ? » de l'en-tête et par les réglages.
  function modaleTutoriel(auto = false) {
    const blocs = [
      ['rose', 'Note le colis', 'Touche <b>Je reçois un colis</b> ou <b>J\'envoie un colis</b>. Pour un colis reçu, choisis l\'expéditeur dans ta liste ou tape un nouveau nom : il y est ajouté. Pour un colis envoyé, seule l\'adresse du destinataire compte.'],
      ['beurre', 'Relais et adresse', 'Coche <b>Point relais</b> pour choisir le réseau et noter le nom du relais. Tape l\'adresse et choisis-la dans les propositions de l\'API Adresse : le point apparaît sur la carte. Note la date limite de retrait : une alerte s\'affiche 2 jours avant.'],
      ['ciel', 'Suivi à la main', 'Le numéro de suivi et le transporteur font un lien direct vers sa page de suivi. Rien n\'est relevé automatiquement : à chaque nouvelle, touche <b>Passer à…</b>. Chaque changement de statut est daté dans l\'historique.'],
      ['sable', 'La carte', 'Une épingle par lieu : goutte pour un colis reçu, carré pour un colis envoyé, couleur du statut. Les lieux proches se regroupent avec un compteur : touche pour zoomer. Plusieurs colis au même relais partagent une seule fiche. Le <b>Calendrier</b> place chaque colis au jour de sa livraison estimée.'],
      ['rose', 'Tes réglages', 'Renomme, ajoute, colore et range tes statuts, pour les colis reçus et envoyés. Le dernier statut clôt le colis : il sert aux délais moyens par transporteur et par relais de l\'onglet <b>Statistiques</b>.'],
    ];
    const corps = `
      <p>Ton suivi rassemble tous tes colis, reçus et envoyés, avec leur relais, leur numéro et leur date limite. Ton rôle : noter le colis et faire avancer son statut quand tu as des nouvelles.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé : tu les retrouves sur tous tes appareils.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiere = auto && !E.colis.length;
    const pied = premiere
      ? '<button class="btn primaire" value="nouveau">Ajouter mon premier colis</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'nouveau') setTimeout(() => modaleColis(null, 'recu'), 0); });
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
      <p>Enregistre ton suivi sur ton écran d'accueil : il s'ouvre ensuite d'un geste, en plein écran, comme une application, sans rien télécharger dans un magasin d'applications.</p>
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
    const c = id && E ? colis(id) : null;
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
      case 'exporter': telecharger(JSON.stringify(E, null, 2), 'application/json', `suivi-colis-${auj()}.json`); break;
      case 'csv': telecharger('﻿' + R.versCsv(E), 'text/csv;charset=utf-8', `colis-${auj()}.csv`); break;
      case 'fermer': modale().close(); break;
      case 'nouveau': modaleColis(null, el.dataset.sens); break;
      case 'colis': case 'detail-colis': if (c) { if (carte) carte.closePopup(); modaleColis(c.id); } break;
      case 'etape': if (c) etapeSuivante(c); break;
      case 'colis-suppr': if (c && confirm(`Supprimer « ${c.contenu || 'ce colis'} » et son historique ?`)) { retenir(); E.colis = E.colis.filter((x) => x.id !== c.id); modale().close(); sauver(); rendre(); toast('Colis supprimé.', { libelle: 'Annuler', faire: annuler }); } break;
      case 'filtre-liste': affichage.liste = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'filtre-mode': affichage.mode = el.dataset.valeur === 'kanban' ? 'kanban' : 'liste'; garderAffichage(); rendre(); break;
      case 'filtre-clos-afficher': affichage.masquerClos = false; garderAffichage(); rendre(); break;
      case 'deplacer': if (c) modaleDeplacer(c); break;
      case 'deplacer-vers': if (c) { modale().close(); changerStatutColis(c, el.dataset.statut); } break;
      case 'filtre-carte': affichage.carte = el.dataset.valeur; garderAffichage(); document.querySelectorAll('[data-action="filtre-carte"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.valeur === affichage.carte))); majCarte(true); break;
      case 'filtre-clos': affichage.masquerClos = el.checked; garderAffichage(); if (vue === 'carte') majCarte(true); else rendre(); break;
      case 'voir-tout': recadrerCarte(); break;
      case 'filtre-calendrier': affichage.calendrier = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'mois-prec': moisCal = R.moisSuivant(moisCal, -1); rendre(); break;
      case 'mois-suiv': moisCal = R.moisSuivant(moisCal, 1); rendre(); break;
      case 'mois-auj': moisCal = R.premierDuMois(auj()); rendre(); break;
      case 'jour': modaleJour(el.dataset.date); break;
      case 'voir-groupe': zoomerSur(el.dataset.cle); break;
      case 'voir-lieu': if (c) voirColisSurCarte(c); break;
      case 'statut-monter': case 'statut-descendre': retenir(); R.deplacer(E.statuts[el.dataset.sens], i, action === 'statut-monter' ? -1 : 1); sauver(); rendre(); toast('Ordre des statuts modifié.', { libelle: 'Annuler', faire: annuler }); break;
      case 'statut-suppr': { const s = E.statuts[el.dataset.sens][i]; retenir(); E.statuts[el.dataset.sens].splice(i, 1); E.colis.forEach((x) => { if (x.sens === el.dataset.sens) x.historique = x.historique.filter((h) => h.statut !== s.id); }); sauver(); rendre(); toast(`Statut « ${s.nom} » supprimé.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'nom-monter': retenir(); R.deplacer(E[el.dataset.liste], i, -1); sauver(); rendre(); break;
      case 'nom-suppr': { const n = E[el.dataset.liste][i]; retenir(); E[el.dataset.liste].splice(i, 1); sauver(); rendre(); toast(`« ${n} » retiré de la liste.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'tr-ajout': retenir(); E.transporteurs.push({ id: R.nouvelId(), nom: 'Nouveau transporteur', lien: '' }); sauver(); rendre(); document.querySelector(`[data-champ="tr-nom"][data-i="${E.transporteurs.length - 1}"]`)?.focus(); break;
      case 'tr-suppr': { const t = E.transporteurs[i]; retenir(); E.transporteurs.splice(i, 1); sauver(); rendre(); toast(`« ${t.nom} » retiré.`, { libelle: 'Annuler', faire: annuler }); break; }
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
    if (!modale().open && vue === 'colis') rendre(); // les comptes à rebours ont pu changer
  });
  window.addEventListener('beforeunload', (e) => { if (etatSync === 'attente' || etatSync === 'envoi') { envoyer(); e.preventDefault(); } });

  // ---------- Démarrage ----------
  async function init() {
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
  window.__colis = { etat: () => E, regles: R };
  init();
})();
