// Planificateur de voyage QME : itinéraire par étapes, nuits, transports, activités jour par jour,
// budget prévu et réel, dépenses partagées et qui doit quoi, bagages et documents à prévoir.
// Données synchronisées par clé de licence ou code d'accès. Aucune réservation ni plateforme connectée.
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.VYG;
  const API = '/api/templates';
  const PRODUIT = 'VYG';
  const CLE_CODE = 'qme-vyg-code';
  const CLE_CACHE = 'qme-vyg-cache';
  const CLE_DEMO = 'qme-vyg-demo';
  const CODE_DEMO = 'DEMO';
  const CLE_ACCUEIL = 'qme-vyg-ecran-accueil';

  // ---------- Outils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => R.nouvelId();
  const pluriel = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
  const stock = {
    lire(cle) { try { const v = localStorage.getItem(cle) ?? sessionStorage.getItem(cle); return v ? JSON.parse(v) : null; } catch { return null; } },
    ecrire(cle, v, session = false) { try { (session ? sessionStorage : localStorage).setItem(cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
    suppr(cle) { try { localStorage.removeItem(cle); sessionStorage.removeItem(cle); } catch { /* idem */ } },
  };
  const { ajout, versDate, euros } = R;
  const eur0 = (c) => `${String(Math.round(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €`;
  const auj = () => R.iso(new Date());
  const maintenant = () => new Date().toISOString();
  const fmt = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (s ? versDate(s).toLocaleDateString('fr-FR', o) : 'sans date');
  const dateLongue = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
  const dateCourte = (s) => fmt(s, { day: 'numeric', month: 'short' });
  const dateJour = (s) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const MQ_TEL = matchMedia('(max-width: 720px)');
  const estTel = () => MQ_TEL.matches;
  const nuitsTxt = (n) => pluriel(n, 'nuit');
  const libMode = (id) => R.libMode(B.modes, id);
  const poste = (id) => B.postes.find((p) => p.id === id) || B.postes.at(-1);
  const CLE_PLIS = 'qme-vyg-plis';
  // Version des données de démo : une démo gardée sur l'appareil dans une version plus ancienne est refaite.
  const DEMO_VERSION = 3;
  // Carte : Leaflet et tuiles OpenStreetMap (gratuites, sans clé, attribution obligatoire).
  const TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>';
  // Autocomplétion des adresses et des lieux, gratuite et sans clé : Géoplateforme IGN pour la France
  // (api-adresse.data.gouv.fr en secours), Photon (OpenStreetMap) pour l'étranger, Nominatim en dernier recours.
  const API_IGN = ['https://data.geopf.fr/geocodage/search', 'https://api-adresse.data.gouv.fr/search/'];
  const API_PHOTON = 'https://photon.komoot.io/api/';
  // Tracé routier : service d'itinéraire de la Géoplateforme IGN (gratuit, sans clé, France). Ailleurs : vol d'oiseau.
  const API_ITINERAIRE = 'https://data.geopf.fr/navigation/itineraire';
  const ATTRIBUTION_IGN = 'Itinéraires © <a href="https://geoservices.ign.fr/" target="_blank" rel="noopener">IGN Géoplateforme</a>';
  const CLE_ROUTES = 'voyage-routes-v1';
  const API_NOMINATIM = 'https://nominatim.openstreetmap.org/search';

  // ---------- État ----------
  let E = null;
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true };
  let vue = 'apercu';
  let ongletBudget = 'postes';
  let filtrePoste = '';
  let annulation = null;
  let CTRL = []; // contrôles du voyage (ce qui manque), recalculés à chaque rendu
  let carte = null; // carte Leaflet de l'itinéraire

  // ---------- Groupes pliables (jours, étapes, sections, listes) : état retenu sur l'appareil ----------
  const plis = new Set((() => { const v = stock.lire(CLE_PLIS); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-400) : []; })());
  const CHEVRON = '<svg class="chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const boutonPli = (cle, contenu, cls = '') => `<button type="button" class="pli-bouton ${cls}" data-action="deplier" data-cle="${esc(cle)}" aria-expanded="${!plis.has(cle)}">${contenu}${CHEVRON}</button>`;
  // Section pliable : tout l'en-tête est un bouton (un toucher suffit sur téléphone).
  const groupe = (cle, titre, corps, sousTitre = '', cls = '') => `<section class="pli ${cls}${plis.has(cle) ? ' ferme' : ''}" data-pli="${esc(cle)}"><h2 class="titre-section pli-tete">${boutonPli(cle, `<span class="pli-titre">${titre}${sousTitre ? ` <span>${sousTitre}</span>` : ''}</span>`)}</h2><div class="pli-corps">${corps}</div></section>`;
  function basculerPli(cle, ferme = !plis.has(cle)) {
    if (ferme) plis.add(cle); else plis.delete(cle);
    stock.ecrire(CLE_PLIS, [...plis]);
    document.querySelectorAll(`[data-pli="${CSS.escape(cle)}"]`).forEach((x) => {
      x.classList.toggle('ferme', ferme);
      x.querySelectorAll(`[data-cle="${CSS.escape(cle)}"]`).forEach((b) => b.setAttribute('aria-expanded', String(!ferme)));
    });
    if (!ferme && carte && cle === 'carte') setTimeout(() => { carte.invalidateSize(); cadrerCarte(); }, 60);
  }
  function toutPlier(ferme) {
    document.querySelectorAll('#vue [data-pli]').forEach((x) => { if (ferme) plis.add(x.dataset.pli); else plis.delete(x.dataset.pli); });
    stock.ecrire(CLE_PLIS, [...plis]);
    rendre();
  }

  // ---------- Code couleur : rouge (trajet ou hébergement non défini), orange (information à compléter), coche verte ----------
  const LIB_NIVEAU = { rouge: 'Trajet ou hébergement non défini', orange: 'Information à compléter', ok: 'Tout est complet' };
  const pastilleNiveau = (liste) => {
    const niv = R.pire(liste);
    const titre = liste.length ? liste.map((c) => c.texte).join(' · ') : LIB_NIVEAU.ok;
    return `<span class="niveau niv-${niv}" title="${esc(titre)}" role="img" aria-label="${esc(`${LIB_NIVEAU[niv]}${liste.length ? ` : ${titre}` : ''}`)}">${niv === 'ok' ? '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '!'}</span>`;
  };
  const compte = (liste, niv) => liste.filter((c) => c.niveau === niv).length;
  const ligneControle = (c) => `<li class="ctrl niv-${c.niveau}"><button type="button" class="lien-ligne" data-action="controle" data-i="${CTRL.indexOf(c)}">${pastilleNiveau([c])}<span><b>${esc(c.texte)}</b><small>${c.date ? dateJour(c.date) : 'Sans date'} · ${esc({ nuit: 'Hébergement', transport: 'Trajet', activite: 'Activité', etape: 'Étape' }[c.type])} · compléter →</small></span></button></li>`;
  // Résumé en tête de vue : coche verte, ou nombre de points rouges et orange avec la liste cliquable.
  function resumeControles(cle, compact = false) {
    if (!E.etapes.length && !E.nuits.length && !E.activites.length && !E.transports.length) return '';
    const r = compte(CTRL, 'rouge'), o = compte(CTRL, 'orange');
    if (!r && !o) return `<div class="controle-resume niv-ok">${pastilleNiveau([])}<div><b>Tout est complet</b><span>Trajets, hébergements, horaires, adresses et réservations : rien ne manque.</span></div></div>`;
    const titre = `${r ? `<span class="compte rouge">${r}</span> ${r > 1 ? 'points bloquants' : 'point bloquant'}` : ''}${r && o ? ' · ' : ''}${o ? `<span class="compte orange">${o}</span> ${o > 1 ? 'infos à compléter' : 'info à compléter'}` : ''}`;
    if (compact) return `<div class="controle-resume compact niv-${r ? 'rouge' : 'orange'}"><b>À compléter</b><span class="pli-titre"><span>${titre}</span></span><button class="btn petit" data-action="voir-controles">Voir la liste</button></div>`;
    const liste = CTRL.slice(0, 8);
    return groupe(`ctrl-${cle}`, `À compléter`, `<ul class="controles">${liste.map(ligneControle).join('')}</ul>${CTRL.length > liste.length ? `<button class="btn petit" data-action="voir-controles">Voir les ${CTRL.length} points</button>` : ''}<p class="aide">Rouge : trajet ou hébergement non défini. Orange : il manque une adresse, une heure, une réservation… Touche un point pour ouvrir le champ à compléter.</p>`, titre, `controle-resume niv-${r ? 'rouge' : 'orange'}`);
  }
  function majVolant() {
    const v = $('#volant');
    if (!v) return;
    const vide = !E.etapes.length && !E.nuits.length && !E.activites.length && !E.transports.length;
    const r = compte(CTRL, 'rouge'), o = compte(CTRL, 'orange');
    v.hidden = vide;
    v.className = `alertes-volantes niv-${r ? 'rouge' : o ? 'orange' : 'ok'}`;
    v.setAttribute('aria-label', r || o ? `À compléter : ${r} point(s) rouge(s), ${o} orange` : 'Tout est complet');
    v.innerHTML = r || o ? `${r ? `<span class="compte rouge">${r}</span>` : ''}${o ? `<span class="compte orange">${o}</span>` : ''}<b>À compléter</b>` : `${pastilleNiveau([])}<b>Complet</b>`;
  }
  function modaleControles() {
    const parDate = new Map();
    for (const c of CTRL) { const k = c.date || ''; if (!parDate.has(k)) parDate.set(k, []); parDate.get(k).push(c); }
    const dates = [...parDate.keys()].sort((a, b) => (a || '9').localeCompare(b || '9'));
    const corps = CTRL.length
      ? `<p class="aide">Rouge : trajet ou hébergement non défini. Orange : il manque une information importante (adresse, heure, réservation…). Touche un point : la fiche s'ouvre sur le champ à compléter.</p>${dates.map((d) => `<h3 class="ctrl-date">${d ? dateLongue(d) : 'Sans date'} ${pastilleNiveau(parDate.get(d))}</h3><ul class="controles">${parDate.get(d).map(ligneControle).join('')}</ul>`).join('')}`
      : `<div class="controle-resume niv-ok">${pastilleNiveau([])}<div><b>Tout est complet</b><span>Rien ne manque dans ton voyage.</span></div></div>`;
    ouvrirModale('À compléter', corps, '<button class="btn" value="annuler">Fermer</button>');
  }
  // Ouvre la fiche concernée et met en évidence le champ à compléter.
  function allerControle(c) {
    if (!c) return;
    if (modale().open) modale().close();
    if (c.type === 'nuit' && !c.id) modaleNuit(null, c.date);
    else if (c.type === 'transport' && !c.id) modaleTransport(null, c.date, { de: c.de, vers: c.vers });
    else if (!trouver(c.type, c.id)) return;
    else ({ etape: modaleEtape, nuit: modaleNuit, transport: modaleTransport, activite: modaleActivite })[c.type](c.id);
    const f = modale().querySelector('form');
    const el = f?.elements[c.champ];
    const cible = el && typeof el.length === 'number' && !el.tagName ? el[0] : el;
    if (!cible) return;
    const bloc = cible.closest('.champ, fieldset') || cible;
    bloc.classList.add('a-completer');
    requestAnimationFrame(() => { bloc.scrollIntoView({ block: 'center' }); cible.focus({ preventScroll: true }); });
  }

  // tutorielVu : le guide « Comment ça marche » s'est déjà ouvert seul pour ce compte (synchronisé).
  const etatVide = () => ({ ...R.etatVide(), tutorielVu: false });
  // Démo personnalisée (?demo=van&prenom=…) : profil, prénom et carte « Premiers pas », gardés sur l'appareil
  // seulement (jamais présents dans les données d'un acheteur).
  const champsDemo = (d) => ({
    ...(d?.demoProfil ? { demoProfil: String(d.demoProfil).slice(0, 20), prenom: String(d.prenom || '').slice(0, 40), premiersPas: { ...(d.premiersPas || {}) } } : {}),
    ...(Number.isInteger(d?.demoVersion) ? { demoVersion: d.demoVersion } : {}),
  });
  const normaliser = (d) => ({ ...R.normaliser(d, B.postes), tutorielVu: Boolean(d?.tutorielVu), ...champsDemo(d) });
  const voyageur = (id) => E.voyageurs.find((v) => v.id === id);
  const nomVoyageur = (id) => voyageur(id)?.nom || 'Voyageur retiré';
  const COLL = { etape: 'etapes', nuit: 'nuits', transport: 'transports', activite: 'activites', depense: 'depenses', virement: 'virements', bagage: 'bagages', document: 'documents', voyageur: 'voyageurs' };
  const trouver = (type, id) => E[COLL[type]].find((x) => x.id === id);
  const toucher = (x) => { x.modifLe = maintenant(); return x; };
  function supprimer(type, id) {
    E[COLL[type]] = E[COLL[type]].filter((x) => x.id !== id);
    E.supprimes[id] = maintenant();
  }

  function retenir() { annulation = structuredClone(E); }
  function annuler() {
    if (!annulation) return;
    const t = maintenant();
    const courant = E;
    E = annulation; annulation = null;
    // Ce qui revient ou redevient comme avant est re-daté, pour l'emporter à la fusion avec un autre
    // appareil ; ce qui avait été ajouté entre-temps est marqué supprimé.
    for (const c of R.COLLECTIONS) {
      for (const x of E[c]) { const y = courant[c].find((z) => z.id === x.id); if (!y || JSON.stringify(x) !== JSON.stringify(y)) x.modifLe = t; }
      for (const y of courant[c]) if (!E[c].some((x) => x.id === y.id)) E.supprimes[y.id] = t;
    }
    for (const o of ['voyage', 'budget']) if (JSON.stringify(E[o]) !== JSON.stringify(courant[o])) E[o].modifLe = t;
    sauver(); rendre();
    if (modale().open) modale().close();
    toast('Modification annulée.');
  }
  const annulable = (texte) => toast(texte, { libelle: 'Annuler', faire: annuler });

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
        // Un autre appareil (un autre voyageur) a écrit entre-temps : on fusionne, rien n'est perdu.
        const f = R.fusionner(E, corps.donnees);
        const vu = E.tutorielVu || corps.donnees?.tutorielVu; // guide déjà vu sur l'un des deux appareils
        E = normaliser(f.etat);
        E.tutorielVu = Boolean(vu);
        session.base = corps.donnees.majLe;
        cache(true);
        if (!modale().open) rendre();
        aRenvoyer = true;
        toast('Un autre appareil a modifié le voyage : les deux versions ont été réunies.');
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
  // Code interne (VYG-…, ou celui d'un autre template, refusé ensuite avec un message clair) :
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

  // voulue : démo demandée par l'adresse ({ profil, prenom }) ; null = bouton de démo, on garde celle de l'appareil.
  function ouvrirDemo(memoriser = true, voulue = null) {
    session.demo = true; session.code = null; session.jeton = null;
    if (memoriser) stock.ecrire(CLE_CODE, CODE_DEMO);
    const garde = stock.lire(CLE_DEMO);
    const profil = voulue ? voulue.profil : (garde?.demoProfil || '');
    const meme = garde && garde.demoVersion === DEMO_VERSION && (garde.demoProfil || '') === profil && (!voulue?.prenom || garde.prenom === voulue.prenom);
    E = meme ? normaliser(garde) : donneesDemo(profil, voulue?.prenom || '');
    cache();
    demarrer();
  }

  function deconnecter(message) {
    stock.suppr(CLE_CODE);
    if (!session.demo) { stock.suppr(CLE_CACHE); stock.suppr(CLE_ROUTES); routes = null; }
    session.code = null; session.jeton = null; session.demo = false; session.base = null; E = null;
    document.body.classList.remove('app');
    ecranConnexion(message);
  }

  // ---------- Données de démonstration ----------
  // Un voyage fictif de 10 jours entre amis, commencé il y a 3 jours : tous les états visibles
  // (nuit sans toit, hébergement et train à réserver, reste à payer sur place, poste dépassé, dépense
  // partagée à parts inégales, remboursement déjà fait, bagages en partie cochés, un voyage archivé).
  // Images d'exemple des démos : petites compositions géométriques dessinées ici (aucune photo réelle), en JPEG,
  // comme une photo réduite par l'application.
  function imageDemo(motif) {
    try {
      const c = document.createElement('canvas');
      c.width = 360; c.height = 240;
      const x = c.getContext('2d');
      const rect = (col, ...r) => { x.fillStyle = col; x.fillRect(...r); };
      const forme = (col, pts) => { x.fillStyle = col; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
      const rond = (col, cx, cy, r) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
      const ciel = { phare: '#CFE0EA', village: '#E7EEF2', oiseaux: '#E9E4D4', foret: '#DDE8D6', volcan: '#F1E3CF', pont: '#E8E1D3', mer: '#D3E3EC', dune: '#F3E6CC', caves: '#EADDD4' }[motif] || '#E7EEF2';
      rect(ciel, 0, 0, 360, 240);
      rond('#DCA94A', 290, 60, 30);
      if (['phare', 'village', 'mer', 'oiseaux'].includes(motif)) rect('#3F6A94', 0, 160, 360, 80);
      if (motif === 'phare') { forme('#8A7F70', [[0, 170], [150, 120], [260, 170]]); rect('#F7F3EA', 110, 70, 26, 70); rect('#B85E48', 110, 82, 26, 12); rect('#B85E48', 110, 108, 26, 12); forme('#24221F', [[106, 70], [123, 52], [140, 70]]); }
      if (motif === 'village') { [[20, 110], [70, 96], [120, 118], [170, 100], [220, 114]].forEach(([a, b], i) => { rect('#F7F3EA', a, b, 46, 160 - b); forme(i % 2 ? '#B85E48' : '#C98B5E', [[a - 4, b], [a + 23, b - 18], [a + 50, b]]); }); rect('#F7F3EA', 262, 70, 30, 90); forme('#C98B5E', [[258, 70], [277, 44], [296, 70]]); }
      if (motif === 'oiseaux') { rect('#9FB58A', 0, 150, 360, 22); [[80, 70], [130, 90], [180, 62]].forEach(([a, b]) => { x.strokeStyle = '#24221F'; x.lineWidth = 3; x.beginPath(); x.moveTo(a - 14, b); x.quadraticCurveTo(a - 6, b - 10, a, b); x.quadraticCurveTo(a + 6, b - 10, a + 14, b); x.stroke(); }); }
      if (motif === 'foret') { rect('#7E9A62', 0, 180, 360, 60); for (let i = 0; i < 7; i++) { rect('#6B5640', 28 + i * 50, 120, 8, 70); rond(i % 2 ? '#4E8A5E' : '#6E9F5A', 32 + i * 50, 110, 30); } }
      if (motif === 'volcan') { forme('#7E9A62', [[0, 240], [0, 190], [360, 170], [360, 240]]); forme('#8B6B4E', [[40, 200], [150, 80], [190, 80], [300, 200]]); forme('#4E8A5E', [[140, 98], [200, 98], [230, 140], [110, 140]]); }
      if (motif === 'pont') { rect('#3F6A94', 0, 190, 360, 50); rect('#B9A88E', 0, 120, 360, 30); [30, 130, 230].forEach((a) => { x.fillStyle = ciel; x.beginPath(); x.arc(a + 45, 175, 38, Math.PI, 0); x.fill(); rect(ciel, a + 7, 175, 76, 15); }); rect('#B9A88E', 160, 70, 40, 50); forme('#8A7F70', [[156, 70], [180, 48], [204, 70]]); }
      if (motif === 'dune') { forme('#E2C48E', [[0, 240], [0, 170], [180, 90], [360, 190], [360, 240]]); rect('#4E8A5E', 0, 210, 360, 30); }
      if (motif === 'caves') { rect('#3F6A94', 0, 190, 360, 50); [[20, 100, '#F7F3EA'], [90, 80, '#DCA94A'], [160, 110, '#B85E48'], [230, 90, '#F7F3EA'], [300, 105, '#C98B5E']].forEach(([a, b, col]) => rect(col, a, b, 60, 190 - b)); }
      if (motif === 'mer') { forme('#E2C48E', [[0, 240], [0, 200], [360, 230], [360, 240]]); }
      return c.toDataURL('image/jpeg', 0.72);
    } catch { return ''; }
  }

  function donneesDemo(profil = '', prenom = '') {
    if (DEMOS[profil]) return { ...DEMOS[profil](prenom), demoVersion: DEMO_VERSION };
    const e = etatVide();
    e.demoVersion = DEMO_VERSION;
    const t = auj();
    const j = (n) => ajout(t, n);
    e.voyage = { nom: 'Lacs et villes d\'Italie du Nord', destination: 'Italie du Nord (exemple fictif)', debut: j(-3), fin: j(6), note: 'Voyage entre amis, données inventées pour la démonstration.', modifLe: '' };
    const [alex, sam, camille, noe] = ['Alex', 'Sam', 'Camille', 'Noé'].map((nom) => R.normaliserVoyageur({ id: uid(), nom }));
    e.voyageurs = [alex, sam, camille, noe];
    const et = (lieu, a, d, note = '', lat = null, lon = null) => R.normaliserEtape({ id: uid(), lieu, arrivee: j(a), depart: j(d), note, lat, lon });
    e.etapes = [et('Turin', -3, -1, '', 45.0703, 7.6869), et('Lac de Côme', -1, 2, 'Village au bord du lac, voiture conseillée.', 45.9855, 9.2612), et('Vérone', 2, 4, '', 45.4384, 10.9916), et('Venise', 4, 6, '', 45.4408, 12.3155)];
    const h = (nom, adresse, a, d, statut, montant, acompte, solde = false, note = '') => R.normaliserNuit({ id: uid(), nom, adresse, arrivee: j(a), depart: j(d), statut, montant, acompte, solde, note });
    const hTurin = h('Appartement près du centre (fictif)', 'Rue des Arcades 12, Turin (adresse fictive)', -3, -1, 'reserve', 24000, 24000, true);
    const hLac = h('Maison au bord du lac (fictive)', 'Chemin du Port 3 (adresse fictive)', -1, 2, 'reserve', 54000, 16000, false, 'Solde à régler à l\'arrivée, clés chez la voisine.');
    const hVerone = h('Chambre d\'hôtes B (fictive)', 'Vieille ville de Vérone', 2, 3, 'reserve', 13000, 4000);
    const hVenise = h('Hôtel à choisir', 'Près d\'un arrêt de bateau-bus', 4, 6, 'aReserver', 38000, 0);
    e.nuits = [hTurin, hLac, hVerone, hVenise];
    const tr = (n, heure, mode, de, vers, statut, prix, ref = '') => R.normaliserTransport({ id: uid(), date: j(n), heure, mode, de, vers, statut, prix, ref });
    const trAller = tr(-3, '07:12', 'train', 'Lyon', 'Turin', 'reserve', 23200, 'AB12CD (fictive)');
    const trVoiture = tr(-1, '10:00', 'voiture', 'Turin', 'Lac de Côme', 'reserve', 18000, 'Location 5 jours');
    e.transports = [trAller, trVoiture, tr(2, '09:30', 'voiture', 'Lac de Côme', 'Vérone', 'reserve', 0, 'Rendre la voiture à Vérone'), tr(4, '11:05', 'train', 'Vérone', 'Venise', 'aReserver', 4800), tr(6, '16:45', 'train', 'Venise', 'Lyon', 'aReserver', 26000)];
    const ac = (n, heure, fin, titre, lieu, statut, prix, note = '', pt = [], plus = {}) => R.normaliserActivite({ id: uid(), date: n === null ? '' : j(n), heure, fin, titre, lieu, statut, prix, note, lat: pt[0], lon: pt[1], adresse: pt.length ? `${lieu}, Italie` : '', ...plus });
    const musee = ac(-2, '10:00', '12:30', 'Musée d\'archéologie', 'Turin', 'reserve', 7200, '', [45.0686, 7.6853]);
    const bateau = ac(0, '09:30', '12:00', 'Tour du lac en bateau', 'Embarcadère du village', 'reserve', 6400, '', [45.9862, 9.2601], { image: imageDemo('mer') });
    e.activites = [
      ac(-3, '18:00', '20:00', 'Balade dans le centre historique', 'Turin', 'libre', 0, '', [45.0712, 7.6858]), musee, ac(-2, '15:30', '17:30', 'Montée au panorama', 'Colline', 'libre', 0, '', [45.0598, 7.7016]),
      bateau, ac(0, '19:30', '', 'Dîner au village', '', 'libre', 0), ac(1, '09:00', '13:00', 'Randonnée au-dessus du lac', 'Sentier balisé, 3 h', 'libre', 0, '', [45.9950, 9.2560], { image: imageDemo('foret') }),
      ac(1, '12:30', '14:00', 'Déjeuner au refuge', 'Refuge (fictif)', 'libre', 0, 'Chevauche la randonnée : à décaler.'),
      ac(1, '16:00', '18:00', 'Villa et jardins', 'Rive ouest', 'aReserver', 4800, 'Créneaux limités, réserver la veille.', [45.9860, 9.2470]),
      ac(3, '20:30', '23:30', 'Spectacle en plein air', 'Vérone', 'aReserver', 14000, '', [45.4390, 10.9944]), ac(5, '09:00', '12:00', 'Basilique et palais', 'Venise', 'aReserver', 12000, '', [45.4345, 12.3397], { image: imageDemo('pont') }),
      ac(5, '14:30', '18:00', 'Les îles en bateau-bus', 'Venise', 'libre', 0, '', [45.4520, 12.3530]), ac(null, '', '', 'Cours de cuisine', '', 'libre', 0, 'Idée à placer si un après-midi se libère.'),
    ];
    e.budget = { prevus: { repas: 60000, courses: 12000, surplace: 8000, assurance: 6000, achats: 2000, divers: 5000 }, modifLe: '' };
    const tous = e.voyageurs.map((v) => v.id);
    const dep = (n, libelle, montant, posteId, payeur, repartition = { mode: 'egale', participants: tous }, lien = '') => R.normaliserDepense({ id: uid(), date: j(n), libelle, montant, poste: posteId, payeur: payeur.id, repartition, lien }, e.voyageurs, B.postes);
    e.depenses = [
      dep(-40, 'Assurance annulation du groupe', 6000, 'assurance', alex),
      dep(-30, hTurin.nom, 24000, 'hebergement', alex, undefined, hTurin.id),
      dep(-30, 'Lyon → Turin', 23200, 'transport', sam, undefined, trAller.id),
      dep(-25, 'Acompte de la maison du lac', 16000, 'hebergement', alex),
      dep(-20, 'Location de voiture', 18000, 'transport', camille, undefined, trVoiture.id),
      dep(-3, 'Dîner en terrasse', 8600, 'repas', sam),
      dep(-2, musee.titre, 7200, 'activites', noe, undefined, musee.id),
      dep(-2, 'Déjeuner', 5400, 'repas', camille),
      dep(-2, 'Dîner', 11200, 'repas', alex),
      dep(-2, 'Souvenirs', 2500, 'achats', camille, { mode: 'egale', participants: [camille.id] }),
      dep(-1, 'Courses pour la maison', 6800, 'courses', noe),
      dep(-1, 'Essence et péage', 4500, 'surplace', camille),
      dep(0, bateau.titre, 6400, 'activites', sam, undefined, bateau.id),
      dep(0, 'Glaces', 1400, 'repas', noe, { mode: 'parts', participants: [noe.id, camille.id], parts: { [noe.id]: 1, [camille.id]: 1 } }),
      dep(-1, 'Pique-nique', 3900, 'repas', sam),
    ];
    e.virements = [R.normaliserVirement({ id: uid(), date: j(-1), de: noe.id, a: alex.id, montant: 5000 })];
    e.bagages = R.genererBagages(B.bagages, [], ['essentiels', 'ville', 'montagne', 'voiture']);
    e.bagages.forEach((b, i) => { b.fait = i % 9 !== 4; });
    e.bagages.find((b) => b.texte === 'Permis de conduire').qui = camille.id;
    e.documents = R.genererDocuments(B.documents);
    e.documents.forEach((d, i) => { d.fait = ![6, 8].includes(i); });
    e.documents[8].fait = false;
    e.archives = [{ id: uid(), nom: 'Week-end à la mer (exemple fictif)', debut: j(-120), fin: j(-118), voyageurs: 2, prevu: 42000, reel: 45500, modifLe: '' }];
    return e;
  }

  // ---------- Démos personnalisées ----------
  // `?demo=van&prenom=Angélique` : long voyage en van aménagé avec deux chiens, le long de la côte atlantique
  // jusqu'au Portugal (6 semaines). Données inventées ; les nuits passées dans le van comptent comme
  // hébergement (une aire ou un spot à 0 €), pour qu'aucune nuit ne soit signalée « sans toit ».
  // Le guide et la fenêtre « Comme une application » ne s'ouvrent pas seuls : une carte « Premiers pas »
  // en trois gestes les remplace en haut de l'Aperçu.
  const DEMOS = {
    van(prenom) {
      const e = etatVide();
      const t = auj();
      const j = (n) => ajout(t, n);
      const nom = prenom || 'Angélique';
      e.demoProfil = 'van'; e.prenom = nom; e.premiersPas = {}; e.tutorielVu = true;
      e.voyage = { nom: 'La côte atlantique en van, jusqu\'à Porto', destination: 'France, Espagne et Portugal (exemple fictif)', debut: j(-6), fin: j(36), note: 'Six semaines en van aménagé avec Pistache et Moka, les deux chiens. Données inventées pour la démonstration.', modifLe: '' };
      const [moi, copilote] = [nom, 'Copilote (fictif)'].map((n) => R.normaliserVoyageur({ id: uid(), nom: n }));
      e.voyageurs = [moi, copilote];
      const et = (lieu, a, d, note = '', [lat, lon] = []) => R.normaliserEtape({ id: uid(), lieu, arrivee: j(a), depart: j(d), note, lat, lon });
      e.etapes = [
        et('Presqu\'île de Quiberon', -6, -2, 'Plages autorisées aux chiens hors saison : à vérifier sur place.', [47.4840, -3.1190]),
        et('Île de Ré', -2, 3, '', [46.2030, -1.3670]), et('Bassin d\'Arcachon', 3, 8, '', [44.6580, -1.1680]), et('Pays basque', 8, 14, '', [43.3880, -1.6630]),
        et('Asturies', 14, 21, 'Côte et montagne, beaucoup de bivouacs possibles.', [43.4200, -4.7550]), et('Galice', 21, 29, '', [42.8800, -8.5450]), et('Porto', 29, 36, '', [41.1500, -8.6100]),
      ];
      const h = (lieuNom, adresse, a, d, statut, montant, note = '') => R.normaliserNuit({ id: uid(), nom: lieuNom, adresse, arrivee: j(a), depart: j(d), statut, montant, acompte: statut === 'reserve' ? montant : 0, solde: statut === 'reserve', note });
      e.nuits = [
        h('Dans le van · aire de camping-car (fictive)', 'Près du port (adresse fictive)', -6, -2, 'reserve', 4800, 'Aire sans réservation, payée à la borne : 12 € la nuit.'),
        h('Dans le van · camping (fictif)', 'Côté nord de l\'île (fictif)', -2, 3, 'reserve', 12500, 'Chiens acceptés, électricité comprise.'),
        h('Dans le van · spot nature (fictif)', 'Forêt au-dessus de la dune (fictif)', 3, 5, 'reserve', 0, 'Bivouac toléré : se renseigner sur les règles locales.'),
        h('Dans le van · aire de camping-car (fictive)', 'Bord du bassin (fictif)', 5, 8, 'reserve', 3600),
        h('Gîte avec jardin clos (fictif)', 'Village de l\'arrière-pays (fictif)', 8, 11, 'aReserver', 27000, 'Trois nuits au sec pour faire les lessives et laisser les chiens se dépenser.'),
        h('Dans le van · aires et spots', 'Côte basque (fictif)', 11, 14, 'reserve', 3600),
        h('Dans le van · spots et campings', 'Asturies (fictif)', 14, 21, 'reserve', 8400),
        h('Dans le van · spots et campings', 'Galice (fictif)', 21, 29, 'reserve', 9600),
        h('Dans le van · camping près de la ville (fictif)', 'Porto (fictif)', 29, 36, 'aReserver', 17500),
      ];
      const tr = (n, heure, de, vers, prix, ref = 'Van') => R.normaliserTransport({ id: uid(), date: j(n), heure, mode: 'voiture', de, vers, statut: 'reserve', prix, ref });
      e.transports = [
        tr(-6, '08:30', 'Maison', 'Quiberon', 6500), tr(-2, '09:00', 'Quiberon', 'Île de Ré', 7200, 'Van · pont payant'),
        tr(3, '10:00', 'Île de Ré', 'Bassin d\'Arcachon', 5800), tr(8, '09:30', 'Arcachon', 'Pays basque', 5200),
        tr(14, '08:00', 'Pays basque', 'Asturies', 9400), tr(21, '09:00', 'Asturies', 'Galice', 8800), tr(29, '10:00', 'Galice', 'Porto', 7400),
        R.normaliserTransport({ id: uid(), date: j(36), heure: '07:00', mode: 'voiture', de: 'Porto', vers: 'Maison', statut: 'aReserver', prix: 24000, ref: 'Retour en deux jours' }),
      ];
      const ac = (n, heure, fin, titre, lieu, statut, prix, note = '', adresse = '', [lat, lon] = [], plus = {}) => R.normaliserActivite({ id: uid(), date: n === null ? '' : j(n), heure, fin, titre, lieu, adresse, lat, lon, statut, prix, note, ...plus });
      e.activites = [
        ac(-5, '09:00', '11:00', 'Balade sur la côte sauvage avec les chiens', 'Quiberon', 'libre', 0, '', 'Côte sauvage, 56170 Quiberon', [47.4950, -3.1450], { image: imageDemo('mer') }),
        ac(-1, '10:00', '16:00', 'Tour de l\'île à vélo', 'Île de Ré', 'libre', 2400, 'Location de deux vélos (fictive).', 'Saint-Martin-de-Ré', [46.2030, -1.3670]),
        ac(0, '08:00', '09:30', 'Plage où les chiens sont acceptés', 'Côté nord de l\'île', 'libre', 0, 'Horaires et saison à vérifier sur place.', 'Les Portes-en-Ré', [46.2490, -1.5000], { image: imageDemo('dune') }),
        ac(0, '18:30', '19:00', 'Vidange et plein d\'eau du van', 'Borne de l\'aire', 'libre', 400, '', 'Aire de camping-car (fictive), Ars-en-Ré', [46.2080, -1.5170]),
        ac(1, '11:00', '12:30', 'Marché du village', 'Île de Ré', 'libre', 0, '', 'Place du marché, Saint-Martin-de-Ré', [46.2020, -1.3650]),
        ac(4, '07:30', '09:00', 'Lever de soleil sur la dune', 'Bassin d\'Arcachon', 'libre', 0, '', 'Dune du Pilat, 33115 La Teste-de-Buch', [44.5890, -1.2130], { image: imageDemo('dune') }),
        ac(6, '10:00', '', 'Rappel de vaccin de Moka chez le vétérinaire', 'Cabinet vétérinaire (fictif)', 'aReserver', 6500, 'Prendre le passeport européen des chiens.'),
        ac(16, '09:00', '15:00', 'Randonnée dans les Picos de Europa', 'Asturies', 'libre', 0, 'Règles d\'accès des chiens dans le parc : à vérifier.', 'Lacs de Covadonga, Asturies, Espagne', [43.2700, -4.9800], { image: imageDemo('volcan') }),
        ac(30, '15:00', '17:00', 'Visite des caves au bord du fleuve', 'Porto', 'aReserver', 3000, '', 'Vila Nova de Gaia, Portugal', [41.1370, -8.6130], { image: imageDemo('caves') }),
        ac(null, '', '', 'Toilettage des chiens', '', 'libre', 0, 'À caser quand on trouve un toiletteur sur la route.'),
      ];
      e.budget = { prevus: { repas: 30000, courses: 90000, surplace: 15000, assurance: 9000, achats: 5000, divers: 25000 }, modifLe: '' };
      const tous = e.voyageurs.map((v) => v.id);
      const dep = (n, libelle, montant, posteId, payeur) => R.normaliserDepense({ id: uid(), date: j(n), libelle, montant, poste: posteId, payeur: payeur.id, repartition: { mode: 'egale', participants: tous } }, e.voyageurs, B.postes);
      e.depenses = [
        dep(-20, 'Assurance du van et assistance (fictive)', 9000, 'assurance', moi),
        dep(-6, 'Plein de gazole', 8200, 'transport', copilote),
        dep(-6, 'Croquettes pour deux chiens (stock)', 6400, 'courses', moi),
        dep(-5, 'Courses de la semaine', 7800, 'courses', copilote),
        dep(-4, 'Aire de camping-car', 4800, 'hebergement', moi),
        dep(-3, 'Crêperie', 3600, 'repas', copilote),
        dep(-2, 'Péage du pont', 1600, 'surplace', moi),
        dep(-2, 'Camping de l\'île', 12500, 'hebergement', copilote),
        dep(-1, 'Location de vélos', 2400, 'activites', moi),
        dep(0, 'Bouteille de gaz', 3200, 'divers', moi),
      ];
      e.bagages = R.genererBagages(B.bagages, [], ['essentiels', 'camping', 'voiture', 'plage']);
      for (const texte of ['Croquettes et gamelles des chiens', 'Laisses, harnais et longe', 'Médicaments et vermifuge des chiens', 'Gilet de sauvetage pour chien', 'Cales et rallonge électrique du van']) e.bagages.push(R.normaliserCase({ texte, liste: 'chiens' }));
      e.bagages.forEach((b, i) => { b.fait = i % 5 !== 3; });
      e.documents = R.genererDocuments(B.documents);
      e.documents.push(R.normaliserCase({ texte: 'Passeports européens des chiens', detail: 'Vaccins et règles d\'entrée des animaux dans chaque pays : à vérifier sur les sources officielles avant le départ.' }));
      e.documents.forEach((d, i) => { d.fait = ![1, 6, 8].includes(i); });
      return e;
    },
    // `?demo=catalogne&prenom=Angélique` (lien court /demo/angelique-espagne) : le road trip réel d'Angélique en Catalogne (son itinéraire du 27/11/2026,
    // 5 jours au départ du Barcarès), en van avec deux chiens. Dates, nuits, montants et dépenses sont des exemples ;
    // les activités sont des suggestions (règles, horaires et tarifs à vérifier sur place). Départ dans 10 jours :
    // l'Aperçu montre la préparation. Albums photos en liens d'exemple (aucun vrai dossier).
    catalogne(prenom) {
      const e = etatVide();
      const t = auj();
      const j = (n) => ajout(t, n);
      const nom = prenom || 'Angélique';
      e.demoProfil = 'catalogne'; e.prenom = nom; e.premiersPas = {}; e.tutorielVu = true;
      e.voyage = { nom: 'Road trip en Catalogne avec les chiens', destination: 'Catalogne, Espagne', debut: j(10), fin: j(14), note: 'Cinq jours en van avec les deux chiens, au départ du Barcarès : Cap de Creus et Cadaqués, Aiguamolls de l\'Empordà, Garrotxa, retour par Figueres ou le Cap de Creus. Itinéraire d\'Angélique ; dates, nuits et montants d\'exemple, activités suggérées à vérifier.', album: `${LIEN_EXEMPLE}road-trip-catalogne`, modifLe: '' };
      const [moi, copilote] = [nom, 'Copilote (fictif)'].map((n) => R.normaliserVoyageur({ id: uid(), nom: n }));
      e.voyageurs = [moi, copilote];
      const et = (lieu, a, d, note = '', photos = '', [lat, lon] = []) => R.normaliserEtape({ id: uid(), lieu, arrivee: j(a), depart: j(d), note, photos: photos ? `${LIEN_EXEMPLE}${photos}` : '', lat, lon });
      e.etapes = [
        et('Cap de Creus et Cadaqués', 10, 11, 'Parc naturel : stationnement de nuit et bivouac encadrés, à vérifier avant de choisir où dormir.', 'cap-de-creus', [42.2887, 3.2777]),
        et('Aiguamolls de l\'Empordà', 11, 12, 'Réserve naturelle : accès des chiens aux sentiers et observatoires à vérifier.', 'emporda', [42.2209, 3.0921]),
        et('Garrotxa', 12, 13, 'Zone volcanique, hêtraie de la Fageda d\'en Jordà, chemins de campagne.', 'garrotxa', [42.1815, 2.4900]),
        et('Garrotxa', 13, 14, 'Deuxième nuit au même camping : volcans et Besalú en balade.', '', [42.1815, 2.4900]),
      ];
      const h = (lieuNom, adresse, a, d, statut, montant, note = '', [lat, lon] = []) => R.normaliserNuit({ id: uid(), nom: lieuNom, adresse, lat, lon, arrivee: j(a), depart: j(d), statut, montant, acompte: statut === 'reserve' ? montant : 0, solde: statut === 'reserve', note });
      e.nuits = [
        h('Dans le van · camping près de Cadaqués (à choisir)', 'Secteur Cadaqués, 17488 Cadaqués, Espagne', 10, 11, 'aReserver', 3500, 'Montant d\'exemple. Chiens acceptés : à vérifier en réservant.', [42.2935, 3.2700]),
        h('Dans le van · aire ou camping (à choisir)', 'Secteur Sant Pere Pescador, Espagne', 11, 12, 'aReserver', 2500, 'Montant d\'exemple.', [42.1885, 3.0830]),
        h('Dans le van · camping en Garrotxa (à choisir)', 'Secteur Olot, 17800 Olot, Espagne', 12, 14, 'aReserver', 6000, 'Deux nuits, montant d\'exemple.', [42.1700, 2.4800]),
      ];
      const tr = (n, heure, de, vers, prix, statut = 'reserve', ref = 'Van', pts = {}) => R.normaliserTransport({ id: uid(), date: j(n), heure, mode: 'voiture', de, vers, statut, prix, ref, ...pts });
      const barcares = { lat: 42.7876, lon: 3.0346 };
      e.transports = [
        tr(10, '08:30', 'Le Barcarès', 'Cap de Creus', 3500, 'reserve', 'Van · gazole et péage (exemple)', { deLat: barcares.lat, deLon: barcares.lon }),
        tr(11, '11:00', 'Cap de Creus', 'Aiguamolls de l\'Empordà', 1500),
        tr(12, '13:00', 'Empordà', 'Garrotxa', 2500),
        tr(14, '09:00', 'Garrotxa', 'Le Barcarès', 4000, 'reserve', 'Retour par Besalú et Figueres', { versLat: barcares.lat, versLon: barcares.lon }),
      ];
      const ac = (n, heure, fin, titre, lieu, statut, prix, note = '', adresse = '', [lat, lon] = [], plus = {}) => R.normaliserActivite({ id: uid(), date: n === null ? '' : j(n), heure, fin, titre, lieu, adresse, lat, lon, statut, prix, note, ...plus });
      const verif = 'Suggestion : horaires, tarif et accès des chiens à vérifier.';
      const PARCS = 'https://parcsnaturals.gencat.cat/';
      e.activites = [
        ac(10, '11:00', '13:30', 'Balade jusqu\'au phare du Cap de Creus', 'Cap de Creus', 'libre', 0, 'Suggestion : sentier côtier, emporter de l\'eau pour les chiens.', 'Phare du Cap de Creus, 17488 Cadaqués, Espagne', [42.3192, 3.3158], { url: PARCS, image: imageDemo('phare') }),
        ac(10, '17:00', '19:00', 'Flânerie dans le village et le port de Cadaqués', 'Cadaqués', 'libre', 0, 'Suggestion.', 'Port de Cadaqués, 17488 Cadaqués, Espagne', [42.2884, 3.2779], { url: 'https://fr.wikipedia.org/wiki/Cadaqu%C3%A9s', image: imageDemo('village') }),
        ac(11, '09:00', '10:30', 'Maison-musée Dalí de Portlligat', 'Portlligat, près de Cadaqués', 'aReserver', 0, 'Suggestion : visite sur réservation, chiens à faire garder. ' + verif, 'Portlligat, 17488 Cadaqués, Espagne', [42.2929, 3.2853], { url: 'https://www.salvador-dali.org/' }),
        ac(11, '15:00', '17:30', 'Observatoires d\'oiseaux des Aiguamolls', 'Aiguamolls de l\'Empordà', 'libre', 0, verif, 'El Cortalet, 17486 Castelló d\'Empúries, Espagne', [42.2209, 3.0921], { url: PARCS, image: imageDemo('oiseaux') }),
        ac(11, '18:30', '', 'Plage de la baie de Roses', 'Sant Pere Pescador', 'libre', 0, 'Suggestion : plages autorisées aux chiens à vérifier.', 'Platja de Sant Pere Pescador, Espagne', [42.1880, 3.1070]),
        ac(12, '10:00', '12:00', 'Ruines grecques et romaines d\'Empúries', 'L\'Escala', 'libre', 0, verif, 'Empúries, 17130 L\'Escala, Espagne', [42.1340, 3.1200], { url: 'https://fr.wikipedia.org/wiki/Emp%C3%BAries' }),
        ac(12, '16:00', '18:00', 'Balade dans la Fageda d\'en Jordà', 'Garrotxa', 'libre', 0, 'Suggestion : hêtraie sur une ancienne coulée de lave, sentier facile.', 'Fageda d\'en Jordà, 17811 Santa Pau, Espagne', [42.1530, 2.5150], { url: PARCS, image: imageDemo('foret') }),
        ac(13, '09:30', '13:00', 'Montée aux volcans Santa Margarida et Croscat', 'Zone volcanique de la Garrotxa', 'libre', 0, 'Suggestion : chemins balisés ; chiens en laisse, à vérifier.', 'Volcà de Santa Margarida, 17811 Santa Pau, Espagne', [42.1440, 2.5450], { url: PARCS, image: imageDemo('volcan') }),
        ac(13, '16:00', '17:30', 'Village de Castellfollit de la Roca', 'Garrotxa', 'libre', 0, 'Suggestion : village perché sur une falaise de basalte.', '17856 Castellfollit de la Roca, Espagne', [42.2195, 2.5490], { url: 'https://fr.wikipedia.org/wiki/Castellfollit_de_la_Roca' }),
        ac(14, '10:00', '11:30', 'Pont médiéval de Besalú', 'Besalú', 'libre', 0, 'Suggestion : sur la route du retour.', 'Pont vell, 17850 Besalú, Espagne', [42.1990, 2.6990], { url: 'https://fr.wikipedia.org/wiki/Besal%C3%BA', image: imageDemo('pont') }),
        ac(14, '12:30', '14:30', 'Théâtre-musée Dalí', 'Figueres', 'aReserver', 0, 'Suggestion si le retour passe par Figueres : chiens à faire garder. ' + verif, 'Plaça Gala i Salvador Dalí, 17600 Figueres, Espagne', [42.2681, 2.9594], { url: 'https://www.salvador-dali.org/' }),
        ac(null, '', '', 'Tournage d\'une vidéo du road trip', '', 'libre', 0, 'À caser sur une étape avec une belle lumière.'),
      ];
      e.budget = { prevus: { repas: 8000, courses: 12000, surplace: 5000, assurance: 2000, achats: 2000, divers: 5000 }, modifLe: '' };
      const tous = e.voyageurs.map((v) => v.id);
      const dep = (n, libelle, montant, posteId, payeur) => R.normaliserDepense({ id: uid(), date: j(n), libelle, montant, poste: posteId, payeur: payeur.id, repartition: { mode: 'egale', participants: tous } }, e.voyageurs, B.postes);
      e.depenses = [
        dep(-6, 'Assistance du van en Europe (exemple)', 2000, 'assurance', moi),
        dep(-3, 'Vidange du van (exemple)', 9000, 'transport', copilote),
        dep(-1, 'Croquettes pour la semaine (exemple)', 2800, 'courses', moi),
      ];
      e.bagages = R.genererBagages(B.bagages, [], ['essentiels', 'camping', 'voiture', 'plage']);
      for (const texte of ['Croquettes et gamelles des chiens', 'Laisses, harnais et longe', 'Eau en réserve et bols pliables', 'Médicaments des chiens', 'Jumelles pour les oiseaux']) e.bagages.push(R.normaliserCase({ texte, liste: 'chiens' }));
      e.bagages.forEach((b, i) => { b.fait = i % 3 === 0; });
      e.documents = R.genererDocuments(B.documents);
      e.documents.push(R.normaliserCase({ texte: 'Passeports européens des chiens', detail: 'Vaccins et règles d\'entrée des animaux en Espagne : à vérifier sur les sources officielles avant le départ.' }));
      e.documents.push(R.normaliserCase({ texte: 'Assurance du van valable en Espagne', detail: 'Vérifier l\'attestation avec ton assureur.' }));
      e.documents.forEach((d, i) => { d.fait = i % 2 === 0; });
      return e;
    },
  };
  // Ancienne adresse de la démo d'Angélique (27/11/2026) : même démo, profil renommé pour ne pas rouvrir
  // une version gardée sur l'appareil.
  DEMOS.espagne = DEMOS.catalogne;

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;

  function ecranConnexion(message = '') {
    document.title = 'Planificateur de voyage · QME';
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        <svg class="formes" viewBox="0 0 560 300" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <circle cx="440" cy="80" r="56" fill="#F5B400"/>
          <path d="M20 280 L150 90 L280 280 Z" fill="#1D4E89"/>
          <path d="M200 280 L300 150 L400 280 Z" fill="#D9302A"/>
          <path d="M60 60 C 160 20, 260 110, 380 60" fill="none" stroke="#141414" stroke-width="4" stroke-dasharray="10 8"/>
          <circle cx="60" cy="60" r="12" fill="#141414"/>
          <rect x="420" y="190" width="100" height="90" fill="#F0EDE6"/>
          <rect x="450" y="170" width="40" height="20" fill="none" stroke="#141414" stroke-width="4"/>
        </svg>
        <div class="accroche">
          <p class="surtitre">Planificateur de voyage</p>
          <h1>Le voyage tient dans ta poche.</h1>
          <p>Les étapes, chaque nuit, les activités jour par jour, le budget prévu et réel, et au retour, qui doit quoi à qui.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre ton voyage</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après ton achat. Ton voyage est enregistré en ligne et te suit sur tous tes appareils : partage la clé avec tes compagnons de route pour voir les mêmes données.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir mon voyage</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec des données d'exemple</button>
        <p class="mention">Pas encore d'accès ? <a href="/catalogue/voyage/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans ton e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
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
        bouton.disabled = false; bouton.textContent = 'Ouvrir mon voyage'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  const accueilVide = () => ({ etape: 1, nom: '', destination: '', debut: '', fin: '', voyageurs: ['', ''], listes: ['essentiels'] });
  let accueil = accueilVide();

  function ecranAccueil() {
    const a = accueil;
    const etapes = `<div class="etapes-accueil" aria-label="Étape ${a.etape} sur 2"><span class="actif"></span><span class="${a.etape === 2 ? 'actif' : ''}"></span></div>`;
    const tete = `<div class="accueil-tete"><span class="marque">${MARQUE}</span>${etapes}</div>`;
    let corps;
    if (a.etape === 1) {
      corps = `
        <p class="surtitre">Bienvenue</p>
        <h1>Où part-on ?</h1>
        <p class="intro">Donne un nom au voyage, ses dates et les voyageurs. Tu ajouteras ensuite les étapes, les nuits, les transports et les activités : le programme jour par jour et le budget se construisent seuls. Rien n'est réservé à ta place.</p>
        <div class="rang-champs" style="max-width:720px;margin-top:20px">
          <label class="champ">Nom du voyage<input id="a-nom" value="${esc(a.nom)}" maxlength="80" placeholder="Ex. : Road trip d'été"></label>
          <label class="champ">Destination <small>Facultatif.</small><input id="a-destination" value="${esc(a.destination)}" maxlength="80"></label>
        </div>
        <div class="rang-champs" style="max-width:720px;margin-top:12px">
          <label class="champ">Départ<input type="date" id="a-debut" value="${esc(a.debut)}"></label>
          <label class="champ">Retour<input type="date" id="a-fin" value="${esc(a.fin)}"></label>
        </div>
        <h2 class="titre-section">Les voyageurs <span>Un prénom par personne : les dépenses se partagent entre eux. Seul(e) ? Un seul prénom suffit.</span></h2>
        <ol class="voyageurs-accueil">${a.voyageurs.map((v, i) => `<li><span class="palier-num">${i + 1}</span><label class="champ"><span class="sr-only">Voyageur ${i + 1}</span><input data-va="${i}" value="${esc(v)}" maxlength="40" placeholder="Prénom"></label></li>`).join('')}</ol>
        ${a.voyageurs.length < R.MAX_VOYAGEURS ? '<div class="rang" style="margin-top:10px"><button class="btn petit" data-action="accueil-voyageur">+ Ajouter un voyageur</button></div>' : ''}
        <ol class="conseils" style="margin-top:28px">${B.conseils.map(([t2, d]) => `<li><b>${esc(t2)}</b><span>${esc(d)}</span></li>`).join('')}</ol>
        <p class="erreur" id="erreur-accueil" role="alert"></p>
        <div class="accueil-pied"><span></span><button class="btn primaire" data-action="accueil-suivant">Continuer</button></div>`;
    } else {
      corps = `
        <p class="surtitre">Étape 2</p>
        <h1>Quel genre de séjour ?</h1>
        <p class="intro">Coche ce qui ressemble à ton voyage : les listes de bagages correspondantes sont préparées (tu pourras ajouter, retirer et cocher chaque élément). Les documents à prévoir sont ajoutés aussi.</p>
        <div class="choix-types" style="margin-top:20px">${B.bagages.map((l) => `<label class="type-sejour"><input type="checkbox" data-liste="${l.id}" ${a.listes.includes(l.id) ? 'checked' : ''} ${l.id === 'essentiels' ? 'disabled' : ''}><span><b>${esc(l.nom)}</b><small>${pluriel(l.items.length, 'élément')} : ${esc(l.items.slice(0, 3).join(', '))}…</small></span></label>`).join('')}</div>
        <p class="aide" style="max-width:720px;margin-top:16px">Formalités (papiers, visa, santé) : rien n'est intégré, elles dépendent du pays et changent. Vérifie-les sur les sources officielles, rappelées dans l'onglet Préparer.</p>
        <p class="erreur" id="erreur-accueil" role="alert"></p>
        <div class="accueil-pied">
          <button class="btn" data-action="accueil-retour">Retour</button>
          <button class="btn primaire" data-action="accueil-fin">Créer mon voyage</button>
        </div>`;
    }
    $('#racine').innerHTML = `<div class="accueil">${tete}${corps}</div>`;
    for (const k of ['nom', 'destination', 'debut', 'fin']) $(`#a-${k}`)?.addEventListener('input', (e) => { accueil[k] = e.target.value; });
    document.querySelectorAll('[data-va]').forEach((el) => el.addEventListener('input', () => { accueil.voyageurs[Number(el.dataset.va)] = el.value; }));
    document.querySelectorAll('[data-liste]').forEach((el) => el.addEventListener('change', () => {
      accueil.listes = el.checked ? [...new Set([...accueil.listes, el.dataset.liste])] : accueil.listes.filter((x) => x !== el.dataset.liste);
    }));
  }

  function erreurAccueil(m) { const p = $('#erreur-accueil'); if (p) p.textContent = m; }
  function accueilSuivant() {
    if (!accueil.nom.trim() && !accueil.destination.trim()) return erreurAccueil('Donne un nom ou une destination au voyage.');
    if (!R.estDate(accueil.debut) || !R.estDate(accueil.fin)) return erreurAccueil('Indique les dates de départ et de retour.');
    if (accueil.fin < accueil.debut) return erreurAccueil('Le retour est avant le départ.');
    if (R.ecart(accueil.debut, accueil.fin) > 365) return erreurAccueil('Un voyage dure au plus un an.');
    if (!accueil.voyageurs.some((v) => v.trim())) return erreurAccueil('Indique au moins un voyageur.');
    accueil.etape = 2; ecranAccueil(); window.scrollTo({ top: 0 });
  }

  function terminerAccueil() {
    E = etatVide();
    const t = maintenant();
    E.voyage = { nom: accueil.nom.trim() || accueil.destination.trim(), destination: accueil.destination.trim(), debut: accueil.debut, fin: accueil.fin, note: '', modifLe: t };
    E.voyageurs = accueil.voyageurs.filter((v) => v.trim()).map((nom) => R.normaliserVoyageur({ nom: nom.trim(), modifLe: t }));
    E.bagages = R.genererBagages(B.bagages, [], [...new Set(['essentiels', ...accueil.listes])]);
    E.documents = R.genererDocuments(B.documents);
    accueil = accueilVide();
    vue = 'itineraire';
    sauver();
    demarrer();
    toast('Ton voyage est créé. Ajoute ta première étape.');
  }

  // ---------- Rendu : application ----------
  const ICONES = {
    apercu: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="var(--rouge)"/></svg>',
    itineraire: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><rect width="10" height="10" fill="var(--bleu)"/></svg>',
    jours: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10V5h5V0h5v10Z" fill="var(--vert)"/></svg>',
    budget: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 0 10 10H0Z" fill="var(--jaune)"/></svg>',
    preparer: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10A5 5 0 0 1 10 10Z" fill="var(--rouge)"/></svg>',
    reglages: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M11 4h2v16h-2zM4 11h16v2H4z" fill="currentColor"/></svg>',
  };
  const ONGLETS = [['apercu', 'Aperçu'], ['itineraire', 'Itinéraire'], ['jours', 'Jour par jour'], ['budget', 'Budget'], ['preparer', 'Préparer']];
  const AVERTISSEMENT = '<p class="mention avertissement">Outil d\'aide à l\'organisation : ce n\'est ni une agence ni un conseil financier. Aucune réservation n\'est faite et aucune plateforme n\'est connectée ; les montants sont ceux de ta saisie, en euros (convertis toi-même les dépenses en devise). Les remboursements entre voyageurs sont une proposition de calcul : vérifiez-les ensemble. Formalités (papiers, visa, santé) : vérifie-les sur les sources officielles.</p>';
  const COULEUR_STATUT = { aReserver: 'jaune', reserve: 'vert', libre: 'sable', sans: 'rouge', double: 'rouge' };
  const etiquetteStatut = (s) => `<span class="etiquette ${COULEUR_STATUT[s]}">${s === 'sans' ? 'Sans toit' : s === 'double' ? 'En double' : R.LIB_STATUT[s]}</span>`;

  function demarrer() {
    document.body.classList.add('app');
    const depuisUrl = location.hash.slice(1);
    if (ONGLETS.some(([id]) => id === depuisUrl)) vue = depuisUrl;
    $('#racine').innerHTML = `
      ${session.demo ? '<div class="bandeau-demo"><div><b>Mode démo</b><span>Données d\'exemple, gardées sur cet appareil uniquement.</span><button data-action="demo-reinit">Recommencer la démo</button><button data-action="deconnexion">J\'ai un code d\'accès</button></div></div>' : ''}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Planificateur<br>de voyage</span>
        <nav class="onglets" aria-label="Sections">${ONGLETS.map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${nom}</span></button>`).join('')}</nav>
        <span class="sync" data-etat="ok" role="status"><i></i><b>Enregistré</b></span>
        <button class="btn-icone" data-action="tutoriel" aria-label="Comment ça marche" title="Comment ça marche">${ICONES.aide}</button>
        <button class="btn-icone" data-action="reglages" aria-label="Réglages, voyageurs et sauvegarde" title="Réglages">${ICONES.reglages}</button>
      </div></header>
      <main class="vue" id="vue" tabindex="-1"></main>
      <button type="button" id="volant" class="alertes-volantes" data-action="voir-controles" hidden></button>`;
    majSync(session.demo ? 'demo' : (stock.lire(CLE_CACHE)?.nonEnvoye ? 'attente' : 'ok'));
    rendre();
    premiersPas();
  }

  function rendre() {
    if (!E || !$('#vue')) return;
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const titres = Object.fromEntries(ONGLETS);
    document.title = `${titres[vue]} · ${E.voyage.nom || 'Voyage'}`;
    $('#vue').className = `vue vue-${vue}`;
    CTRL = R.controles(E);
    if (carte) { carte.remove(); carte = null; }
    $('#vue').innerHTML = { apercu: vueApercu, itineraire: vueItineraire, jours: vueJours, budget: vueBudget, preparer: vuePreparer }[vue]();
    brancherInfobulles();
    majVolant();
    if (vue === 'itineraire') monterCarte();
  }

  function changerVue(v) {
    if (v === 'jours' || v === 'preparer') gesteFait(v);
    vue = v;
    history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><path d="M0 96 L36 30 L72 96Z" fill="#1D4E89"/><path d="M40 96 L62 60 L90 96Z" fill="#D9302A"/><circle cx="76" cy="20" r="16" fill="#F5B400"/></svg>';
  const videEtat = (titre, texte, actions = '') => `<div class="vide-etat">${FORME_VIDE}<div><h3>${titre}</h3><p>${texte}</p>${actions ? `<div class="actions">${actions}</div>` : ''}</div></div>`;
  const bouton = (action, lib, cls = '', attrs = '') => `<button class="btn ${cls}" data-action="${action}" ${attrs}>${ICONES.plus}${lib}</button>`;
  const enTete = (titre, texte, actions = '') => `<div class="vue-tete"><div><h1>${titre}</h1>${texte ? `<p>${texte}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
  const resumeVoyage = () => {
    const v = E.voyage;
    return [v.destination, v.debut ? `du ${fmt(v.debut, { day: 'numeric', month: 'long' })} au ${fmt(v.fin)}` : '', v.debut ? `${pluriel(R.nbJours(v), 'jour')}, ${nuitsTxt(R.nbNuits(v))}` : '', pluriel(E.voyageurs.length, 'voyageur')].filter(Boolean).map(esc).join(' · ');
  };

  // Lignes communes ----------------------------------------------------------
  function ligneNuit(h) {
    const reste = R.resteAPayer(h);
    return `<li class="ligne-fac st-${h.statut}"><button class="ligne-info" data-action="nuit" data-id="${h.id}">
        <b>${esc(h.nom)}</b>
        <span class="ligne-detail">${h.arrivee ? `${dateCourte(h.arrivee)} → ${dateCourte(h.depart)} · ${nuitsTxt(R.nuitsHebergement(h))}` : 'Dates à préciser'}${h.adresse ? ` · ${esc(h.adresse)}` : ''}</span>
        <span class="ligne-etiquettes">${etiquetteStatut(h.statut)}${h.solde ? '<span class="etiquette vert">Soldé</span>' : ''}${R.depenseLiee(E, h.id) ? '<span class="etiquette ciel">Dans les dépenses</span>' : ''}</span></button>
      <div class="ligne-droite"><span class="ligne-cout"><b>${h.montant ? euros(h.montant) : '–'}</b><small>${h.statut === 'reserve' ? (reste ? `reste ${euros(reste)} sur place` : 'rien à payer sur place') : 'prix estimé'}</small></span></div></li>`;
  }
  function ligneTransport(t) {
    return `<li class="ligne-fac st-${t.statut}"><button class="ligne-info" data-action="transport" data-id="${t.id}">
        <b>${esc(t.de || '?')} → ${esc(t.vers || '?')}</b>
        <span class="ligne-detail">${t.date ? dateJour(t.date) : 'Sans date'}${t.heure ? ` · ${t.heure}` : ''} · ${esc(libMode(t.mode))}${t.ref ? ` · réf. ${esc(t.ref)}` : ''}</span>
        <span class="ligne-etiquettes">${etiquetteStatut(t.statut)}${R.depenseLiee(E, t.id) ? '<span class="etiquette ciel">Dans les dépenses</span>' : ''}</span></button>
      <div class="ligne-droite"><span class="ligne-cout"><b>${t.prix ? euros(t.prix) : '–'}</b><small>${t.statut === 'reserve' ? 'réservé' : 'prix estimé'}</small></span></div></li>`;
  }
  function puceActivite(a) {
    const du = R.duree(a);
    const lieu = [a.lieu, a.adresse && a.adresse !== a.lieu ? a.adresse : ''].filter(Boolean).join(', ');
    return `<li class="activite st-${a.statut}${a.image ? ' avec-image' : ''}"><span class="heure">${a.heure || '—'}${a.fin ? `<small>${a.fin}</small>` : ''}</span>
      <button class="lien-ligne" data-action="activite" data-id="${a.id}">${a.image ? `<img class="vignette" src="${esc(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<span class="act-texte"><b>${esc(a.titre)}</b><span>${[du !== null ? R.dureeTexte(du) : '', lieu, a.prix ? euros(a.prix) : '', a.note].filter(Boolean).map(esc).join(' · ')}</span></span></button>
      <span class="act-fin">${a.url ? `<a class="lien-site" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" title="Ouvrir le site de référence" aria-label="Ouvrir le site de « ${esc(a.titre)} »">Site<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M6 3h7v7M13 3 5 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></a>` : ''}${a.statut !== 'libre' ? etiquetteStatut(a.statut) : ''}${pastilleNiveau(R.controlesDe(CTRL, 'activite', a.id))}</span></li>`;
  }
  function puceTransport(t) {
    return `<li class="activite transport-jour"><span class="heure">${t.heure || '—'}</span>
      <button class="lien-ligne" data-action="transport" data-id="${t.id}"><span class="act-texte"><b>${esc(libMode(t.mode))} · ${esc(t.de || '?')} → ${esc(t.vers || '?')}</b><span>${[t.ref ? `réf. ${t.ref}` : '', t.prix ? euros(t.prix) : ''].filter(Boolean).map(esc).join(' · ')}</span></span></button>
      <span class="act-fin">${etiquetteStatut(t.statut)}${pastilleNiveau(R.controlesDe(CTRL, 'transport', t.id))}</span></li>`;
  }
  // Mini diagramme de Gantt de la journée : où l'on dort en tête, puis activités et trajets à leur heure.
  const heureAxe = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')} h`;
  function friseJour(j) {
    const f = R.frise(E, j.date);
    const h = j.nuit.hebergements;
    const nuit = j.nuit.dernier ? '<span class="frise-dort retour">Dernier jour : retour</span>'
      : h.length ? `<span class="frise-dort">Nuit à <b>${h.map((x) => esc(x.nom)).join(' + ')}</b>${h.length > 1 ? ' <span class="etiquette rouge">En double</span>' : ''}</span>`
        : `<button type="button" class="frise-dort manque" data-action="nouvelle-nuit" data-date="${j.date}">Hébergement non défini : ajouter</button>`;
    if (!f.blocs.length) return `<div class="frise vide-frise"><div class="frise-tete">${nuit}</div></div>`;
    const span = f.fin - f.debut;
    const pos = (m) => ((m - f.debut) / span) * 100;
    const graduations = [];
    for (let m = f.debut; m <= f.fin; m += 60) graduations.push(m);
    const pas = span > 8 * 60 ? 2 : 1; // graduations secondaires masquées sur téléphone
    const titre = (b) => {
      const x = b.type === 'activite' ? E.activites.find((a) => a.id === b.id) : E.transports.find((t) => t.id === b.id);
      return b.type === 'activite' ? x?.titre || 'Activité' : `${libMode(x?.mode)} ${x?.de || '?'} → ${x?.vers || '?'}`;
    };
    const blocs = f.blocs.map((b) => {
      const nom = titre(b);
      const horaire = `${heureAxe(b.debut).replace(' h', ':')}${String(b.debut % 60).padStart(2, '0')}–${b.finConnue ? `${heureAxe(b.fin).replace(' h', ':')}${String(b.fin % 60).padStart(2, '0')}` : '?'}`;
      return `<button type="button" class="frise-bloc t-${b.type}${b.chevauche ? ' chevauche' : ''}${b.finConnue ? '' : ' fin-inconnue'}" style="left:${pos(b.debut).toFixed(2)}%;width:${Math.max(2.5, pos(b.fin) - pos(b.debut)).toFixed(2)}%;--l:${b.ligne}" data-action="${b.type}" data-id="${b.id}" title="${esc(`${horaire} · ${nom}${b.chevauche ? ' · chevauche un autre créneau' : ''}${b.finConnue ? '' : ' · heure de fin à préciser'}`)}"><span>${b.chevauche ? '⚠ ' : ''}${esc(nom)}</span></button>`;
    }).join('');
    return `<div class="frise" role="group" aria-label="Horaire de la journée">
      <div class="frise-tete">${nuit}</div>
      <div class="frise-axe" aria-hidden="true">${graduations.map((m, i) => `<span class="${i % pas ? 'secondaire' : ''}" style="left:${pos(m).toFixed(2)}%">${heureAxe(m)}</span>`).join('')}</div>
      <div class="frise-piste" style="--lignes:${f.lignes}">${graduations.map((m) => `<i style="left:${pos(m).toFixed(2)}%"></i>`).join('')}${blocs}</div>
      ${f.chevauchements.length ? `<p class="frise-alerte">⚠ ${pluriel(f.chevauchements.length, 'chevauchement')} d'horaires : vérifie les créneaux en orange.</p>` : ''}
    </div>`;
  }
  function carteJour(j, t, compacte = false) {
    const h = j.nuit.hebergements;
    const titreEtapes = j.etapes.map((e) => esc(e.lieu)).join(' → ');
    const items = [...j.transports.map(puceTransport), ...j.activites.map(puceActivite)];
    const nuit = j.nuit.dernier ? '<p class="nuit-ligne retour">Dernier jour : retour.</p>'
      : `<p class="nuit-ligne ${h.length ? '' : 'sans'}"><span>Nuit</span>${h.length ? h.map((x) => `<button class="btn lien" data-action="nuit" data-id="${x.id}">${esc(x.nom)}</button> ${etiquetteStatut(x.statut)}`).join(' ') : `<b>Pas encore d'hébergement</b> <button class="btn lien" data-action="nouvelle-nuit" data-date="${j.date}">Ajouter</button>`}</p>`;
    const cle = `jour-${j.date}`;
    const ctrl = R.controlesDuJour(CTRL, j.date);
    return `<article class="jour pli ${j.date === t ? 'aujourdhui' : ''} ${j.date < t ? 'passe' : ''}${plis.has(cle) ? ' ferme' : ''}" id="jour-${j.date}" data-pli="${cle}">
      <header class="jour-tete" data-action="deplier" data-cle="${cle}"><span class="date-pastille ${j.date === t ? 'jaune' : ''}"><b>${versDate(j.date).getDate()}</b>${fmt(j.date, { month: 'short' }).replace('.', '')}</span>
        <div><p class="surtitre">Jour ${j.numero}${j.date === t ? ' · aujourd\'hui' : ''}</p><h3>${dateLongue(j.date)}</h3>${titreEtapes ? `<p class="jour-etapes">${titreEtapes}</p>` : ''}</div>
        <span class="jour-droite">${pastilleNiveau(ctrl)}${boutonPli(cle, `<span class="sr-only">Plier ou déplier le jour</span>`, 'rond')}</span></header>
      <div class="pli-corps">
      ${friseJour(j)}
      ${items.length ? `<ul class="activites">${items.join('')}</ul>` : '<p class="mention">Rien de prévu : journée libre.</p>'}
      ${nuit}
      ${ctrl.length && !compacte ? `<ul class="controles petit">${ctrl.map(ligneControle).join('')}</ul>` : ''}
      ${compacte ? '' : `<div class="rang"><button class="btn petit" data-action="nouvelle-activite" data-date="${j.date}">${ICONES.plus}Activité</button><button class="btn petit" data-action="nouveau-transport" data-date="${j.date}">${ICONES.plus}Transport</button></div>`}
      </div>
    </article>`;
  }

  // ---------- Aperçu ----------
  function alertes() {
    const res = [];
    const n = R.resumeNuits(E);
    const sans = n.detail.filter((x) => x.statut === 'sans');
    if (sans.length) res.push(`<li><b>${pluriel(sans.length, 'nuit')} sans hébergement</b> : ${sans.map((x) => `<button class="btn lien" data-action="nouvelle-nuit" data-date="${x.date}">${dateJour(x.date)}</button>`).join(', ')}</li>`);
    const dbl = n.detail.filter((x) => x.statut === 'double');
    if (dbl.length) res.push(`<li><b>Deux hébergements la même nuit</b> : ${dbl.map((x) => dateJour(x.date)).join(', ')}. Vérifie qu'il ne s'agit pas d'un doublon.</li>`);
    const hors = R.horsVoyage(E);
    if (hors.length) res.push(`<li><b>Hébergement hors des dates du voyage</b> : ${hors.map((h) => `<button class="btn lien" data-action="nuit" data-id="${h.id}">${esc(h.nom)}</button>`).join(', ')}</li>`);
    if (R.etapesChevauchantes(E).length) res.push('<li><b>Étapes qui se chevauchent</b> : deux étapes partagent une nuit. Vérifie leurs dates dans l\'itinéraire.</li>');
    return res.length ? `<div class="alerte-conflit" role="note"><b>À vérifier</b><ul>${res.join('')}</ul></div>` : '';
  }

  // ---------- Photos : un dossier Google Drive (ou un autre album) pour le voyage et pour chaque étape ----------
  const AIDE_ALBUM = 'Dans Google Drive : clic droit sur le dossier, Partager, puis Copier le lien. Colle-le ici.';
  const LIEN_ILLISIBLE = 'Lien illisible : colle une adresse qui commence par https://';
  // Les démos utilisent des liens d'exemple (aucun vrai dossier) : un clic explique quoi coller à la place.
  const LIEN_EXEMPLE = 'https://drive.google.com/drive/folders/exemple-';
  const estExemple = (url) => String(url || '').startsWith(LIEN_EXEMPLE);
  const lienPhotos = (url, texte, classe = 'btn petit') => (estExemple(url)
    ? `<button class="${classe}" type="button" data-action="photos-exemple">${texte}</button>`
    : `<a class="${classe}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${texte}</a>`);
  function blocPhotos() {
    const album = E.voyage.album;
    const etapes = R.trierEtapes(E.etapes).filter((x) => x.photos);
    if (!album && !etapes.length) {
      return groupe('photos', 'Photos du voyage', `<p class="mention">Range tes photos dans un dossier Google Drive et colle son lien dans <button class="btn lien" data-action="voyage">le voyage</button> ou dans une étape : il s'ouvre ensuite d'ici en un geste.</p>`);
    }
    return groupe('photos', 'Photos du voyage', `<div class="photos">${album ? lienPhotos(album, '<b>Album du voyage</b><span>Ouvrir le dossier</span>', 'photo-carte principal') : ''}${etapes.map((x) => lienPhotos(x.photos, `<b>${esc(x.lieu)}</b><span>${dateCourte(x.arrivee)}</span>`, 'photo-carte')).join('')}</div>`, etapes.length ? pluriel(etapes.length, 'étape') + ' avec un album' : '');
  }

  function vueApercu() {
    const t = auj();
    const v = E.voyage;
    const ph = R.phase(v, t);
    const n = R.resumeNuits(E);
    const ar = R.aReserver(E, t);
    const b = R.budget(E, B.postes);
    const pb = R.progression(E.bagages), pd = R.progression(E.documents);
    const rembours = R.quiDoitQuoi(E);
    const bandeau = {
      avant: `<p class="phase"><b>J−${ph.joursAvant}</b><span>avant le départ</span></p>`,
      pendant: `<p class="phase en-cours"><b>Jour ${ph.jour}</b><span>sur ${ph.total}</span></p>`,
      apres: '<p class="phase fini"><b>Terminé</b><span>place aux comptes</span></p>',
      sansDates: '',
    }[ph.etat];
    const jourMontre = ph.etat === 'pendant' ? t : ph.etat === 'avant' ? v.debut : null;
    const jours = jourMontre ? [R.programmeJour(E, jourMontre)] : [];
    if (ph.etat === 'pendant' && t < v.fin) jours.push(R.programmeJour(E, ajout(t, 1)));
    const tuiles = `<div class="tuiles">
      <div class="tuile" style="--c:var(--rouge)"><p class="surtitre">Nuits réservées</p><b>${n.reserve} / ${n.total}</b><span>${[n.aReserver ? `${n.aReserver} à réserver` : '', n.sans ? `${n.sans} sans toit` : ''].filter(Boolean).join(' · ') || 'toutes couvertes'}</span></div>
      <div class="tuile rond" style="--c:var(--jaune)"><p class="surtitre">À réserver</p><b>${ar.length}</b><span>${ar.filter((x) => x.urgent).length ? `dont ${ar.filter((x) => x.urgent).length} sous ${R.URGENT_JOURS} jours` : 'rien d\'urgent'}</span></div>
      <div class="tuile" style="--c:var(--bleu)"><p class="surtitre">Dépensé</p><b>${eur0(b.reel)}</b><span>sur ${eur0(b.prevu)} prévus · ${eur0(b.parPersonneReel)} / pers.</span></div>
      <div class="tuile rond" style="--c:var(--vert)"><p class="surtitre">Préparation</p><b>${pb.pct} %</b><span>des bagages · documents ${pd.fait}/${pd.total}</span></div>
    </div>`;
    return `${carteDemarrage()}${enTete(esc(v.nom || 'Mon voyage'), resumeVoyage(), `<button class="btn petit" data-action="voyage">Modifier le voyage</button><button class="btn petit" data-action="copier-itineraire">Copier l'itinéraire</button>`)}
      ${bandeau}
      ${R.cheminTexte(E, B.modes) ? `<p class="chemin">${esc(R.cheminTexte(E, B.modes))}</p>` : ''}
      ${resumeControles('apercu')}
      ${tuiles}
      ${alertes()}
      ${E.etapes.length || E.nuits.length ? '' : `<div style="margin-top:24px">${videEtat('Le voyage est vide', 'Commence par les étapes (où dors-tu, combien de nuits), puis les hébergements et les transports entre deux étapes.', bouton('nouvelle-etape', 'Ajouter une étape', 'primaire'))}</div>`}
      <div class="colonnes-apercu">
        <div>
          ${jours.length ? groupe('apercu-jours', ph.etat === 'pendant' ? 'Aujourd\'hui et demain' : 'Le premier jour', `<div class="jours">${jours.map((j) => carteJour(j, t, true)).join('')}</div>`) : ''}
          ${ph.etat === 'apres' ? `<h2 class="titre-section">Le voyage est fini</h2><p class="intro">Saisis les dernières dépenses, réglez les remboursements, puis archive le voyage dans les Réglages pour en préparer un autre (tes listes de bagages sont gardées).</p>` : ''}
        </div>
        <div>
          ${groupe('a-reserver', 'À réserver', `${ar.length ? `<ul class="prochains">${ar.slice(0, 7).map((x) => `<li><span class="date-pastille ${x.urgent ? 'retard' : ''}"><b>${x.date ? versDate(x.date).getDate() : '?'}</b>${x.date ? fmt(x.date, { month: 'short' }).replace('.', '') : ''}</span><button class="lien-ligne" data-action="${x.type}" data-id="${x.id}"><b>${esc(x.titre)}</b><span>${{ nuit: 'Hébergement', transport: 'Transport', activite: 'Activité' }[x.type]}${x.montant ? ` · ${euros(x.montant)}` : ''}${x.urgent && x.joursAvant !== null ? ` · ${x.joursAvant < 0 ? 'date passée' : x.joursAvant === 0 ? 'aujourd\'hui' : `dans ${pluriel(x.joursAvant, 'jour')}`}` : ''}</span></button><button class="btn petit" data-action="marquer-reserve" data-type="${x.type}" data-id="${x.id}">Réservé</button></li>`).join('')}</ul>${ar.length > 7 ? `<p class="mention" style="margin-top:8px">Et ${ar.length - 7} autre(s) dans l'itinéraire et le jour par jour.</p>` : ''}` : '<div class="vide-etat petit"><h3>Tout est réservé</h3><p>Rien n\'attend de réservation dans ton plan.</p></div>'}`, ar.length ? 'du plus proche au plus lointain' : '')}
          ${R.aPayer(E).length ? groupe('a-payer', 'À payer sur place', `<ul class="prochains">${R.aPayer(E).map((x) => `<li><span class="date-pastille"><b>${x.date ? versDate(x.date).getDate() : '?'}</b>${x.date ? fmt(x.date, { month: 'short' }).replace('.', '') : ''}</span><button class="lien-ligne" data-action="nuit" data-id="${x.id}"><b>${esc(x.nom)}</b><span>Reste après acompte</span></button><span class="nb">${euros(x.reste)}</span></li>`).join('')}</ul>`) : ''}
          ${blocPhotos()}
          ${groupe('qui-doit', 'Qui doit quoi', E.voyageurs.length < 2 ? '<p class="mention">Un seul voyageur : rien à partager.</p>' : rembours.length ? `<ul class="prochains">${rembours.map((x) => `<li><span class="pastille-rond"></span><span><b>${esc(nomVoyageur(x.de))}</b> doit <b>${euros(x.montant)}</b> à <b>${esc(nomVoyageur(x.a))}</b></span><button class="btn petit" data-action="rembourse" data-de="${x.de}" data-a="${x.a}" data-montant="${x.montant}">Fait</button></li>`).join('')}</ul>` : '<p class="mention">Personne ne doit rien : les comptes sont à zéro.</p>')}
        </div>
      </div>
      ${AVERTISSEMENT}`;
  }

  // ---------- Premiers pas (démo personnalisée) ----------
  // Trois gestes, chacun coché dès qu'il est fait : voir la journée, noter une dépense, cocher un bagage.
  const GESTES = [
    ['jours', 'Voir le programme d\'aujourd\'hui', 'Ouvre <b>Jour par jour</b> : la route, les balades et la nuit du jour, sur une seule carte.', '<button class="btn petit primaire" data-action="vue" data-vue="jours" data-defiler="aujourdhui">Jour par jour</button>'],
    ['depense', 'Noter une dépense', 'Un plein, des croquettes, une aire : montant et poste, le budget se met à jour tout seul.', '<button class="btn petit primaire" data-action="nouvelle-depense">Ajouter une dépense</button>'],
    ['preparer', 'Cocher ce qui est prêt', 'Dans <b>Préparer</b>, les bagages du van et des chiens, et les papiers à emporter.', '<button class="btn petit primaire" data-action="vue" data-vue="preparer">Préparer</button>'],
  ];
  function carteDemarrage() {
    const pp = E.premiersPas;
    if (!pp || pp.masque) return '';
    const faits = GESTES.filter(([id]) => pp[id]).length;
    const avant = R.phase(E.voyage, auj()).etat === 'avant';
    return `<section class="demarrage" aria-labelledby="demarrage-titre">
      <div class="demarrage-tete"><h2 id="demarrage-titre">Bonjour ${esc(E.prenom || '')}&nbsp;! Prise en main en 3 gestes</h2><span class="demarrage-compte">${faits}/${GESTES.length}</span></div>
      <p>Voici un voyage d'exemple déjà rempli : ${['catalogne', 'espagne'].includes(E.demoProfil) ? 'ton road trip en Catalogne en van avec les deux chiens, avec des idées d\'activités à chaque étape' : 'six semaines en van avec deux chiens'}. Tout se modifie ; rien n'est envoyé nulle part.</p>
      <ol>${GESTES.map(([id, titre, texte, action]) => `<li class="${pp[id] ? 'fait' : ''}"><span class="demarrage-num">${pp[id] ? '✓' : GESTES.findIndex(([g]) => g === id) + 1}</span><div><b>${id === 'jours' && avant ? 'Voir le programme jour par jour' : titre}</b><span>${id === 'jours' && avant ? 'Ouvre <b>Jour par jour</b> : la route, les balades et la nuit de chaque journée, sur une seule carte.' : texte}</span>${pp[id] ? '' : `<div class="actions">${action}</div>`}</div></li>`).join('')}</ol>
      <div class="demarrage-pied"><button class="btn petit" data-action="tutoriel">Le guide complet</button><button class="btn petit" data-action="demarrage-masquer">${faits === GESTES.length ? 'C\'est bon, j\'ai compris' : 'Masquer'}</button></div>
    </section>`;
  }
  function gesteFait(id) {
    if (!E?.premiersPas || E.premiersPas[id]) return;
    E.premiersPas[id] = true; sauver();
  }

  // ---------- Itinéraire ----------
  function vueItineraire() {
    const t = auj();
    const etapes = R.trierEtapes(E.etapes);
    const n = R.resumeNuits(E);
    const nuits = [...E.nuits].sort((a, b) => (a.arrivee || '9').localeCompare(b.arrivee || '9'));
    const transports = [...E.transports].sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.heure || '').localeCompare(b.heure || ''));
    const it = R.itineraire(E, B.modes);
    const actions = `${bouton('nouvelle-etape', 'Étape', 'primaire petit')}${bouton('nouvelle-nuit', 'Hébergement', 'petit')}${bouton('nouveau-transport', 'Transport', 'petit')}`;
    const ligneEtape = (x, extra = '') => `<button class="lien-ligne" data-action="etape" data-id="${x.id}"><b>${esc(x.lieu)}</b><span>${dateCourte(x.date)} → ${dateCourte(x.depart)} · ${x.nuits ? nuitsTxt(x.nuits) : 'de passage'}${extra}</span></button>`;
    const hebTxt = (l) => (l.length ? ` · ${l.map((h) => esc(h.nom)).join(', ')}` : '');
    const ctrlBloc = (b) => b.etapes.flatMap((e) => R.controlesDeLEtape(CTRL, e.id));
    // Bloc de nuits consécutives (même lieu ou même hébergement) : une ligne de tête et le détail de chaque étape.
    const blocEtapes = (b) => b.etapes.length === 1
      ? `<li class="fil-etape"><span class="fil-point">${b.numero}</span>${ligneEtape(b, hebTxt(b.hebergements))}<span class="act-fin">${b.photos ? lienPhotos(b.photos, 'Photos', 'btn petit') : ''}${pastilleNiveau(ctrlBloc(b))}</span></li>`
      : `<li class="fil-etape fil-groupe"><span class="fil-point">${b.numero}</span><div class="fil-groupe-corps"><button class="lien-ligne" data-action="etape" data-id="${b.etapes[0].id}"><b>${esc(b.lieux.join(' · '))}</b><span>${dateCourte(b.date)} → ${dateCourte(b.depart)} · ${nuitsTxt(b.nuits)} d'affilée${hebTxt(b.hebergements)}</span></button><ul class="fil-nuits">${b.etapes.map((e) => `<li><span class="fil-trait court"></span><button class="lien-ligne" data-action="etape" data-id="${e.id}"><span>${esc(e.lieu)} · ${dateCourte(e.date)} → ${dateCourte(e.depart)} · ${e.nuits ? nuitsTxt(e.nuits) : 'de passage'}</span></button></li>`).join('')}</ul></div><span class="act-fin">${b.photos ? lienPhotos(b.photos, 'Photos', 'btn petit') : ''}${pastilleNiveau(ctrlBloc(b))}</span></li>`;
    // Nuitée : « Nuit du lun. 14 au mar. 15 déc. · hébergement · lieu · prix », statut et alertes comme un trajet.
    const periodeNuit = (n) => { const memeMois = n.date.slice(0, 7) === n.fin.slice(0, 7); return `${n.nuits > 1 ? `${nuitsTxt(n.nuits)} du` : 'Nuit du'} ${fmt(n.date, memeMois ? { weekday: 'short', day: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' })} au ${dateJour(n.fin)}`; };
    const ctrlNuit = (n) => (n.hebergements.length ? n.hebergements.flatMap((h) => R.controlesDe(CTRL, 'nuit', h.id)) : CTRL.filter((c) => c.type === 'nuit' && !c.id && c.date >= n.date && c.date < n.fin));
    const ligneNuitFil = (n) => `<li class="fil-transport fil-nuit"><span class="fil-icone-nuit" aria-hidden="true">${FORMES_CARTE.nuit('#DCA94A')}</span><button class="lien-ligne" ${n.hebergements.length ? `data-action="nuit" data-id="${n.hebergements[0].id}"` : `data-action="nouvelle-nuit" data-date="${n.date}"`}><span><b>${periodeNuit(n)}</b> · ${n.hebergements.length ? n.hebergements.map((h) => esc(h.nom)).join(' + ') : '<i>hébergement à trouver</i>'}${n.lieux.length ? ` · ${n.lieux.map(esc).join(', ')}` : ''}${n.prix ? ` · ${euros(n.prix)}` : ''}</span></button><span class="act-fin">${etiquetteStatut(n.statut)}${pastilleNiveau(ctrlNuit(n))}</span></li>`;
    const blocs = R.filAvecNuits(R.blocsItineraire(it), R.nuiteesItineraire(E));
    const fil = it.length ? `<ol class="fil">${blocs.map((x) => x.type === 'etape'
      ? blocEtapes(x)
      : x.type === 'nuit' ? ligneNuitFil(x)
      : `<li class="fil-transport"><span class="fil-trait"></span><button class="lien-ligne" data-action="transport" data-id="${x.id}"><span>${esc(x.mode)} · ${dateCourte(x.date)}${x.heure ? ` à ${x.heure}` : ''} · ${esc(x.de || '?')} → ${esc(x.vers || '?')}</span></button><span class="act-fin">${etiquetteStatut(x.statut)}${pastilleNiveau(R.controlesDe(CTRL, 'transport', x.id))}</span></li>`).join('')}</ol>` : '';
    const manquants = CTRL.filter((c) => c.type === 'transport' && !c.id);
    return `${enTete('Itinéraire', resumeVoyage(), actions)}
      ${R.cheminTexte(E, B.modes) ? `<p class="chemin">${esc(R.cheminTexte(E, B.modes))}</p>` : ''}
      ${resumeControles('itineraire', true)}
      ${alertes()}
      ${blocCarte()}
      <div class="colonnes-apercu">
        <div>
          ${groupe('etapes', 'Étapes et trajets', `${etapes.length ? fil : videEtat('Aucune étape', 'Une étape est un lieu où tu dors une ou plusieurs nuits : sa date d\'arrivée et de départ.', bouton('nouvelle-etape', 'Ajouter une étape', 'primaire'))}${manquants.length ? `<ul class="controles petit">${manquants.map(ligneControle).join('')}</ul>` : ''}`, pluriel(etapes.length, 'étape'))}
        </div>
        <div>
          ${groupe('nuit-par-nuit', 'Nuit par nuit', n.total ? `<div class="defile"><table class="tableau petit nuits-table"><thead><tr><th>Nuit</th><th>Étape</th><th>Hébergement</th><th>État</th></tr></thead><tbody>${n.detail.map((x) => `<tr class="${x.date < t ? 'passe' : ''}"><td class="nb">${dateJour(x.date)}</td><td>${x.etape ? esc(x.etape.lieu) : '<span class="mention">–</span>'}</td><td>${x.hebergements.length ? x.hebergements.map((h) => `<button class="btn lien" data-action="nuit" data-id="${h.id}">${esc(h.nom)}</button>`).join(' + ') : `<button class="btn lien" data-action="nouvelle-nuit" data-date="${x.date}">Ajouter</button>`}</td><td>${etiquetteStatut(x.statut)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mention">Indique les dates du voyage pour voir chaque nuit.</p>', `${n.reserve} réservée(s) sur ${n.total}`)}
        </div>
      </div>
      ${groupe('hebergements', 'Hébergements', nuits.length ? `<ul class="lignes-fac">${nuits.map(ligneNuit).join('')}</ul>` : '<p class="mention">Aucun hébergement : ajoute le lieu de chaque nuit, réservé ou à réserver.</p>', `${pluriel(E.nuits.length, 'hébergement')} · ${euros(E.nuits.reduce((s, h) => s + h.montant, 0))}`)}
      ${groupe('transports', 'Transports', transports.length ? `<ul class="lignes-fac">${transports.map(ligneTransport).join('')}</ul>` : '<p class="mention">Aucun transport : ajoute l\'aller, le retour et les trajets entre deux étapes.</p>', `${pluriel(E.transports.length, 'trajet')} · ${euros(E.transports.reduce((s, x) => s + x.prix, 0))}`)}
      ${AVERTISSEMENT}`;
  }

  // ---------- Carte de l'itinéraire (Leaflet, OpenStreetMap) ----------
  const FORMES_CARTE = {
    etape: (n, c) => `<svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="${c}" stroke="#fff" stroke-width="2.5"/><text x="15" y="19.5" text-anchor="middle" font-family="Outfit,system-ui,sans-serif" font-size="13" font-weight="700" fill="#fff">${n}</text></svg>`,
    nuit: (c) => `<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true"><rect x="2" y="2" width="18" height="18" rx="3" fill="${c}" stroke="#fff" stroke-width="2.5"/><path d="M6 14v-4h4v4M6 12h10v2" fill="none" stroke="#fff" stroke-width="1.6"/></svg>`,
    activite: (c) => `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 1.5 18.5 17h-17Z" fill="${c}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
    extremite: (c) => `<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="7" fill="#fff" stroke="${c}" stroke-width="3"/><circle cx="9" cy="9" r="2.5" fill="${c}"/></svg>`,
  };
  const COULEURS_NIVEAU = { rouge: '#B85E48', orange: '#C9821F', ok: '#4E8A5E' };
  function blocCarte() {
    if (!E.etapes.length && !E.activites.length && !E.nuits.length) return '';
    const sans = E.etapes.filter((e) => !R.aUnPoint(e)).length + E.activites.filter((a) => a.date && !R.aUnPoint(a)).length + E.nuits.filter((h) => !R.aUnPoint(h)).length;
    const nb = (l) => l.filter(R.aUnPoint).length;
    const corps = window.L
      ? `<div id="carte-voyage" class="carte-voyage" role="region" aria-label="Carte du voyage : étapes, trajets, hébergements et activités"></div>
        <p class="legende-carte"><span>${FORMES_CARTE.etape('1', '#3F6A94')} Étape, dans l'ordre</span><span><i class="trait-route"></i> Route (France)</span><span><i class="trait-carte"></i> À vol d'oiseau (étranger ou route indisponible)</span><span>${FORMES_CARTE.nuit('#DCA94A')} Hébergement</span><span>${FORMES_CARTE.activite('#B85E48')} Activité</span><span>${FORMES_CARTE.extremite('#3F6A94')} Départ ou arrivée d'un trajet</span></p>
        ${sans ? `<p class="mention">${pluriel(sans, 'lieu')} sans adresse choisie dans les propositions : ${sans > 1 ? 'ils ne sont' : 'il n\'est'} pas sur la carte. Ouvre la fiche et choisis une adresse proposée.</p>` : ''}`
      : '<p class="mention">Carte indisponible hors connexion : les lieux restent dans les listes ci-dessous.</p>';
    return groupe('carte', 'Carte du voyage', corps, `${pluriel(nb(E.etapes), 'étape')} · ${pluriel(nb(E.activites), 'activité')} placées`, 'bloc-carte');
  }
  let pointsCarte = [];
  function cadrerCarte() {
    if (!carte) return;
    if (pointsCarte.length > 1) carte.fitBounds(L.latLngBounds(pointsCarte), { padding: [28, 28], maxZoom: 12 });
    else if (pointsCarte.length === 1) carte.setView(pointsCarte[0], 11);
    else carte.setView([46.6, 2.4], 5);
  }
  const ficheCarte = (surtitre, titre, detail, action, id, ctrl) => `<div class="fiche-carte"><p class="surtitre">${surtitre}</p><b>${esc(titre)}</b>${detail ? `<span>${esc(detail)}</span>` : ''}<div class="rang">${pastilleNiveau(ctrl)}<button class="btn petit" data-action="${action}" data-id="${id}">Ouvrir la fiche</button></div></div>`;
  // ---------- Tracés routiers IGN : cache sur l'appareil, appels un par un, repli à vol d'oiseau ----------
  const STYLE_OISEAU = { color: '#3F6A94', weight: 3, opacity: 0.8, dashArray: '2 8', lineCap: 'round' };
  const STYLE_ROUTE = { color: '#3F6A94', weight: 4, opacity: 0.85, lineCap: 'round', lineJoin: 'round' };
  const JOUR = 864e5;
  let routes = null;
  const cacheRoutes = () => { if (!routes) { const x = stock.lire(CLE_ROUTES); routes = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } return routes; };
  // Valeur gardée : tracé [[lat, lon]…], ou 0 si le trajet est hors couverture (revérifié après 30 jours).
  function routeEnCache(a, b) {
    const x = cacheRoutes()[R.cleTrajet(a, b)];
    if (!x || Date.now() - x.t > (x.p ? 180 : 30) * JOUR) return undefined;
    return x.p || null;
  }
  function garderRoute(a, b, p) {
    const c = cacheRoutes();
    c[R.cleTrajet(a, b)] = { t: Date.now(), p };
    const cles = Object.keys(c);
    if (cles.length > 120) cles.sort((k, l) => c[k].t - c[l].t).slice(0, cles.length - 120).forEach((k) => delete c[k]);
    stock.ecrire(CLE_ROUTES, c);
  }
  // Tracé routier d'un trajet : tableau de points, null si hors couverture, undefined si le service n'a pas répondu.
  async function routeIgn(a, b) {
    const deja = routeEnCache(a, b);
    if (deja !== undefined) return deja;
    if (R.distanceKm(a, b) < 0.3 || !R.dansCadreFrance(a) || !R.dansCadreFrance(b)) { garderRoute(a, b, 0); return null; }
    const ctrl = new AbortController();
    const minuterie = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch(`${API_ITINERAIRE}?resource=bdtopo-osrm&profile=car&optimization=fastest&getSteps=false&geometryFormat=geojson&start=${a.lon},${a.lat}&end=${b.lon},${b.lat}`, { signal: ctrl.signal });
      if (!r.ok) { if (r.status >= 400 && r.status < 500 && r.status !== 429) garderRoute(a, b, 0); return r.status === 429 ? undefined : null; }
      const p = R.lireItineraireIgn(await r.json(), a, b);
      garderRoute(a, b, p || 0);
      return p;
    } catch { return undefined; } finally { clearTimeout(minuterie); }
  }
  async function tracerRoutes(c, troncons) {
    const ajouterAttribution = () => { if (!c._attribIgn) { c.attributionControl.addAttribution(ATTRIBUTION_IGN); c._attribIgn = true; } };
    if (troncons.some((t) => t.route)) ajouterAttribution();
    if (!navigator.onLine) return;
    for (const t of troncons) {
      if (t.route || routeEnCache(t.a, t.b) !== undefined) continue;
      const p = await routeIgn(t.a, t.b);
      if (carte !== c) return; // carte refaite entre-temps
      if (!p) continue;
      t.ligne.remove();
      t.ligne = L.polyline(p, STYLE_ROUTE).addTo(c);
      t.route = true;
      ajouterAttribution();
    }
  }
  function monterCarte() {
    const zone = $('#carte-voyage');
    if (!zone || !window.L) return;
    carte = L.map(zone, { scrollWheelZoom: false, tap: false });
    L.tileLayer(TUILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(carte);
    pointsCarte = [];
    const icone = (html, taille, ancre = [taille / 2, taille / 2]) => L.divIcon({ html, className: 'epingle', iconSize: [taille, taille], iconAnchor: ancre, popupAnchor: [ancre[0] - taille / 2, -ancre[1]] });
    const etapes = R.trierEtapes(E.etapes).filter((e) => e.arrivee);
    const numeros = R.numerosEtapes(E, B.modes);
    // Tracé dans l'ordre du voyage : départ du premier trajet, étapes, arrivée du dernier (maison au retour…).
    const trace = [];
    const ajouterTrace = (p) => { if (!p) return; const d = trace[trace.length - 1]; if (!d || Math.abs(d[0] - p.lat) > 1e-4 || Math.abs(d[1] - p.lon) > 1e-4) trace.push([p.lat, p.lon]); };
    for (const x of R.itineraire(E, B.modes)) {
      if (x.type === 'etape') { const e = E.etapes.find((y) => y.id === x.id); ajouterTrace(R.aUnPoint(e) ? e : null); }
      else { const t = E.transports.find((y) => y.id === x.id); ajouterTrace(R.pointDe(t)); ajouterTrace(R.pointVers(t)); }
    }
    // Chaque tronçon part à vol d'oiseau, puis prend le tracé routier de l'IGN quand il est connu (France).
    const troncons = [];
    for (let i = 1; i < trace.length; i++) {
      const a = { lat: trace[i - 1][0], lon: trace[i - 1][1] }, b = { lat: trace[i][0], lon: trace[i][1] };
      const route = routeEnCache(a, b);
      const ligne = route ? L.polyline(route, STYLE_ROUTE).addTo(carte) : L.polyline([trace[i - 1], trace[i]], STYLE_OISEAU).addTo(carte);
      troncons.push({ a, b, ligne, route: !!route });
    }
    tracerRoutes(carte, troncons);
    // Les petites épingles (hébergement, activité, départ ou arrivée) posées sous une étape sont écartées pour rester visibles.
    const satellites = [];
    const centres = [];
    const satellite = (ll, html, taille, dir, options) => { const m = L.marker(ll, { icon: icone(html, taille), ...options }).addTo(carte); satellites.push({ m, html, taille, dir, ancre: '' }); return m; };
    const placeEtape = (p) => etapes.some((e) => R.aUnPoint(e) && Math.abs(e.lat - p.lat) < 0.005 && Math.abs(e.lon - p.lon) < 0.005);
    for (const t of E.transports.filter((y) => y.date)) {
      const ctrl = R.controlesDe(CTRL, 'transport', t.id);
      for (const [p, sens] of [[R.pointDe(t), 'Départ'], [R.pointVers(t), 'Arrivée']]) {
        if (!p || placeEtape(p)) continue;
        satellite([p.lat, p.lon], FORMES_CARTE.extremite('#3F6A94'), 18, [0.71, 0.71], { title: `${sens} : ${sens === 'Départ' ? t.de : t.vers}`, zIndexOffset: 550 })
          .bindPopup(ficheCarte(`${sens} du trajet · ${t.date ? dateCourte(t.date) : 'sans date'}`, sens === 'Départ' ? t.de : t.vers, `${libMode(t.mode)} · ${t.de || '?'} → ${t.vers || '?'}`, 'transport', t.id, ctrl));
        pointsCarte.push([p.lat, p.lon]);
      }
    }
    for (const h of E.nuits.filter(R.aUnPoint)) {
      const ctrl = R.controlesDe(CTRL, 'nuit', h.id);
      satellite([h.lat, h.lon], FORMES_CARTE.nuit('#DCA94A'), 22, [0.71, -0.71], { title: h.nom, zIndexOffset: 600 })
        .bindPopup(ficheCarte(`Hébergement · ${h.arrivee ? `${dateCourte(h.arrivee)} → ${dateCourte(h.depart)}` : 'sans date'}`, h.nom, h.adresse, 'nuit', h.id, ctrl));
      pointsCarte.push([h.lat, h.lon]);
    }
    for (const a of E.activites.filter(R.aUnPoint)) {
      const ctrl = R.controlesDe(CTRL, 'activite', a.id);
      satellite([a.lat, a.lon], FORMES_CARTE.activite(COULEURS_NIVEAU[R.pire(ctrl)] === COULEURS_NIVEAU.ok ? '#B85E48' : COULEURS_NIVEAU[R.pire(ctrl)]), 20, [-0.71, -0.71], { title: a.titre, zIndexOffset: 550 })
        .bindPopup(ficheCarte(`Activité · ${a.date ? dateJour(a.date) : 'sans date'}${a.heure ? ` · ${a.heure}${a.fin ? `–${a.fin}` : ''}` : ''}`, a.titre, a.adresse || a.lieu, 'activite', a.id, ctrl));
      pointsCarte.push([a.lat, a.lon]);
    }
    const dejaNumerotes = new Set();
    etapes.forEach((e) => {
      if (!R.aUnPoint(e)) return;
      const n = numeros[e.id];
      const ctrl = R.controlesDeLEtape(CTRL, e.id);
      L.marker([e.lat, e.lon], { icon: icone(FORMES_CARTE.etape(n, COULEURS_NIVEAU[R.pire(ctrl)] === COULEURS_NIVEAU.ok ? '#3F6A94' : COULEURS_NIVEAU[R.pire(ctrl)]), 30), title: e.lieu, zIndexOffset: dejaNumerotes.has(n) ? 450 : 500 }).addTo(carte)
        .bindPopup(ficheCarte(`Étape ${n} · ${dateCourte(e.arrivee)} → ${dateCourte(e.depart)}`, e.lieu, R.nuitsEtape(e) ? nuitsTxt(R.nuitsEtape(e)) : 'de passage', 'etape', e.id, ctrl));
      dejaNumerotes.add(n);
      centres.push(L.latLng(e.lat, e.lon));
      pointsCarte.push([e.lat, e.lon]);
    });
    const ecarter = () => {
      const pe = centres.map((ll) => carte.latLngToLayerPoint(ll));
      for (const x of satellites) {
        const p = carte.latLngToLayerPoint(x.m.getLatLng());
        const min = 15 + x.taille / 2 + 3; // rayon de l'étape + demi-épingle + marge
        let proche = null, d = Infinity;
        for (const q of pe) { const dd = p.distanceTo(q); if (dd < d) { d = dd; proche = q; } }
        let ax = x.taille / 2, ay = x.taille / 2;
        if (proche && d < min) {
          let [vx, vy] = d < 2 ? x.dir : [(p.x - proche.x) / d, (p.y - proche.y) / d];
          ax += p.x - (proche.x + vx * min); ay += p.y - (proche.y + vy * min);
        }
        const cle = `${Math.round(ax)},${Math.round(ay)}`;
        if (cle !== x.ancre) { x.ancre = cle; x.m.setIcon(icone(x.html, x.taille, [Math.round(ax), Math.round(ay)])); }
      }
    };
    carte.on('zoomend viewreset', ecarter);
    cadrerCarte();
    ecarter();
  }

  // ---------- Jour par jour ----------
  function vueJours() {
    const t = auj();
    const p = R.programme(E);
    const hors = R.horsProgramme(E);
    const reste = [...hors.transports.map(puceTransport), ...hors.activites.map(puceActivite)];
    return `${enTete('Jour par jour', resumeVoyage(), `${bouton('nouvelle-activite', 'Activité', 'primaire petit')}<button class="btn petit" data-action="imprimer">Imprimer le programme</button><button class="btn petit" data-action="copier-itineraire">Copier en texte</button>`)}
      ${resumeControles('jours', true)}
      ${p.length ? `<div class="rang plier-tout"><button class="btn petit" data-action="voir-tout-plier">Tout replier</button><button class="btn petit" data-action="voir-tout-deplier">Tout déplier</button></div><div class="jours">${p.map((j) => carteJour(j, t)).join('')}</div>` : videEtat('Pas de dates', 'Indique les dates du voyage pour obtenir le programme jour par jour.', '<button class="btn primaire" data-action="voyage">Modifier le voyage</button>')}
      ${reste.length ? groupe('hors-programme', 'Sans date ou hors du voyage', `<ul class="activites hors">${reste.join('')}</ul>`, 'À placer dans un jour') : ''}
      ${AVERTISSEMENT}`;
  }

  // ---------- Budget ----------
  function vueBudget() {
    const b = R.budget(E, B.postes);
    const sous = [['postes', 'Prévu et réel'], ['depenses', 'Dépenses'], ['comptes', 'Qui doit quoi']];
    const nav = `<div class="filtres" role="group" aria-label="Partie du budget">${sous.map(([id, nom]) => `<button class="filtre" data-action="sous-budget" data-o="${id}" aria-pressed="${ongletBudget === id}">${nom}</button>`).join('')}</div>`;
    const corps = { postes: budgetPostes, depenses: budgetDepenses, comptes: budgetComptes }[ongletBudget](b);
    return `${enTete('Budget', `${eur0(b.reel)} dépensés sur ${eur0(b.prevu)} prévus · ${pluriel(E.voyageurs.length, 'voyageur')}`, `${bouton('nouvelle-depense', 'Dépense', 'primaire petit')}`)}
      ${nav}${corps}${AVERTISSEMENT}`;
  }

  function budgetPostes(b) {
    const max = Math.max(1, ...b.lignes.map((l) => Math.max(l.prevu, l.reel)));
    const lignes = b.lignes.filter((l) => l.prevu || l.reel);
    const graph = lignes.length ? `<figure class="graphique" aria-label="Prévu et réel par poste"><div class="barres-cats">${lignes.map((l) => `
      <div class="barre-cat ${l.depasse ? 'depasse' : ''}" tabindex="0" data-info="<b>${esc(l.nom)}</b>Prévu ${euros(l.prevu)}${l.duPlan ? ` (dont ${euros(l.duPlan)} du plan)` : ''}<br>Réel ${euros(l.reel)}<br>${l.ecart > 0 ? `Dépassement ${euros(l.ecart)}` : `Reste ${euros(-l.ecart)}`}">
        <span class="bc-nom">${esc(l.nom)}${l.depasse ? ' <span class="etiquette rouge">Dépassé</span>' : ''}</span>
        <span class="bc-piste"><span class="bc-prevu" style="width:${(l.prevu / max) * 100}%"></span><span class="bc-barre" style="width:${(l.reel / max) * 100}%"></span></span>
        <span class="bc-val">${eur0(l.reel)}<small>sur ${eur0(l.prevu)}</small></span>
      </div>`).join('')}</div>
      <p class="legende-cal"><span><span class="pastille-l"></span> Réel (dépenses saisies)</span><span><span class="pastille-l prevu"></span> Prévu (plan et montants saisis)</span></p>
      <div class="infobulle" hidden></div></figure>` : videEtat('Pas encore de budget', 'Ajoute des hébergements, des transports et des activités avec leur prix, ou saisis des montants prévus par poste.', '<button class="btn primaire" data-action="prevus">Saisir le prévu</button>');
    return `<div class="tuiles" style="margin-top:16px">
        <div class="tuile" style="--c:var(--bleu)"><p class="surtitre">Prévu</p><b>${eur0(b.prevu)}</b><span>${eur0(b.parPersonnePrevu)} par personne</span></div>
        <div class="tuile rond" style="--c:var(--jaune)"><p class="surtitre">Réel</p><b>${eur0(b.reel)}</b><span>${eur0(b.parPersonneReel)} par personne</span></div>
        <div class="tuile" style="--c:var(--rouge)"><p class="surtitre">Écart</p><b>${b.ecart > 0 ? '+' : b.ecart < 0 ? '−' : ''}${eur0(Math.abs(b.ecart))}</b><span>${b.ecart > 0 ? 'au-dessus du prévu' : 'sous le prévu'}</span></div>
        <div class="tuile rond" style="--c:var(--vert)"><p class="surtitre">Déjà réservé</p><b>${eur0(b.engage)}</b><span>engagé dans le plan</span></div>
      </div>
      ${groupe('budget-postes', 'Par poste', `<div class="rang" style="margin-bottom:12px"><button class="btn petit" data-action="prevus">Modifier le prévu</button></div>
      ${graph}
      <details class="tableau-details"><summary>Voir le tableau</summary><div class="defile"><table class="tableau"><thead><tr><th>Poste</th><th class="nb">Prévu</th><th class="nb">Réel</th><th class="nb">Écart</th></tr></thead><tbody>${b.lignes.map((l) => `<tr><td>${esc(l.nom)}</td><td class="nb">${euros(l.prevu)}</td><td class="nb">${euros(l.reel)}</td><td class="nb">${euros(l.ecart)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="nb">${euros(b.prevu)}</td><td class="nb">${euros(b.reel)}</td><td class="nb">${euros(b.ecart)}</td></tr><tr><td>Par personne</td><td class="nb">${euros(b.parPersonnePrevu)}</td><td class="nb">${euros(b.parPersonneReel)}</td><td></td></tr></tfoot></table></div></details>
      <p class="aide" style="margin-top:16px">Le prévu des transports, hébergements et activités vient du plan (prix de chaque élément) ; ajoute les autres postes (repas, courses…) avec « Modifier le prévu ». Le réel, ce sont les dépenses saisies.</p>`)}`;
  }

  function budgetDepenses() {
    const liste = [...E.depenses].filter((d) => !filtrePoste || d.poste === filtrePoste).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.modifLe || '').localeCompare(a.modifLe || ''));
    const postesUtilises = B.postes.filter((p) => E.depenses.some((d) => d.poste === p.id));
    const filtres = `<div class="filtres" style="margin-top:12px" role="group" aria-label="Filtrer par poste"><button class="filtre" data-action="filtre-poste" data-p="" aria-pressed="${!filtrePoste}">Tous <small>${E.depenses.length}</small></button>${postesUtilises.map((p) => `<button class="filtre" data-action="filtre-poste" data-p="${p.id}" aria-pressed="${filtrePoste === p.id}">${esc(p.nom)} <small>${E.depenses.filter((d) => d.poste === p.id).length}</small></button>`).join('')}</div>`;
    const ligne = (d) => {
      const q = R.quotesDepense(d, E.voyageurs);
      const pour = Object.keys(q).filter((id) => q[id] > 0);
      return `<li class="ligne-fac"><button class="ligne-info" data-action="depense" data-id="${d.id}"><b>${esc(d.libelle)}</b>
        <span class="ligne-detail">${d.date ? dateJour(d.date) : 'Sans date'} · ${esc(poste(d.poste).nom)} · payé par ${esc(nomVoyageur(d.payeur))}</span>
        <span class="ligne-detail">Pour ${pour.length === E.voyageurs.length ? 'tout le monde' : pour.map((id) => esc(nomVoyageur(id))).join(', ')}${d.repartition.mode !== 'egale' ? ' (parts inégales)' : ''}</span></button>
        <div class="ligne-droite"><span class="ligne-cout"><b>${euros(d.montant)}</b></span></div></li>`;
    };
    return `${filtres}
      ${groupe('budget-depenses', 'Dépenses', liste.length ? `<ul class="lignes-fac">${liste.map(ligne).join('')}</ul>` : videEtat('Aucune dépense', 'Saisis chaque dépense pendant le voyage : qui a payé, combien, pour qui. Les éléments du plan (hébergements, transports, activités) s\'ajoutent aussi depuis leur fiche.', bouton('nouvelle-depense', 'Ajouter une dépense', 'primaire')), `${pluriel(liste.length, 'dépense')} · ${euros(liste.reduce((s, d) => s + d.montant, 0))}`)}
      <div class="rang" style="margin-top:16px"><button class="btn petit" data-action="csv">Exporter en CSV</button></div>`;
  }

  function budgetComptes() {
    if (E.voyageurs.length < 2) return `<div style="margin-top:16px">${videEtat('Un seul voyageur', 'Ajoute tes compagnons de route dans les Réglages pour partager les dépenses et savoir qui doit quoi.', '<button class="btn primaire" data-action="reglages">Ouvrir les réglages</button>')}</div>`;
    const pv = R.parVoyageur(E);
    const rembours = R.quiDoitQuoi(E);
    const virements = [...E.virements].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return `${groupe('remboursements', 'Remboursements à faire', rembours.length ? `<ul class="prochains">${rembours.map((x) => `<li><span class="pastille-rond"></span><span><b>${esc(nomVoyageur(x.de))}</b> doit <b>${euros(x.montant)}</b> à <b>${esc(nomVoyageur(x.a))}</b></span><button class="btn petit" data-action="rembourse" data-de="${x.de}" data-a="${x.a}" data-montant="${x.montant}">Marquer remboursé</button></li>`).join('')}</ul>` : '<div class="vide-etat petit"><h3>Les comptes sont à zéro</h3><p>Personne ne doit rien à personne.</p></div>', rembours.length ? `${pluriel(rembours.length, 'virement')}, le minimum possible` : '')}
      ${groupe('par-voyageur', 'Par voyageur', `<div class="defile"><table class="tableau"><thead><tr><th>Voyageur</th><th class="nb">A payé</th><th class="nb">Sa part</th><th class="nb">Solde</th></tr></thead><tbody>${pv.map((x) => `<tr><td>${esc(x.nom)}</td><td class="nb">${euros(x.paye)}</td><td class="nb">${euros(x.part)}</td><td class="nb"><b>${x.solde > 0 ? `on lui doit ${euros(x.solde)}` : x.solde < 0 ? `doit ${euros(-x.solde)}` : 'à zéro'}</b></td></tr>`).join('')}</tbody></table></div>
      <p class="aide" style="margin-top:12px">Le solde tient compte des remboursements déjà faits. Calcul identique au template Gestion Dépenses Communes : répartition au centime, nombre minimal de virements.</p>`)}
      ${groupe('virements-faits', 'Remboursements faits', virements.length ? `<ul class="journal">${virements.map((x) => `<li><span class="date-pastille"><b>${x.date ? versDate(x.date).getDate() : '?'}</b>${x.date ? fmt(x.date, { month: 'short' }).replace('.', '') : ''}</span><span>${esc(nomVoyageur(x.de))} → ${esc(nomVoyageur(x.a))} · <b>${euros(x.montant)}</b></span><button class="btn-suppr" data-action="suppr-virement" data-id="${x.id}" aria-label="Supprimer ce remboursement">×</button></li>`).join('')}</ul>` : '<p class="mention">Aucun remboursement enregistré.</p>', pluriel(virements.length, 'virement'))}
      <div class="rang" style="margin-top:12px"><button class="btn petit" data-action="nouveau-virement">${ICONES.plus}Remboursement</button></div>`;
  }

  // ---------- Préparer ----------
  function vuePreparer() {
    const pb = R.progression(E.bagages), pd = R.progression(E.documents);
    const groupes = [...B.bagages.map((l) => [l.id, l.nom]), ['', 'Mes ajouts']];
    const caseHtml = (type) => (x) => `<li class="${x.fait ? 'fait' : ''}"><label class="case"><input type="checkbox" data-action="cocher" data-type="${type}" data-id="${x.id}" ${x.fait ? 'checked' : ''}><span><span class="t">${esc(x.texte)}</span>${x.qui ? ` <small class="etiquette ciel">${esc(nomVoyageur(x.qui))}</small>` : ''}${x.detail ? `<small class="detail">${esc(x.detail)}</small>` : ''}</span></label><button class="btn-suppr" data-action="modifier-case" data-type="${type}" data-id="${x.id}" aria-label="Modifier « ${esc(x.texte)} »">…</button></li>`;
    const bagages = groupes.map(([id, nom]) => {
      const l = E.bagages.filter((b) => b.liste === id || (!id && !B.bagages.some((x) => x.id === b.liste)));
      if (!l.length) return '';
      const p = R.progression(l);
      const cle = `liste-${id || 'ajouts'}`;
      return `<section class="liste-cases pli${plis.has(cle) ? ' ferme' : ''}" data-pli="${cle}"><h3 class="pli-tete">${boutonPli(cle, `<span class="pli-titre">${esc(nom)} <span>${p.fait}/${p.total}</span></span>`)}</h3><ul class="pli-corps">${l.map(caseHtml('bagage')).join('')}</ul></section>`;
    }).join('');
    const barre = (p) => `<span class="progres" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.pct}%"></i></span>`;
    return `${enTete('Préparer', 'Documents à prévoir et bagages, à cocher au fur et à mesure.', `${bouton('nouveau-bagage', 'Bagage', 'petit')}<button class="btn petit" data-action="listes">Ajouter une liste</button><button class="btn petit" data-action="decocher">Tout décocher</button>`)}
      <div class="colonnes-apercu">
        <div>
          ${groupe('bagages', 'Bagages', `${barre(pb)}${E.bagages.length ? `<div class="grille-listes">${bagages}</div>` : videEtat('Aucune liste', 'Choisis un ou plusieurs types de séjour : la liste de bagages se prépare.', '<button class="btn primaire" data-action="listes">Ajouter une liste</button>')}`, `${pb.fait}/${pb.total} · ${pb.pct} %`)}
        </div>
        <div>
          ${groupe('documents', 'Documents à prévoir', `${barre(pd)}<section class="liste-cases"><ul>${E.documents.map(caseHtml('document')).join('')}</ul>
          <div class="rang" style="margin-top:8px"><button class="btn petit" data-action="nouveau-document">${ICONES.plus}Document</button></div></section>`, `${pd.fait}/${pd.total}`)}
          <div class="rgpd"><h2>Formalités : les sources officielles</h2><p>Papiers acceptés, durée de validité, visa, vaccins et précautions de santé dépendent du pays et de ta nationalité, et changent : rien n'est intégré ici. Vérifie-les avant de réserver, puis de nouveau avant de partir.</p><ul class="sources">${B.sources.map(([lb, u]) => `<li>${esc(lb)}<br><small>${esc(u)}</small></li>`).join('')}</ul><p><small>Adresses vérifiées le ${fmt(B.sourcesVerifieesLe)}.</small></p></div>
        </div>
      </div>
      ${AVERTISSEMENT}`;
  }

  // ---------- Infobulles ----------
  function brancherInfobulles() {
    document.querySelectorAll('.graphique').forEach((fig) => {
      const bulle = fig.querySelector('.infobulle');
      if (!bulle) return;
      const montrer = (el) => {
        fig.querySelectorAll('[data-info]').forEach((x) => x.classList.toggle('survol', x === el));
        bulle.innerHTML = el.dataset.info;
        bulle.hidden = false;
        const re = el.getBoundingClientRect(), rf = fig.getBoundingClientRect();
        let x = re.left - rf.left + re.width / 2 - bulle.offsetWidth / 2;
        x = Math.min(Math.max(8, x), rf.width - bulle.offsetWidth - 8);
        bulle.style.left = `${x}px`;
        bulle.style.top = `${Math.max(8, re.top - rf.top - bulle.offsetHeight - 6)}px`;
      };
      const cacher = () => { bulle.hidden = true; fig.querySelectorAll('.survol').forEach((x) => x.classList.remove('survol')); };
      fig.querySelectorAll('[data-info]').forEach((el) => {
        el.addEventListener('pointerenter', () => montrer(el));
        el.addEventListener('click', () => montrer(el));
        el.addEventListener('focus', () => montrer(el));
        el.addEventListener('blur', cacher);
      });
      fig.addEventListener('pointerleave', cacher);
    });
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
      if (d.dataset.garder) { delete d.dataset.garder; return; }
      d.close();
    });
    if (!d.open) d.showModal();
    d.scrollTop = 0;
    if (!estTel()) d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select,textarea')?.focus();
  }
  const piedEdition = (existe, type) => `<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>${existe ? `<button class="btn danger gauche" type="button" data-action="supprimer" data-type="${type}" data-id="${existe}">Supprimer</button>` : ''}`;
  const choixStatut = (nom, valeur, liste = R.STATUTS) => `<fieldset class="champ"><legend>Statut</legend><div class="choix-statut ${liste.length === 2 ? 'deux' : ''}">${liste.map((s) => `<label><input type="radio" name="${nom}" value="${s}" ${valeur === s ? 'checked' : ''}><span>${R.LIB_STATUT[s]}</span></label>`).join('')}</div></fieldset>`;
  const lireDate = (fd, k) => { const v = String(fd.get(k) || ''); return R.estDate(v) ? v : ''; };
  const enregistrer = (type, el, existe, message) => {
    retenir();
    toucher(el);
    if (existe) Object.assign(trouver(type, existe), el);
    else E[COLL[type]].push(el);
    sauver(); rendre();
    annulable(message);
  };
  // Ajout d'une dépense depuis un élément du plan.
  const boutonDepense = (type, el) => {
    if (!el || E.voyageurs.length === 0) return '';
    const lie = R.depenseLiee(E, el.id);
    const m = type === 'nuit' ? el.montant : el.prix;
    if (lie) return `<p class="aide">Dans les dépenses : ${euros(lie.montant)} payés par ${esc(nomVoyageur(lie.payeur))}. <button type="button" class="btn lien" data-action="depense" data-id="${lie.id}">Ouvrir la dépense</button></p>`;
    if (!m) return '';
    return `<div class="groupe"><h3>Payé ?</h3><p class="aide">Ajoute ce montant aux dépenses partagées (réel du budget, qui doit quoi).</p><div class="rang"><label class="champ" style="flex:1 1 180px">Payé par<select id="payeur-plan">${E.voyageurs.map((v) => `<option value="${v.id}">${esc(v.nom)}</option>`).join('')}</select></label><button type="button" class="btn petit" style="align-self:flex-end" data-action="vers-depense" data-type="${type}" data-id="${el.id}">Ajouter aux dépenses</button></div></div>`;
  };

  // ---------- Adresses : autocomplétion (France : IGN ; étranger : Photon, puis Nominatim) ----------
  // x : objet { lat, lon } déjà placé (ou null) ; pt : noms des champs cachés des coordonnées.
  const champAdresse = (nom, libelle, valeur, x, { aide = '', placeholder = 'Adresse, lieu, ville…', max = 200, requis = false, pt = ['lat', 'lon'] } = {}) => `<div class="champ champ-adresse">
      <label for="ac-${nom}">${libelle}${aide ? `<small>${aide}</small>` : ''}</label>
      <div class="autocompletion"><input id="ac-${nom}" name="${nom}" data-lat="${pt[0]}" data-lon="${pt[1]}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sugg-${nom}" aria-describedby="etat-${nom}" autocomplete="off" maxlength="${max}" ${requis ? 'required' : ''} value="${esc(valeur)}" placeholder="${esc(placeholder)}"><ul id="sugg-${nom}" class="suggestions" role="listbox" hidden></ul></div>
      <input type="hidden" name="${pt[0]}" value="${R.aUnPoint(x) ? x.lat : ''}"><input type="hidden" name="${pt[1]}" value="${R.aUnPoint(x) ? x.lon : ''}">
      <small class="etat-adresse ${R.aUnPoint(x) ? 'place' : ''}" id="etat-${nom}" aria-live="polite">${R.aUnPoint(x) ? 'Placé sur la carte.' : 'Tape 3 lettres puis choisis une proposition : le lieu se place sur la carte.'}</small>
    </div>`;
  const uniques = (l) => l.filter((x, i) => x && l.indexOf(x) === i);
  async function chercherIgn(q) {
    for (const base of API_IGN) {
      try {
        const r = await fetch(`${base}?q=${encodeURIComponent(q)}&limit=5&autocomplete=1`);
        if (!r.ok) continue;
        const j = await r.json();
        return (j.features || []).map((f) => ({ nom: f.properties.name || f.properties.label, libelle: f.properties.label, contexte: `${f.properties.context || ''}, France`, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], score: Number(f.properties.score) || 0 }));
      } catch { /* service suivant */ }
    }
    return null;
  }
  async function chercherPhoton(q) {
    try {
      const r = await fetch(`${API_PHOTON}?q=${encodeURIComponent(q)}&limit=6&lang=fr`);
      if (!r.ok) return null;
      const j = await r.json();
      return (j.features || []).map((f) => {
        const p = f.properties || {};
        const rue = [p.housenumber, p.street].filter(Boolean).join(' ');
        const ville = [p.postcode, p.city || p.town || p.village || p.district].filter(Boolean).join(' ');
        const nom = p.name || rue || ville || p.state || '';
        return { nom, libelle: uniques([nom, p.name ? rue : '', ville, p.country]).join(', '), contexte: uniques([p.county, p.state, p.country]).join(', '), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], score: 0.75 };
      });
    } catch { return null; }
  }
  async function chercherNominatim(q) {
    const r = await fetch(`${API_NOMINATIM}?format=jsonv2&limit=5&accept-language=fr&q=${encodeURIComponent(q)}`);
    if (!r.ok) throw new Error('indisponible');
    return (await r.json()).map((x) => ({ nom: x.name || x.display_name.split(',')[0], libelle: x.display_name, contexte: '', lat: Number(x.lat), lon: Number(x.lon), score: 0.7 }));
  }
  // Les adresses françaises bien reconnues par l'IGN passent devant ; sinon Photon (monde entier) d'abord.
  async function chercherLieux(q) {
    const [ign, photon] = await Promise.all([chercherIgn(q), chercherPhoton(q)]);
    let res = [...(ign || []).filter((x) => x.score >= 0.8), ...(photon || []), ...(ign || []).filter((x) => x.score < 0.8)];
    if (!ign && !photon) res = await chercherNominatim(q);
    else if (!res.length) { try { res = await chercherNominatim(q); } catch { /* aucun résultat */ } }
    const vus = new Set();
    return res.filter((x) => { const k = `${x.lat.toFixed(3)},${x.lon.toFixed(3)}|${R.sansAccent(x.nom)}`; if (vus.has(k)) return false; vus.add(k); return Number.isFinite(x.lat) && Number.isFinite(x.lon); }).slice(0, 6);
  }
  // court : garde le nom du lieu (étape) plutôt que l'adresse complète.
  function brancherAdresse(nom, { court = false } = {}) {
    const champ = $(`#ac-${nom}`), liste = $(`#sugg-${nom}`), etat = $(`#etat-${nom}`);
    if (!champ) return;
    const f = champ.form;
    const cLat = f.elements[champ.dataset.lat || 'lat'], cLon = f.elements[champ.dataset.lon || 'lon'];
    let resultats = [], actif = -1, minuterie = null, demande = 0;
    const fermer = () => { liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); actif = -1; };
    const montrer = () => {
      liste.innerHTML = resultats.map((r, i) => `<li id="sugg-${nom}-${i}" role="option" aria-selected="${i === actif}" data-i="${i}"><b>${esc(court ? r.nom : r.libelle)}</b><small>${esc(court ? r.libelle : r.contexte)}</small></li>`).join('');
      liste.hidden = !resultats.length;
      champ.setAttribute('aria-expanded', String(!!resultats.length));
      if (actif >= 0) champ.setAttribute('aria-activedescendant', `sugg-${nom}-${actif}`); else champ.removeAttribute('aria-activedescendant');
    };
    const choisir = (i) => {
      const r = resultats[i];
      if (!r) return;
      champ.value = (court ? r.nom : r.libelle).slice(0, Number(champ.maxLength) || 200);
      cLat.value = r.lat; cLon.value = r.lon;
      etat.textContent = 'Placé sur la carte.'; etat.classList.add('place');
      fermer();
      champ.closest('.champ')?.classList.remove('a-completer');
      champ.dispatchEvent(new Event('lieu-choisi', { bubbles: true }));
    };
    champ.addEventListener('input', () => {
      cLat.value = ''; cLon.value = '';
      etat.classList.remove('place');
      etat.textContent = 'Choisis une proposition pour placer le lieu sur la carte.';
      clearTimeout(minuterie);
      const q = champ.value.trim();
      if (q.length < 3) { resultats = []; return fermer(); }
      minuterie = setTimeout(async () => {
        const n = ++demande;
        etat.textContent = 'Recherche…';
        try {
          const r = await chercherLieux(q);
          if (n !== demande) return;
          resultats = r; actif = -1; montrer();
          etat.textContent = r.length ? `${pluriel(r.length, 'proposition')} : touche la bonne (ou flèches puis Entrée).` : 'Aucun lieu trouvé : précise la ville ou le pays. Le texte est gardé tel quel.';
        } catch { if (n === demande) etat.textContent = 'Service d\'adresses indisponible (hors connexion ?) : le texte est gardé, sans placement sur la carte.'; }
      }, 300);
    });
    champ.addEventListener('keydown', (e) => {
      if (liste.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); actif = (actif + 1) % resultats.length; montrer(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); actif = (actif - 1 + resultats.length) % resultats.length; montrer(); }
      else if (e.key === 'Enter') { e.preventDefault(); choisir(actif >= 0 ? actif : 0); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); }
    });
    liste.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); choisir(Number(li.dataset.i)); } });
    liste.addEventListener('touchend', (e) => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); choisir(Number(li.dataset.i)); } });
    champ.addEventListener('blur', () => setTimeout(fermer, 200));
  }
  const lirePoint = (fd) => ({ lat: fd.get('lat'), lon: fd.get('lon') });
  // Point déjà connu pour un nom de lieu (étape ou hébergement du voyage) : sert à pré-placer le départ ou l'arrivée d'un trajet.
  function pointDuLieu(nom) {
    const k = R.sansAccent(nom || '');
    if (!k) return null;
    const x = [...E.etapes, ...E.nuits].find((y) => R.aUnPoint(y) && [y.lieu, y.nom].some((v) => v && R.sansAccent(v) === k));
    return x ? { lat: x.lat, lon: x.lon } : null;
  }

  // ---------- Image d'une activité : photo (appareil ou galerie) réduite en JPEG, ou lien ----------
  function chargerImage(fichier) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(fichier);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('illisible')); };
      img.src = url;
    });
  }
  async function reduireImage(fichier) {
    const img = await chargerImage(fichier);
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new Error('illisible');
    const toile = document.createElement('canvas');
    const ctx = toile.getContext('2d');
    for (const [cote, q] of [[720, 0.72], [640, 0.66], [560, 0.6], [480, 0.55], [400, 0.5], [320, 0.45]]) {
      const k = Math.min(1, cote / Math.max(w, h));
      toile.width = Math.round(w * k); toile.height = Math.round(h * k);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, toile.width, toile.height);
      ctx.drawImage(img, 0, 0, toile.width, toile.height);
      const d = toile.toDataURL('image/jpeg', q);
      if (d.length <= R.IMAGE_MAX - 2000) return d;
    }
    throw new Error('trop lourde');
  }
  const champImage = (x) => {
    const img = x?.image || '';
    const estLien = img && !img.startsWith('data:');
    return `<fieldset class="champ champ-image"><legend>Image</legend>
      <div class="image-apercu" id="image-apercu">${img ? `<img src="${esc(img)}" alt="Image de l'activité" referrerpolicy="no-referrer">` : '<span>Aucune image</span>'}</div>
      <input type="hidden" name="image" value="${img && !estLien ? esc(img) : ''}">
      <div class="rang"><label class="btn petit fichier">Photo ou galerie<input type="file" accept="image/*" id="image-fichier"></label><button type="button" class="btn petit" id="image-retirer" ${img ? '' : 'hidden'}>Retirer l'image</button></div>
      <label class="champ">Ou le lien d'une image<input type="url" name="imageLien" maxlength="500" inputmode="url" placeholder="https://…/photo.jpg" value="${estLien ? esc(img) : ''}"></label>
      <small class="aide" id="image-etat">Une photo est réduite (environ 60 Ko) et enregistrée avec le voyage, sur tous tes appareils.</small>
    </fieldset>`;
  };
  function brancherImage() {
    const f = modale().querySelector('form');
    const fichier = $('#image-fichier'), apercu = $('#image-apercu'), etat = $('#image-etat'), retirer = $('#image-retirer');
    if (!fichier) return;
    const montrer = (src) => { apercu.innerHTML = src ? `<img src="${esc(src)}" alt="Image de l'activité" referrerpolicy="no-referrer">` : '<span>Aucune image</span>'; retirer.hidden = !src; };
    fichier.addEventListener('change', async () => {
      const fi = fichier.files?.[0];
      if (!fi) return;
      etat.textContent = 'Réduction de la photo…';
      try {
        const d = await reduireImage(fi);
        f.image.value = d; f.imageLien.value = '';
        montrer(d);
        etat.textContent = `Photo prête (${Math.round((d.length * 3) / 4 / 1024)} Ko). Elle sera enregistrée avec l'activité.`;
      } catch { etat.textContent = 'Cette image ne peut pas être lue ici : essaie une autre photo, ou colle le lien d\'une image.'; }
      fichier.value = '';
    });
    f.imageLien.addEventListener('input', () => {
      const l = R.lireLien(f.imageLien.value);
      f.image.value = '';
      montrer(l || '');
      etat.textContent = l ? 'Image affichée depuis ce lien (elle doit rester en ligne).' : f.imageLien.value.trim() ? LIEN_ILLISIBLE : 'Une photo est réduite (environ 60 Ko) et enregistrée avec le voyage, sur tous tes appareils.';
    });
    retirer.addEventListener('click', () => { f.image.value = ''; f.imageLien.value = ''; montrer(''); etat.textContent = 'Image retirée.'; });
  }

  function modaleVoyage() {
    const v = E.voyage;
    const corps = `
      <label class="champ">Nom du voyage<input name="nom" maxlength="80" value="${esc(v.nom)}"></label>
      <label class="champ">Destination<input name="destination" maxlength="80" value="${esc(v.destination)}"></label>
      <div class="rang-champs"><label class="champ">Départ<input type="date" name="debut" value="${esc(v.debut)}"></label><label class="champ">Retour<input type="date" name="fin" value="${esc(v.fin)}"></label></div>
      <label class="champ">Note<textarea name="note" maxlength="1000">${esc(v.note)}</textarea></label>
      <label class="champ">Album photos du voyage<small>${AIDE_ALBUM}</small><input type="url" name="album" maxlength="500" inputmode="url" placeholder="https://drive.google.com/…" value="${esc(v.album || '')}"></label>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale('Le voyage', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const debut = lireDate(fd, 'debut'), fin = lireDate(fd, 'fin');
      if (!debut || !fin) return 'Indique les dates de départ et de retour.';
      if (fin < debut) return 'Le retour est avant le départ.';
      if (R.ecart(debut, fin) > 365) return 'Un voyage dure au plus un an.';
      const album = R.lireLien(fd.get('album'));
      if (album === null) return LIEN_ILLISIBLE;
      retenir();
      E.voyage = toucher({ nom: String(fd.get('nom') || '').trim(), destination: String(fd.get('destination') || '').trim(), debut, fin, note: String(fd.get('note') || '').trim(), album });
      sauver(); rendre(); annulable('Voyage enregistré.');
    });
  }

  function modaleEtape(id) {
    const x = id ? trouver('etape', id) : null;
    const derniere = R.trierEtapes(E.etapes).at(-1);
    const arrivee = x?.arrivee || derniere?.depart || E.voyage.debut;
    const corps = `
      ${champAdresse('lieu', 'Lieu', x?.lieu || '', x, { placeholder: 'Ville, village, parc…', max: 80, requis: true })}
      <div class="rang-champs"><label class="champ">Arrivée<input type="date" name="arrivee" value="${esc(arrivee)}"></label><label class="champ">Départ<small>Même jour : simple passage.</small><input type="date" name="depart" value="${esc(x?.depart || '')}"></label></div>
      <label class="champ">Note<textarea name="note" maxlength="500">${esc(x?.note || '')}</textarea></label>
      <label class="champ">Photos de l'étape<small>${AIDE_ALBUM}</small><input type="url" name="photos" maxlength="500" inputmode="url" placeholder="https://drive.google.com/…" value="${esc(x?.photos || '')}"></label>
      <p class="recap" id="recap"></p>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Étape' : 'Nouvelle étape', corps, piedEdition(id, 'etape'), (fd) => {
      const lieu = String(fd.get('lieu') || '').trim();
      if (!lieu) return 'Donne le nom du lieu.';
      const a = lireDate(fd, 'arrivee'), d = lireDate(fd, 'depart') || a;
      if (!a) return 'Indique la date d\'arrivée.';
      if (d < a) return 'Le départ est avant l\'arrivée.';
      const photos = R.lireLien(fd.get('photos'));
      if (photos === null) return LIEN_ILLISIBLE;
      enregistrer('etape', R.normaliserEtape({ id: id || uid(), lieu, ...lirePoint(fd), arrivee: a, depart: d, note: fd.get('note'), photos }), id, `Étape « ${lieu} » enregistrée.`);
    });
    brancherAdresse('lieu', { court: true });
    const recap = () => { const f = modale().querySelector('form'); const a = f.arrivee.value, d = f.depart.value; $('#recap').textContent = R.estDate(a) && R.estDate(d) && d >= a ? `${nuitsTxt(R.ecart(a, d))} sur place.` : ''; };
    modale().querySelector('form').addEventListener('input', recap); recap();
  }

  function modaleNuit(id, date = '') {
    const x = id ? trouver('nuit', id) : null;
    const etapeNuit = date ? R.etapeDeLaNuit(E, date) : null;
    const arrivee = x?.arrivee || date || E.voyage.debut;
    const depart = x?.depart || (etapeNuit ? etapeNuit.depart : arrivee ? ajout(arrivee, 1) : '');
    const corps = `
      <label class="champ">Hébergement<input name="nom" maxlength="80" required value="${esc(x?.nom || '')}" placeholder="Ex. : Chambre d'hôtes, camping, chez des amis"></label>
      ${champAdresse('adresse', 'Adresse', x?.adresse || '', x, { aide: 'Ou le quartier, en attendant de réserver.' })}
      <div class="rang-champs"><label class="champ">Arrivée<input type="date" name="arrivee" value="${esc(arrivee)}"></label><label class="champ">Départ<input type="date" name="depart" value="${esc(depart)}"></label></div>
      ${choixStatut('statut', x?.statut || 'aReserver')}
      <div class="rang-champs"><label class="champ">Montant total (€)<input name="montant" inputmode="decimal" value="${R.saisieMontant(x?.montant)}" placeholder="0,00"></label><label class="champ">Acompte versé (€)<input name="acompte" inputmode="decimal" value="${R.saisieMontant(x?.acompte)}" placeholder="0,00"></label></div>
      <label class="case"><input type="checkbox" name="solde" ${x?.solde ? 'checked' : ''}> Entièrement payé (soldé)</label>
      <label class="champ">Note<small>Code d'accès, heure d'arrivée, contact… Pas de lien vers une plateforme.</small><textarea name="note" maxlength="500">${esc(x?.note || '')}</textarea></label>
      <p class="recap" id="recap"></p>
      ${boutonDepense('nuit', x)}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Hébergement' : 'Nouvel hébergement', corps, piedEdition(id, 'nuit'), (fd) => {
      const nom = String(fd.get('nom') || '').trim();
      if (!nom) return 'Donne un nom à l\'hébergement.';
      const a = lireDate(fd, 'arrivee'), d = lireDate(fd, 'depart');
      if (!a || !d) return 'Indique les dates d\'arrivée et de départ.';
      if (d <= a) return 'Le départ doit suivre l\'arrivée d\'au moins une nuit.';
      const m = R.lireMontant(fd.get('montant')), ac = R.lireMontant(fd.get('acompte'));
      if (m === null || ac === null) return 'Montant illisible : écris par exemple 120,00.';
      if (ac > m) return 'L\'acompte dépasse le montant total.';
      enregistrer('nuit', R.normaliserNuit({ id: id || uid(), nom, adresse: fd.get('adresse'), ...lirePoint(fd), arrivee: a, depart: d, statut: fd.get('statut'), montant: m, acompte: ac, solde: !!fd.get('solde'), note: fd.get('note') }), id, `Hébergement « ${nom} » enregistré.`);
    });
    const recap = () => {
      const f = modale().querySelector('form');
      const a = f.arrivee.value, d = f.depart.value, m = R.lireMontant(f.montant.value), ac = R.lireMontant(f.acompte.value);
      const n = R.estDate(a) && R.estDate(d) && d > a ? R.ecart(a, d) : 0;
      $('#recap').textContent = n ? `${nuitsTxt(n)}${m ? ` · ${euros(Math.round(m / n))} la nuit` : ''}${m && f.statut.value === 'reserve' && !f.solde.checked ? ` · reste ${euros(Math.max(0, m - (ac || 0)))} à payer` : ''}` : '';
    };
    modale().querySelector('form').addEventListener('input', recap); recap();
    brancherAdresse('adresse');
  }

  function modaleTransport(id, date = '', pre = {}) {
    const x = id ? trouver('transport', id) : null;
    const deTxt = x?.de || pre.de || '', versTxt = x?.vers || pre.vers || '';
    const corps = `
      <div class="rang-champs">${champAdresse('de', 'De', deTxt, R.pointDe(x) || pointDuLieu(deTxt), { placeholder: 'Ville, adresse, maison…', max: 80, pt: ['deLat', 'deLon'] })}${champAdresse('vers', 'Vers', versTxt, R.pointVers(x) || pointDuLieu(versTxt), { placeholder: 'Ville, adresse, maison…', max: 80, pt: ['versLat', 'versLon'] })}</div>
      <div class="rang-champs"><label class="champ">Date<input type="date" name="date" value="${esc(x?.date || date)}"></label><label class="champ">Heure de départ<input type="time" name="heure" value="${esc(x?.heure || '')}"></label>
        <label class="champ">Mode<select name="mode">${B.modes.map(([k, l]) => `<option value="${k}" ${(x?.mode || 'train') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      ${choixStatut('statut', x?.statut || 'aReserver')}
      <div class="rang-champs"><label class="champ">Prix total (€)<input name="prix" inputmode="decimal" value="${R.saisieMontant(x?.prix)}" placeholder="0,00"></label><label class="champ">Référence<small>Numéro de réservation, place…</small><input name="ref" maxlength="80" value="${esc(x?.ref || '')}"></label></div>
      <label class="champ">Note<textarea name="note" maxlength="500">${esc(x?.note || '')}</textarea></label>
      ${boutonDepense('transport', x)}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Transport' : 'Nouveau transport', corps, piedEdition(id, 'transport'), (fd) => {
      const de = String(fd.get('de') || '').trim(), vers = String(fd.get('vers') || '').trim();
      if (!de && !vers) return 'Indique au moins le départ ou l\'arrivée du trajet.';
      const p = R.lireMontant(fd.get('prix'));
      if (p === null) return 'Prix illisible : écris par exemple 45,00.';
      enregistrer('transport', R.normaliserTransport({ id: id || uid(), de, vers, deLat: fd.get('deLat'), deLon: fd.get('deLon'), versLat: fd.get('versLat'), versLon: fd.get('versLon'), date: lireDate(fd, 'date'), heure: fd.get('heure'), mode: fd.get('mode'), statut: fd.get('statut'), prix: p, ref: fd.get('ref'), note: fd.get('note') }), id, 'Transport enregistré.');
    });
    brancherAdresse('de', { court: true }); brancherAdresse('vers', { court: true });
  }

  function modaleActivite(id, date = '') {
    const x = id ? trouver('activite', id) : null;
    const corps = `
      <label class="champ">Activité<input name="titre" maxlength="100" required value="${esc(x?.titre || '')}" placeholder="Visite, randonnée, restaurant…"></label>
      <label class="champ">Jour<small>Vide : à placer plus tard.</small><input type="date" name="date" value="${esc(x?.date ?? date)}"></label>
      <div class="rang-champs"><label class="champ">Début<input type="time" name="heure" value="${esc(x?.heure || '')}"></label><label class="champ">Fin<input type="time" name="fin" value="${esc(x?.fin || '')}"></label></div>
      <p class="recap" id="recap"></p>
      <label class="champ">Lieu<small>Nom court affiché dans le programme (facultatif).</small><input name="lieu" maxlength="100" value="${esc(x?.lieu || '')}"></label>
      ${champAdresse('adresse', 'Adresse', x?.adresse || '', x, { aide: 'Choisis une proposition pour la placer sur la carte (France et étranger).' })}
      <div class="champ champ-lien"><label for="champ-url">Site de référence<small>Le site du lieu, de la réservation ou de l'office de tourisme.</small></label><div class="rang-lien"><input id="champ-url" type="url" name="url" maxlength="500" inputmode="url" placeholder="https://…" value="${esc(x?.url || '')}"><a class="btn petit" id="ouvrir-url" target="_blank" rel="noopener noreferrer" ${x?.url ? `href="${esc(x.url)}"` : 'hidden'}>Ouvrir</a></div></div>
      ${champImage(x)}
      ${choixStatut('statut', x?.statut || 'libre', R.STATUTS_ACTIVITE)}
      <label class="champ">Prix pour le groupe (€)<input name="prix" inputmode="decimal" value="${R.saisieMontant(x?.prix)}" placeholder="0,00"></label>
      <label class="champ">Note<textarea name="note" maxlength="500">${esc(x?.note || '')}</textarea></label>
      ${boutonDepense('activite', x)}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Activité' : 'Nouvelle activité', corps, piedEdition(id, 'activite'), (fd) => {
      const titre = String(fd.get('titre') || '').trim();
      if (!titre) return 'Donne un nom à l\'activité.';
      const p = R.lireMontant(fd.get('prix'));
      if (p === null) return 'Prix illisible : écris par exemple 18,00.';
      if (fd.get('fin') && !fd.get('heure')) return 'Indique l\'heure de début avant l\'heure de fin.';
      const url = R.lireLien(fd.get('url'));
      if (url === null) return `Site de référence : ${LIEN_ILLISIBLE.toLowerCase()}`;
      const lienImg = R.lireLien(fd.get('imageLien'));
      if (lienImg === null) return `Image : ${LIEN_ILLISIBLE.toLowerCase()}`;
      const donnee = String(fd.get('image') || '');
      const image = donnee.startsWith('data:') ? donnee : lienImg;
      if (image.startsWith('data:') && R.poidsImages(E, id) + image.length > R.IMAGES_TOTAL_MAX) return 'La place réservée aux photos du voyage est pleine : retire une photo d\'une autre activité, ou colle plutôt le lien d\'une image.';
      enregistrer('activite', R.normaliserActivite({ id: id || uid(), titre, date: lireDate(fd, 'date'), heure: fd.get('heure'), fin: fd.get('heure') ? fd.get('fin') : '', lieu: fd.get('lieu'), adresse: fd.get('adresse'), ...lirePoint(fd), url, image, statut: fd.get('statut'), prix: p, note: fd.get('note') }), id, `« ${titre} » enregistrée.`);
    });
    const f = modale().querySelector('form');
    const recap = () => {
      const du = R.duree({ heure: f.heure.value, fin: f.fin.value });
      $('#recap').textContent = du !== null ? `Durée : ${R.dureeTexte(du)}${f.fin.value < f.heure.value ? ' (fin le lendemain)' : ''}.` : f.heure.value ? 'Ajoute l\'heure de fin pour voir la durée.' : '';
    };
    f.heure.addEventListener('input', recap); f.fin.addEventListener('input', recap); recap();
    f.url.addEventListener('input', () => { const l = R.lireLien(f.url.value); const b = $('#ouvrir-url'); b.hidden = !l; if (l) b.href = l; else b.removeAttribute('href'); });
    brancherAdresse('adresse');
    brancherImage();
  }

  function modaleDepense(id) {
    if (!E.voyageurs.length) { toast('Ajoute d\'abord un voyageur dans les Réglages.'); return; }
    const x = id ? trouver('depense', id) : null;
    const r = x?.repartition || { mode: 'egale', participants: E.voyageurs.map((v) => v.id) };
    const t = auj();
    const dateDefaut = E.voyage.debut && t >= E.voyage.debut && t <= E.voyage.fin ? t : t;
    const corps = `
      <label class="champ">Libellé<input name="libelle" maxlength="100" required value="${esc(x?.libelle || '')}" placeholder="Dîner, essence, musée…"></label>
      <div class="rang-champs"><label class="champ">Montant (€)<input name="montant" inputmode="decimal" required value="${R.saisieMontant(x?.montant)}" placeholder="0,00"></label><label class="champ">Date<input type="date" name="date" value="${esc(x?.date || dateDefaut)}"></label></div>
      <div class="rang-champs"><label class="champ">Poste<select name="poste">${B.postes.map((p) => `<option value="${p.id}" ${(x?.poste || 'repas') === p.id ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}</select></label>
        <label class="champ">Payé par<select name="payeur">${E.voyageurs.map((v) => `<option value="${v.id}" ${x?.payeur === v.id ? 'selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></label></div>
      <fieldset class="champ cadre-champs"><legend>Pour qui <small>Coche les voyageurs concernés.</small></legend>
        <div class="choix-statut">${[['egale', 'Parts égales'], ['parts', 'En parts'], ['montants', 'Montants']].map(([k, l]) => `<label><input type="radio" name="mode" value="${k}" ${r.mode === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <ul class="repartition">${E.voyageurs.map((v) => `<li><label class="case"><input type="checkbox" name="pour" value="${v.id}" ${r.participants.includes(v.id) ? 'checked' : ''}> ${esc(v.nom)}</label>
          <input class="rep-parts" name="parts-${v.id}" inputmode="decimal" aria-label="Parts de ${esc(v.nom)}" value="${String(r.parts?.[v.id] ?? 1).replace('.', ',')}">
          <input class="rep-montants" name="montant-${v.id}" inputmode="decimal" aria-label="Montant de ${esc(v.nom)}" value="${R.saisieMontant(r.montants?.[v.id])}" placeholder="0,00"></li>`).join('')}</ul>
      </fieldset>
      <p class="recap" id="recap"></p>
      <label class="champ">Note<input name="note" maxlength="300" value="${esc(x?.note || '')}" placeholder="Ex. : payé 45 CHF"></label>
      <p class="erreur" role="alert"></p>`;
    const lire = (fd) => {
      const montant = R.versCentimes(fd.get('montant'));
      const mode = fd.get('mode');
      const participants = fd.getAll('pour');
      const parts = {}, montants = {};
      for (const v of E.voyageurs) {
        parts[v.id] = Number(String(fd.get(`parts-${v.id}`) || '0').replace(',', '.'));
        montants[v.id] = R.versCentimes(fd.get(`montant-${v.id}`) || '0') ?? -1;
      }
      return { montant, mode, participants, parts, montants };
    };
    ouvrirModale(x ? 'Dépense' : 'Nouvelle dépense', corps, piedEdition(id, 'depense'), (fd) => {
      const libelle = String(fd.get('libelle') || '').trim();
      if (!libelle) return 'Donne un libellé à la dépense.';
      const l = lire(fd);
      if (!(l.montant > 0)) return 'Montant illisible : écris par exemple 42,50.';
      if (!l.participants.length) return 'Coche au moins un voyageur concerné.';
      const res = R.repartir(l.montant, E.voyageurs.filter((v) => l.participants.includes(v.id)), l.mode, { parts: l.parts, montants: l.montants });
      if (res.erreur) return res.erreur;
      const dep = R.normaliserDepense({ id: id || uid(), libelle, montant: l.montant, date: lireDate(fd, 'date'), poste: fd.get('poste'), payeur: fd.get('payeur'), note: fd.get('note'), lien: x?.lien || '',
        repartition: { mode: l.mode, participants: l.participants, ...(l.mode === 'parts' ? { parts: Object.fromEntries(l.participants.map((p) => [p, l.parts[p]])) } : {}), ...(l.mode === 'montants' ? { montants: Object.fromEntries(l.participants.map((p) => [p, l.montants[p]])) } : {}) }, quotes: res.quotes }, E.voyageurs, B.postes);
      enregistrer('depense', dep, id, `Dépense « ${libelle} » enregistrée.`);
    });
    const form = modale().querySelector('form');
    const recap = () => {
      const fd = new FormData(form);
      const l = lire(fd);
      form.dataset.mode = l.mode;
      if (!(l.montant > 0) || !l.participants.length) { $('#recap').textContent = ''; return; }
      const res = R.repartir(l.montant, E.voyageurs.filter((v) => l.participants.includes(v.id)), l.mode, { parts: l.parts, montants: l.montants });
      $('#recap').textContent = res.erreur ? res.erreur : Object.entries(res.quotes).map(([k, c]) => `${nomVoyageur(k)} ${euros(c)}`).join(' · ');
    };
    form.addEventListener('input', recap); recap();
  }

  function modaleVirement(pre = {}) {
    if (E.voyageurs.length < 2) return;
    const opts = (sel) => E.voyageurs.map((v) => `<option value="${v.id}" ${sel === v.id ? 'selected' : ''}>${esc(v.nom)}</option>`).join('');
    const corps = `
      <div class="rang-champs"><label class="champ">De<select name="de">${opts(pre.de)}</select></label><label class="champ">À<select name="a">${opts(pre.a || E.voyageurs[1].id)}</select></label></div>
      <div class="rang-champs"><label class="champ">Montant (€)<input name="montant" inputmode="decimal" value="${R.saisieMontant(pre.montant)}" placeholder="0,00"></label><label class="champ">Date<input type="date" name="date" value="${auj()}"></label></div>
      <p class="aide">Un remboursement entre voyageurs n'est pas une dépense : il solde les comptes sans changer le budget.</p>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale('Remboursement', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const m = R.versCentimes(fd.get('montant'));
      if (!(m > 0)) return 'Montant illisible : écris par exemple 25,00.';
      if (fd.get('de') === fd.get('a')) return 'Choisis deux voyageurs différents.';
      enregistrer('virement', R.normaliserVirement({ id: uid(), de: fd.get('de'), a: fd.get('a'), montant: m, date: lireDate(fd, 'date') }), null, 'Remboursement enregistré.');
    });
  }

  function modalePrevus() {
    const b = R.budget(E, B.postes);
    const corps = `<p class="aide">Transports, hébergements et activités : le plan donne déjà un montant (prix de chaque élément) ; ajoute ici ce qui n'y figure pas. Pour les autres postes, saisis ce que tu prévois pour tout le groupe.</p>
      <ul class="prevus">${b.lignes.map((l) => `<li><label class="champ">${esc(l.nom)}${l.duPlan ? `<small>${euros(l.duPlan)} viennent du plan, en plus de ce montant.</small>` : ''}<input name="p-${l.id}" inputmode="decimal" value="${R.saisieMontant(l.saisi)}" placeholder="0,00"></label></li>`).join('')}</ul>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale('Budget prévu', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const prevus = {};
      for (const p of B.postes) {
        const c = R.lireMontant(fd.get(`p-${p.id}`));
        if (c === null) return `Montant illisible pour « ${p.nom} ».`;
        if (c) prevus[p.id] = c;
      }
      retenir();
      E.budget = toucher({ prevus });
      sauver(); rendre(); annulable('Budget prévu enregistré.');
    });
  }

  function modaleCase(type, id) {
    const x = id ? trouver(type, id) : null;
    const corps = `
      <label class="champ">${type === 'bagage' ? 'Élément' : 'Document'}<input name="texte" maxlength="120" required value="${esc(x?.texte || '')}"></label>
      ${type === 'document' ? `<label class="champ">Précision<input name="detail" maxlength="300" value="${esc(x?.detail || '')}"></label>` : ''}
      <label class="champ">Qui s'en charge<small>Facultatif.</small><select name="qui"><option value="">Personne en particulier</option>${E.voyageurs.map((v) => `<option value="${v.id}" ${x?.qui === v.id ? 'selected' : ''}>${esc(v.nom)}</option>`).join('')}</select></label>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Modifier' : type === 'bagage' ? 'Nouveau bagage' : 'Nouveau document', corps, piedEdition(id, type), (fd) => {
      const t = String(fd.get('texte') || '').trim();
      if (!t) return 'Écris l\'élément.';
      enregistrer(type, R.normaliserCase({ id: id || uid(), texte: t, detail: fd.get('detail') ?? x?.detail, qui: fd.get('qui'), liste: x?.liste || '', fait: x?.fait }), id, `« ${t} » enregistré.`);
    });
  }

  function modaleListes() {
    const corps = `<p>Les éléments déjà présents ne sont pas ajoutés deux fois.</p><div class="choix-types">${B.bagages.map((l) => `<label class="type-sejour"><input type="checkbox" name="liste" value="${l.id}"><span><b>${esc(l.nom)}</b><small>${pluriel(l.items.length, 'élément')}</small></span></label>`).join('')}</div><p class="erreur" role="alert"></p>`;
    ouvrirModale('Ajouter une liste', corps, '<button class="btn primaire" value="ok">Ajouter</button><button class="btn" value="annuler">Annuler</button>', (fd) => {
      const choix = fd.getAll('liste');
      if (!choix.length) return 'Coche au moins une liste.';
      const n = R.genererBagages(B.bagages, E.bagages, choix);
      retenir();
      n.forEach(toucher);
      E.bagages.push(...n);
      sauver(); rendre(); annulable(n.length ? `${pluriel(n.length, 'élément ajouté', 'éléments ajoutés')}.` : 'Ces éléments sont déjà dans tes bagages.');
    });
  }

  function modaleVoyageur(id) {
    const x = id ? trouver('voyageur', id) : null;
    const utilise = x && R.voyageurUtilise(E, id);
    const corps = `<label class="champ">Prénom<input name="nom" maxlength="40" required value="${esc(x?.nom || '')}"></label>
      ${utilise ? '<p class="aide">Ce voyageur apparaît dans des dépenses ou des remboursements : il ne peut pas être retiré.</p>' : ''}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Voyageur' : 'Nouveau voyageur', corps, piedEdition(utilise ? null : id, 'voyageur'), (fd) => {
      const nom = String(fd.get('nom') || '').trim();
      if (!nom) return 'Indique un prénom.';
      if (!id && E.voyageurs.length >= R.MAX_VOYAGEURS) return `${R.MAX_VOYAGEURS} voyageurs au plus.`;
      enregistrer('voyageur', R.normaliserVoyageur({ id: id || uid(), nom }), id, `${nom} enregistré(e).`);
    });
  }

  function modaleReglages() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const corps = `
      <div class="groupe"><h3>Voyage</h3><p>${esc(E.voyage.nom || 'Sans nom')} · ${resumeVoyage()}</p><div class="rang"><button type="button" class="btn petit" data-action="voyage">Modifier le voyage</button></div></div>
      <div class="groupe"><h3>Voyageurs <span class="etiquette sable">${E.voyageurs.length} / ${R.MAX_VOYAGEURS}</span></h3>
        ${E.voyageurs.length ? `<ul class="mini-liste">${E.voyageurs.map((v) => `<li><span><b>${esc(v.nom)}</b></span><button type="button" class="btn petit" data-action="voyageur" data-id="${v.id}">Modifier</button></li>`).join('')}</ul>` : '<p class="mention">Aucun voyageur.</p>'}
        <div class="rang">${E.voyageurs.length < R.MAX_VOYAGEURS ? `<button type="button" class="btn petit" data-action="nouveau-voyageur">${ICONES.plus}Ajouter un voyageur</button>` : ''}</div>
        <p class="aide">Pour voir le même voyage sur plusieurs téléphones, chacun se connecte avec la même clé.</p></div>
      <div class="groupe"><h3>Voyage terminé</h3><p class="aide">Archive ce voyage pour en préparer un autre : un résumé est gardé (dates, prévu, réel), les voyageurs et les listes de bagages restent, décochées. Télécharge d'abord une copie si tu veux garder le détail.</p>
        <div class="rang"><button type="button" class="btn petit" data-action="archiver">Archiver et commencer un nouveau voyage</button></div>
        ${E.archives.length ? `<ul class="mini-liste">${E.archives.map((a) => `<li><span><b>${esc(a.nom)}</b> · ${a.debut ? `${fmt(a.debut)} → ${fmt(a.fin)}` : ''} · ${pluriel(a.voyageurs, 'voyageur')} · réel ${eur0(a.reel)} pour ${eur0(a.prevu)} prévus</span></li>`).join('')}</ul>` : ''}</div>
      <div class="groupe"><h3>Exporter</h3><p class="aide">Aucun envoi automatique : copie l'itinéraire en texte, imprime le programme ou exporte les dépenses en tableur (CSV).</p>
        <div class="rang"><button class="btn petit" type="button" data-action="copier-itineraire">Copier l'itinéraire</button><button class="btn petit" type="button" data-action="csv">Dépenses en CSV</button></div></div>
      <div class="groupe"><h3>Sauvegarde</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Ton voyage est enregistré en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
        <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label></div></div>
      <div class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p>`}
        <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button></div></div>
      <div class="groupe"><h3>Comment ça marche</h3><p class="aide">Les grands principes du planificateur, en une page.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></div>
      <div class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application, même sans réseau une fois chargé.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></div>
      <div class="groupe"><h3>Données personnelles</h3><p class="mention">Ton voyage (lieux, adresses, prénoms, dépenses) est enregistré en ligne, lié à ta clé, et n'est ni lu ni partagé par QME. N'y mets ni numéro de passeport ni code de carte bancaire.</p></div>
      <div class="groupe"><h3>À propos</h3><p class="mention">Version ${B.version}. Aucune plateforme de réservation, aucune compagnie, aucune banque n'est connectée. Dépenses partagées : moteur de calcul commun avec le template Gestion Dépenses Communes. Formalités : sources officielles dans l'onglet Préparer (vérifiées le ${fmt(B.sourcesVerifieesLe)}).</p></div>`;
    ouvrirModale('Réglages', corps, '<button class="btn primaire" value="ok">Fermer</button>', () => {});
    $('#import').addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const d = JSON.parse(await fichier.text());
        if (!d.voyage || !Array.isArray(d.etapes) || !Array.isArray(d.depenses)) throw new Error();
        if (!confirm(`Remplacer ton voyage actuel par cette copie (« ${d.voyage.nom || 'sans nom'} », ${pluriel(d.etapes.length, 'étape')}, ${pluriel(d.depenses.length, 'dépense')}) ?`)) return;
        const vu = E.tutorielVu; E = normaliser(d); delete E.majLe; E.tutorielVu = Boolean(E.tutorielVu || vu);
        modale().close(); sauver(); rendre(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide de ton voyage.'); }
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
  const exporter = () => telecharger(JSON.stringify(E, null, 2), 'application/json', `voyage-${auj()}.json`);
  const exporterCsv = () => telecharger(R.versCsv(E, B.postes), 'text/csv;charset=utf-8', `depenses-voyage-${auj()}.csv`);
  async function copierItineraire() {
    const txt = R.itineraireTexte(E, B.modes, (d) => dateJour(d));
    try { await navigator.clipboard.writeText(txt); toast('Itinéraire copié : colle-le dans un message ou une note.'); } catch {
      ouvrirModale('Itinéraire en texte', `<p class="aide">Sélectionne le texte et copie-le.</p><label class="champ"><span class="sr-only">Itinéraire</span><textarea rows="14" readonly>${esc(txt)}</textarea></label>`, '<button class="btn primaire" value="ok">Fermer</button>', () => {});
    }
  }

  // ---------- Comment ça marche ----------
  // Guide des grands principes : s'ouvre seul une fois par compte (E.tutorielVu, synchronisé avec les
  // données), puis reste accessible par le bouton « ? » de l'en-tête et par les réglages.
  function modaleTutoriel(auto = false) {
    const blocs = [
      ['rose', 'Des étapes et des nuits', `Ajoute tes étapes (où tu dors, combien de nuits), puis un hébergement pour chaque nuit et les transports entre deux étapes. L'outil vérifie chaque nuit du voyage&nbsp;: une nuit sans hébergement, ou avec deux, est signalée dans l'<b>Aperçu</b>.`],
      ['beurre', 'À réserver, puis réservé', `Hébergements, transports et activités passent de <b>À réserver</b> à <b>Réservé</b>. Ce qui reste à réserver est listé du plus proche au plus lointain, marqué urgent à ${R.URGENT_JOURS}&nbsp;jours ou moins de sa date. Rien n'est réservé à ta place&nbsp;: aucune plateforme n'est connectée.`],
      ['ciel', 'Le budget se construit seul', `Les prix de tes hébergements, transports et activités forment le prévu de leurs postes&nbsp;; ajoute à la main le prévu des repas, courses et autres postes. Chaque dépense saisie compte dans le réel, poste par poste.`],
      ['vert', 'Rouge, orange ou coche verte', `Chaque jour, étape et activité porte une pastille&nbsp;: <b>rouge</b> s'il manque un trajet entre deux étapes ou l'hébergement d'une nuit, <b>orange</b> s'il manque une adresse, une heure ou une réservation, <b>coche verte</b> quand tout est complet. Le bouton <b>À compléter</b>, en bas de l'écran, liste ces points&nbsp;: touche-en un, la fiche s'ouvre sur le champ à remplir.`],
      ['sable', 'Les comptes entre voyageurs', `Chaque dépense a un payeur et se partage entre les voyageurs choisis&nbsp;: parts égales, en parts ou montants précis. <b>Qui doit quoi</b> calcule les remboursements, en nombre minimal&nbsp;; touche <b>Marquer remboursé</b> une fois l'argent rendu.`],
    ];
    const corps = `
      <p>L'outil assemble ton programme jour par jour, ton budget et les comptes entre voyageurs à partir de ce que tu saisis. Ton rôle&nbsp;: noter les étapes, les réservations et les dépenses au fil du voyage.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t === 'vert' ? 'vert-fond' : t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide"><b>Jour par jour</b> montre le programme de chaque journée sur une frise horaire (où tu dors en tête, puis chaque activité de son début à sa fin)&nbsp;; une activité peut avoir une adresse, le lien de son site et une photo. <b>Itinéraire</b> montre la carte des étapes, des hébergements et des activités. Chaque groupe se plie et se déplie d'un toucher sur son titre. <b>Préparer</b> les bagages et les documents à cocher. Une fois le voyage fini, archive-le dans les réglages pour en préparer un autre. ${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Tes données sont enregistrées en ligne avec ta clé&nbsp;: partage-la avec tes compagnons de route pour voir les mêmes données.'} Ce guide reste accessible avec le bouton&nbsp;<b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premier = auto && !E.etapes.length && !E.nuits.length;
    const pied = premier
      ? '<button class="btn primaire" value="etape">Ajouter ma première étape</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'etape') setTimeout(() => modaleEtape(null), 0); });
  }

  // Premier lancement : le guide d'abord, puis (sur téléphone) la fenêtre « Comme une application ».
  function premiersPas() {
    if (E.premiersPas) return; // démo personnalisée : la carte « Premiers pas » de l'Aperçu remplace les fenêtres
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

  // ---------- Toast ----------
  let minuterieToast = null;
  function toast(texte, action) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(texte)}</span>${action ? `<button type="button">${esc(action.libelle)}</button>` : ''}`;
    el.hidden = false;
    if (action) el.querySelector('button').onclick = () => { el.hidden = true; action.faire(); };
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => { el.hidden = true; }, action ? 7000 : 4000);
  }

  // ---------- Actions ----------
  const NOMS = { etape: 'Étape', nuit: 'Hébergement', transport: 'Transport', activite: 'Activité', depense: 'Dépense', bagage: 'Élément', document: 'Document', voyageur: 'Voyageur' };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'demo': ouvrirDemo(); break;
      case 'deplier': basculerPli(el.dataset.cle); break;
      case 'voir-tout-plier': toutPlier(true); break;
      case 'voir-tout-deplier': toutPlier(false); break;
      case 'voir-controles': modaleControles(); break;
      case 'controle': allerControle(CTRL[Number(el.dataset.i)]); break;
      case 'photos-exemple': toast('Lien d\'exemple : dans ton voyage, colle ici le lien de ton dossier Google Drive (Partager, puis Copier le lien).'); break;
      case 'demo-reinit': if (confirm('Effacer les données de démo et repartir de l\'exemple ?')) { stock.suppr(CLE_DEMO); const vu = E.tutorielVu; E = donneesDemo(E.demoProfil || '', E.prenom || ''); E.tutorielVu = vu; cache(); rendre(); } break;
      case 'demarrage-masquer': if (E.premiersPas) { E.premiersPas.masque = true; sauver(); rendre(); } break;
      case 'deconnexion': if (modale().open) modale().close(); deconnecter(); break;
      case 'accueil-voyageur': if (accueil.voyageurs.length < R.MAX_VOYAGEURS) { accueil.voyageurs.push(''); ecranAccueil(); } break;
      case 'accueil-suivant': accueilSuivant(); break;
      case 'accueil-retour': accueil.etape = 1; ecranAccueil(); break;
      case 'accueil-fin': terminerAccueil(); break;
      case 'vue': {
        if (modale().open) modale().close();
        changerVue(el.dataset.vue);
        // Carte « Premiers pas » : amène directement au jour d'aujourd'hui.
        const cible = el.dataset.defiler && document.querySelector(`.jour.${el.dataset.defiler}`);
        if (cible) cible.scrollIntoView({ block: 'start' });
        break;
      }
      case 'reglages': modaleReglages(); break;
      case 'ecran-accueil': modaleEcranAccueil(); break;
      case 'tutoriel': modaleTutoriel(); break;
      case 'installer': installer(); break;
      case 'exporter': exporter(); break;
      case 'csv': exporterCsv(); break;
      case 'copier-itineraire': copierItineraire(); break;
      case 'imprimer': window.print(); break;
      case 'fermer': modale().close(); break;
      case 'voyage': modaleVoyage(); break;
      case 'etape': modaleEtape(id); break;
      case 'nouvelle-etape': modaleEtape(null); break;
      case 'nuit': modaleNuit(id); break;
      case 'nouvelle-nuit': modaleNuit(null, el.dataset.date || ''); break;
      case 'transport': modaleTransport(id); break;
      case 'nouveau-transport': modaleTransport(null, el.dataset.date || ''); break;
      case 'activite': modaleActivite(id); break;
      case 'nouvelle-activite': modaleActivite(null, el.dataset.date || ''); break;
      case 'depense': modaleDepense(id); break;
      case 'nouvelle-depense': gesteFait('depense'); modaleDepense(null); break;
      case 'nouveau-virement': modaleVirement(); break;
      case 'prevus': modalePrevus(); break;
      case 'listes': modaleListes(); break;
      case 'voyageur': modaleVoyageur(id); break;
      case 'nouveau-voyageur': modaleVoyageur(null); break;
      case 'nouveau-bagage': modaleCase('bagage', null); break;
      case 'nouveau-document': modaleCase('document', null); break;
      case 'modifier-case': modaleCase(el.dataset.type, id); break;
      case 'sous-budget': ongletBudget = el.dataset.o; rendre(); break;
      case 'filtre-poste': filtrePoste = el.dataset.p; rendre(); break;
      case 'supprimer': {
        const type = el.dataset.type, x = trouver(type, id);
        if (!x) break;
        if (type === 'voyageur' && R.voyageurUtilise(E, id)) { toast('Ce voyageur apparaît dans des dépenses : il ne peut pas être retiré.'); break; }
        retenir(); supprimer(type, id); modale().close(); sauver(); rendre();
        annulable(`${NOMS[type]} supprimé${['etape', 'activite', 'depense'].includes(type) ? 'e' : ''}.`);
        break;
      }
      case 'suppr-virement': retenir(); supprimer('virement', id); sauver(); rendre(); annulable('Remboursement supprimé.'); break;
      case 'marquer-reserve': {
        const x = trouver(el.dataset.type, id);
        if (!x) break;
        retenir(); x.statut = 'reserve'; toucher(x); sauver(); rendre();
        annulable('Marqué réservé. Complète le prix ou la référence dans sa fiche.');
        break;
      }
      case 'rembourse': {
        retenir();
        E.virements.push(toucher(R.normaliserVirement({ id: uid(), de: el.dataset.de, a: el.dataset.a, montant: Number(el.dataset.montant), date: auj() })));
        sauver(); rendre(); annulable(`Remboursement de ${nomVoyageur(el.dataset.de)} à ${nomVoyageur(el.dataset.a)} enregistré.`);
        break;
      }
      case 'vers-depense': {
        const type = el.dataset.type, x = trouver(type, id);
        if (!x) break;
        const payeur = $('#payeur-plan')?.value || E.voyageurs[0]?.id;
        retenir();
        E.depenses.push(toucher(R.normaliserDepense({ id: uid(), ...R.depenseDepuis(type, x, payeur, E.voyageurs) }, E.voyageurs, B.postes)));
        modale().close(); sauver(); rendre(); annulable(`Ajouté aux dépenses, payé par ${nomVoyageur(payeur)}.`);
        break;
      }
      case 'decocher': {
        if (!E.bagages.some((b) => b.fait) && !E.documents.some((b) => b.fait)) break;
        retenir();
        for (const l of [E.bagages, E.documents]) for (const b of l) if (b.fait) { b.fait = false; toucher(b); }
        sauver(); rendre(); annulable('Tout est décoché.');
        break;
      }
      case 'archiver': {
        if (!confirm('Archiver ce voyage ? Les étapes, nuits, activités et dépenses seront effacées (un résumé est gardé). Les comptes entre voyageurs doivent être réglés avant.')) break;
        retenir();
        const t = maintenant();
        const ancien = E;
        E = R.archiver(E, B.postes, t);
        E.tutorielVu = Boolean(ancien.tutorielVu); // le guide ne revient pas pour le voyage suivant
        E.supprimes = { ...ancien.supprimes };
        for (const c of ['etapes', 'nuits', 'transports', 'activites', 'depenses', 'virements']) for (const x of ancien[c]) E.supprimes[x.id] = t;
        E.voyage.modifLe = t; E.budget.modifLe = t;
        modale().close(); sauver(); vue = 'apercu'; rendre(); modaleVoyage();
        annulable('Voyage archivé. Indique les dates du prochain.');
        break;
      }
      default: break;
    }
  });
  // Cases à cocher (bagages, documents) : un geste, enregistré tout de suite.
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-action="cocher"]');
    if (!el) return;
    const x = trouver(el.dataset.type, el.dataset.id);
    if (!x) return;
    x.fait = el.checked; toucher(x);
    sauver(); rendre();
  });

  document.addEventListener('click', (e) => { if (e.target === modale()) modale().close(); });
  window.addEventListener('online', () => { if (etatSync === 'horsligne' || etatSync === 'attente') envoyer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !E) return;
    rafraichir();
    if (!modale().open) rendre(); // la date du jour a pu changer
  });
  window.addEventListener('beforeunload', (e) => { if (etatSync === 'attente' || etatSync === 'envoi') { envoyer(); e.preventDefault(); } });

  // ---------- Démarrage ----------
  async function init() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    const code = stock.lire(CLE_CODE);
    const params = new URLSearchParams(location.search);
    // Démo personnalisée (?demo=van&prenom=…) : ouverte même si une autre démo est gardée sur l'appareil,
    // jamais à la place d'un vrai compte connecté.
    const profil = params.get('demo') || '';
    if (DEMOS[profil] && (!code || code === CODE_DEMO)) {
      history.replaceState(null, '', location.pathname + location.hash);
      return ouvrirDemo(true, { profil, prenom: (params.get('prenom') || '').trim().slice(0, 40) });
    }
    if (params.has('demo') && code !== CODE_DEMO && !code) { history.replaceState(null, '', location.pathname + location.hash); return ouvrirDemo(false); }
    if (new URLSearchParams(location.search).has('demo')) history.replaceState(null, '', location.pathname + location.hash);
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
  window.__voyage = { etat: () => E, regles: R };
  init();
})();
