// Aménagement de Van QME : étapes et tâches du chantier, planning en jours de chantier, budget prévu / réel
// par étape avec achats et justificatifs, homologation VASP guidée, fiches méthode. Données synchronisées
// par clé de licence. Aucune connexion à une autre application (la lecture d'une facture se fait dans le
// navigateur, l'image n'est envoyée nulle part).
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.VAN;
  const API = '/api/templates';
  const PRODUIT = 'VAN';
  const CLE_CODE = 'qme-van-code';
  const CLE_CACHE = 'qme-van-cache';
  const CLE_DEMO = 'qme-van-demo';
  const CODE_DEMO = 'DEMO';
  const CLE_ACCUEIL = 'qme-van-ecran-accueil';
  const NOM = 'Aménagement de Van';

  // ---------- Outils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pluriel = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
  const stock = {
    lire(cle) { try { const v = localStorage.getItem(cle) ?? sessionStorage.getItem(cle); return v ? JSON.parse(v) : null; } catch { return null; } },
    ecrire(cle, v, session = false) { try { (session ? sessionStorage : localStorage).setItem(cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
    suppr(cle) { try { localStorage.removeItem(cle); sessionStorage.removeItem(cle); } catch { /* idem */ } },
  };
  const { ajout, versDate } = R;
  const auj = () => R.iso(new Date());
  const fmt = (s, o = { day: 'numeric', month: 'short' }) => (s ? versDate(s).toLocaleDateString('fr-FR', o) : '');
  const fmtLong = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
  const euros = (x, dec = true) => `${(Number(x) || 0).toLocaleString('fr-FR', { minimumFractionDigits: dec && x % 1 ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 })} €`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const MQ_TEL = matchMedia('(max-width: 720px)');
  const estTel = () => MQ_TEL.matches;
  const COULEURS = ['bleu', 'rouge', 'jaune', 'vert'];
  const couleurEtape = (e) => COULEURS[Math.max(0, E.etapes.indexOf(e)) % COULEURS.length];
  const STATUT_LIB = { 'a-faire': 'à faire', 'en-cours': 'en cours', fait: 'fait' };
  const AVERTISSEMENT = 'Informations générales, pas un conseil technique ni réglementaire. Le gaz et l\'électricité 230 V peuvent exiger un professionnel qualifié ; les exigences d\'homologation se vérifient auprès de la DREAL de ton département.';

  // ---------- État ----------
  let E = null;
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true };
  let vue = 'semaine';
  let annulation = null;
  let echelle = 'semaine';
  const ouvertes = new Set();

  const etatVide = () => ({ ...R.normaliserEtat(null, auj()), tutorielVu: false });
  const normaliser = (d) => { const n = R.normaliserEtat(d, auj()); if (d && d.majLe) n.majLe = d.majLe; return n; };
  const etape = (id) => E.etapes.find((e) => e.id === id);
  const visibles = () => E.etapes.filter((e) => !e.masquee);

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
        toast('Un autre appareil a modifié ton projet entre-temps : sa version est affichée. Refais ta dernière action si elle manque.');
      } else if (statut === 401) {
        deconnecter('Ce code d\'accès n\'est plus valide.');
        return;
      } else if (statut === 413) {
        toast('Ton projet dépasse la taille autorisée : retire quelques photos (Réglages > Espace utilisé).');
        throw new Error('413');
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
    if (E && E.etapes.length) { cache(false); demarrer(); } else ecranAccueil();
  }

  // Démo personnalisée : `?demo=angelique&prenom=…` (lien court /demo/angelique-van). Le profil est mémorisé avec la
  // démo ; un changement de profil ou `&reinit` repart des données de départ.
  const CLE_DEMO_PROFIL = CLE_DEMO + '-profil';
  let demoDemandee = null;
  function lireDemoDemandee() {
    const p = new URLSearchParams(location.search);
    if (!p.has('demo')) return;
    const profil = p.get('demo') === 'angelique' ? 'angelique' : null;
    demoDemandee = { profil, prenom: String(p.get('prenom') || '').trim().slice(0, 40), reinit: p.has('reinit') };
  }

  function ouvrirDemo(memoriser = true) {
    session.demo = true; session.code = null; session.jeton = null;
    if (memoriser) stock.ecrire(CLE_CODE, CODE_DEMO);
    if (demoDemandee) {
      const voulu = demoDemandee.profil ? { profil: demoDemandee.profil, prenom: demoDemandee.prenom } : null;
      if (demoDemandee.reinit || JSON.stringify(stock.lire(CLE_DEMO_PROFIL)) !== JSON.stringify(voulu)) {
        stock.suppr(CLE_DEMO);
        if (voulu) stock.ecrire(CLE_DEMO_PROFIL, voulu); else stock.suppr(CLE_DEMO_PROFIL);
      }
      demoDemandee = null;
    }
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
  // Fourgon fictif, chantier commencé il y a cinq semaines (soirs et week-ends), relatif à aujourd'hui :
  // étapes terminées, une étape en cours avec une tâche en retard, une étape masquée (pas de gaz),
  // devis comparés, achats payés ou non, imprévu, liste de courses et pièces d'homologation en partie réunies.
  function donneesDemo() {
    const t = auj();
    const D = etatVide();
    D.tutorielVu = false;
    const profil = stock.lire(CLE_DEMO_PROFIL);
    const prenom = profil?.profil === 'angelique' ? (profil.prenom || 'Angélique') : '';
    D.projet = { ...D.projet, nom: prenom ? `Démo pour ${prenom} : van « Le Hérisson »` : 'Notre van « Le Hérisson »', vehicule: 'Fourgon L2H2 de 2019 (exemple fictif)', debut: R.lundi(ajout(t, -70)), jours: [false, false, true, false, false, true, true], imprevus: 10, modele: 'qme' };
    D.etapes = R.appliquerModele(B.modeles[0], uid);
    const parCode = (c) => D.etapes.find((e) => e.code === c);
    const budgets = { plans: 60, mecanique: 900, preparation: 150, decoupes: 1400, isolation: 700, menuiserie: 1800, electricite: 2200, 'eau-gaz': 900, gaz: 400, 'mise-en-service': 150, homologation: 450 };
    D.etapes.forEach((e) => { e.budget = budgets[e.code] || 0; });
    // Pas de gaz dans ce projet : chauffage au gazole, cuisson à induction (étape masquée).
    const gazE = D.etapes.find((e) => e.code === 'gaz');
    if (gazE) { gazE.masquee = true; gazE.notes = 'Pas de gaz : chauffage au gazole, cuisson à induction.'; }
    // Tâches dont la date prévue est passée : faites à leur date, sauf une laissée en retard ; la suivante en cours.
    const ordre = R.tachesOrdonnees(D).map((x) => x.t);
    const ref = R.planning(D, t).taches;
    const passees = ordre.filter((x) => ref.get(x.id).reference.fin < ajout(t, -1));
    const oubli = passees[passees.length - 2];
    passees.forEach((x) => { if (x !== oubli) { x.statut = 'fait'; x.commenceLe = ref.get(x.id).reference.debut; x.faitLe = ref.get(x.id).reference.fin; } });
    if (oubli) oubli.notes = 'Pas eu le temps ce week-end : à reprendre.';
    const enCours = ordre[passees.length];
    if (enCours) { enCours.statut = 'en-cours'; enCours.commenceLe = ref.get(enCours.id).reference.debut <= t ? ref.get(enCours.id).reference.debut : t; enCours.notes = 'Commencé, à terminer.'; }
    const dec = parCode('decoupes');
    const td = R.tachesEtape(dec);
    const baie = td.find((x) => x.statut === 'a-faire' && /baie/i.test(x.nom)) || td[td.length - 1];
    baie.realisation = 'artisan'; baie.artisan = 'Carrosserie du Pont (fictif)'; baie.pasAvant = ajout(t, 9);
    const elec = parCode('electricite');
    const coffre = R.tachesEtape(elec).find((x) => /batterie|coffre|équipements électriques/i.test(x.nom)) || R.tachesEtape(elec)[0];
    coffre.realisation = 'artisan'; coffre.artisan = 'Volt Nomade (fictif)';
    // Budget
    D.devis = [
      { id: uid(), etapeId: dec.id, artisan: 'Carrosserie du Pont (fictif)', objet: 'Découpe et pose de deux baies', ht: 520, ttc: 624, date: ajout(t, -12), retenu: true, assurance: true, notes: '' },
      { id: uid(), etapeId: dec.id, artisan: 'Atelier Ouest (fictif)', objet: 'Découpe et pose de deux baies', ht: 640, ttc: 768, date: ajout(t, -15), retenu: false, assurance: null, notes: '' },
      { id: uid(), etapeId: elec.id, artisan: 'Volt Nomade (fictif)', objet: 'Pose batterie lithium, régulateur, coupleur', ht: 350, ttc: 420, date: ajout(t, -6), retenu: true, assurance: true, notes: '' },
    ];
    D.paiements = [{ id: uid(), devisId: D.devis[0].id, date: ajout(t, -10), montant: 187.2, note: 'Acompte 30 %' }];
    const achat = (code, j, fournisseur, libelle, ttc, paye = true) => ({ id: uid(), etapeId: parCode(code).id, tacheId: null, date: ajout(t, j), fournisseur, libelle, ttc, paye, justificatif: null, lu: null });
    D.achats = [
      achat('mecanique', -33, 'Magasin de bricolage', 'Plaquettes et disques avant', 214.9),
      achat('mecanique', -31, 'Site spécialisé van', 'Pneus été 215/65 R16 (×4)', 492),
      achat('preparation', -26, 'Magasin de bricolage', 'Convertisseur de rouille, apprêt, peinture', 86.4),
      achat('decoupes', -20, 'Site spécialisé van', 'Lanterneaux 40 × 40 (×2)', 389.8),
      achat('decoupes', -19, 'Magasin de bricolage', 'Mastic polyuréthane, primaire d\'accroche', 74.6),
      achat('decoupes', -4, 'Site spécialisé van', 'Barres de toit et visserie inox', 268, false),
      achat('isolation', -2, 'Grande surface', 'Isolant en rouleaux (×6)', 312, false),
    ];
    D.imprevus = [{ id: uid(), etapeId: parCode('mecanique').id, libelle: 'Rotule de direction à changer', montant: 145, date: ajout(t, -30) }];
    D.courses = [
      { id: uid(), etapeId: parCode('isolation').id, nom: 'Tasseaux 27 × 40 mm, 2,40 m', quantite: 20, prix: 3.9, achete: false },
      { id: uid(), etapeId: parCode('isolation').id, nom: 'Frein-vapeur (rouleau)', quantite: 1, prix: 45, achete: false },
      { id: uid(), etapeId: parCode('decoupes').id, nom: 'Cadre de lanterneau arrière', quantite: 1, prix: 39, achete: true },
      { id: uid(), etapeId: elec.id, nom: 'Câble 2 × 2,5 mm² (25 m)', quantite: 2, prix: 32, achete: false },
    ];
    // Homologation : photos avant découpe et factures des lanterneaux réunies.
    B.pieces.slice(0, 2).forEach((p) => { D.vasp.pieces[p.id] = { obtenu: true, date: ajout(t, -20), note: '' }; });
    if (B.parcours[0]) D.vasp.etapes[B.parcours[0].id] = true;
    return D;
  }

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;
  // Fourgon stylisé en formes Bauhaus (illustration de l'écran de connexion).
  const VAN_SVG = `<svg class="formes" viewBox="0 0 560 200" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      <rect x="20" y="40" width="300" height="110" rx="10" fill="#2E5A88"/>
      <path d="M320 40 H390 L450 100 V150 H320 Z" fill="#2E5A88"/>
      <path d="M332 56 H386 L428 98 H332 Z" fill="#FBF7F1"/>
      <rect x="60" y="62" width="70" height="44" rx="4" fill="#E8B93A"/>
      <rect x="150" y="62" width="70" height="44" rx="4" fill="none" stroke="#FBF7F1" stroke-width="4" stroke-dasharray="8 6"/>
      <rect x="90" y="26" width="50" height="14" rx="3" fill="#24221F"/>
      <circle cx="110" cy="150" r="30" fill="#24221F"/><circle cx="110" cy="150" r="11" fill="#FBF7F1"/>
      <circle cx="380" cy="150" r="30" fill="#24221F"/><circle cx="380" cy="150" r="11" fill="#FBF7F1"/>
      <circle cx="500" cy="64" r="40" fill="#E8B93A"/>
      <path d="M470 180 h70 v-70 Z" fill="#B84A34"/>
    </svg>`;

  function ecranConnexion(message = '') {
    document.title = `${NOM} · QME`;
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        ${VAN_SVG}
        <div class="accroche">
          <p class="surtitre">Aménagement de van · fourgon aménagé</p>
          <h1>Ton van, étape par étape, sans perdre le fil ni le budget.</h1>
          <p>Toutes les étapes du chantier dans le bon ordre, un planning qui se recale quand tu prends du retard, le budget prévu face au réel, et le dossier d'homologation qui se construit au fil des travaux.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre ton projet</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après ton achat. Ton projet est enregistré en ligne et te suit sur tous tes appareils, y compris dans le van sur ton téléphone.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir mon projet</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec un van d'exemple</button>
        <p class="mention">Pas encore d'accès ? <a href="/templates/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans ton e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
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
        bouton.disabled = false; bouton.textContent = 'Ouvrir mon projet'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  const choixJours = (sel) => `<div class="choix-jours">${JOURS_COURTS.map((j, i) => `<label><input type="checkbox" name="jours" value="${i}" ${sel[i] ? 'checked' : ''}><span>${j}</span></label>`).join('')}</div>`;

  function ecranAccueil() {
    const t = auj();
    $('#racine').innerHTML = `<div class="accueil">
      <div class="accueil-tete"><span class="marque">${MARQUE}</span></div>
      <p class="surtitre">Bienvenue</p>
      <h1>On prépare ton chantier.</h1>
      <p class="intro">Trois informations suffisent : le planning se calcule à partir de la date de début et des jours où tu travailles sur le van. Tout reste modifiable dans les réglages.</p>
      <form id="form-accueil" class="formulaire-accueil" novalidate>
        <div class="rang-champs">
          <label class="champ">Nom du projet <small>Facultatif</small><input name="nom" maxlength="120" placeholder="Mon van"></label>
          <label class="champ">Véhicule <small>Facultatif</small><input name="vehicule" maxlength="120" placeholder="Fourgon L2H2"></label>
          <label class="champ">Début du chantier<input type="date" name="debut" value="${t}" required></label>
        </div>
        <fieldset class="champ"><legend>Jours où tu travailles sur le van</legend>${choixJours([true, true, true, true, true, true, true].map((_, i) => i >= 5))}
          <small>Le week-end seulement par défaut : coche tes jours. Les durées des tâches se comptent en jours de chantier.</small></fieldset>
        <fieldset class="champ"><legend>Point de départ</legend>
          ${B.modeles.map((m, i) => `<label class="case"><input type="radio" name="modele" value="${m.id}" ${i === 0 ? 'checked' : ''}><span><b>${esc(m.nom)}</b> · ${pluriel(m.etapes.length, 'étape')}, ${pluriel(m.etapes.reduce((s, e) => s + e.groupes.reduce((x, g) => x + g.taches.length, 0), 0), 'tâche')}</span></label>`).join('')}
          <small>Masque ensuite les étapes qui ne concernent pas ton projet (pas de gaz, pas de galerie…), réordonne, ajoute tes propres tâches.</small></fieldset>
        <p class="erreur" role="alert"></p>
        <div class="accueil-pied"><span class="aide-pied">Tu pourras saisir ton budget par étape juste après.</span><button class="btn primaire" type="submit">Créer mon projet</button></div>
      </form></div>`;
    $('#form-accueil').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => f.getAll('jours').includes(String(i)));
      if (!jours.some(Boolean)) { $('.accueil .erreur').textContent = 'Coche au moins un jour de chantier.'; return; }
      const debut = R.estDate(f.get('debut')) ? f.get('debut') : t;
      const modele = B.modeles.find((m) => m.id === f.get('modele')) || B.modeles[0];
      const tutorielVu = E?.tutorielVu === true;
      E = etatVide();
      E.tutorielVu = tutorielVu;
      E.projet = { ...E.projet, nom: String(f.get('nom') || '').trim(), vehicule: String(f.get('vehicule') || '').trim(), debut, jours, modele: modele.id };
      E.etapes = R.appliquerModele(modele, uid);
      vue = 'etapes';
      sauver();
      demarrer();
      toast('Ton projet est prêt. Saisis le budget prévu de chaque étape depuis l\'onglet Budget.');
    });
  }

  // ---------- Rendu : application ----------
  const MARQUEUR = (forme, c) => ({
    rond: `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="var(--${c})"/></svg>`,
    carre: `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><rect width="10" height="10" fill="var(--${c})"/></svg>`,
    triangle: `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 0 10 10H0Z" fill="var(--${c})"/></svg>`,
    escalier: `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10V5h5V0h5v10Z" fill="var(--${c})"/></svg>`,
    demi: `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10A5 5 0 0 1 10 10V0H0Z" fill="var(--${c})"/></svg>`,
    losange: `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 0 10 5 5 10 0 5Z" fill="var(--${c})"/></svg>`,
  }[forme]);
  const ICONES = {
    semaine: MARQUEUR('rond', 'rouge'),
    etapes: MARQUEUR('carre', 'bleu'),
    planning: MARQUEUR('escalier', 'vert'),
    budget: MARQUEUR('triangle', 'jaune'),
    vasp: MARQUEUR('demi', 'bleu'),
    fiches: MARQUEUR('losange', 'rouge'),
    reglages: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M11 4h2v16h-2zM4 11h16v2H4z" fill="currentColor"/></svg>',
    haut: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m5 15 7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
    bas: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m5 9 7 7 7-7" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
    coche: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    demiCercle: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/></svg>',
    points: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>',
    photo: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/></svg>',
    video: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3Z"/></svg>',
  };
  const ONGLETS = [['semaine', 'Semaine'], ['etapes', 'Étapes'], ['planning', 'Planning'], ['budget', 'Budget'], ['vasp', 'Homologation'], ['fiches', 'Fiches']];

  function demarrer() {
    document.body.classList.add('app');
    const depuisUrl = location.hash.slice(1);
    if (ONGLETS.some(([id]) => id === depuisUrl)) vue = depuisUrl;
    $('#racine').innerHTML = `
      ${session.demo ? '<div class="bandeau-demo"><div><b>Mode démo</b><a class="bientot-demo" href="/catalogue/amenagement-van/"><strong>Bientôt en vente</strong><span>Être prévenu de la sortie</span></a><span>Van d\'exemple fictif, gardé sur cet appareil uniquement.</span><button data-action="demo-reinit">Recommencer la démo</button><button data-action="deconnexion">J\'ai un code d\'accès</button></div></div>' : ''}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Aménagement<br>de Van</span>
        <nav class="onglets onglets-6" aria-label="Sections">${ONGLETS.map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${nom}</span></button>`).join('')}</nav>
        <span class="sync" data-etat="ok" role="status"><i></i><b>Enregistré</b></span>
        <button class="btn-icone" data-action="tutoriel" aria-label="Comment ça marche" title="Comment ça marche">${ICONES.aide}</button>
        <button class="btn-icone" data-action="reglages" aria-label="Réglages et sauvegarde" title="Réglages">${ICONES.reglages}</button>
      </div></header>
      <main class="vue" id="vue" tabindex="-1"></main>`;
    majSync(session.demo ? 'demo' : (stock.lire(CLE_CACHE)?.nonEnvoye ? 'attente' : 'ok'));
    rendre();
    premiersPas();
  }

  let P = null; // planning calculé au dernier rendu
  function rendre() {
    if (!E || !$('#vue')) return;
    P = R.planning(E, auj());
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const titres = Object.fromEntries(ONGLETS);
    document.title = `${titres[vue]} · ${NOM}`;
    $('#vue').className = `vue vue-${vue}`;
    $('#vue').innerHTML = { semaine: vueSemaine, etapes: vueEtapes, planning: vuePlanning, budget: vueBudget, vasp: vueVasp, fiches: vueFiches }[vue]();
    if (vue === 'planning') requestAnimationFrame(defilerPlanning);
  }

  function changerVue(v) {
    vue = v;
    history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" class="forme-vide"><rect x="0" y="40" width="56" height="56" fill="var(--bleu)" opacity=".18"/><circle cx="62" cy="34" r="34" fill="var(--jaune)" opacity=".28"/><path d="M56 96 96 96 96 56Z" fill="var(--rouge)" opacity=".22"/></svg>';
  const periode = (p) => (p.debut === p.fin ? fmt(p.debut, { weekday: 'short', day: 'numeric', month: 'short' }) : `${fmt(p.debut)} → ${fmt(p.fin)}`);

  // Ligne d'une tâche (vues Semaine et Étapes)
  function ligneTache(x, opts = {}) {
    const { t } = x;
    const e = x.etape;
    const p = P.taches.get(t.id);
    const st = t.statut;
    const icone = st === 'fait' ? ICONES.coche : st === 'en-cours' ? ICONES.demiCercle : '';
    const details = [];
    if (opts.etape) details.push(esc(e.nom));
    if (p) details.push(st === 'fait' ? `fait le ${fmt(t.faitLe || p.fin)}` : periode(p));
    details.push(pluriel(t.duree, 'jour'));
    if (t.realisation === 'artisan') details.push(esc(t.artisan || 'artisan'));
    return `<li class="tache st-${st}${p && p.retard ? ' retard' : ''}" style="--c:var(--${couleurEtape(e)})">
      <button class="statut-tache" data-action="statut" data-id="${t.id}" aria-label="${esc(t.nom)} : ${STATUT_LIB[st]}. Changer le statut" title="À faire → en cours → fait">${icone}</button>
      <button class="tache-nom" data-action="tache" data-id="${t.id}"><b>${esc(t.nom)}</b><span>${details.join(' · ')}${p && p.retard ? ' · <em>en retard</em>' : ''}${t.video ? ` · ${ICONES.video}` : ''}${t.photo ? ` · ${ICONES.photo}` : ''}</span></button>
      ${opts.deplacer ? `<span class="deplacer"><button class="btn-icone petit" data-action="tache-haut" data-id="${t.id}" aria-label="Monter ${esc(t.nom)}">${ICONES.haut}</button><button class="btn-icone petit" data-action="tache-bas" data-id="${t.id}" aria-label="Descendre ${esc(t.nom)}">${ICONES.bas}</button></span>` : ''}
    </li>`;
  }

  // ---------- Semaine (tableau de bord) ----------
  function vueSemaine() {
    const t = auj();
    const S = R.semaine(E, P, t);
    const A = R.avancementGlobal(E);
    const G = R.budgetGlobal(E);
    const H = R.homologation(E, B);
    const rappels = R.rappelsVasp(E, B, P, t);
    const prochaine = R.tachesOrdonnees(E).find((x) => x.t.statut !== 'fait');
    const titre = E.projet.nom || 'Mon van';
    const glisse = P.finReference && P.fin && P.fin > P.finReference ? R.joursChantier(P.finReference, P.fin, E.projet.jours) - 1 : 0;
    return `
      <div class="vue-tete"><div><p class="surtitre">${esc(E.projet.vehicule || 'Aménagement de van')}</p><h1>${esc(titre)}</h1>
        <p>Semaine du ${fmt(S.lundi, { day: 'numeric', month: 'long' })} au ${fmt(S.dimanche, { day: 'numeric', month: 'long' })}. ${prochaine ? `Prochaine tâche : <b>${esc(prochaine.t.nom)}</b>.` : 'Toutes les tâches sont faites. Bravo&nbsp;!'}</p></div>
        <div class="actions"><button class="btn" data-action="vue" data-vue="etapes">Voir les étapes</button></div></div>
      <div class="tuiles">
        <div class="tuile" style="--c:var(--bleu)"><p class="surtitre">Avancement</p><b>${A.pct}<small>%</small></b><span>${A.faites} / ${pluriel(A.taches, 'tâche')} faites</span><div class="jauge"><i style="width:${A.pct}%"></i></div></div>
        <div class="tuile rond" style="--c:var(--jaune)"><p class="surtitre">Fin prévue</p><b class="b-date">${P.fin ? fmt(P.fin, { day: 'numeric', month: 'short' }) : '—'}</b><span>${glisse > 0 ? `${pluriel(glisse, 'jour')} de chantier de retard sur le plan initial` : 'dans les temps du plan initial'}</span></div>
        <div class="tuile" style="--c:var(--${G.depasse ? 'rouge' : 'vert'})"><p class="surtitre">Budget engagé</p><b class="b-date">${euros(G.engage, false)}</b><span>${G.prevu ? `sur ${euros(G.enveloppe, false)} prévus avec la provision` : 'budget prévu à saisir'}</span></div>
        <div class="tuile rond" style="--c:var(--rouge)"><p class="surtitre">Homologation</p><b>${H.obtenues}<small>/ ${H.total}</small></b><span>pièces du dossier réunies</span></div>
      </div>
      ${S.retard.length ? `<h2 class="titre-section">En retard <span>${pluriel(S.retard.length, 'tâche')} prévue${S.retard.length > 1 ? 's' : ''} avant aujourd'hui, replanifiée${S.retard.length > 1 ? 's' : ''} à partir d'aujourd'hui</span></h2>
        <ul class="taches">${S.retard.map((x) => ligneTache(x, { etape: true })).join('')}</ul>` : ''}
      <h2 class="titre-section">Cette semaine <span>${pluriel(S.prevues.length, 'tâche prévue', 'tâches prévues')}</span></h2>
      ${S.prevues.length ? `<ul class="taches">${S.prevues.map((x) => ligneTache(x, { etape: true })).join('')}</ul>` : `<p class="aide">Rien de prévu cette semaine${E.projet.jours.filter(Boolean).length < 7 ? ' (pense à vérifier tes jours de chantier dans les réglages)' : ''}.</p>`}
      ${rappels.length ? `<h2 class="titre-section">À penser pour l'homologation <span>avant ou pendant l'étape concernée</span></h2>
        <ul class="rappels">${rappels.map((r) => `<li><b>${esc(r.piece.nom)}</b><span>${esc(r.etape.nom)} · ${r.enCours ? 'en cours' : `commence le ${fmt(r.debut)}`}</span><button class="btn petit" data-action="piece" data-id="${r.piece.id}">Obtenue</button></li>`).join('')}</ul>` : ''}
      <p class="astuce">Touche le rond d'une tâche pour la passer en cours, puis faite : le planning se recale tout seul.</p>`;
  }

  // ---------- Étapes ----------
  function vueEtapes() {
    const liste = E.etapes.filter((e) => !e.masquee);
    const masquees = E.etapes.filter((e) => e.masquee);
    if (!ouvertes.size) { const enCours = liste.find((e) => R.avancementEtape(e).pct < 100); if (enCours) ouvertes.add(enCours.id); }
    return `
      <div class="vue-tete"><div><p class="surtitre">${pluriel(liste.length, 'étape')} · ${pluriel(R.tachesOrdonnees(E).length, 'tâche')}</p><h1>Étapes du chantier</h1>
        <p>Dans l'ordre du chantier. Réordonne avec les flèches, masque ce qui ne concerne pas ton van, ajoute tes tâches.</p></div>
        <div class="actions"><button class="btn" data-action="tout-ouvrir">${ouvertes.size >= liste.length ? 'Tout replier' : 'Tout déplier'}</button><button class="btn primaire" data-action="etape-nouvelle">${ICONES.plus} Étape</button></div></div>
      <ol class="etapes">${liste.map((e, i) => carteEtape(e, i, liste.length)).join('')}</ol>
      ${masquees.length ? `<h2 class="titre-section">Étapes masquées <span>hors planning, avancement et budget prévu ; leurs dépenses restent comptées</span></h2>
        <ul class="masquees">${masquees.map((e) => `<li><b>${esc(e.nom)}</b><span>${pluriel(R.tachesEtape(e).length, 'tâche')}</span><button class="btn petit" data-action="etape-afficher" data-id="${e.id}">Réafficher</button></li>`).join('')}</ul>` : ''}`;
  }

  function carteEtape(e, i, n) {
    const A = R.avancementEtape(e);
    const b = R.bornesEtape(e, P);
    const Bu = R.budgetEtape(e, E);
    const ouvert = ouvertes.has(e.id);
    const retard = R.tachesEtape(e).some((t) => P.taches.get(t.id)?.retard);
    const fiche = B.fiches.find((f) => f.code === e.code);
    return `<li class="carte-etape${ouvert ? ' ouverte' : ''}" style="--c:var(--${couleurEtape(e)})">
      <div class="etape-tete">
        <button class="etape-titre" data-action="etape-plier" data-id="${e.id}" aria-expanded="${ouvert}">
          <span class="etape-num">${i + 1}</span>
          <span class="etape-nom"><b>${esc(e.nom)}</b><span>${b ? periode(b) : 'aucune tâche'} · ${A.faites}/${A.taches} · ${Bu.prevu ? `${euros(Bu.engage, false)} / ${euros(Bu.prevu, false)}` : 'budget à saisir'}${retard ? ' · <em>retard</em>' : ''}</span></span>
          <span class="etape-pct">${A.pct}<small>%</small></span>
        </button>
        <span class="deplacer"><button class="btn-icone petit" data-action="etape-haut" data-id="${e.id}" ${i === 0 ? 'disabled' : ''} aria-label="Monter l'étape ${esc(e.nom)}">${ICONES.haut}</button><button class="btn-icone petit" data-action="etape-bas" data-id="${e.id}" ${i === n - 1 ? 'disabled' : ''} aria-label="Descendre l'étape ${esc(e.nom)}">${ICONES.bas}</button><button class="btn-icone petit" data-action="etape" data-id="${e.id}" aria-label="Modifier l'étape ${esc(e.nom)}">${ICONES.points}</button></span>
      </div>
      <div class="jauge-etape"><i style="width:${A.pct}%"></i></div>
      ${ouvert ? `<div class="etape-corps">
        ${e.notes ? `<p class="aide">${esc(e.notes)}</p>` : ''}
        ${e.groupes.map((gr) => `<section class="groupe-taches"><h3><button class="lien-groupe" data-action="groupe" data-id="${gr.id}" data-etape="${e.id}">${esc(gr.nom || 'Sans groupe')}</button></h3>
          <ul class="taches">${gr.taches.map((t) => ligneTache({ t, etape: e, groupe: gr }, { deplacer: true })).join('')}</ul>
          <button class="btn lien" data-action="tache-nouvelle" data-groupe="${gr.id}" data-etape="${e.id}">${ICONES.plus} Ajouter une tâche</button></section>`).join('')}
        <div class="rang"><button class="btn petit" data-action="groupe-nouveau" data-etape="${e.id}">${ICONES.plus} Groupe</button>${fiche ? `<button class="btn petit" data-action="fiche" data-id="${fiche.id}">Fiche méthode : ${esc(fiche.titre)}</button>` : ''}</div>
      </div>` : ''}
    </li>`;
  }

  // ---------- Planning (Gantt) ----------
  function vuePlanning() {
    const liste = visibles();
    if (!P.debut) return `<div class="vue-tete"><div><h1>Planning</h1></div></div><div class="vide-etat">${FORME_VIDE}<div><h3>Aucune tâche à planifier</h3><p>Ajoute des tâches dans l'onglet Étapes.</p></div></div>`;
    const t = auj();
    const debut = R.lundi(P.debut < t ? P.debut : t);
    const finVue = ajout(R.lundi(P.fin > t ? P.fin : t), 13);
    const nbJours = R.ecart(debut, finVue) + 1;
    const pas = echelle === 'jour' ? 26 : 7; // pixels par jour
    const largeur = nbJours * pas;
    const x = (s) => R.ecart(debut, s) * pas;
    const l = (a, b) => (R.ecart(a, b) + 1) * pas;
    // En-tête : mois et semaines (ou jours)
    const mois = [];
    for (let d = debut; d <= finVue; d = ajout(d, 1)) if (d === debut || d.endsWith('-01')) mois.push(d);
    const semaines = [];
    for (let d = debut; d <= finVue; d = ajout(d, 7)) semaines.push(d);
    const chantier = E.projet.jours;
    const fonds = echelle === 'jour' ? Array.from({ length: nbJours }, (_, k) => { const d = ajout(debut, k); return chantier[R.jourIndex(d)] ? '' : `<i class="off" style="left:${k * pas}px;width:${pas}px"></i>`; }).join('') : '';
    const rangs = [];
    liste.forEach((e) => {
      const b = R.bornesEtape(e, P);
      const A = R.avancementEtape(e);
      const ouvert = ouvertes.has(e.id);
      rangs.push(`<div class="g-rang g-etape" style="--c:var(--${couleurEtape(e)})"><button class="g-nom" data-action="etape-plier" data-id="${e.id}" aria-expanded="${ouvert}"><b>${esc(e.nom)}</b><span>${b ? periode(b) : '—'} · ${A.pct} %</span></button>
        <div class="g-piste" style="width:${largeur}px">${b ? `<span class="g-barre" style="left:${x(b.debut)}px;width:${l(b.debut, b.fin)}px"><i style="width:${A.pct}%"></i></span>` : ''}</div></div>`);
      if (ouvert) R.tachesEtape(e).forEach((tt) => {
        const p = P.taches.get(tt.id);
        if (!p) return;
        rangs.push(`<div class="g-rang g-tache st-${tt.statut}${p.retard ? ' retard' : ''}" style="--c:var(--${couleurEtape(e)})"><button class="g-nom" data-action="tache" data-id="${tt.id}"><b>${esc(tt.nom)}</b><span>${periode(p)}${p.retard ? ' · en retard' : ''}</span></button>
          <div class="g-piste" style="width:${largeur}px">${p.retard ? `<span class="g-ref" style="left:${x(p.reference.debut)}px;width:${l(p.reference.debut, p.reference.fin)}px" title="Prévu au départ"></span>` : ''}<span class="g-barre" style="left:${x(p.debut)}px;width:${l(p.debut, p.fin)}px" title="${esc(tt.nom)} : ${periode(p)}"></span></div></div>`);
      });
    });
    return `
      <div class="vue-tete"><div><p class="surtitre">${fmt(P.debut, { day: 'numeric', month: 'long' })} → ${fmt(P.fin, { day: 'numeric', month: 'long', year: 'numeric' })}</p><h1>Planning</h1>
        <p>Calculé à partir du ${fmt(E.projet.debut, { day: 'numeric', month: 'long' })}, sur tes jours de chantier (${E.projet.jours.map((v, i) => (v ? JOURS_COURTS[i].toLowerCase() : '')).filter(Boolean).join(', ')}). Touche une étape pour voir ses tâches.</p></div>
        <div class="actions"><div class="bascule" role="group" aria-label="Échelle"><button class="btn petit" data-action="echelle" data-val="semaine" aria-pressed="${echelle === 'semaine'}">Semaines</button><button class="btn petit" data-action="echelle" data-val="jour" aria-pressed="${echelle === 'jour'}">Jours</button></div><button class="btn petit" data-action="tout-ouvrir">${ouvertes.size >= liste.length ? 'Tout replier' : 'Tout déplier'}</button></div></div>
      <div class="gantt" id="gantt">
        <div class="g-rang g-entete"><div class="g-nom g-coin">Étape</div><div class="g-piste" style="width:${largeur}px">
          ${mois.map((d) => `<span class="g-mois" style="left:${x(d)}px">${fmt(d, { month: 'long', year: d.endsWith('-01') && d.slice(5, 7) === '01' ? 'numeric' : undefined })}</span>`).join('')}
          ${echelle === 'jour' ? Array.from({ length: nbJours }, (_, k) => { const d = ajout(debut, k); return `<span class="g-jour${chantier[R.jourIndex(d)] ? '' : ' off'}" style="left:${k * pas}px;width:${pas}px">${Number(d.slice(8))}</span>`; }).join('') : semaines.map((d) => `<span class="g-sem" style="left:${x(d)}px;width:${7 * pas}px">${Number(d.slice(8))}/${Number(d.slice(5, 7))}</span>`).join('')}
        </div></div>
        <div class="g-corps">${fonds ? `<div class="g-fonds" style="width:${largeur}px">${fonds}</div>` : ''}${rangs.join('')}<span class="g-auj" style="left:calc(var(--g-nom) + ${x(t) + pas / 2}px)" title="Aujourd'hui"></span></div>
      </div>
      <div class="legende"><span><i class="lg-barre"></i>Prévu</span><span><i class="lg-ref"></i>Plan initial d'une tâche en retard</span><span><i class="lg-auj"></i>Aujourd'hui</span>${echelle === 'jour' ? '<span><i class="lg-off"></i>Jour sans chantier</span>' : ''}</div>
      <p class="astuce">Une tâche non faite n'est jamais planifiée avant aujourd'hui : quand tu prends du retard, toute la suite se décale. Dans une tâche, choisis « en même temps que la précédente », « après telle tâche » ou une date « pas avant le » (rendez-vous d'un artisan, livraison).</p>`;
  }
  function defilerPlanning() {
    const g = $('#gantt'); const a = $('.g-auj');
    if (g && a) g.scrollLeft = Math.max(0, a.offsetLeft - g.clientWidth / 2);
  }

  // ---------- Budget ----------
  function vueBudget() {
    const G = R.budgetGlobal(E);
    const max = Math.max(1, ...G.etapes.map((x) => Math.max(x.prevu, x.engage)));
    const C = R.courses(E);
    const achats = [...E.achats].sort((a, b) => b.date.localeCompare(a.date));
    return `
      <div class="vue-tete"><div><p class="surtitre">Prévu face au réel</p><h1>Budget</h1>
        <p>Engagé = devis d'artisans retenus + achats + imprévus. Payé = achats réglés + paiements aux artisans. Le reste à payer est la différence.</p></div>
        <div class="actions"><button class="btn primaire" data-action="achat-nouveau">${ICONES.plus} Achat</button><button class="btn" data-action="devis-nouveau">${ICONES.plus} Devis</button><button class="btn" data-action="imprevu-nouveau">${ICONES.plus} Imprévu</button></div></div>
      <div class="tuiles">
        <div class="tuile" style="--c:var(--bleu)"><p class="surtitre">Prévu</p><b class="b-date">${euros(G.prevu, false)}</b><span>+ ${euros(G.provision, false)} de provision (${E.projet.imprevus} %)</span></div>
        <div class="tuile rond" style="--c:var(--${G.depasse ? 'rouge' : 'jaune'})"><p class="surtitre">Engagé</p><b class="b-date">${euros(G.engage, false)}</b><span>${G.disponible >= 0 ? `${euros(G.disponible, false)} encore disponibles` : `<em>${euros(-G.disponible, false)} au-delà de l'enveloppe</em>`}</span></div>
        <div class="tuile" style="--c:var(--vert)"><p class="surtitre">Payé</p><b class="b-date">${euros(G.paye, false)}</b><span>reste à payer ${euros(G.reste, false)}</span></div>
        <div class="tuile rond" style="--c:var(--rouge)"><p class="surtitre">Imprévus</p><b class="b-date">${euros(G.imprevusReels, false)}</b><span>${G.consommation === null ? 'aucune provision réglée' : `${G.consommation} % de la provision`}</span></div>
      </div>
      <div class="graphique"><div class="graphique-tete"><h2>Prévu et engagé par étape</h2><div class="legende"><span><i style="background:var(--sable)"></i>Prévu</span><span><i style="background:var(--bleu)"></i>Engagé</span><span><i style="background:var(--rouge)"></i>Dépassement</span></div></div>
        <ul class="barres-budget">${G.etapes.map((x) => `<li><span class="bb-nom">${esc(x.etape.nom)}</span><span class="bb-piste"><i class="bb-prevu" style="width:${(x.prevu / max) * 100}%"></i><i class="bb-engage${x.depasse ? ' depasse' : ''}" style="width:${(x.engage / max) * 100}%"></i></span><span class="bb-val">${euros(x.engage, false)}<small> / ${x.prevu ? euros(x.prevu, false) : '—'}</small></span></li>`).join('')}</ul></div>
      <h2 class="titre-section">Par étape <span>touche une étape pour saisir son budget prévu</span></h2>
      <div class="defile"><table class="tableau tableau-budget"><thead><tr><th>Étape</th><th class="nb">Prévu</th><th class="nb">Engagé</th><th class="nb">Payé</th><th class="nb">Reste à payer</th><th class="nb">Écart</th></tr></thead>
        <tbody>${G.etapes.map((x) => `<tr><td><button class="btn lien" data-action="etape-budget" data-id="${x.etape.id}">${esc(x.etape.nom)}</button></td><td class="nb">${x.prevu ? euros(x.prevu) : '<span class="discret">à saisir</span>'}</td><td class="nb">${euros(x.engage)}</td><td class="nb">${euros(x.paye)}</td><td class="nb">${euros(x.reste)}</td><td class="nb${x.ecart > 0 && x.prevu ? ' negatif' : ''}">${x.prevu ? (x.ecart > 0 ? '+' : '') + euros(x.ecart) : '—'}</td></tr>`).join('')}
        ${G.autres.engage ? `<tr><td class="discret">Étapes masquées ou supprimées</td><td class="nb">—</td><td class="nb">${euros(G.autres.engage)}</td><td class="nb">${euros(G.autres.paye)}</td><td class="nb">${euros(Math.max(0, G.autres.engage - G.autres.paye))}</td><td class="nb">—</td></tr>` : ''}</tbody>
        <tfoot><tr><td>Total</td><td class="nb">${euros(G.prevu)}</td><td class="nb">${euros(G.engage)}</td><td class="nb">${euros(G.paye)}</td><td class="nb">${euros(G.reste)}</td><td class="nb${G.engage - G.prevu > 0 ? ' negatif' : ''}">${G.prevu ? (G.engage - G.prevu > 0 ? '+' : '') + euros(R.cent(G.engage - G.prevu)) : '—'}</td></tr></tfoot></table></div>
      <h2 class="titre-section">Achats de fournitures <span>${pluriel(E.achats.length, 'achat')} · ${euros(R.somme(E.achats, (a) => a.ttc))}</span></h2>
      ${achats.length ? `<ul class="liste-budget">${achats.map((a) => `<li><button data-action="achat" data-id="${a.id}"><span class="lb-date">${fmt(a.date)}</span><span class="lb-nom"><b>${esc(a.libelle || 'Achat')}</b><span>${esc(etape(a.etapeId)?.nom || 'Sans étape')}${a.fournisseur ? ` · ${esc(a.fournisseur)}` : ''}${a.justificatif ? ` · ${ICONES.photo} justificatif` : ''}</span></span><span class="lb-val">${euros(a.ttc)}<small>${a.paye ? 'payé' : 'à payer'}</small></span></button></li>`).join('')}</ul>` : `<p class="aide">Aucun achat. Ajoute tes fournitures avec la photo du ticket : le montant peut être lu automatiquement.</p>`}
      <h2 class="titre-section">Devis d'artisans <span>compare, retiens, note les paiements</span></h2>
      ${E.devis.length ? `<ul class="liste-budget">${[...E.devis].sort((a, b) => (a.etapeId + a.ttc).localeCompare(b.etapeId + b.ttc)).map((d) => { const paye = R.somme(E.paiements.filter((p) => p.devisId === d.id), (p) => p.montant); return `<li class="${d.retenu ? 'retenu' : ''}"><button data-action="devis" data-id="${d.id}"><span class="lb-date">${d.retenu ? '<span class="etiquette">retenu</span>' : ''}</span><span class="lb-nom"><b>${esc(d.artisan || 'Artisan')}</b><span>${esc(etape(d.etapeId)?.nom || 'Sans étape')}${d.objet ? ` · ${esc(d.objet)}` : ''}${d.assurance === false ? ' · <em>sans assurance décennale indiquée</em>' : ''}</span></span><span class="lb-val">${euros(d.ttc)}<small>${d.retenu ? `payé ${euros(paye)}` : 'non retenu'}</small></span></button></li>`; }).join('')}</ul>` : '<p class="aide">Aucun devis. Ajoute ceux des artisans (gaz, carrosserie, électricité…) pour les comparer.</p>'}
      ${E.imprevus.length ? `<h2 class="titre-section">Imprévus <span>${euros(G.imprevusReels)}</span></h2><ul class="liste-budget">${E.imprevus.map((i) => `<li><button data-action="imprevu" data-id="${i.id}"><span class="lb-date">${fmt(i.date)}</span><span class="lb-nom"><b>${esc(i.libelle || 'Imprévu')}</b><span>${esc(etape(i.etapeId)?.nom || 'Sans étape')}</span></span><span class="lb-val">${euros(i.montant)}</span></button></li>`).join('')}</ul>` : ''}
      <h2 class="titre-section">Liste de courses <span>${C.aAcheter} à acheter · ${euros(C.restant)} estimés</span></h2>
      ${E.courses.length ? `<ul class="courses">${E.courses.map((c) => `<li class="${c.achete ? 'achete' : ''}"><label class="case"><input type="checkbox" data-action="course-cocher" data-id="${c.id}" ${c.achete ? 'checked' : ''}><span><b>${esc(c.nom)}</b> <small>${c.quantite > 1 ? `${c.quantite} × ` : ''}${euros(c.prix)} · ${esc(etape(c.etapeId)?.nom || '')}</small></span></label><button class="btn-icone petit" data-action="course" data-id="${c.id}" aria-label="Modifier ${esc(c.nom)}">${ICONES.points}</button></li>`).join('')}</ul>` : ''}
      <div class="rang"><button class="btn petit" data-action="course-nouvelle">${ICONES.plus} Article à acheter</button></div>`;
  }

  // ---------- Homologation ----------
  function vueVasp() {
    const H = R.homologation(E, B);
    const parCode = {};
    H.pieces.forEach((p) => { (parCode[p.code || 'general'] ||= []).push(p); });
    const nomCode = (c) => (c === 'general' ? 'Dossier' : (E.etapes.find((e) => e.code === c)?.nom || c));
    if (!B.parcours.length) return `<div class="vue-tete"><div><p class="surtitre">Réception à titre isolé</p><h1>Homologation</h1></div></div><p class="aide">Le parcours d'homologation est en cours de rédaction à partir des sources officielles.</p>`;
    return `
      <div class="vue-tete"><div><p class="surtitre">Réception à titre isolé · VASP</p><h1>Homologation</h1>
        <p>Le parcours, dans l'ordre, et les pièces à réunir au fil du chantier : certaines se prennent avant les travaux (photos avant découpe). ${H.faitesParcours} / ${B.parcours.length} étapes du parcours franchies.</p></div></div>
      <ol class="parcours">${H.parcours.map((s, i) => `<li class="${s.fait ? 'fait' : ''}${H.prochaine && H.prochaine.id === s.id ? ' prochaine' : ''}">
        <button class="parcours-coche" data-action="parcours" data-id="${s.id}" aria-pressed="${s.fait}" aria-label="${esc(s.titre)} : ${s.fait ? 'franchie' : 'à faire'}">${s.fait ? ICONES.coche : i + 1}</button>
        <div><h3>${esc(s.titre)}</h3><p>${s.texte}</p>${s.sources?.length ? `<p class="sources-ligne">Sources : ${s.sources.map((id) => { const so = B.sourcesVasp.find((x) => x.id === id); return so ? `<a class="source" href="${esc(so.url)}" target="_blank" rel="noopener">${esc(so.nom)}</a>` : ''; }).join(', ')}</p>` : ''}</div></li>`).join('')}</ol>
      <h2 class="titre-section">Pièces du dossier <span>${H.obtenues} / ${H.total} réunies</span></h2>
      <div class="jauge"><i style="width:${H.pct}%"></i></div>
      ${Object.entries(parCode).map(([c, l]) => `<section class="pieces"><h3>${esc(nomCode(c))}</h3><ul>${l.map((p) => { const s = E.vasp.pieces[p.id]; return `<li class="${s?.obtenu ? 'obtenue' : ''}"><label class="case"><input type="checkbox" data-action="piece-cocher" data-id="${p.id}" ${s?.obtenu ? 'checked' : ''}><span><b>${esc(p.nom)}</b>${p.detail ? `<small>${esc(p.detail)}</small>` : ''}${s?.obtenu && s.date ? `<small>obtenue le ${fmt(s.date)}</small>` : ''}</span></label>${p.exigee === false ? '<span class="etiquette">selon la DREAL</span>' : ''}</li>`; }).join('')}</ul></section>`).join('')}
      <details class="sources"><summary>Sources officielles (vérifiées le ${R.dateFr(B.sourcesDate)})</summary><ul>${B.sourcesVasp.map((s) => `<li><a class="source" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.nom)}</a>${s.note ? ` : ${esc(s.note)}` : ''}</li>`).join('')}</ul></details>
      <p class="aide">${AVERTISSEMENT}</p>`;
  }

  // ---------- Fiches méthode ----------
  function vueFiches() {
    return `
      <div class="vue-tete"><div><p class="surtitre">Repères avant de se lancer</p><h1>Fiches méthode</h1>
        <p>Matériel, déroulé, points de vigilance. Ajoute tes propres liens vidéo dans chaque tâche.</p></div></div>
      ${B.fiches.length ? `<div class="fiches">${B.fiches.map((f) => `<button class="carte-fiche" data-action="fiche" data-id="${f.id}" style="--c:var(--${f.couleur || 'bleu'})"><b>${esc(f.titre)}</b><span>${esc(f.resume)}</span></button>`).join('')}</div>` : '<p class="aide">Les fiches méthode arrivent avec la prochaine version.</p>'}
      <h2 class="titre-section">D'où viennent ces informations</h2>
      <div class="aide">${B.provenance || 'Le modèle d\'étapes et les fiches sont rédigés par QME à partir de pratiques courantes d\'aménagement de fourgons ; les règles d\'homologation, à partir des sources officielles citées dans l\'onglet Homologation.'}</div>
      <p class="aide">${AVERTISSEMENT}</p>`;
  }

  function modaleFiche(id) {
    const f = B.fiches.find((x) => x.id === id);
    if (!f) return;
    const corps = `<p>${esc(f.resume)}</p>
      ${f.materiel?.length ? `<h3 class="titre-etapes">Matériel</h3><ul class="puces">${f.materiel.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      ${f.etapes?.length ? `<h3 class="titre-etapes">Déroulé</h3><ol class="etapes-accueil">${f.etapes.map((m) => `<li>${esc(m)}</li>`).join('')}</ol>` : ''}
      ${f.vigilance?.length ? `<h3 class="titre-etapes">Points de vigilance</h3><ul class="puces">${f.vigilance.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      <p class="aide">${AVERTISSEMENT}</p>`;
    ouvrirModale(esc(f.titre), corps, '<button class="btn primaire" value="ok">Fermer</button>');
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
      if (err && typeof err.then === 'function') return;
      if (d.open) d.close();
    });
    if (!d.open) d.showModal();
    if (!estTel()) d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=file]),select,textarea')?.focus();
  }
  const piedEdition = (existe, libelle = 'Enregistrer') => `<button class="btn primaire" value="ok">${libelle}</button><button class="btn" value="annuler">Annuler</button>${existe ? '<button class="btn danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}`;
  const optionsEtapes = (sel, vide = false) => `${vide ? '<option value="">Sans étape</option>' : ''}${E.etapes.map((e) => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.nom)}${e.masquee ? ' (masquée)' : ''}</option>`).join('')}`;
  const lireMontant = (v) => R.montant(v);

  // Tâche
  function modaleTache(id, groupeId, etapeId) {
    const x = id ? R.trouverTache(E, id) : null;
    const t = x ? x.t : R.normaliserTache({ id: uid(), nom: '', duree: 1 });
    const e = x ? x.etape : etape(etapeId);
    const autres = R.tachesOrdonnees(E).filter((y) => y.t.id !== t.id && R.dependanceValide(E, t.id, y.t.id));
    const mode = t.avecPrecedente ? 'avec' : t.apres ? 'apres' : 'suite';
    const corps = `
      <label class="champ">Tâche<input name="nom" maxlength="200" required value="${esc(t.nom)}" placeholder="Ex. poser le lanterneau avant"></label>
      <fieldset class="champ"><legend>Statut</legend><div class="choix-radio">${R.STATUTS.map((s) => `<label class="case"><input type="radio" name="statut" value="${s}" ${t.statut === s ? 'checked' : ''}><span>${STATUT_LIB[s]}</span></label>`).join('')}</div></fieldset>
      <div class="rang-champs">
        <label class="champ">Durée <small>en jours de chantier</small><input type="number" name="duree" min="1" max="365" step="1" value="${t.duree}" required></label>
        <label class="champ">Commencée le<input type="date" name="commenceLe" value="${t.commenceLe || ''}"></label>
        <label class="champ">Faite le<input type="date" name="faitLe" value="${t.faitLe || ''}"></label>
      </div>
      <fieldset class="champ"><legend>Qui la réalise</legend><div class="choix-radio">
        <label class="case"><input type="radio" name="realisation" value="moi" ${t.realisation === 'moi' ? 'checked' : ''}><span>Je le fais moi-même</span></label>
        <label class="case"><input type="radio" name="realisation" value="artisan" ${t.realisation === 'artisan' ? 'checked' : ''}><span>Un artisan</span></label></div>
        <input name="artisan" maxlength="120" value="${esc(t.artisan)}" placeholder="Nom de l'artisan (facultatif)" aria-label="Nom de l'artisan"></fieldset>
      <fieldset class="champ"><legend>Quand la commencer</legend><div class="choix-radio colonne">
        <label class="case"><input type="radio" name="mode" value="suite" ${mode === 'suite' ? 'checked' : ''}><span>Après la tâche précédente</span></label>
        <label class="case"><input type="radio" name="mode" value="avec" ${mode === 'avec' ? 'checked' : ''}><span>En même temps que la tâche précédente</span></label>
        <label class="case"><input type="radio" name="mode" value="apres" ${mode === 'apres' ? 'checked' : ''}><span>Après une autre tâche :</span></label></div>
        <select name="apres" aria-label="Tâche à attendre"><option value="">Choisir…</option>${autres.map((y) => `<option value="${y.t.id}" ${y.t.id === t.apres ? 'selected' : ''}>${esc(y.etape.nom)} · ${esc(y.t.nom)}</option>`).join('')}</select>
        <label class="champ">Pas avant le <small>rendez-vous d'un artisan, livraison…</small><input type="date" name="pasAvant" value="${t.pasAvant || ''}"></label></fieldset>
      <label class="champ">Vidéo de référence <small>lien YouTube ou autre</small><input type="url" name="video" maxlength="500" inputmode="url" value="${esc(t.video)}" placeholder="https://…"></label>
      ${t.video ? `<p><a class="source" href="${esc(t.video)}" target="_blank" rel="noopener">Ouvrir la vidéo</a></p>` : ''}
      <label class="champ">Lien utile <small>tutoriel, fiche produit, plan</small><input type="url" name="lien" maxlength="500" inputmode="url" value="${esc(t.lien)}" placeholder="https://…"></label>
      <label class="champ">Notes<textarea name="notes" rows="3" maxlength="4000">${esc(t.notes)}</textarea></label>
      ${champPhoto('photo', t.photo, 'Photo de la tâche')}
      ${x ? `<p class="aide-pied">Étape : ${esc(e.nom)}. <button class="btn lien" type="button" data-action="achat-nouveau" data-etape="${e.id}" data-tache="${t.id}">Ajouter un achat pour cette tâche</button></p>` : ''}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(x ? 'Tâche' : 'Nouvelle tâche', corps, piedEdition(!!x), (f, choix) => {
      if (choix === 'supprimer') {
        retenir();
        x.groupe.taches.splice(x.groupe.taches.indexOf(t), 1);
        R.tachesOrdonnees(E, true).forEach((y) => { if (y.t.apres === t.id) y.t.apres = null; });
        E.achats.forEach((a) => { if (a.tacheId === t.id) a.tacheId = null; });
        sauver(); rendre(); toast(`« ${t.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom à la tâche.';
      const m = f.get('mode');
      if (m === 'apres' && !f.get('apres')) return 'Choisis la tâche à attendre.';
      retenir();
      const statut = f.get('statut');
      Object.assign(t, R.normaliserTache({
        ...t, nom, statut, duree: f.get('duree'),
        realisation: f.get('realisation'), artisan: String(f.get('artisan') || '').trim(),
        avecPrecedente: m === 'avec', apres: m === 'apres' ? f.get('apres') : null,
        pasAvant: f.get('pasAvant') || null, commenceLe: f.get('commenceLe') || null, faitLe: f.get('faitLe') || null,
        video: String(f.get('video') || '').trim(), lien: String(f.get('lien') || '').trim(), notes: String(f.get('notes') || ''),
        photo: f.get('photo') || null,
      }));
      if (t.statut === 'fait' && !t.faitLe) t.faitLe = auj();
      if (t.statut !== 'a-faire' && !t.commenceLe) t.commenceLe = t.statut === 'fait' ? t.faitLe : auj();
      if (t.statut !== 'fait') t.faitLe = null;
      if (!x) { const gr = e.groupes.find((g) => g.id === groupeId) || e.groupes[0]; gr.taches.push(t); }
      sauver(); rendre(); toast(x ? 'Tâche enregistrée.' : 'Tâche ajoutée.');
    });
    brancherPhoto('photo');
  }

  // Étape
  function modaleEtape(id) {
    const e = id ? etape(id) : null;
    const corps = `
      <label class="champ">Nom de l'étape<input name="nom" maxlength="120" required value="${esc(e?.nom || '')}"></label>
      <label class="champ">Budget prévu <small>en euros TTC</small><input name="budget" inputmode="decimal" value="${e?.budget || ''}" placeholder="0"></label>
      <label class="champ">Notes<textarea name="notes" rows="3" maxlength="4000">${esc(e?.notes || '')}</textarea></label>
      ${e ? `<label class="case"><input type="checkbox" name="masquee" ${e.masquee ? 'checked' : ''}><span>Masquer cette étape <small>(ne concerne pas mon van : elle sort du planning et de l'avancement)</small></span></label>` : ''}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(e ? 'Étape' : 'Nouvelle étape', corps, piedEdition(!!e), (f, choix) => {
      if (choix === 'supprimer') {
        const n = R.tachesEtape(e).length;
        if (!confirm(`Supprimer l'étape « ${e.nom} » et ses ${pluriel(n, 'tâche')} ? Ses achats et devis restent comptés dans le budget, sans étape. Pour la garder de côté, masque-la plutôt.`)) return 'Suppression abandonnée.';
        retenir();
        E.etapes.splice(E.etapes.indexOf(e), 1);
        const ids = new Set(R.tachesEtape(e).map((t) => t.id));
        R.tachesOrdonnees(E, true).forEach((y) => { if (ids.has(y.t.apres)) y.t.apres = null; });
        sauver(); rendre(); toast(`Étape « ${e.nom} » supprimée.`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom à l\'étape.';
      const budget = String(f.get('budget') || '').trim() ? lireMontant(f.get('budget')) : 0;
      if (budget === null) return 'Budget : saisis un montant en euros (ex. 1 250 ou 1250,50).';
      retenir();
      if (e) Object.assign(e, { nom, budget, notes: String(f.get('notes') || ''), masquee: f.get('masquee') === 'on' });
      else { const n = { id: uid(), code: '', nom, budget, notes: String(f.get('notes') || ''), masquee: false, groupes: [{ id: uid(), nom: '', taches: [] }] }; E.etapes.push(n); ouvertes.add(n.id); }
      sauver(); rendre(); toast(e?.masquee ? `« ${nom} » masquée : réaffiche-la en bas de l'onglet Étapes.` : 'Étape enregistrée.');
    });
  }

  function modaleGroupe(id, etapeId) {
    const e = etape(etapeId);
    const gr = id ? e.groupes.find((g) => g.id === id) : null;
    const corps = `<label class="champ">Nom du groupe <small>ex. Toit, Côtés, Mobilier</small><input name="nom" maxlength="120" value="${esc(gr?.nom || '')}"></label><p class="erreur" role="alert"></p>`;
    ouvrirModale(gr ? 'Groupe de tâches' : 'Nouveau groupe', corps, piedEdition(!!gr && e.groupes.length > 1), (f, choix) => {
      retenir();
      if (choix === 'supprimer') {
        if (gr.taches.length && !confirm(`Supprimer le groupe « ${gr.nom} » et ses ${pluriel(gr.taches.length, 'tâche')} ?`)) return 'Suppression abandonnée.';
        e.groupes.splice(e.groupes.indexOf(gr), 1);
        sauver(); rendre(); toast('Groupe supprimé.', { libelle: 'Annuler', faire: annuler });
        return;
      }
      const nom = String(f.get('nom') || '').trim();
      if (gr) gr.nom = nom; else e.groupes.push({ id: uid(), nom, taches: [] });
      sauver(); rendre();
    });
  }

  // Achat (avec justificatif et lecture du montant)
  function modaleAchat(id, defaut = {}) {
    const a = id ? E.achats.find((x) => x.id === id) : null;
    const v = a || { etapeId: defaut.etapeId || visibles().find((e) => R.avancementEtape(e).pct < 100)?.id || E.etapes[0]?.id, tacheId: defaut.tacheId || null, date: auj(), fournisseur: '', libelle: '', ttc: '', paye: true, justificatif: null };
    const taches = (eid) => (etape(eid) ? R.tachesEtape(etape(eid)) : []);
    const corps = `
      <label class="champ">Ce que tu as acheté<input name="libelle" maxlength="200" value="${esc(v.libelle)}" placeholder="Ex. lanterneau 40 × 40" required></label>
      ${champPhoto('justificatif', v.justificatif, 'Ticket ou facture', true)}
      <p class="lecture" id="lecture" role="status"></p>
      <div class="rang-champs">
        <label class="champ">Montant TTC<input name="ttc" inputmode="decimal" value="${v.ttc || ''}" placeholder="0,00" required></label>
        <label class="champ">Date<input type="date" name="date" value="${v.date}" required></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Étape<select name="etapeId">${optionsEtapes(v.etapeId)}</select></label>
        <label class="champ">Tâche <small>facultatif</small><select name="tacheId"><option value="">—</option>${taches(v.etapeId).map((t) => `<option value="${t.id}" ${t.id === v.tacheId ? 'selected' : ''}>${esc(t.nom)}</option>`).join('')}</select></label>
      </div>
      <label class="champ">Fournisseur<input name="fournisseur" maxlength="120" list="fournisseurs" value="${esc(v.fournisseur)}"><datalist id="fournisseurs">${B.fournisseurs.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <label class="case"><input type="checkbox" name="paye" ${v.paye ? 'checked' : ''}><span>Déjà payé</span></label>
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(a ? 'Achat' : 'Nouvel achat', corps, piedEdition(!!a), (f, choix) => {
      if (choix === 'supprimer') { retenir(); E.achats.splice(E.achats.indexOf(a), 1); sauver(); rendre(); toast('Achat supprimé.', { libelle: 'Annuler', faire: annuler }); return; }
      const ttc = lireMontant(f.get('ttc'));
      if (ttc === null || ttc <= 0) return 'Montant : saisis le total TTC en euros (ex. 129,90).';
      if (!R.estDate(f.get('date'))) return 'Date : choisis la date de l\'achat.';
      retenir();
      const n = { id: a?.id || uid(), etapeId: f.get('etapeId'), tacheId: f.get('tacheId') || null, date: f.get('date'), fournisseur: String(f.get('fournisseur') || '').trim(), libelle: String(f.get('libelle') || '').trim(), ttc, paye: f.get('paye') === 'on', justificatif: f.get('justificatif') || null, lu: lectureEnCours ? { montant: lectureEnCours.montant, source: lectureEnCours.source } : (a?.lu || null) };
      if (a) Object.assign(a, n); else E.achats.push(n);
      sauver(); rendre(); toast(a ? 'Achat enregistré.' : `Achat ajouté : ${euros(ttc)}.`);
    });
    lectureEnCours = null;
    const sel = modale().querySelector('[name=etapeId]');
    sel.addEventListener('change', () => { modale().querySelector('[name=tacheId]').innerHTML = `<option value="">—</option>${taches(sel.value).map((t) => `<option value="${t.id}">${esc(t.nom)}</option>`).join('')}`; });
    brancherPhoto('justificatif', true);
  }

  function modaleDevis(id) {
    const d = id ? E.devis.find((x) => x.id === id) : null;
    const v = d || { etapeId: visibles()[0]?.id, artisan: '', objet: '', ht: '', ttc: '', date: auj(), retenu: false, assurance: null, notes: '' };
    const paiements = d ? E.paiements.filter((p) => p.devisId === d.id) : [];
    const corps = `
      <div class="rang-champs"><label class="champ">Artisan<input name="artisan" maxlength="120" value="${esc(v.artisan)}" required></label>
        <label class="champ">Étape<select name="etapeId">${optionsEtapes(v.etapeId)}</select></label></div>
      <label class="champ">Objet<input name="objet" maxlength="300" value="${esc(v.objet)}" placeholder="Ex. réseau gaz et contrôle"></label>
      <div class="rang-champs"><label class="champ">Montant HT<input name="ht" inputmode="decimal" value="${v.ht || ''}"></label>
        <label class="champ">Montant TTC<input name="ttc" inputmode="decimal" value="${v.ttc || ''}" required></label>
        <label class="champ">Date<input type="date" name="date" value="${v.date || ''}"></label></div>
      <fieldset class="champ"><legend>Assurance professionnelle indiquée sur le devis</legend><div class="choix-radio">
        <label class="case"><input type="radio" name="assurance" value="oui" ${v.assurance === true ? 'checked' : ''}><span>Oui</span></label>
        <label class="case"><input type="radio" name="assurance" value="non" ${v.assurance === false ? 'checked' : ''}><span>Non</span></label>
        <label class="case"><input type="radio" name="assurance" value="" ${v.assurance === null ? 'checked' : ''}><span>Je ne sais pas</span></label></div></fieldset>
      <label class="case"><input type="checkbox" name="retenu" ${v.retenu ? 'checked' : ''}><span>Devis retenu <small>(compte dans l'engagé)</small></span></label>
      <label class="champ">Notes<textarea name="notes" rows="2" maxlength="2000">${esc(v.notes)}</textarea></label>
      ${d ? `<div class="groupe"><h3>Paiements à l'artisan</h3>${paiements.length ? `<ul class="puces">${paiements.map((p) => `<li>${fmt(p.date)} · ${euros(p.montant)}${p.note ? ` · ${esc(p.note)}` : ''} <button type="button" class="btn lien" data-action="paiement-suppr" data-id="${p.id}">retirer</button></li>`).join('')}</ul>` : '<p class="aide-pied">Aucun paiement.</p>'}
        <div class="rang-champs"><label class="champ">Montant payé<input name="paiement" inputmode="decimal" placeholder="0,00"></label><label class="champ">Le<input type="date" name="paiementDate" value="${auj()}"></label><label class="champ">Note<input name="paiementNote" maxlength="300" placeholder="Acompte, solde…"></label></div></div>` : ''}
      <p class="erreur" role="alert"></p>`;
    ouvrirModale(d ? 'Devis' : 'Nouveau devis', corps, piedEdition(!!d), (f, choix) => {
      if (choix === 'supprimer') { retenir(); E.devis.splice(E.devis.indexOf(d), 1); E.paiements = E.paiements.filter((p) => p.devisId !== d.id); sauver(); rendre(); toast('Devis supprimé.', { libelle: 'Annuler', faire: annuler }); return; }
      const ttc = lireMontant(f.get('ttc'));
      if (ttc === null || ttc <= 0) return 'Montant TTC : saisis un montant en euros.';
      const ht = String(f.get('ht') || '').trim() ? lireMontant(f.get('ht')) : 0;
      if (ht === null) return 'Montant HT : saisis un montant en euros, ou laisse vide.';
      const pv = String(f.get('paiement') || '').trim();
      const paiement = pv ? lireMontant(pv) : null;
      if (pv && (paiement === null || paiement <= 0)) return 'Paiement : saisis un montant en euros.';
      retenir();
      const as = f.get('assurance');
      const n = { id: d?.id || uid(), etapeId: f.get('etapeId'), artisan: String(f.get('artisan') || '').trim(), objet: String(f.get('objet') || '').trim(), ht, ttc, date: f.get('date') || null, retenu: f.get('retenu') === 'on', assurance: as === 'oui' ? true : as === 'non' ? false : null, notes: String(f.get('notes') || '') };
      if (d) Object.assign(d, n); else E.devis.push(n);
      if (paiement) E.paiements.push({ id: uid(), devisId: n.id, date: R.estDate(f.get('paiementDate')) ? f.get('paiementDate') : auj(), montant: paiement, note: String(f.get('paiementNote') || '').trim() });
      sauver(); rendre(); toast('Devis enregistré.');
    });
  }

  function modaleImprevu(id) {
    const i = id ? E.imprevus.find((x) => x.id === id) : null;
    const v = i || { etapeId: visibles()[0]?.id, libelle: '', montant: '', date: auj() };
    const corps = `<label class="champ">Imprévu<input name="libelle" maxlength="200" value="${esc(v.libelle)}" placeholder="Ex. rouille sous le plancher" required></label>
      <div class="rang-champs"><label class="champ">Montant<input name="montant" inputmode="decimal" value="${v.montant || ''}" required></label><label class="champ">Date<input type="date" name="date" value="${v.date}"></label></div>
      <label class="champ">Étape<select name="etapeId">${optionsEtapes(v.etapeId)}</select></label><p class="erreur" role="alert"></p>`;
    ouvrirModale(i ? 'Imprévu' : 'Nouvel imprévu', corps, piedEdition(!!i), (f, choix) => {
      if (choix === 'supprimer') { retenir(); E.imprevus.splice(E.imprevus.indexOf(i), 1); sauver(); rendre(); return; }
      const m = lireMontant(f.get('montant'));
      if (m === null || m <= 0) return 'Montant : saisis un montant en euros.';
      retenir();
      const n = { id: i?.id || uid(), etapeId: f.get('etapeId'), libelle: String(f.get('libelle') || '').trim(), montant: m, date: R.estDate(f.get('date')) ? f.get('date') : auj() };
      if (i) Object.assign(i, n); else E.imprevus.push(n);
      sauver(); rendre(); toast('Imprévu enregistré : il est pris sur la provision.');
    });
  }

  function modaleCourse(id) {
    const c = id ? E.courses.find((x) => x.id === id) : null;
    const v = c || { etapeId: visibles().find((e) => R.avancementEtape(e).pct < 100)?.id || E.etapes[0]?.id, nom: '', quantite: 1, prix: '', achete: false };
    const corps = `<label class="champ">Article<input name="nom" maxlength="200" value="${esc(v.nom)}" required></label>
      <div class="rang-champs"><label class="champ">Quantité<input type="number" name="quantite" min="1" step="1" value="${v.quantite}"></label><label class="champ">Prix unitaire estimé<input name="prix" inputmode="decimal" value="${v.prix || ''}"></label></div>
      <label class="champ">Étape<select name="etapeId">${optionsEtapes(v.etapeId)}</select></label><p class="erreur" role="alert"></p>`;
    ouvrirModale(c ? 'Article à acheter' : 'Nouvel article', corps, piedEdition(!!c), (f, choix) => {
      if (choix === 'supprimer') { retenir(); E.courses.splice(E.courses.indexOf(c), 1); sauver(); rendre(); return; }
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Nomme l\'article.';
      const prix = String(f.get('prix') || '').trim() ? lireMontant(f.get('prix')) : 0;
      if (prix === null) return 'Prix : saisis un montant en euros.';
      retenir();
      const n = { id: c?.id || uid(), etapeId: f.get('etapeId'), nom, quantite: Math.max(1, Number(f.get('quantite')) || 1), prix, achete: c?.achete || false };
      if (c) Object.assign(c, n); else E.courses.push(n);
      sauver(); rendre();
    });
  }

  // Article coché acheté : proposer de l'enregistrer comme achat.
  function cocherCourse(c, coche) {
    retenir();
    c.achete = coche;
    sauver(); rendre();
    if (coche) {
      const ligne = R.cent(c.quantite * c.prix);
      toast(`« ${c.nom} » acheté.`, { libelle: 'Ajouter aux achats', faire: () => modaleAchat(null, { etapeId: c.etapeId, libelle: c.nom, ttc: ligne }) });
    }
  }

  // ---------- Photos : réduites en JPEG pour tenir dans les données synchronisées ----------
  const PHOTO_MAX = 90000; // caractères (≈ 65 ko)
  function chargerImage(fichier) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(fichier);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('illisible')); };
      img.src = url;
    });
  }
  async function reduireImage(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) throw new Error('illisible');
    const toile = document.createElement('canvas');
    const ctx = toile.getContext('2d');
    for (const [cote, q] of [[1000, 0.6], [880, 0.55], [760, 0.5], [640, 0.48], [520, 0.45], [400, 0.42]]) {
      const k = Math.min(1, cote / Math.max(w, h));
      toile.width = Math.round(w * k); toile.height = Math.round(h * k);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, toile.width, toile.height);
      ctx.drawImage(img, 0, 0, toile.width, toile.height);
      const d = toile.toDataURL('image/jpeg', q);
      if (d.length <= PHOTO_MAX) return d;
    }
    throw new Error('trop lourde');
  }
  const champPhoto = (nom, valeur, legende, lecture = false) => `<fieldset class="champ champ-photo"><legend>${legende} <small>facultatif</small></legend>
      <div class="photo-apercu" id="apercu-${nom}">${valeur ? `<img src="${esc(valeur)}" alt="${legende}">` : '<span>Aucune photo</span>'}</div>
      <input type="hidden" name="${nom}" value="${valeur ? esc(valeur) : ''}">
      <div class="rang"><label class="btn petit fichier">${ICONES.photo} Photo<input type="file" accept="image/*" id="fichier-${nom}"></label>${lecture ? `<button type="button" class="btn petit" id="lire-${nom}" ${valeur ? '' : 'disabled'}>Lire le montant</button>` : ''}<button type="button" class="btn petit" id="retirer-${nom}" ${valeur ? '' : 'hidden'}>Retirer</button></div>
      ${lecture ? '<small>La lecture se fait dans ton navigateur : l\'image n\'est envoyée à aucun service. Vérifie toujours le montant proposé.</small>' : ''}</fieldset>`;
  let lectureEnCours = null;
  let imageSource = null; // image d'origine, pleine résolution, pour la lecture
  function brancherPhoto(nom, lecture = false) {
    const d = modale();
    const champ = d.querySelector(`[name=${nom}]`);
    const apercu = d.querySelector(`#apercu-${nom}`);
    const retirer = d.querySelector(`#retirer-${nom}`);
    const lire = d.querySelector(`#lire-${nom}`);
    imageSource = null;
    d.querySelector(`#fichier-${nom}`).addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const img = await chargerImage(fichier);
        const reduite = await reduireImage(img);
        imageSource = img;
        champ.value = reduite;
        apercu.innerHTML = `<img src="${reduite}" alt="Aperçu">`;
        retirer.hidden = false;
        if (lire) { lire.disabled = false; lireFactureImage(img); }
      } catch (x) { toast(x.message === 'trop lourde' ? 'Cette photo est trop lourde, même réduite.' : 'Cette image ne peut pas être lue.'); }
    });
    retirer.addEventListener('click', () => { champ.value = ''; apercu.innerHTML = '<span>Aucune photo</span>'; retirer.hidden = true; if (lire) lire.disabled = true; imageSource = null; });
    lire?.addEventListener('click', async () => {
      let img = imageSource;
      if (!img && champ.value) { img = new Image(); img.src = champ.value; await img.decode().catch(() => {}); }
      if (img) lireFactureImage(img);
    });
    void lecture;
  }

  // ---------- Lecture d'une facture (prototype) ----------
  // Reconnaissance de caractères dans le navigateur (Tesseract.js, chargé à la demande depuis jsDelivr, avec le
  // modèle de langue française). L'image ne quitte pas l'appareil ; seule la bibliothèque est téléchargée.
  const TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let tesseract = null;
  function chargerTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseract) return tesseract;
    tesseract = new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = TESSERACT; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = () => (window.Tesseract ? ok(window.Tesseract) : ko(new Error('absent')));
      s.onerror = () => { tesseract = null; ko(new Error('reseau')); };
      document.head.appendChild(s);
    });
    return tesseract;
  }
  async function lireFactureImage(img) {
    const zone = $('#lecture');
    if (!zone) return;
    zone.className = 'lecture en-cours';
    zone.textContent = 'Lecture du ticket… (quelques secondes, la première fois un peu plus)';
    try {
      const T = await chargerTesseract();
      // Image agrandie en niveaux de gris : meilleure reconnaissance des petits caractères des tickets.
      const toile = document.createElement('canvas');
      const k = Math.min(2, 1800 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
      toile.width = Math.round((img.naturalWidth || img.width) * k); toile.height = Math.round((img.naturalHeight || img.height) * k);
      const ctx = toile.getContext('2d');
      ctx.filter = 'grayscale(1) contrast(1.3)';
      ctx.drawImage(img, 0, 0, toile.width, toile.height);
      const { data } = await T.recognize(toile, 'fra');
      const r = R.lireFacture(data.text);
      const date = R.dateFacture(data.text);
      if (!$('#lecture')) return;
      if (!r) { zone.className = 'lecture echec'; zone.textContent = 'Aucun montant trouvé sur cette image : saisis-le à la main.'; return; }
      lectureEnCours = r;
      const m = modale();
      m.querySelector('[name=ttc]').value = r.montant.toFixed(2).replace('.', ',');
      if (date && date <= auj()) m.querySelector('[name=date]').value = date;
      zone.className = `lecture ${r.fiable ? 'ok' : 'douteux'}`;
      zone.innerHTML = `Montant lu : <b>${euros(r.montant)}</b> (${esc(r.source)}${r.ligne ? ` : « ${esc(r.ligne.slice(0, 60))} »` : ''})${date ? `, date ${R.dateFr(date)}` : ''}. ${r.fiable ? 'Vérifie-le avant d\'enregistrer.' : 'Lecture incertaine : vérifie bien le montant.'}`;
    } catch (x) {
      if (!$('#lecture')) return;
      zone.className = 'lecture echec';
      zone.textContent = x.message === 'reseau' ? 'La lecture automatique a besoin d\'internet la première fois. Saisis le montant à la main.' : 'Lecture impossible sur cet appareil. Saisis le montant à la main.';
    }
  }

  // ---------- Réglages ----------
  function modaleReglages() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const taille = R.taille(E);
    const pct = Math.round((taille / 900000) * 100);
    const photos = R.tachesOrdonnees(E, true).filter((x) => x.t.photo).length + E.achats.filter((a) => a.justificatif).length;
    const corps = `
      <div class="rang-champs"><label class="champ">Nom du projet<input name="nom" maxlength="120" value="${esc(E.projet.nom)}"></label>
        <label class="champ">Véhicule<input name="vehicule" maxlength="120" value="${esc(E.projet.vehicule)}"></label></div>
      <div class="rang-champs"><label class="champ">Début du chantier<input type="date" name="debut" value="${E.projet.debut}" required></label>
        <label class="champ">Provision pour imprévus <small>en % du budget prévu</small><input type="number" name="imprevus" min="0" max="50" step="1" value="${E.projet.imprevus}"></label></div>
      <fieldset class="champ"><legend>Jours de chantier</legend>${choixJours(E.projet.jours)}<small>Les durées se comptent en jours de chantier ; le planning saute les autres jours.</small></fieldset>
      <p class="erreur" role="alert"></p>
      <div class="groupe"><h3>Espace utilisé</h3><p class="aide-pied">${pct} % de l'espace synchronisé (${pluriel(photos, 'photo')}). Chaque photo est réduite à environ 60 ko ; au-delà de 100 %, l'enregistrement en ligne est refusé.</p><div class="jauge"><i style="width:${Math.min(100, pct)}%;${pct > 80 ? 'background:var(--rouge)' : ''}"></i></div></div>
      <div class="groupe"><h3>Sauvegarde</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Ton projet est enregistré en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
        <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie (JSON)</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label><button class="btn petit" type="button" data-action="csv">Dépenses en CSV</button></div></div>
      <div class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p>`}
        <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button><button class="btn petit danger" type="button" data-action="recommencer">Recommencer à zéro</button></div></div>
      <div class="groupe"><h3>Comment ça marche</h3><div class="rang"><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></div>
      <div class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application, même dans le van.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></div>
      <div class="groupe"><h3>À savoir</h3><p class="aide">${AVERTISSEMENT}</p></div>`;
    ouvrirModale('Réglages', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => f.getAll('jours').includes(String(i)));
      if (!jours.some(Boolean)) return 'Coche au moins un jour de chantier.';
      if (!R.estDate(f.get('debut'))) return 'Choisis la date de début du chantier.';
      retenir();
      Object.assign(E.projet, { nom: String(f.get('nom') || '').trim(), vehicule: String(f.get('vehicule') || '').trim(), debut: f.get('debut'), jours, imprevus: Math.min(50, Math.max(0, Number(f.get('imprevus')) || 0)) });
      sauver(); rendre(); toast('Réglages enregistrés : le planning est recalculé.');
    });
    $('#import').addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const d = JSON.parse(await fichier.text());
        if (!Array.isArray(d.etapes) || !d.projet) throw new Error();
        if (!confirm(`Remplacer ton projet actuel par cette copie (${pluriel(d.etapes.length, 'étape')}, ${pluriel((d.achats || []).length, 'achat')}) ?`)) return;
        const vu = E.tutorielVu;
        E = normaliser(d); delete E.majLe; E.tutorielVu = E.tutorielVu || vu;
        modale().close(); sauver(); rendre(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide d\'Aménagement de Van.'); }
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
  const exporter = () => telecharger(JSON.stringify(E, null, 2), 'application/json', `amenagement-van-${auj()}.json`);
  function exporterCsv() {
    const c = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const n = (v) => String(R.cent(v)).replace('.', ',');
    const lignes = [['Type', 'Date', 'Étape', 'Libellé', 'Fournisseur ou artisan', 'Montant TTC', 'Payé'].map(c).join(';')];
    E.achats.forEach((a) => lignes.push([c('Achat'), c(R.dateFr(a.date)), c(etape(a.etapeId)?.nom), c(a.libelle), c(a.fournisseur), n(a.ttc), c(a.paye ? 'oui' : 'non')].join(';')));
    E.devis.filter((d) => d.retenu).forEach((d) => lignes.push([c('Devis retenu'), c(R.dateFr(d.date)), c(etape(d.etapeId)?.nom), c(d.objet), c(d.artisan), n(d.ttc), n(R.somme(E.paiements.filter((p) => p.devisId === d.id), (p) => p.montant))].join(';')));
    E.imprevus.forEach((i) => lignes.push([c('Imprévu'), c(R.dateFr(i.date)), c(etape(i.etapeId)?.nom), c(i.libelle), c(''), n(i.montant), c('')].join(';')));
    telecharger('﻿' + lignes.join('\r\n'), 'text/csv;charset=utf-8', `depenses-van-${auj()}.csv`);
  }

  // ---------- Comment ça marche ----------
  function modaleTutoriel(auto = false) {
    const jours = E.projet.jours.map((v, i) => (v ? JOURS_COURTS[i].toLowerCase() : '')).filter(Boolean).join(', ');
    const blocs = [
      ['ciel', 'Les étapes, dans l\'ordre', `Ton chantier part d'un modèle de ${E.etapes.length} étapes découpées en groupes et en tâches. Réordonne avec les flèches, masque ce qui ne concerne pas ton van (une étape masquée sort du planning et de l'avancement), ajoute tes propres tâches. Touche le rond d'une tâche pour la passer «&nbsp;en cours&nbsp;», puis «&nbsp;faite&nbsp;».`],
      ['beurre', 'Un planning qui se recale', `Chaque tâche a une durée en jours de chantier (tes jours&nbsp;: ${jours}). Elles s'enchaînent dans l'ordre, sauf si tu choisis «&nbsp;en même temps que la précédente&nbsp;», «&nbsp;après telle tâche&nbsp;» ou «&nbsp;pas avant le&nbsp;». Une tâche non faite n'est jamais placée avant aujourd'hui&nbsp;: un retard décale toute la suite.`],
      ['rose', 'Le budget, prévu face au réel', `Saisis le budget prévu de chaque étape. L'engagé additionne les devis d'artisans retenus, tes achats et les imprévus&nbsp;; le payé, les achats réglés et les paiements aux artisans. La provision pour imprévus (${E.projet.imprevus}&nbsp;% du prévu) se règle dans les réglages.`],
      ['sable', 'Tickets et factures', `Ajoute un achat avec la photo du ticket&nbsp;: le montant et la date peuvent être lus automatiquement, dans ton navigateur, sans envoyer l'image. Vérifie toujours le montant proposé&nbsp;: la lecture peut se tromper.`],
      ['ciel', 'L\'homologation au fil du chantier', `L'onglet <b>Homologation</b> déroule le parcours de la réception à titre isolé et la liste des pièces à réunir. Certaines se prennent avant les travaux (photos avant découpe)&nbsp;: la page <b>Semaine</b> te les rappelle quand l'étape approche.`],
    ];
    const corps = `
      <p>L'outil calcule ton planning, ton avancement et ton budget. Ton rôle&nbsp;: cocher ce que tu fais et noter ce que tu dépenses.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide"><b>Fiches</b> rassemble des repères de méthode. ${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Ton projet est enregistré en ligne avec ta clé : tu le retrouves sur tous tes appareils.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    ouvrirModale('Comment ça marche', corps, `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`);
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
      <p>Enregistre ton projet sur ton écran d'accueil : il s'ouvre ensuite d'un geste, en plein écran, comme une application, sans rien télécharger dans un magasin d'applications.</p>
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
  // Statut d'une tâche : à faire → en cours → fait → à faire.
  function cyclerStatut(id) {
    const x = R.trouverTache(E, id);
    if (!x) return;
    const t = x.t;
    retenir();
    const suivant = { 'a-faire': 'en-cours', 'en-cours': 'fait', fait: 'a-faire' }[t.statut];
    t.statut = suivant;
    if (suivant === 'en-cours') { t.commenceLe = t.commenceLe || auj(); t.faitLe = null; }
    if (suivant === 'fait') { t.faitLe = auj(); t.commenceLe = t.commenceLe || auj(); }
    if (suivant === 'a-faire') { t.commenceLe = null; t.faitLe = null; }
    sauver(); rendre();
    const A = R.avancementEtape(x.etape);
    toast(suivant === 'fait' && A.pct === 100 ? `Étape « ${x.etape.nom} » terminée !` : `« ${t.nom} » : ${STATUT_LIB[suivant]}.`, { libelle: 'Annuler', faire: annuler });
    document.querySelector(`[data-action="statut"][data-id="${id}"]`)?.focus({ preventScroll: true });
  }

  function deplacerTache(id, sens) {
    const x = R.trouverTache(E, id);
    if (!x) return;
    retenir();
    if (!R.deplacer(x.groupe.taches, id, sens)) {
      // Passe au groupe voisin de la même étape
      const gi = x.etape.groupes.indexOf(x.groupe) + sens;
      const cible = x.etape.groupes[gi];
      if (!cible) return;
      x.groupe.taches.splice(x.groupe.taches.indexOf(x.t), 1);
      if (sens < 0) cible.taches.push(x.t); else cible.taches.unshift(x.t);
    }
    sauver(); rendre();
    document.querySelector(`[data-action="tache-${sens < 0 ? 'haut' : 'bas'}"][data-id="${id}"]`)?.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'demo': ouvrirDemo(); break;
      case 'demo-reinit': if (confirm('Effacer les données de démo et repartir de l\'exemple ?')) { stock.suppr(CLE_DEMO); const vu = E.tutorielVu; E = donneesDemo(); E.tutorielVu = vu; cache(); rendre(); } break;
      case 'deconnexion': if (modale().open) modale().close(); deconnecter(); break;
      case 'recommencer':
        if (confirm('Effacer tout le projet (étapes, budget, achats, homologation) et repartir d\'un modèle ? Télécharge d\'abord une copie si tu veux la garder.')) { const vu = E.tutorielVu; modale().close(); E = { ...etatVide(), tutorielVu: vu }; if (session.demo) cache(); ecranAccueil(); }
        break;
      case 'vue': if (modale().open) modale().close(); changerVue(el.dataset.vue); break;
      case 'reglages': modaleReglages(); break;
      case 'ecran-accueil': modaleEcranAccueil(); break;
      case 'tutoriel': modaleTutoriel(); break;
      case 'installer': installer(); break;
      case 'exporter': exporter(); break;
      case 'csv': exporterCsv(); break;
      case 'fermer': modale().close(); break;
      case 'statut': cyclerStatut(id); break;
      case 'tache': modaleTache(id); break;
      case 'tache-nouvelle': modaleTache(null, el.dataset.groupe, el.dataset.etape); break;
      case 'tache-haut': deplacerTache(id, -1); break;
      case 'tache-bas': deplacerTache(id, 1); break;
      case 'etape': modaleEtape(id); break;
      case 'etape-budget': modaleEtape(id); break;
      case 'etape-nouvelle': modaleEtape(null); break;
      case 'etape-plier': if (ouvertes.has(id)) ouvertes.delete(id); else ouvertes.add(id); rendre(); break;
      case 'tout-ouvrir': { const l = visibles(); if (ouvertes.size >= l.length) ouvertes.clear(); else l.forEach((x) => ouvertes.add(x.id)); if (!ouvertes.size) ouvertes.add('__aucune'); rendre(); break; }
      case 'etape-haut': case 'etape-bas': {
        // Déplacement parmi les étapes visibles (les masquées gardent leur place relative).
        const l = visibles();
        const i = l.findIndex((x) => x.id === id);
        const voisine = l[i + (action === 'etape-haut' ? -1 : 1)];
        if (!voisine) break;
        retenir();
        const a = E.etapes.findIndex((x) => x.id === id), b = E.etapes.indexOf(voisine);
        [E.etapes[a], E.etapes[b]] = [E.etapes[b], E.etapes[a]];
        sauver(); rendre();
        document.querySelector(`[data-action="${action}"][data-id="${id}"]`)?.focus({ preventScroll: true });
        break;
      }
      case 'etape-afficher': { const x = etape(id); if (x) { retenir(); x.masquee = false; sauver(); rendre(); toast(`« ${x.nom} » réaffichée.`, { libelle: 'Annuler', faire: annuler }); } break; }
      case 'groupe': modaleGroupe(id, el.dataset.etape); break;
      case 'groupe-nouveau': modaleGroupe(null, el.dataset.etape); break;
      case 'echelle': echelle = el.dataset.val; rendre(); break;
      case 'achat': modaleAchat(id); break;
      case 'achat-nouveau': if (modale().open) modale().close(); setTimeout(() => modaleAchat(null, { etapeId: el.dataset.etape, tacheId: el.dataset.tache }), 0); break;
      case 'devis': modaleDevis(id); break;
      case 'devis-nouveau': modaleDevis(null); break;
      case 'paiement-suppr': { retenir(); E.paiements = E.paiements.filter((p) => p.id !== id); sauver(); el.closest('li')?.remove(); break; }
      case 'imprevu': modaleImprevu(id); break;
      case 'imprevu-nouveau': modaleImprevu(null); break;
      case 'course': modaleCourse(id); break;
      case 'course-nouvelle': modaleCourse(null); break;
      case 'course-cocher': { const c = E.courses.find((x) => x.id === id); if (c) cocherCourse(c, el.checked); break; }
      case 'piece': case 'piece-cocher': {
        retenir();
        const s = E.vasp.pieces[id] || { obtenu: false, date: null, note: '' };
        s.obtenu = action === 'piece' ? true : el.checked;
        s.date = s.obtenu ? auj() : null;
        E.vasp.pieces[id] = s;
        sauver(); rendre();
        if (action === 'piece') toast('Pièce notée comme obtenue.', { libelle: 'Annuler', faire: annuler });
        break;
      }
      case 'parcours': { retenir(); if (E.vasp.etapes[id]) delete E.vasp.etapes[id]; else E.vasp.etapes[id] = true; sauver(); rendre(); break; }
      case 'fiche': modaleFiche(id); break;
      default: break;
    }
  });

  // L'achat proposé depuis la liste de courses arrive prérempli.
  const modaleAchatBase = modaleAchat;
  modaleAchat = function (id, defaut = {}) { // eslint-disable-line no-func-assign
    modaleAchatBase(id, defaut);
    if (!id && defaut.libelle) {
      const m = modale();
      m.querySelector('[name=libelle]').value = defaut.libelle;
      if (defaut.ttc) m.querySelector('[name=ttc]').value = Number(defaut.ttc).toFixed(2).replace('.', ',');
    }
  };

  document.addEventListener('click', (e) => { if (e.target === modale()) modale().close(); });
  MQ_TEL.addEventListener('change', () => { if (E && $('#vue')) rendre(); });

  window.addEventListener('online', () => { if (etatSync === 'horsligne' || etatSync === 'attente') envoyer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !E) return;
    rafraichir();
    if (!modale().open && $('#vue')) rendre(); // le jour a pu changer
  });
  window.addEventListener('beforeunload', (e) => { if (etatSync === 'attente' || etatSync === 'envoi') { envoyer(); e.preventDefault(); } });

  // ---------- Démarrage ----------
  async function init() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    const code = stock.lire(CLE_CODE);
    lireDemoDemandee();
    if (new URLSearchParams(location.search).has('demo') && code !== CODE_DEMO && !code) { history.replaceState(null, '', location.pathname); return ouvrirDemo(false); }
    if (new URLSearchParams(location.search).has('demo')) history.replaceState(null, '', location.pathname);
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
  window.__van = { etat: () => E, regles: R };
  init();
})();
