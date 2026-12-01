// Gestionnaire de projets complet QME : plusieurs projets, phases, tâches et sous-tâches, liste, Kanban, mes tâches,
// roue d'actions et recherche globale. Données synchronisées par clé de licence ; en cas de modifications sur deux
// appareils, fusion tâche par tâche (la plus récente l'emporte).
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.PJT;
  const API = '/api/templates';
  const PRODUIT = 'PJT';
  const CLE_CODE = 'qme-pjt-code';
  const CLE_CACHE = 'qme-pjt-cache';
  const CLE_DEMO = 'qme-pjt-demo';
  const CLE_AFFICHAGE = 'qme-pjt-affichage';
  const CODE_DEMO = 'DEMO';
  const CLE_ACCUEIL = 'qme-pjt-ecran-accueil';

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
  const ms = () => Date.now();
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => R.versDate(s).toLocaleDateString('fr-FR', o);
  const fmtLong = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
  const pourcent = (x) => `${Math.round(x * 100)} %`;
  const heures = (n) => `${String(n).replace('.', ',')} h`;
  const MQ_TEL = matchMedia('(max-width: 720px)');
  const estTel = () => MQ_TEL.matches;
  const teinte = (id) => B.couleurs.find((c) => c.id === id) || B.couleurs[0];
  const styleCouleur = (id) => { const c = teinte(id); return `--c:${c.hex};--p:${c.teinte};--t:${c.texte}`; };
  const projet = (id) => E.projets.find((p) => p.id === id);
  const tache = (id) => E.taches.find((t) => t.id === id);
  const personne = (id) => E.personnes.find((p) => p.id === id);
  const initiales = (nom) => String(nom || '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join('') || '?';
  const majuscule = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const NOMS_SANTE = { ok: 'Dans les temps', vigilance: 'Échéance proche', retard: 'En retard' };

  // ---------- État ----------
  let E = null;
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true };
  let vue = 'projets';
  let annulation = null;
  // Préférences d'affichage propres à cet appareil (jamais enregistrées dans les données).
  const affichage = Object.assign({ projet: 'tous', personne: '', echeance: '', masquerClos: false, mes: '', archives: false }, stock.lire(CLE_AFFICHAGE) || {});
  const garderAffichage = () => stock.ecrire(CLE_AFFICHAGE, affichage);

  const etatVide = () => R.normaliserEtat(null, auj(), B);
  const normaliser = (d) => R.normaliserEtat(d, auj(), B);

  function retenir() { annulation = structuredClone(E); }
  function annuler() {
    if (!annulation) return;
    // Les éléments recréés par l'annulation redeviennent plus récents que leur suppression.
    const t = ms();
    const restaures = annulation;
    for (const c of ['projets', 'taches', 'personnes']) restaures[c].forEach((x) => { if (!E[c].some((y) => y.id === x.id)) { x.maj = t; delete restaures.supprimes[x.id]; } });
    E = restaures; annulation = null;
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
    R.purgerSupprimes(E, ms());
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
        // Un autre appareil a enregistré entre-temps : fusion entité par entité, puis renvoi de la version fusionnée.
        E = normaliser(R.fusionner(E, normaliser(corps.donnees)));
        session.base = corps.donnees.majLe;
        cache(true);
        aRenvoyer = true;
        if (!modale().open) rendre();
        toast('Les modifications d\'un autre appareil ont été fusionnées avec les tiennes.');
      } else if (statut === 401) {
        deconnecter('Ce code d\'accès n\'est plus valide.');
        return;
      } else if (statut === 413) {
        toast('Tes données dépassent la taille maximale d\'enregistrement. Archive et exporte d\'anciens projets, puis supprime-les.');
        throw new Error('413');
      } else if (statut !== 200) {
        throw new Error(String(statut));
      } else {
        session.base = corps.majLe;
        cache(false);
      }
      majSync(aRenvoyer ? 'attente' : 'ok');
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
  // Code interne (PJT-…) : 3 lettres dont au moins une hors de A–F, ce qu'une clé Gumroad hexadécimale ne peut pas être.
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
    if (c && c.code === session.code && c.nonEnvoye && c.etat) {
      // Modifications locales jamais envoyées : fusionnées avec la version du serveur, puis envoyées.
      E = donnees && c.base !== donnees.majLe ? normaliser(R.fusionner(normaliser(c.etat), normaliser(donnees))) : normaliser(c.etat);
      session.base = donnees?.majLe ?? null;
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
    fermerRoue();
    document.body.classList.remove('app');
    ecranConnexion(message);
  }

  // ---------- Données de démonstration ----------
  // Petite agence fictive « Atelier Ondine » (5 personnes) : 4 projets en cours à des stades différents et 1 projet
  // archivé. Dates relatives à aujourd'hui ; chaque état visible est présent (retard, aujourd'hui, bientôt, terminé,
  // sous-tâches, check-list, jalons, tâche sans responsable, projet dont la fin prévue dépasse la date cible).
  function donneesDemo() {
    const t = auj();
    const d = (n) => (n === null ? '' : R.ajout(t, n));
    const personnes = [
      { id: 'claire', nom: 'Claire Martin', role: 'Chef de projet', couleur: 'terracotta', capacite: 35, cout: 55 },
      { id: 'hugo', nom: 'Hugo Petit', role: 'Graphiste', couleur: 'bleu', capacite: 35, cout: 42 },
      { id: 'sarah', nom: 'Sarah Benali', role: 'Développeuse', couleur: 'vert', capacite: 35, cout: 48 },
      { id: 'thomas', nom: 'Thomas Leroy', role: 'Chargé de communication', couleur: 'ocre', capacite: 28, cout: 38 },
      { id: 'ines', nom: 'Inès Moreau', role: 'Prestataire logistique', couleur: 'prune', capacite: 14, cout: 60 },
    ];
    const projets = [
      { id: 'salon', nom: 'Salon Habitat & Création', couleur: 'terracotta', etat: 'actif', responsable: 'claire', debut: d(-40), fin: d(24), description: 'Stand de 24 m² au salon régional de l\'habitat : conception, fabrication, communication et tenue du stand sur 3 jours.', phases: [{ id: 'prep', nom: 'Préparation' }, { id: 'com', nom: 'Communication' }, { id: 'log', nom: 'Logistique' }, { id: 'jourj', nom: 'Jour J' }] },
      { id: 'site', nom: 'Refonte du site web', couleur: 'bleu', etat: 'actif', responsable: 'sarah', debut: d(-55), fin: d(30), description: 'Nouveau site vitrine avec prise de rendez-vous en ligne et pages par service.', phases: [{ id: 'cadrage', nom: 'Cadrage' }, { id: 'maquettes', nom: 'Maquettes' }, { id: 'dev', nom: 'Développement' }, { id: 'recette', nom: 'Recette et mise en ligne' }] },
      { id: 'demenagement', nom: 'Déménagement des bureaux', couleur: 'ocre', etat: 'actif', responsable: 'claire', debut: d(-20), fin: d(12), description: 'Passage de 80 à 140 m², même quartier. Bail signé, travaux de peinture prévus.', phases: [{ id: 'avant', nom: 'Avant le jour J' }, { id: 'jour', nom: 'Jour du déménagement' }, { id: 'apres', nom: 'Après' }] },
      { id: 'gamme', nom: 'Lancement de la gamme Printemps', couleur: 'vert', etat: 'preparation', responsable: 'thomas', debut: d(5), fin: d(75), description: 'Collection de 12 objets de décoration : shooting, catalogue, boutique en ligne et soirée de lancement.', phases: [{ id: 'produit', nom: 'Produit' }, { id: 'lancement', nom: 'Lancement' }] },
      { id: 'inventaire', nom: 'Inventaire annuel', couleur: 'encre', etat: 'termine', responsable: 'ines', debut: d(-90), fin: d(-60), description: 'Comptage du stock et rapprochement avec la comptabilité.', phases: [], archive: true },
    ];
    // [projet, phase, titre, responsable, début, échéance, statut, options]
    const L = [
      ['salon', 'prep', 'Réserver l\'emplacement du stand', 'claire', -40, -35, 'termine', { charge: 2, etiquettes: ['Administratif'] }],
      ['salon', 'prep', 'Concevoir le stand', 'hugo', -30, -12, 'termine', { charge: 16, sous: [['Plan au sol 3D', 'termine'], ['Choix des matériaux', 'termine'], ['Validation par la direction', 'termine']] }],
      ['salon', 'prep', 'Valider le budget du stand', 'claire', -10, -9, 'termine', { charge: 1, jalon: true, etiquettes: ['Validation'] }],
      ['salon', 'prep', 'Commander le mobilier et la signalétique', 'ines', -8, -2, 'en-cours', { charge: 6, priorite: 'urgente', etiquettes: ['Achat'], note: 'Devis reçu de deux fournisseurs ; attendre le bon de commande signé.', checklist: [['Comptoir d\'accueil', true], ['Kakémonos', true], ['Écran 55 pouces', false], ['Tabourets hauts', false]] }],
      ['salon', 'com', 'Créer l\'invitation clients', 'hugo', -5, 0, 'en-cours', { charge: 5, priorite: 'haute', etiquettes: ['Communication', 'Client'] }],
      ['salon', 'com', 'Envoyer l\'invitation par e-mail', 'thomas', 1, 3, 'a-faire', { charge: 2, etiquettes: ['Communication'] }],
      ['salon', 'com', 'Publier le compte à rebours sur les réseaux', 'thomas', 4, 18, 'a-faire', { charge: 4, sous: [['Visuel J-15', 'a-faire'], ['Visuel J-7', 'a-faire'], ['Visuel J-1', 'a-faire']] }],
      ['salon', 'log', 'Réserver la camionnette', '', 2, 6, 'a-faire', { charge: 1, priorite: 'haute' }],
      ['salon', 'log', 'Planning de présence sur le stand', 'claire', 6, 10, 'a-faire', { charge: 2 }],
      ['salon', 'log', 'Imprimer les catalogues', 'ines', 8, 15, 'en-attente', { charge: 1, etiquettes: ['Achat'], note: 'En attente du fichier final du catalogue.' }],
      ['salon', 'jourj', 'Montage du stand', 'ines', 21, 21, 'a-faire', { charge: 8 }],
      ['salon', 'jourj', 'Ouverture du salon', 'claire', 22, 22, 'a-faire', { jalon: true }],
      ['salon', 'jourj', 'Démontage et retour du matériel', 'ines', 24, 24, 'a-faire', { charge: 6 }],

      ['site', 'cadrage', 'Atelier de cadrage avec la direction', 'sarah', -55, -54, 'termine', { charge: 4, etiquettes: ['Interne'] }],
      ['site', 'cadrage', 'Arborescence et contenus', 'thomas', -50, -40, 'termine', { charge: 10 }],
      ['site', 'maquettes', 'Maquettes des pages', 'hugo', -38, -20, 'termine', { charge: 24, sous: [['Accueil', 'termine'], ['Page service', 'termine'], ['Prise de rendez-vous', 'termine'], ['Version téléphone', 'termine']] }],
      ['site', 'maquettes', 'Validation des maquettes', 'claire', -19, -18, 'termine', { jalon: true, etiquettes: ['Validation'] }],
      ['site', 'dev', 'Intégration des pages', 'sarah', -17, 5, 'en-cours', { charge: 40, sous: [['Accueil', 'termine'], ['Pages services', 'termine'], ['Blog', 'en-cours'], ['Mentions légales', 'a-faire']] }],
      ['site', 'dev', 'Module de prise de rendez-vous', 'sarah', -6, 2, 'en-cours', { charge: 16, priorite: 'haute', checklist: [['Créneaux', true], ['Confirmation par e-mail', true], ['Annulation', false]] }],
      ['site', 'dev', 'Rédiger les textes des services', 'thomas', -12, -3, 'en-cours', { charge: 8, priorite: 'haute', etiquettes: ['Communication'] }],
      ['site', 'recette', 'Recette complète', 'claire', 8, 14, 'a-faire', { charge: 8, checklist: [['Ordinateur', false], ['Téléphone', false], ['Formulaires', false], ['Vitesse', false]] }],
      ['site', 'recette', 'Mise en ligne', 'sarah', 16, 16, 'a-faire', { jalon: true }],
      ['site', 'recette', 'Former l\'équipe à la mise à jour du site', 'sarah', 18, 20, 'a-faire', { charge: 3 }],

      ['demenagement', 'avant', 'Résilier l\'ancien bail', 'claire', -20, -18, 'termine', { charge: 1, etiquettes: ['Administratif'] }],
      ['demenagement', 'avant', 'Comparer trois déménageurs', 'ines', -15, -5, 'termine', { charge: 3, etiquettes: ['Achat'] }],
      ['demenagement', 'avant', 'Transférer la ligne internet', '', -4, 1, 'a-faire', { charge: 1, priorite: 'urgente', etiquettes: ['Administratif'], note: 'Délai annoncé par l\'opérateur : 10 jours ouvrés.' }],
      ['demenagement', 'avant', 'Plan d\'implantation des postes', 'hugo', -3, 2, 'en-cours', { charge: 4 }],
      ['demenagement', 'avant', 'Cartons et étiquetage par pièce', 'claire', 3, 9, 'a-faire', { charge: 6, sous: [['Archives', 'a-faire'], ['Matériel informatique', 'a-faire'], ['Cuisine', 'a-faire']] }],
      ['demenagement', 'jour', 'Jour du déménagement', 'ines', 10, 10, 'a-faire', { jalon: true }],
      ['demenagement', 'jour', 'Rebrancher le réseau et les postes', 'sarah', 10, 11, 'a-faire', { charge: 6 }],
      ['demenagement', 'apres', 'Changer l\'adresse partout', 'thomas', 11, 15, 'a-faire', { charge: 3, checklist: [['Site web', false], ['Factures', false], ['Fiches d\'annuaires', false], ['Signature des e-mails', false]] }],

      ['gamme', 'produit', 'Sélection finale des 12 objets', 'thomas', 5, 12, 'a-faire', { charge: 6 }],
      ['gamme', 'produit', 'Shooting photo', 'hugo', 20, 22, 'a-faire', { charge: 16 }],
      ['gamme', 'lancement', 'Catalogue de la gamme', 'hugo', 25, 45, 'a-faire', { charge: 20 }],
      ['gamme', 'lancement', 'Soirée de lancement', 'thomas', 75, 75, 'a-faire', { jalon: true }],

      ['inventaire', '', 'Compter le stock', 'ines', -90, -85, 'termine', { charge: 12 }],
      ['inventaire', '', 'Rapprocher avec la comptabilité', 'claire', -84, -70, 'termine', { charge: 6 }],
    ];
    const taches = [];
    const creer = (p, ph, titre, resp, deb, ech, statut, o = {}, parent = '') => {
      const id = `t${taches.length + 1}`;
      const fait = statut === 'termine';
      taches.push({ id, projet: p, phase: ph, parent, titre, responsable: resp, debut: d(deb), echeance: d(ech), statut, charge: o.charge ?? null, priorite: o.priorite || 'normale', etiquettes: o.etiquettes || [], jalon: !!o.jalon, note: o.note || '', checklist: (o.checklist || []).map(([x, f]) => ({ texte: x, fait: f })), faitLe: fait ? d(Math.min(ech, 0)) : '', ordre: taches.length, creeLe: d(Math.min(deb, 0) - 2), maj: 1 });
      (o.sous || []).forEach(([st, s]) => creer(p, ph, st, resp, deb, ech, s, { charge: o.charge ? Math.round(o.charge / o.sous.length) : null }, id));
    };
    L.forEach((l) => creer(...l));
    const e = R.normaliserEtat({ prenom: 'Claire', tutorielVu: false, personnes, projets: projets.map((p, i) => ({ ...p, ordre: i, creeLe: p.debut, maj: 1 })), taches }, t, B);
    e.tutorielVu = false;
    return e;
  }

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;

  function ecranConnexion(message = '') {
    document.title = 'Gestionnaire de projets complet · QME';
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        <svg class="formes" viewBox="0 0 560 200" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <rect x="20" y="24" width="210" height="34" fill="#1D4E89"/>
          <rect x="120" y="80" width="250" height="34" fill="#F5B400"/>
          <rect x="70" y="136" width="170" height="34" fill="#2E7D4F"/>
          <path d="M440 70 490 120 440 170 390 120Z" fill="#D9302A"/>
          <path d="M230 41 H270 V97 H320" fill="none" stroke="#141414" stroke-width="3" stroke-dasharray="6 6"/>
          <circle cx="440" cy="120" r="14" fill="#F0EDE6"/>
        </svg>
        <div class="accroche">
          <p class="surtitre">Gestionnaire de projets complet</p>
          <h1>Tous tes projets, du planning au budget.</h1>
          <p>Plusieurs projets, leurs phases, tâches et sous-tâches, en liste ou en Kanban, avec ce que chacun doit faire aujourd'hui. Acheté une fois, sans abonnement.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre tes projets</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après ton achat. Tes projets sont enregistrés en ligne et te suivent sur tous tes appareils.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir mes projets</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec des données d'exemple</button>
        <p class="mention">Pas encore l'outil ? <a href="/templates/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans ton e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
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
        bouton.disabled = false; bouton.textContent = 'Ouvrir mes projets'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  function ecranAccueil() {
    $('#racine').innerHTML = `<div class="accueil">
      <div class="accueil-tete"><span class="marque">${MARQUE}</span></div>
      <p class="surtitre">Bienvenue</p>
      <h1>On prépare ton espace projets.</h1>
      <p class="intro">Trois informations pour démarrer, toutes facultatives et modifiables ensuite : ton prénom, les personnes de l'équipe (à qui tu confieras des tâches) et le nom de ton premier projet.</p>
      <div class="grille-champs" style="max-width:720px">
        <label class="champ">Ton prénom <small>Pour personnaliser l'accueil.</small><input id="prenom" autocomplete="given-name" maxlength="40"></label>
        <label class="champ">Ton premier projet <small>Par exemple « Salon de printemps ».</small><input id="premier-projet" maxlength="80"></label>
        <label class="champ large">L'équipe <small>Une personne par ligne, toi compris. Laisse vide si tu travailles seul.</small><textarea id="equipe" rows="4" maxlength="2000"></textarea></label>
      </div>
      <div class="accueil-pied"><button class="btn primaire" data-action="accueil-fin">Créer mon espace</button></div>
    </div>`;
  }

  function terminerAccueil() {
    E = etatVide();
    const t = ms();
    E.prenom = String($('#prenom')?.value || '').trim().slice(0, 40);
    const noms = String($('#equipe')?.value || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 50);
    E.personnes = noms.map((nom, i) => R.normaliserPersonne({ nom, maj: t }, i, B.couleurs, B.capaciteDefaut));
    const nomProjet = String($('#premier-projet')?.value || '').trim();
    if (nomProjet) {
      const p = R.normaliserProjet({ nom: nomProjet, etat: 'actif', debut: auj(), creeLe: auj(), maj: t }, 0, B.couleurs);
      E.projets.push(p);
      affichage.projet = p.id; garderAffichage();
      vue = 'liste';
    } else vue = 'projets';
    sauver();
    demarrer();
    toast(nomProjet ? 'Ton espace est prêt. Ajoute les premières tâches de ton projet.' : 'Ton espace est prêt. Crée ton premier projet.');
  }

  // ---------- Rendu : application ----------
  const MARQUEUR = (forme, couleur) => `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">${{ rond: `<circle cx="5" cy="5" r="5" fill="${couleur}"/>`, carre: `<rect width="10" height="10" fill="${couleur}"/>`, quart: `<path d="M0 10V0a10 10 0 0 1 10 10Z" fill="${couleur}"/>`, triangle: `<path d="M5 0 10 10H0Z" fill="${couleur}"/>`, losange: `<path d="M5 0 10 5 5 10 0 5Z" fill="${couleur}"/>` }[forme]}</svg>`;
  const trait = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONES = {
    projets: MARQUEUR('carre', 'var(--rouge)'),
    liste: MARQUEUR('quart', 'var(--bleu)'),
    kanban: MARQUEUR('losange', '#7A5A8C'),
    mes: MARQUEUR('rond', 'var(--vert)'),
    reglages: MARQUEUR('triangle', 'var(--jaune)'),
    regler: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    loupe: trait('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', 18),
    plus: trait('<path d="M12 5v14M5 12h14"/>'),
    points: trait('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
    coche: trait('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    semaine: trait('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M9 3v4M15 3v4M10 15h4M12 13v4"/>'),
    personne: trait('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
    sous: trait('<path d="M6 4v9a3 3 0 0 0 3 3h9"/><path d="m15 13 3 3-3 3"/>'),
    crayon: trait('<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>'),
    colonnes: trait('<rect x="3.5" y="4" width="5" height="16" rx="1"/><rect x="10.5" y="4" width="5" height="11" rx="1"/><rect x="17.5" y="4" width="3" height="7" rx="1"/>'),
    haut: trait('<path d="m6 15 6-6 6 6"/>', 18),
    bas: trait('<path d="m6 9 6 6 6-6"/>', 18),
    suppr: trait('<path d="M6 6l12 12M18 6 6 18"/>', 18),
  };
  const ONGLETS = [['projets', 'Projets'], ['liste', 'Liste'], ['kanban', 'Kanban'], ['mes', 'Mes tâches'], ['reglages', 'Réglages']];
  const TITRES = { projets: 'Projets', liste: 'Liste des tâches', kanban: 'Kanban', mes: 'Mes tâches', reglages: 'Réglages' };

  function demarrer() {
    document.body.classList.add('app');
    const depuisUrl = location.hash.slice(1);
    if (ONGLETS.some(([id]) => id === depuisUrl)) vue = depuisUrl;
    if (affichage.projet !== 'tous' && !projet(affichage.projet)) affichage.projet = 'tous';
    $('#racine').innerHTML = `
      ${session.demo ? '<div class="bandeau-demo"><div><b>Mode démo</b><span>Données d\'exemple, gardées sur cet appareil uniquement.</span><button data-action="demo-reinit">Recommencer la démo</button><button data-action="deconnexion">J\'ai un code d\'accès</button></div></div>' : ''}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Gestionnaire<br>de projets</span>
        <nav class="onglets" aria-label="Sections">${ONGLETS.map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${nom}</span></button>`).join('')}</nav>
        <button class="btn-recherche" data-action="voir-recherche" aria-label="Rechercher (Ctrl+K)" title="Rechercher (Ctrl+K)">${ICONES.loupe}<span class="lib">Rechercher</span><kbd>Ctrl K</kbd></button>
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
    fermerRoue();
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.title = `${TITRES[vue]} · Gestionnaire de projets`;
    $('#vue').className = `vue vue-${vue}`;
    $('#vue').innerHTML = { projets: vueProjets, liste: vueListe, kanban: vueKanban, mes: vueMes, reglages: vueReglages }[vue]();
    if (vue === 'kanban') brancherKanban();
    if (vue === 'reglages') brancherReglages();
  }

  function changerVue(v) {
    vue = v;
    history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" class="forme-vide"><rect x="0" y="12" width="60" height="14" fill="var(--bleu)" opacity=".3"/><rect x="24" y="38" width="66" height="14" fill="var(--jaune)" opacity=".4"/><rect x="10" y="64" width="44" height="14" fill="var(--vert)" opacity=".3"/><path d="M78 62 90 74 78 86 66 74Z" fill="var(--rouge)" opacity=".4"/></svg>';
  const pastilleStatut = (t) => { const s = R.statutDe(E, t); return `<span class="statut" style="${styleCouleur(s.couleur)}"><i></i>${esc(s.nom)}</span>`; };
  const avatar = (pid) => { const p = personne(pid); return p ? `<span class="avatar" style="${styleCouleur(p.couleur)}" title="${esc(p.nom)}">${esc(initiales(p.nom))}</span>` : '<span class="avatar vide" title="Sans responsable">?</span>'; };
  function puceEcheance(t) {
    if (!t.echeance) return '';
    const e = R.etatEcheance(E, t, auj());
    const n = R.ecart(auj(), t.echeance);
    const lib = e === 'retard' ? `En retard · ${fmt(t.echeance)}` : e === 'aujourdhui' ? 'Aujourd\'hui' : n === 1 && e === 'bientot' ? 'Demain' : fmt(t.echeance);
    return `<span class="puce-info ${e}" title="Échéance : ${esc(fmtLong(t.echeance))}">${t.jalon ? '<i class="losange"></i>' : ''}${lib}</span>`;
  }
  const pucePriorite = (t) => (t.priorite === 'urgente' || t.priorite === 'haute' ? `<span class="puce-info prio-${t.priorite}">${t.priorite === 'urgente' ? 'Urgent' : 'Priorité haute'}</span>` : '');
  function puceProgression(t) {
    const st = R.sousTaches(E, t.id);
    const out = [];
    if (st.length) out.push(`<span class="puce-info" title="Sous-tâches terminées">${ICONES.sous.replace('width="20" height="20"', 'width="14" height="14"')}${st.filter((x) => R.estClose(E, x)).length}/${st.length}</span>`);
    if (t.checklist.length) out.push(`<span class="puce-info" title="Points de la check-list cochés">☑ ${t.checklist.filter((c) => c.fait).length}/${t.checklist.length}</span>`);
    return out.join('');
  }
  const nomProjet = (t) => { const p = projet(t.projet); return p ? `<span class="projet-nom" style="${styleCouleur(p.couleur)}"><i></i>${esc(p.nom)}</span>` : ''; };
  const selectProjet = () => `<label class="champ">Projet<select data-action="filtre-projet"><option value="tous">Tous les projets</option>${R.projetsActifs(E).map((p) => `<option value="${p.id}" ${affichage.projet === p.id ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}</select></label>`;
  const selectPersonne = (action, valeur, tous = 'Tout le monde', avecSans = true) => `<label class="champ">Responsable<select data-action="${action}"><option value="">${tous}</option>${E.personnes.map((p) => `<option value="${p.id}" ${valeur === p.id ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}${avecSans ? `<option value="personne" ${valeur === 'personne' ? 'selected' : ''}>Sans responsable</option>` : ''}</select></label>`;

  // Une ligne de tâche (liste et « Mes tâches »).
  function ligneTache(t, { avecProjet = false, sous = false } = {}) {
    const close = R.estClose(E, t);
    const parent = t.parent && !sous ? tache(t.parent) : null;
    return `<li class="tache${sous ? ' sous' : ''}${close ? ' close' : ''}" data-tache="${t.id}" style="${styleCouleur(projet(t.projet)?.couleur)}">
      <button class="cocher" role="checkbox" aria-checked="${close}" data-action="cocher" data-id="${t.id}" aria-label="${close ? 'Rouvrir' : 'Terminer'} « ${esc(t.titre)} »"><span></span></button>
      <div class="corps-tache">
        <button class="titre-tache" data-action="detail-tache" data-id="${t.id}">${t.jalon ? '<i class="losange" title="Jalon"></i>' : ''}${esc(t.titre)}</button>
        <div class="infos-tache">${avecProjet ? nomProjet(t) : ''}${parent ? `<span class="puce-info" title="Sous-tâche de">↳ ${esc(parent.titre)}</span>` : ''}${pucePriorite(t)}${puceEcheance(t)}${puceProgression(t)}${t.etiquettes.map((x) => `<span class="puce-info">${esc(x)}</span>`).join('')}</div>
      </div>
      ${pastilleStatut(t)}
      ${avatar(t.responsable)}
      <button class="btn-roue" data-action="voir-roue" data-id="${t.id}" aria-label="Actions pour « ${esc(t.titre)} »" title="Actions (clic droit ou appui long)">${ICONES.points}</button>
    </li>`;
  }

  // Liste de tâches avec leurs sous-tâches sous le parent ; une sous-tâche dont le parent est filtré s'affiche seule.
  const cleChrono = (t) => t.debut || t.echeance || '9999';
  const triChrono = (a, b) => cleChrono(a).localeCompare(cleChrono(b)) || String(a.echeance || '9').localeCompare(String(b.echeance || '9')) || R.parOrdre(a, b);
  function listeTaches(taches, options = {}) {
    const ids = new Set(taches.map((t) => t.id));
    const hauts = taches.filter((t) => !t.parent || !ids.has(t.parent)).sort(triChrono);
    return hauts.map((t) => ligneTache(t, options) + taches.filter((x) => x.parent === t.id).sort(R.parOrdre).map((x) => ligneTache(x, { ...options, sous: true })).join('')).join('');
  }

  // ---------- Projets (portefeuille) ----------
  function carteProjet(p) {
    const r = R.resumeProjet(E, p.id, auj());
    const sante = R.santeProjet(E, p, auj());
    const etat = B.etatsProjet.find((x) => x.id === p.etat);
    const resp = personne(p.responsable);
    const depasse = p.fin && r.finPrevue && r.finPrevue > p.fin;
    return `<article class="projet${p.archive ? ' archive' : ''}" style="${styleCouleur(p.couleur)}">
      <div class="projet-tete">
        <div><h2><button data-action="voir-projet" data-id="${p.id}">${esc(p.nom)}</button></h2>
        <div class="projet-meta"><span class="statut" style="${styleCouleur(etat.couleur)}"><i></i>${etat.nom}</span>${p.archive ? '<span class="puce-info">Archivé</span>' : `<span class="sante ${sante}"><i></i>${NOMS_SANTE[sante]}</span>`}</div></div>
        ${resp ? avatar(resp.id) : ''}
      </div>
      <div><div class="avancement"><span>Avancement</span><b>${pourcent(r.ratio)}</b></div><div class="barre-avancement" role="progressbar" aria-valuenow="${Math.round(r.ratio * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="Avancement de ${esc(p.nom)}"><span style="width:${(r.ratio * 100).toFixed(1)}%"></span></div></div>
      <div class="projet-chiffres">
        <div><b>${r.ouvertes}</b><span>${r.ouvertes > 1 ? 'tâches ouvertes' : 'tâche ouverte'}</span></div>
        <div><b>${r.faites}</b><span>${r.faites > 1 ? 'terminées' : 'terminée'}</span></div>
        <div class="${r.retard ? 'alerte-chiffre' : ''}"><b>${r.retard}</b><span>en retard</span></div>
      </div>
      <div class="projet-prochain">
        ${r.prochaine ? `<span>Prochaine échéance : <b>${esc(r.prochaine.titre)}</b> · ${fmt(r.prochaine.echeance)}</span>` : ''}
        ${r.prochainJalon ? `<span><i class="losange"></i> Jalon : <b>${esc(r.prochainJalon.titre)}</b> · ${fmt(r.prochainJalon.echeance)}</span>` : ''}
        ${p.fin ? `<span>Date cible : <b>${fmt(p.fin, { day: 'numeric', month: 'short', year: 'numeric' })}</b>${depasse ? ` · <b style="color:#8A3322">fin prévue ${fmt(r.finPrevue)}</b>` : ''}</span>` : ''}
        ${!r.total ? '<span>Aucune tâche pour l\'instant.</span>' : ''}
      </div>
      <div class="projet-pied">
        ${p.archive
          ? `<button class="btn petit" data-action="projet-restaurer" data-id="${p.id}">Restaurer</button><button class="btn petit" data-action="detail-projet" data-id="${p.id}">Fiche</button>`
          : `<button class="btn petit" data-action="voir-projet" data-id="${p.id}">Tâches</button><button class="btn petit" data-action="voir-kanban" data-id="${p.id}">Kanban</button><button class="btn petit" data-action="detail-projet" data-id="${p.id}">Fiche</button>`}
      </div>
    </article>`;
  }

  function vueProjets() {
    const actifs = R.projetsActifs(E);
    const archives = E.projets.filter((p) => p.archive);
    const enRetard = actifs.filter((p) => R.santeProjet(E, p, auj()) === 'retard').length;
    const tete = `<div class="vue-tete"><div><h1>Projets</h1><p>${actifs.length ? `${pluriel(actifs.length, 'projet en cours', 'projets en cours')}${enRetard ? `, dont ${enRetard} en retard` : ''}.` : 'Ton portefeuille de projets.'}</p></div>
      <div class="actions"><button class="btn primaire" data-action="nouveau-projet">${ICONES.plus}Nouveau projet</button></div></div>`;
    if (!E.projets.length) {
      return `${tete}<div class="vide-etat" style="margin-top:18px">${FORME_VIDE}<div><h2>Aucun projet pour l'instant</h2><p>Un projet rassemble ses phases, ses tâches et son équipe. Commence par lui donner un nom et une date cible.</p><button class="btn primaire" data-action="nouveau-projet">Créer mon premier projet</button></div></div>`;
    }
    return `${tete}
      <div class="portefeuille" style="margin-top:18px">${actifs.map(carteProjet).join('') || '<p class="vide-liste">Tous tes projets sont archivés.</p>'}</div>
      ${archives.length ? `<div class="bascule-archives"><button class="btn petit" data-action="filtre-archives" aria-expanded="${affichage.archives}">${affichage.archives ? 'Masquer' : 'Voir'} les projets archivés (${archives.length})</button></div>
        ${affichage.archives ? `<div class="portefeuille" style="margin-top:14px">${archives.map(carteProjet).join('')}</div>` : ''}` : ''}`;
  }

  // ---------- Liste ----------
  const filtresListe = () => ({ projet: affichage.projet, personne: affichage.personne, echeance: affichage.echeance, masquerClos: affichage.masquerClos });
  function outilsFiltres() {
    return `<div class="outils filtres">
      ${selectProjet()}
      ${selectPersonne('filtre-personne', affichage.personne)}
      <div class="segments" role="group" aria-label="Échéance">${[['', 'Toutes'], ['retard', 'En retard'], ['semaine', '7 prochains jours']].map(([v, l]) => `<button type="button" class="segment" data-action="filtre-echeance" data-valeur="${v}" aria-pressed="${affichage.echeance === v}">${l}</button>`).join('')}</div>
      <label class="case"><input type="checkbox" data-action="filtre-clos" ${affichage.masquerClos ? 'checked' : ''}> Masquer les tâches terminées</label>
    </div>`;
  }
  const ajoutRapide = (p, ph = '', statut = '') => `<form class="ajout-rapide" data-projet="${p}" data-phase="${ph}" data-statut="${statut}"><label class="sr-only" for="ajout-${p}-${ph}-${statut}">Nouvelle tâche</label><input id="ajout-${p}-${ph}-${statut}" name="titre" maxlength="160" placeholder="+ Ajouter une tâche, puis Entrée" autocomplete="off"></form>`;

  function vueListe() {
    const actifs = R.projetsActifs(E);
    const tete = `<div class="vue-tete"><div><h1>Liste des tâches</h1><p>Par projet et par phase. Coche une tâche pour la terminer ; ${estTel() ? 'appui long' : 'clic droit'} ou <b>⋯</b> pour la roue d'actions.</p></div>
      <div class="actions"><button class="btn primaire" data-action="nouvelle-tache" ${actifs.length ? '' : 'disabled'}>${ICONES.plus}Nouvelle tâche</button></div></div>`;
    if (!actifs.length) return `${tete}<div class="vide-etat" style="margin-top:18px">${FORME_VIDE}<div><h2>Crée d'abord un projet</h2><p>Les tâches sont rangées par projet.</p><button class="btn primaire" data-action="nouveau-projet">Créer un projet</button></div></div>`;
    const filtrees = R.tachesFiltrees(E, filtresListe(), auj());
    const filtreActif = affichage.personne || affichage.echeance || affichage.masquerClos;
    const blocs = actifs.filter((p) => affichage.projet === 'tous' || p.id === affichage.projet).map((p) => {
      const ts = filtrees.filter((t) => t.projet === p.id);
      if (!ts.length && filtreActif && affichage.projet === 'tous') return '';
      const groupes = p.phases.length ? [...p.phases.map((ph) => [ph.id, ph.nom]), ['', 'Sans phase']] : [['', '']];
      const corps = groupes.map(([id, nom]) => {
        const g = ts.filter((t) => t.phase === id);
        if (id === '' && nom && !g.length) return '';
        return `${nom ? `<h3 class="phase-titre">${esc(nom)}</h3>` : ''}<ul class="taches">${listeTaches(g) || (filtreActif ? '<li class="vide-liste" style="border:0">Aucune tâche avec ces filtres.</li>' : '')}${filtreActif ? '' : ajoutRapide(p.id, id)}</ul>`;
      }).join('');
      const r = R.resumeProjet(E, p.id, auj());
      return `<section class="bloc-projet" style="${styleCouleur(p.couleur)}"><h2><i></i><button class="titre-tache" style="font-size:inherit" data-action="detail-projet" data-id="${p.id}">${esc(p.nom)}</button><small>${pourcent(r.ratio)} · ${pluriel(r.ouvertes, 'ouverte', 'ouvertes')}</small></h2>${corps}</section>`;
    }).join('');
    return `${tete}${outilsFiltres()}${blocs || '<p class="vide-liste">Aucune tâche ne correspond à ces filtres.</p>'}`;
  }

  // ---------- Kanban ----------
  function carteTache(t) {
    const st = R.sousTaches(E, t.id);
    const av = R.avancementTache(E, t);
    return `<li class="carte-tache" draggable="true" data-tache="${t.id}" style="${styleCouleur(projet(t.projet)?.couleur)}">
      <button class="titre-tache" data-action="detail-tache" data-id="${t.id}">${t.jalon ? '<i class="losange" title="Jalon"></i>' : ''}${esc(t.titre)}</button>
      ${affichage.projet === 'tous' ? `<div class="infos-tache">${nomProjet(t)}</div>` : ''}
      ${st.length || t.checklist.length ? `<div class="mini-avancement" title="${pourcent(av)}"><span style="width:${(av * 100).toFixed(0)}%"></span></div>` : ''}
      <div class="carte-pied">${avatar(t.responsable)}${pucePriorite(t)}${puceEcheance(t)}${puceProgression(t)}<button class="btn-roue" data-action="voir-roue" data-id="${t.id}" aria-label="Actions pour « ${esc(t.titre)} »">${ICONES.points}</button></div>
    </li>`;
  }

  function vueKanban() {
    const actifs = R.projetsActifs(E);
    const tete = `<div class="vue-tete"><div><h1>Kanban</h1><p>${estTel() ? 'Fais défiler les colonnes ; la roue d\'actions (appui long ou ⋯) change le statut.' : 'Glisse une carte d\'une colonne à l\'autre pour changer son statut.'} Choisis un projet pour ajouter des tâches directement dans une colonne.</p></div>
      <div class="actions"><button class="btn primaire" data-action="nouvelle-tache" ${actifs.length ? '' : 'disabled'}>${ICONES.plus}Nouvelle tâche</button></div></div>`;
    if (!actifs.length) return `${tete}<div class="vide-etat" style="margin-top:18px">${FORME_VIDE}<div><h2>Crée d'abord un projet</h2><p>Le Kanban montre les tâches de tes projets par statut.</p><button class="btn primaire" data-action="nouveau-projet">Créer un projet</button></div></div>`;
    // Une carte par tâche de premier niveau ; ses sous-tâches se lisent dans sa barre d'avancement. Une sous-tâche
    // n'a sa propre carte que si son parent est écarté par les filtres.
    const ts = R.tachesFiltrees(E, { projet: affichage.projet, personne: affichage.personne }, auj());
    const ids = new Set(ts.map((t) => t.id));
    const cartes = ts.filter((t) => !t.parent || !ids.has(t.parent));
    return `${tete}
      <div class="outils filtres">${selectProjet()}${selectPersonne('filtre-personne', affichage.personne)}</div>
      <div class="kanban">${R.colonnesKanban(E, cartes).map(({ statut, taches }) => `<section class="colonne" data-statut="${statut.id}" style="${styleCouleur(statut.couleur)}" aria-label="${esc(statut.nom)}">
        <div class="colonne-tete">${esc(statut.nom)}<span>${taches.length}</span></div>
        <ul class="cartes" style="display:flex;flex-direction:column;gap:8px">${taches.map(carteTache).join('')}</ul>
        ${affichage.projet !== 'tous' && !statut.clos ? ajoutRapide(affichage.projet, '', statut.id) : ''}
      </section>`).join('')}</div>`;
  }

  let glisse = null;
  function brancherKanban() {
    const k = $('.kanban');
    if (!k) return;
    k.addEventListener('dragstart', (e) => { const c = e.target.closest('.carte-tache'); if (!c) return; glisse = c.dataset.tache; c.classList.add('glisse'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', glisse); });
    k.addEventListener('dragend', () => { glisse = null; document.querySelectorAll('.glisse,.survol').forEach((x) => x.classList.remove('glisse', 'survol')); });
    k.addEventListener('dragover', (e) => { const col = e.target.closest('.colonne'); if (!col || !glisse) return; e.preventDefault(); document.querySelectorAll('.survol').forEach((x) => x !== col && x.classList.remove('survol')); col.classList.add('survol'); });
    k.addEventListener('drop', (e) => {
      const col = e.target.closest('.colonne');
      if (!col || !glisse) return;
      e.preventDefault();
      // Insérée avant la première carte dont le milieu est sous le pointeur.
      const avant = [...col.querySelectorAll('.carte-tache')].find((c) => c.dataset.tache !== glisse && e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
      const t = tache(glisse);
      if (!t) return;
      retenir();
      R.deplacerKanban(E, t.id, col.dataset.statut, avant?.dataset.tache || null, auj(), ms());
      sauver(); rendre();
      toast(`« ${t.titre} » : ${R.statutDe(E, t).nom}.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  // ---------- Mes tâches ----------
  function vueMes() {
    if (affichage.mes && !personne(affichage.mes)) affichage.mes = '';
    const g = R.mesTaches(E, affichage.mes, auj());
    const p = personne(affichage.mes);
    const total = g.retard.length + g.aujourdhui.length + g.semaine.length + g.enCours.length;
    const bloc = (cle, titre, liste, vide) => `<section class="groupe-mes ${cle}" id="mes-${cle}"><h2>${titre}<span>${liste.length}</span></h2>${liste.length ? `<ul class="taches">${liste.map((t) => ligneTache(t, { avecProjet: true })).join('')}</ul>` : `<p class="vide-liste">${vide}</p>`}</section>`;
    const salut = E.prenom && (!p || p.nom.split(' ')[0] === E.prenom) ? `Bonjour ${esc(E.prenom)}, ` : '';
    return `<div class="vue-tete"><div><h1>Mes tâches</h1><p class="bonjour">${salut}nous sommes le ${fmtLong(auj())}. ${p ? `Tâches de ${esc(p.nom)}.` : 'Tâches de toute l\'équipe.'}</p></div></div>
      <div class="outils filtres">${E.personnes.length ? selectPersonne('filtre-mes', affichage.mes, 'Toute l\'équipe', false) : ''}</div>
      <div class="tuiles-mes">${[['retard', 'en retard', g.retard], ['aujourdhui', 'pour aujourd\'hui', g.aujourdhui], ['semaine', 'dans les 7 jours', g.semaine], ['enCours', 'en cours', g.enCours]].map(([c, l, x]) => `<button class="t-${c}" data-action="voir-groupe" data-groupe="${c}"><b>${x.length}</b><span>${l}</span></button>`).join('')}</div>
      ${total ? '' : `<div class="vide-etat" style="margin-bottom:22px">${FORME_VIDE}<div><h2>Rien d'urgent</h2><p>Aucune tâche en retard, pour aujourd'hui ou pour la semaine${p ? ` confiée à ${esc(p.nom)}` : ''}.</p></div></div>`}
      ${bloc('retard', 'En retard', g.retard, 'Aucune tâche en retard.')}
      ${bloc('aujourdhui', 'Aujourd\'hui', g.aujourdhui, 'Rien d\'échu aujourd\'hui.')}
      ${bloc('semaine', 'Dans les 7 prochains jours', g.semaine, 'Rien d\'échu cette semaine.')}
      ${bloc('enCours', 'En cours, échéance plus lointaine', g.enCours, 'Aucune autre tâche commencée.')}`;
  }

  // ---------- Réglages ----------
  function vueReglages() {
    const utilise = (sid) => E.taches.some((t) => t.statut === sid);
    const clos = E.statuts.filter((s) => s.clos).length;
    return `
      <div class="vue-tete"><div><h1>Réglages</h1><p>L'équipe, les colonnes du Kanban et les étiquettes. Chaque changement est enregistré aussitôt.</p></div></div>
      <div class="grille-reglages">
        <section class="groupe"><h3>Équipe</h3><p class="aide">Les personnes à qui tu confies des tâches. La capacité (heures par semaine) et le coût horaire servent au calcul de la charge et du budget.</p>
          <ul>${E.personnes.map((p) => `<li class="ligne-reglage"><button class="personne-ligne titre-tache" data-action="detail-personne" data-id="${p.id}">${avatar(p.id)}<span><b>${esc(p.nom)}</b><small>${esc(p.role || 'Rôle non précisé')} · ${heures(p.capacite)} / sem.${p.cout != null ? ` · ${String(p.cout).replace('.', ',')} € / h` : ''}</small></span></button>
            <span class="boutons"><button class="btn-icone petit" data-action="personne-suppr" data-id="${p.id}" aria-label="Retirer ${esc(p.nom)}">${ICONES.suppr}</button></span></li>`).join('') || '<li class="aide">Aucune personne pour l\'instant.</li>'}</ul>
          <form class="form-ajout" data-ajout="personne"><label class="sr-only" for="nouvelle-personne">Nom de la personne</label><input id="nouvelle-personne" name="nom" maxlength="60" placeholder="Prénom et nom"><button class="btn petit">Ajouter</button></form></section>
        <section class="groupe"><h3>Colonnes du Kanban (statuts)</h3><p class="aide">Dans l'ordre du Kanban. Une colonne cochée « clôt » la tâche : elle compte comme terminée. Une colonne utilisée par une tâche ne peut pas être supprimée.</p>
          <ul>${E.statuts.map((s, i) => `<li class="ligne-reglage" style="${styleCouleur(s.couleur)}"><span style="display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:6px">
              <label class="champ"><span class="sr-only">Nom de la colonne ${i + 1}</span><input data-champ="statut-nom" data-i="${i}" value="${esc(s.nom)}" maxlength="40"></label>
              <label class="champ"><span class="sr-only">Couleur de ${esc(s.nom)}</span><select data-champ="statut-couleur" data-i="${i}">${B.couleurs.map((c) => `<option value="${c.id}" ${c.id === s.couleur ? 'selected' : ''}>${c.nom}</option>`).join('')}</select></label>
              <label class="case filtre" style="grid-column:1/-1"><input type="checkbox" data-champ="statut-clos" data-i="${i}" ${s.clos ? 'checked' : ''} ${s.clos && clos === 1 ? 'disabled' : ''}> Clôt la tâche</label></span>
            <span class="boutons"><button class="btn-icone petit" data-action="statut-monter" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Monter ${esc(s.nom)}">${ICONES.haut}</button><button class="btn-icone petit" data-action="statut-descendre" data-i="${i}" ${i < E.statuts.length - 1 ? '' : 'disabled'} aria-label="Descendre ${esc(s.nom)}">${ICONES.bas}</button><button class="btn-icone petit" data-action="statut-suppr" data-i="${i}" ${utilise(s.id) || E.statuts.length < 3 || (s.clos && clos === 1) ? 'disabled title="Utilisée par une tâche, ou dernière colonne de ce type"' : ''} aria-label="Supprimer ${esc(s.nom)}">${ICONES.suppr}</button></span></li>`).join('')}</ul>
          <form class="form-ajout" data-ajout="statut"><label class="sr-only" for="nouveau-statut">Nouvelle colonne</label><input id="nouveau-statut" name="nom" maxlength="40" placeholder="Nouvelle colonne"><button class="btn petit">Ajouter</button></form></section>
        <section class="groupe"><h3>Étiquettes</h3><p class="aide">Proposées sur chaque tâche et dans les filtres. Retirer une étiquette l'enlève des tâches.</p>
          <ul>${E.etiquettes.map((x, i) => `<li class="ligne-reglage"><span>${esc(x)}</span><span class="boutons"><button class="btn-icone petit" data-action="etiquette-suppr" data-i="${i}" aria-label="Retirer ${esc(x)}">${ICONES.suppr}</button></span></li>`).join('') || '<li class="aide">Aucune étiquette.</li>'}</ul>
          <form class="form-ajout" data-ajout="etiquette"><label class="sr-only" for="nouvelle-etiquette">Nouvelle étiquette</label><input id="nouvelle-etiquette" name="nom" maxlength="40" placeholder="Nouvelle étiquette"><button class="btn petit">Ajouter</button></form></section>
        <section class="groupe"><h3>Compte et sauvegarde</h3><p class="aide">Prénom, copie de tes données, export CSV des tâches, compte et guide.</p><div class="rang"><button class="btn petit" type="button" data-action="reglages">Ouvrir</button></div></section>
      </div>`;
  }

  function brancherReglages() {
    const vueEl = $('#vue');
    vueEl.addEventListener('change', (e) => {
      const el = e.target;
      const { champ } = el.dataset;
      const i = Number(el.dataset.i);
      if (!champ) return;
      const s = E.statuts[i];
      retenir();
      if (champ === 'statut-nom') { const v = el.value.trim(); if (!v) { el.value = s.nom; return; } s.nom = v.slice(0, 40); }
      else if (champ === 'statut-couleur') s.couleur = el.value;
      else if (champ === 'statut-clos') {
        if (!el.checked && E.statuts.filter((x) => x.clos).length === 1) { el.checked = true; return toast('Il faut au moins une colonne qui clôt les tâches.'); }
        s.clos = el.checked;
        const t = ms();
        E.taches.forEach((x) => { if (x.statut === s.id) { x.faitLe = s.clos ? (x.faitLe || auj()) : ''; x.maj = t; } });
      }
      E.majReglages = ms();
      sauver(); rendre();
      toast('Réglage enregistré.', { libelle: 'Annuler', faire: annuler });
    });
    vueEl.addEventListener('submit', (e) => {
      const f = e.target.closest('form.form-ajout');
      if (!f) return;
      e.preventDefault();
      const nom = String(new FormData(f).get('nom') || '').trim();
      if (!nom) return;
      retenir();
      if (f.dataset.ajout === 'personne') {
        E.personnes.push(R.normaliserPersonne({ nom, maj: ms() }, E.personnes.length, B.couleurs, B.capaciteDefaut));
      } else if (f.dataset.ajout === 'statut') {
        // Nouvelle colonne insérée avant la première colonne de clôture.
        const i = E.statuts.findIndex((s) => s.clos);
        E.statuts.splice(i < 0 ? E.statuts.length : i, 0, { id: R.nouvelId(), nom: nom.slice(0, 40), couleur: B.couleurs[E.statuts.length % B.couleurs.length].id, clos: false });
        E.majReglages = ms();
      } else if (!R.ajouterNom(E.etiquettes, nom)) return toast('Cette étiquette existe déjà.');
      else E.majReglages = ms();
      sauver(); rendre();
      $(`#vue form[data-ajout="${f.dataset.ajout}"] input`)?.focus();
      toast(`« ${nom} » ajouté.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  // ---------- Roue d'actions ----------
  // Six actions autour du point touché : terminer (ou rouvrir), +1 semaine, responsable, statut, sous-tâche, modifier.
  let roueTache = null;
  function ouvrirRoue(t, x, y) {
    fermerRoue();
    roueTache = t.id;
    const close = R.estClose(E, t);
    const actions = [
      ['roue-terminer', close ? 'Rouvrir' : 'Terminer', ICONES.coche],
      ['roue-semaine', '+1 sem.', ICONES.semaine],
      ['roue-responsable', 'Respons.', ICONES.personne],
      ['roue-statut', 'Statut', ICONES.colonnes],
      ['roue-sous', 'Sous-tâche', ICONES.sous],
      ['roue-modifier', 'Modifier', ICONES.crayon],
    ].filter(([a]) => a !== 'roue-sous' || !t.parent);
    const rayon = 84;
    const marge = rayon + 40;
    const cx = Math.min(Math.max(x, marge), innerWidth - marge);
    const cy = Math.min(Math.max(y, marge), innerHeight - marge - 30);
    const el = $('#roue');
    const fond = document.createElement('div');
    fond.className = 'roue-fond';
    fond.addEventListener('click', fermerRoue);
    fond.addEventListener('contextmenu', (e) => { e.preventDefault(); fermerRoue(); });
    document.body.append(fond);
    el.style.left = `${cx}px`; el.style.top = `${cy}px`;
    el.innerHTML = `<div class="roue-centre" aria-hidden="true">${ICONES.points}</div>${actions.map(([a, l, ic], i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / actions.length;
      return `<button class="roue-bouton${a === 'roue-terminer' ? ' vert' : ''}" data-action="${a}" data-id="${t.id}" style="--x:${(Math.cos(ang) * rayon).toFixed(1)}px;--y:${(Math.sin(ang) * rayon).toFixed(1)}px">${ic}<span>${l}</span></button>`;
    }).join('')}<div class="roue-titre">${esc(t.titre)}</div>`;
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', `Actions pour ${t.titre}`);
    el.hidden = false;
    requestAnimationFrame(() => { el.classList.add('ouverte'); el.querySelector('.roue-bouton')?.focus(); });
  }
  function fermerRoue() {
    const el = $('#roue');
    document.querySelectorAll('.roue-fond').forEach((x) => x.remove());
    if (!el || el.hidden) return;
    el.hidden = true; el.classList.remove('ouverte'); el.innerHTML = '';
    const retour = roueTache && document.querySelector(`[data-action="voir-roue"][data-id="${roueTache}"]`);
    roueTache = null;
    retour?.focus({ preventScroll: true });
  }
  // Appui long (téléphone) et clic droit (ordinateur) sur une tâche ouvrent la roue.
  let appui = null, clicAnnule = false;
  document.addEventListener('pointerdown', (e) => {
    const l = e.target.closest('.tache, .carte-tache');
    if (!l || e.pointerType === 'mouse' || e.target.closest('.cocher')) return;
    const { clientX: x, clientY: y } = e;
    appui = { x, y, minuterie: setTimeout(() => { const t = tache(l.dataset.tache); if (t) { clicAnnule = true; navigator.vibrate?.(15); ouvrirRoue(t, x, y); } appui = null; }, 480) };
  });
  const annulerAppui = (e) => { if (!appui) return; if (e.type === 'pointermove' && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 10) return; clearTimeout(appui.minuterie); appui = null; };
  ['pointerup', 'pointercancel', 'pointermove'].forEach((t) => document.addEventListener(t, annulerAppui));
  document.addEventListener('contextmenu', (e) => {
    const l = e.target.closest('.tache, .carte-tache');
    if (!l || e.target.closest('input,textarea')) return;
    e.preventDefault();
    const t = tache(l.dataset.tache);
    if (t && roueTache !== t.id) ouvrirRoue(t, e.clientX, e.clientY);
  });

  // ---------- Recherche ----------
  function modaleRecherche() {
    const corps = `<label class="champ">Projet, tâche, note, étiquette ou personne<input type="search" id="recherche" autocomplete="off" placeholder="Au moins 2 lettres"></label><div class="resultats" id="resultats" role="listbox" aria-label="Résultats"></div>`;
    ouvrirModale('Rechercher', corps, '<button class="btn" value="annuler">Fermer</button>');
    const champ = $('#recherche');
    const majRes = () => {
      const res = R.rechercher(E, champ.value);
      $('#resultats').innerHTML = res.length ? res.map((r) => {
        const sous = r.type === 'tache' ? esc(projet(r.projet)?.nom || '') : r.type === 'projet' ? (r.archive ? 'Projet archivé' : 'Projet') : esc(personne(r.id)?.role || 'Personne');
        return `<button type="button" class="resultat" data-res="${r.type}" data-id="${r.id}"><span class="type-res">${{ tache: 'Tâche', projet: 'Projet', personne: 'Personne' }[r.type]}</span><span><b>${esc(r.titre)}</b><small>${sous}</small></span></button>`;
      }).join('') : (champ.value.trim().length >= 2 ? '<p class="aide">Aucun résultat.</p>' : '');
    };
    champ.addEventListener('input', majRes);
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#resultats .resultat')?.click(); } });
    $('#resultats').addEventListener('click', (e) => {
      const b = e.target.closest('.resultat');
      if (!b) return;
      modale().close();
      if (b.dataset.res === 'tache') setTimeout(() => modaleTache(b.dataset.id), 0);
      else if (b.dataset.res === 'projet') { const p = projet(b.dataset.id); if (p.archive) { affichage.archives = true; garderAffichage(); changerVue('projets'); } else { affichage.projet = p.id; garderAffichage(); changerVue('liste'); } }
      else { affichage.mes = b.dataset.id; garderAffichage(); changerVue('mes'); }
    });
    champ.focus();
  }

  // ---------- Modales ----------
  const modale = () => $('#modale');
  function ouvrirModale(titre, corps, pied, auValider) {
    const d = modale();
    fermerRoue();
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
  const pastillesCouleurs = (nom, choisie) => `<div class="pastilles-couleurs" role="radiogroup" aria-label="Couleur">${B.couleurs.map((c) => `<label title="${c.nom}"><input type="radio" name="${nom}" value="${c.id}" ${c.id === choisie ? 'checked' : ''}><span style="--c:${c.hex}"></span><span class="sr-only">${c.nom}</span></label>`).join('')}</div>`;

  // Fiche d'un projet : création ou modification. Les phases se gèrent ligne par ligne (une phase vidée est retirée ;
  // ses tâches passent « Sans phase »).
  function modaleProjet(id) {
    const p = id ? projet(id) : null;
    const v = p || { nom: '', couleur: B.couleurs[E.projets.length % B.couleurs.length].id, etat: 'actif', responsable: '', debut: auj(), fin: '', description: '', phases: [] };
    const lignePhase = (ph = { id: '', nom: '' }) => `<li class="sans-case"><input name="phase-nom" value="${esc(ph.nom)}" maxlength="60" placeholder="Nom de la phase" aria-label="Nom de la phase"><input type="hidden" name="phase-id" value="${esc(ph.id)}"><button type="button" class="btn-icone petit" data-local="phase-suppr" aria-label="Retirer cette phase">${ICONES.suppr}</button></li>`;
    const corps = `<div class="grille-champs">
      <label class="champ large">Nom du projet<input name="nom" required maxlength="80" value="${esc(v.nom)}" placeholder="Par exemple « Salon de printemps »"></label>
      <label class="champ">État<select name="etat">${options(B.etatsProjet.map((x) => [x.id, x.nom]), v.etat)}</select></label>
      <label class="champ">Responsable<select name="responsable">${options(E.personnes.map((x) => [x.id, x.nom]), v.responsable, 'Personne')}</select></label>
      <label class="champ">Début<input type="date" name="debut" value="${v.debut}"></label>
      <label class="champ">Date cible de fin<input type="date" name="fin" value="${v.fin}"></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Couleur</legend>${pastillesCouleurs('couleur', v.couleur)}</fieldset>
      <label class="champ large">Description<textarea name="description" rows="3" maxlength="2000">${esc(v.description)}</textarea></label>
      <div class="large"><h3 class="sous-titre">Phases <small class="aide" style="font-weight:400">(facultatives : étapes du projet, dans l'ordre)</small></h3><ul class="liste-edit" id="phases">${v.phases.map(lignePhase).join('')}</ul><button type="button" class="btn petit" data-local="phase-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une phase</button></div>
      <p class="erreur large" role="alert"></p></div>`;
    const pied = `<button class="btn primaire" value="ok">${p ? 'Enregistrer' : 'Créer le projet'}</button>${p ? `<button class="btn" type="button" data-action="${p.archive ? 'projet-restaurer' : 'projet-archiver'}" data-id="${p.id}">${p.archive ? 'Restaurer' : 'Archiver'}</button><button class="btn danger gauche" type="button" data-action="projet-suppr" data-id="${p.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`;
    ouvrirModale(p ? 'Fiche du projet' : 'Nouveau projet', corps, pied, (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom au projet.';
      const debut = String(f.get('debut') || ''); const fin = String(f.get('fin') || '');
      if (debut && fin && fin < debut) return 'La date cible ne peut pas précéder le début.';
      const noms = f.getAll('phase-nom').map((x) => String(x).trim());
      const idsPh = f.getAll('phase-id').map(String);
      const phases = noms.map((n, i) => ({ id: idsPh[i] || R.nouvelId(), nom: n.slice(0, 60) })).filter((ph) => ph.nom);
      retenir();
      const t = ms();
      const champs = { nom: nom.slice(0, 80), etat: String(f.get('etat')), responsable: String(f.get('responsable') || ''), debut, fin, couleur: String(f.get('couleur') || v.couleur), description: String(f.get('description') || '').trim().slice(0, 2000), phases, maj: t };
      if (p) {
        Object.assign(p, champs);
        const gardees = new Set(phases.map((ph) => ph.id));
        E.taches.forEach((x) => { if (x.projet === p.id && x.phase && !gardees.has(x.phase)) { x.phase = ''; x.maj = t; } });
        sauver(); rendre(); toast('Projet enregistré.', { libelle: 'Annuler', faire: annuler });
      } else {
        const np = R.normaliserProjet({ ...champs, ordre: E.projets.length, creeLe: auj() }, E.projets.length, B.couleurs);
        E.projets.push(np);
        affichage.projet = np.id; garderAffichage();
        sauver(); changerVue('liste'); toast('Projet créé. Ajoute ses premières tâches.');
      }
    });
    const ul = $('#phases');
    modale().querySelector('form').addEventListener('click', (e) => {
      const b = e.target.closest('[data-local]');
      if (!b) return;
      if (b.dataset.local === 'phase-ajout') { ul.insertAdjacentHTML('beforeend', lignePhase()); ul.lastElementChild.querySelector('input').focus(); }
      if (b.dataset.local === 'phase-suppr') b.closest('li').remove();
    });
  }

  // Fiche d'une tâche : création (avec des valeurs par défaut) ou modification.
  function modaleTache(id, defauts = {}) {
    const t = id ? tache(id) : null;
    if (id && !t) return;
    const actifs = R.projetsActifs(E);
    const parent = (t?.parent || defauts.parent) ? tache(t?.parent || defauts.parent) : null;
    const pid = t?.projet || parent?.projet || defauts.projet || (affichage.projet !== 'tous' ? affichage.projet : actifs[0]?.id);
    if (!pid) return toast('Crée d\'abord un projet.');
    const v = t || { titre: '', projet: pid, phase: parent?.phase || defauts.phase || '', statut: defauts.statut || R.statutOuvert(E), priorite: 'normale', responsable: parent?.responsable || defauts.responsable || '', debut: '', echeance: defauts.echeance || '', charge: null, jalon: false, etiquettes: [], checklist: [], note: '' };
    const phasesDe = (p) => (projet(p)?.phases || []).map((ph) => [ph.id, ph.nom]);
    const ligneCl = (c = { id: '', texte: '', fait: false }) => `<li><input type="checkbox" name="cl-fait" value="1" ${c.fait ? 'checked' : ''} aria-label="Point fait"><input name="cl-texte" value="${esc(c.texte)}" maxlength="200" placeholder="Point à vérifier" aria-label="Point de la check-list"><input type="hidden" name="cl-id" value="${esc(c.id)}"><button type="button" class="btn-icone petit" data-local="cl-suppr" aria-label="Retirer ce point">${ICONES.suppr}</button></li>`;
    const st = t && !t.parent ? R.sousTaches(E, t.id) : [];
    const listeProjets = (t && projet(t.projet)?.archive ? [...actifs, projet(t.projet)] : actifs).map((p) => [p.id, p.nom]);
    const corps = `<div class="grille-champs">
      ${parent ? `<p class="large aide">Sous-tâche de <b>${esc(parent.titre)}</b>.</p>` : ''}
      <label class="champ large">Titre<input name="titre" required maxlength="160" value="${esc(v.titre)}" placeholder="Ce qu'il faut faire"></label>
      ${parent ? `<input type="hidden" name="projet" value="${v.projet}"><input type="hidden" name="phase" value="${esc(v.phase)}">` : `
      <label class="champ">Projet<select name="projet" id="champ-projet">${options(listeProjets, v.projet)}</select></label>
      <label class="champ">Phase<select name="phase" id="champ-phase">${options(phasesDe(v.projet), v.phase, 'Sans phase')}</select></label>`}
      <label class="champ">Statut<select name="statut">${options(E.statuts.map((s) => [s.id, s.nom]), v.statut)}</select></label>
      <label class="champ">Responsable<select name="responsable">${options(E.personnes.map((p) => [p.id, p.nom]), v.responsable, 'Personne')}</select></label>
      <label class="champ">Début<input type="date" name="debut" value="${v.debut}"></label>
      <label class="champ">Échéance<input type="date" name="echeance" value="${v.echeance}"></label>
      <label class="champ">Priorité<select name="priorite">${options(B.priorites.map((p) => [p.id, p.nom]), v.priorite)}</select></label>
      <label class="champ">Charge estimée (heures)<input name="charge" inputmode="decimal" value="${v.charge ?? ''}" placeholder="Par exemple 4"></label>
      <label class="case large"><input type="checkbox" name="jalon" value="1" ${v.jalon ? 'checked' : ''}> Jalon (étape clé : une date à tenir, sans charge de travail)</label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Étiquettes</legend><div class="etiquettes-choix">${E.etiquettes.map((x) => `<label><input type="checkbox" name="etiquette" value="${esc(x)}" ${v.etiquettes.includes(x) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>
        <input name="nouvelle-etiquette" maxlength="40" placeholder="Nouvelle étiquette (facultatif)" style="margin-top:8px;min-height:40px;padding:0 10px;border:1px solid var(--trait);background:var(--surface)" aria-label="Nouvelle étiquette"></fieldset>
      <div class="large"><h3 class="sous-titre">Check-list</h3><ul class="liste-edit" id="checklist">${v.checklist.map(ligneCl).join('')}</ul><button type="button" class="btn petit" data-local="cl-ajout" style="margin-top:8px">${ICONES.plus}Ajouter un point</button></div>
      ${t && !t.parent ? `<div class="large"><h3 class="sous-titre">Sous-tâches</h3>${st.length ? `<ul class="taches">${st.map((x) => `<li class="tache sous${R.estClose(E, x) ? ' close' : ''}" style="grid-template-columns:minmax(0,1fr) auto;padding-left:12px"><button type="button" class="titre-tache" data-local="ouvrir-sous" data-id="${x.id}">${esc(x.titre)}</button>${pastilleStatut(x)}</li>`).join('')}</ul>` : '<p class="aide">Aucune sous-tâche.</p>'}<button type="button" class="btn petit" data-local="sous-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une sous-tâche</button></div>` : ''}
      <label class="champ large">Note<textarea name="note" rows="3" maxlength="4000">${esc(v.note)}</textarea></label>
      <p class="erreur large" role="alert"></p></div>`;
    const pied = `<button class="btn primaire" value="ok">${t ? 'Enregistrer' : 'Créer la tâche'}</button>${t ? `<button class="btn danger gauche" type="button" data-action="tache-suppr" data-id="${t.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`;
    const valider = (f) => {
      const titre = String(f.get('titre') || '').trim();
      if (!titre) return 'Donne un titre à la tâche.';
      const debut = String(f.get('debut') || ''); const echeance = String(f.get('echeance') || '');
      if (debut && echeance && echeance < debut) return 'L\'échéance ne peut pas précéder le début.';
      const charge = String(f.get('charge') || '').trim();
      if (charge && R.nombre(charge) === null) return 'La charge est un nombre d\'heures (par exemple 2,5).';
      const nouvelle = String(f.get('nouvelle-etiquette') || '').trim();
      retenir();
      if (nouvelle && R.ajouterNom(E.etiquettes, nouvelle)) E.majReglages = ms();
      const etiquettes = [...new Set([...f.getAll('etiquette').map(String), ...(nouvelle ? [E.etiquettes.find((x) => R.cleNom(x) === R.cleNom(nouvelle))] : [])])].filter(Boolean);
      const textes = f.getAll('cl-texte').map(String); const idsCl = f.getAll('cl-id').map(String);
      const faits = [...modale().querySelectorAll('#checklist input[name="cl-fait"]')].map((c) => c.checked);
      const checklist = textes.map((x, i) => ({ id: idsCl[i] || R.nouvelId(), texte: x.trim().slice(0, 200), fait: faits[i] })).filter((c) => c.texte);
      const champs = { titre: titre.slice(0, 160), projet: String(f.get('projet')), phase: String(f.get('phase') || ''), responsable: String(f.get('responsable') || ''), debut, echeance, priorite: String(f.get('priorite')), charge: R.nombre(charge, 0, 10000), jalon: f.get('jalon') === '1', etiquettes, checklist, note: String(f.get('note') || '').trim().slice(0, 4000) };
      const statut = String(f.get('statut'));
      const m = ms();
      let cible = t;
      if (t) {
        const changeProjet = champs.projet !== t.projet;
        Object.assign(t, champs, { maj: m });
        R.changerStatut(E, t, statut, auj(), m);
        // Les sous-tâches suivent leur parent quand il change de projet ou de phase.
        R.sousTaches(E, t.id).forEach((x) => { if (x.projet !== t.projet || x.phase !== t.phase) { x.projet = t.projet; x.phase = t.phase; x.maj = m; } });
        if (changeProjet) toast(`Tâche déplacée dans « ${projet(t.projet).nom} ».`);
      } else {
        cible = R.nouvelleTache(E, { ...champs, parent: parent?.id || '', statut }, auj(), m);
        R.changerStatut(E, cible, statut, auj(), m);
      }
      sauver(); rendre();
      if (!t) toast(`« ${cible.titre} » ajoutée.`, { libelle: 'Annuler', faire: annuler });
      return cible;
    };
    ouvrirModale(t ? (t.parent ? 'Sous-tâche' : 'Tâche') : (parent ? 'Nouvelle sous-tâche' : 'Nouvelle tâche'), corps, pied, (f) => { const r = valider(f); return typeof r === 'string' ? r : undefined; });
    const form = modale().querySelector('form');
    $('#champ-projet')?.addEventListener('change', (e) => { $('#champ-phase').innerHTML = options(phasesDe(e.target.value), '', 'Sans phase'); });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-local]');
      if (!b) return;
      const ul = $('#checklist');
      if (b.dataset.local === 'cl-ajout') { ul.insertAdjacentHTML('beforeend', ligneCl()); ul.lastElementChild.querySelector('input[name="cl-texte"]').focus(); }
      if (b.dataset.local === 'cl-suppr') b.closest('li').remove();
      // Ouvrir une sous-tâche ou en créer une : la tâche en cours est d'abord enregistrée.
      if (b.dataset.local === 'ouvrir-sous' || b.dataset.local === 'sous-ajout') {
        if (!form.reportValidity()) return;
        const r = valider(new FormData(form));
        if (typeof r === 'string') { form.querySelector('.erreur').textContent = r; return; }
        modale().close();
        const cible = b.dataset.id;
        setTimeout(() => (cible ? modaleTache(cible) : modaleTache(null, { parent: r.id })), 0);
      }
    });
  }

  // Fiche d'une personne de l'équipe.
  function modalePersonne(id) {
    const p = personne(id);
    if (!p) return;
    const corps = `<div class="grille-champs">
      <label class="champ large">Nom<input name="nom" required maxlength="60" value="${esc(p.nom)}"></label>
      <label class="champ large">Rôle<input name="role" maxlength="60" value="${esc(p.role)}" list="roles"><datalist id="roles">${B.roles.map((r) => `<option value="${esc(r)}">`).join('')}</datalist></label>
      <label class="champ">Capacité (heures par semaine)<input name="capacite" inputmode="decimal" value="${p.capacite}"></label>
      <label class="champ">Coût horaire (€, facultatif)<input name="cout" inputmode="decimal" value="${p.cout ?? ''}"></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Couleur</legend>${pastillesCouleurs('couleur', p.couleur)}</fieldset>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale('Personne de l\'équipe', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom.';
      const cap = R.nombre(f.get('capacite'), 0, 80);
      if (cap === null) return 'La capacité est un nombre d\'heures par semaine (0 à 80).';
      const cout = String(f.get('cout') || '').trim();
      if (cout && R.nombre(cout) === null) return 'Le coût horaire est un nombre.';
      retenir();
      Object.assign(p, { nom: nom.slice(0, 60), role: String(f.get('role') || '').trim().slice(0, 60), capacite: cap, cout: cout ? R.nombre(cout, 0, 10000) : null, couleur: String(f.get('couleur') || p.couleur), maj: ms() });
      sauver(); rendre(); toast('Fiche enregistrée.', { libelle: 'Annuler', faire: annuler });
    });
  }

  function modaleChoixResponsable(t) {
    const choix = [['', 'Personne'], ...E.personnes.map((p) => [p.id, p.nom])];
    const corps = `<p class="aide" style="margin-bottom:10px">« ${esc(t.titre)} »</p><div class="choix-personnes">${choix.map(([id, nom]) => `<button type="button" data-local="choisir" data-id="${id}" aria-pressed="${t.responsable === id}">${id ? avatar(id) : '<span class="avatar vide">?</span>'}${esc(nom)}</button>`).join('')}</div>${E.personnes.length ? '' : '<p class="aide" style="margin-top:10px">Ajoute les personnes de l\'équipe dans Réglages.</p>'}`;
    ouvrirModale('Responsable', corps, '<button class="btn" value="annuler">Fermer</button>');
    modale().querySelector('form').addEventListener('click', (e) => {
      const b = e.target.closest('[data-local="choisir"]');
      if (!b) return;
      retenir();
      t.responsable = b.dataset.id; t.maj = ms();
      modale().close(); sauver(); rendre();
      toast(b.dataset.id ? `Confiée à ${personne(b.dataset.id).nom}.` : 'Responsable retiré.', { libelle: 'Annuler', faire: annuler });
    });
  }

  function modaleChoixStatut(t) {
    const corps = `<p class="aide" style="margin-bottom:10px">« ${esc(t.titre)} »</p><div class="choix-personnes">${E.statuts.map((s) => `<button type="button" data-local="choisir" data-id="${s.id}" aria-pressed="${t.statut === s.id}" style="${styleCouleur(s.couleur)}"><span class="statut"><i></i>${esc(s.nom)}</span></button>`).join('')}</div>`;
    ouvrirModale('Statut', corps, '<button class="btn" value="annuler">Fermer</button>');
    modale().querySelector('form').addEventListener('click', (e) => {
      const b = e.target.closest('[data-local="choisir"]');
      if (!b) return;
      retenir();
      R.deplacerKanban(E, t.id, b.dataset.id, null, auj(), ms());
      modale().close(); sauver(); rendre();
      toast(`« ${t.titre} » : ${R.statutDe(E, t).nom}.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  function modaleCompte() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const corps = `<div class="groupes-compte">
        <section class="groupe"><h3>Profil</h3><label class="champ">Prénom<input name="prenom" maxlength="40" value="${esc(E.prenom)}"></label></section>
        <section class="groupe"><h3>Sauvegarde</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
          <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie (JSON)</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label><button class="btn petit" type="button" data-action="csv">Tâches en CSV</button></div></section>
        <section class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p><p class="aide">Une même clé ouvre les mêmes données sur tous les appareils : si l'équipe partage la clé, chacun voit et modifie tout. Les modifications faites en même temps sur deux appareils sont fusionnées tâche par tâche.</p>`}
          <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></section>
        <section class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application.</p>
          <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></section>
      </div>`;
    ouvrirModale('Compte et sauvegarde', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Fermer</button>', (f) => {
      E.prenom = String(f.get('prenom') || '').trim().slice(0, 40);
      E.majReglages = ms();
      sauver(); rendre(); toast('Réglages enregistrés.');
    });
    $('#import')?.addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const d = JSON.parse(await fichier.text());
        if (!Array.isArray(d.projets) || !Array.isArray(d.taches)) throw new Error();
        if (!confirm(`Remplacer toutes tes données par cette copie (${pluriel(d.projets.length, 'projet')}, ${pluriel(d.taches.length, 'tâche')}) ?`)) return;
        const t = ms();
        const tutorielVu = E.tutorielVu;
        E = normaliser(d); delete E.majLe;
        // La copie restaurée devient la version la plus récente sur tous les appareils.
        ['projets', 'taches', 'personnes'].forEach((c) => E[c].forEach((x) => { x.maj = t; }));
        E.majReglages = t; E.supprimes = {}; E.tutorielVu = tutorielVu || E.tutorielVu;
        modale().close(); sauver(); rendre(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide du gestionnaire de projets.'); }
    });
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
      ['rose', 'Tes projets', 'L\'onglet <b>Projets</b> montre chaque projet : avancement (part des tâches terminées, pondérée par leur charge estimée), tâches en retard, prochaine échéance et prochain jalon. Pastille rouge&nbsp;: une tâche est en retard ou la fin prévue dépasse la date cible&nbsp;; ocre&nbsp;: une échéance tombe dans les 3&nbsp;jours.'],
      ['beurre', 'Phases, tâches et sous-tâches', 'Un projet se découpe en phases (facultatives). Chaque tâche a un responsable, des dates, une charge en heures, une priorité, des étiquettes et une check-list. Une tâche peut avoir des sous-tâches (un niveau)&nbsp;: elle avance avec elles. Un <b>jalon</b> est une date clé sans charge.'],
      ['ciel', 'Trois façons de voir', '<b>Liste</b>&nbsp;: par projet et par phase, avec ses filtres et l\'ajout rapide (tape un titre puis Entrée). <b>Kanban</b>&nbsp;: une colonne par statut, glisse une carte pour la faire avancer. <b>Mes tâches</b>&nbsp;: ce qui est en retard, pour aujourd\'hui, pour les 7&nbsp;prochains jours, par personne.'],
      ['sable', 'La roue d\'actions et la recherche', 'Le bouton <b>⋯</b> d\'une tâche, le clic droit ou l\'appui long ouvrent la roue&nbsp;: terminer, +1&nbsp;semaine, responsable, statut, sous-tâche, modifier. <b>Rechercher</b> (ou Ctrl+K) trouve un projet, une tâche, une note ou une personne.'],
      ['rose', 'L\'équipe et tes appareils', 'Ajoute l\'équipe dans <b>Réglages</b>, avec sa capacité et son coût horaire. Tes données te suivent sur tous tes appareils&nbsp;; si deux appareils modifient en même temps, les changements sont fusionnés tâche par tâche (le plus récent l\'emporte).'],
    ];
    const corps = `
      <p>Ton gestionnaire rassemble tous tes projets et leurs tâches. Il calcule l'avancement, repère les retards et montre à chacun ce qu'il a à faire. Ton rôle&nbsp;: découper le travail, le confier et cocher ce qui est fait.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé&nbsp;: tu les retrouves sur tous tes appareils.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiere = auto && !E.projets.length;
    const pied = premiere
      ? '<button class="btn primaire" value="nouveau">Créer mon premier projet</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'nouveau') setTimeout(() => modaleProjet(null), 0); });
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
      <p>Enregistre tes projets sur ton écran d'accueil : ils s'ouvrent ensuite d'un geste, en plein écran, comme une application, sans rien télécharger dans un magasin d'applications.</p>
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
  function basculer(t) {
    retenir();
    const fermait = !R.estClose(E, t);
    if (fermait) R.terminer(E, t, auj(), ms()); else R.rouvrir(E, t, auj(), ms());
    sauver(); rendre();
    toast(fermait ? `« ${t.titre} » terminée.` : `« ${t.titre} » rouverte.`, { libelle: 'Annuler', faire: annuler });
  }

  function gerer(el) {
    const { action, id } = el.dataset;
    const t = id && E ? tache(id) : null;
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
      case 'exporter': telecharger(JSON.stringify(E, null, 2), 'application/json', `projets-${auj()}.json`); break;
      case 'csv': telecharger('﻿' + R.versCsv(E), 'text/csv;charset=utf-8', `taches-${auj()}.csv`); break;
      case 'fermer': modale().close(); break;
      case 'voir-recherche': modaleRecherche(); break;
      case 'voir-projet': affichage.projet = id; garderAffichage(); changerVue('liste'); break;
      case 'voir-kanban': affichage.projet = id; garderAffichage(); changerVue('kanban'); break;
      case 'voir-groupe': document.getElementById(`mes-${el.dataset.groupe}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'voir-roue': if (t) { const r = el.getBoundingClientRect(); ouvrirRoue(t, r.left + r.width / 2, r.top + r.height / 2); } break;
      case 'detail-tache': if (t) modaleTache(t.id); break;
      case 'detail-projet': modaleProjet(id); break;
      case 'detail-personne': modalePersonne(id); break;
      case 'nouveau-projet': modaleProjet(null); break;
      case 'nouvelle-tache': modaleTache(null); break;
      case 'cocher': if (t) basculer(t); break;
      case 'roue-terminer': if (t) { fermerRoue(); basculer(t); } break;
      case 'roue-semaine': if (t) { fermerRoue(); retenir(); R.decaler(t, 7, auj(), ms()); sauver(); rendre(); toast(`« ${t.titre} » décalée d'une semaine${t.echeance ? ` : échéance le ${fmt(t.echeance)}` : ''}.`, { libelle: 'Annuler', faire: annuler }); } break;
      case 'roue-responsable': if (t) modaleChoixResponsable(t); break;
      case 'roue-statut': if (t) modaleChoixStatut(t); break;
      case 'roue-sous': if (t) modaleTache(null, { parent: t.id }); break;
      case 'roue-modifier': if (t) modaleTache(t.id); break;
      case 'tache-suppr': if (t) { const n = R.sousTaches(E, t.id).length; if (confirm(`Supprimer « ${t.titre} »${n ? ` et ses ${pluriel(n, 'sous-tâche')}` : ''} ?`)) { retenir(); R.supprimerTache(E, t.id, ms()); modale().close(); sauver(); rendre(); toast('Tâche supprimée.', { libelle: 'Annuler', faire: annuler }); } } break;
      case 'projet-archiver': case 'projet-restaurer': { const p = projet(id); if (!p) break; retenir(); p.archive = action === 'projet-archiver'; p.maj = ms(); if (p.archive && affichage.projet === p.id) affichage.projet = 'tous'; garderAffichage(); if (modale().open) modale().close(); sauver(); rendre(); toast(p.archive ? `« ${p.nom} » archivé : il quitte les listes mais reste consultable dans Projets.` : `« ${p.nom} » restauré.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'projet-suppr': { const p = projet(id); if (!p) break; const n = R.tachesDuProjet(E, p.id).length; if (!confirm(`Supprimer définitivement « ${p.nom} » et ${pluriel(n, 'tâche')} ? Pour le garder sans l'afficher, archive-le plutôt.`)) break; retenir(); R.supprimerProjet(E, p.id, ms()); if (affichage.projet === p.id) affichage.projet = 'tous'; garderAffichage(); modale().close(); sauver(); rendre(); toast('Projet supprimé.', { libelle: 'Annuler', faire: annuler }); break; }
      case 'personne-suppr': { const p = personne(id); if (!p) break; const n = E.taches.filter((x) => x.responsable === p.id).length; if (n && !confirm(`${p.nom} est responsable de ${pluriel(n, 'tâche')}. Les retirer de l'équipe laisse ces tâches sans responsable. Continuer ?`)) break; retenir(); R.supprimerPersonne(E, p.id, ms()); sauver(); rendre(); toast(`${p.nom} retiré de l'équipe.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'statut-monter': case 'statut-descendre': retenir(); R.deplacer(E.statuts, i, action === 'statut-monter' ? -1 : 1); E.majReglages = ms(); sauver(); rendre(); toast('Ordre des colonnes modifié.', { libelle: 'Annuler', faire: annuler }); break;
      case 'statut-suppr': { const s = E.statuts[i]; if (!s || E.taches.some((x) => x.statut === s.id)) break; retenir(); E.statuts.splice(i, 1); E.majReglages = ms(); sauver(); rendre(); toast(`Colonne « ${s.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'etiquette-suppr': { const n = E.etiquettes[i]; retenir(); E.etiquettes.splice(i, 1); E.majReglages = ms(); const m = ms(); E.taches.forEach((x) => { if (x.etiquettes.includes(n)) { x.etiquettes = x.etiquettes.filter((y) => y !== n); x.maj = m; } }); sauver(); rendre(); toast(`Étiquette « ${n} » retirée.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'filtre-echeance': affichage.echeance = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'filtre-archives': affichage.archives = !affichage.archives; garderAffichage(); rendre(); break;
      default: break;
    }
  }
  function changement(el) {
    switch (el.dataset.action) {
      case 'filtre-projet': affichage.projet = el.value; break;
      case 'filtre-personne': affichage.personne = el.value; break;
      case 'filtre-mes': affichage.mes = el.value; break;
      case 'filtre-clos': affichage.masquerClos = el.checked; break;
      default: return;
    }
    garderAffichage(); rendre();
  }
  document.addEventListener('click', (e) => {
    if (clicAnnule) { clicAnnule = false; if (e.target.closest('.tache, .carte-tache')) { e.preventDefault(); return; } }
    const el = e.target.closest('[data-action]');
    if (!el || el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
    gerer(el);
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('input[data-action], select[data-action]'); if (el) changement(el); });
  // Ajout rapide (liste et Kanban) : un titre puis Entrée.
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form.ajout-rapide');
    if (!f) return;
    e.preventDefault();
    const champ = f.querySelector('input');
    const titre = champ.value.trim();
    if (!titre || !projet(f.dataset.projet)) return;
    retenir();
    const t = R.nouvelleTache(E, { titre: titre.slice(0, 160), projet: f.dataset.projet, phase: f.dataset.phase, statut: f.dataset.statut || R.statutOuvert(E), responsable: affichage.personne && affichage.personne !== 'personne' ? affichage.personne : '' }, auj(), ms());
    if (R.estClose(E, t)) t.faitLe = auj();
    sauver(); rendre();
    const sel = `form.ajout-rapide[data-projet="${f.dataset.projet}"][data-phase="${f.dataset.phase}"][data-statut="${f.dataset.statut}"] input`;
    $(sel)?.focus();
    toast(`« ${t.titre} » ajoutée.`, { libelle: 'Annuler', faire: annuler });
  });

  document.addEventListener('click', (e) => { if (e.target === modale()) modale().close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#roue').hidden) { fermerRoue(); return; }
    if (!E || !$('#vue')) return;
    const saisie = e.target.closest('input,textarea,select,[contenteditable]');
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !saisie)) { e.preventDefault(); if (!modale().open) modaleRecherche(); }
  });
  MQ_TEL.addEventListener('change', () => { if (E && $('#vue') && !modale().open) rendre(); });
  window.addEventListener('resize', fermerRoue);

  window.addEventListener('online', () => { if (etatSync === 'horsligne' || etatSync === 'attente') envoyer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !E) return;
    rafraichir();
    if (!modale().open && $('#vue')) rendre(); // les échéances ont pu changer de jour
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
  window.__projets = { etat: () => E, regles: R };
  init();
})();
