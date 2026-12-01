// Gestionnaire de projets complet QME : plusieurs projets, phases, lots, tâches et sous-tâches, liste, Kanban, mes tâches,
// roue d'actions, recherche globale, organigramme du projet et des ressources, budget (prévu, engagé, réel). Données synchronisées par clé de licence ; en cas de modifications sur deux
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
  const affichage = Object.assign({ projet: 'tous', personne: '', echeance: '', masquerClos: false, mes: '', archives: false, org: '', orgMode: 'compacte', orgStyle: 'encadree', budget: 'tous', budgetVue: 'postes', depFiltre: '', gantt: '', ganttZoom: 'semaine', equipeVue: 'org', chargeProjet: '', chargeSemaines: 12, chargeDecal: 0, pilotage: 'tableau', pilotageProjet: '', calMode: 'mois', calDate: '', calPersonne: '', risquesClos: false, risqueCase: '' }, stock.lire(CLE_AFFICHAGE) || {});
  const garderAffichage = () => stock.ecrire(CLE_AFFICHAGE, affichage);

  const etatVide = () => R.normaliserEtat(null, auj(), B);
  const normaliser = (d) => R.normaliserEtat(d, auj(), B);

  function retenir() { annulation = structuredClone(E); }
  function annuler() {
    if (!annulation) return;
    // Les éléments recréés par l'annulation redeviennent plus récents que leur suppression.
    const t = ms();
    const restaures = annulation;
    for (const c of ['projets', 'taches', 'personnes', 'equipes', 'postes', 'depenses']) restaures[c].forEach((x) => { if (!E[c].some((y) => y.id === x.id)) { x.maj = t; delete restaures.supprimes[x.id]; } });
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
  // Petite agence fictive « Atelier Ondine » (6 personnes, 4 équipes) : 4 projets en cours à des stades différents et 1 projet
  // archivé. Dates relatives à aujourd'hui ; chaque état visible est présent (retard, aujourd'hui, bientôt, terminé,
  // sous-tâches, check-list, jalons, tâche sans responsable, projet dont la fin prévue dépasse la date cible).
  function donneesDemo() {
    const t = auj();
    const d = (n) => (n === null ? '' : R.ajout(t, n));
    const personnes = [
      { id: 'claire', nom: 'Claire Martin', role: 'Directrice de projets', couleur: 'terracotta', capacite: 35, cout: 55, equipe: 'direction' },
      { id: 'hugo', nom: 'Hugo Petit', role: 'Graphiste', couleur: 'bleu', capacite: 35, cout: 42, equipe: 'creation', manager: 'claire', absences: [{ debut: d(8), fin: d(12), motif: 'Congés' }] },
      { id: 'sarah', nom: 'Sarah Benali', role: 'Développeuse', couleur: 'vert', capacite: 35, cout: 48, equipe: 'technique', manager: 'claire' },
      { id: 'thomas', nom: 'Thomas Leroy', role: 'Chargé de communication', couleur: 'ocre', capacite: 28, cout: 38, equipe: 'creation', manager: 'hugo' },
      { id: 'ines', nom: 'Inès Moreau', role: 'Prestataire logistique', couleur: 'prune', capacite: 14, cout: 60, equipe: 'externes' },
      { id: 'lucas', nom: 'Lucas Garnier', role: 'Menuisier agenceur (prestataire)', couleur: 'encre', capacite: 21, cout: 45, equipe: 'externes', absences: [{ debut: d(3), fin: d(4), motif: 'Autre chantier' }] },
    ];
    const equipes = [
      { id: 'direction', nom: 'Direction', responsable: 'claire', couleur: 'terracotta' },
      { id: 'creation', nom: 'Création', responsable: 'hugo', couleur: 'bleu' },
      { id: 'technique', nom: 'Technique', responsable: 'sarah', couleur: 'vert' },
      { id: 'externes', nom: 'Prestataires', responsable: 'claire', couleur: 'prune' },
    ];
    const projets = [
      { id: 'salon', nom: 'Salon Habitat & Création', couleur: 'terracotta', etat: 'actif', responsable: 'claire', debut: d(-40), fin: d(25), description: 'Stand de 24 m² au salon régional de l\'habitat : conception, fabrication, communication et tenue du stand sur 3 jours.', phases: [{ id: 'prep', nom: 'Préparation' }, { id: 'com', nom: 'Communication' }, { id: 'log', nom: 'Logistique' }, { id: 'jourj', nom: 'Jour J' }],
        lots: [{ id: 'stand', nom: 'Lot 1 · Stand et mobilier', responsable: 'hugo', couleur: 'bleu' }, { id: 'comm', nom: 'Lot 2 · Communication', responsable: 'thomas', couleur: 'ocre' }, { id: 'logi', nom: 'Lot 3 · Logistique', responsable: 'ines', couleur: 'prune' }],
        membres: [{ personne: 'claire', role: 'Chef de projet' }, { personne: 'lucas', role: 'Fabrication du stand', lot: 'stand' }, { personne: 'sarah', role: 'Écran et démonstration', lot: 'stand', rattache: 'hugo' }],
        budget: 18000, moInterne: false },
      { id: 'site', nom: 'Refonte du site web', couleur: 'bleu', etat: 'actif', responsable: 'sarah', debut: d(-55), fin: d(30), description: 'Nouveau site vitrine avec prise de rendez-vous en ligne et pages par service.', phases: [{ id: 'cadrage', nom: 'Cadrage' }, { id: 'maquettes', nom: 'Maquettes' }, { id: 'dev', nom: 'Développement' }, { id: 'recette', nom: 'Recette et mise en ligne' }],
        lots: [{ id: 'design', nom: 'Design', responsable: 'hugo', couleur: 'bleu' }, { id: 'devweb', nom: 'Développement', responsable: 'sarah', couleur: 'vert' }],
        membres: [{ personne: 'sarah', role: 'Chef de projet' }, { personne: 'claire', role: 'Validation (direction)' }],
        budget: 12000, moInterne: true },
      { id: 'demenagement', nom: 'Déménagement des bureaux', couleur: 'ocre', etat: 'actif', responsable: 'claire', debut: d(-20), fin: d(12), description: 'Passage de 80 à 140 m², même quartier. Bail signé, travaux de peinture prévus.', phases: [{ id: 'avant', nom: 'Avant le jour J' }, { id: 'jour', nom: 'Jour du déménagement' }, { id: 'apres', nom: 'Après' }], budget: 9500 },
      { id: 'gamme', nom: 'Lancement de la gamme Printemps', couleur: 'vert', etat: 'preparation', responsable: 'thomas', debut: d(5), fin: d(75), description: 'Collection de 12 objets de décoration : shooting, catalogue, boutique en ligne et soirée de lancement.', phases: [{ id: 'produit', nom: 'Produit' }, { id: 'lancement', nom: 'Lancement' }] },
      { id: 'inventaire', nom: 'Inventaire annuel', couleur: 'encre', etat: 'termine', responsable: 'ines', debut: d(-90), fin: d(-60), description: 'Comptage du stock et rapprochement avec la comptabilité.', phases: [], archive: true },
    ];
    // [projet, phase, titre, responsable, début, échéance, statut, options]
    const L = [
      ['salon', 'prep', 'Réserver l\'emplacement du stand', 'claire', -40, -35, 'termine', { charge: 2, etiquettes: ['Administratif'] }],
      ['salon', 'prep', 'Concevoir le stand', 'hugo', -30, -12, 'termine', { lot: 'stand', charge: 16, sous: [['Plan au sol 3D', 'termine'], ['Choix des matériaux', 'termine'], ['Validation par la direction', 'termine']] }],
      ['salon', 'prep', 'Valider le budget du stand', 'claire', -10, -9, 'termine', { charge: 1, jalon: true, etiquettes: ['Validation'] }],
      ['salon', 'prep', 'Commander le mobilier et la signalétique', 'ines', -8, -2, 'en-cours', { lot: 'stand', charge: 6, priorite: 'urgente', etiquettes: ['Achat'], note: 'Devis reçu de deux fournisseurs ; attendre le bon de commande signé.', checklist: [['Comptoir d\'accueil', true], ['Kakémonos', true], ['Écran 55 pouces', false], ['Tabourets hauts', false]] }],
      ['salon', 'com', 'Créer l\'invitation clients', 'hugo', -5, 0, 'en-cours', { lot: 'comm', charge: 5, priorite: 'haute', etiquettes: ['Communication', 'Client'] }],
      ['salon', 'com', 'Envoyer l\'invitation par e-mail', 'thomas', 1, 3, 'a-faire', { lot: 'comm', charge: 2, etiquettes: ['Communication'] }],
      ['salon', 'com', 'Publier le compte à rebours sur les réseaux', 'thomas', 4, 18, 'a-faire', { lot: 'comm', charge: 4, sous: [['Visuel J-15', 'a-faire'], ['Visuel J-7', 'a-faire'], ['Visuel J-1', 'a-faire']] }],
      ['salon', 'prep', 'Fabriquer et poser le comptoir', 'lucas', -12, 19, 'en-cours', { lot: 'stand', charge: 24, etiquettes: ['Achat'] }],
      ['salon', 'log', 'Réserver la camionnette', '', 2, 6, 'a-faire', { lot: 'logi', charge: 1, priorite: 'haute' }],
      ['salon', 'log', 'Planning de présence sur le stand', 'claire', 6, 10, 'a-faire', { charge: 2 }],
      ['salon', 'log', 'Imprimer les catalogues', 'ines', 8, 15, 'en-attente', { lot: 'logi', charge: 1, etiquettes: ['Achat'], note: 'En attente du fichier final du catalogue.' }],
      ['salon', 'jourj', 'Montage du stand', 'ines', 20, 21, 'a-faire', { lot: 'logi', charge: 8 }],
      ['salon', 'jourj', 'Stand prêt pour l\'ouverture', 'claire', 21, 21, 'a-faire', { jalon: true }],
      ['salon', 'jourj', 'Tenue du stand (3 jours)', 'claire', 22, 24, 'a-faire', { charge: 24 }],
      ['salon', 'jourj', 'Démontage et retour du matériel', 'ines', 25, 25, 'a-faire', { lot: 'logi', charge: 6 }],

      ['site', 'cadrage', 'Atelier de cadrage avec la direction', 'sarah', -55, -54, 'termine', { charge: 4, etiquettes: ['Interne'] }],
      ['site', 'cadrage', 'Arborescence et contenus', 'thomas', -50, -40, 'termine', { charge: 10 }],
      ['site', 'maquettes', 'Maquettes des pages', 'hugo', -38, -20, 'termine', { lot: 'design', charge: 24, sous: [['Accueil', 'termine'], ['Page service', 'termine'], ['Prise de rendez-vous', 'termine'], ['Version téléphone', 'termine']] }],
      ['site', 'maquettes', 'Validation des maquettes', 'claire', -19, -18, 'termine', { jalon: true, etiquettes: ['Validation'] }],
      ['site', 'dev', 'Intégration des pages', 'sarah', -17, 5, 'en-cours', { lot: 'devweb', charge: 40, sous: [['Accueil', 'termine'], ['Pages services', 'termine'], ['Blog', 'en-cours'], ['Mentions légales', 'a-faire']] }],
      ['site', 'dev', 'Module de prise de rendez-vous', 'sarah', -6, 2, 'en-cours', { lot: 'devweb', charge: 16, priorite: 'haute', checklist: [['Créneaux', true], ['Confirmation par e-mail', true], ['Annulation', false]] }],
      ['site', 'dev', 'Rédiger les textes des services', 'thomas', -12, -3, 'en-cours', { charge: 8, priorite: 'haute', etiquettes: ['Communication'] }],
      ['site', 'recette', 'Recette complète', 'claire', 6, 13, 'a-faire', { charge: 8, checklist: [['Ordinateur', false], ['Téléphone', false], ['Formulaires', false], ['Vitesse', false]] }],
      ['site', 'recette', 'Mise en ligne', 'sarah', 13, 13, 'a-faire', { jalon: true }],
      ['site', 'recette', 'Former l\'équipe à la mise à jour du site', 'sarah', 14, 16, 'a-faire', { charge: 3 }],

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
      taches.push({ id, projet: p, phase: ph, lot: o.lot || '', parent, titre, responsable: resp, debut: d(deb), echeance: d(ech), statut, charge: o.charge ?? null, priorite: o.priorite || 'normale', etiquettes: o.etiquettes || [], jalon: !!o.jalon, note: o.note || '', checklist: (o.checklist || []).map(([x, f]) => ({ texte: x, fait: f })), faitLe: fait ? d(Math.min(ech, 0)) : '', ordre: taches.length, creeLe: d(Math.min(deb, 0) - 2), maj: 1 });
      (o.sous || []).forEach(([st, s]) => creer(p, ph, st, resp, deb, ech, s, { lot: o.lot, charge: o.charge ? Math.round(o.charge / o.sous.length) : null }, id));
    };
    L.forEach((l) => creer(...l));
    // Gantt : liens [projet, tâche précédente, tâche suivante, type, décalage] entre tâches de premier niveau.
    const parTitre = (p, x) => taches.find((t) => t.projet === p && !t.parent && t.titre.startsWith(x));
    [
      ['salon', 'Réserver l\'emplacement', 'Concevoir le stand'], ['salon', 'Concevoir le stand', 'Valider le budget'], ['salon', 'Valider le budget', 'Commander le mobilier'],
      ['salon', 'Créer l\'invitation', 'Envoyer l\'invitation'], ['salon', 'Envoyer l\'invitation', 'Publier le compte'], ['salon', 'Commander le mobilier', 'Réserver la camionnette'],
      ['salon', 'Fabriquer et poser', 'Montage du stand'], ['salon', 'Imprimer les catalogues', 'Montage du stand'], ['salon', 'Montage du stand', 'Stand prêt'], ['salon', 'Stand prêt', 'Tenue du stand'], ['salon', 'Tenue du stand', 'Démontage'],
      ['site', 'Atelier de cadrage', 'Arborescence'], ['site', 'Arborescence', 'Maquettes des pages'], ['site', 'Maquettes des pages', 'Validation des maquettes'], ['site', 'Validation des maquettes', 'Intégration des pages'],
      ['site', 'Intégration des pages', 'Recette complète'], ['site', 'Module de prise', 'Recette complète'], ['site', 'Rédiger les textes', 'Recette complète'], ['site', 'Recette complète', 'Mise en ligne'], ['site', 'Mise en ligne', 'Former l\'équipe'],
      ['demenagement', 'Plan d\'implantation', 'Cartons et étiquetage'], ['demenagement', 'Cartons et étiquetage', 'Jour du déménagement'], ['demenagement', 'Jour du déménagement', 'Rebrancher le réseau', 'FD', -1],
      ['gamme', 'Sélection finale', 'Shooting photo'], ['gamme', 'Shooting photo', 'Catalogue de la gamme'], ['gamme', 'Catalogue de la gamme', 'Soirée de lancement'],
    ].forEach(([p, a, b, type = 'FD', decalage = 0]) => { const s = parTitre(p, b), pr = parTitre(p, a); if (s && pr) (s.dependances = s.dependances || []).push({ id: pr.id, type, decalage }); });
    // Lignes de base posées il y a quelques semaines : [début, échéance] d'origine des tâches qui ont glissé depuis.
    const lignesBase = {
      salon: [-25, { 'Commander le mobilier': [-10, -5], 'Créer l\'invitation': [-7, -2], 'Envoyer l\'invitation': [-1, 1], 'Fabriquer et poser': [-12, 17] }],
      site: [-30, { 'Intégration des pages': [-17, 0], 'Module de prise': [-6, -1], 'Recette complète': [2, 8], 'Mise en ligne': [8, 8], 'Former l\'équipe': [9, 11] }],
    };
    // Budget : [id, projet, poste, catégorie, phase, lot, prévu (€ HT)] puis [projet, poste, libellé, fournisseur, montant, statut, jour d'engagement, jour de facture, n°].
    const postes = [
      ['p-stand', 'salon', 'Structure et mobilier du stand', 'Matériel et fournitures', 'prep', 'stand', 7500],
      ['p-fab', 'salon', 'Fabrication et pose (menuisier)', 'Sous-traitance', 'prep', 'stand', 3200],
      ['p-emplacement', 'salon', 'Emplacement et frais du salon', 'Location', 'prep', '', 2600],
      ['p-print', 'salon', 'Invitations et catalogues', 'Communication', 'com', 'comm', 1400],
      ['p-transport', 'salon', 'Transport et camionnette', 'Location', 'log', 'logi', 650],
      ['p-accueil', 'salon', 'Accueil, boissons et goodies', 'Divers', 'jourj', '', 900],
      ['p-heberg', 'site', 'Hébergement et nom de domaine', 'Logiciels et licences', 'recette', 'devweb', 240],
      ['p-photos', 'site', 'Banque d\'images et photos', 'Communication', 'maquettes', 'design', 600],
      ['p-rdv', 'site', 'Module de rendez-vous (licence)', 'Logiciels et licences', 'dev', 'devweb', 480],
      ['p-demenageur', 'demenagement', 'Déménageur', 'Sous-traitance', 'jour', '', 3800],
      ['p-peinture', 'demenagement', 'Peinture des nouveaux bureaux', 'Sous-traitance', 'avant', '', 2900],
      ['p-mobilier', 'demenagement', 'Mobilier complémentaire', 'Matériel et fournitures', 'avant', '', 2200],
    ].map(([id, pr, nom, categorie, phase, lot, prevu], i) => ({ id, projet: pr, nom, categorie, phase, lot, prevu, ordre: i, maj: 1 }));
    const depenses = [
      ['salon', 'p-emplacement', 'Emplacement 24 m² · salon de l\'habitat', 'Parc des expositions', 2480, 'payee', -38, -36, 'PE-2026-0412'],
      ['salon', 'p-stand', 'Cloisons, comptoir et kakémonos', 'Expo Stand Services', 5960, 'facturee', -9, -3, 'ESS-8841'],
      ['salon', 'p-stand', 'Écran 55 pouces et support', 'Bureau Vision', 1890, 'engagee', -2, null, ''],
      ['salon', 'p-fab', 'Fabrication du comptoir sur mesure', 'Atelier Garnier', 3450, 'facturee', -12, -1, 'AG-117'],
      ['salon', 'p-print', 'Impression des invitations', 'Imprimerie du Port', 420, 'payee', -6, -4, 'IP-2291'],
      ['salon', 'p-print', 'Catalogues (500 exemplaires)', 'Imprimerie du Port', 760, 'engagee', -1, null, ''],
      ['salon', '', 'Badges exposants supplémentaires', 'Parc des expositions', 90, 'payee', -20, -20, 'PE-2026-0533'],
      ['site', 'p-photos', 'Abonnement banque d\'images', 'Clichés Pro', 348, 'payee', -36, -36, 'CP-55120'],
      ['site', 'p-rdv', 'Licence annuelle du module de rendez-vous', 'Agendo', 480, 'facturee', -6, -5, 'AGD-3307'],
      ['demenagement', 'p-demenageur', 'Devis signé · déménagement du 10', 'Transports Bertin', 3650, 'engagee', -5, null, ''],
      ['demenagement', 'p-peinture', 'Peinture 140 m²', 'Déco & Murs', 2900, 'facturee', -15, -2, 'DM-0921'],
    ].map(([pr, poste, libelle, fournisseur, montant, statut, j, jf, numero], i) => ({ id: `d${i + 1}`, projet: pr, poste, libelle, fournisseur, montant, statut, date: d(j), dateFacture: jf === null ? '' : d(jf), numero, maj: 1 }));
    for (const [pid, [le, decal]] of Object.entries(lignesBase)) {
      const base = {};
      taches.filter((x) => x.projet === pid && (x.debut || x.echeance)).forEach((x) => { const k = Object.keys(decal).find((c) => !x.parent && x.titre.startsWith(c)); base[x.id] = k ? [d(decal[k][0]), d(decal[k][1])] : [x.debut, x.echeance]; });
      projets.find((p) => p.id === pid).ligneBase = { le: d(le), taches: base };
    }
    // Risques et réunions (lot 4).
    const idDe = (p, x) => parTitre(p, x)?.id || '';
    const risques = [
      { projet: 'salon', titre: 'Le mobilier est livré après le montage', categorie: 'Fournisseur', probabilite: 3, impact: 4, responsable: 'ines', reponse: 'reduire', revue: d(2), description: 'Le fournisseur annonce 3 semaines ; la commande n\'est pas encore signée.', actions: [{ texte: 'Relancer le fournisseur chaque lundi', responsable: 'ines', echeance: d(6) }, { texte: 'Repérer un loueur de mobilier en secours', responsable: 'claire', echeance: d(4) }] },
      { projet: 'salon', titre: 'Comptoir pas terminé pour le montage', categorie: 'Délais', probabilite: 2, impact: 4, responsable: 'lucas', reponse: 'reduire', revue: d(7), actions: [{ texte: 'Point d\'avancement à l\'atelier', responsable: 'claire', echeance: d(5), tache: '' }] },
      { projet: 'salon', titre: 'Dépassement du budget du stand', categorie: 'Budget', probabilite: 2, impact: 3, responsable: 'claire', reponse: 'reduire', statut: 'surveille', revue: d(10) },
      { projet: 'salon', titre: 'Faible affluence le premier jour', categorie: 'Client', probabilite: 2, impact: 2, responsable: 'thomas', reponse: 'accepter' },
      { projet: 'site', titre: 'Le module de rendez-vous n\'est pas fiable à la mise en ligne', categorie: 'Technique', probabilite: 3, impact: 3, responsable: 'sarah', reponse: 'reduire', revue: d(3), actions: [{ texte: 'Tests sur téléphone avec trois personnes', responsable: 'sarah', echeance: d(4) }] },
      { projet: 'site', titre: 'Textes des services livrés en retard', categorie: 'Délais', probabilite: 2, impact: 2, responsable: 'thomas', reponse: 'reduire', statut: 'clos' },
      { projet: 'demenagement', titre: 'Ligne internet non transférée le jour J', categorie: 'Fournisseur', probabilite: 3, impact: 3, responsable: 'claire', reponse: 'transferer', revue: d(-1), description: 'Délai opérateur de 10 jours ouvrés.', actions: [{ texte: 'Commander une box 4G de secours', responsable: 'claire', echeance: d(2) }] },
    ].map((r, i) => ({ ...r, id: `r${i + 1}`, creeLe: d(-20), maj: 1 }));
    const reunions = [
      { projet: 'salon', titre: 'Lancement du projet stand', date: d(-38), heure: '10:00', lieu: 'Salle de réunion', statut: 'tenue', participants: ['claire', 'hugo', 'ines', 'thomas'],
        ordreDuJour: [{ texte: 'Objectifs du salon' }, { texte: 'Budget et lots' }, { texte: 'Planning jusqu\'au jour J' }],
        compteRendu: 'Objectif : 150 contacts qualifiés sur les 3 jours. Stand de 24 m² validé, enveloppe de 18 000 € HT.',
        decisions: [{ texte: 'Trois lots : stand, communication, logistique' }, { texte: 'Lucas fabrique le comptoir sur mesure' }],
        actions: [{ texte: 'Concevoir le stand', responsable: 'hugo', echeance: d(-12), tache: idDe('salon', 'Concevoir le stand') }, { texte: 'Réserver l\'emplacement', responsable: 'claire', echeance: d(-35), fait: true }] },
      { projet: 'salon', titre: 'Point hebdomadaire salon', date: d(-6), heure: '09:00', lieu: 'Visio', statut: 'tenue', participants: ['claire', 'hugo', 'ines', 'thomas', 'lucas'],
        ordreDuJour: [{ texte: 'Reprise des actions' }, { texte: 'Commande du mobilier' }, { texte: 'Invitation clients' }],
        compteRendu: 'Deux devis reçus pour le mobilier, écart de 600 €. L\'invitation part la semaine prochaine.',
        decisions: [{ texte: 'Fournisseur B retenu pour le mobilier' }],
        actions: [{ texte: 'Commander le mobilier et la signalétique', responsable: 'ines', echeance: d(-2), tache: idDe('salon', 'Commander le mobilier') }, { texte: 'Créer l\'invitation clients', responsable: 'hugo', echeance: d(0), tache: idDe('salon', 'Créer l\'invitation') }, { texte: 'Envoyer le plan du stand à l\'organisateur', responsable: 'claire', echeance: d(-3) }] },
      { projet: 'salon', titre: 'Point hebdomadaire salon', date: d(1), heure: '09:00', lieu: 'Visio', participants: ['claire', 'hugo', 'ines', 'thomas', 'lucas'],
        ordreDuJour: [{ texte: 'Reprise des actions' }, { texte: 'Risque livraison du mobilier' }, { texte: 'Planning de présence sur le stand' }] },
      { projet: 'site', titre: 'Revue des maquettes', date: d(-19), heure: '14:00', statut: 'tenue', participants: ['sarah', 'hugo', 'claire'], decisions: [{ texte: 'Maquettes validées, page d\'accueil avec prise de rendez-vous en haut' }],
        actions: [{ texte: 'Intégrer les pages', responsable: 'sarah', echeance: d(5), tache: idDe('site', 'Intégration des pages') }] },
      { projet: 'site', titre: 'Comité de recette', date: d(6), heure: '10:30', participants: ['sarah', 'claire'], ordreDuJour: [{ texte: 'Plan de recette' }, { texte: 'Date de mise en ligne' }] },
    ].map((r, i) => ({ ...r, id: `m${i + 1}`, creeLe: d(-40), maj: 1 }));
    const e = R.normaliserEtat({ prenom: 'Claire', tutorielVu: false, risques, reunions, personnes: personnes.map((p) => ({ ...p, maj: 1 })), equipes: equipes.map((q) => ({ ...q, maj: 1 })), projets: projets.map((p, i) => ({ ...p, ordre: i, creeLe: p.debut, maj: 1 })), taches, postes, depenses }, t, B);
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
    equipe: MARQUEUR('rond', 'var(--rouge)'),
    gantt: MARQUEUR('carre', 'var(--bleu)'),
    calendrier: MARQUEUR('triangle', 'var(--rouge)'),
    budget: MARQUEUR('carre', 'var(--jaune)'),
    pilotage: MARQUEUR('quart', 'var(--vert)'),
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
    gauche: trait('<path d="m15 6-6 6 6 6"/>', 18),
    droite: trait('<path d="m9 6 6 6-6 6"/>', 18),
    bas: trait('<path d="m6 9 6 6 6-6"/>', 18),
    suppr: trait('<path d="M6 6l12 12M18 6 6 18"/>', 18),
  };
  const ONGLETS = [['projets', 'Projets'], ['liste', 'Liste'], ['kanban', 'Kanban'], ['gantt', 'Gantt'], ['calendrier', 'Calendrier'], ['mes', 'Mes tâches'], ['equipe', 'Équipe'], ['budget', 'Budget'], ['pilotage', 'Pilotage'], ['reglages', 'Réglages']];
  const TITRES = { projets: 'Projets', liste: 'Liste des tâches', kanban: 'Kanban', gantt: 'Gantt', calendrier: 'Calendrier', mes: 'Mes tâches', equipe: 'Équipe', budget: 'Budget', pilotage: 'Pilotage', reglages: 'Réglages' };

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
        <nav class="onglets" aria-label="Sections">${ONGLETS.map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}" title="${nom}">${ICONES[id]}<span>${nom}</span></button>`).join('')}</nav>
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
    $('#vue').innerHTML = { projets: vueProjets, liste: vueListe, kanban: vueKanban, gantt: vueGantt, calendrier: vueCalendrier, mes: vueMes, equipe: () => basculeEquipe() + (affichage.equipeVue === 'charge' ? vueCharge() : vueEquipe()), budget: vueBudget, pilotage: vuePilotage, reglages: vueReglages }[vue]();
    if (vue === 'kanban') brancherKanban();
    if (vue === 'equipe' && affichage.equipeVue !== 'charge') brancherOrg();
    if (vue === 'budget') brancherBudget();
    if (vue === 'gantt') brancherGantt();
    if (vue === 'calendrier') brancherCalendrier();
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
        ${(() => { const b = R.syntheseBudget(E, p.id); return b.actif ? `<span class="budget-carte">Budget : <b>${eur(b.total.engage)}</b> engagés sur ${eur(b.enveloppe ?? b.total.prevu)}${b.etat !== 'ok' ? ` · ${puceBudget(b.etat)}` : ''}</span>` : ''; })()}
      </div>
      <div class="projet-pied">
        ${p.archive
          ? `<button class="btn petit" data-action="projet-restaurer" data-id="${p.id}">Restaurer</button><button class="btn petit" data-action="detail-projet" data-id="${p.id}">Fiche</button>`
          : `<button class="btn petit" data-action="voir-projet" data-id="${p.id}">Tâches</button><button class="btn petit" data-action="voir-kanban" data-id="${p.id}">Kanban</button><button class="btn petit" data-action="gantt-voir" data-id="${p.id}">Gantt</button><button class="btn petit" data-action="voir-equipe" data-id="${p.id}">Équipe</button><button class="btn petit" data-action="budget-voir" data-id="${p.id}">Budget</button><button class="btn petit" data-action="detail-projet" data-id="${p.id}">Fiche</button>`}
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
          <ul>${E.personnes.map((p) => `<li class="ligne-reglage"><button class="personne-ligne titre-tache" data-action="detail-personne" data-id="${p.id}">${avatar(p.id)}<span><b>${esc(p.nom)}</b><small>${esc([p.role || 'Rôle non précisé', E.equipes.find((q) => q.id === p.equipe)?.nom].filter(Boolean).join(' · '))} · ${heures(p.capacite)} / sem.${p.cout != null ? ` · ${String(p.cout).replace('.', ',')} € / h` : ''}</small></span></button>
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
        <section class="groupe"><h3>Équipes de l'organisation</h3><p class="aide">Services ou pôles de l'entreprise, pour l'organigramme des ressources (onglet Équipe). Une personne sans rattachement va sous le responsable de son équipe.</p>
          <ul>${E.equipes.map((q) => `<li class="ligne-reglage" style="${styleCouleur(q.couleur)}"><button class="titre-tache" data-action="org-voir-equipe" data-id="${q.id}"><b>${esc(q.nom)}</b> <small class="aide">${esc(personne(q.responsable)?.nom || 'sans responsable')} · ${pluriel(E.personnes.filter((x) => x.equipe === q.id).length, 'personne')}</small></button></li>`).join('') || '<li class="aide">Aucune équipe.</li>'}</ul>
          <form class="form-ajout" data-ajout="equipe"><label class="sr-only" for="nouvelle-equipe">Nouvelle équipe</label><input id="nouvelle-equipe" name="nom" maxlength="60" placeholder="Nouvelle équipe"><button class="btn petit">Ajouter</button></form></section>
        <section class="groupe"><h3>Budget</h3><p class="aide">Catégories proposées pour les postes budgétaires, et seuil d'alerte : un poste est signalé quand son engagé atteint ce pourcentage du prévu.</p>
          <label class="champ">Seuil d'alerte (% du prévu engagé)<input data-champ="seuil-budget" inputmode="numeric" value="${E.seuilBudget}" maxlength="3"></label>
          <ul>${E.categoriesBudget.map((x, i) => `<li class="ligne-reglage"><span>${esc(x)}</span><span class="boutons"><button class="btn-icone petit" data-action="categorie-suppr" data-i="${i}" aria-label="Retirer ${esc(x)}">${ICONES.suppr}</button></span></li>`).join('') || '<li class="aide">Aucune catégorie.</li>'}</ul>
          <form class="form-ajout" data-ajout="categorie"><label class="sr-only" for="nouvelle-categorie">Nouvelle catégorie</label><input id="nouvelle-categorie" name="nom" maxlength="40" placeholder="Nouvelle catégorie"><button class="btn petit">Ajouter</button></form></section>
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
      if (champ === 'seuil-budget') {
        const v = R.nombre(el.value, 50, 100);
        if (v === null) { el.value = E.seuilBudget; return toast('Le seuil est un pourcentage entre 50 et 100.'); }
        retenir(); E.seuilBudget = Math.round(v); E.majReglages = ms(); sauver(); rendre();
        return toast(`Seuil d'alerte : ${E.seuilBudget} % du prévu.`, { libelle: 'Annuler', faire: annuler });
      }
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
      } else if (f.dataset.ajout === 'equipe') {
        E.equipes.push(R.normaliserEquipe({ nom, maj: ms() }, E.equipes.length, B.couleurs));
      } else if (f.dataset.ajout === 'categorie') {
        if (!R.ajouterNom(E.categoriesBudget, nom)) return toast('Cette catégorie existe déjà.');
        E.majReglages = ms();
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

  // ---------- Équipe : organigramme du projet et des ressources (lot 2) ----------
  // Mise en page par le moteur de l'Organigramme QME (window.RGN, templates/organigramme/regles.js) : mêmes dispositions,
  // lots en blocs, cases Encadrée ou Blocs, même rendu d'impression pour le PDF. Chaque carte est reliée aux tâches :
  // rôle, tâches ouvertes et charge des 4 prochaines semaines comparée à la capacité.
  const RGN = window.RGN;
  const DISPOSITIONS = [['horizontale', 'Horizontale'], ['compacte', 'Compacte'], ['eventail', 'Éventail'], ['liste', 'Liste']];
  const STYLES_CASES = [['encadree', 'Encadrée'], ['blocs', 'Blocs']];
  const HAUTEUR_STYLE = { encadree: 26, blocs: 4 };
  const EXTRA_CHARGE = 20;
  const orgVue = { z: 1, x: 0, y: 0, auto: true, lay: null };
  const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
  const eurSigne = (n) => `${Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('fr-FR')} €`;

  function porteeOrg() {
    if (affichage.org === 'organisation') return 'organisation';
    const p = projet(affichage.org);
    if (p && !p.archive) return p.id;
    const q = affichage.projet !== 'tous' && projet(affichage.projet) && !projet(affichage.projet).archive ? affichage.projet : R.projetsActifs(E)[0]?.id;
    return q || 'organisation';
  }
  const modeOrg = () => (estTel() ? 'liste' : (DISPOSITIONS.some(([id]) => id === affichage.orgMode) ? affichage.orgMode : 'compacte'));
  const styleOrg = () => (affichage.orgStyle === 'blocs' ? 'blocs' : 'encadree');
  const etatOrg = (portee) => RGN.normaliserEtat(R.donneesOrganigramme(E, portee), B.org);
  const couleurOrg = (id) => B.org.couleurs.find((c) => c.id === id) || B.org.couleurs[0];
  const chargeDe = (id, portee) => R.chargePersonne(E, id, { projet: portee === 'organisation' ? '' : portee, auj: auj() });
  const classeCharge = (c) => (c.taux > 1 ? 'surcharge' : c.taux >= 0.85 ? 'pleine' : '');
  const jaugeCharge = (c) => `<span class="jauge-charge ${classeCharge(c)}" title="${esc(`${heures(c.periode)} prévues sur 4 semaines pour ${heures(c.capacite)} de capacité`)}"><i style="width:${Math.min(100, c.taux * 100).toFixed(0)}%"></i></span>`;
  const libelleCharge = (c) => `${pluriel(c.ouvertes, 'tâche')} · ${pourcent(c.taux)}`;
  const boucleManager = (id, cible) => { for (let x = cible, n = 0; x && n < 500; x = personne(x)?.manager, n++) if (x === id) return true; return false; };

  function vueEquipe() {
    const tete = (actions = '') => `<div class="vue-tete"><div><h1>Équipe</h1><p>L'organigramme de chaque projet (rôles, lots, rattachements) et celui de l'organisation, relié aux tâches : chaque carte montre les tâches ouvertes et la charge des 4 prochaines semaines.</p></div><div class="actions">${actions}</div></div>`;
    if (!RGN) return `${tete()}<p class="vide-liste">Le moteur d'organigramme n'a pas pu être chargé. Recharge la page une fois en ligne.</p>`;
    const portee = porteeOrg();
    const p = portee === 'organisation' ? null : projet(portee);
    const actions = (p ? `<button class="btn" data-action="org-lot">${ICONES.plus}Lot</button><button class="btn primaire" data-action="org-membre">${ICONES.plus}Membre</button>`
      : `<button class="btn" data-action="org-equipe">${ICONES.plus}Équipe</button><button class="btn primaire" data-action="org-personne">${ICONES.plus}Personne</button>`) + '<button class="btn" data-action="org-pdf">Exporter en PDF</button>';
    const O = etatOrg(portee);
    const mode = modeOrg();
    const barre = `<div class="outils filtres barre-org">
      <label class="champ">Organigramme<select data-action="org-portee"><option value="organisation" ${portee === 'organisation' ? 'selected' : ''}>Toute l'organisation</option>${R.projetsActifs(E).map((x) => `<option value="${x.id}" ${portee === x.id ? 'selected' : ''}>Projet · ${esc(x.nom)}</option>`).join('')}</select></label>
      ${estTel() ? '' : `<div class="segments" role="group" aria-label="Disposition">${DISPOSITIONS.map(([id, nom]) => `<button type="button" class="segment" data-action="org-mode" data-valeur="${id}" aria-pressed="${mode === id}">${nom}</button>`).join('')}</div>`}
      ${mode === 'liste' ? '' : `<div class="segments" role="group" aria-label="Cases">${STYLES_CASES.map(([id, nom]) => `<button type="button" class="segment" data-action="org-style" data-valeur="${id}" aria-pressed="${styleOrg() === id}">${nom}</button>`).join('')}</div>
      <div class="zoom-org"><button class="btn-icone petit" data-action="org-zoom" data-valeur="0.8" aria-label="Dézoomer">−</button><span class="zoom-val" aria-live="polite">${Math.round(orgVue.z * 100)} %</span><button class="btn-icone petit" data-action="org-zoom" data-valeur="1.25" aria-label="Zoomer">+</button><button class="btn petit" data-action="org-ajuster">Tout voir</button></div>`}
    </div>`;
    if (!O.personnes.length) {
      const vide = p ? 'Aucun membre pour l\'instant : choisis un chef de projet dans la fiche du projet, confie des tâches ou ajoute un membre.' : 'Ajoute les personnes de l\'organisation, puis leurs équipes et leurs rattachements.';
      return `${tete(actions)}${barre}<div class="vide-etat">${FORME_VIDE}<div><h2>Organigramme vide</h2><p>${vide}</p></div></div>`;
    }
    const legende = `<p class="legende-org"><span><i class="l-plein"></i>Rattachement</span><span><i class="l-defaut"></i>Par défaut : sous le responsable ${p ? 'du lot' : 'de l\'équipe'}</span>${p && p.lots.length ? '<span><i class="l-lot"></i>Lot</span>' : ''}<span><i class="l-charge"></i>Charge sur 4 semaines / capacité</span>${estTel() || mode === 'liste' ? '' : '<span>Glisse une carte sur une autre pour changer son rattachement, ou sur un lot pour l\'y ranger.</span>'}</p>`;
    return `${tete(actions)}${barre}
      ${mode === 'liste' ? listeOrg(O, portee) : `<div class="toile-org" id="toile-org"><div class="plan-org" id="plan-org" data-style="${styleOrg()}"></div></div>`}
      ${legende}
      ${tableEquipe(O, portee)}`;
  }

  function noeudOrg(n, O, portee) {
    const pos = `left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px`;
    if (n.bloc) {
      const u = RGN.unite(O, n.bloc), c = couleurOrg(u?.couleur);
      const t = RGN.texteBloc(O, RGN.hierarchie(O).blocs.find((x) => x.unite === n.bloc) || { unite: n.bloc, responsable: null, membres: 0 });
      return `<div class="noeud-org bloc-lot" role="button" tabindex="0" data-action="org-voir-lot" data-id="${n.bloc}" aria-label="${esc(`${t.nom}, ${t.poste}`)}" style="${pos};--c:${c.hex};--t:${c.texte}"><small>${esc(t.unite)}</small><b>${esc(t.nom)}</b><span>${esc(t.poste)}</span></div>`;
    }
    const pr = RGN.personne(O, n.id), pers = personne(n.id);
    if (!pr || !pers) return '';
    const u = RGN.unite(O, pr.unites[0]);
    const c = couleurOrg(u?.couleur || pers.couleur);
    const ch = chargeDe(pers.id, portee);
    const t = RGN.texteCarte(O, pr);
    return `<div class="noeud-org${n.orbe ? ' orbe' : ''}" role="button" tabindex="0" draggable="true" data-action="org-voir" data-id="${pers.id}" aria-label="${esc(`${pers.nom}${pr.poste ? `, ${pr.poste}` : ''}. ${libelleCharge(ch)} de charge`)}" style="${pos};--c:${c.hex};--p:${c.teinte};--t:${c.texte}">
      ${avatar(pers.id)}<span class="noeud-texte"><b>${esc(t.nom)}</b>${t.poste ? `<span>${esc(t.poste)}</span>` : ''}${t.unite ? `<small>${esc(t.unite)}</small>` : ''}<em class="charge-ligne">${jaugeCharge(ch)}${libelleCharge(ch)}</em></span></div>`;
  }

  function dessinerOrg() {
    const plan = $('#plan-org');
    if (!plan || !RGN) return;
    const portee = porteeOrg();
    const O = etatOrg(portee);
    const lay = RGN.disposition(O, { mode: modeOrg(), extraH: (HAUTEUR_STYLE[styleOrg()] || 0) + EXTRA_CHARGE });
    orgVue.lay = lay;
    plan.style.width = `${lay.largeur}px`; plan.style.height = `${lay.hauteur}px`;
    plan.innerHTML = `<svg class="liens-org" width="${lay.largeur}" height="${lay.hauteur}" aria-hidden="true">
      ${(lay.cadres || []).map((k) => `<rect class="cadre-lot" x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="8" style="--c:${couleurOrg(RGN.unite(O, k.unite)?.couleur).hex}"/>`).join('')}
      ${lay.liens.map((l) => `<path ${l.implicite ? 'class="implicite" ' : ''}d="${l.d}"/>`).join('')}</svg>
      ${lay.noeuds.map((n) => noeudOrg(n, O, portee)).join('')}`;
    if (orgVue.auto) ajusterOrg(); else appliquerZoomOrg();
  }
  function appliquerZoomOrg() {
    const p = $('#plan-org');
    if (!p) return;
    p.style.transform = `translate(${orgVue.x}px,${orgVue.y}px) scale(${orgVue.z})`;
    const v = $('.zoom-val');
    if (v) v.textContent = `${Math.round(orgVue.z * 100)} %`;
  }
  function ajusterOrg() {
    const t = $('#toile-org'), lay = orgVue.lay;
    if (!t || !lay) return;
    const W = t.clientWidth, H = t.clientHeight;
    orgVue.z = Math.max(0.25, Math.min(1, (W - 32) / lay.largeur, (H - 32) / lay.hauteur));
    orgVue.x = (W - lay.largeur * orgVue.z) / 2;
    orgVue.y = Math.max(16, (H - lay.hauteur * orgVue.z) / 2);
    orgVue.auto = true;
    appliquerZoomOrg();
  }
  function zoomerOrg(f) {
    const t = $('#toile-org');
    if (!t) return;
    const cx = t.clientWidth / 2, cy = t.clientHeight / 2, z = Math.max(0.2, Math.min(2.5, orgVue.z * f));
    orgVue.x = cx - ((cx - orgVue.x) * z) / orgVue.z; orgVue.y = cy - ((cy - orgVue.y) * z) / orgVue.z;
    orgVue.z = z; orgVue.auto = false;
    appliquerZoomOrg();
  }
  function brancherOrg() {
    const t = $('#toile-org');
    if (!t) return;
    dessinerOrg();
    let pan = null, glisseOrg = null;
    t.addEventListener('pointerdown', (e) => { if (e.target.closest('.noeud-org') || e.button) return; pan = { x: e.clientX - orgVue.x, y: e.clientY - orgVue.y }; t.setPointerCapture(e.pointerId); t.classList.add('saisie'); });
    t.addEventListener('pointermove', (e) => { if (!pan) return; orgVue.x = e.clientX - pan.x; orgVue.y = e.clientY - pan.y; orgVue.auto = false; appliquerZoomOrg(); });
    const fin = () => { pan = null; t.classList.remove('saisie'); };
    t.addEventListener('pointerup', fin); t.addEventListener('pointercancel', fin);
    t.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomerOrg(e.deltaY < 0 ? 1.1 : 0.9); }, { passive: false });
    // Glisser une carte sur une autre : nouveau rattachement ; sur un lot : la personne y est rangée.
    t.addEventListener('dragstart', (e) => { const n = e.target.closest('.noeud-org[draggable]'); if (!n) return; glisseOrg = n.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', glisseOrg); n.classList.add('deplace'); });
    t.addEventListener('dragend', () => { glisseOrg = null; t.querySelectorAll('.deplace,.cible').forEach((x) => x.classList.remove('deplace', 'cible')); });
    t.addEventListener('dragover', (e) => { const n = e.target.closest('.noeud-org'); if (!glisseOrg || !n || n.dataset.id === glisseOrg) return; e.preventDefault(); t.querySelectorAll('.cible').forEach((x) => x !== n && x.classList.remove('cible')); n.classList.add('cible'); });
    t.addEventListener('drop', (e) => { const n = e.target.closest('.noeud-org'); if (!glisseOrg || !n || n.dataset.id === glisseOrg) return; e.preventDefault(); const id = glisseOrg; glisseOrg = null; rattacherOrg(id, n.classList.contains('bloc-lot') ? { lot: n.dataset.id } : { sous: n.dataset.id }); });
  }

  function rattacherOrg(id, { sous = '', lot = null } = {}) {
    const portee = porteeOrg();
    const pers = personne(id);
    if (!pers) return;
    if (portee === 'organisation') {
      if (!sous || !personne(sous)) return;
      if (boucleManager(id, sous)) return toast(`Impossible : ${personne(sous).nom} est déjà rattaché à ${pers.nom}, directement ou non.`);
      retenir();
      pers.manager = sous; pers.maj = ms();
      sauver(); rendre();
      return toast(`${pers.nom} : rattachement à ${personne(sous).nom}.`, { libelle: 'Annuler', faire: annuler });
    }
    const p = projet(portee);
    const m = R.membresProjet(E, portee).find((x) => x.personne === id) || { personne: id, role: '', lot: '' };
    retenir();
    const ok = R.definirMembre(E, portee, { ...m, rattache: lot !== null ? '' : sous, lot: lot !== null ? lot : m.lot }, ms());
    if (!ok) { annulation = null; return toast('Rattachement impossible : il créerait une boucle.'); }
    sauver(); rendre();
    toast(lot !== null ? `${pers.nom} rejoint le lot « ${p.lots.find((l) => l.id === lot)?.nom || ''} ».` : `${pers.nom} : rattachement à ${personne(sous)?.nom}.`, { libelle: 'Annuler', faire: annuler });
  }

  // Liste indentée (téléphone, lecteurs d'écran) : même hiérarchie que l'arbre.
  function listeOrg(O, portee) {
    const hi = RGN.hierarchie(O);
    const items = [...O.personnes.map((x) => x.id), ...hi.blocs.map((b) => b.id)];
    const ens = new Set(items);
    const vus = new Set();
    const ligne = (id, niv) => {
      if (vus.has(id)) return '';
      vus.add(id);
      const sous = items.filter((c) => hi.parent.get(c) === id).map((c) => ligne(c, niv + 1)).join('');
      if (RGN.estBloc(id)) {
        const b = hi.blocs.find((x) => x.id === id), c = couleurOrg(RGN.unite(O, b.unite)?.couleur), t = RGN.texteBloc(O, b);
        return `<li><button class="ligne-org ligne-lot" style="--niv:${niv};--c:${c.hex};--t:${c.texte}" data-action="org-voir-lot" data-id="${b.unite}"><span class="nom-org"><small>${esc(t.unite)}</small><b>${esc(t.nom)}</b><span>${esc(t.poste)}</span></span></button>${sous ? `<ul>${sous}</ul>` : ''}</li>`;
      }
      const pers = personne(id), pr = RGN.personne(O, id), u = RGN.unite(O, pr.unites[0]), ch = chargeDe(id, portee);
      return `<li><button class="ligne-org" style="--niv:${niv};--c:${couleurOrg(u?.couleur || pers.couleur).hex}" data-action="org-voir" data-id="${id}">${avatar(id)}<span class="nom-org"><b>${esc(pers.nom)}</b><span>${esc([pr.poste, u && u.id !== R.RACINE_PROJET && u.type !== 'lot' ? u.nom : ''].filter(Boolean).join(' · '))}</span></span><span class="charge-org">${jaugeCharge(ch)}<small>${libelleCharge(ch)}</small></span></button>${sous ? `<ul>${sous}</ul>` : ''}</li>`;
    };
    let html = items.filter((id) => !hi.parent.get(id) || !ens.has(hi.parent.get(id))).map((id) => ligne(id, 0)).join('');
    html += items.filter((id) => !vus.has(id)).map((id) => ligne(id, 0)).join('');
    return `<ul class="liste-org" aria-label="Organigramme">${html}</ul>`;
  }

  function tableEquipe(O, portee) {
    const p = portee === 'organisation' ? null : projet(portee);
    const mgr = RGN.managersEffectifs(O);
    const lignes = O.personnes.map((pr) => {
      const pers = personne(pr.id), u = RGN.unite(O, pr.unites[0]), ch = chargeDe(pr.id, portee), m = mgr.get(pr.id);
      const chef = m ? (RGN.estBloc(m) ? `Lot ${RGN.unite(O, m.slice(4))?.nom || ''}` : personne(m)?.nom) : '';
      return `<tr><th scope="row"><button class="titre-tache personne-cellule" data-action="org-voir" data-id="${pr.id}">${avatar(pr.id)}<span>${esc(pers.nom)}</span></button></th><td>${esc(pr.poste || '—')}</td><td>${u && u.id !== R.RACINE_PROJET ? esc(u.nom) : '—'}</td><td>${esc(chef || '—')}</td><td class="nb">${ch.ouvertes}${ch.retard ? ` <span class="puce-info retard">${ch.retard} en retard</span>` : ''}</td><td class="nb">${heures(ch.heures)}</td><td class="nb">${jaugeCharge(ch)} ${pourcent(ch.taux)}</td></tr>`;
    }).join('');
    return `<section class="bloc-tableau"><h2>${p ? 'Rôles et charge dans le projet' : 'Équipe et charge, tous projets'}</h2><p class="aide">Charge : heures restantes des tâches ouvertes prévues sur les 4 prochaines semaines, comparées à la capacité de la personne sur la même période. ${p ? 'Seules les tâches de ce projet comptent.' : 'Les tâches de tous les projets en cours comptent.'}</p>
      <div class="defile-tableau"><table class="tableau-pjt"><thead><tr><th scope="col">Personne</th><th scope="col">Rôle</th><th scope="col">${p ? 'Lot' : 'Équipe'}</th><th scope="col">Rattachement</th><th scope="col" class="nb">Tâches ouvertes</th><th scope="col" class="nb">Heures restantes</th><th scope="col" class="nb">Charge 4 sem.</th></tr></thead><tbody>${lignes}</tbody></table></div></section>`;
  }

  // Fiche d'un membre dans un projet : rôle, lot, rattachement.
  function modaleMembre(pid, id = null) {
    const p = projet(pid);
    if (!p) return;
    const membres = R.membresProjet(E, pid);
    const m = id ? (membres.find((x) => x.personne === id) || { personne: id, role: '', rattache: '', lot: '', explicite: false }) : null;
    const libres = E.personnes.filter((x) => !membres.some((y) => y.personne === x.id));
    const ch = id ? chargeDe(id, pid) : null;
    const corps = `<div class="grille-champs">
      ${m ? `<p class="large"><b>${esc(personne(id).nom)}</b> · ${libelleCharge(ch)} de charge dans ce projet, ${heures(ch.heures)} restantes${ch.retard ? `, ${ch.retard} en retard` : ''}.</p>`
        : `<label class="champ">Personne de l'équipe<select name="personne">${options(libres.map((x) => [x.id, x.nom]), '', libres.length ? 'Choisir…' : 'Aucune autre personne')}</select></label><label class="champ">Ou nouvelle personne<input name="nouvelle" maxlength="60" placeholder="Prénom et nom"></label>`}
      <label class="champ">Rôle dans le projet<input name="role" maxlength="60" value="${esc(m?.role || '')}" list="roles-projet" placeholder="Par exemple « Responsable de lot »"><datalist id="roles-projet">${B.rolesProjet.map((r) => `<option value="${esc(r)}">`).join('')}</datalist></label>
      <label class="champ">Lot<select name="lot">${options(p.lots.map((l) => [l.id, l.nom]), m?.lot || '', 'Aucun lot')}</select></label>
      <label class="champ large">Rattachement (rend compte à)<select name="rattache">${options(membres.filter((x) => x.personne !== id).map((x) => [x.personne, personne(x.personne).nom]), m?.rattache || '', 'Par défaut : responsable du lot, sinon chef de projet')}</select></label>
      ${m && !m.explicite ? '<p class="large aide">Membre présent d\'office (chef de projet, responsable de lot ou responsable d\'une tâche). Enregistrer fixe son rôle, son lot et son rattachement.</p>' : ''}
      <p class="erreur large" role="alert"></p></div>`;
    const pied = `<button class="btn primaire" value="ok">Enregistrer</button>${m ? `<button class="btn" type="button" data-action="detail-personne" data-id="${id}">Fiche de la personne</button>${m.explicite ? `<button class="btn danger gauche" type="button" data-action="org-retirer" data-id="${id}">Retirer du projet</button>` : ''}` : '<button class="btn" value="annuler">Annuler</button>'}`;
    ouvrirModale(m ? 'Membre du projet' : 'Nouveau membre', corps, pied, (f) => {
      let qui = id || String(f.get('personne') || '');
      const nouvelle = String(f.get('nouvelle') || '').trim();
      if (!qui && !nouvelle) return 'Choisis une personne ou saisis un nom.';
      const champs = { role: String(f.get('role') || '').trim(), lot: String(f.get('lot') || ''), rattache: String(f.get('rattache') || '') };
      retenir();
      if (!qui) { const np = R.normaliserPersonne({ nom: nouvelle, maj: ms() }, E.personnes.length, B.couleurs, B.capaciteDefaut); E.personnes.push(np); qui = np.id; }
      if (!R.definirMembre(E, pid, { personne: qui, ...champs }, ms())) { E = annulation; annulation = null; return 'Ce rattachement créerait une boucle : la personne choisie rend déjà compte à ce membre.'; }
      sauver(); rendre(); toast('Membre enregistré.', { libelle: 'Annuler', faire: annuler });
    });
  }

  // Lot d'un projet : nom, responsable, couleur (aussi modifiable dans la fiche du projet).
  function modaleLot(pid, lid = null) {
    const p = projet(pid);
    if (!p) return;
    const l = lid ? p.lots.find((x) => x.id === lid) : null;
    const v = l || { nom: '', responsable: '', couleur: B.couleurs[(p.lots.length + 1) % B.couleurs.length].id };
    const n = l ? E.taches.filter((t) => t.lot === l.id).length : 0;
    const corps = `<div class="grille-champs">
      <label class="champ large">Nom du lot<input name="nom" required maxlength="60" value="${esc(v.nom)}" placeholder="Par exemple « Lot 2 · Aménagement »"></label>
      <label class="champ large">Responsable du lot<select name="responsable">${options(E.personnes.map((x) => [x.id, x.nom]), v.responsable, 'Personne')}</select></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Couleur</legend>${pastillesCouleurs('couleur', v.couleur)}</fieldset>
      <p class="large aide">Un lot regroupe une part du travail confiée à un responsable (lot technique, sous-ensemble, prestataire). Tâches, membres et postes budgétaires peuvent y être rangés.${l ? ` ${pluriel(n, 'tâche')} dans ce lot.` : ''}</p>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale(l ? 'Lot' : 'Nouveau lot', corps, `<button class="btn primaire" value="ok">${l ? 'Enregistrer' : 'Créer le lot'}</button>${l ? `<button class="btn danger gauche" type="button" data-action="lot-suppr" data-id="${l.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`, (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom au lot.';
      retenir();
      const champs = { nom: nom.slice(0, 60), responsable: String(f.get('responsable') || ''), couleur: String(f.get('couleur') || v.couleur) };
      if (l) Object.assign(l, champs); else p.lots.push({ id: R.nouvelId(), ...champs });
      p.maj = ms();
      sauver(); rendre(); toast(l ? 'Lot enregistré.' : `Lot « ${champs.nom} » créé.`, { libelle: 'Annuler', faire: annuler });
    });
  }
  // Supprime un lot : ses tâches, membres et postes budgétaires restent, sans lot.
  function supprimerLot(lid) {
    const p = E.projets.find((x) => x.lots.some((l) => l.id === lid));
    if (!p) return;
    const l = p.lots.find((x) => x.id === lid);
    if (!confirm(`Supprimer le lot « ${l.nom} » ? Ses tâches, membres et postes budgétaires restent dans le projet, sans lot.`)) return;
    retenir();
    const m = ms();
    p.lots = p.lots.filter((x) => x.id !== lid);
    p.membres.forEach((x) => { if (x.lot === lid) x.lot = ''; });
    p.maj = m;
    E.taches.forEach((t) => { if (t.lot === lid) { t.lot = ''; t.maj = m; } });
    E.postes.forEach((x) => { if (x.lot === lid) { x.lot = ''; x.maj = m; } });
    if (modale().open) modale().close();
    sauver(); rendre(); toast(`Lot « ${l.nom} » supprimé.`, { libelle: 'Annuler', faire: annuler });
  }

  // Équipe de l'organisation (service, pôle) : nom, responsable, couleur.
  function modaleEquipe(id = null) {
    const q = id ? E.equipes.find((x) => x.id === id) : null;
    const v = q || { nom: '', responsable: '', couleur: B.couleurs[E.equipes.length % B.couleurs.length].id };
    const corps = `<div class="grille-champs">
      <label class="champ large">Nom de l'équipe<input name="nom" required maxlength="60" value="${esc(v.nom)}" placeholder="Par exemple « Atelier » ou « Commercial »"></label>
      <label class="champ large">Responsable<select name="responsable">${options(E.personnes.map((x) => [x.id, x.nom]), v.responsable, 'Personne')}</select></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Couleur</legend>${pastillesCouleurs('couleur', v.couleur)}</fieldset>
      <p class="large aide">Une personne sans rattachement va sous le responsable de son équipe.${q ? ` ${pluriel(E.personnes.filter((x) => x.equipe === q.id).length, 'personne')} dans cette équipe.` : ''}</p>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale(q ? 'Équipe' : 'Nouvelle équipe', corps, `<button class="btn primaire" value="ok">${q ? 'Enregistrer' : 'Créer l\'équipe'}</button>${q ? `<button class="btn danger gauche" type="button" data-action="equipe-suppr" data-id="${q.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`, (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom à l\'équipe.';
      retenir();
      const champs = { nom: nom.slice(0, 60), responsable: String(f.get('responsable') || ''), couleur: String(f.get('couleur') || v.couleur), maj: ms() };
      if (q) Object.assign(q, champs); else E.equipes.push(R.normaliserEquipe(champs, E.equipes.length, B.couleurs));
      sauver(); rendre(); toast(q ? 'Équipe enregistrée.' : `Équipe « ${champs.nom} » créée.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  function modaleExportPdf(titre, texte, faire) {
    ouvrirModale(titre, `<p>${texte}</p>
      <fieldset class="champ"><legend>Format</legend><div class="segments-radio"><label class="case"><input type="radio" name="format" value="A4" checked> A4</label><label class="case"><input type="radio" name="format" value="A3"> A3</label></div></fieldset>
      <fieldset class="champ"><legend>Orientation</legend><div class="segments-radio"><label class="case"><input type="radio" name="sens" value="paysage" checked> Paysage</label><label class="case"><input type="radio" name="sens" value="portrait"> Portrait</label></div></fieldset>`,
    '<button class="btn primaire" value="ok">Télécharger le PDF</button><button class="btn" value="annuler">Annuler</button>', (f) => { faire(String(f.get('format')), f.get('sens') === 'portrait'); });
  }
  let pdfEnCours = false;
  async function produirePdf(pages, options, nom) {
    if (pdfEnCours) return;
    if (!window.QME_PDF || typeof CompressionStream !== 'function') { toast('Ce navigateur ne sait pas créer le PDF : utilise l\'impression du navigateur, puis « Enregistrer au format PDF ».'); return; }
    pdfEnCours = true;
    toast('Préparation du PDF…');
    try {
      telecharger(await window.QME_PDF.creer(pages, options), 'application/pdf', nom);
      toast(`PDF téléchargé (${pluriel(pages.length, 'page')}).`);
    } catch { toast('Le PDF n\'a pas pu être créé sur cet appareil.'); } finally { pdfEnCours = false; }
  }
  const slug = (s) => R.cleNom(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projet';
  // Organigramme en PDF : rendu d'impression du moteur, disposition choisie pour le plus grand texte sur la page.
  function exporterPdfOrg(format, portrait) {
    const portee = porteeOrg();
    const O = etatOrg(portee);
    const p = portee === 'organisation' ? null : projet(portee);
    const utile = window.QME_PDF ? window.QME_PDF.surface(format, portrait) : [277, 184];
    const echelle = (l) => Math.min(utile[0] / (l.largeur + 48), utile[1] / (l.hauteur + 104));
    const lay = ['compacte', 'verticale', 'horizontale'].map((mode) => RGN.disposition(O, { mode, extraH: 12, panneaux: true })).sort((a, b) => echelle(b) - echelle(a))[0];
    const titre = p ? `Organigramme · ${p.nom}` : 'Organigramme de l\'organisation';
    const svg = RGN.svgOrganigramme(O, lay, B.org, { titre, sousTitre: `${pluriel(O.personnes.length, 'personne')}${p && p.lots.length ? ` · ${pluriel(p.lots.length, 'lot')}` : ''} · au ${fmtLong(auj())}`, fond: '#FFFFFF' });
    produirePdf([svg], { format, portrait, pied: `${titre} · ${fmtLong(auj())} · trait plein : rattachement · pointillés : rattachement par défaut` }, `organigramme-${slug(p ? p.nom : 'organisation')}-${auj()}.pdf`);
  }

  // ---------- Budget (lot 2) ----------
  // Prévu (postes), engagé (commandes, devis signés, factures), réel (factures reçues ou payées), par projet, poste,
  // catégorie, phase et lot ; écarts, alertes de dépassement, courbe de consommation, export CSV et PDF.
  const NOMS_ETAT_BUDGET = { ok: 'Dans le budget', vigilance: 'Seuil d\'alerte atteint', depasse: 'Dépassement', 'sans-budget': 'Sans montant prévu' };
  const puceBudget = (etat) => `<span class="sante-budget ${etat}"><i></i>${NOMS_ETAT_BUDGET[etat]}</span>`;
  const VUES_BUDGET = [['postes', 'Postes', 'Poste'], ['categorie', 'Catégories', 'Catégorie'], ['phase', 'Phases', 'Phase'], ['lot', 'Lots', 'Lot']];
  const statutDep = (id) => B.statutsDepense.find((s) => s.id === id) || B.statutsDepense[0];
  const projetBudget = () => { const p = projet(affichage.budget); return p && !p.archive ? p : null; };
  const tuile = (lib, val, sous = '', cls = '') => `<div class="tuile-budget ${cls}"><span>${lib}</span><b>${val}</b>${sous ? `<small>${sous}</small>` : ''}</div>`;
  // Barre : le fond vaut le prévu ; l'engagé le remplit, le réel facturé est plus foncé ; en dépassement, un trait marque le prévu.
  function barreBudget(l) {
    const base = Math.max(l.prevu, l.engage, 1);
    const pc = (v) => `${((v / base) * 100).toFixed(1)}%`;
    return `<span class="barre-budget ${l.etat}" role="img" aria-label="${esc(`Engagé ${eur(l.engage)} pour ${eur(l.prevu)} prévus, dont ${eur(l.reel)} facturés`)}"><span class="b-engage" style="width:${pc(l.engage)}"></span><span class="b-reel" style="width:${pc(l.reel)}"></span>${l.prevu > 0 && l.engage > l.prevu ? `<i class="b-prevu" style="left:${pc(l.prevu)}"></i>` : ''}</span>`;
  }
  function blocAlertes(liste, max = 8) {
    if (!liste.length) return '';
    const nom = { depasse: 'Dépassement', vigilance: 'Vigilance', info: 'À payer' };
    return `<section class="alertes-budget" aria-label="Alertes budgétaires"><ul>${liste.slice(0, max).map((a) => `<li class="${a.niveau}"><i aria-hidden="true"></i><span><b>${nom[a.niveau]}</b> ${esc(a.texte)}</span></li>`).join('')}</ul>${liste.length > max ? `<p class="aide">… et ${liste.length - max} autres alertes.</p>` : ''}</section>`;
  }

  function vueBudget() {
    const actifs = R.projetsActifs(E);
    const p = projetBudget();
    const tete = `<div class="vue-tete"><div><h1>Budget</h1><p>Prévu, engagé et réel par projet, poste, catégorie, phase et lot, en euros hors taxes. Une dépense est <b>engagée</b> à la commande ou au devis signé, <b>facturée</b> à réception de la facture, puis <b>payée</b>.</p></div>
      <div class="actions">${p ? `<button class="btn" data-action="budget-poste">${ICONES.plus}Poste</button>` : ''}<button class="btn primaire" data-action="budget-depense" ${actifs.length ? '' : 'disabled'}>${ICONES.plus}Dépense ou facture</button></div></div>`;
    if (!actifs.length) return `${tete}<div class="vide-etat">${FORME_VIDE}<div><h2>Crée d'abord un projet</h2><p>Le budget se suit projet par projet.</p><button class="btn primaire" data-action="nouveau-projet">Créer un projet</button></div></div>`;
    const choix = `<div class="outils filtres"><label class="champ">Projet<select data-action="budget-projet"><option value="tous">Tous les projets</option>${actifs.map((x) => `<option value="${x.id}" ${p?.id === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <span class="rang-export"><button class="btn petit" data-action="budget-csv">Export CSV</button>${p ? '<button class="btn petit" data-action="budget-pdf">Rapport PDF</button>' : ''}</span></div>`;
    return tete + choix + (p ? budgetProjet(p) : budgetPortefeuille(actifs));
  }

  function budgetPortefeuille(actifs) {
    const lignes = actifs.map((p) => ({ p, s: R.syntheseBudget(E, p.id) }));
    const t = lignes.reduce((o, { s }) => ({ prevu: o.prevu + s.total.prevu, engage: o.engage + s.total.engage, reel: o.reel + s.total.reel, aPayer: o.aPayer + s.aPayer }), { prevu: 0, engage: 0, reel: 0, aPayer: 0 });
    return `${blocAlertes(R.alertesBudget(E))}
      <div class="tuiles-budget">${tuile('Prévu', eur(t.prevu), 'tous projets en cours')}${tuile('Engagé', eur(t.engage), t.prevu ? `${pourcent(t.engage / t.prevu)} du prévu` : '')}${tuile('Réel facturé', eur(t.reel))}${tuile('Factures à payer', eur(t.aPayer))}</div>
      <section class="bloc-tableau"><h2>Par projet</h2><div class="defile-tableau"><table class="tableau-pjt"><thead><tr><th scope="col">Projet</th><th scope="col" class="nb">Enveloppe</th><th scope="col" class="nb">Prévu</th><th scope="col" class="nb">Engagé</th><th scope="col" class="nb">Réel</th><th scope="col" class="nb">Reste à engager</th><th scope="col">Consommation</th><th scope="col">État</th></tr></thead><tbody>
      ${lignes.map(({ p, s }) => `<tr style="${styleCouleur(p.couleur)}"><th scope="row"><button class="titre-tache" data-action="budget-voir" data-id="${p.id}"><span class="projet-nom"><i></i>${esc(p.nom)}</span></button></th><td class="nb">${s.enveloppe != null ? eur(s.enveloppe) : '—'}</td><td class="nb">${eur(s.total.prevu)}</td><td class="nb">${eur(s.total.engage)}</td><td class="nb">${eur(s.total.reel)}</td><td class="nb">${eur(s.total.reste)}</td><td>${s.actif ? barreBudget(s.total) : ''}</td><td>${s.actif ? puceBudget(s.etat) : '<span class="aide">Aucun budget saisi</span>'}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }

  function budgetProjet(p) {
    const s = R.syntheseBudget(E, p.id);
    const t = s.total;
    const vb = VUES_BUDGET.find(([id]) => id === affichage.budgetVue) || VUES_BUDGET[0];
    const lignes = vb[0] === 'postes' ? s.lignes : R.regrouperBudget(E, p.id, s.lignes, vb[0]);
    const courbe = R.courbeBudget(E, p.id, auj());
    const nomPh = (id) => p.phases.find((x) => x.id === id)?.nom, nomLot = (id) => p.lots.find((x) => x.id === id)?.nom;
    const ligne = (l) => {
      const meta = vb[0] === 'postes' ? [l.categorie, nomPh(l.phase), nomLot(l.lot), l.type === 'mo' ? `${heures(l.heures)} estimées${l.sansCout ? ` · ${pluriel(l.sansCout, 'tâche')} sans coût horaire` : ''}` : ''].filter(Boolean).join(' · ') : pluriel(l.n, 'ligne');
      const titre = l.type === 'poste' ? `<button class="titre-tache" data-action="budget-voir-poste" data-id="${l.id}">${esc(l.nom)}</button>` : `<b>${esc(l.nom)}</b>`;
      return `<tr><th scope="row">${titre}${meta ? `<small>${esc(meta)}</small>` : ''}</th><td class="nb">${eur(l.prevu)}</td><td class="nb">${eur(l.engage)}</td><td class="nb">${eur(l.reel)}</td><td class="nb">${eur(l.reste)}</td><td class="nb ${l.ecart > 0.5 ? 'ecart-plus' : ''}">${eurSigne(l.ecart)}</td><td>${barreBudget(l)}</td><td>${puceBudget(l.etat)}</td></tr>`;
    };
    const deps = R.depensesDuProjet(E, p.id).filter((d) => !affichage.depFiltre || d.statut === affichage.depFiltre).sort((a, b) => String(b.dateFacture || b.date).localeCompare(String(a.dateFacture || a.date)));
    const nb = (st) => R.depensesDuProjet(E, p.id).filter((d) => !st || d.statut === st).length;
    const ligneDep = (d) => {
      const st = statutDep(d.statut);
      const meta = [d.fournisseur, E.postes.find((x) => x.id === d.poste)?.nom || 'Hors poste', d.numero ? `facture ${d.numero}` : '', d.date ? `engagée le ${fmt(d.date)}` : '', d.dateFacture ? `facturée le ${fmt(d.dateFacture)}` : ''].filter(Boolean).join(' · ');
      const suivant = d.statut === 'engagee' ? 'Facture reçue' : d.statut === 'facturee' ? 'Marquer payée' : '';
      return `<li class="depense"><div><button class="titre-tache" data-action="budget-voir-depense" data-id="${d.id}">${esc(d.libelle)}</button><small>${esc(meta)}</small></div><span class="statut" style="${styleCouleur(st.couleur)}"><i></i>${st.nom}</span><b class="nb">${eur(d.montant)}</b>${suivant ? `<button class="btn petit" data-action="depense-avancer" data-id="${d.id}">${suivant}</button>` : '<span></span>'}</li>`;
    };
    return `${blocAlertes(R.alertesBudget(E, p.id))}
      <div class="tuiles-budget">
        ${tuile('Prévu', eur(t.prevu), s.enveloppe != null ? `enveloppe ${eur(s.enveloppe)}` : 'somme des postes')}
        ${tuile('Engagé', eur(t.engage), t.prevu ? `${pourcent(t.engage / t.prevu)} du prévu` : '', t.etat === 'ok' ? '' : t.etat)}
        ${tuile('Réel facturé', eur(t.reel), `dont ${eur(t.paye)} payés`)}
        ${tuile('Reste à engager', eur(Math.max(0, t.reste)))}
        ${tuile('Écart', eurSigne(t.ecart), t.ecart > 0.5 ? 'engagé au-dessus du prévu' : 'engagé sous le prévu', t.ecart > 0.5 ? 'depasse' : '')}
      </div>
      ${courbe && (courbe.total > 0 || s.nbDepenses) ? `<section class="bloc-tableau"><h2>Courbe de consommation</h2><p class="aide">Prévu cumulé (chaque poste réparti sur les dates de sa phase, sinon de son lot, sinon du projet), engagé et réel cumulés à ce jour.</p><div class="figure-courbe">${svgCourbe(courbe, { enveloppe: s.enveloppe, interactif: true })}<div class="info-courbe" hidden></div></div></section>` : ''}
      <section class="bloc-tableau"><div class="tete-bloc"><h2>Répartition</h2><div class="segments" role="group" aria-label="Regrouper par">${VUES_BUDGET.map(([id, nom]) => `<button type="button" class="segment" data-action="budget-vue" data-valeur="${id}" aria-pressed="${vb[0] === id}">${nom}</button>`).join('')}</div></div>
        ${lignes.length ? `<div class="defile-tableau"><table class="tableau-pjt tableau-budget"><thead><tr><th scope="col">${vb[2]}</th><th scope="col" class="nb">Prévu</th><th scope="col" class="nb">Engagé</th><th scope="col" class="nb">Réel</th><th scope="col" class="nb">Reste</th><th scope="col" class="nb">Écart</th><th scope="col">Consommation</th><th scope="col">État</th></tr></thead>
          <tbody>${lignes.map(ligne).join('')}</tbody><tfoot>${ligne({ ...t, nom: 'Total', type: 'total', n: lignes.length })}</tfoot></table></div>`
          : `<div class="vide-etat">${FORME_VIDE}<div><h2>Aucun poste budgétaire</h2><p>Un poste est une ligne du budget prévu (par exemple « Mobilier du stand », 4 000 € HT), rangée dans une catégorie et, si tu veux, une phase ou un lot. Coche « Main-d'œuvre interne » dans la fiche du projet pour chiffrer le temps de l'équipe.</p><button class="btn primaire" data-action="budget-poste">Ajouter un poste</button></div></div>`}
      </section>
      <section class="bloc-tableau"><div class="tete-bloc"><h2>Dépenses et factures</h2><div class="segments" role="group" aria-label="Filtrer">${[['', 'Toutes'], ...B.statutsDepense.map((x) => [x.id, x.id === 'facturee' ? 'À payer' : `${x.nom}s`])].map(([v, l]) => `<button type="button" class="segment" data-action="budget-filtre" data-valeur="${v}" aria-pressed="${affichage.depFiltre === v}">${l} (${nb(v)})</button>`).join('')}</div></div>
        ${deps.length ? `<ul class="liste-depenses">${deps.map(ligneDep).join('')}</ul>` : `<p class="vide-liste">${nb('') ? 'Aucune dépense avec ce filtre.' : 'Aucune dépense saisie. Ajoute une commande, un devis signé ou une facture reçue.'}</p>`}
      </section>`;
  }

  // Courbe de consommation en SVG autonome (écran et PDF) : prévu (tirets), engagé et réel (marches), enveloppe.
  // Palette validée (contraste ≥ 3:1, daltonismes) ; l'enveloppe est une ligne de référence neutre en tirets.
  const COULEURS_COURBE = { prevu: '#2B5DA3', engage: '#BA8011', reel: '#2E7D4F', enveloppe: '#4A463F' };
  function svgCourbe(c, { enveloppe = null, interactif = false, w = 760, h = 280, x = null, y = null } = {}) {
    const g = 64, dr = 18, bas = 30;
    const largLeg = [['', 'Prévu cumulé'], ['', 'Engagé'], ['', 'Réel facturé'], ...(enveloppe != null ? [['', 'Enveloppe']] : [])].reduce((t, [, n]) => t + 40 + n.length * 6.6, 0);
    const haut = 40 + (largLeg > w - g - dr ? 18 : 0);
    const pts = c.points;
    const brut = Math.max(1, c.total, enveloppe || 0, ...pts.map((p) => Math.max(p.engage || 0, p.reel || 0)));
    const pas = (() => { const e = 10 ** Math.floor(Math.log10(brut / 4)); return [1, 2, 2.5, 5, 10].map((k) => k * e).find((k) => brut / k <= 4.5) || 10 * e; })();
    const max = Math.ceil(brut / pas) * pas;
    const n0 = R.versDate(c.debut).getTime(), n1 = Math.max(n0 + 86400000, R.versDate(c.fin).getTime());
    const X = (s) => g + ((R.versDate(s).getTime() - n0) / (n1 - n0)) * (w - g - dr);
    const Y = (v) => haut + (1 - v / max) * (h - haut - bas);
    const f1 = (v) => v.toFixed(1);
    const ligne = (cle) => { const l = pts.filter((p) => p[cle] != null); return l.length ? `M${l.map((p) => `${f1(X(p.date))} ${f1(Y(p[cle]))}`).join(' L')}` : ''; };
    const marches = (cle) => { const l = pts.filter((p) => p[cle] != null); return l.length ? `M${f1(X(l[0].date))} ${f1(Y(l[0][cle]))}${l.slice(1).map((p) => ` H${f1(X(p.date))} V${f1(Y(p[cle]))}`).join('')}` : ''; };
    const kEur = (v) => (max >= 10000 ? `${(v / 1000).toLocaleString('fr-FR')} k€` : `${v.toLocaleString('fr-FR')} €`);
    const grille = [];
    for (let v = 0; v <= max + 0.01; v += pas) grille.push(`<line x1="${g}" x2="${w - dr}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="#E4DCCE" stroke-width="1"/><text x="${g - 8}" y="${f1(Y(v) + 4)}" text-anchor="end" font-size="11" fill="#6E685F">${kEur(v)}</text>`);
    const nbX = Math.min(6, Math.max(2, Math.round((n1 - n0) / 86400000 / 7)));
    const dates = Array.from({ length: nbX + 1 }, (_, i) => R.iso(new Date(n0 + ((n1 - n0) * i) / nbX)));
    const axeX = dates.map((d, i) => `<text x="${f1(X(d))}" y="${h - 10}" text-anchor="${i === 0 ? 'start' : i === nbX ? 'end' : 'middle'}" font-size="11" fill="#6E685F">${esc(fmt(d))}</text>`).join('');
    const aujX = c.auj >= c.debut && c.auj <= c.fin ? `<line x1="${f1(X(c.auj))}" x2="${f1(X(c.auj))}" y1="${haut - 6}" y2="${h - bas}" stroke="#24221F" stroke-width="1" stroke-dasharray="2 3"/><text x="${f1(X(c.auj) + 4)}" y="${haut - 8}" font-size="11" fill="#24221F">aujourd'hui</text>` : '';
    const env = enveloppe != null ? `<line x1="${g}" x2="${w - dr}" y1="${f1(Y(enveloppe))}" y2="${f1(Y(enveloppe))}" stroke="${COULEURS_COURBE.enveloppe}" stroke-width="1.5" stroke-dasharray="7 4"/>` : '';
    const leg = [['prevu', 'Prévu cumulé', '6 4'], ['engage', 'Engagé', ''], ['reel', 'Réel facturé', ''], ...(enveloppe != null ? [['enveloppe', 'Enveloppe', '7 4']] : [])];
    // Légende sur une ou plusieurs lignes selon la largeur disponible.
    let lx = g, ly = 12;
    const legende = leg.map(([k, nom, tirets]) => { const l = 40 + nom.length * 6.6; if (lx > g && lx + l > w - dr) { lx = g; ly += 18; } const s = `<line x1="${lx}" x2="${lx + 22}" y1="${ly}" y2="${ly}" stroke="${COULEURS_COURBE[k]}" stroke-width="2.5" ${tirets ? `stroke-dasharray="${tirets}"` : ''}/><text x="${lx + 28}" y="${ly + 4}" font-size="12" fill="#24221F">${nom}</text>`; lx += l; return s; }).join('');
    const cibles = interactif ? pts.map((p, i) => { const a = i ? (X(pts[i - 1].date) + X(p.date)) / 2 : g, b = i < pts.length - 1 ? (X(p.date) + X(pts[i + 1].date)) / 2 : w - dr; return `<rect class="cible-courbe" data-i="${i}" x="${f1(a)}" y="${haut}" width="${f1(Math.max(1, b - a))}" height="${h - haut - bas}" fill="transparent"/>`; }).join('') : '';
    const pos = x != null ? ` x="${x}" y="${y}"` : '';
    return `<svg${pos} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="courbe" role="img" aria-label="${esc(`Courbe de consommation du budget : prévu ${eur(c.total)}${enveloppe != null ? `, enveloppe ${eur(enveloppe)}` : ''}`)}" font-family="Outfit, Arial, sans-serif" ${interactif ? `data-points='${esc(JSON.stringify(pts))}'` : ''}>
      ${legende}${grille.join('')}${axeX}${env}${aujX}
      <path d="${ligne('prevu')}" fill="none" stroke="${COULEURS_COURBE.prevu}" stroke-width="2" stroke-dasharray="6 4"/>
      <path d="${marches('engage')}" fill="none" stroke="${COULEURS_COURBE.engage}" stroke-width="2" stroke-linejoin="round"/>
      <path d="${marches('reel')}" fill="none" stroke="${COULEURS_COURBE.reel}" stroke-width="2" stroke-linejoin="round"/>
      ${interactif ? `<line class="viseur" x1="0" x2="0" y1="${haut}" y2="${h - bas}" stroke="#24221F" stroke-width="1" visibility="hidden"/>${cibles}` : ''}</svg>`;
  }
  function brancherBudget() {
    const fig = $('.figure-courbe');
    if (!fig) return;
    const svg = fig.querySelector('svg'), info = fig.querySelector('.info-courbe'), viseur = svg.querySelector('.viseur');
    const pts = JSON.parse(svg.dataset.points || '[]');
    const cacher = () => { info.hidden = true; viseur.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', (e) => {
      const r = e.target.closest('.cible-courbe');
      if (!r) return cacher();
      const p = pts[Number(r.dataset.i)];
      const vb = svg.viewBox.baseVal, k = svg.getBoundingClientRect().width / vb.width;
      const xr = Number(r.getAttribute('x')) + Number(r.getAttribute('width')) / 2;
      const xp = (() => { const a = pts[0].date, b = pts[pts.length - 1].date; const n0 = R.versDate(a).getTime(), n1 = Math.max(n0 + 86400000, R.versDate(b).getTime()); return 64 + ((R.versDate(p.date).getTime() - n0) / (n1 - n0)) * (vb.width - 64 - 18); })();
      viseur.setAttribute('x1', xp); viseur.setAttribute('x2', xp); viseur.setAttribute('visibility', 'visible');
      info.innerHTML = `<b>${esc(fmtLong(p.date))}</b><span><i style="--c:${COULEURS_COURBE.prevu}"></i>Prévu ${eur(p.prevu)}</span>${p.engage != null ? `<span><i style="--c:${COULEURS_COURBE.engage}"></i>Engagé ${eur(p.engage)}</span><span><i style="--c:${COULEURS_COURBE.reel}"></i>Réel ${eur(p.reel)}</span>` : '<span class="aide">À venir</span>'}`;
      info.hidden = false;
      const gauche = Math.min(Math.max(0, xr * k + 12), fig.clientWidth - info.offsetWidth - 4);
      info.style.left = `${gauche}px`;
    });
    svg.addEventListener('pointerleave', cacher);
  }

  // Fiche d'un poste budgétaire.
  function modalePoste(pid, id = null) {
    const p = projet(pid);
    if (!p) return;
    const x = id ? E.postes.find((y) => y.id === id) : null;
    const v = x || { nom: '', categorie: E.categoriesBudget[0] || '', phase: '', lot: '', prevu: '', note: '' };
    const s = x ? R.lignesBudget(E, pid).find((l) => l.id === x.id) : null;
    const corps = `<div class="grille-champs">
      ${s ? `<p class="large">${eur(s.engage)} engagés, ${eur(s.reel)} facturés sur ${eur(s.prevu)} prévus · ${puceBudget(s.etat)}</p>` : ''}
      <label class="champ large">Intitulé du poste<input name="nom" required maxlength="80" value="${esc(v.nom)}" placeholder="Par exemple « Mobilier et signalétique »"></label>
      <label class="champ">Montant prévu (€ HT)<input name="prevu" inputmode="decimal" value="${v.prevu === '' ? '' : String(v.prevu).replace('.', ',')}" placeholder="Par exemple 4 000"></label>
      <label class="champ">Catégorie<select name="categorie">${options(E.categoriesBudget, v.categorie, 'Sans catégorie')}</select></label>
      <label class="champ">Phase<select name="phase">${options(p.phases.map((ph) => [ph.id, ph.nom]), v.phase, 'Toutes phases')}</select></label>
      <label class="champ">Lot<select name="lot">${options(p.lots.map((l) => [l.id, l.nom]), v.lot, 'Aucun lot')}</select></label>
      <label class="champ large">Note<textarea name="note" rows="2" maxlength="1000">${esc(v.note)}</textarea></label>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale(x ? 'Poste budgétaire' : 'Nouveau poste budgétaire', corps, `<button class="btn primaire" value="ok">${x ? 'Enregistrer' : 'Ajouter le poste'}</button>${x ? `<button class="btn" type="button" data-action="budget-depense" data-poste="${x.id}">${ICONES.plus}Dépense sur ce poste</button><button class="btn danger gauche" type="button" data-action="poste-suppr" data-id="${x.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`, (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un intitulé au poste.';
      const prevu = R.nombre(String(f.get('prevu') || '0').replace(/\s/g, ''), 0, 1e9);
      if (prevu === null) return 'Le montant prévu est un nombre (par exemple 4000 ou 1250,50).';
      retenir();
      const champs = { nom: nom.slice(0, 80), prevu, categorie: String(f.get('categorie') || ''), phase: String(f.get('phase') || ''), lot: String(f.get('lot') || ''), note: String(f.get('note') || '').trim().slice(0, 1000), maj: ms() };
      if (x) Object.assign(x, champs);
      else E.postes.push(R.normaliserPoste({ ...champs, projet: pid, ordre: R.postesDuProjet(E, pid).length }));
      sauver(); rendre(); toast(x ? 'Poste enregistré.' : `Poste « ${champs.nom} » ajouté.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  // Fiche d'une dépense : commande, devis signé ou facture.
  function modaleDepense(id = null, defauts = {}) {
    const d = id ? E.depenses.find((x) => x.id === id) : null;
    const actifs = R.projetsActifs(E);
    const pid = d?.projet || defauts.projet || projetBudget()?.id || actifs[0]?.id;
    if (!pid) return toast('Crée d\'abord un projet.');
    const v = d || { libelle: '', fournisseur: '', montant: '', statut: 'engagee', poste: defauts.poste || '', date: auj(), dateFacture: '', numero: '', note: '' };
    const postesDe = (p) => R.postesDuProjet(E, p).map((x) => [x.id, x.nom]);
    const corps = `<div class="grille-champs">
      <label class="champ large">Libellé<input name="libelle" required maxlength="120" value="${esc(v.libelle)}" placeholder="Par exemple « Location de la camionnette »"></label>
      <label class="champ">Projet<select name="projet" id="dep-projet">${options(actifs.map((x) => [x.id, x.nom]), pid)}</select></label>
      <label class="champ">Poste<select name="poste" id="dep-poste">${options(postesDe(pid), v.poste, 'Hors poste')}</select></label>
      <label class="champ">Fournisseur<input name="fournisseur" maxlength="80" value="${esc(v.fournisseur)}"></label>
      <label class="champ">Montant (€ HT)<input name="montant" required inputmode="decimal" value="${v.montant === '' ? '' : String(v.montant).replace('.', ',')}"></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Statut</legend><div class="choix-statut-dep">${B.statutsDepense.map((s) => `<label class="case"><input type="radio" name="statut" value="${s.id}" ${v.statut === s.id ? 'checked' : ''}><span><b>${s.nom}</b><small>${s.aide}</small></span></label>`).join('')}</div></fieldset>
      <label class="champ">Engagée le<input type="date" name="date" value="${v.date}"></label>
      <label class="champ">Facturée le<input type="date" name="dateFacture" value="${v.dateFacture}"></label>
      <label class="champ">N° de facture<input name="numero" maxlength="40" value="${esc(v.numero)}"></label>
      <label class="champ large">Note<textarea name="note" rows="2" maxlength="1000">${esc(v.note)}</textarea></label>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale(d ? 'Dépense ou facture' : 'Nouvelle dépense ou facture', corps, `<button class="btn primaire" value="ok">${d ? 'Enregistrer' : 'Ajouter'}</button>${d ? `<button class="btn danger gauche" type="button" data-action="depense-suppr" data-id="${d.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`, (f) => {
      const libelle = String(f.get('libelle') || '').trim();
      if (!libelle) return 'Donne un libellé à la dépense.';
      const montant = R.nombre(String(f.get('montant') || '').replace(/\s/g, ''), 0, 1e9);
      if (montant === null) return 'Le montant est un nombre (par exemple 380 ou 1250,50).';
      const statut = String(f.get('statut') || 'engagee');
      let dateFacture = String(f.get('dateFacture') || '');
      if (statut !== 'engagee' && !dateFacture) dateFacture = auj();
      retenir();
      const champs = { libelle: libelle.slice(0, 120), projet: String(f.get('projet')), poste: String(f.get('poste') || ''), fournisseur: String(f.get('fournisseur') || '').trim().slice(0, 80), montant, statut, date: String(f.get('date') || ''), dateFacture, numero: String(f.get('numero') || '').trim().slice(0, 40), note: String(f.get('note') || '').trim().slice(0, 1000), maj: ms() };
      if (d) Object.assign(d, champs); else E.depenses.push(R.normaliserDepense(champs));
      affichage.budget = champs.projet; garderAffichage();
      sauver(); rendre(); toast(d ? 'Dépense enregistrée.' : `« ${champs.libelle} » ajoutée : ${eur(montant)} ${statutDep(statut).nom.toLowerCase()}.`, { libelle: 'Annuler', faire: annuler });
    });
    $('#dep-projet')?.addEventListener('change', (e) => { $('#dep-poste').innerHTML = options(postesDe(e.target.value), '', 'Hors poste'); });
  }

  // Rapport budgétaire en PDF : synthèse, tableau des postes (sur plusieurs pages si besoin), courbe et alertes.
  function pagesRapportBudget(p, portrait) {
    const s = R.syntheseBudget(E, p.id), t = s.total, c = R.courbeBudget(E, p.id, auj());
    const W = portrait ? 760 : 1120, H = portrait ? 1100 : 744;
    const coupe = (txt, l) => (RGN ? RGN.lignes(txt, l, 7.2) : [String(txt)]);
    const COUL = { ok: '#4E8A5E', vigilance: '#B07F1E', depasse: '#B85E48', 'sans-budget': '#B07F1E' };
    const entete = (n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Outfit, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#FFFFFF"/>
      <text x="0" y="26" font-size="26" font-weight="800" fill="#24221F">${esc(`Budget · ${p.nom}`)}${n ? ' (suite)' : ''}</text><text x="0" y="50" font-size="13" fill="#6E685F">${esc(`Au ${fmtLong(auj())} · montants en euros hors taxes${s.enveloppe != null ? ` · enveloppe ${eur(s.enveloppe)}` : ''} · ${NOMS_ETAT_BUDGET[s.etat]}`)}</text>`;
    const kpis = [['Prévu', eur(t.prevu)], ['Engagé', `${eur(t.engage)}${t.prevu ? ` · ${pourcent(t.engage / t.prevu)}` : ''}`], ['Réel facturé', eur(t.reel)], ['Payé', eur(t.paye)], ['Écart', eurSigne(t.ecart)]];
    const lk = (W - 4 * 12) / 5;
    const blocKpi = kpis.map(([l, v], i) => `<g transform="translate(${i * (lk + 12)} 70)"><rect width="${lk}" height="58" rx="4" fill="#FBF7F1" stroke="#E4DCCE"/><text x="12" y="22" font-size="12" fill="#6E685F">${l}</text><text x="12" y="46" font-size="19" font-weight="800" fill="${l === 'Écart' && t.ecart > 0.5 ? '#8A3322' : '#24221F'}">${esc(v)}</text></g>`).join('');
    const largeT = portrait ? W : 640;
    const cols = [[0, 'Poste', 'start'], [largeT * 0.50, 'Prévu', 'end'], [largeT * 0.64, 'Engagé', 'end'], [largeT * 0.78, 'Réel', 'end'], [largeT * 0.92, 'Écart', 'end']];
    const lignes = [...s.lignes, { ...t, nom: 'Total', total: true }];
    const rangs = lignes.map((l) => { const ls = coupe(l.nom, largeT * 0.40); return { l, ls, h: 10 + ls.length * 16 }; });
    const pages = [];
    let i = 0, n = 0;
    while (i < rangs.length || !pages.length) {
      const premier = !pages.length;
      let y0 = premier ? 160 : 80;
      const yMax = portrait && premier ? 640 : H - 20;
      let corps = `${entete(n)}${premier ? blocKpi : ''}<g font-size="12" fill="#6E685F">${cols.map(([x, l, a]) => `<text x="${x}" y="${y0}" text-anchor="${a}" font-weight="700">${l}</text>`).join('')}</g><line x1="0" x2="${largeT}" y1="${y0 + 8}" y2="${y0 + 8}" stroke="#24221F"/>`;
      let y = y0 + 12;
      while (i < rangs.length && y + rangs[i].h <= yMax) {
        const { l, ls, h } = rangs[i];
        corps += `<g font-size="13" fill="#24221F"${l.total ? ' font-weight="800"' : ''}>${l.total ? `<line x1="0" x2="${largeT}" y1="${y}" y2="${y}" stroke="#24221F"/>` : ''}<circle cx="6" cy="${y + 14}" r="4" fill="${COUL[l.etat]}"/>${ls.map((x, k) => `<text x="16" y="${y + 18 + k * 16}">${esc(x)}</text>`).join('')}
          <text x="${cols[1][0]}" y="${y + 18}" text-anchor="end">${eur(l.prevu)}</text><text x="${cols[2][0]}" y="${y + 18}" text-anchor="end">${eur(l.engage)}</text><text x="${cols[3][0]}" y="${y + 18}" text-anchor="end">${eur(l.reel)}</text><text x="${cols[4][0]}" y="${y + 18}" text-anchor="end" fill="${l.ecart > 0.5 ? '#8A3322' : '#24221F'}">${eurSigne(l.ecart)}</text></g>
          ${l.total ? '' : `<line x1="0" x2="${largeT}" y1="${y + h}" y2="${y + h}" stroke="#E4DCCE"/>`}`;
        y += h; i += 1;
      }
      if (premier) {
        const cx = portrait ? 0 : 680, cy = portrait ? 660 : 160, cw = portrait ? W : W - 680;
        if (c && (c.total > 0 || s.nbDepenses)) corps += svgCourbe(c, { enveloppe: s.enveloppe, w: cw, h: 270, x: cx, y: cy });
        const al = R.alertesBudget(E, p.id).slice(0, 6);
        let ya = cy + 300;
        if (al.length) {
          corps += `<text x="${cx}" y="${ya}" font-size="14" font-weight="800" fill="#24221F">Alertes</text>`;
          al.forEach((a) => coupe(a.texte, cw - 16).forEach((x, k) => { ya += 17; corps += `${k ? '' : `<circle cx="${cx + 4}" cy="${ya - 4}" r="3.5" fill="${a.niveau === 'depasse' ? '#B85E48' : a.niveau === 'vigilance' ? '#B07F1E' : '#3F6A94'}"/>`}<text x="${cx + 14}" y="${ya}" font-size="12" fill="#24221F">${esc(x)}</text>`; }));
        }
      }
      pages.push(`${corps}</svg>`);
      n += 1;
      if (n > 30) break;
    }
    return pages;
  }
  function exporterPdfBudget(format, portrait) {
    const p = projetBudget();
    if (!p) return;
    produirePdf(pagesRapportBudget(p, portrait), { format, portrait, pied: `Budget · ${p.nom} · ${fmtLong(auj())} · pastille : vert dans le budget, ocre seuil d'alerte, brique dépassement` }, `budget-${slug(p.nom)}-${auj()}.pdf`);
  }


  // ---------- Gantt (lot 3) : dépendances, chemin critique, ligne de base ----------
  // Calcul : R.planning (moteur CPM du planning Gantt T02). Affichage : colonne des noms collante + frise SVG.
  const G = window.REGLES;
  const ZOOMS_GANTT = [['jour', 'Jours', 30], ['semaine', 'Semaines', 12], ['mois', 'Mois', 4]];
  const ROUGE_CRIT = '#B85E48';
  const HL = 34; // hauteur d'une ligne
  const dpxGantt = () => (ZOOMS_GANTT.find(([id]) => id === affichage.ganttZoom) || ZOOMS_GANTT[1])[2];
  const optGantt = (cle) => affichage[cle] !== false;
  function projetGantt() {
    const id = affichage.gantt === undefined || affichage.gantt === '' ? affichage.projet : affichage.gantt;
    const p = projet(id);
    return p && !p.archive ? p : null;
  }
  const libDuree = (n) => (n === 0 ? '0 j' : `${n > 0 ? '+' : '−'}${Math.abs(n)} j`);

  // Lignes affichées : phases du projet (dans leur ordre), tâches datées, sous-tâches sous leur parent.
  function lignesGantt(p, pl) {
    const datees = R.tachesDuProjet(E, p.id).filter((t) => pl.lignes.has(t.id));
    const ids = new Set(datees.map((t) => t.id));
    const groupes = [...p.phases.map((ph) => [ph.id, ph.nom]), ['', p.phases.length ? 'Sans phase' : '']];
    const out = [];
    for (const [phid, nom] of groupes) {
      const hauts = datees.filter((t) => t.phase === phid && (!t.parent || !ids.has(t.parent))).sort(triChrono);
      if (!hauts.length) continue;
      const dedans = datees.filter((t) => t.phase === phid);
      if (nom) out.push({ type: 'phase', nom, debut: dedans.map((t) => t.debut || t.echeance).sort()[0], fin: dedans.map((t) => t.echeance || t.debut).sort().pop() });
      for (const t of hauts) {
        out.push({ type: 'tache', t, l: pl.lignes.get(t.id) });
        datees.filter((x) => x.parent === t.id).sort(triChrono).forEach((x) => out.push({ type: 'tache', t: x, l: pl.lignes.get(x.id), sous: true }));
      }
    }
    return out;
  }

  // Bornes de la frise : tâches, ligne de base, date cible et aujourd'hui, avec une marge.
  function bornesGantt(dates, marge = 3) {
    const l = dates.filter(Boolean).sort();
    const de = l[0] || auj(), a = l[l.length - 1] || auj();
    return [R.ajout(de, -marge), R.ajout(a, marge + 2)];
  }

  // En-tête de la frise (deux rangées) pour une échelle donnée.
  function enteteGantt(d0, nb, dpx, hauteur = 46, police = 12) {
    const x = (d) => R.ecart(d0, d) * dpx;
    const haut = [], bas = [];
    const moisNom = (d, court) => R.versDate(d).toLocaleDateString('fr-FR', court ? { month: 'short' } : { month: 'long', year: 'numeric' });
    for (let i = 0; i <= nb; i++) {
      const d = R.ajout(d0, i), jour = Number(d.slice(8));
      if (dpx >= 6 && (jour === 1 || i === 0)) haut.push([x(d), moisNom(d)]);
      if (dpx < 6 && d.slice(5) === '01-01' || (dpx < 6 && i === 0)) haut.push([x(d), d.slice(0, 4)]);
      if (dpx >= 20) bas.push([x(d), String(jour), [0, 6].includes(G.jourSemaine(d))]);
      else if (dpx >= 6 && G.jourSemaine(d) === 1) bas.push([x(d), `S${G.semaineIso(d)} · ${jour}`]);
      else if (dpx < 6 && jour === 1) bas.push([x(d), moisNom(d, true)]);
    }
    if (haut.length > 1 && haut[1][0] - haut[0][0] < 110) haut.shift();
    const m = hauteur / 2;
    return `<rect width="${nb * dpx}" height="${hauteur}" fill="#FBF7F1"/>
      ${haut.map(([xx, t]) => `<line x1="${xx}" y1="0" x2="${xx}" y2="${hauteur}" stroke="#E4DCCE"/><text x="${xx + 6}" y="${m - 7}" font-size="${police}" font-weight="700" fill="#24221F">${esc(t)}</text>`).join('')}
      ${bas.map(([xx, t, we]) => `<line x1="${xx}" y1="${m}" x2="${xx}" y2="${hauteur}" stroke="#E4DCCE"/><text x="${xx + (dpx >= 20 ? dpx / 2 : 4)}" y="${hauteur - 7}" font-size="${police - 1}" ${dpx >= 20 ? 'text-anchor="middle"' : ''} fill="${we ? '#A39C91' : '#6E685F'}">${esc(t)}</text>`).join('')}
      <line x1="0" y1="${m}" x2="${nb * dpx}" y2="${m}" stroke="#E4DCCE"/><line x1="0" y1="${hauteur - .5}" x2="${nb * dpx}" y2="${hauteur - .5}" stroke="#CFC5B5"/>`;
  }

  // Corps de la frise : fond, barres, ligne de base, liens. Utilisé à l'écran et dans le PDF.
  function corpsGantt(p, pl, lignes, d0, nb, dpx, { hl = HL, critique = true, base = true, liens = true, ecran = true } = {}) {
    const x = (d) => R.ecart(d0, d) * dpx;
    const H = lignes.length * hl;
    const fond = [];
    // Jours non ouvrés hachurés (projet en jours ouvrés), lignes de semaine.
    for (let i = 0; i < nb; i++) {
      const d = R.ajout(d0, i);
      if (p.ouvres && dpx >= 6 && !pl.cal.estOuvre(d)) fond.push(`<rect x="${i * dpx}" y="0" width="${dpx}" height="${H}" fill="#F3EDE3"/>`);
      if ((dpx >= 6 && G.jourSemaine(d) === 1) || (dpx < 6 && d.slice(8) === '01')) fond.push(`<line x1="${i * dpx}" y1="0" x2="${i * dpx}" y2="${H}" stroke="#EDE6DA"/>`);
    }
    const rang = new Map();
    lignes.forEach((r, i) => { if (r.type === 'tache') rang.set(r.t.id, i); if (r.type === 'phase') fond.push(`<rect x="0" y="${i * hl}" width="${nb * dpx}" height="${hl}" fill="#24221F" opacity=".035"/>`); });
    const coul = (t) => { const c = p.lots.find((l) => l.id === t.lot)?.couleur; return teinte(c && c !== 'terracotta' ? c : 'bleu'); };
    const geo = (t, l) => {
      const de = t.debut || t.echeance, a = t.echeance || t.debut;
      return t.jalon ? { x1: x(a) + dpx / 2, x2: x(a) + dpx / 2 } : { x1: x(de), x2: x(a) + dpx };
    };
    const barres = [], fleches = [], bases = [];
    lignes.forEach((r, i) => {
      const y = i * hl;
      if (r.type === 'phase') {
        if (r.debut && r.fin) barres.push(`<path d="M${x(r.debut)} ${y + 12}h${x(r.fin) + dpx - x(r.debut)}v9l-5 -4H${x(r.debut) + 5}l-5 4Z" fill="#24221F" opacity=".55"/>`);
        return;
      }
      const { t, l } = r;
      const c = coul(t), crit = critique && l.critique, close = R.estClose(E, t);
      const g = geo(t, l);
      const plein = crit ? ROUGE_CRIT : c.hex;
      const titre = `${t.titre} · ${t.jalon ? fmt(t.echeance || t.debut) : `${fmt(t.debut || t.echeance)} → ${fmt(t.echeance || t.debut)}`}${l.conflit ? ` · à décaler de ${pluriel(l.decalage, 'jour')} (lien non respecté)` : ''}${!close ? ` · marge ${pluriel(l.margeTotale, 'jour')}` : ''}${l.ecart ? ` · ${libDuree(l.ecart)} sur la ligne de base` : ''}`;
      if (base && l.base) {
        const b0 = x(l.base.debut), b1 = t.jalon ? x(l.base.echeance) + dpx / 2 : x(l.base.echeance) + dpx;
        bases.push(t.jalon ? `<path d="M${b1} ${y + hl - 9}l4 4-4 4-4-4Z" fill="#A39C91"/>` : `<rect x="${b0}" y="${y + hl - 7}" width="${Math.max(2, b1 - b0)}" height="4" rx="1" fill="#A39C91"/>`);
      }
      const yb = y + 8, hb = hl - 18;
      let forme;
      if (t.jalon) {
        const cx = g.x1, cy = yb + hb / 2, s = hb / 2 + 2;
        forme = `<path d="M${cx} ${cy - s}l${s} ${s}-${s} ${s}-${s}-${s}Z" fill="${plein}" stroke="#24221F" stroke-width="${close ? 0 : 1}"/>`;
      } else {
        const w = Math.max(3, g.x2 - g.x1), av = R.avancementTache(E, t);
        const parent = R.aDesSousTaches ? R.aDesSousTaches(E, t.id) : false;
        forme = `<rect x="${g.x1}" y="${yb}" width="${w}" height="${hb}" rx="3" fill="${crit ? '#F8DCD3' : c.teinte}" stroke="${plein}" stroke-width="1.5"${parent ? ' stroke-dasharray="0"' : ''}/>
          ${av > 0 ? `<rect x="${g.x1}" y="${yb}" width="${Math.max(2, w * av)}" height="${hb}" rx="3" fill="${plein}"/>` : ''}
          ${l.conflit ? `<rect x="${g.x1 - 2}" y="${yb - 2}" width="${w + 4}" height="${hb + 4}" rx="4" fill="none" stroke="${ROUGE_CRIT}" stroke-width="1.5" stroke-dasharray="4 3"/>` : ''}
          ${ecran ? `<rect class="poignee-fin" data-poignee="fin" x="${g.x1 + w - 6}" y="${yb}" width="8" height="${hb}" fill="transparent"/>` : ''}`;
      }
      const lien = ecran ? `<circle class="poignee-lien" data-poignee="lien" cx="${g.x2 + (t.jalon ? 12 : 9)}" cy="${yb + hb / 2}" r="5"/>` : '';
      barres.push(`<g class="barre-gantt${close ? ' close' : ''}${crit ? ' critique' : ''}" data-barre="${t.id}" ${close ? 'opacity=".55"' : ''}><title>${esc(titre)}</title>${forme}${lien}</g>`);
    });
    if (liens) {
      lignes.forEach((r, i) => {
        if (r.type !== 'tache') return;
        for (const d of r.t.dependances) {
          if (!rang.has(d.id)) continue;
          const j = rang.get(d.id), pr = lignes[j];
          const gp = geo(pr.t, pr.l), gs = geo(r.t, r.l);
          const depuisFin = d.type === 'FD' || d.type === 'FF', versDebut = d.type === 'FD' || d.type === 'DD';
          const x1 = (depuisFin ? gp.x2 : gp.x1) + (pr.t.jalon && depuisFin ? 7 : 0), y1 = j * hl + hl / 2 - 1;
          const x2 = (versDebut ? gs.x1 - (r.t.jalon ? 7 : 0) : gs.x2 + (r.t.jalon ? 7 : 0)), y2 = i * hl + hl / 2 - 1;
          const sens = versDebut ? 1 : -1;
          const dy = y2 > y1 ? hl / 2 - 3 : -(hl / 2 - 3);
          const xa = x1 + 6;
          const chemin = versDebut && x2 - 6 >= xa
            ? `M${x1} ${y1}H${xa}V${y2}H${x2 - 1}`
            : `M${x1} ${y1}H${xa}V${y2 - dy}H${x2 - 10 * sens}V${y2}H${x2 - sens}`;
          const crit = critique && pr.l.critique && r.l.critique;
          const pointe = versDebut ? `M${x2} ${y2}l-6 -4v8Z` : `M${x2} ${y2}l6 -4v8Z`;
          const coulL = r.l.conflit ? ROUGE_CRIT : crit ? ROUGE_CRIT : '#6E685F';
          fleches.push(`<g class="lien-gantt" data-lien="${r.t.id}" data-pred="${d.id}"><title>${esc(`${pr.t.titre} → ${r.t.titre} · ${G.NOMS_TYPES[d.type]}${d.decalage ? ` ${libDuree(d.decalage)}` : ''}`)}</title>${ecran ? `<path d="${chemin}" fill="none" stroke="transparent" stroke-width="10"/>` : ''}<path d="${chemin}" fill="none" stroke="${coulL}" stroke-width="${crit ? 1.6 : 1.1}"${r.l.conflit ? ' stroke-dasharray="4 3"' : ''}/><path d="${pointe}" fill="${coulL}"/></g>`);
        }
      });
    }
    const repere = [];
    const xa = x(auj());
    if (xa >= 0 && xa <= nb * dpx) repere.push(`<line x1="${xa}" y1="0" x2="${xa}" y2="${H}" stroke="${ROUGE_CRIT}" stroke-width="1.5"/>`);
    if (p.fin) { const xf = x(p.fin) + dpx; if (xf >= 0 && xf <= nb * dpx) repere.push(`<line x1="${xf}" y1="0" x2="${xf}" y2="${H}" stroke="#24221F" stroke-width="1" stroke-dasharray="2 4"><title>Date cible du projet : ${esc(fmtLong(p.fin))}</title></line>`); }
    return `${fond.join('')}${repere.join('')}${bases.join('')}${fleches.join('')}${barres.join('')}`;
  }

  function vueGantt() {
    const actifs = R.projetsActifs(E);
    const p = projetGantt();
    const tete = `<div class="vue-tete"><div><h1>Gantt</h1><p>${estTel() ? 'Touche une barre pour modifier la tâche et ses liens ; sur ordinateur, les barres se déplacent et se lient à la souris.' : 'Tire le bord d\'une barre pour changer l\'échéance, la barre pour la déplacer, et le rond à son extrémité vers une autre tâche pour les lier.'} Les tâches <b style="color:${ROUGE_CRIT}">rouges</b> forment le chemin critique : chaque jour de retard sur elles retarde la fin du projet.</p></div>
      <div class="actions"><button class="btn primaire" data-action="nouvelle-tache" ${actifs.length ? '' : 'disabled'}>${ICONES.plus}Tâche</button></div></div>`;
    if (!actifs.length) return `${tete}<div class="vide-etat">${FORME_VIDE}<div><h2>Crée d'abord un projet</h2><p>Le Gantt se construit à partir des dates de ses tâches.</p><button class="btn primaire" data-action="nouveau-projet">Créer un projet</button></div></div>`;
    const choix = `<div class="outils filtres"><label class="champ">Projet<select data-action="gantt-projet"><option value="tous">Tous les projets</option>${actifs.map((x) => `<option value="${x.id}" ${p?.id === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <div class="segments" role="group" aria-label="Échelle">${ZOOMS_GANTT.map(([id, nom]) => `<button type="button" class="segment" data-action="gantt-zoom" data-valeur="${id}" aria-pressed="${(affichage.ganttZoom || 'semaine') === id}">${nom}</button>`).join('')}</div>
      ${p ? `<label class="case"><input type="checkbox" data-action="gantt-opt" data-cle="ganttCritique" ${optGantt('ganttCritique') ? 'checked' : ''}> Chemin critique</label>
      <label class="case"><input type="checkbox" data-action="gantt-opt" data-cle="ganttLiens" ${optGantt('ganttLiens') ? 'checked' : ''}> Liens</label>
      <label class="case"><input type="checkbox" data-action="gantt-opt" data-cle="ganttBase" ${optGantt('ganttBase') ? 'checked' : ''}> Ligne de base</label>
      <span class="rang-export"><button class="btn petit" data-action="gantt-base">${p.ligneBase ? 'Mettre à jour la ligne de base' : 'Poser la ligne de base'}</button><button class="btn petit" data-action="gantt-pdf">PDF</button></span>` : ''}</div>`;
    return tete + choix + (p ? ganttProjet(p) : ganttPortefeuille(actifs));
  }

  function ganttProjet(p) {
    const pl = R.planning(E, p.id);
    const lignes = lignesGantt(p, pl);
    const dpx = dpxGantt();
    const dates = [pl.debut, pl.fin, p.fin, auj(), ...[...pl.lignes.values()].flatMap((l) => (l.base ? [l.base.debut, l.base.echeance] : []))];
    const [d0, d1] = bornesGantt(dates);
    const nb = R.ecart(d0, d1);
    const lb = p.ligneBase;
    const tuiles = `<div class="tuiles-budget tuiles-gantt">
      ${tuile('Fin prévue', pl.fin ? fmt(pl.fin, { day: 'numeric', month: 'short', year: 'numeric' }) : '—', p.fin ? (pl.fin > p.fin ? `<span class="ecart-plus">après la date cible (${fmt(p.fin)})</span>` : `date cible ${fmt(p.fin)}`) : 'pas de date cible')}
      ${tuile('Chemin critique', pluriel(pl.critiques, 'tâche'), pl.critiques ? 'sans marge de retard' : 'aucune tâche ouverte sans marge')}
      ${tuile('Liens', String(pl.liens), p.ouvres ? 'calcul en jours ouvrés' : 'calcul en jours calendaires')}
      ${tuile('Ligne de base', lb ? (pl.ecartFin == null ? 'posée' : libDuree(pl.ecartFin)) : '—', lb ? `posée le ${fmt(lb.le)}${pl.ecartFin ? (pl.ecartFin > 0 ? ' · fin en retard' : ' · fin en avance') : ''}` : 'photo du planning de référence')}
    </div>`;
    const conflits = pl.conflits ? `<section class="alertes-budget" aria-label="Liens non respectés"><ul><li class="depasse"><i aria-hidden="true"></i><span><b>${pluriel(pl.conflits, 'tâche commence', 'tâches commencent')} trop tôt</b> par rapport à ${pl.conflits > 1 ? 'leurs liens' : 'ses liens'} (contour pointillé rouge). <button class="btn petit" data-action="gantt-recaler">Décaler à la première date possible</button></span></li></ul></section>` : '';
    const nonPl = pl.nonPlanifiees;
    const sansDate = nonPl.length ? `<details class="sans-date"><summary>${pluriel(nonPl.length, 'tâche')} sans date, hors du Gantt</summary><ul>${nonPl.map((t) => `<li><button class="titre-tache" data-action="detail-tache" data-id="${t.id}">${esc(t.titre)}</button></li>`).join('')}</ul></details>` : '';
    if (!lignes.length) return `${tuiles}<div class="vide-etat">${FORME_VIDE}<div><h2>Aucune tâche datée</h2><p>Donne une date de début et une échéance à tes tâches : elles apparaîtront ici.</p><button class="btn primaire" data-action="nouvelle-tache">Ajouter une tâche</button></div></div>${sansDate}`;
    const noms = lignes.map((r) => r.type === 'phase'
      ? `<div class="gl phase">${esc(r.nom)}</div>`
      : `<div class="gl${r.sous ? ' sous' : ''}${R.estClose(E, r.t) ? ' close' : ''}"><button class="titre-tache" data-action="detail-tache" data-id="${r.t.id}" title="${esc(r.t.titre)}">${r.t.jalon ? '<i class="losange"></i>' : ''}${esc(r.t.titre)}</button>${r.l.conflit ? '<span class="pastille-g conflit" title="Lien non respecté">!</span>' : ''}${optGantt('ganttCritique') && r.l.critique ? '<span class="pastille-g crit" title="Chemin critique"></span>' : ''}${r.l.ecart && optGantt('ganttBase') ? `<span class="ecart-g${r.l.ecart > 0 ? ' retard' : ''}" title="Écart d'échéance sur la ligne de base">${libDuree(r.l.ecart)}</span>` : ''}</div>`).join('');
    const W = nb * dpx;
    return `${tuiles}${conflits}
      <div class="gantt" id="gantt" data-d0="${d0}" data-dpx="${dpx}" data-projet="${p.id}" style="--lg:${estTel() ? 150 : 300}px">
        <div class="gantt-coin">Tâche</div>
        <div class="gantt-entete"><svg width="${W}" height="46" aria-hidden="true">${enteteGantt(d0, nb, dpx)}</svg></div>
        <div class="gantt-noms">${noms}</div>
        <div class="gantt-zone"><svg id="gantt-svg" width="${W}" height="${lignes.length * HL}" role="img" aria-label="Diagramme de Gantt de ${esc(p.nom)}">${corpsGantt(p, pl, lignes, d0, nb, dpx, { critique: optGantt('ganttCritique'), base: optGantt('ganttBase'), liens: optGantt('ganttLiens') })}</svg></div>
      </div>
      <p class="legende-gantt aide"><span><i style="background:${ROUGE_CRIT}"></i>Chemin critique</span><span><i class="trait-base"></i>Ligne de base</span><span><i class="trait-auj"></i>Aujourd'hui</span><span><i class="trait-cible"></i>Date cible</span>${p.ouvres ? '<span><i class="jour-off"></i>Jour non ouvré</span>' : ''}<span>Clic sur une flèche : modifier le lien</span></p>
      ${sansDate}`;
  }

  function ganttPortefeuille(actifs) {
    const barres = R.barresPortefeuille(E, actifs, auj());
    if (!barres.length) return `<div class="vide-etat">${FORME_VIDE}<div><h2>Aucun projet daté</h2><p>Donne des dates aux tâches de tes projets.</p></div></div>`;
    const dpx = Math.min(dpxGantt(), 12);
    const [d0, d1] = bornesGantt(barres.flatMap((b) => [b.debut, b.fin]).concat(auj()), 5);
    const nb = R.ecart(d0, d1), W = nb * dpx;
    const x = (d) => R.ecart(d0, d) * dpx;
    const corps = barres.map((b, i) => {
      const c = teinte(b.p.couleur), y = i * HL, x1 = x(b.debut), w = Math.max(4, x(b.fin) + dpx - x1);
      return `<g class="barre-projet" data-action="gantt-voir" data-id="${b.p.id}"><title>${esc(`${b.p.nom} · ${fmt(b.debut)} → ${fmt(b.fin)} · ${pourcent(b.avancement)} fait${b.retard ? ' · fin prévue après la date cible' : ''}`)}</title>
        <rect x="${x1}" y="${y + 8}" width="${w}" height="${HL - 16}" rx="3" fill="${c.teinte}" stroke="${b.retard ? ROUGE_CRIT : c.hex}" stroke-width="1.5"/>
        <rect x="${x1}" y="${y + 8}" width="${Math.max(2, w * b.avancement)}" height="${HL - 16}" rx="3" fill="${c.hex}"/>
        ${b.jalons.map((j) => `<path d="M${x(j.date) + dpx / 2} ${y + 9}l6 8-6 8-6-8Z" fill="#24221F"><title>${esc(`${j.titre} · ${fmt(j.date)}`)}</title></path>`).join('')}
        ${b.p.fin ? `<line x1="${x(b.p.fin) + dpx}" y1="${y + 4}" x2="${x(b.p.fin) + dpx}" y2="${y + HL - 4}" stroke="#24221F" stroke-dasharray="2 3"/>` : ''}</g>`;
    }).join('');
    const xa = x(auj());
    return `<div class="gantt portefeuille" id="gantt" data-d0="${d0}" data-dpx="${dpx}" data-projet="" style="--lg:${estTel() ? 150 : 300}px">
        <div class="gantt-coin">Projet</div>
        <div class="gantt-entete"><svg width="${W}" height="46" aria-hidden="true">${enteteGantt(d0, nb, dpx)}</svg></div>
        <div class="gantt-noms">${barres.map((b) => `<div class="gl"><button class="titre-tache" data-action="gantt-voir" data-id="${b.p.id}"><span class="projet-nom" style="${styleCouleur(b.p.couleur)}"><i></i>${esc(b.p.nom)}</span></button><span class="ecart-g">${pourcent(b.avancement)}</span></div>`).join('')}</div>
        <div class="gantt-zone"><svg width="${W}" height="${barres.length * HL}" role="img" aria-label="Gantt du portefeuille">${xa >= 0 ? `<line x1="${xa}" y1="0" x2="${xa}" y2="${barres.length * HL}" stroke="${ROUGE_CRIT}" stroke-width="1.5"/>` : ''}${corps}</svg></div>
      </div><p class="aide">Une barre par projet en cours, de sa première à sa dernière tâche ; la partie pleine est l'avancement, les losanges les jalons, le pointillé la date cible. Clique sur un projet pour ouvrir son Gantt.</p>`;
  }

  // Glisser : déplacer une barre, tirer son bord droit (échéance), tirer le rond vers une autre tâche (lien).
  function brancherGantt() {
    const g = $('#gantt');
    const svg = $('#gantt-svg');
    if (!g) return;
    if (!svg) { placerGantt(g); return; }
    const p = projet(g.dataset.projet), dpx = Number(g.dataset.dpx);
    let glisse = null;
    const pt = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    svg.addEventListener('click', (e) => {
      const l = e.target.closest('[data-lien]');
      if (l && !glisse) return modaleLien(l.dataset.lien, l.dataset.pred);
      const b = e.target.closest('[data-barre]');
      if (b && estTel()) modaleTache(b.dataset.barre);
    });
    svg.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-barre]');
      if (!b || e.button) return;
      const t = tache(b.dataset.barre);
      if (!t) return;
      if (estTel()) return; // au téléphone, un appui ouvre la tâche ; le glisser reste libre pour faire défiler
      const mode = e.target.dataset.poignee || 'deplacer';
      glisse = { t, b, mode, x0: e.clientX, dx: 0, bouge: false, depart: pt(e), id: e.pointerId };
      svg.setPointerCapture(e.pointerId);
      if (mode === 'lien') { svg.insertAdjacentHTML('beforeend', `<line id="lien-temp" x1="${glisse.depart[0]}" y1="${glisse.depart[1]}" x2="${glisse.depart[0]}" y2="${glisse.depart[1]}" stroke="#24221F" stroke-width="1.5" stroke-dasharray="4 3" pointer-events="none"/>`); }
      e.preventDefault();
    });
    svg.addEventListener('pointermove', (e) => {
      if (!glisse || e.pointerId !== glisse.id) return;
      const brut = e.clientX - glisse.x0;
      if (Math.abs(brut) > 4) glisse.bouge = true;
      if (glisse.mode === 'lien') { const [x, y] = pt(e); const l = $('#lien-temp'); l.setAttribute('x2', x); l.setAttribute('y2', y); document.querySelectorAll('.barre-gantt.cible').forEach((x) => x.classList.remove('cible')); const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-barre]'); if (c && c !== glisse.b) c.classList.add('cible'); return; }
      glisse.dx = Math.round(brut / dpx);
      if (glisse.mode === 'deplacer') glisse.b.setAttribute('transform', `translate(${glisse.dx * dpx} 0)`);
      else { const r = glisse.b.querySelector('rect'); if (!glisse.w0) glisse.w0 = Number(r.getAttribute('width')); const w = Math.max(dpx, glisse.w0 + glisse.dx * dpx); glisse.b.querySelectorAll('rect').forEach((x, i) => { if (i === 0) x.setAttribute('width', w); }); }
    });
    const fin = (e) => {
      if (!glisse || e.pointerId !== glisse.id) return;
      const { t, mode, dx, bouge } = glisse;
      $('#lien-temp')?.remove();
      document.querySelectorAll('.barre-gantt.cible').forEach((x) => x.classList.remove('cible'));
      if (e.type === 'pointercancel') { glisse = null; rendre(); return; }
      if (mode === 'lien') {
        const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-barre]');
        setTimeout(() => { glisse = null; }, 0);
        if (!c || c.dataset.barre === t.id) return;
        const succ = tache(c.dataset.barre);
        retenir();
        const err = R.ajouterDependance(E, succ.id, t.id, 'FD', 0, ms());
        if (err) { toast(err); return; }
        const bouges = p.recalageAuto ? R.recaler(E, p.id, undefined, ms()) : [];
        sauver(); rendre();
        toast(`« ${succ.titre} » commence après « ${t.titre} »${bouges.length ? ` ; ${pluriel(bouges.length, 'tâche décalée', 'tâches décalées')}` : ''}.`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      setTimeout(() => { glisse = null; }, 0);
      if (!bouge || !dx) { if (!bouge) modaleTache(t.id); else rendre(); return; }
      retenir();
      const m = ms();
      let debut = t.debut, ech = t.echeance;
      if (mode === 'deplacer') {
        debut = debut ? R.ajout(debut, dx) : ''; ech = ech ? R.ajout(ech, dx) : '';
        R.sousTaches(E, t.id).forEach((x) => { if (x.debut) x.debut = R.ajout(x.debut, dx); if (x.echeance) x.echeance = R.ajout(x.echeance, dx); x.maj = m; });
      } else {
        const ref = ech || debut;
        ech = R.ajout(ref, dx);
        if (debut && ech < debut) ech = debut;
      }
      const bouges = R.deplacerTache(E, t.id, debut, ech, undefined, m).filter((x) => x.id !== t.id);
      sauver(); rendre();
      toast(`« ${t.titre} » : ${t.jalon ? fmt(t.echeance) : `${fmt(t.debut || t.echeance)} → ${fmt(t.echeance)}`}${bouges.length ? ` ; ${pluriel(bouges.length, 'tâche suivante décalée', 'tâches suivantes décalées')}` : ''}.`, { libelle: 'Annuler', faire: annuler });
    };
    svg.addEventListener('pointerup', fin);
    svg.addEventListener('pointercancel', fin);
    placerGantt(g);
  }
  // Garde la position de défilement entre deux rendus ; à la première ouverture, la frise part d'une semaine avant aujourd'hui.
  let defilGantt = { cle: '', x: 0, y: 0 };
  function placerGantt(g) {
    const cle = `${g.dataset.projet || 'tous'}|${g.dataset.dpx}`;
    if (defilGantt.cle === cle) { g.scrollLeft = defilGantt.x; g.scrollTop = defilGantt.y; } else {
      const pg = g.dataset.projet ? projet(g.dataset.projet) : null;
      const ref = pg?.debut && pg.debut > auj() ? pg.debut : auj();
      const d0 = g.dataset.d0, cible = ref > d0 ? R.ajout(ref, -7) : d0;
      g.scrollLeft = Math.max(0, R.ecart(d0, cible) * Number(g.dataset.dpx));
      defilGantt = { cle, x: g.scrollLeft, y: 0 };
    }
    g.addEventListener('scroll', () => { defilGantt = { cle, x: g.scrollLeft, y: g.scrollTop }; }, { passive: true });
  }

  // Modifier ou supprimer un lien (clic sur une flèche).
  function modaleLien(succId, predId) {
    const s = tache(succId), p = tache(predId);
    const d = s?.dependances.find((x) => x.id === predId);
    if (!s || !p || !d) return;
    ouvrirModale('Lien entre deux tâches', `<p><b>${esc(p.titre)}</b> → <b>${esc(s.titre)}</b></p>
      <div class="grille-champs">
        <label class="champ">Type de lien<select name="type">${options(R.TYPES_LIEN.map((x) => [x, `${x} · ${G.NOMS_TYPES[x]}`]), d.type)}</select></label>
        <label class="champ">Décalage (jours, négatif = chevauchement)<input name="decalage" type="number" min="-365" max="365" step="1" value="${d.decalage}"></label>
        <p class="aide large">FD : « ${esc(s.titre)} » commence après la fin de « ${esc(p.titre)} ». DD : elles commencent ensemble. FF : elles finissent ensemble. DF : la seconde finit quand la première commence.</p>
        <p class="erreur large" role="alert"></p></div>`,
    `<button class="btn primaire" value="ok">Enregistrer</button><button class="btn danger gauche" value="suppr">Supprimer le lien</button>`, (f, bouton) => {
      retenir();
      const m = ms();
      if (bouton === 'suppr') R.retirerDependance(E, succId, predId, m);
      else { const err = R.ajouterDependance(E, succId, predId, String(f.get('type')), Number(f.get('decalage')), m); if (err) return err; }
      const pj = projet(s.projet);
      const bouges = bouton !== 'suppr' && pj?.recalageAuto ? R.recaler(E, s.projet, undefined, m) : [];
      sauver(); rendre();
      toast(bouton === 'suppr' ? 'Lien supprimé.' : `Lien enregistré${bouges.length ? ` ; ${pluriel(bouges.length, 'tâche décalée', 'tâches décalées')}` : ''}.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  // PDF : la frise tient en largeur sur la page, les lignes se répartissent sur plusieurs pages si besoin.
  function pagesGantt(p, portrait) {
    const pl = R.planning(E, p.id);
    const lignes = lignesGantt(p, pl);
    const W = portrait ? 760 : 1120, H = portrait ? 1100 : 744;
    const LG = portrait ? 230 : 300, hl = 24, haut = 76, ent = 40;
    const dates = [pl.debut, pl.fin, p.fin, ...[...pl.lignes.values()].flatMap((l) => (l.base ? [l.base.debut, l.base.echeance] : []))];
    const [d0, d1] = bornesGantt(dates, 1);
    const nb = R.ecart(d0, d1), dpx = (W - LG) / nb;
    const parPage = Math.max(1, Math.floor((H - haut - ent - 10) / hl));
    const coupe = (txt, n) => (txt.length > n ? `${txt.slice(0, n - 1)}…` : txt);
    const pages = [];
    for (let k = 0; k < Math.max(1, lignes.length); k += parPage) {
      const morceau = lignes.slice(k, k + parPage);
      const lb = p.ligneBase;
      const sous = `Du ${fmt(pl.debut || d0, { day: 'numeric', month: 'short', year: 'numeric' })} au ${fmt(pl.fin || d1, { day: 'numeric', month: 'short', year: 'numeric' })} · ${pluriel(pl.critiques, 'tâche')} sur le chemin critique${lb ? ` · ligne de base du ${fmt(lb.le)}${pl.ecartFin ? ` (fin ${libDuree(pl.ecartFin)})` : ''}` : ''}${p.ouvres ? ' · jours ouvrés' : ''}`;
      const noms = morceau.map((r, i) => {
        const y = i * hl + hl / 2 + 4;
        if (r.type === 'phase') return `<text x="0" y="${y}" font-size="11" font-weight="800" fill="#24221F">${esc(coupe(r.nom.toUpperCase(), 40))}</text>`;
        const crit = r.l.critique;
        return `<text x="${r.sous ? 14 : 4}" y="${y}" font-size="11" fill="${crit ? '#8A3322' : '#24221F'}" font-weight="${crit ? 700 : 400}">${esc(coupe(r.t.titre, portrait ? 34 : 46))}</text>`;
      }).join('');
      pages.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Outfit, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#FFFFFF"/>
        <text x="0" y="26" font-size="24" font-weight="800" fill="#24221F">${esc(`Gantt · ${p.nom}`)}${k ? ' (suite)' : ''}</text><text x="0" y="50" font-size="12" fill="#6E685F">${esc(sous)}</text>
        <g transform="translate(0 ${haut})"><text x="0" y="${ent - 12}" font-size="11" font-weight="700" fill="#6E685F">Tâche</text></g>
        <g transform="translate(${LG} ${haut})">${enteteGantt(d0, nb, dpx, ent, 10)}</g>
        <g transform="translate(0 ${haut + ent})">${noms}</g>
        <g transform="translate(${LG} ${haut + ent})">${corpsGantt(p, pl, morceau, d0, nb, dpx, { hl, ecran: false })}</g>
      </svg>`);
    }
    return pages;
  }
  function exporterPdfGantt(format, portrait) {
    const p = projetGantt();
    if (!p) return;
    produirePdf(pagesGantt(p, portrait), { format, portrait, pied: `Gantt · ${p.nom} · ${fmtLong(auj())} · rouge : chemin critique · gris : ligne de base · trait rouge : aujourd'hui` }, `gantt-${slug(p.nom)}-${auj()}.pdf`);
  }


  // ---------- Charge des ressources (lot 4) : carte de chaleur personne × semaine ----------
  // ---------- Calendrier (lot 5) : mois et semaine, glisser-déposer pour changer la date ----------
  const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const NOMS_TYPE_CAL = { tache: 'Tâche', jalon: 'Jalon', reunion: 'Réunion', absence: 'Absence' };
  function bornesCalendrier() {
    const ref = R.versDate(affichage.calDate || auj());
    if (affichage.calMode === 'semaine') { const d = R.lundi(R.iso(ref)); return { debut: d, fin: R.ajout(d, 6), titre: `Semaine du ${fmt(d, { day: 'numeric', month: 'long' })}`, mois: null }; }
    const premier = R.iso(new Date(ref.getFullYear(), ref.getMonth(), 1)), dernier = R.iso(new Date(ref.getFullYear(), ref.getMonth() + 1, 0));
    const debut = R.lundi(premier), fin = R.ajout(R.lundi(dernier), 6);
    return { debut, fin, titre: ref.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), mois: premier.slice(0, 7) };
  }
  function elementCal(x, d, mode) {
    const pj = projet(x.projet);
    const glissable = !estTel() && (x.type === 'reunion' || ((x.type === 'tache' || x.type === 'jalon') && !x.close));
    const libelle = x.type === 'absence' ? `${x.titre.split(' ')[0]} absent${x.motif ? ` (${x.motif.toLowerCase()})` : ''}` : x.titre;
    const debutFin = x.type === 'tache' && mode === 'duree' && x.debut !== x.fin ? (d === x.debut ? ' debut' : d === x.fin ? ' fin' : ' milieu') : '';
    const titre = `${NOMS_TYPE_CAL[x.type]} · ${x.titre}${pj ? ` · ${pj.nom}` : ''}${x.type === 'tache' && x.debut !== x.fin ? ` · du ${fmt(x.debut)} au ${fmt(x.fin)}` : ''}${x.retard ? ' · en retard' : ''}`;
    return `<li><button type="button" class="cal-el cal-${x.type}${x.close ? ' close' : ''}${x.retard ? ' retard' : ''}${debutFin}" style="${x.type === 'absence' ? '' : styleCouleur(pj?.couleur)}" data-action="cal-voir" data-type="${x.type}" data-id="${esc(x.type === 'absence' ? x.personne : x.id)}" data-jour="${d}" ${glissable ? 'draggable="true"' : ''} title="${esc(titre)}">${x.type === 'jalon' ? '<i class="losange"></i>' : x.type === 'reunion' ? `<b>${x.heure || ''}</b>` : '<i></i>'}<span>${esc(libelle)}</span></button></li>`;
  }
  function vueCalendrier() {
    if (!R.projetsActifs(E).length) return `<div class="vide-etat">${FORME_VIDE}<div><h2>Crée d'abord un projet</h2><p>Le calendrier montre ses tâches, jalons, réunions et les absences de l'équipe.</p><button class="btn primaire" data-action="nouveau-projet">Créer un projet</button></div></div>`;
    const b = bornesCalendrier(), mode = affichage.calMode === 'semaine' ? 'semaine' : 'mois';
    const l = R.elementsCalendrier(E, { debut: b.debut, fin: b.fin, projet: affichage.projet !== 'tous' ? affichage.projet : '', personne: affichage.calPersonne || '' }, auj());
    const a = auj();
    const tete = `<div class="vue-tete"><div><h1>Calendrier</h1><p>Tâches, jalons, réunions et absences. ${estTel() ? 'Touche un élément pour l\'ouvrir.' : 'Glisse un élément sur un autre jour pour changer sa date : la tâche garde sa durée et, si le projet le prévoit, les tâches qui suivent sont décalées.'}</p></div>
      <div class="actions"><button class="btn primaire" data-action="nouvelle-tache">${ICONES.plus}Tâche</button></div></div>
      <div class="outils filtres">${selectProjet()}
        <label class="champ">Personne<select data-action="cal-personne"><option value="">Toute l'équipe</option>${E.personnes.map((p) => `<option value="${p.id}" ${affichage.calPersonne === p.id ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}</select></label>
        <div class="segments" role="group" aria-label="Affichage">${[['mois', 'Mois'], ['semaine', 'Semaine']].map(([v, n]) => `<button type="button" class="segment" data-action="cal-mode" data-valeur="${v}" aria-pressed="${mode === v}">${n}</button>`).join('')}</div>
      </div>
      <div class="cal-nav"><button class="btn-icone" data-action="cal-pas" data-valeur="-1" aria-label="Période précédente">${ICONES.gauche}</button><h2>${esc(b.titre)}</h2><button class="btn-icone" data-action="cal-pas" data-valeur="1" aria-label="Période suivante">${ICONES.droite}</button><button class="btn petit" data-action="cal-aujourdhui">Aujourd'hui</button></div>`;
    const jours = []; for (let d = b.debut; d <= b.fin; d = R.ajout(d, 1)) jours.push(d);
    const ferie = (d) => window.REGLES?.calendrier ? !window.REGLES.calendrier({ ouvres: true }).estOuvre(d) && R.versDate(d).getDay() % 6 !== 0 : false;
    if (mode === 'mois') {
      const max = estTel() ? 3 : 4;
      const cases = jours.map((d) => {
        const dd = R.versDate(d);
        const el = R.elementsDuJour(l, d, 'echeance').filter((x) => x.type !== 'absence' || dd.getDay() % 6 !== 0);
        return `<div class="cal-jour${d.slice(0, 7) !== b.mois ? ' hors' : ''}${dd.getDay() % 6 === 0 ? ' we' : ''}${ferie(d) ? ' ferie' : ''}${d === a ? ' auj' : ''}" data-jour="${d}"><button type="button" class="num" data-action="cal-jour" data-valeur="${d}" aria-label="${esc(fmtLong(d))} : ${pluriel(el.length, 'élément')}">${dd.getDate()}</button>
          <ul>${el.slice(0, max).map((x) => elementCal(x, d, 'echeance')).join('')}${el.length > max ? `<li><button type="button" class="cal-plus" data-action="cal-jour" data-valeur="${d}">+${el.length - max}</button></li>` : ''}</ul></div>`;
      }).join('');
      return `${tete}<div class="cal cal-mois" role="grid">${JOURS_COURTS.map((j) => `<div class="cal-entete" role="columnheader">${j}</div>`).join('')}${cases}</div>
        <p class="legende-cal"><span><i class="cal-pastille cp-tache"></i>Tâche (à son échéance)</span><span><i class="cal-pastille cp-jalon"></i>Jalon</span><span><i class="cal-pastille cp-reunion"></i>Réunion</span><span><i class="cal-pastille cp-absence"></i>Absence</span><span><i class="cal-pastille cp-retard"></i>En retard</span></p>`;
    }
    const cols = jours.map((d) => {
      const dd = R.versDate(d);
      const el = R.elementsDuJour(l, d, 'duree').filter((x) => (x.type !== 'absence' || dd.getDay() % 6 !== 0) && (!x.close || x.type !== 'tache' || x.fin === d));
      return `<section class="cal-col${dd.getDay() % 6 === 0 ? ' we' : ''}${ferie(d) ? ' ferie' : ''}${d === a ? ' auj' : ''}" data-jour="${d}"><h3><span>${JOURS_COURTS[(dd.getDay() + 6) % 7]}</span><b>${dd.getDate()}</b>${ferie(d) ? '<small>Férié</small>' : ''}</h3>
        <ul>${el.map((x) => elementCal(x, d, 'duree')).join('') || '<li class="cal-vide">—</li>'}</ul></section>`;
    }).join('');
    return `${tete}<div class="cal cal-semaine">${cols}</div>
      <p class="legende-cal"><span><i class="cal-pastille cp-tache"></i>Tâche en cours ce jour-là</span><span><i class="cal-pastille cp-jalon"></i>Jalon</span><span><i class="cal-pastille cp-reunion"></i>Réunion</span><span><i class="cal-pastille cp-absence"></i>Absence</span></p>`;
  }
  function brancherCalendrier() {
    const c = $('.cal');
    if (!c || estTel()) return;
    let g = null;
    c.addEventListener('dragstart', (e) => { const b = e.target.closest('.cal-el[draggable]'); if (!b) return; g = { type: b.dataset.type, id: b.dataset.id, jour: b.dataset.jour }; b.classList.add('glisse'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', g.id); });
    c.addEventListener('dragend', () => { g = null; c.querySelectorAll('.glisse,.survol').forEach((x) => x.classList.remove('glisse', 'survol')); });
    c.addEventListener('dragover', (e) => { const j = e.target.closest('[data-jour].cal-jour, [data-jour].cal-col'); if (!j || !g) return; e.preventDefault(); c.querySelectorAll('.survol').forEach((x) => x !== j && x.classList.remove('survol')); j.classList.add('survol'); });
    c.addEventListener('drop', (e) => {
      const j = e.target.closest('[data-jour].cal-jour, [data-jour].cal-col');
      if (!j || !g) return;
      e.preventDefault();
      const { type, id, jour } = g;
      if (j.dataset.jour === jour) return;
      retenir();
      const r = R.deplacerAuCalendrier(E, type, id, j.dataset.jour, jour, undefined, ms());
      if (!r.deplace) return;
      sauver(); rendre();
      const nom = type === 'reunion' ? E.reunions.find((x) => x.id === id)?.titre : tache(id)?.titre;
      toast(`« ${nom} » déplacée au ${fmtLong(j.dataset.jour)}${r.recales.length ? ` ; ${pluriel(r.recales.length, 'tâche suivante décalée', 'tâches suivantes décalées')}` : ''}.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  const NB_SEMAINES = [[8, '8 sem.'], [12, '12 sem.'], [26, '6 mois']];
  const NOMS_NIVEAU_CHARGE = { vide: 'Libre', leger: 'Moins de 40 %', moyen: '40 à 85 %', plein: '85 à 100 %', surcharge: 'Surcharge' };
  const basculeEquipe = () => `<div class="sous-onglets" role="tablist" aria-label="Équipe">${[['org', 'Organigramme'], ['charge', 'Charge']].map(([id, nom]) => `<button type="button" role="tab" class="sous-onglet" data-action="equipe-vue" data-valeur="${id}" aria-selected="${(affichage.equipeVue || 'org') === id}">${nom}</button>`).join('')}</div>`;
  function donneesCharge() {
    const debut = R.ajout(R.lundi(auj()), 7 * (affichage.chargeDecal || 0));
    const pj = affichage.chargeProjet && projet(affichage.chargeProjet) && !projet(affichage.chargeProjet).archive ? affichage.chargeProjet : '';
    return { pj, c: R.chargeSemaines(E, { projet: pj, debut, semaines: affichage.chargeSemaines || 12, auj: auj() }) };
  }
  function vueCharge() {
    const { pj, c } = donneesCharge();
    const tete = `<div class="vue-tete"><div><h1>Charge</h1><p>Heures restantes des tâches ouvertes, réparties sur leurs jours ouvrés (fériés et absences exclus), comparées à la capacité de chacun. Une tâche en retard pèse sur la semaine en cours. Clique sur une case pour voir et décaler les tâches.</p></div>
      <div class="actions"><button class="btn" data-action="org-personne">${ICONES.plus}Personne</button></div></div>`;
    if (!E.personnes.length) return `${tete}<div class="vide-etat">${FORME_VIDE}<div><h2>Ajoute ton équipe</h2><p>La charge se calcule à partir des tâches confiées à chacun.</p><button class="btn primaire" data-action="org-personne">Ajouter une personne</button></div></div>`;
    const outils = `<div class="outils filtres"><label class="champ">Projet<select data-action="charge-projet"><option value="">Tous les projets</option>${R.projetsActifs(E).map((x) => `<option value="${x.id}" ${pj === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>
      <div class="segments" role="group" aria-label="Durée">${NB_SEMAINES.map(([n, l]) => `<button type="button" class="segment" data-action="charge-semaines" data-valeur="${n}" aria-pressed="${(affichage.chargeSemaines || 12) === n}">${l}</button>`).join('')}</div>
      <div class="segments" role="group" aria-label="Période"><button type="button" class="segment" data-action="charge-decal" data-valeur="-4" aria-label="4 semaines plus tôt">‹</button><button type="button" class="segment" data-action="charge-decal" data-valeur="0" aria-pressed="${!affichage.chargeDecal}">Cette semaine</button><button type="button" class="segment" data-action="charge-decal" data-valeur="4" aria-label="4 semaines plus tard">›</button></div></div>`;
    const sur = c.surcharges.slice().sort((a, b) => b.taux - a.taux);
    const alertes = sur.length ? `<section class="alertes-budget" aria-label="Surcharges"><ul>${sur.slice(0, 5).map((s) => `<li class="depasse"><i aria-hidden="true"></i><span><b>${esc(s.nom)}</b> : ${heures(s.heures)} prévues pour ${heures(s.capacite)} disponibles la semaine du ${fmt(s.lundi)} (${pourcent(s.taux)}).</span></li>`).join('')}</ul>${sur.length > 5 ? `<p class="aide">… et ${sur.length - 5} autres semaines en surcharge.</p>` : ''}</section>` : '<p class="aide">Aucune surcharge sur la période.</p>';
    const cellule = (L, s) => {
      const n = L.id ? R.niveauCharge(s.taux, s.heures) : (s.heures ? 'sans' : 'vide');
      const titre = `${L.nom} · semaine du ${fmt(s.lundi)} : ${heures(s.heures)}${L.id ? ` pour ${heures(s.capacite)} disponibles` : ''}${s.absent ? ` · absent ${pluriel(s.absent, 'jour')}` : ''}`;
      return `<td class="cc ${n}${s.absent ? ' absent' : ''}"><button type="button" data-action="charge-cellule" data-id="${L.id}" data-lundi="${s.lundi}" title="${esc(titre)}" aria-label="${esc(titre)}" ${s.taches.length ? '' : 'disabled'}><b>${s.heures <= 0 ? '' : s.heures < 1 ? '&lt;1' : String(Math.round(s.heures))}</b>${L.id && s.heures ? `<small>${pourcent(s.taux)}</small>` : ''}${s.absent ? '<i class="marque-absent" aria-hidden="true"></i>' : ''}</button></td>`;
    };
    const ligne = (L) => `<tr><th scope="row"><span class="pers-charge">${L.id ? avatar(L.id) : '<span class="avatar vide">?</span>'}<span><b>${esc(L.nom)}</b><small>${L.id ? `${heures(personne(L.id)?.capacite ?? 35)} / sem.` : 'à attribuer'}</small></span></span></th>${L.semaines.map((s) => cellule(L, s)).join('')}<td class="nb">${L.nonPlanifie ? heures(L.nonPlanifie) : ''}</td></tr>`;
    const lignes = [...c.personnes.filter((L) => L.total || L.nonPlanifie || !pj), ...(c.sansResponsable ? [c.sansResponsable] : [])];
    const table = `<div class="defile-tableau carte-charge"><table class="tableau-pjt tableau-charge"><thead><tr><th scope="col">Personne</th>${c.lundis.map((l) => `<th scope="col" class="${l === R.lundi(auj()) ? 'cette-semaine' : ''}">S${G.semaineIso(l)}<small>${fmt(l)}</small></th>`).join('')}<th scope="col" class="nb">Sans date</th></tr></thead><tbody>${lignes.map(ligne).join('') || `<tr><td colspan="${c.lundis.length + 2}">Aucune tâche avec une charge sur ce projet.</td></tr>`}</tbody></table></div>
      <p class="legende-charge aide">${['leger', 'moyen', 'plein', 'surcharge'].map((n) => `<span><i class="cc-${n}"></i>${NOMS_NIVEAU_CHARGE[n]}</span>`).join('')}<span><i class="cc-absent"></i>Absence</span><span>Les chiffres sont des heures ; la capacité se règle dans la fiche de chaque personne, avec ses absences.</span></p>`;
    return tete + outils + alertes + table;
  }
  function modaleCellule(pid, lundi) {
    const { c } = donneesCharge();
    const L = pid ? c.personnes.find((x) => x.id === pid) : c.sansResponsable;
    const s = L?.semaines.find((x) => x.lundi === lundi);
    if (!s) return;
    const corps = `<p>${heures(s.heures)} prévues${L.id ? ` pour ${heures(s.capacite)} disponibles (${pourcent(s.taux)})` : ''}${s.absent ? ` · absent ${pluriel(s.absent, 'jour')}` : ''}.</p>
      <ul class="taches liste-cellule">${s.taches.sort((a, b) => b.heures - a.heures).map((x) => { const t = tache(x.id); return t ? `<li class="tache" style="${styleCouleur(projet(t.projet)?.couleur)};grid-template-columns:minmax(0,1fr) auto auto"><div class="corps-tache"><button type="button" class="titre-tache" data-action="detail-tache" data-id="${t.id}">${esc(t.titre)}</button><div class="infos-tache">${nomProjet(t)}${x.retard ? '<span class="puce-info retard">En retard</span>' : ''}${puceEcheance(t)}</div></div><b class="nb">${heures(x.heures)}</b><button type="button" class="btn petit" data-action="charge-decaler" data-id="${t.id}" title="Décaler la tâche d'une semaine">+1 sem.</button></li>` : ''; }).join('')}</ul>
      <p class="aide">Décaler une tâche d'une semaine déplace son début et son échéance ; si le projet recale automatiquement, les tâches qui en dépendent suivent.</p>`;
    ouvrirModale(`${esc(L.nom)} · semaine du ${fmt(lundi)}`, corps, '<button class="btn" value="annuler">Fermer</button>');
  }

  // ---------- Pilotage (lot 4) : risques et réunions ----------
  const SOUS_PILOTAGE = [['tableau', 'Tableau de bord'], ['risques', 'Risques'], ['reunions', 'Réunions']];
  const PROBAS = ['Rare', 'Possible', 'Probable', 'Quasi certain'];
  const IMPACTS = ['Faible', 'Modéré', 'Fort', 'Majeur'];
  const NOMS_NIVEAU_RISQUE = { faible: 'Faible', moyen: 'Moyen', fort: 'Fort', critique: 'Critique' };
  const NOMS_REPONSE = { reduire: 'Réduire', eviter: 'Éviter', transferer: 'Transférer', accepter: 'Accepter' };
  const NOMS_STATUT_RISQUE = { ouvert: 'Ouvert', surveille: 'Sous surveillance', clos: 'Clos' };
  const NOMS_ETAT_ACTION = { faite: 'Faite', retard: 'En retard', ouverte: 'À faire' };
  const projetPilotage = () => { const p = projet(affichage.pilotageProjet); return p && !p.archive ? p : null; };
  const puceRisque = (s) => { const n = R.niveauRisque(s); return `<span class="puce-risque ${n}" title="Probabilité × impact = ${s}">${s} · ${NOMS_NIVEAU_RISQUE[n]}</span>`; };
  // ---------- Tableau de bord (lot 5) : portefeuille ou projet ----------
  function jaugeBudget(b) {
    const ref = Math.max(b.prevu, b.enveloppe || 0, b.engage, b.reel, 1);
    const pc = (v) => `${Math.min(100, (v / ref) * 100).toFixed(1)}%`;
    return `<div class="jauge-budget" role="img" aria-label="Prévu ${eur(b.prevu)}, engagé ${eur(b.engage)}, réel ${eur(b.reel)}">
      <div><span>Prévu</span><i class="prevu" style="width:${pc(b.prevu)}"></i><b>${eur(b.prevu)}</b></div>
      <div><span>Engagé</span><i class="engage${b.engage > Math.max(b.prevu, b.enveloppe || 0) + 0.5 ? ' depasse' : ''}" style="width:${pc(b.engage)}"></i><b>${eur(b.engage)}</b></div>
      <div><span>Réel</span><i class="reel" style="width:${pc(b.reel)}"></i><b>${eur(b.reel)}</b></div>
      ${b.enveloppe != null ? `<p class="aide">Enveloppe : ${eur(b.enveloppe)} · reste à engager : ${eur(Math.max(0, Math.max(b.enveloppe, b.prevu) - b.engage))}</p>` : ''}</div>`;
  }
  function vueTableau(p, choix) {
    const tb = R.tableauDeBord(E, p?.id || '', auj());
    const T = tb.totaux;
    const tete = `<div class="vue-tete"><div><h1>${p ? esc(p.nom) : 'Tableau de bord du portefeuille'}</h1><p>${p ? 'Avancement, retard, budget, risques, charge et prochains jalons du projet.' : 'Tous les projets en cours d\'un coup d\'œil : avancement, retard, budget, risques, charge et prochains jalons.'}</p></div></div><div class="outils filtres">${choix}</div>`;
    const tuile = (val, nom, detail = '', classe = '', action = '') => `<div class="tuile-tb${classe ? ` ${classe}` : ''}">${action ? `<button type="button" ${action}>` : '<div>'}<b>${val}</b><span>${nom}</span>${detail ? `<small>${detail}</small>` : ''}${action ? '</button>' : '</div>'}</div>`;
    const tuiles = `<div class="tuiles-tb">
      ${tuile(`${Math.round(T.avancement * 100)} %`, 'Avancement', `${T.faites} / ${pluriel(T.taches, 'tâche')} terminée${T.faites > 1 ? 's' : ''}`)}
      ${tuile(T.retard, T.retard > 1 ? 'Tâches en retard' : 'Tâche en retard', p ? (tb.lignes[0]?.depassementFin ? `fin prévue ${pluriel(tb.lignes[0].depassementFin, 'jour')} après la cible` : 'fin prévue dans la cible') : `${pluriel(T.enRetard, 'projet')} en retard`, T.retard ? 'alerte' : '', T.retard ? `data-action="voir-retard" data-id="${p?.id || ''}"` : '')}
      ${tuile(eur(T.engage), 'Engagé', `sur ${eur(Math.max(T.prevu, T.enveloppe || 0))} prévus · réel ${eur(T.reel)}`, T.depassementsBudget ? 'alerte' : '', `data-action="budget-voir" data-id="${p?.id || 'tous'}"`)}
      ${tuile(T.risques, T.risques > 1 ? 'Risques ouverts' : 'Risque ouvert', T.critiques ? `dont ${T.critiques} critique${T.critiques > 1 ? 's' : ''}` : 'aucun critique', T.critiques ? 'alerte' : '', 'data-action="pilotage-vue" data-valeur="risques"')}
      ${tuile(tb.surcharges.length, tb.surcharges.length > 1 ? 'Surcharges' : 'Surcharge', 'personne × semaine, 4 semaines', tb.surcharges.length ? 'alerte' : '', 'data-action="voir-charge"')}
    </div>`;
    const sante = (l) => `<span class="sante ${l.sante}"><i></i>${NOMS_SANTE[l.sante]}</span>`;
    const tableau = p ? '' : `<h2 class="titre-section">Projets</h2><div class="defile"><table class="tableau tableau-tb"><thead><tr><th>Projet</th><th>Santé</th><th>Avancement</th><th>Fin prévue</th><th class="nb">Engagé / prévu</th><th class="nb">Risques</th></tr></thead><tbody>
      ${tb.lignes.map((l) => `<tr style="${styleCouleur(l.p.couleur)}"><th><button type="button" class="lien-projet" data-action="pilotage-choisir" data-id="${l.p.id}"><i></i>${esc(l.p.nom)}</button></th><td>${sante(l)}</td>
        <td><span class="barre-av"><i style="width:${Math.round(l.resume.ratio * 100)}%"></i></span> ${Math.round(l.resume.ratio * 100)} %</td>
        <td>${l.resume.finPrevue ? fmt(l.resume.finPrevue) : '—'}${l.depassementFin ? ` <small class="retard-txt">+${l.depassementFin} j</small>` : ''}</td>
        <td class="nb ${l.budget.etat === 'depasse' ? 'retard-txt' : ''}">${l.budget.actif ? `${eur(l.budget.engage)} / ${eur(Math.max(l.budget.prevu, l.budget.enveloppe || 0))}` : '—'}</td>
        <td class="nb">${l.risques}${l.critiques ? ` <small class="retard-txt">(${l.critiques} crit.)</small>` : ''}</td></tr>`).join('')}
      </tbody></table></div>`;
    const ligneJalon = (t) => { const pj = projet(t.projet); return `<li style="${styleCouleur(pj?.couleur)}"><button type="button" data-action="detail-tache" data-id="${t.id}"><i class="losange"></i><span><b>${esc(t.titre)}</b>${p ? '' : `<small>${esc(pj?.nom || '')}</small>`}</span><em class="${t.echeance < auj() ? 'retard-txt' : ''}">${fmt(t.echeance)}</em></button></li>`; };
    const jalons = `<section class="bloc-tb"><h2>Prochains jalons</h2>${tb.jalonsRetard.length || tb.jalons.length ? `<ul class="liste-tb">${tb.jalonsRetard.map(ligneJalon).join('')}${tb.jalons.map(ligneJalon).join('')}</ul>` : '<p class="aide">Aucun jalon à venir. Coche « Jalon » dans la fiche d\'une tâche pour marquer une étape clé.</p>'}</section>`;
    const budget = `<section class="bloc-tb"><h2>Budget</h2>${T.prevu || T.engage || T.enveloppe != null ? jaugeBudget({ prevu: T.prevu, engage: T.engage, reel: T.reel, enveloppe: T.enveloppe }) : '<p class="aide">Aucun budget saisi. Ajoute des postes dans l\'onglet Budget.</p>'}</section>`;
    const risques = `<section class="bloc-tb"><h2>Risques ouverts</h2>${tb.risques.length ? `<ul class="liste-tb">${tb.risques.map((r) => { const s = R.scoreRisque(r), n = R.niveauRisque(s); return `<li><button type="button" data-action="risque-voir" data-id="${r.id}"><span class="score-risque ${n}">${s}</span><span><b>${esc(r.titre)}</b><small>${NOMS_NIVEAU_RISQUE[n]}${p ? '' : ` · ${esc(projet(r.projet)?.nom || '')}`}</small></span></button></li>`; }).join('')}</ul>` : '<p class="aide">Aucun risque ouvert.</p>'}</section>`;
    const charge = `<section class="bloc-tb"><h2>Charge de la semaine</h2>${tb.chargeEquipe.length ? `<ul class="liste-tb charge-tb">${tb.chargeEquipe.map((L) => `<li><button type="button" data-action="voir-charge"><span class="avatar" style="${styleCouleur(L.couleur)}">${esc(initiales(L.nom))}</span><span><b>${esc(L.nom)}</b><span class="barre-av ${L.taux > 1.001 ? 'surcharge' : ''}"><i style="width:${Math.min(100, Math.round(L.taux * 100))}%"></i></span></span><em class="${L.taux > 1.001 ? 'retard-txt' : ''}">${String(Math.round(L.heures * 10) / 10).replace('.', ',')} h / ${String(L.capacite).replace('.', ',')} h</em></button></li>`).join('')}</ul>` : '<p class="aide">Aucune charge planifiée cette semaine.</p>'}
      ${tb.surcharges.length ? `<p class="aide retard-txt">${tb.surcharges.slice(0, 3).map((s) => `${esc(s.nom)} : ${Math.round(s.taux * 100)} % la semaine du ${fmt(s.lundi)}`).join(' · ')}</p>` : ''}</section>`;
    const reunions = tb.reunions.length ? `<section class="bloc-tb"><h2>Prochaines réunions</h2><ul class="liste-tb">${tb.reunions.map((r) => `<li><button type="button" data-action="reunion-voir" data-id="${r.id}"><span class="date-mini">${R.versDate(r.date).getDate()}<small>${fmt(r.date, { month: 'short' })}</small></span><span><b>${esc(r.titre)}</b><small>${r.heure || ''}${p ? '' : ` ${esc(projet(r.projet)?.nom || '')}`}</small></span></button></li>`).join('')}</ul></section>` : '';
    return `${tete}${tuiles}${tableau}<div class="grille-tb">${jalons}${budget}${risques}${charge}${reunions}</div>`;
  }

  function vuePilotage() {
    const sv = SOUS_PILOTAGE.some(([id]) => id === affichage.pilotage) ? affichage.pilotage : 'tableau';
    const bascule = `<div class="sous-onglets" role="tablist" aria-label="Pilotage">${SOUS_PILOTAGE.map(([id, nom]) => `<button type="button" role="tab" class="sous-onglet" data-action="pilotage-vue" data-valeur="${id}" aria-selected="${sv === id}">${nom}</button>`).join('')}</div>`;
    const actifs = R.projetsActifs(E);
    const p = projetPilotage();
    const choix = `<label class="champ">Projet<select data-action="pilotage-projet"><option value="">Tous les projets</option>${actifs.map((x) => `<option value="${x.id}" ${p?.id === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select></label>`;
    if (!actifs.length) return `${bascule}<div class="vide-etat">${FORME_VIDE}<div><h2>Crée d'abord un projet</h2><p>Tableau de bord, risques et réunions se rattachent à un projet.</p><button class="btn primaire" data-action="nouveau-projet">Créer un projet</button></div></div>`;
    return bascule + (sv === 'reunions' ? vueReunions(p, choix) : sv === 'tableau' ? vueTableau(p, choix) : vueRisques(p, choix));
  }

  function vueRisques(p, choix) {
    const tous = R.risquesDuProjet(E, p?.id || '');
    const liste = affichage.risquesClos ? tous : tous.filter((r) => r.statut !== 'clos');
    const m = R.matriceRisques(E, p?.id || '');
    const filtreCase = affichage.risqueCase ? affichage.risqueCase.split('-').map(Number) : null;
    const visibles = filtreCase ? liste.filter((r) => r.probabilite === filtreCase[0] && r.impact === filtreCase[1]) : liste;
    const tete = `<div class="vue-tete"><div><h1>Risques</h1><p>Ce qui pourrait faire déraper le projet, noté de 1 à 4 en probabilité et en impact. Le score (produit des deux) classe les risques ; les actions de traitement peuvent devenir des tâches du projet.</p></div>
      <div class="actions"><button class="btn primaire" data-action="risque-nouveau">${ICONES.plus}Risque</button></div></div>`;
    const outils = `<div class="outils filtres">${choix}<label class="case"><input type="checkbox" data-action="risques-clos" ${affichage.risquesClos ? 'checked' : ''}> Afficher les risques clos</label>${filtreCase ? `<button class="btn petit" data-action="risque-case" data-valeur="">Toutes les cases de la matrice</button>` : ''}</div>`;
    const matrice = `<figure class="matrice-risques" aria-label="Matrice probabilité × impact des risques non clos">
      <div class="axe-p">Probabilité</div>
      <div class="grille-matrice">${m.map((rang) => `<span class="lib-p">${PROBAS[rang[0].probabilite - 1]}</span>${rang.map((c) => `<button type="button" class="case-m ${c.niveau}${filtreCase && filtreCase[0] === c.probabilite && filtreCase[1] === c.impact ? ' choisie' : ''}" data-action="risque-case" data-valeur="${c.probabilite}-${c.impact}" title="Probabilité ${c.probabilite} × impact ${c.impact} = ${c.probabilite * c.impact}" ${c.risques.length ? '' : 'disabled'}>${c.risques.length || ''}</button>`).join('')}`).join('')}<span></span>${IMPACTS.map((x) => `<span class="lib-i">${x}</span>`).join('')}</div>
      <figcaption>Impact →</figcaption></figure>`;
    const carte = (r) => {
      const pj = projet(r.projet);
      const faites = r.actions.filter((a) => R.etatAction(E, a, auj()) === 'faite').length;
      return `<li class="carte-risque ${R.niveauRisque(R.scoreRisque(r))}${r.statut === 'clos' ? ' close' : ''}">
        <div><button type="button" class="titre-tache" data-action="risque-voir" data-id="${r.id}">${esc(r.titre)}</button>
        <div class="infos-tache">${p ? '' : `<span class="projet-nom" style="${styleCouleur(pj?.couleur)}"><i></i>${esc(pj?.nom || '')}</span>`}${puceRisque(R.scoreRisque(r))}<span class="puce-info">${NOMS_REPONSE[r.reponse]}</span><span class="puce-info">${NOMS_STATUT_RISQUE[r.statut]}</span>${r.categorie ? `<span class="puce-info">${esc(r.categorie)}</span>` : ''}${r.actions.length ? `<span class="puce-info">Actions ${faites}/${r.actions.length}</span>` : ''}${r.revue ? `<span class="puce-info${r.revue < auj() && r.statut !== 'clos' ? ' retard' : ''}">Revue ${fmt(r.revue)}</span>` : ''}</div></div>
        ${r.responsable ? avatar(r.responsable) : ''}</li>`;
    };
    const ouverts = tous.filter((r) => r.statut !== 'clos');
    const resume = `<div class="tuiles-budget tuiles-gantt">${tuile('Risques ouverts', String(ouverts.length), `${tous.length - ouverts.length} clos`)}${tuile('Critiques ou forts', String(ouverts.filter((r) => R.scoreRisque(r) >= 8).length), 'score de 8 et plus')}${tuile('Revues dépassées', String(ouverts.filter((r) => r.revue && r.revue < auj()).length), 'date de revue passée')}</div>`;
    return `${tete}${outils}${resume}<div class="disposition-risques">${matrice}<div>${visibles.length ? `<ul class="liste-risques">${visibles.map(carte).join('')}</ul>` : `<div class="vide-etat">${FORME_VIDE}<div><h2>Aucun risque${filtreCase ? ' dans cette case' : ''}</h2><p>Note ce qui pourrait retarder le projet ou faire déraper son budget, avant que ça arrive.</p><button class="btn primaire" data-action="risque-nouveau">Ajouter un risque</button></div></div>`}</div></div>`;
  }

  // Ligne d'action (risque ou réunion) : texte, responsable, échéance, état.
  const ligneAction = (a = { id: '', texte: '', responsable: '', echeance: '', tache: '', fait: false }) => {
    const et = a.texte ? R.etatAction(E, a, auj()) : '';
    return `<li class="ligne-action"><input name="ac-texte" value="${esc(a.texte)}" maxlength="200" placeholder="Action" aria-label="Action"><select name="ac-resp" aria-label="Responsable">${options(E.personnes.map((p) => [p.id, p.nom]), a.responsable, 'Personne')}</select><input type="date" name="ac-ech" value="${a.echeance || ''}" aria-label="Échéance"><input type="hidden" name="ac-id" value="${esc(a.id)}"><input type="hidden" name="ac-tache" value="${esc(a.tache || '')}"><input type="hidden" name="ac-fait" value="${a.fait ? '1' : ''}"><span class="etat-action ${et}" title="${a.tache ? 'Suivie par une tâche du projet' : ''}">${et ? NOMS_ETAT_ACTION[et] : ''}${a.tache ? ' · tâche' : ''}</span><button type="button" class="btn-icone petit" data-local="ac-suppr" aria-label="Retirer cette action">${ICONES.suppr}</button></li>`;
  };
  const ligneTexte = (nom, x = { id: '', texte: '' }, ph = '') => `<li class="ligne-texte"><input name="${nom}" value="${esc(x.texte)}" maxlength="300" placeholder="${ph}" aria-label="${ph}"><input type="hidden" name="${nom}-id" value="${esc(x.id)}"><button type="button" class="btn-icone petit" data-local="ligne-suppr" aria-label="Retirer">${ICONES.suppr}</button></li>`;
  const lireActionsForm = (f, avant) => {
    const tx = f.getAll('ac-texte').map(String), rp = f.getAll('ac-resp').map(String), ec = f.getAll('ac-ech').map(String), ids = f.getAll('ac-id').map(String), tc = f.getAll('ac-tache').map(String), ft = f.getAll('ac-fait').map(String);
    return tx.map((t, i) => ({ id: ids[i] || R.nouvelId(), texte: t.trim().slice(0, 200), responsable: rp[i] || '', echeance: ec[i] || '', tache: tc[i] || '', fait: ft[i] === '1' || !!avant?.find((a) => a.id === ids[i])?.fait })).filter((a) => a.texte);
  };
  const lireLignesForm = (f, nom) => { const tx = f.getAll(nom).map(String), ids = f.getAll(`${nom}-id`).map(String); return tx.map((t, i) => ({ id: ids[i] || R.nouvelId(), texte: t.trim().slice(0, 300) })).filter((x) => x.texte); };
  // Branche l'ajout / retrait de lignes dans une modale (listes #id).
  function brancherListes(form, gabarits) {
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-local]');
      if (!b) return;
      const g = gabarits[b.dataset.local];
      if (g) { const ul = form.querySelector(g[0]); ul.insertAdjacentHTML('beforeend', g[1]()); ul.lastElementChild.querySelector('input')?.focus(); }
      if (b.dataset.local === 'ac-suppr' || b.dataset.local === 'ligne-suppr') b.closest('li').remove();
    });
  }

  function modaleRisque(id) {
    const r = id ? E.risques.find((x) => x.id === id) : null;
    if (id && !r) return;
    const actifs = R.projetsActifs(E);
    const pid = r?.projet || projetPilotage()?.id || actifs[0]?.id;
    if (!pid) return toast('Crée d\'abord un projet.');
    const v = r || { titre: '', projet: pid, description: '', categorie: '', probabilite: 2, impact: 2, reponse: 'reduire', statut: 'ouvert', responsable: '', revue: '', actions: [] };
    const corps = `<div class="grille-champs">
      <label class="champ large">Risque<input name="titre" required maxlength="160" value="${esc(v.titre)}" placeholder="Par exemple : le fournisseur livre le mobilier en retard"></label>
      <label class="champ">Projet<select name="projet">${options(actifs.map((p) => [p.id, p.nom]), v.projet)}</select></label>
      <label class="champ">Catégorie<input name="categorie" maxlength="40" value="${esc(v.categorie)}" list="cat-risques" placeholder="Délais, budget, technique…"><datalist id="cat-risques">${B.categoriesRisque.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <label class="champ">Probabilité<select name="probabilite" id="r-proba">${options(PROBAS.map((x, i) => [String(i + 1), `${i + 1} · ${x}`]), String(v.probabilite))}</select></label>
      <label class="champ">Impact<select name="impact" id="r-impact">${options(IMPACTS.map((x, i) => [String(i + 1), `${i + 1} · ${x}`]), String(v.impact))}</select></label>
      <p class="large" id="r-score">${puceRisque(v.probabilite * v.impact)}</p>
      <label class="champ">Réponse<select name="reponse">${options(R.REPONSES_RISQUE.map((x) => [x, NOMS_REPONSE[x]]), v.reponse)}</select></label>
      <label class="champ">Statut<select name="statut">${options(R.STATUTS_RISQUE.map((x) => [x, NOMS_STATUT_RISQUE[x]]), v.statut)}</select></label>
      <label class="champ">Responsable<select name="responsable">${options(E.personnes.map((p) => [p.id, p.nom]), v.responsable, 'Personne')}</select></label>
      <label class="champ">Prochaine revue<input type="date" name="revue" value="${v.revue}"></label>
      <label class="champ large">Description et signes avant-coureurs<textarea name="description" rows="3" maxlength="2000">${esc(v.description)}</textarea></label>
      <div class="large"><h3 class="sous-titre">Actions de traitement</h3><ul class="liste-edit" id="r-actions">${v.actions.map(ligneAction).join('')}</ul><button type="button" class="btn petit" data-local="ac-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une action</button>
        <label class="case" style="margin-top:10px"><input type="checkbox" name="en-taches" value="1"> Créer une tâche du projet pour chaque nouvelle action</label></div>
      <p class="erreur large" role="alert"></p></div>`;
    const pied = `<button class="btn primaire" value="ok">${r ? 'Enregistrer' : 'Ajouter le risque'}</button>${r ? `<button class="btn danger gauche" type="button" data-action="risque-suppr" data-id="${r.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`;
    ouvrirModale(r ? 'Risque' : 'Nouveau risque', corps, pied, (f) => {
      const titre = String(f.get('titre') || '').trim();
      if (!titre) return 'Décris le risque en une phrase.';
      retenir();
      const m = ms();
      const champs = { titre, projet: String(f.get('projet')), categorie: String(f.get('categorie') || '').trim(), probabilite: Number(f.get('probabilite')), impact: Number(f.get('impact')), reponse: String(f.get('reponse')), statut: String(f.get('statut')), responsable: String(f.get('responsable') || ''), revue: String(f.get('revue') || ''), description: String(f.get('description') || '').trim(), actions: lireActionsForm(f, r?.actions), maj: m };
      let cible = r;
      if (r) Object.assign(r, R.normaliserRisque({ ...r, ...champs }));
      else { cible = R.normaliserRisque({ ...champs, creeLe: auj() }); E.risques.push(cible); }
      const creees = f.get('en-taches') === '1' ? R.actionsEnTaches(E, cible, { etiquette: 'Risque', note: `Action de traitement du risque « ${cible.titre} ».` }, auj(), m) : [];
      if (creees.length && !E.etiquettes.includes('Risque')) { E.etiquettes.push('Risque'); E.majReglages = m; }
      sauver(); rendre();
      toast(`${r ? 'Risque enregistré' : 'Risque ajouté'}${creees.length ? ` ; ${pluriel(creees.length, 'tâche créée', 'tâches créées')}` : ''}.`, { libelle: 'Annuler', faire: annuler });
    });
    const form = modale().querySelector('form');
    const maj = () => { $('#r-score').innerHTML = puceRisque(Number($('#r-proba').value) * Number($('#r-impact').value)); };
    $('#r-proba').addEventListener('change', maj); $('#r-impact').addEventListener('change', maj);
    brancherListes(form, { 'ac-ajout': ['#r-actions', () => ligneAction()] });
  }

  function vueReunions(p, choix) {
    const toutes = R.reunionsDuProjet(E, p?.id || '');
    const a = toutes.filter((r) => r.date >= auj() && r.statut !== 'tenue').reverse(), passees = toutes.filter((r) => !(r.date >= auj() && r.statut !== 'tenue'));
    const tete = `<div class="vue-tete"><div><h1>Réunions</h1><p>Ordre du jour, compte rendu, décisions et actions. Les actions deviennent des tâches du projet en un clic, et la réunion suivante reprend celles qui restent ouvertes.</p></div>
      <div class="actions"><button class="btn primaire" data-action="reunion-nouvelle">${ICONES.plus}Réunion</button></div></div>`;
    const carte = (r) => {
      const pj = projet(r.projet);
      const faites = r.actions.filter((x) => R.etatAction(E, x, auj()) === 'faite').length;
      const retard = r.actions.filter((x) => R.etatAction(E, x, auj()) === 'retard').length;
      return `<li class="carte-reunion${r.statut === 'tenue' ? ' tenue' : ''}" style="${styleCouleur(pj?.couleur)}">
        <div class="date-reunion"><b>${r.date ? R.versDate(r.date).getDate() : '?'}</b><span>${r.date ? fmt(r.date, { month: 'short' }) : ''}</span>${r.heure ? `<small>${r.heure}</small>` : ''}</div>
        <div><button type="button" class="titre-tache" data-action="reunion-voir" data-id="${r.id}">${esc(r.titre)}</button>
        <div class="infos-tache">${p ? '' : `<span class="projet-nom"><i></i>${esc(pj?.nom || '')}</span>`}${r.statut === 'tenue' ? '<span class="puce-info">Tenue</span>' : '<span class="puce-info">Prévue</span>'}${r.ordreDuJour.length ? `<span class="puce-info">${pluriel(r.ordreDuJour.length, 'point')}</span>` : ''}${r.decisions.length ? `<span class="puce-info">${pluriel(r.decisions.length, 'décision')}</span>` : ''}${r.actions.length ? `<span class="puce-info${retard ? ' retard' : ''}">Actions ${faites}/${r.actions.length}${retard ? ` · ${retard} en retard` : ''}</span>` : ''}${r.lieu ? `<span class="puce-info">${esc(r.lieu)}</span>` : ''}</div></div>
        <span class="avatars">${r.participants.slice(0, 5).map(avatar).join('')}${r.participants.length > 5 ? `<span class="avatar vide">+${r.participants.length - 5}</span>` : ''}</span></li>`;
    };
    if (!toutes.length) return `${tete}<div class="outils filtres">${choix}</div><div class="vide-etat">${FORME_VIDE}<div><h2>Aucune réunion</h2><p>Prépare l'ordre du jour de la prochaine réunion de projet.</p><button class="btn primaire" data-action="reunion-nouvelle">Planifier une réunion</button></div></div>`;
    return `${tete}<div class="outils filtres">${choix}</div>
      ${a.length ? `<h2 class="titre-section">À venir</h2><ul class="liste-reunions">${a.map(carte).join('')}</ul>` : ''}
      ${passees.length ? `<h2 class="titre-section">Passées</h2><ul class="liste-reunions">${passees.map(carte).join('')}</ul>` : ''}`;
  }

  function modaleReunion(id, defauts = {}) {
    const r = id ? E.reunions.find((x) => x.id === id) : null;
    if (id && !r) return;
    const actifs = R.projetsActifs(E);
    const pid = r?.projet || defauts.projet || projetPilotage()?.id || actifs[0]?.id;
    if (!pid) return toast('Crée d\'abord un projet.');
    const membres = R.membresProjet(E, pid).map((m) => m.personne);
    const v = r || { titre: 'Point projet', projet: pid, date: R.ajout(auj(), 1), heure: '09:00', duree: 60, lieu: '', participants: membres, ordreDuJour: [], compteRendu: '', decisions: [], actions: [], statut: 'prevue' };
    const prec = r ? R.reunionPrecedente(E, r) : (E.reunions.filter((x) => x.projet === pid).sort((a, b) => `${b.date}${b.heure}`.localeCompare(`${a.date}${a.heure}`))[0] || null);
    const suivi = prec && prec.actions.length ? `<div class="large suivi-precedente"><h3 class="sous-titre">Actions de la réunion du ${fmt(prec.date)}</h3><ul>${prec.actions.map((a) => { const et = R.etatAction(E, a, auj()); return `<li><span class="etat-action ${et}">${NOMS_ETAT_ACTION[et]}</span> ${esc(a.texte)}${a.responsable ? ` · ${esc(personne(a.responsable)?.nom || '')}` : ''}</li>`; }).join('')}</ul></div>` : '';
    const corps = `<div class="grille-champs">
      <label class="champ large">Titre<input name="titre" required maxlength="120" value="${esc(v.titre)}"></label>
      <label class="champ">Projet<select name="projet">${options(actifs.map((p) => [p.id, p.nom]), v.projet)}</select></label>
      <label class="champ">Lieu ou lien<input name="lieu" maxlength="120" value="${esc(v.lieu)}" placeholder="Salle, visio…"></label>
      <label class="champ">Date<input type="date" name="date" value="${v.date}" required></label>
      <label class="champ">Heure<input type="time" name="heure" value="${v.heure}"></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Participants</legend><div class="etiquettes-choix">${E.personnes.map((p) => `<label><input type="checkbox" name="participant" value="${p.id}" ${v.participants.includes(p.id) ? 'checked' : ''}><span>${esc(p.nom)}</span></label>`).join('')}</div></fieldset>
      ${suivi}
      <div class="large"><h3 class="sous-titre">Ordre du jour</h3><ul class="liste-edit" id="m-odj">${v.ordreDuJour.map((x) => ligneTexte('odj', x, 'Point à aborder')).join('')}</ul><button type="button" class="btn petit" data-local="odj-ajout" style="margin-top:8px">${ICONES.plus}Ajouter un point</button></div>
      <label class="champ large">Compte rendu<textarea name="compteRendu" rows="5" maxlength="8000" placeholder="Ce qui s'est dit, point par point">${esc(v.compteRendu)}</textarea></label>
      <div class="large"><h3 class="sous-titre">Décisions</h3><ul class="liste-edit" id="m-dec">${v.decisions.map((x) => ligneTexte('dec', x, 'Décision prise')).join('')}</ul><button type="button" class="btn petit" data-local="dec-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une décision</button></div>
      <div class="large"><h3 class="sous-titre">Actions</h3><ul class="liste-edit" id="m-actions">${v.actions.map(ligneAction).join('')}</ul><button type="button" class="btn petit" data-local="ac-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une action</button>
        <label class="case" style="margin-top:10px"><input type="checkbox" name="en-taches" value="1" ${r ? '' : 'checked'}> Créer une tâche du projet pour chaque nouvelle action</label></div>
      <label class="case large"><input type="checkbox" name="tenue" value="1" ${v.statut === 'tenue' ? 'checked' : ''}> La réunion a eu lieu</label>
      <p class="erreur large" role="alert"></p></div>`;
    const pied = `<button class="btn primaire" value="ok">${r ? 'Enregistrer' : 'Créer la réunion'}</button>${r ? `<button class="btn" type="button" data-action="reunion-copier" data-id="${r.id}">Copier le compte rendu</button><button class="btn danger gauche" type="button" data-action="reunion-suppr" data-id="${r.id}">Supprimer</button>` : '<button class="btn" value="annuler">Annuler</button>'}`;
    ouvrirModale(r ? 'Réunion' : 'Nouvelle réunion', corps, pied, (f) => {
      const titre = String(f.get('titre') || '').trim();
      if (!titre) return 'Donne un titre à la réunion.';
      if (!f.get('date')) return 'Choisis la date de la réunion.';
      retenir();
      const m = ms();
      const champs = { titre, projet: String(f.get('projet')), lieu: String(f.get('lieu') || '').trim(), date: String(f.get('date')), heure: String(f.get('heure') || ''), participants: f.getAll('participant').map(String), ordreDuJour: lireLignesForm(f, 'odj'), compteRendu: String(f.get('compteRendu') || '').trim(), decisions: lireLignesForm(f, 'dec'), actions: lireActionsForm(f, r?.actions), statut: f.get('tenue') === '1' ? 'tenue' : 'prevue', maj: m };
      let cible = r;
      if (r) Object.assign(r, R.normaliserReunion({ ...r, ...champs }));
      else { cible = R.normaliserReunion({ ...champs, duree: 60, creeLe: auj() }); E.reunions.push(cible); }
      const creees = f.get('en-taches') === '1' ? R.actionsEnTaches(E, cible, { etiquette: 'Réunion', note: `Action décidée en réunion « ${cible.titre} » du ${fmtLong(cible.date)}.` }, auj(), m) : [];
      if (creees.length && !E.etiquettes.includes('Réunion')) { E.etiquettes.push('Réunion'); E.majReglages = m; }
      sauver(); rendre();
      toast(`${r ? 'Réunion enregistrée' : 'Réunion créée'}${creees.length ? ` ; ${pluriel(creees.length, 'tâche créée', 'tâches créées')} dans le projet` : ''}.`, { libelle: 'Annuler', faire: annuler });
    });
    brancherListes(modale().querySelector('form'), { 'odj-ajout': ['#m-odj', () => ligneTexte('odj', undefined, 'Point à aborder')], 'dec-ajout': ['#m-dec', () => ligneTexte('dec', undefined, 'Décision prise')], 'ac-ajout': ['#m-actions', () => ligneAction()] });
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

  // ---------- Modèles de projet (lot 5) ----------
  const MODELES = window.PJT_MODELES || [];
  function modaleChoixModele() {
    const carte = (m) => { const pl = R.planModele(m); return `<li><button type="button" class="carte-modele" style="${styleCouleur(m.couleur)}" data-action="modele-choisir" data-id="${m.id}"><i></i><b>${esc(m.nom)}</b><span>${esc(m.phrase)}</span><small>${pluriel(m.taches.length, 'tâche')} · ${pluriel(m.taches.filter((t) => t[2] === 0).length, 'jalon')} · environ ${Math.max(1, Math.round(pl.total / 5))} semaines</small></button></li>`; };
    ouvrirModale('Nouveau projet', `<p class="aide">Pars d'un modèle prêt : phases, tâches liées, jalons, postes de budget, risques types et réunion de lancement, datés depuis ton début ou à rebours depuis ta date cible. Tout se modifie ensuite.</p>
      <ul class="grille-modeles"><li><button type="button" class="carte-modele vierge" data-action="projet-vierge"><i></i><b>Projet vierge</b><span>Tu ajoutes toi-même phases et tâches.</span><small>Aucune tâche</small></button></li>${MODELES.map(carte).join('')}</ul>`, '<button class="btn" value="annuler">Annuler</button>');
  }
  function modaleModele(idModele) {
    const m = MODELES.find((x) => x.id === idModele);
    if (!m) return;
    const semaines = Math.max(1, Math.round(R.planModele(m).total / 5));
    const corps = `<div class="grille-champs">
      <p class="aide large">${esc(m.phrase)} Durée type : environ ${pluriel(semaines, 'semaine')} en jours ouvrés.</p>
      <label class="champ large">Nom du projet<input name="nom" required maxlength="80" value="${esc(m.nom)}"></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Dater le projet</legend><div class="segments" role="radiogroup">
        <label class="segment-radio"><input type="radio" name="sens" value="debut" checked><span>Depuis la date de début</span></label>
        <label class="segment-radio"><input type="radio" name="sens" value="fin"><span>À rebours depuis la date cible</span></label></div></fieldset>
      <label class="champ">Date<input type="date" name="date" required value="${R.ajout(auj(), 7)}"></label>
      <label class="champ">Responsable<select name="responsable">${options(E.personnes.map((x) => [x.id, x.nom]), '', 'Personne')}</select></label>
      <details class="large apercu-modele"><summary>Voir les phases et les jalons</summary><ol>${m.phases.map((ph, i) => `<li><b>${esc(ph)}</b> : ${m.taches.filter((t) => t[0] === i).map((t) => (t[2] === 0 ? `<em>◆ ${esc(t[1])}</em>` : esc(t[1]))).join(', ')}</li>`).join('')}</ol></details>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale(`Modèle « ${esc(m.nom)} »`, corps, '<button class="btn primaire" value="ok">Créer le projet</button><button class="btn" type="button" data-action="nouveau-projet">Autre modèle</button>', (f) => {
      const nom = String(f.get('nom') || '').trim(), d = String(f.get('date') || '');
      if (!nom) return 'Donne un nom au projet.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return 'Choisis une date.';
      retenir();
      const p = R.instancierModele(E, m, { nom, date: d, sens: f.get('sens') === 'fin' ? 'fin' : 'debut', responsable: String(f.get('responsable') || ''), couleurs: B.couleurs }, auj(), undefined, ms());
      affichage.projet = p.id; affichage.gantt = p.id; garderAffichage();
      sauver(); changerVue('gantt');
      toast(`« ${p.nom} » créé : ${pluriel(R.tachesDuProjet(E, p.id).length, 'tâche')} du ${fmt(p.debut)} au ${fmt(p.fin)}.`, { libelle: 'Annuler', faire: annuler });
    });
  }

  // Fiche d'un projet : création ou modification. Les phases se gèrent ligne par ligne (une phase vidée est retirée ;
  // ses tâches passent « Sans phase »).
  function modaleProjet(id) {
    const p = id ? projet(id) : null;
    const v = p || { nom: '', couleur: B.couleurs[E.projets.length % B.couleurs.length].id, etat: 'actif', responsable: '', debut: auj(), fin: '', description: '', phases: [], lots: [], budget: null, moInterne: false };
    const lignePhase = (ph = { id: '', nom: '' }) => `<li class="sans-case"><input name="phase-nom" value="${esc(ph.nom)}" maxlength="60" placeholder="Nom de la phase" aria-label="Nom de la phase"><input type="hidden" name="phase-id" value="${esc(ph.id)}"><button type="button" class="btn-icone petit" data-local="phase-suppr" aria-label="Retirer cette phase">${ICONES.suppr}</button></li>`;
    const ligneLot = (l = { id: '', nom: '', responsable: '' }) => `<li class="sans-case ligne-lot-edit"><input name="lot-nom" value="${esc(l.nom)}" maxlength="60" placeholder="Nom du lot" aria-label="Nom du lot"><select name="lot-resp" aria-label="Responsable du lot">${options(E.personnes.map((x) => [x.id, x.nom]), l.responsable, 'Responsable…')}</select><input type="hidden" name="lot-id" value="${esc(l.id)}"><button type="button" class="btn-icone petit" data-local="lot-suppr" aria-label="Retirer ce lot">${ICONES.suppr}</button></li>`;
    const corps = `<div class="grille-champs">
      <label class="champ large">Nom du projet<input name="nom" required maxlength="80" value="${esc(v.nom)}" placeholder="Par exemple « Salon de printemps »"></label>
      <label class="champ">État<select name="etat">${options(B.etatsProjet.map((x) => [x.id, x.nom]), v.etat)}</select></label>
      <label class="champ">Responsable<select name="responsable">${options(E.personnes.map((x) => [x.id, x.nom]), v.responsable, 'Personne')}</select></label>
      <label class="champ">Début<input type="date" name="debut" value="${v.debut}"></label>
      <label class="champ">Date cible de fin<input type="date" name="fin" value="${v.fin}"></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Couleur</legend>${pastillesCouleurs('couleur', v.couleur)}</fieldset>
      <label class="champ large">Description<textarea name="description" rows="3" maxlength="2000">${esc(v.description)}</textarea></label>
      <div class="large"><h3 class="sous-titre">Phases <small class="aide" style="font-weight:400">(facultatives : étapes du projet, dans l'ordre)</small></h3><ul class="liste-edit" id="phases">${v.phases.map(lignePhase).join('')}</ul><button type="button" class="btn petit" data-local="phase-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une phase</button></div>
      <div class="large"><h3 class="sous-titre">Lots <small class="aide" style="font-weight:400">(facultatifs : parts du travail confiées à un responsable, visibles dans l'organigramme et le budget)</small></h3><ul class="liste-edit" id="lots">${v.lots.map(ligneLot).join('')}</ul><button type="button" class="btn petit" data-local="lot-ajout" style="margin-top:8px">${ICONES.plus}Ajouter un lot</button></div>
      <label class="champ">Enveloppe budgétaire (€ HT, facultative)<input name="budget" inputmode="decimal" value="${v.budget == null ? '' : String(v.budget).replace('.', ',')}" placeholder="Par exemple 25 000"></label>
      <label class="case" style="align-self:end"><input type="checkbox" name="mo" value="1" ${v.moInterne ? 'checked' : ''}> Compter la main-d'œuvre interne (charge × coût horaire)</label>
      <label class="case"><input type="checkbox" name="ouvres" value="1" ${v.ouvres !== false ? 'checked' : ''}> Planning en jours ouvrés (week-ends et jours fériés exclus des durées)</label>
      <label class="case"><input type="checkbox" name="recalage" value="1" ${v.recalageAuto !== false ? 'checked' : ''}> Décaler automatiquement les tâches qui suivent quand une tâche glisse</label>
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
      const respLots = f.getAll('lot-resp').map(String), idsLots = f.getAll('lot-id').map(String);
      const lots = f.getAll('lot-nom').map((n, i) => { const ancien = v.lots.find((l) => l.id === idsLots[i]); return { id: idsLots[i] || R.nouvelId(), nom: String(n).trim().slice(0, 60), responsable: respLots[i] || '', couleur: ancien?.couleur || B.couleurs[(i + 1) % B.couleurs.length].id }; }).filter((l) => l.nom);
      const budgetTxt = String(f.get('budget') || '').replace(/\s/g, '');
      const budget = budgetTxt ? R.nombre(budgetTxt, 0, 1e9) : null;
      if (budgetTxt && budget === null) return 'L\'enveloppe budgétaire est un montant (par exemple 25000).';
      retenir();
      const t = ms();
      const champs = { nom: nom.slice(0, 80), etat: String(f.get('etat')), responsable: String(f.get('responsable') || ''), debut, fin, couleur: String(f.get('couleur') || v.couleur), description: String(f.get('description') || '').trim().slice(0, 2000), phases, lots, budget, moInterne: f.get('mo') === '1', ouvres: f.get('ouvres') === '1', recalageAuto: f.get('recalage') === '1', maj: t };
      if (p) {
        Object.assign(p, champs);
        const gardees = new Set(phases.map((ph) => ph.id));
        const lotsGardes = new Set(lots.map((l) => l.id));
        E.taches.forEach((x) => { if (x.projet === p.id && x.phase && !gardees.has(x.phase)) { x.phase = ''; x.maj = t; } if (x.projet === p.id && x.lot && !lotsGardes.has(x.lot)) { x.lot = ''; x.maj = t; } });
        E.postes.forEach((x) => { if (x.projet === p.id && ((x.phase && !gardees.has(x.phase)) || (x.lot && !lotsGardes.has(x.lot)))) { if (!gardees.has(x.phase)) x.phase = ''; if (!lotsGardes.has(x.lot)) x.lot = ''; x.maj = t; } });
        p.membres.forEach((m) => { if (m.lot && !lotsGardes.has(m.lot)) m.lot = ''; });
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
      if (b.dataset.local === 'phase-suppr' || b.dataset.local === 'lot-suppr') b.closest('li').remove();
      if (b.dataset.local === 'lot-ajout') { const ulL = $('#lots'); ulL.insertAdjacentHTML('beforeend', ligneLot()); ulL.lastElementChild.querySelector('input').focus(); }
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
    const v = t || { lot: parent?.lot || defauts.lot || '', titre: '', projet: pid, phase: parent?.phase || defauts.phase || '', statut: defauts.statut || R.statutOuvert(E), priorite: 'normale', responsable: parent?.responsable || defauts.responsable || '', debut: '', echeance: defauts.echeance || '', charge: null, jalon: false, etiquettes: [], checklist: [], note: '' };
    const phasesDe = (p) => (projet(p)?.phases || []).map((ph) => [ph.id, ph.nom]);
    const lotsDe = (p) => (projet(p)?.lots || []).map((l) => [l.id, l.nom]);
    const ligneCl = (c = { id: '', texte: '', fait: false }) => `<li><input type="checkbox" name="cl-fait" value="1" ${c.fait ? 'checked' : ''} aria-label="Point fait"><input name="cl-texte" value="${esc(c.texte)}" maxlength="200" placeholder="Point à vérifier" aria-label="Point de la check-list"><input type="hidden" name="cl-id" value="${esc(c.id)}"><button type="button" class="btn-icone petit" data-local="cl-suppr" aria-label="Retirer ce point">${ICONES.suppr}</button></li>`;
    const st = t && !t.parent ? R.sousTaches(E, t.id) : [];
    const tachesProjet = (pj) => R.tachesDuProjet(E, pj).filter((x) => !t || x.id !== t.id).sort(triChrono);
    const ligneDep = (d = { id: '', type: 'FD', decalage: 0 }, pj = v.projet) => `<li class="ligne-dep"><select name="dep-id" aria-label="Tâche à terminer avant">${options(tachesProjet(pj).map((x) => [x.id, x.titre]), d.id, 'Choisir une tâche')}</select><select name="dep-type" aria-label="Type de lien">${options(R.TYPES_LIEN.map((x) => [x, `${x} · ${G.NOMS_TYPES[x]}`]), d.type)}</select><input name="dep-decalage" type="number" min="-365" max="365" step="1" value="${d.decalage}" aria-label="Décalage en jours" title="Décalage en jours (négatif : chevauchement)"><button type="button" class="btn-icone petit" data-local="dep-suppr" aria-label="Retirer ce lien">${ICONES.suppr}</button></li>`;
    const succ = t ? R.successeurs(E, t.id) : [];
    const listeProjets = (t && projet(t.projet)?.archive ? [...actifs, projet(t.projet)] : actifs).map((p) => [p.id, p.nom]);
    const corps = `<div class="grille-champs">
      ${parent ? `<p class="large aide">Sous-tâche de <b>${esc(parent.titre)}</b>.</p>` : ''}
      <label class="champ large">Titre<input name="titre" required maxlength="160" value="${esc(v.titre)}" placeholder="Ce qu'il faut faire"></label>
      ${parent ? `<input type="hidden" name="projet" value="${v.projet}"><input type="hidden" name="phase" value="${esc(v.phase)}"><input type="hidden" name="lot" value="${esc(v.lot || '')}">` : `
      <label class="champ" id="bloc-lot" ${lotsDe(v.projet).length ? '' : 'hidden'}>Lot<select name="lot" id="champ-lot">${options(lotsDe(v.projet), v.lot || '', 'Aucun lot')}</select></label>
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
      <div class="large"><h3 class="sous-titre">Tâches à terminer avant <small class="aide" style="font-weight:400">(liens du Gantt ; FD : commence après la fin de l'autre)</small></h3><ul class="liste-edit" id="deps">${(v.dependances || []).map((d) => ligneDep(d)).join('')}</ul><button type="button" class="btn petit" data-local="dep-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une tâche précédente</button>${succ.length ? `<p class="aide" style="margin-top:8px">Tâches qui attendent celle-ci : ${succ.map((x) => `<b>${esc(x.titre)}</b>`).join(', ')}.</p>` : ''}</div>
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
      const pjCible = String(f.get('projet'));
      const depIds = f.getAll('dep-id').map(String), depTypes = f.getAll('dep-type').map(String), depDec = f.getAll('dep-decalage').map(Number);
      const dependances = [];
      depIds.forEach((x, i) => { const pr = tache(x); if (pr && pr.projet === pjCible && !dependances.some((d) => d.id === x)) dependances.push({ id: x, type: R.TYPES_LIEN.includes(depTypes[i]) ? depTypes[i] : 'FD', decalage: Math.max(-365, Math.min(365, Math.round(depDec[i] || 0))) }); });
      if (t) { const b = dependances.find((d) => R.creeBoucle(E, d.id, t.id)); if (b) return `Lien impossible : « ${tache(b.id).titre} » attend déjà cette tâche (boucle).`; }
      retenir();
      if (nouvelle && R.ajouterNom(E.etiquettes, nouvelle)) E.majReglages = ms();
      const etiquettes = [...new Set([...f.getAll('etiquette').map(String), ...(nouvelle ? [E.etiquettes.find((x) => R.cleNom(x) === R.cleNom(nouvelle))] : [])])].filter(Boolean);
      const textes = f.getAll('cl-texte').map(String); const idsCl = f.getAll('cl-id').map(String);
      const faits = [...modale().querySelectorAll('#checklist input[name="cl-fait"]')].map((c) => c.checked);
      const checklist = textes.map((x, i) => ({ id: idsCl[i] || R.nouvelId(), texte: x.trim().slice(0, 200), fait: faits[i] })).filter((c) => c.texte);
      const champs = { dependances, titre: titre.slice(0, 160), projet: String(f.get('projet')), phase: String(f.get('phase') || ''), lot: String(f.get('lot') || ''), responsable: String(f.get('responsable') || ''), debut, echeance, priorite: String(f.get('priorite')), charge: R.nombre(charge, 0, 10000), jalon: f.get('jalon') === '1', etiquettes, checklist, note: String(f.get('note') || '').trim().slice(0, 4000) };
      const statut = String(f.get('statut'));
      const m = ms();
      let cible = t;
      if (t) {
        const changeProjet = champs.projet !== t.projet;
        Object.assign(t, champs, { maj: m });
        R.changerStatut(E, t, statut, auj(), m);
        // Les sous-tâches suivent leur parent quand il change de projet ou de phase.
        R.sousTaches(E, t.id).forEach((x) => { if (x.projet !== t.projet || x.phase !== t.phase || x.lot !== t.lot) { x.projet = t.projet; x.phase = t.phase; x.lot = t.lot; x.maj = m; } });
        if (changeProjet) { R.nettoyerDependances(E, m); toast(`Tâche déplacée dans « ${projet(t.projet).nom} ».`); }
      } else {
        cible = R.nouvelleTache(E, { ...champs, parent: parent?.id || '', statut }, auj(), m);
        cible.dependances = dependances;
        R.changerStatut(E, cible, statut, auj(), m);
      }
      const bouges = projet(cible.projet)?.recalageAuto ? R.recaler(E, cible.projet, undefined, m) : [];
      sauver(); rendre();
      const suite = bouges.length ? ` ${pluriel(bouges.length, 'tâche décalée', 'tâches décalées')} pour respecter les liens.` : '';
      if (!t) toast(`« ${cible.titre} » ajoutée.${suite}`, { libelle: 'Annuler', faire: annuler });
      else if (suite) toast(`Tâche enregistrée.${suite}`, { libelle: 'Annuler', faire: annuler });
      return cible;
    };
    ouvrirModale(t ? (t.parent ? 'Sous-tâche' : 'Tâche') : (parent ? 'Nouvelle sous-tâche' : 'Nouvelle tâche'), corps, pied, (f) => { const r = valider(f); return typeof r === 'string' ? r : undefined; });
    const form = modale().querySelector('form');
    $('#champ-projet')?.addEventListener('change', (e) => { $('#deps').innerHTML = ''; $('#champ-phase').innerHTML = options(phasesDe(e.target.value), '', 'Sans phase'); $('#champ-lot').innerHTML = options(lotsDe(e.target.value), '', 'Aucun lot'); $('#bloc-lot').hidden = !lotsDe(e.target.value).length; });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-local]');
      if (!b) return;
      const ul = $('#checklist');
      if (b.dataset.local === 'cl-ajout') { ul.insertAdjacentHTML('beforeend', ligneCl()); ul.lastElementChild.querySelector('input[name="cl-texte"]').focus(); }
      if (b.dataset.local === 'cl-suppr') b.closest('li').remove();
      if (b.dataset.local === 'dep-ajout') { $('#deps').insertAdjacentHTML('beforeend', ligneDep(undefined, form.elements.projet.value)); $('#deps').lastElementChild.querySelector('select').focus(); }
      if (b.dataset.local === 'dep-suppr') b.closest('li').remove();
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
  const ligneAbsence = (a = { debut: '', fin: '', motif: '' }) => `<li class="ligne-absence"><input type="date" name="abs-debut" value="${a.debut}" aria-label="Du"><input type="date" name="abs-fin" value="${a.fin}" aria-label="Au"><input name="abs-motif" value="${esc(a.motif)}" maxlength="60" placeholder="Motif" aria-label="Motif"><button type="button" class="btn-icone petit" data-local="ligne-suppr" aria-label="Retirer cette absence">${ICONES.suppr}</button></li>`;
  function modalePersonne(id) {
    const existe = personne(id);
    if (id && !existe) return;
    const p = existe || { nom: '', role: '', capacite: B.capaciteDefaut, cout: null, couleur: B.couleurs[E.personnes.length % B.couleurs.length].id, equipe: '', manager: '' };
    const ch = existe ? R.chargePersonne(E, id, { auj: auj() }) : null;
    const corps = `<div class="grille-champs">
      ${ch ? `<p class="large aide">${libelleCharge(ch)} de charge sur 4 semaines, tous projets · ${heures(ch.heures)} restantes${ch.retard ? ` · ${ch.retard} en retard` : ''}.</p>` : ''}
      <label class="champ large">Nom<input name="nom" required maxlength="60" value="${esc(p.nom)}"></label>
      <label class="champ large">Rôle<input name="role" maxlength="60" value="${esc(p.role)}" list="roles"><datalist id="roles">${B.roles.map((r) => `<option value="${esc(r)}">`).join('')}</datalist></label>
      <label class="champ">Capacité (heures par semaine)<input name="capacite" inputmode="decimal" value="${p.capacite}"></label>
      <div class="large"><h3 class="sous-titre">Absences <small class="aide" style="font-weight:400">(congés, formation : retirées de la capacité dans la charge)</small></h3><ul class="liste-edit" id="absences">${(p.absences || []).map(ligneAbsence).join('')}</ul><button type="button" class="btn petit" data-local="abs-ajout" style="margin-top:8px">${ICONES.plus}Ajouter une absence</button></div>
      <label class="champ">Coût horaire (€, facultatif)<input name="cout" inputmode="decimal" value="${p.cout ?? ''}"></label>
      <label class="champ">Équipe<select name="equipe">${options(E.equipes.map((q) => [q.id, q.nom]), p.equipe, 'Aucune')}</select></label>
      <label class="champ">Rattachement (rend compte à)<select name="manager">${options(E.personnes.filter((x) => x.id !== id).map((x) => [x.id, x.nom]), p.manager, 'Personne')}</select></label>
      <fieldset class="champ large" style="border:0;padding:0;margin:0"><legend>Couleur</legend>${pastillesCouleurs('couleur', p.couleur)}</fieldset>
      <p class="erreur large" role="alert"></p></div>`;
    ouvrirModale(existe ? 'Personne de l\'équipe' : 'Nouvelle personne', corps, `<button class="btn primaire" value="ok">${existe ? 'Enregistrer' : 'Ajouter'}</button><button class="btn" value="annuler">Annuler</button>`, (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom.';
      const cap = R.nombre(f.get('capacite'), 0, 80);
      if (cap === null) return 'La capacité est un nombre d\'heures par semaine (0 à 80).';
      const cout = String(f.get('cout') || '').trim();
      if (cout && R.nombre(cout) === null) return 'Le coût horaire est un nombre.';
      const manager = String(f.get('manager') || '');
      if (existe && manager && boucleManager(id, manager)) return `${personne(manager).nom} rend déjà compte à ${p.nom} : ce rattachement créerait une boucle.`;
      retenir();
      const deb = f.getAll('abs-debut').map(String), fin = f.getAll('abs-fin').map(String), mot = f.getAll('abs-motif').map(String);
      const absences = deb.map((d, i) => ({ debut: d || fin[i], fin: fin[i] && fin[i] >= (d || fin[i]) ? fin[i] : d || fin[i], motif: mot[i].trim().slice(0, 60) })).filter((a) => a.debut);
      const champs = { absences, nom: nom.slice(0, 60), role: String(f.get('role') || '').trim().slice(0, 60), capacite: cap, cout: cout ? R.nombre(cout, 0, 10000) : null, couleur: String(f.get('couleur') || p.couleur), equipe: String(f.get('equipe') || ''), manager, maj: ms() };
      if (existe) Object.assign(existe, champs); else E.personnes.push(R.normaliserPersonne(champs, E.personnes.length, B.couleurs, B.capaciteDefaut));
      sauver(); rendre(); toast(existe ? 'Fiche enregistrée.' : `${champs.nom} ajouté à l'équipe.`, { libelle: 'Annuler', faire: annuler });
    });
    brancherListes(modale().querySelector('form'), { 'abs-ajout': ['#absences', () => ligneAbsence()] });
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
        <section class="groupe"><h3>Profil</h3><p><button type="button" class="btn petit" data-action="voir-reglages">Colonnes, étiquettes et catégories (Réglages)</button></p><label class="champ">Prénom<input name="prenom" maxlength="40" value="${esc(E.prenom)}"></label></section>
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
        ['projets', 'taches', 'personnes', 'equipes', 'postes', 'depenses'].forEach((c) => E[c].forEach((x) => { x.maj = t; }));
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
      ['rose', 'Tes projets et les modèles', '<b>Nouveau projet</b> propose 8&nbsp;modèles prêts (événement, chantier, lancement de produit, déménagement, projet associatif, projet client, site web, recrutement)&nbsp;: phases, tâches liées, jalons, postes de budget, risques types et réunion de lancement, datés depuis ton début ou à rebours depuis ta date cible. L\'onglet <b>Projets</b> montre l\'avancement, les retards et le prochain jalon de chacun.'],
      ['beurre', 'Phases, tâches et sous-tâches', 'Chaque tâche a un responsable, des dates, une charge en heures, une priorité, des étiquettes et une check-list. Une tâche peut avoir des sous-tâches (un niveau)&nbsp;: elle avance avec elles. Un <b>jalon</b> est une date clé sans charge.'],
      ['ciel', 'Liste, Kanban, Mes tâches', '<b>Liste</b>&nbsp;: par projet et par phase, avec filtres et ajout rapide (un titre puis Entrée). <b>Kanban</b>&nbsp;: glisse une carte d\'un statut à l\'autre. <b>Mes tâches</b>&nbsp;: en retard, aujourd\'hui, 7&nbsp;prochains jours, par personne. Le bouton <b>⋯</b>, le clic droit ou l\'appui long ouvrent la roue d\'actions&nbsp;; Ctrl+K cherche partout.'],
      ['sable', 'Gantt', 'Glisse une barre pour la déplacer, tire son bord pour l\'allonger, tire le rond vers une autre barre pour les lier. Chemin critique en rouge, jours fériés exclus, ligne de base pour mesurer les écarts, export PDF. Quand une tâche glisse, les suivantes sont <b>décalées automatiquement</b>&nbsp;; tu peux couper ce recalage dans la fiche du projet.'],
      ['rose', 'Calendrier', 'Vue mois (tâches à leur échéance) ou semaine (tâches en cours chaque jour), avec jalons, réunions et absences. Glisse un élément sur un autre jour pour changer sa date&nbsp;: la tâche garde sa durée.'],
      ['ciel', 'Équipe et charge', '<b>Équipe</b> dessine l\'organigramme du projet et de l\'organisation (glisser pour rattacher, export PDF). Le sous-onglet <b>Charge</b> répartit les heures restantes sur les semaines de chacun, absences déduites, et signale les surcharges.'],
      ['beurre', 'Budget', 'Décris le prévu en postes, puis saisis les dépenses <b>engagées</b> (commande, devis signé), <b>facturées</b> et <b>payées</b>&nbsp;: écart par poste, catégorie, phase ou lot, courbe de consommation, alertes de dépassement, export CSV et PDF.'],
      ['sable', 'Pilotage', '<b>Tableau de bord</b> du portefeuille ou d\'un projet (avancement, retard, budget prévu, engagé et réel, risques, charge, prochains jalons), <b>Risques</b> (probabilité × impact, matrice) et <b>Réunions</b> (ordre du jour, décisions, actions qui deviennent des tâches).'],
      ['rose', 'Tes appareils', 'Tes données te suivent sur tous tes appareils&nbsp;; si deux appareils modifient en même temps, les changements sont fusionnés élément par élément (le plus récent l\'emporte). Sauvegarde JSON et export CSV dans <b>Compte et sauvegarde</b>.'],
    ];
    const corps = `
      <p>Ton gestionnaire rassemble tous tes projets, du planning au budget. Il calcule l'avancement, repère les retards et les surcharges et montre à chacun ce qu'il a à faire. Ton rôle&nbsp;: découper le travail, le confier et cocher ce qui est fait.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé&nbsp;: tu les retrouves sur tous tes appareils.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiere = auto && !E.projets.length;
    const pied = premiere
      ? '<button class="btn primaire" value="nouveau">Créer mon premier projet</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'nouveau') setTimeout(() => modaleChoixModele(), 0); });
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
      case 'nouveau-projet': modaleChoixModele(); break;
      case 'projet-vierge': modaleProjet(null); break;
      case 'modele-choisir': modaleModele(id); break;
      case 'nouvelle-tache': modaleTache(null, vue === 'gantt' && projetGantt() ? { projet: projetGantt().id } : {}); break;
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
      // Équipe et organigramme
      case 'voir-equipe': affichage.org = id; garderAffichage(); orgVue.auto = true; changerVue('equipe'); break;
      case 'org-mode': affichage.orgMode = el.dataset.valeur; orgVue.auto = true; garderAffichage(); rendre(); break;
      case 'org-style': affichage.orgStyle = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'org-zoom': zoomerOrg(Number(el.dataset.valeur)); break;
      case 'org-ajuster': ajusterOrg(); break;
      case 'org-voir': { const portee = porteeOrg(); if (portee === 'organisation') modalePersonne(id); else modaleMembre(portee, id); break; }
      case 'org-voir-lot': { const p = E.projets.find((x) => x.lots.some((l) => l.id === id)); if (p) modaleLot(p.id, id); break; }
      case 'org-voir-equipe': modaleEquipe(id); break;
      case 'org-membre': if (porteeOrg() !== 'organisation') modaleMembre(porteeOrg()); break;
      case 'org-lot': if (porteeOrg() !== 'organisation') modaleLot(porteeOrg()); break;
      case 'org-equipe': modaleEquipe(null); break;
      case 'org-personne': modalePersonne(null); break;
      case 'org-pdf': modaleExportPdf('Organigramme en PDF', 'Un fichier prêt à imprimer ou à envoyer : la disposition qui donne le plus grand texte sur la page est choisie automatiquement, les lots en panneaux.', exporterPdfOrg); break;
      case 'org-retirer': { const portee = porteeOrg(); const pers = personne(id); if (!pers || portee === 'organisation') break; retenir(); R.retirerMembre(E, portee, id, ms()); modale().close(); sauver(); rendre(); toast(`${pers.nom} retiré du projet (sauf s'il reste responsable d'une tâche ou d'un lot).`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'lot-suppr': supprimerLot(id); break;
      case 'equipe-suppr': { const q = E.equipes.find((x) => x.id === id); if (!q || !confirm(`Supprimer l'équipe « ${q.nom} » ? Ses membres restent, sans équipe.`)) break; retenir(); const m = ms(); E.equipes = E.equipes.filter((x) => x.id !== id); E.supprimes[id] = m; E.personnes.forEach((x) => { if (x.equipe === id) { x.equipe = ''; x.maj = m; } }); modale().close(); sauver(); rendre(); toast(`Équipe « ${q.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler }); break; }
      // Budget
      case 'budget-voir': affichage.budget = id; garderAffichage(); changerVue('budget'); break;
      case 'budget-vue': affichage.budgetVue = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'budget-filtre': affichage.depFiltre = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'budget-poste': { const p = projetBudget(); if (p) modalePoste(p.id); break; }
      case 'budget-voir-poste': { const x = E.postes.find((y) => y.id === id); if (x) modalePoste(x.projet, x.id); break; }
      case 'budget-depense': modaleDepense(null, { poste: el.dataset.poste || '', projet: el.dataset.poste ? E.postes.find((y) => y.id === el.dataset.poste)?.projet : '' }); break;
      case 'budget-voir-depense': modaleDepense(id); break;
      case 'budget-csv': { const p = projetBudget(); telecharger('\ufeff' + R.versCsvBudget(E, p ? p.id : ''), 'text/csv;charset=utf-8', `budget-${p ? slug(p.nom) : 'projets'}-${auj()}.csv`); break; }
      case 'budget-pdf': if (projetBudget()) modaleExportPdf('Rapport budgétaire en PDF', 'Synthèse, tableau des postes (prévu, engagé, réel, écart), courbe de consommation et alertes.', exporterPdfBudget); break;
      case 'depense-avancer': { const d = E.depenses.find((x) => x.id === id); if (!d) break; retenir(); if (d.statut === 'engagee') { d.statut = 'facturee'; d.dateFacture = d.dateFacture || auj(); } else if (d.statut === 'facturee') d.statut = 'payee'; d.maj = ms(); sauver(); rendre(); toast(`« ${d.libelle} » : ${statutDep(d.statut).nom.toLowerCase()}.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'depense-suppr': { const d = E.depenses.find((x) => x.id === id); if (!d || !confirm(`Supprimer « ${d.libelle} » (${eur(d.montant)}) ?`)) break; retenir(); E.depenses = E.depenses.filter((x) => x.id !== id); E.supprimes[id] = ms(); modale().close(); sauver(); rendre(); toast('Dépense supprimée.', { libelle: 'Annuler', faire: annuler }); break; }
      case 'poste-suppr': { const x = E.postes.find((y) => y.id === id); if (!x) break; const n = E.depenses.filter((d) => d.poste === id).length; if (!confirm(`Supprimer le poste « ${x.nom} » ?${n ? ` Ses ${pluriel(n, 'dépense')} passeront « hors poste ».` : ''}`)) break; retenir(); const m = ms(); E.postes = E.postes.filter((y) => y.id !== id); E.supprimes[id] = m; E.depenses.forEach((d) => { if (d.poste === id) { d.poste = ''; d.maj = m; } }); modale().close(); sauver(); rendre(); toast('Poste supprimé.', { libelle: 'Annuler', faire: annuler }); break; }
      case 'categorie-suppr': { const n = E.categoriesBudget[i]; retenir(); E.categoriesBudget.splice(i, 1); E.majReglages = ms(); const m = ms(); E.postes.forEach((x) => { if (x.categorie === n) { x.categorie = ''; x.maj = m; } }); sauver(); rendre(); toast(`Catégorie « ${n} » retirée.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'gantt-voir': affichage.gantt = id; garderAffichage(); if (vue === 'gantt') rendre(); else changerVue('gantt'); break;
      case 'gantt-zoom': affichage.ganttZoom = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'gantt-pdf': if (projetGantt()) modaleExportPdf('Gantt en PDF', 'Toute la durée du projet tient en largeur ; les tâches se suivent sur plusieurs pages si besoin. Chemin critique, liens et ligne de base compris.', exporterPdfGantt); break;
      case 'gantt-recaler': { const p = projetGantt(); if (!p) break; retenir(); const b = R.recaler(E, p.id, undefined, ms()); sauver(); rendre(); toast(`${pluriel(b.length, 'tâche décalée', 'tâches décalées')} à la première date permise par ses liens.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'gantt-base': { const p = projetGantt(); if (!p) break; if (p.ligneBase && !confirm(`Remplacer la ligne de base du ${fmt(p.ligneBase.le)} par le planning actuel ? Les écarts repartiront de zéro.`)) break; retenir(); const n = R.poserLigneBase(E, p.id, auj(), ms()); affichage.ganttBase = true; garderAffichage(); sauver(); rendre(); toast(`Ligne de base posée : ${pluriel(n, 'tâche')} photographiée${n > 1 ? 's' : ''}. Les retards se mesureront à partir de ce planning.`, { libelle: 'Annuler', faire: annuler }); break; }
      case 'equipe-vue': affichage.equipeVue = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'charge-semaines': affichage.chargeSemaines = Number(el.dataset.valeur); garderAffichage(); rendre(); break;
      case 'charge-decal': affichage.chargeDecal = Number(el.dataset.valeur) ? (affichage.chargeDecal || 0) + Number(el.dataset.valeur) : 0; garderAffichage(); rendre(); break;
      case 'charge-cellule': modaleCellule(id, el.dataset.lundi); break;
      case 'charge-decaler': if (t) { retenir(); const m = ms(); R.decaler(t, 7, auj(), m); const b = projet(t.projet)?.recalageAuto ? R.recaler(E, t.projet, undefined, m) : []; modale().close(); sauver(); rendre(); toast(`« ${t.titre} » décalée d'une semaine${b.length ? ` ; ${pluriel(b.length, 'tâche suivante décalée', 'tâches suivantes décalées')}` : ''}.`, { libelle: 'Annuler', faire: annuler }); } break;
      case 'cal-mode': affichage.calMode = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'cal-aujourdhui': affichage.calDate = ''; garderAffichage(); rendre(); break;
      case 'cal-pas': { const d = R.versDate(affichage.calDate || auj()); const n = Number(el.dataset.valeur); if (affichage.calMode === 'semaine') d.setDate(d.getDate() + 7 * n); else { d.setDate(1); d.setMonth(d.getMonth() + n); } affichage.calDate = R.iso(d); garderAffichage(); rendre(); break; }
      case 'cal-jour': affichage.calMode = 'semaine'; affichage.calDate = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'cal-voir': { const ty = el.dataset.type; if (ty === 'reunion') modaleReunion(id); else if (ty === 'absence') modalePersonne(id); else if (tache(id)) modaleTache(id); break; }
      case 'pilotage-choisir': affichage.pilotageProjet = id; garderAffichage(); rendre(); window.scrollTo({ top: 0 }); break;
      case 'voir-charge': affichage.equipeVue = 'charge'; affichage.chargeProjet = vue === 'pilotage' ? (projetPilotage()?.id || '') : ''; garderAffichage(); changerVue('equipe'); break;
      case 'voir-retard': affichage.projet = id || 'tous'; affichage.echeance = 'retard'; garderAffichage(); changerVue('liste'); break;
      case 'pilotage-vue': affichage.pilotage = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'risque-nouveau': modaleRisque(null); break;
      case 'risque-voir': modaleRisque(id); break;
      case 'risque-case': affichage.risqueCase = el.dataset.valeur; garderAffichage(); rendre(); break;
      case 'risque-suppr': { const r = E.risques.find((x) => x.id === id); if (!r || !confirm(`Supprimer le risque « ${r.titre} » ? Les tâches déjà créées restent.`)) break; retenir(); E.risques = E.risques.filter((x) => x.id !== id); E.supprimes[id] = ms(); modale().close(); sauver(); rendre(); toast('Risque supprimé.', { libelle: 'Annuler', faire: annuler }); break; }
      case 'reunion-nouvelle': modaleReunion(null); break;
      case 'reunion-voir': modaleReunion(id); break;
      case 'reunion-suppr': { const r = E.reunions.find((x) => x.id === id); if (!r || !confirm(`Supprimer la réunion « ${r.titre} » ? Les tâches déjà créées restent.`)) break; retenir(); E.reunions = E.reunions.filter((x) => x.id !== id); E.supprimes[id] = ms(); modale().close(); sauver(); rendre(); toast('Réunion supprimée.', { libelle: 'Annuler', faire: annuler }); break; }
      case 'reunion-copier': { const r = E.reunions.find((x) => x.id === id); if (!r) break; const txt = R.texteCompteRendu(E, r, { fmt: fmtLong }); (navigator.clipboard?.writeText(txt) || Promise.reject()).then(() => toast('Compte rendu copié : colle-le dans un e-mail.'), () => { telecharger(txt, 'text/plain;charset=utf-8', `compte-rendu-${r.date}.txt`); }); break; }
      case 'voir-reglages': if (modale().open) modale().close(); changerVue('reglages'); break;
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
      case 'org-portee': affichage.org = el.value; orgVue.auto = true; break;
      case 'budget-projet': affichage.budget = el.value; break;
      case 'gantt-projet': affichage.gantt = el.value; break;
      case 'charge-projet': affichage.chargeProjet = el.value; break;
      case 'pilotage-projet': affichage.pilotageProjet = el.value; affichage.risqueCase = ''; break;
      case 'risques-clos': affichage.risquesClos = el.checked; break;
      case 'gantt-opt': affichage[el.dataset.cle] = el.checked; break;
      case 'cal-personne': affichage.calPersonne = el.value; break;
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
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('div[role="button"][data-action]')) { e.preventDefault(); gerer(e.target); return; }
    if (!E || !$('#vue')) return;
    const saisie = e.target.closest('input,textarea,select,[contenteditable]');
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !saisie)) { e.preventDefault(); if (!modale().open) modaleRecherche(); }
  });
  MQ_TEL.addEventListener('change', () => { if (E && $('#vue') && !modale().open) rendre(); });
  window.addEventListener('resize', () => { fermerRoue(); if (vue === 'equipe' && orgVue.auto) ajusterOrg(); });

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
