// Organigramme QME : personnes, postes et unités, liens hiérarchiques et fonctionnels, arbres (horizontal,
// compact, éventail, liste), fiches modifiables sur place, alertes, présentation plein écran, impression,
// image PNG et lien de partage en lecture seule. Données synchronisées par clé de licence.
(() => {
  'use strict';
  const B = window.BASE;
  const R = window.RGN;
  const API = '/api/templates';
  const PRODUIT = 'RGN';
  const CLE_CODE = 'qme-rgn-code';
  const CLE_CACHE = 'qme-rgn-cache';
  const CLE_DEMO = 'qme-rgn-demo';
  const CODE_DEMO = 'DEMO';
  const CLE_ACCUEIL = 'qme-rgn-ecran-accueil';
  const CLE_DEMO_PROFIL = CLE_DEMO + '-profil';

  // ---------- Outils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = R.esc;
  const pluriel = R.pluriel;
  const stock = {
    lire(cle) { try { const v = localStorage.getItem(cle) ?? sessionStorage.getItem(cle); return v ? JSON.parse(v) : null; } catch { return null; } },
    ecrire(cle, v, session = false) { try { (session ? sessionStorage : localStorage).setItem(cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
    suppr(cle) { try { localStorage.removeItem(cle); sessionStorage.removeItem(cle); } catch { /* idem */ } },
  };
  const pad = (n) => String(n).padStart(2, '0');
  const auj = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dateLongue = (s) => new Date(`${s}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const majuscule = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
  const MQ_TEL = matchMedia('(max-width: 720px)');
  const estTel = () => MQ_TEL.matches;
  const teinte = (id) => B.couleurs.find((c) => c.id === id) || B.couleurs[0];
  const statutNom = (id) => B.statuts.find((s) => s.id === id)?.nom || '';
  const typeNom = (id) => B.typesUnite.find((t) => t.id === id)?.nom || '';
  const P = (id) => R.personne(E, id);
  const U = (id) => R.unite(E, id);
  const titrePersonne = (p) => (p.vacant ? (p.poste || 'Poste à pourvoir') : (p.nom || 'Sans nom'));
  const sousTitrePersonne = (p) => (p.vacant ? `À pourvoir${p.interimPar && P(p.interimPar) ? ` · intérim : ${P(p.interimPar).nom}` : ''}` : p.poste);
  const couleurPersonne = (p) => teinte(U(p.unites[0])?.couleur || 'bleu');

  // ---------- État ----------
  // C : le compte (plusieurs organigrammes) ; E : l'organigramme affiché, toujours un élément de C.organigrammes.
  let C = null, E = null;
  const session = { code: null, jeton: null, demo: false, base: null, memoriser: true, lecture: false, lectureLe: null };
  let vue = 'organigramme';
  let annulation = null;
  // Rendus des cases (décision de Quentin du 01/12/2026) : « Encadrée » (par défaut) ou « Blocs », réglage du compte.
  // L'impression, le PDF et l'image utilisent toujours le rendu « Impression » du SVG (regles.js).
  const STYLES = [['encadree', 'Encadrée'], ['blocs', 'Blocs']];
  const HAUTEUR_STYLE = { encadree: 26, blocs: 4 };
  const styleCases = () => (STYLES.some(([id]) => id === C?.style) ? C.style : 'encadree');
  const ui = {
    filtresOuverts: false,
    disposition: estTel() ? 'liste' : 'compacte',
    plies: new Set(),
    filtre: { texte: '', unite: '', statut: '', vacants: false },
    zoom: { z: 1, tx: 0, ty: 0, auto: true },
  };
  const ecriture = () => !!E && !session.lecture;

  const normaliser = (d) => R.normaliserEtat(d, B);
  const normaliserC = (d) => R.normaliserCompte(d, B);
  function poserCompte(c) {
    C = c;
    E = C && C.organigrammes.length ? (C.organigrammes.find((o) => o.id === C.actif) || C.organigrammes[0]) : null;
    if (E) C.actif = E.id;
  }
  // Remplace l'organigramme affiché par sa version modifiée (même identifiant, même place dans le compte).
  function remplacerE(n) {
    n.id = E.id;
    const i = C.organigrammes.indexOf(E);
    C.organigrammes[i >= 0 ? i : C.organigrammes.findIndex((o) => o.id === n.id)] = n;
    E = n;
  }
  const compteDe = (org, tutorielVu = false) => ({ organigrammes: [org], actif: org.id, tutorielVu });

  function retenir() { annulation = structuredClone(C); }
  function annuler() {
    if (!annulation) return;
    poserCompte(annulation); annulation = null;
    sauver(); rendre();
    toast('Modification annulée.');
  }

  // ---------- Stockage et synchronisation ----------
  let minuterie = null, envoiEnCours = false, aRenvoyer = false, etatSync = 'ok';

  function cache(nonEnvoye = false) {
    if (session.lecture) return;
    if (session.demo) { stock.ecrire(CLE_DEMO, C); return; }
    stock.ecrire(CLE_CACHE, { code: session.code, jeton: session.jeton, etat: C, base: session.base, nonEnvoye }, !session.memoriser);
  }

  function sauver() {
    if (session.lecture) return;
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
    if (session.demo || session.lecture) return;
    if (envoiEnCours) { aRenvoyer = true; return; }
    envoiEnCours = true;
    majSync('envoi');
    try {
      const { statut, corps } = await appel('/donnees', { method: 'PUT', body: JSON.stringify({ donnees: C, base: session.base }) });
      if (statut === 409) {
        poserCompte(normaliserC(corps.donnees));
        session.base = corps.donnees.majLe;
        cache(false);
        rendre();
        toast('Un autre appareil a modifié l\'organigramme entre-temps : sa version est affichée. Refais ta dernière action si elle manque.');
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
    if (session.demo || session.lecture || !session.code || etatSync !== 'ok' || envoiEnCours) return;
    try {
      const { statut, corps } = await appel('/donnees');
      if (statut === 200 && corps.donnees && corps.donnees.majLe !== session.base) {
        poserCompte(normaliserC(corps.donnees));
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
    const libelles = { ok: 'Enregistré', attente: 'Modifié', envoi: 'Enregistrement…', horsligne: 'Hors ligne', demo: 'Démo locale', lecture: 'Lecture seule' };
    el.dataset.etat = etat;
    el.querySelector('b').textContent = libelles[etat];
    el.title = etat === 'horsligne' ? 'Pas de connexion : tes modifications sont gardées sur cet appareil et seront envoyées au retour du réseau.' : libelles[etat];
  }

  // ---------- Connexion ----------
  // Code interne (RGN-…, ou celui d'un autre template, refusé ensuite avec un message clair) :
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
      poserCompte(normaliserC(c.etat)); session.base = donnees?.majLe ?? null;
      demarrer(); envoyer();
      return;
    }
    poserCompte(donnees ? normaliserC(donnees) : null);
    session.base = donnees?.majLe ?? null;
    if (E) { cache(false); demarrer(); } else ecranAccueil();
  }

  // Démo : `?demo` ouvre la PME d'exemple, `?demo=association` l'association, `?demo=projet` le projet en lots. `&reinit` repart de l'exemple.
  let demoDemandee = null;
  function lireDemoDemandee() {
    const p = new URLSearchParams(location.search);
    if (!p.has('demo')) return;
    demoDemandee = { profil: B.exemples[p.get('demo')] ? p.get('demo') : 'pme', reinit: p.has('reinit') };
  }
  const profilDemo = () => stock.lire(CLE_DEMO_PROFIL)?.profil || 'pme';

  function ouvrirDemo(memoriser = true) {
    session.demo = true; session.code = null; session.jeton = null;
    if (memoriser) stock.ecrire(CLE_CODE, CODE_DEMO);
    if (demoDemandee) {
      if (demoDemandee.reinit || profilDemo() !== demoDemandee.profil) { stock.suppr(CLE_DEMO); stock.ecrire(CLE_DEMO_PROFIL, { profil: demoDemandee.profil }); }
      demoDemandee = null;
    }
    poserCompte(stock.lire(CLE_DEMO) ? normaliserC(stock.lire(CLE_DEMO)) : compteDemo(profilDemo()));
    cache();
    demarrer();
  }

  function deconnecter(message) {
    stock.suppr(CLE_CODE);
    if (!session.demo) stock.suppr(CLE_CACHE);
    session.code = null; session.jeton = null; session.demo = false; session.base = null; C = null; E = null;
    document.body.classList.remove('app');
    ecranConnexion(message);
  }

  // ---------- Modèles de départ et données de démonstration ----------
  function depuisModele(id, nom) {
    const m = B.modeles.find((x) => x.id === id);
    const e = normaliser({ nom, modele: id, vocab: m?.vocab, tutorielVu: false });
    if (!m) return e;
    const cles = {};
    for (const [cle, nomU, type, parent, couleur] of m.unites) {
      const u = R.normaliserUnite({ nom: nomU, type, couleur }, B);
      cles[cle] = u.id;
      u.parent = parent ? cles[parent] : null;
      e.unites.push(u);
    }
    const ids = m.postes.map(() => R.nouvelId());
    m.postes.forEach(([poste, cle, resp, statut], i) => {
      e.personnes.push(R.normaliserPersonne({ id: ids[i], poste, unites: [cles[cle]], manager: resp == null ? null : ids[resp], statut: statut || m.statut, vacant: true }, B));
    });
    for (const [cle, rang] of Object.entries(m.responsables || {})) { const u = e.unites.find((x) => x.id === cles[cle]); if (u) u.responsable = ids[rang]; }
    return e;
  }

  // Démo : les deux organisations d'exemple dans le même compte (plusieurs organigrammes), l'une affichée.
  const compteDemo = (profil = 'pme') => ({ organigrammes: Object.keys(B.exemples).map(donneesDemo), actif: `demo-${B.exemples[profil] ? profil : 'pme'}`, tutorielVu: false });
  function donneesDemo(profil = 'pme') {
    const x = B.exemples[profil] || B.exemples.pme;
    const m = B.modeles.find((k) => k.id === x.modele);
    const e = normaliser({ id: `demo-${B.exemples[profil] ? profil : 'pme'}`, nom: x.nom, modele: x.modele, vocab: m.vocab });
    const cles = {};
    for (const [cle, nom, type, parent, couleur, mission] of x.unites) {
      const u = R.normaliserUnite({ nom, type, couleur, mission }, B);
      cles[cle] = u.id; u.parent = parent ? cles[parent] : null;
      e.unites.push(u);
    }
    const parNom = {};
    const liste = x.personnes.map(([nom, poste, unites, , statut, o]) => {
      const p = R.normaliserPersonne({ nom, poste, statut, temps: o.t ?? null, vacant: !!o.v, unites: unites.split('+').map((c) => cles[c]) }, B);
      if (nom) parNom[nom] = p.id;
      return p;
    });
    x.personnes.forEach(([, , , resp, , o], i) => {
      liste[i].manager = resp ? parNom[resp] : null;
      liste[i].fonctionnels = (o.f || []).map((n) => parNom[n]);
      if (o.i) liste[i].interimPar = parNom[o.i];
    });
    e.personnes = liste;
    for (const [cle, nom] of Object.entries(x.responsables)) e.unites.find((u) => u.id === cles[cle]).responsable = parNom[nom];
    return e;
  }

  // ---------- Rendu : connexion ----------
  const SYMBOLE = '<svg viewBox="0 0 80 80" width="32" height="32" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="currentColor"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>';
  const MARQUE = `${SYMBOLE}<span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span>`;

  function ecranConnexion(message = '') {
    document.title = 'Organigramme · QME';
    $('#racine').innerHTML = `
    <div class="connexion">
      <section class="composition" aria-label="Présentation">
        <a class="marque" href="/" aria-label="QME, Quentin Morel Engineering">${MARQUE}<small>Templates</small></a>
        <svg class="formes" viewBox="0 0 560 200" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
          <g fill="none" stroke="#2E5A88" stroke-width="3"><path d="M120 62V96H40V128M120 96H200V128M120 96V128"/><path d="M200 160V176H240"/></g>
          <rect x="80" y="22" width="80" height="40" rx="4" fill="#1D4E89"/>
          <rect x="10" y="128" width="60" height="32" rx="4" fill="#D9302A"/><rect x="90" y="128" width="60" height="32" rx="4" fill="#F5B400"/>
          <rect x="170" y="128" width="60" height="32" rx="4" fill="none" stroke="#2E5A88" stroke-width="3" stroke-dasharray="6 5"/>
          <circle cx="440" cy="100" r="90" fill="#F5B400"/>
          <path d="M440 100 L440 10 A90 90 0 0 1 530 100 Z" fill="#141414"/>
        </svg>
        <div class="accroche">
          <p class="surtitre">Organigramme · équipes et bénévoles</p>
          <h1>Qui fait quoi, et qui répond à qui.</h1>
          <p>Dessine l'organigramme de ton entreprise, de ton association, de ton club ou de ton école : postes à pourvoir, liens fonctionnels, plusieurs vues, présentation plein écran et impression propre.</p>
        </div>
      </section>
      <section class="formulaire-acces">
        <div>
          <p class="surtitre">Accès acheteur</p>
          <h2>Ouvre ton organigramme</h2>
        </div>
        <p>Saisis la clé de licence reçue par e-mail après ton achat. Ton organigramme est enregistré en ligne et te suit sur tous tes appareils.</p>
        <form id="form-code" class="formulaire-acces-form" novalidate>
          <label class="champ code-saisie">Clé de licence ou code d'accès
            <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" inputmode="text" required>
          </label>
          <label class="case"><input type="checkbox" id="memoriser" checked> Rester connecté sur cet appareil</label>
          <p class="erreur" id="erreur-code" role="alert">${esc(message)}</p>
          <button class="btn primaire" type="submit" style="width:100%">Ouvrir mon organigramme</button>
        </form>
        <div class="separateur">ou</div>
        <button class="btn" type="button" data-action="demo">Essayer avec des données d'exemple</button>
        <p class="mention">Pas encore d'organigramme ? <a href="/catalogue/organigramme/">Voir l'offre</a>. La démo reste sur cet appareil et n'envoie rien. Clé perdue : retrouve-la dans ton e-mail Gumroad ou écris à <b>quentin.morel@qm-engineering.fr</b>.</p>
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
        bouton.disabled = false; bouton.textContent = 'Ouvrir mon organigramme'; champ.focus();
      }
    });
  }

  // ---------- Rendu : premier lancement ----------
  const accueil = { modele: 'entreprise', nom: '' };
  function ecranAccueil() {
    const a = accueil;
    $('#racine').innerHTML = `<div class="accueil">
      <div class="accueil-tete"><span class="marque">${MARQUE}</span></div>
      <p class="surtitre">Bienvenue</p>
      <h1>On prépare ton organigramme.</h1>
      <p class="intro">Choisis un modèle de départ : ses unités et ses postes clés sont créés « à pourvoir », il ne reste qu'à inscrire les noms. Le vocabulaire suit le modèle (service ou commission, salarié ou bénévole) et reste modifiable.</p>
      <label class="champ" style="max-width:420px">Nom de la structure <small>Entreprise, association, club, école ou projet.</small>
        <input id="nom-structure" value="${esc(a.nom)}" maxlength="80" autocomplete="organization">
      </label>
      <h2 class="titre-section">Modèle de départ</h2>
      <div class="types" role="radiogroup" aria-label="Modèle de départ">
        ${B.modeles.map((m) => `<button type="button" class="type" role="radio" data-action="modele" data-id="${m.id}" aria-checked="${a.modele === m.id}" aria-pressed="${a.modele === m.id}">
          <b>${esc(m.nom)}</b><span>${esc(m.detail)}</span><small>${pluriel(m.unites.length, m.vocab.unite, m.vocab.unites)} · ${pluriel(m.postes.length, 'poste')}</small></button>`).join('')}
        <button type="button" class="type" role="radio" data-action="modele" data-id="vide" aria-checked="${a.modele === 'vide'}" aria-pressed="${a.modele === 'vide'}"><b>Page blanche</b><span>Rien de créé : tu ajoutes ou tu colles ta liste.</span><small>Vocabulaire d'entreprise</small></button>
      </div>
      <div class="accueil-pied"><span class="aide-pied">Une liste existe déjà ? Choisis « Page blanche », puis « Coller une liste » : une ligne par personne.</span><button class="btn primaire" data-action="accueil-fin">Créer mon organigramme</button></div>
    </div>`;
    $('#nom-structure').addEventListener('input', (e) => { accueil.nom = e.target.value; });
  }

  const nouvelOrganigramme = (modele, nom) => (modele === 'vide' ? normaliser({ nom, modele: 'entreprise' }) : depuisModele(modele, nom));
  function terminerAccueil() {
    poserCompte(compteDe(nouvelOrganigramme(accueil.modele, accueil.nom.trim())));
    sauver();
    demarrer();
  }

  // ---------- Rendu : application ----------
  const ICONES = {
    organigramme: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="var(--rouge)"/></svg>',
    unites: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><rect width="10" height="10" fill="var(--bleu)"/></svg>',
    personnes: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M0 10V5h5V0h5v10Z" fill="var(--vert)"/></svg>',
    alertes: '<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M5 0 10 10H0Z" fill="var(--jaune)"/></svg>',
    reglages: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/></svg>',
    aide: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M11 4h2v16h-2zM4 11h16v2H4z" fill="currentColor"/></svg>',
    moins: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 11h16v2H4z" fill="currentColor"/></svg>',
    gauche: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    droite: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m9 4 8 8-8 8" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    pleinEcran: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="M8 9.5h3M8 9.5v3M16 14.5h-3M16 14.5v-3"/></svg>',
    organigrammes: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="8.5" y="3" width="7" height="5" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/><rect x="14" y="16" width="7" height="5" rx="1"/><path d="M12 8v4M6.5 16v-4h11v4"/></svg>',
    ajuster: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  };
  const ONGLETS = () => [['organigramme', 'Organigramme'], ['unites', majuscule(E.vocab.unites)], ['personnes', 'Personnes'], ['alertes', 'Alertes']];

  function demarrer() {
    document.body.classList.add('app');
    document.body.classList.toggle('lecture', session.lecture);
    const depuisUrl = location.hash.slice(1);
    if (ONGLETS().some(([id]) => id === depuisUrl)) vue = depuisUrl;
    const bandeau = session.lecture
      ? `<div class="bandeau-demo"><div><b>Lecture seule</b><span>Organigramme partagé${session.lectureLe ? ` le ${esc(dateLongue(session.lectureLe))}` : ''} : rien n'est modifiable ni enregistré.</span><a class="bientot-demo" href="/catalogue/organigramme/">Créer le mien</a></div></div>`
      : session.demo ? `<div class="bandeau-demo"><div><b>Mode démo</b><span>Données d'exemple, gardées sur cet appareil.</span><span class="exemples" role="group" aria-label="Exemple affiché">${Object.entries({ pme: 'PME (35 postes)', association: 'Association', projet: 'Projet en lots' }).map(([id, n]) => `<button data-action="demo-exemple" data-id="${id}" aria-pressed="${E.id === `demo-${id}`}">${n}</button>`).join('')}</span><button data-action="demo-reinit">Recommencer</button><button data-action="deconnexion">J'ai un code d'accès</button></div></div>` : '';
    $('#racine').innerHTML = `
      ${bandeau}
      <header class="barre"><div class="barre-int">
        <span class="marque">${MARQUE}</span>
        <span class="titre-produit">Organi-<br>gramme</span>
        ${session.lecture ? '' : `<details class="menu menu-org"><summary title="Organigramme affiché : ${esc(E.nom || 'Sans nom')}" aria-label="Changer d'organigramme (affiché : ${esc(E.nom || 'Sans nom')})">${ICONES.organigrammes}<span class="nom-org-court">${esc(E.nom || 'Sans nom')}</span></summary><div class="menu-liste">${C.organigrammes.map((o) => `<button data-action="voir-organigramme" data-id="${o.id}" ${o.id === E.id ? 'aria-current="true"' : ''}>${esc(o.nom || 'Sans nom')}<small>${pluriel(o.personnes.length, 'poste')}</small></button>`).join('')}${ecriture() ? '<hr><button data-action="org-nouveau">＋ Nouvel organigramme…</button>' : ''}</div></details>`}
        <nav class="onglets" aria-label="Sections">${ONGLETS().map(([id, nom]) => `<button class="onglet" data-action="vue" data-vue="${id}">${ICONES[id]}<span>${esc(nom)}</span>${id === 'alertes' ? '<i class="pastille-nb" hidden></i>' : ''}</button>`).join('')}</nav>
        <span class="sync" data-etat="ok" role="status"><i></i><b>Enregistré</b></span>
        <button class="btn-icone" data-action="tutoriel" aria-label="Comment ça marche" title="Comment ça marche">${ICONES.aide}</button>
        ${session.lecture ? '' : `<button class="btn-icone" data-action="reglages" aria-label="Réglages et sauvegarde" title="Réglages">${ICONES.reglages}</button>`}
      </div></header>
      <main class="vue" id="vue" tabindex="-1"></main>`;
    majSync(session.lecture ? 'lecture' : session.demo ? 'demo' : (stock.lire(CLE_CACHE)?.nonEnvoye ? 'attente' : 'ok'));
    rendre();
    if (!session.lecture) premiersPas();
  }

  function rendre() {
    if (!E || !$('#vue')) return;
    document.querySelectorAll('.onglet').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const al = R.alertes(E, E.vocab.unite).filter((a) => a.gravite >= 2).length;
    const pastille = $('.pastille-nb');
    if (pastille) { pastille.hidden = !al; pastille.textContent = al; pastille.setAttribute('aria-label', `${al} à corriger`); }
    const titres = { organigramme: 'Organigramme', unites: majuscule(E.vocab.unites), personnes: 'Personnes', alertes: 'Alertes' };
    document.title = `${titres[vue]} · ${E.nom || 'Organigramme'}`;
    $('#vue').className = `vue vue-${vue}`;
    $('#vue').innerHTML = { organigramme: vueOrganigramme, unites: vueUnites, personnes: vuePersonnes, alertes: vueAlertes }[vue]();
    if (vue === 'organigramme' || vue === 'personnes') rendreZone();
  }

  function changerVue(v) {
    vue = v;
    if (!session.lecture) history.replaceState(null, '', `#${v}`);
    rendre();
    window.scrollTo({ top: 0 });
    $('#vue').focus({ preventScroll: true });
  }

  const FORME_VIDE = '<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" class="forme-vide"><rect x="0" y="40" width="56" height="56" fill="var(--bleu)" opacity=".18"/><circle cx="62" cy="34" r="34" fill="var(--jaune)" opacity=".28"/><path d="M56 96 96 96 96 56Z" fill="var(--rouge)" opacity=".22"/></svg>';
  const avatar = (p, taille = '') => `<span class="avatar ${taille} ${p.vacant ? 'vide' : ''}" style="--c:${couleurPersonne(p).hex};--p:${couleurPersonne(p).teinte}" aria-hidden="true">${p.photo ? `<img src="${p.photo}" alt="">` : p.vacant ? '?' : esc(R.initiales(p.nom))}</span>`;

  // ---------- Barre d'outils commune (recherche, filtres) ----------
  function outilsFiltre() {
    const f = ui.filtre;
    const actif = f.texte || f.unite || f.statut || f.vacants;
    return `<div class="filtres" role="search">
      <label class="recherche"><span class="sr-only">Rechercher</span><input type="search" id="recherche" value="${esc(f.texte)}" placeholder="Rechercher un nom, un poste…" autocomplete="off"></label>
      <label class="sr-only" for="f-unite">${esc(majuscule(E.vocab.unite))}</label>
      <select id="f-unite" data-filtre="unite"><option value="">Filtrer par ${esc(E.vocab.unite)}</option>${R.unitesOrdonnees(E).map(({ unite: u, prof }) => `<option value="${u.id}" ${f.unite === u.id ? 'selected' : ''}>${'\u00A0\u00A0'.repeat(prof)}${prof ? '› ' : ''}${esc(u.nom)}</option>`).join('')}</select>
      <label class="sr-only" for="f-statut">Statut</label>
      <select id="f-statut" data-filtre="statut"><option value="">Filtrer par statut</option>${B.statuts.filter((s) => E.personnes.some((p) => p.statut === s.id)).map((s) => `<option value="${s.id}" ${f.statut === s.id ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select>
      <label class="case"><input type="checkbox" data-filtre="vacants" ${f.vacants ? 'checked' : ''}> Postes à pourvoir</label>
      ${actif ? '<button class="btn lien petit" data-action="filtres-effacer">Effacer</button>' : ''}
    </div>`;
  }

  // ---------- Vue Organigramme ----------
  const DISPOSITIONS = [['horizontale', 'Horizontale'], ['compacte', 'Compacte'], ['eventail', 'Éventail'], ['liste', 'Liste']];
  function vueOrganigramme() {
    if (!E.personnes.length) return `<div class="vue-tete"><div><h1>${esc(E.nom || 'Organigramme')}</h1></div></div>
      <div class="vide-etat">${FORME_VIDE}<div><h3>L'organigramme est vide.</h3><p>Ajoute une première personne (la tête de la structure), ou colle d'un coup une liste « nom;poste;responsable ».</p>
      ${ecriture() ? '<div class="actions"><button class="btn primaire" data-action="ajouter-personne">Ajouter une personne</button><button class="btn" data-action="coller-liste">Coller une liste</button></div>' : ''}</div></div>`;
    const f = ui.filtre;
    const nbFiltres = [f.unite, f.statut, f.vacants].filter(Boolean).length;
    return `
      <div class="barre-org" role="toolbar" aria-label="Outils de l'organigramme">
        <label class="recherche"><span class="sr-only">Rechercher</span><input type="search" id="recherche" value="${esc(f.texte)}" placeholder="Rechercher…" autocomplete="off"></label>
        <details class="menu menu-filtres" ${ui.filtresOuverts ? 'open' : ''}><summary class="btn petit" title="Filtrer et plier">Filtres${nbFiltres ? ` <i class="pastille-nb">${nbFiltres}</i>` : ''}</summary><div class="menu-liste">
          <label class="champ">${esc(majuscule(E.vocab.unite))}<select data-filtre="unite"><option value="">Tous</option>${R.unitesOrdonnees(E).map(({ unite: u, prof }) => `<option value="${u.id}" ${f.unite === u.id ? 'selected' : ''}>${'\u00A0\u00A0'.repeat(prof)}${prof ? '› ' : ''}${esc(u.nom)}</option>`).join('')}</select></label>
          <label class="champ">Statut<select data-filtre="statut"><option value="">Tous</option>${B.statuts.filter((s) => E.personnes.some((p) => p.statut === s.id)).map((s) => `<option value="${s.id}" ${f.statut === s.id ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select></label>
          <label class="case"><input type="checkbox" data-filtre="vacants" ${f.vacants ? 'checked' : ''}> Postes à pourvoir seulement</label>
          ${nbFiltres || f.texte ? '<button data-action="filtres-effacer">Effacer les filtres</button>' : ''}
          <hr><button data-action="voir-tout-deplier">Tout déplier</button><button data-action="voir-tout-plier">Plier sous la direction</button>
        </div></details>
        <div class="segment" role="group" aria-label="Disposition">${DISPOSITIONS.map(([id, nom]) => `<button data-action="voir-disposition" data-mode="${id}" aria-pressed="${ui.disposition === id}">${nom}</button>`).join('')}</div>
        <div class="zoom" ${ui.disposition === 'liste' ? 'hidden' : ''}><button class="btn-icone petit" data-action="voir-zoom-moins" aria-label="Dézoomer">${ICONES.moins}</button><span class="zoom-val" aria-live="polite">${Math.round(ui.zoom.z * 100)} %</span><button class="btn-icone petit" data-action="voir-zoom-plus" aria-label="Zoomer">${ICONES.plus}</button><button class="btn-icone petit" data-action="voir-ajuster" aria-label="Tout voir" title="Tout voir">${ICONES.ajuster}</button><button class="btn-icone petit" data-action="voir-plein-ecran" aria-label="Plein écran" title="Plein écran">${ICONES.pleinEcran}</button></div>
        <span class="barre-org-espace"></span>
        ${ecriture() ? `<button class="btn petit primaire" data-action="ajouter-personne">${ICONES.plus}<span>Personne</span></button><button class="btn petit" data-action="coller-liste" title="Coller une liste">Coller</button>` : ''}
        <button class="btn petit" data-action="voir-presentation">Présenter</button>
        <details class="menu"><summary class="btn petit">Exporter</summary><div class="menu-liste">
          <button data-action="imprimer-pdf-options">Fichier PDF (A4 ou A3)…</button>
          <button data-action="imprimer-a4">Imprimer · A4 paysage</button>
          <button data-action="imprimer-a3">Imprimer · A3 paysage</button>
          <button data-action="voir-image-png">Image PNG</button>
          ${ecriture() ? '<button data-action="partager">Lien de partage en lecture seule</button>' : ''}
          <button data-action="csv-export">Tableau CSV</button>
        </div></details>
      </div>
      <div id="zone"></div>
      <p class="legende-org"><span><i class="l-plein"></i>Responsable hiérarchique</span><span><i class="l-pointille"></i>Lien fonctionnel</span><span><i class="l-vacant"></i>Poste à pourvoir</span><span><i class="l-defaut"></i>Rattachement par défaut (responsable de l'unité)</span>${E.unites.some((u) => u.type === 'lot') ? '<span><i class="l-lot"></i>Bloc de lot</span>' : ''}${ecriture() && !estTel() ? '<span>Glisse une carte sur une autre pour la rattacher.</span>' : ''}</p>`;
  }

  // Zone sous la barre d'outils : rendue seule à chaque frappe de recherche (le champ garde le focus).
  function rendreZone() {
    const z = $('#zone');
    if (!z) return;
    if (vue === 'personnes') { z.innerHTML = tablePersonnes(); return; }
    const filtre = R.filtrer(E, ui.filtre);
    if (filtre && !filtre.trouves.size) { z.innerHTML = '<p class="aucun">Aucune personne ne correspond. <button class="btn lien petit" data-action="filtres-effacer">Effacer la recherche</button></p>'; return; }
    const iso = R.isoles(E);
    const isoIds = new Set(iso.map((p) => p.id));
    const visibles = new Set(E.personnes.filter((p) => !isoIds.has(p.id) && (!filtre || filtre.visibles.has(p.id))).map((p) => p.id));
    const zone = zoneIsoles(iso.filter((p) => !filtre || filtre.trouves.has(p.id)));
    if (ui.disposition === 'liste') { z.innerHTML = listeArbre(filtre, visibles) + zone; return; }
    z.innerHTML = `<div class="espace-arbre ${zone ? 'avec-zone' : ''}"><div class="toile" id="toile"><div class="plan" id="plan"></div></div>${zone}</div>`;
    hauteurToile();
    dessinerArbre(filtre, visibles);
    // Le bandeau commun « Mes templates » arrive après le premier rendu : la hauteur est recalculée ensuite.
    setTimeout(() => { const h = $('#toile')?.style.height; hauteurToile(); if ($('#toile')?.style.height !== h && ui.zoom.auto) ajuster(); }, 450);
  }

  // Personnes sans responsable (ni équipe) : rangées à part, jamais seules dans l'arbre. Glisser une carte sur
  // l'organigramme la rattache ; l'alerte correspondante est dans l'onglet Alertes.
  function zoneIsoles(liste) {
    if (!liste.length) return '';
    return `<aside class="sans-rattachement" aria-labelledby="titre-isoles">
      <h2 id="titre-isoles">Sans rattachement <span>${liste.length}</span></h2>
      <p>Aucun responsable hiérarchique${ecriture() ? (estTel() ? ' : ouvre sa fiche pour choisir son responsable' : ' : glisse la carte sur une personne de l\'organigramme, ou ouvre sa fiche') : ''}. Signalé dans les <button class="btn lien petit" data-action="vue" data-vue="alertes">alertes</button>.</p>
      <ul>${liste.map((p) => { const t = R.texteCarte(E, p); return `<li><div class="carte-isolee ${p.vacant ? 'vacant' : ''}" data-action="voir-personne" data-id="${p.id}" role="button" tabindex="0" ${ecriture() ? 'draggable="true"' : ''} title="${esc([t.nom, t.poste, t.unite].filter(Boolean).join(' · '))}" style="--c:${couleurPersonne(p).hex}">${avatar(p, 'petit')}<span><b>${esc(t.nom)}</b><small>${esc([t.poste, t.unite].filter(Boolean).join(' · '))}</small></span></div></li>`; }).join('')}</ul>
    </aside>`;
  }

  let layoutCourant = null;
  function dessinerArbre(filtre, visibles) {
    document.body.dataset.style = styleCases();
    const lay = R.disposition(E, { mode: ui.disposition, plies: ui.plies, visibles, blocsVides: !filtre, extraH: HAUTEUR_STYLE[styleCases()] || 0 });
    layoutCourant = lay;
    const plan = $('#plan');
    plan.style.width = `${lay.largeur}px`; plan.style.height = `${lay.hauteur}px`;
    const mgr = R.managersEffectifs(E);
    const caches = (id) => R.descendants(E, id, mgr).length;
    const sousIds = new Set([...mgr.values()].filter(Boolean));
    plan.innerHTML = `<svg class="liens" width="${lay.largeur}" height="${lay.hauteur}" aria-hidden="true">
      ${lay.orbe ? (() => { const o = lay.noeuds.find((k) => k.orbe); return `<circle cx="${o.x + o.w / 2}" cy="${o.y + o.h / 2}" r="${o.w * 1.25}" fill="${couleurPersonne(P(o.id)).hex}" fill-opacity=".08"/>`; })() : ''}
      ${(lay.cadres || []).map((k) => `<rect class="cadre-lot" x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="8" style="--c:${teinte(U(k.unite)?.couleur).hex}"/>`).join('')}
      ${lay.liens.map((l) => (l.implicite ? `<path class="implicite" d="${l.d}"/>` : l.courbe ? `<path class="courbe" d="${l.d}" style="stroke:${couleurId(l.a).hex}"/>` : `<path d="${l.d}"/>`)).join('')}
      ${lay.fonctionnels.map((l) => `<path class="fonctionnel" d="${l.d}"/>`).join('')}</svg>
      ${lay.noeuds.map((n) => {
        if (n.bloc) return noeudBloc(n, sousIds, caches);
        const p = P(n.id);
        const u = U(p.unites[0]);
        const c = couleurPersonne(p);
        const etat = filtre ? (filtre.trouves.has(p.id) ? 'trouve' : 'chemin') : '';
        const plie = ui.plies.has(p.id) && sousIds.has(p.id);
        const chef = p.manager && P(p.manager);
        const t = R.texteCarte(E, p);
        const complet = [t.nom, t.poste, t.unite].filter(Boolean).join(' · ');
        const label = `${titrePersonne(p)}, ${sousTitrePersonne(p) || ''}${u ? `, ${u.nom}` : ''}${chef ? `. Rend compte à ${titrePersonne(chef)}` : ''}${plie ? `. ${caches(p.id)} personnes masquées` : ''}`;
        return `<div class="noeud ${p.vacant ? 'vacant' : ''} ${n.orbe ? 'orbe' : ''} ${etat}" data-action="voir-personne" data-id="${p.id}" role="button" tabindex="0" ${ecriture() ? 'draggable="true"' : ''} aria-label="${esc(label)}" title="${esc(complet)}" data-complet="${esc(complet)}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px;--c:${c.hex};--p:${c.teinte};--t:${c.texte}">
          ${avatar(p)}<span class="noeud-texte"><b>${esc(t.nom)}</b>${t.poste ? `<span>${esc(t.poste)}</span>` : ''}${n.orbe ? `<small>${pluriel(caches(p.id), 'poste')}</small>` : t.unite ? `<small>${esc(t.unite)}</small>` : ''}</span>
          ${sousIds.has(p.id) ? `<button class="plier" data-action="deplier" data-id="${p.id}" aria-label="${plie ? 'Déplier' : 'Plier'} l'équipe de ${esc(titrePersonne(p))}" aria-expanded="${!plie}">${plie ? `+${caches(p.id)}` : '−'}</button>` : ''}
          ${ecriture() ? `<button class="ajout" data-action="ajouter-sous" data-id="${p.id}" aria-label="Ajouter une personne sous ${esc(titrePersonne(p))}" title="Ajouter dessous">${ICONES.plus}</button>` : ''}
        </div>`;
      }).join('')}`;
    if (ui.zoom.auto) ajuster(); else appliquerZoom();
  }

  // Couleur d'une carte ou d'un bloc de lot (identifiant « lot:<unité> »).
  const couleurId = (id) => (R.estBloc(id) ? teinte(U(id.slice(4))?.couleur) : couleurPersonne(P(id)));
  // Bloc de lot : le nom du lot toujours affiché en grand, même sans responsable (décision de Quentin du 01/12/2026).
  function infosBloc(uid) {
    const b = R.hierarchie(E).blocs.find((x) => x.unite === uid) || { unite: uid, responsable: null, membres: 0 };
    return R.texteBloc(E, b);
  }
  function noeudBloc(n, sousIds, caches) {
    const u = U(n.bloc), c = teinte(u?.couleur), t = infosBloc(n.bloc);
    const plie = ui.plies.has(n.id) && sousIds.has(n.id);
    return `<div class="noeud bloc-lot" data-action="voir-unite" data-id="${n.bloc}" data-bloc="${n.id}" role="button" tabindex="0" aria-label="${esc(`Lot ${t.nom}, ${t.unite.replace('Lot · ', '')}, ${t.poste}${plie ? `. ${caches(n.id)} personnes masquées` : ''}`)}" title="${esc(`${t.nom} · ${t.poste}`)}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px;--c:${c.hex};--t:${c.texte}">
      <span class="bloc-texte"><small>${esc(t.unite)}</small><b>${esc(t.nom)}</b><span>${esc(t.poste)}</span></span>
      ${sousIds.has(n.id) ? `<button class="plier" data-action="deplier" data-id="${n.id}" aria-label="${plie ? 'Déplier' : 'Plier'} le lot ${esc(t.nom)}" aria-expanded="${!plie}">${plie ? `+${caches(n.id)}` : '−'}</button>` : ''}
      ${ecriture() ? `<button class="ajout" data-action="ajouter-dans-lot" data-id="${n.bloc}" aria-label="Ajouter une personne dans le lot ${esc(t.nom)}" title="Ajouter dans le lot">${ICONES.plus}</button>` : ''}
    </div>`;
  }

  // Liste indentée (téléphone, lecteurs d'écran) : même arbre, mêmes plis et filtres.
  function listeArbre(filtre, ensemble) {
    const mgr = R.managersEffectifs(E);
    const blocs = R.hierarchie(E).blocs.filter((b) => { const d = R.descendants(E, b.id, mgr); return d.some((p) => ensemble.has(p.id)) || (!d.length && !filtre); });
    const visibleId = (id) => (R.estBloc(id) ? blocs.some((b) => b.id === id) : ensemble.has(id));
    const items = [...E.personnes.filter((p) => ensemble.has(p.id)).map((p) => p.id), ...blocs.map((b) => b.id)];
    const vus = new Set();
    const enfantsVisibles = (id) => items.filter((c) => mgr.get(c) === id && !vus.has(c));
    const ligne = (id, niv) => {
      vus.add(id);
      const cs = enfantsVisibles(id);
      cs.forEach((c) => vus.add(c));
      const plie = ui.plies.has(id) && cs.length;
      const sous = plie ? '' : cs.map((c) => { vus.delete(c); return ligne(c, niv + 1); }).join('');
      const plier = cs.length ? `<button class="plier" data-action="deplier" data-id="${id}" aria-label="${plie ? 'Déplier' : 'Plier'}">${plie ? `+${R.descendants(E, id, mgr).length}` : '−'}</button>` : '<span class="plier-vide"></span>';
      if (R.estBloc(id)) {
        const uid = id.slice(4), t = infosBloc(uid), c = teinte(U(uid)?.couleur);
        return `<li role="treeitem" aria-level="${niv + 1}" ${cs.length ? `aria-expanded="${!plie}"` : ''} data-id="${id}">
        <div class="ligne-org ligne-lot" style="--niv:${niv};--c:${c.hex};--t:${c.texte}" data-id="${uid}" data-bloc="${id}">
          ${plier}<button class="nom-org" data-action="voir-unite" data-id="${uid}"><small>${esc(t.unite)}</small><b>${esc(t.nom)}</b><span>${esc(t.poste)}</span></button>
          ${ecriture() ? `<button class="btn-icone petit" data-action="ajouter-dans-lot" data-id="${uid}" aria-label="Ajouter dans le lot ${esc(t.nom)}">${ICONES.plus}</button>` : ''}
        </div>${sous ? `<ul role="group">${sous}</ul>` : ''}</li>`;
      }
      const p = P(id);
      const u = U(p.unites[0]);
      const etat = filtre ? (filtre.trouves.has(p.id) ? 'trouve' : 'chemin') : '';
      return `<li role="treeitem" aria-level="${niv + 1}" ${cs.length ? `aria-expanded="${!plie}"` : ''} data-id="${p.id}">
        <div class="ligne-org ${p.vacant ? 'vacant' : ''} ${etat}" style="--niv:${niv};--c:${couleurPersonne(p).hex}" ${ecriture() ? `draggable="true" data-id="${p.id}"` : ''}>
          ${plier}
          ${avatar(p, 'petit')}
          <button class="nom-org" data-action="voir-personne" data-id="${p.id}"><b>${esc(titrePersonne(p))}</b><span>${esc([sousTitrePersonne(p), u?.nom].filter(Boolean).join(' · '))}</span></button>
          ${ecriture() ? `<button class="btn-icone petit" data-action="ajouter-sous" data-id="${p.id}" aria-label="Ajouter sous ${esc(titrePersonne(p))}">${ICONES.plus}</button>` : ''}
        </div>${sous ? `<ul role="group">${sous}</ul>` : ''}</li>`;
    };
    const tetes = items.filter((id) => !mgr.get(id) || !visibleId(mgr.get(id)));
    let html = tetes.map((id) => (vus.has(id) ? '' : ligne(id, 0))).join('');
    // Boucle hiérarchique : les personnes jamais atteintes sont listées à part.
    html += items.filter((id) => !vus.has(id)).map((id) => (vus.has(id) ? '' : ligne(id, 0))).join('');
    return `<ul class="liste-org" role="tree" aria-label="Organigramme">${html}</ul>`;
  }

  // ---------- Zoom et déplacement ----------
  function appliquerZoom() {
    const plan = $('#plan');
    if (!plan) return;
    const { z, tx, ty } = ui.zoom;
    plan.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
    const v = $('.zoom-val');
    if (v) v.textContent = `${Math.round(z * 100)} %`;
  }
  // La zone d'affichage prend toute la hauteur restante de l'écran, sous la barre d'outils (01/12/2026).
  function hauteurToile() {
    const t = $('#toile');
    if (!t || document.fullscreenElement) return;
    const haut = t.getBoundingClientRect().top + window.scrollY;
    const bas = ($('.legende-org')?.offsetHeight || 0) + 22 + (estTel() ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 68 : 0);
    t.style.height = `${Math.max(380, Math.round(window.innerHeight - haut - bas))}px`;
  }
  const SEUIL_LISIBLE = 0.65;
  function ajuster() {
    const t = $('#toile');
    if (!t || !layoutCourant) return;
    const cw = t.clientWidth, ch = t.clientHeight;
    // Tout l'arbre s'il tient lisiblement (65 % au moins) ; sinon on cadre la tête, le reste se parcourt en glissant.
    const z = Math.max(SEUIL_LISIBLE, Math.min(1, (cw - 32) / layoutCourant.largeur, (ch - 32) / layoutCourant.hauteur));
    let tx = (cw - layoutCourant.largeur * z) / 2;
    if (tx < 16) {
      const tete = layoutCourant.noeuds.find((n) => n.prof === 0) || layoutCourant.noeuds[0];
      tx = Math.min(16, Math.max(cw - 16 - layoutCourant.largeur * z, cw / 2 - (tete.x + tete.w / 2) * z));
    }
    // Arbre plus haut que la zone (éventail, horizontale) : la tête est centrée verticalement.
    let ty = 16;
    if (layoutCourant.hauteur * z > ch - 32) {
      const tete = layoutCourant.noeuds.find((n) => n.prof === 0) || layoutCourant.noeuds[0];
      ty = Math.min(16, Math.max(ch - 16 - layoutCourant.hauteur * z, ch / 2 - (tete.y + tete.h / 2) * z));
    }
    ui.zoom = { z, tx, ty, auto: true };
    appliquerZoom();
  }
  function zoomer(facteur, cx, cy) {
    const t = $('#toile');
    if (!t) return;
    const { z, tx, ty } = ui.zoom;
    const nz = Math.max(0.2, Math.min(2, z * facteur));
    const px = cx ?? t.clientWidth / 2, py = cy ?? t.clientHeight / 2;
    ui.zoom = { z: nz, tx: px - (px - tx) * (nz / z), ty: py - (py - ty) * (nz / z), auto: false };
    appliquerZoom();
  }
  // Recentre la toile pour garder une carte visible (navigation au clavier).
  function montrer(id) {
    const t = $('#toile'), n = layoutCourant?.noeuds.find((k) => k.id === id);
    if (!t || !n) return;
    const { z } = ui.zoom;
    const x = n.x * z + ui.zoom.tx, y = n.y * z + ui.zoom.ty;
    if (x < 8 || y < 8 || x + n.w * z > t.clientWidth - 8 || y + n.h * z > t.clientHeight - 8) {
      ui.zoom.tx = t.clientWidth / 2 - (n.x + n.w / 2) * z;
      ui.zoom.ty = t.clientHeight / 2 - (n.y + n.h / 2) * z;
      ui.zoom.auto = false;
      appliquerZoom();
    }
  }

  const pointeurs = new Map();
  let glisse = null;
  document.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('#toile');
    if (!t || e.target.closest('.noeud') || e.button > 0) return;
    pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    t.setPointerCapture(e.pointerId);
    glisse = { x: e.clientX, y: e.clientY, tx: ui.zoom.tx, ty: ui.zoom.ty, d: null, z: ui.zoom.z };
    if (pointeurs.size === 2) { const [a, b] = [...pointeurs.values()]; glisse.d = Math.hypot(a.x - b.x, a.y - b.y); }
    t.classList.add('saisie');
  });
  document.addEventListener('pointermove', (e) => {
    if (!glisse || !pointeurs.has(e.pointerId)) return;
    pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const t = $('#toile');
    if (pointeurs.size === 2 && glisse.d) {
      const [a, b] = [...pointeurs.values()];
      const r = t.getBoundingClientRect();
      const f = Math.hypot(a.x - b.x, a.y - b.y) / glisse.d;
      const nz = Math.max(0.2, Math.min(2, glisse.z * f));
      zoomer(nz / ui.zoom.z, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    ui.zoom.tx = glisse.tx + e.clientX - glisse.x;
    ui.zoom.ty = glisse.ty + e.clientY - glisse.y;
    ui.zoom.auto = false;
    appliquerZoom();
  });
  const finGlisse = (e) => { pointeurs.delete(e.pointerId); if (!pointeurs.size) { glisse = null; $('#toile')?.classList.remove('saisie'); } };
  document.addEventListener('pointerup', finGlisse);
  document.addEventListener('pointercancel', finGlisse);
  document.addEventListener('wheel', (e) => {
    const t = e.target.closest('#toile');
    if (!t) return;
    e.preventDefault();
    const r = t.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) zoomer(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    else { ui.zoom.tx -= e.deltaX; ui.zoom.ty -= e.deltaY; ui.zoom.auto = false; appliquerZoom(); }
  }, { passive: false });
  window.addEventListener('resize', () => { hauteurToile(); if (ui.zoom.auto && $('#toile')) ajuster(); });

  // ---------- Glisser-déposer : rattacher une personne à une autre ----------
  let enGlisse = null;
  document.addEventListener('dragstart', (e) => {
    const n = e.target.closest?.('.noeud[draggable], .ligne-org[draggable], .carte-isolee[draggable]');
    if (!n || !ecriture()) return;
    enGlisse = n.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', enGlisse);
    n.classList.add('deplace');
  });
  document.addEventListener('dragend', () => { enGlisse = null; document.querySelectorAll('.deplace, .cible, .refus').forEach((x) => x.classList.remove('deplace', 'cible', 'refus')); });
  document.addEventListener('dragover', (e) => {
    const c = e.target.closest?.('.noeud, .ligne-org');
    if (!enGlisse || !c || c.dataset.id === enGlisse) return;
    e.preventDefault();
    const bloque = !c.dataset.bloc && R.creeBoucle(E, enGlisse, c.dataset.id);
    e.dataTransfer.dropEffect = bloque ? 'none' : 'move';
    document.querySelectorAll('.cible, .refus').forEach((x) => { if (x !== c) x.classList.remove('cible', 'refus'); });
    c.classList.add(bloque ? 'refus' : 'cible');
  });
  document.addEventListener('drop', (e) => {
    const c = e.target.closest?.('.noeud, .ligne-org');
    if (!enGlisse || !c) return;
    e.preventDefault();
    const id = enGlisse, cible = c.dataset.id;
    if (c.dataset.bloc) { rangerDansLot(id, cible); return; }
    if (id === cible || P(id).manager === cible) return;
    retenir();
    const err = R.rattacher(E, id, cible);
    if (err) { annulation = null; toast(err); return; }
    sauver(); rendreZone();
    toast(`${titrePersonne(P(id))} rend compte à ${titrePersonne(P(cible))}.`, { libelle: 'Annuler', faire: annuler });
  });

  // Déposer une carte sur un bloc de lot : la personne passe dans ce lot (unité principale) ; sans supérieur dans le
  // lot, elle se range sous son responsable, ou directement dans le bloc.
  function rangerDansLot(id, uid) {
    const p = P(id), u = U(uid);
    if (!p || !u || p.unites[0] === uid) return;
    retenir();
    p.unites = [uid, ...p.unites.filter((x) => x !== uid)];
    if (p.manager && R.hierarchie(E).lotDe.get(p.manager) !== uid) p.manager = null;
    sauver(); rendreZone();
    toast(`${titrePersonne(p)} est rangé(e) dans le lot ${u.nom}.`, { libelle: 'Annuler', faire: annuler });
  }

  // ---------- Clavier sur les cartes ----------
  document.addEventListener('keydown', (e) => {
    if (e.target.classList?.contains('carte-isolee') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ouvrirPersonne(e.target.dataset.id); }
  });
  document.addEventListener('keydown', (e) => {
    const n = e.target.closest?.('.noeud');
    if (!n || e.target !== n) return;
    if (n.dataset.bloc) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); modaleUnite(n.dataset.id); } return; }
    const id = n.dataset.id;
    const p = P(id);
    const voisins = () => {
      const freres = layoutCourant.noeuds.filter((k) => P(k.id).manager === p.manager);
      return freres.sort((a, b) => (ui.disposition === 'horizontale' ? a.y - b.y : a.x - b.x || a.y - b.y));
    };
    let vers = null;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirPersonne(id); return; }
    if (e.key === '+' && ecriture()) { e.preventDefault(); modalePersonne(null, { manager: id, unites: p.unites.slice(0, 1) }); return; }
    const haut = ui.disposition === 'horizontale' ? 'ArrowLeft' : 'ArrowUp';
    const bas = ui.disposition === 'horizontale' ? 'ArrowRight' : 'ArrowDown';
    const prec = ui.disposition === 'horizontale' ? 'ArrowUp' : 'ArrowLeft';
    const suiv = ui.disposition === 'horizontale' ? 'ArrowDown' : 'ArrowRight';
    if (e.key === haut) vers = p.manager;
    else if (e.key === bas) vers = layoutCourant.noeuds.find((k) => P(k.id).manager === id)?.id;
    else if (e.key === prec || e.key === suiv) { const v = voisins(); const i = v.findIndex((k) => k.id === id); vers = v[i + (e.key === suiv ? 1 : -1)]?.id; }
    if (vers) {
      e.preventDefault();
      const cible = document.querySelector(`.noeud[data-id="${vers}"]`);
      if (cible) { montrer(vers); cible.focus({ preventScroll: true }); }
    }
  });

  // ---------- Vue Unités ----------
  function vueUnites() {
    const v = E.vocab;
    const ordonnees = R.unitesOrdonnees(E);
    const carte = ({ unite: u, prof }) => {
      const c = teinte(u.couleur);
      const resp = P(u.responsable);
      const liste = R.membres(E, u.id).sort((a, b) => (b.id === u.responsable) - (a.id === u.responsable) || titrePersonne(a).localeCompare(titrePersonne(b), 'fr'));
      const mere = U(u.parent);
      return `<article class="carte-unite" style="--c:${c.hex};--p:${c.teinte};--prof:${Math.min(prof, 3)}">
        <header><span class="type-unite">${esc(typeNom(u.type))}${mere ? ` · dans ${esc(mere.nom)}` : ''}</span>
          <h2><button class="lien-titre" data-action="voir-unite" data-id="${u.id}">${esc(u.nom)}</button></h2>
          <p class="resp">${resp ? `${avatar(resp, 'petit')}<span>${esc(titrePersonne(resp))}${resp.vacant ? '' : ` · ${esc(resp.poste)}`}</span>` : '<span class="manque">Aucun responsable désigné</span>'}</p>
        </header>
        <p class="recit-unite">${esc(R.recitUnite(E, u.id, B))}</p>
        ${liste.length ? `<ul class="membres">${liste.map((p) => `<li><button data-action="voir-personne" data-id="${p.id}">${avatar(p, 'petit')}<span><b>${esc(titrePersonne(p))}</b><small>${esc(p.vacant ? 'À pourvoir' : p.poste)}${p.unites[0] !== u.id ? ' · rattachement secondaire' : ''}</small></span></button></li>`).join('')}</ul>` : ''}
        ${ecriture() ? `<div class="rang"><button class="btn petit" data-action="ajouter-personne" data-unite="${u.id}">${ICONES.plus} Membre</button><button class="btn lien petit" data-action="voir-unite" data-id="${u.id}">Modifier</button></div>` : ''}
      </article>`;
    };
    return `<div class="vue-tete"><div><h1>${esc(majuscule(v.unites))}</h1><p class="recit">${esc(R.recitStructure(E, B))}</p></div>
      ${ecriture() ? `<div class="actions"><button class="btn primaire" data-action="ajouter-unite">${ICONES.plus} ${esc(majuscule(v.unite))}</button></div>` : ''}</div>
      ${ordonnees.length ? `<div class="cartes-unites">${ordonnees.map(carte).join('')}</div>` : `<div class="vide-etat">${FORME_VIDE}<div><h3>Aucun(e) ${esc(v.unite)} pour l'instant.</h3><p>Crée la direction, les ${esc(v.unites)}, les équipes ou le bureau : chaque personne y est ensuite rattachée, avec une couleur commune dans l'organigramme.</p></div></div>`}`;
  }

  // ---------- Vue Personnes ----------
  function vuePersonnes() {
    return `<div class="vue-tete"><div><h1>Personnes</h1><p class="recit">${pluriel(E.personnes.length, 'poste')}, dont ${pluriel(E.personnes.filter((p) => p.vacant).length, 'à pourvoir', 'à pourvoir')}.</p></div>
      <div class="actions">${ecriture() ? `<button class="btn primaire" data-action="ajouter-personne">${ICONES.plus} Personne</button><button class="btn" data-action="coller-liste">Coller une liste</button><label class="btn" style="cursor:pointer">Importer un CSV<input type="file" accept=".csv,text/csv,text/plain" id="import-csv" hidden></label>` : ''}<button class="btn" data-action="csv-export">Exporter en CSV</button></div></div>
      ${outilsFiltre()}<div id="zone"></div>`;
  }
  function tablePersonnes() {
    const f = R.filtrer(E, ui.filtre);
    const liste = E.personnes.filter((p) => !f || f.trouves.has(p.id)).sort((a, b) => titrePersonne(a).localeCompare(titrePersonne(b), 'fr'));
    if (!liste.length) return '<p class="aucun">Aucune personne ne correspond.</p>';
    return `<div class="defile"><table class="tableau tableau-personnes"><caption class="sr-only">Personnes et postes</caption>
      <thead><tr><th scope="col">Nom</th><th scope="col">Poste</th><th scope="col">${esc(majuscule(E.vocab.unites))}</th><th scope="col">Responsable</th><th scope="col">Statut</th><th scope="col" class="nb">Temps</th><th scope="col">Contact</th></tr></thead>
      <tbody>${liste.map((p) => {
        const chef = P(p.manager);
        return `<tr class="${p.vacant ? 'vacant' : ''}"><td><button class="nom-org" data-action="voir-personne" data-id="${p.id}">${avatar(p, 'petit')}<b>${esc(p.vacant ? 'À pourvoir' : p.nom || 'Sans nom')}</b></button></td>
          <td>${esc(p.poste)}</td><td>${p.unites.map((id) => `<span class="etiquette" style="--c:${teinte(U(id)?.couleur).hex}">${esc(U(id)?.nom)}</span>`).join(' ')}</td>
          <td>${chef ? esc(titrePersonne(chef)) : '<span class="discret">—</span>'}${p.fonctionnels.length ? `<small class="fonct">Fonctionnel : ${p.fonctionnels.map((id) => esc(titrePersonne(P(id)))).join(', ')}</small>` : ''}</td>
          <td>${esc(statutNom(p.statut))}</td><td class="nb">${p.temps != null ? `${p.temps} %` : ''}</td>
          <td class="contact">${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ''}${p.tel ? `<a href="tel:${esc(p.tel.replace(/\s/g, ''))}">${esc(p.tel)}</a>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  // ---------- Vue Alertes ----------
  function vueAlertes() {
    const liste = R.alertes(E, E.vocab.unite);
    const titres = { 3: 'À corriger', 2: 'À vérifier', 1: 'Pour information' };
    const groupes = [3, 2, 1].map((g) => [g, liste.filter((a) => a.gravite === g)]).filter(([, l]) => l.length);
    return `<div class="vue-tete"><div><h1>Alertes</h1><p class="recit">L'organigramme se vérifie seul : boucles hiérarchiques, personnes sans responsable, ${esc(E.vocab.unites)} sans responsable, postes à pourvoir.</p></div></div>
      ${groupes.length ? groupes.map(([g, l]) => `<section class="groupe-alertes g${g}"><h2 class="titre-section">${titres[g]} <span>${l.length}</span></h2><ul>${l.map((a) => `<li><i aria-hidden="true"></i><span>${esc(a.texte)}</span>${a.personne ? `<button class="btn petit" data-action="voir-personne" data-id="${a.personne}">${ecriture() ? 'Corriger' : 'Voir'}</button>` : a.unite ? `<button class="btn petit" data-action="voir-unite" data-id="${a.unite}">${ecriture() ? 'Corriger' : 'Voir'}</button>` : ''}</li>`).join('')}</ul></section>`).join('')
        : `<div class="vide-etat">${FORME_VIDE}<div><h3>Rien à signaler.</h3><p>Chaque personne a un responsable, chaque ${esc(E.vocab.unite)} a le sien, aucun poste n'est à pourvoir.</p></div></div>`}`;
  }

  // ---------- Plusieurs organigrammes ----------
  function changerOrganigramme(id) {
    if (!C.organigrammes.some((o) => o.id === id)) return;
    C.actif = id; poserCompte(C);
    ui.plies.clear(); ui.zoom.auto = true; ui.filtre = { texte: '', unite: '', statut: '', vacants: false };
    cache(); if (!session.demo) sauver();
    demarrer();
  }
  function modaleNouvelOrganigramme() {
    ouvrirModale('Nouvel organigramme', `
      <p>Un organigramme distinct dans le même compte : une autre structure, une filiale, une association voisine, un projet ou une version de travail. Tu passes de l'un à l'autre par le menu en haut de l'écran.</p>
      <label class="champ">Nom<input name="nom" maxlength="80" required placeholder="Nom de la structure ou du projet"></label>
      <fieldset class="champ"><legend>Départ</legend><div class="choix-depart">
        ${B.modeles.map((m, i) => `<label class="case"><input type="radio" name="depart" value="${m.id}" ${i ? '' : 'checked'}> ${esc(m.nom)} <small>${esc(m.detail)}</small></label>`).join('')}
        <label class="case"><input type="radio" name="depart" value="vide"> Page blanche</label>
        <label class="case"><input type="radio" name="depart" value="copie"> Copie de « ${esc(E.nom || 'Sans nom')} »</label>
      </div></fieldset>
      <p class="erreur" role="alert"></p>`,
    '<button class="btn primaire" value="ok">Créer</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom à cet organigramme.';
      retenir();
      const depart = f.get('depart');
      const org = depart === 'copie' ? normaliser({ ...structuredClone(E), id: R.nouvelId(), nom }) : nouvelOrganigramme(depart, nom);
      C.organigrammes.push(org);
      toast(`« ${nom} » créé.`, { libelle: 'Annuler', faire: () => { annuler(); demarrer(); } });
      setTimeout(() => changerOrganigramme(org.id), 0);
    });
  }
  function supprimerOrganigramme() {
    if (C.organigrammes.length < 2) { toast('C\'est ton seul organigramme : crée-en un autre avant de supprimer celui-ci.'); return; }
    if (!confirm(`Supprimer l'organigramme « ${E.nom || 'Sans nom'} » (${pluriel(E.personnes.length, 'poste')}) ? Les autres organigrammes ne changent pas.`)) return;
    retenir();
    const nom = E.nom || 'Sans nom';
    C.organigrammes = C.organigrammes.filter((o) => o !== E);
    if (modale().open) modale().close();
    changerOrganigramme(C.organigrammes[0].id);
    toast(`« ${nom} » supprimé.`, { libelle: 'Annuler', faire: () => { annuler(); demarrer(); } });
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
      if (d.open) d.close();
    });
    if (!d.open) d.showModal();
    if (!estTel()) d.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=file]),select,textarea')?.focus();
  }

  const optionsPersonnes = (sel, exclure = new Set(), vide = 'Aucun') => `<option value="">${vide}</option>${[...E.personnes].filter((p) => !exclure.has(p.id)).sort((a, b) => titrePersonne(a).localeCompare(titrePersonne(b), 'fr')).map((p) => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${esc(titrePersonne(p))}${p.vacant ? ' (à pourvoir)' : p.poste ? ` · ${esc(p.poste)}` : ''}</option>`).join('')}`;
  const optionsUnites = (sel, exclure = new Set(), vide = 'Aucune') => `<option value="">${vide}</option>${R.unitesOrdonnees(E).filter(({ unite: u }) => !exclure.has(u.id)).map(({ unite: u, prof }) => `<option value="${u.id}" ${sel === u.id ? 'selected' : ''}>${'\u00A0\u00A0'.repeat(prof)}${prof ? '› ' : ''}${esc(u.nom)}</option>`).join('')}`;

  // Fiche en lecture (lien partagé) : rien n'est modifiable.
  function ficheLecture(id) {
    const p = P(id);
    const chef = P(p.manager);
    const equipe = R.enfants(E, id);
    ouvrirModale(esc(titrePersonne(p)), `
      <div class="fiche-tete">${avatar(p, 'grand')}<div><b>${esc(p.vacant ? 'Poste à pourvoir' : p.poste)}</b><span>${p.unites.map((u) => esc(U(u)?.nom)).join(' · ')}</span><span>${esc(statutNom(p.statut))}${p.temps != null ? ` · ${p.temps} %` : ''}</span></div></div>
      ${chef ? `<p>Rend compte à <button class="btn lien petit" data-action="voir-personne" data-id="${chef.id}">${esc(titrePersonne(chef))}</button></p>` : ''}
      ${p.fonctionnels.length ? `<p>Lien fonctionnel avec ${p.fonctionnels.map((f) => esc(titrePersonne(P(f)))).join(', ')}.</p>` : ''}
      ${equipe.length ? `<p>Encadre ${pluriel(equipe.length, 'personne')} : ${equipe.map((c) => esc(titrePersonne(c))).join(', ')}.</p>` : ''}
      ${p.email || p.tel ? `<p class="contact">${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ''} ${p.tel ? `<a href="tel:${esc(p.tel.replace(/\s/g, ''))}">${esc(p.tel)}</a>` : ''}</p>` : ''}`,
    '<button class="btn primaire" value="ok">Fermer</button>');
  }
  const ouvrirPersonne = (id) => (ecriture() ? modalePersonne(id) : ficheLecture(id));

  let photoEnCours = null;
  function modalePersonne(id, defaut = {}) {
    const p = id ? P(id) : R.normaliserPersonne({ statut: (B.modeles.find((m) => m.id === E.modele) || B.modeles[0]).statut, ...defaut }, B);
    if (!p) return;
    photoEnCours = p.photo;
    const exclus = new Set(id ? [id, ...R.descendants(E, id).map((x) => x.id)] : []);
    const chaine = id ? R.chaine(E, id).reverse() : [];
    const parDefaut = id && !p.manager ? R.rattachementsParDefaut(E).get(id) : null;
    const equipe = id ? R.enfants(E, id) : [];
    const autres = new Set(p.unites.slice(1));
    const corps = `
      ${id ? `<div class="fiche-tete">${avatar(p, 'grand')}<div>${chaine.length ? `<span class="chaine">${chaine.map((c) => `<button class="btn lien petit" type="button" data-action="voir-personne" data-id="${c.id}">${esc(titrePersonne(c))}</button>`).join('<span aria-hidden="true">›</span>')}</span>` : parDefaut?.bloc ? `<span class="chaine">${U(parDefaut.unite)?.responsable === id ? 'Responsable' : 'Sans responsable : rangé(e) dans le bloc'} du lot <button class="btn lien petit" type="button" data-action="voir-unite" data-id="${parDefaut.unite}">${esc(U(parDefaut.unite)?.nom)}</button></span>` : parDefaut ? `<span class="chaine">Sans responsable : rattaché(e) par défaut à <button class="btn lien petit" type="button" data-action="voir-personne" data-id="${parDefaut.manager}">${esc(titrePersonne(P(parDefaut.manager)))}</button>, responsable de ${esc(U(parDefaut.unite)?.nom)}</span>` : '<span class="chaine">Tête de l\'organigramme</span>'}
        <span>${equipe.length ? `Encadre ${pluriel(equipe.length, 'personne')} en direct, ${pluriel(R.descendants(E, id).length, 'personne')} en tout.` : 'N\'encadre personne.'}</span></div></div>` : ''}
      <div class="rang-champs">
        <label class="champ">Nom<input name="nom" value="${esc(p.nom)}" maxlength="80" autocomplete="off" placeholder="Prénom Nom"></label>
        <label class="champ">Poste ou fonction<input name="poste" value="${esc(p.poste)}" maxlength="120" placeholder="Responsable logistique, trésorière…"></label>
      </div>
      <label class="case"><input type="checkbox" name="vacant" ${p.vacant ? 'checked' : ''}> Poste à pourvoir (vacant ou en recrutement)</label>
      <label class="champ" id="champ-interim" ${p.vacant ? '' : 'hidden'}>Intérim assuré par <small>Pour un poste à pourvoir : la personne qui le tient en attendant.</small><select name="interimPar">${optionsPersonnes(p.interimPar, new Set(id ? [id] : []), 'Personne')}</select></label>
      <div class="rang-champs">
        <label class="champ">Responsable hiérarchique<select name="manager">${optionsPersonnes(p.manager, exclus, 'Aucun (tête de l\'organigramme)')}</select></label>
        <label class="champ">Rattachement principal<select name="unite">${optionsUnites(p.unites[0] || '', new Set(), 'Aucun(e)')}</select></label>
      </div>
      ${E.unites.length > 1 ? `<details class="plus-choix" ${autres.size ? 'open' : ''}><summary>Aussi membre de… <small>${autres.size ? pluriel(autres.size, 'rattachement') : 'facultatif'}</small></summary><div class="choix-cases">${R.unitesOrdonnees(E).map(({ unite: u }) => `<label class="case"><input type="checkbox" name="autres" value="${u.id}" ${autres.has(u.id) ? 'checked' : ''}> ${esc(u.nom)}</label>`).join('')}</div></details>` : ''}
      ${E.personnes.length > 1 ? `<details class="plus-choix" ${p.fonctionnels.length ? 'open' : ''}><summary>Responsables fonctionnels <small>${p.fonctionnels.length ? pluriel(p.fonctionnels.length, 'lien') : 'pointillés, facultatif'}</small></summary><p class="aide">Une autorité « métier » en plus du responsable hiérarchique : la qualité pour un technicien d'atelier, la commission pour un salarié.</p><div class="choix-cases">${[...E.personnes].filter((x) => x.id !== id).sort((a, b) => titrePersonne(a).localeCompare(titrePersonne(b), 'fr')).map((x) => `<label class="case"><input type="checkbox" name="fonctionnels" value="${x.id}" ${p.fonctionnels.includes(x.id) ? 'checked' : ''}> ${esc(titrePersonne(x))}</label>`).join('')}</div></details>` : ''}
      <div class="rang-champs">
        <label class="champ">Statut<select name="statut">${B.statuts.map((s) => `<option value="${s.id}" ${p.statut === s.id ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select></label>
        <label class="champ">Temps de travail <small>En % d'un temps plein, facultatif</small><input name="temps" type="number" min="1" max="100" step="1" inputmode="numeric" value="${p.temps ?? ''}"></label>
      </div>
      <div class="rang-champs">
        <label class="champ">E-mail<input name="email" type="email" value="${esc(p.email)}" maxlength="120" autocomplete="off"></label>
        <label class="champ">Téléphone<input name="tel" type="tel" value="${esc(p.tel)}" maxlength="40" autocomplete="off"></label>
      </div>
      <div class="champ photo-champ"><span>Photo <small>Facultative, réduite à 96 px et gardée avec l'organigramme</small></span>
        <div class="rang"><span class="apercu-photo">${avatar({ ...p, photo: photoEnCours }, 'grand')}</span><label class="btn petit" style="cursor:pointer">Choisir une image<input type="file" accept="image/*" id="photo" hidden></label><button class="btn lien petit" type="button" data-action="photo-retirer" ${photoEnCours ? '' : 'hidden'}>Retirer</button></div></div>
      <label class="champ">Note<textarea name="note" rows="2" maxlength="1000">${esc(p.note)}</textarea></label>
      <p class="erreur" role="alert"></p>`;
    const pied = `<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>${id ? '<button class="btn danger gauche" value="supprimer">Supprimer</button>' : ''}`;
    ouvrirModale(id ? esc(titrePersonne(p)) : 'Nouvelle personne', corps, pied, (f, choix) => {
      if (choix === 'supprimer') {
        const n = R.enfants(E, id).length;
        if (!confirm(`Supprimer ${titrePersonne(p)} ?${n ? ` Ses ${n} subordonné(s) remonteront d'un niveau.` : ''}`)) return '';
        retenir(); R.supprimerPersonne(E, id); sauver(); rendre();
        toast(`${titrePersonne(p)} supprimé(e).`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const nom = String(f.get('nom') || '').trim(), poste = String(f.get('poste') || '').trim();
      if (!nom && !poste) return 'Indique au moins un nom ou un poste.';
      const manager = f.get('manager') || null;
      if (id && R.creeBoucle(E, id, manager)) return 'Ce responsable est déjà sous cette personne : choisis-en un autre.';
      retenir();
      const cible = p;
      const principale = f.get('unite') || '';
      Object.assign(cible, {
        nom, poste, vacant: f.get('vacant') === 'on' || !nom,
        statut: f.get('statut'), temps: f.get('temps') ? Number(f.get('temps')) : null,
        email: String(f.get('email') || '').trim(), tel: String(f.get('tel') || '').trim(), note: String(f.get('note') || '').trim(),
        unites: [...new Set([principale, ...f.getAll('autres')].filter(Boolean))],
        fonctionnels: f.getAll('fonctionnels').filter((x) => x !== manager),
        photo: photoEnCours || '',
      });
      cible.interimPar = cible.vacant ? (f.get('interimPar') || null) : null;
      if (!id) E.personnes.push(cible);
      cible.manager = manager;
      remplacerE(normaliser(E));
      sauver(); rendre();
      toast(id ? 'Fiche enregistrée.' : `${titrePersonne(cible)} ajouté(e).`, { libelle: 'Annuler', faire: annuler });
    });
    modale().querySelector('[name=vacant]').addEventListener('change', (e) => { $('#champ-interim').hidden = !e.target.checked; });
    $('#photo').addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        photoEnCours = await reduirePhoto(fichier);
        $('.apercu-photo').innerHTML = avatar({ ...p, photo: photoEnCours }, 'grand');
        modale().querySelector('[data-action="photo-retirer"]').hidden = false;
      } catch { toast('Cette image n\'a pas pu être lue.'); }
    });
  }

  function reduirePhoto(fichier) {
    return new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = ko;
      img.src = URL.createObjectURL(fichier);
    });
  }

  function modaleUnite(id, defaut = {}) {
    if (!ecriture()) { if (id) lectureUnite(id); return; }
    const u = id ? U(id) : R.normaliserUnite({ type: (B.modeles.find((m) => m.id === E.modele) || B.modeles[0]).typeUnite, couleur: B.couleurs[E.unites.length % B.couleurs.length].id, ...defaut }, B);
    const exclus = new Set(id ? R.arbreUnite(E, id) : []);
    const corps = `
      ${id ? `<p class="recit-unite">${esc(R.recitUnite(E, id, B))}</p>` : ''}
      <div class="rang-champs">
        <label class="champ">Nom<input name="nom" value="${id ? esc(u.nom) : ''}" maxlength="80" required></label>
        <label class="champ">Type<select name="type">${B.typesUnite.map((t) => `<option value="${t.id}" ${u.type === t.id ? 'selected' : ''}>${esc(t.nom)}</option>`).join('')}</select></label>
      </div>
      <div class="rang-champs">
        <label class="champ">Rattaché(e) à<select name="parent">${optionsUnites(u.parent || '', exclus, 'Aucun(e) : premier niveau')}</select></label>
        <label class="champ">Responsable<select name="responsable">${optionsPersonnes(u.responsable, new Set(), 'Aucun')}</select></label>
      </div>
      <fieldset class="champ"><legend>Couleur</legend><div class="pastilles">${B.couleurs.map((c) => `<label title="${c.nom}"><input type="radio" name="couleur" value="${c.id}" ${u.couleur === c.id ? 'checked' : ''}><span style="--c:${c.hex}"><span class="sr-only">${c.nom}</span></span></label>`).join('')}</div></fieldset>
      <label class="champ">Mission <small>Facultatif : une phrase sur son rôle</small><textarea name="mission" rows="2" maxlength="400">${esc(u.mission)}</textarea></label>
      <p class="erreur" role="alert"></p>`;
    const pied = `<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>${id ? '<button class="btn danger gauche" value="supprimer">Supprimer</button>' : ''}`;
    ouvrirModale(id ? esc(u.nom) : `Nouveau ou nouvelle ${esc(E.vocab.unite)}`, corps, pied, (f, choix) => {
      if (choix === 'supprimer') {
        if (!confirm(`Supprimer « ${u.nom} » ? Les personnes restent dans l'organigramme, sans ce rattachement.`)) return '';
        retenir(); R.supprimerUnite(E, id); sauver(); rendre();
        toast(`« ${u.nom} » supprimé(e).`, { libelle: 'Annuler', faire: annuler });
        return;
      }
      const nom = String(f.get('nom') || '').trim();
      if (!nom) return 'Donne un nom.';
      retenir();
      Object.assign(u, { nom, type: f.get('type'), parent: f.get('parent') || null, responsable: f.get('responsable') || null, couleur: f.get('couleur') || u.couleur, mission: String(f.get('mission') || '').trim() });
      if (!id) E.unites.push(u);
      // Le responsable désigné appartient à l'unité.
      const resp = P(u.responsable);
      if (resp && !resp.unites.includes(u.id)) resp.unites.push(u.id);
      remplacerE(normaliser(E));
      sauver(); rendre();
      toast(id ? 'Enregistré.' : `« ${nom} » créé(e).`, { libelle: 'Annuler', faire: annuler });
    });
  }
  function lectureUnite(id) {
    const u = U(id);
    ouvrirModale(esc(u.nom), `<p class="recit-unite">${esc(R.recitUnite(E, id, B))}</p>${u.mission ? `<p>${esc(u.mission)}</p>` : ''}`, '<button class="btn primaire" value="ok">Fermer</button>');
  }

  function modaleColler() {
    const ex = E.vocab.membre === 'bénévole'
      ? 'Martine Lebrun;Présidente;;Bureau;élu\nSamia Aït-Kaci;Trésorière;Martine Lebrun;Bureau;élu\n;Secrétaire;Martine Lebrun;Bureau;élu\nRémi Jacob;Référent compost;Samia Aït-Kaci;Jardins'
      : 'Hélène Marchand;Directrice générale;;Direction\nKarim Benali;Responsable financier;Hélène Marchand;Finances\nSophie Lerat;Comptable;Karim Benali;Finances\n;Contrôleur de gestion;Karim Benali;Finances';
    ouvrirModale('Coller une liste', `
      <p>Une ligne par personne : <b>nom ; poste ; responsable</b>, puis, si tu veux, <b>${esc(E.vocab.unite)} ; statut</b>. Séparateur : point-virgule, tabulation (copie depuis un tableur) ou virgule.</p>
      <ul class="aide liste-puces"><li>Le responsable est cherché par son nom, puis par son poste, dans la liste et dans l'organigramme.</li><li>Une ligne sans nom crée un poste à pourvoir.</li><li>Les ${esc(E.vocab.unites)} inconnu(e)s sont créé(e)s.</li><li>Un tableau avec une ligne d'en-tête (Nom, Poste, Responsable…) est reconnu : c'est le format de l'export CSV.</li></ul>
      <label class="champ">Liste<textarea name="liste" rows="9" spellcheck="false" placeholder="${esc(ex)}"></textarea></label>
      ${E.personnes.length ? `<label class="case"><input type="checkbox" name="remplacer"> Remplacer tout l'organigramme actuel (${pluriel(E.personnes.length, 'poste')})</label>` : ''}
      <p class="erreur" role="alert"></p>`,
    '<button class="btn primaire" value="ok">Créer l\'organigramme</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      const txt = String(f.get('liste') || '');
      if (!txt.trim()) return 'Colle au moins une ligne.';
      return importerTexte(txt, f.get('remplacer') === 'on');
    });
  }

  function importerTexte(txt, remplacer = false) {
    retenir();
    const copie = structuredClone(E);
    const r = R.importer(copie, txt, B, { remplacer });
    if (!r.ajoutees) { annulation = null; return 'Aucune ligne reconnue : vérifie le séparateur (point-virgule).'; }
    remplacerE(normaliser(copie));
    sauver(); ui.zoom.auto = true; rendre();
    const msg = `${pluriel(r.ajoutees, 'poste ajouté', 'postes ajoutés')}${r.unitesCreees ? `, ${pluriel(r.unitesCreees, `${E.vocab.unite} créé(e)`, `${E.vocab.unites} créé(e)s`)}` : ''}.`;
    if (r.avertissements.length) setTimeout(() => ouvrirModale('Import terminé', `<p>${esc(msg)}</p><p>À vérifier :</p><ul class="liste-puces">${r.avertissements.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`, '<button class="btn primaire" value="ok">Compris</button>'), 0);
    toast(msg, { libelle: 'Annuler', faire: annuler });
    return undefined;
  }

  function modaleReglages() {
    const code = session.code ? `${session.code.slice(0, 9)}…${session.code.slice(-4)}` : '';
    const v = E.vocab;
    const corps = `
      <label class="champ">Nom de la structure<input name="nom" maxlength="80" value="${esc(E.nom)}"></label>
      <div class="groupe"><h3>Vocabulaire</h3><p class="aide">Les mots employés dans les onglets, les récits et les alertes : « service » ou « commission », « salarié » ou « bénévole ».</p>
        <div class="rang-champs"><label class="champ">Une unité s'appelle<input name="unite" maxlength="30" value="${esc(v.unite)}"></label><label class="champ">Au pluriel<input name="unites" maxlength="30" value="${esc(v.unites)}"></label></div>
        <div class="rang-champs"><label class="champ">Un membre s'appelle<input name="membre" maxlength="30" value="${esc(v.membre)}"></label><label class="champ">Au pluriel<input name="membres" maxlength="30" value="${esc(v.membres)}"></label></div>
        <div class="rang">${B.modeles.map((m) => `<button class="btn petit" type="button" data-action="vocab-modele" data-id="${m.id}">${esc(m.nom)}</button>`).join('')}</div></div>
      <p class="erreur" role="alert"></p>
      <div class="groupe"><h3>Affichage</h3><p class="aide">Style des cases de l'arbre à l'écran. L'impression, le PDF et l'image utilisent toujours un rendu sobre, noir sur blanc.</p>
        <div class="pastilles-texte">${STYLES.map(([id, nom]) => `<label class="case"><input type="radio" name="style" value="${id}" ${styleCases() === id ? 'checked' : ''}> ${nom}</label>`).join('')}</div></div>
      <div class="groupe"><h3>Organigrammes</h3><p class="aide">${pluriel(C.organigrammes.length, 'organigramme')} dans ce compte. Le nom ci-dessus est celui de l'organigramme affiché.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="org-nouveau">Nouvel organigramme</button><button class="btn petit danger" type="button" data-action="org-supprimer" ${C.organigrammes.length < 2 ? 'disabled' : ''}>Supprimer celui-ci</button></div></div>
      <div class="groupe"><h3>Sauvegarde et partage</h3><p class="aide">${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Ton organigramme est enregistré en ligne avec ta clé. Tu peux aussi garder une copie sur ton ordinateur.'}</p>
        <div class="rang"><button class="btn petit" type="button" data-action="exporter">Télécharger une copie (JSON)</button><label class="btn petit" style="cursor:pointer">Restaurer une copie<input type="file" accept="application/json,.json" id="import" hidden></label><button class="btn petit" type="button" data-action="csv-export">Tableau CSV</button></div></div>
      <div class="groupe"><h3>Compte</h3>${session.demo ? '<p>Mode démo.</p>' : `<p>Clé ou code d'accès : <span class="code-affiche">${esc(code)}</span></p>`}
        <div class="rang"><button class="btn petit" type="button" data-action="deconnexion">${session.demo ? 'Quitter la démo' : 'Se déconnecter de cet appareil'}</button></div></div>
      <div class="groupe"><h3>Comment ça marche</h3><p class="aide">Les grands principes de l'organigramme, en une page.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="tutoriel">Revoir le guide</button></div></div>
      <div class="groupe"><h3>Sur téléphone</h3><p class="aide">Ajoute cet outil à ton écran d'accueil pour l'ouvrir comme une application.</p>
        <div class="rang"><button class="btn petit" type="button" data-action="ecran-accueil">Voir comment faire</button></div></div>
      <div class="groupe"><h3>À savoir</h3><p class="aide">Aucune connexion à un logiciel de paie, de RH ou d'annuaire : tout vient de ce que tu saisis, colles ou importes. Les photos sont réduites et gardées avec l'organigramme ; elles ne sont jamais mises dans un lien de partage.</p></div>`;
    ouvrirModale('Réglages', corps, '<button class="btn primaire" value="ok">Enregistrer</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      const val = (k) => String(f.get(k) || '').trim();
      if (!val('unite') || !val('unites') || !val('membre') || !val('membres')) return 'Les quatre mots du vocabulaire sont nécessaires.';
      E.nom = val('nom');
      E.vocab = { unite: val('unite'), unites: val('unites'), membre: val('membre'), membres: val('membres') };
      if (f.get('style')) C.style = f.get('style');
      sauver(); demarrer(); toast('Réglages enregistrés.');
    });
    $('#import').addEventListener('change', async (e) => {
      const fichier = e.target.files[0];
      if (!fichier) return;
      try {
        const d = JSON.parse(await fichier.text());
        const nb = Array.isArray(d.organigrammes) ? d.organigrammes.length : Array.isArray(d.personnes) ? 1 : 0;
        if (!nb) throw new Error();
        if (!confirm(`Remplacer tous tes organigrammes par cette copie (${pluriel(nb, 'organigramme')}) ?`)) return;
        const vu = C.tutorielVu;
        const n = normaliserC(d);
        if (!n.organigrammes.length) throw new Error();
        delete n.majLe; n.tutorielVu = vu || n.tutorielVu;
        poserCompte(n); ui.plies.clear(); ui.zoom.auto = true;
        modale().close(); sauver(); demarrer(); toast('Copie restaurée.');
      } catch { toast('Ce fichier n\'est pas une copie valide de l\'organigramme.'); }
    });
  }

  function telecharger(contenu, type, nom) {
    const blob = contenu instanceof Blob ? contenu : new Blob([contenu], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const nomFichier = (ext) => `organigramme-${R.cleNom(E.nom || 'structure').replace(/ /g, '-') || 'structure'}-${auj()}.${ext}`;
  const exporter = () => telecharger(JSON.stringify(C, null, 2), 'application/json', nomFichier('json'));
  const exporterCsv = () => telecharger('﻿' + R.versCsv(E, B), 'text/csv;charset=utf-8', nomFichier('csv'));

  // ---------- Sorties : impression, image, présentation, lien de partage ----------
  // Pour l'impression et l'image, la liste est rendue en arbre vertical (compact si l'arbre est large).
  // Pour une page (impression), la disposition qui donne le plus grand texte sur la feuille est retenue.
  const EXTRA_SORTIE = 12;
  function dispositionSortie(page = null, ids = null) {
    const filtre = ids ? null : R.filtrer(E, ui.filtre);
    const iso = new Set(R.isoles(E).map((p) => p.id));
    const visibles = new Set(E.personnes.filter((p) => !iso.has(p.id) && (!filtre || filtre.visibles.has(p.id))).map((p) => p.id));
    // extraH : le rendu « Impression » (nom en 16 px, pastille d'unité) demande un peu plus de hauteur.
    const calcul = (mode) => R.disposition(E, { mode, plies: ids ? new Set() : ui.plies, visibles, ids, extraH: EXTRA_SORTIE, panneaux: true });
    if (page) {
      const echelle = (l) => Math.min(page[0] / (l.largeur + 48), page[1] / (l.hauteur + 104));
      return ['compacte', 'verticale', 'horizontale'].map(calcul).sort((x, y) => echelle(y) - echelle(x))[0];
    }
    let lay = calcul(ui.disposition === 'liste' ? 'verticale' : ui.disposition);
    if (ui.disposition === 'liste' && lay.largeur > lay.hauteur * 3.2) lay = calcul('compacte');
    return lay;
  }
  const sousTitreSortie = () => `Organigramme au ${dateLongue(auj())} · ${R.comptes(E).occupes} personnes${R.comptes(E).vacants ? ` · ${pluriel(R.comptes(E).vacants, 'poste')} à pourvoir` : ''}`;

  // ---------- Export PDF : un vrai fichier, sans boîte d'impression (01/12/2026) ----------
  // Chaque page est l'organigramme en SVG (police Outfit intégrée), rendu sur un canevas à 300 dpi (220 en A3), puis
  // assemblé en PDF dans le navigateur (images RVB compressées sans perte) : rien n'est envoyé à un serveur.
  let policeSvg = null;
  async function stylePolice() {
    if (policeSvg !== null) return policeSvg;
    try {
      const buf = new Uint8Array(await (await fetch('/assets/fonts/outfit-latin.woff2')).arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      policeSvg = `@font-face{font-family:'Outfit';font-weight:400 800;src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2')}`;
    } catch { policeSvg = ''; }
    return policeSvg;
  }
  const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

  // Dessine un SVG dans une page de W × H px (zone utile sous `haut`, au-dessus de `bas`), pied de page compris.
  function rasteriser(svg, W, H, marge, haut, bas, pied, dpi) {
    const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    const iw = Number(vb[1]), ih = Number(vb[2]);
    const zw = W - 2 * marge, zh = H - haut - bas, k = Math.min(zw / iw, zh / ih);
    // Le SVG est déclaré à sa taille finale : il est rendu net (vectoriel), jamais agrandi après coup.
    const source = svg.replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${Math.round(iw * k)}" height="${Math.round(ih * k)}"`);
    return new Promise((ok, ko) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = async () => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
        x.drawImage(img, marge + (zw - iw * k) / 2, haut, iw * k, ih * k);
        const taille = Math.round((dpi * 8) / 72);
        try { await document.fonts.load(`400 ${taille}px Outfit`); } catch { /* police système */ }
        x.fillStyle = '#6E685F'; x.font = `400 ${taille}px Outfit, Arial, sans-serif`;
        x.fillText(pied, marge, H - bas * 0.38);
        x.strokeStyle = '#E4DCCE'; x.lineWidth = Math.max(1, dpi / 150); x.beginPath(); x.moveTo(marge, H - bas * 0.78); x.lineTo(W - marge, H - bas * 0.78); x.stroke();
        URL.revokeObjectURL(url); ok(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('svg')); };
      img.src = url;
    });
  }

  async function construirePdf(toiles, [wmm, hmm]) {
    const enc = new TextEncoder();
    const parts = [], offsets = [];
    let taille = 0;
    const ecrire = (v) => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); taille += b.length; };
    const objet = (num, corps) => { offsets[num] = taille; ecrire(`${num} 0 obj\n`); corps(); ecrire('\nendobj\n'); };
    const wpt = ((wmm * 72) / 25.4).toFixed(2), hpt = ((hmm * 72) / 25.4).toFixed(2), n = toiles.length;
    ecrire('%PDF-1.4\n'); ecrire(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objet(1, () => ecrire('<< /Type /Catalog /Pages 2 0 R >>'));
    objet(2, () => ecrire(`<< /Type /Pages /Count ${n} /Kids [${toiles.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`));
    for (let i = 0; i < n; i++) {
      const c = toiles[i], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const rvb = new Uint8Array(c.width * c.height * 3);
      for (let j = 0, k = 0; j < d.length; j += 4) { rvb[k++] = d[j]; rvb[k++] = d[j + 1]; rvb[k++] = d[j + 2]; }
      const z = await deflate(rvb);
      const flux = `q ${wpt} 0 0 ${hpt} 0 0 cm /Im${i} Do Q`;
      objet(3 + 3 * i, () => ecrire(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wpt} ${hpt}] /Resources << /XObject << /Im${i} ${5 + 3 * i} 0 R >> >> /Contents ${4 + 3 * i} 0 R >>`));
      objet(4 + 3 * i, () => ecrire(`<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`));
      objet(5 + 3 * i, () => { ecrire(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>\nstream\n`); ecrire(z); ecrire('\nendstream'); });
      c.width = c.height = 1; // libère la mémoire du canevas
    }
    const total = 3 + 3 * n, debutXref = taille;
    let t = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let k = 1; k < total; k++) t += `${String(offsets[k]).padStart(10, '0')} 00000 n \n`;
    ecrire(`${t}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${debutXref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  let pdfEnCours = false;
  async function exporterPdf({ format = 'A4', portrait = false, detail = false } = {}) {
    if (pdfEnCours) return;
    if (typeof CompressionStream !== 'function') { toast('Ce navigateur ne sait pas créer le PDF : utilise « Imprimer », puis « Enregistrer au format PDF ».'); return; }
    pdfEnCours = true;
    toast('Préparation du PDF…');
    try {
      const paysage = format === 'A3' ? [420, 297] : [297, 210];
      const page = portrait ? [paysage[1], paysage[0]] : paysage;
      const dpi = format === 'A3' ? 220 : 300;
      const px = (mm) => Math.round((mm / 25.4) * dpi);
      const utile = [page[0] - 20, page[1] - 26];
      const police = await stylePolice();
      const avecPolice = (svg) => svg.replace(/^<svg([^>]*)>/, `<svg$1><style>${police}</style>`);
      const iso = new Set(R.isoles(E).map((p) => p.id));
      const pages = [R.svgOrganigramme(E, dispositionSortie(utile), B, { titre: E.nom || 'Organigramme', sousTitre: sousTitreSortie() + (iso.size ? ` · sans rattachement : ${[...iso].map((id) => titrePersonne(P(id))).join(', ')}` : ''), fond: '#FFFFFF' })];
      if (detail) {
        for (const { unite: u } of R.unitesOrdonnees(E)) {
          const ids = R.membres(E, u.id, true).map((p) => p.id).filter((id) => !iso.has(id));
          // Une unité qui regroupe presque tout le monde (la direction générale) répéterait la page d'ensemble.
          if (ids.length && ids.length < 0.9 * (E.personnes.length - iso.size)) pages.push(R.svgOrganigramme(E, dispositionSortie(utile, ids), B, { titre: u.nom, sousTitre: R.recitUnite(E, u.id, B), fond: '#FFFFFF' }));
        }
      }
      const pied = `${E.nom || 'Organigramme'} · ${dateLongue(auj())} · trait plein : responsable hiérarchique · pointillés : lien fonctionnel · cadre en tirets : poste à pourvoir`;
      const toiles = [];
      for (let i = 0; i < pages.length; i++) toiles.push(await rasteriser(avecPolice(pages[i]), px(page[0]), px(page[1]), px(10), px(10), px(14), `${pied} · page ${i + 1} / ${pages.length}`, dpi));
      telecharger(await construirePdf(toiles, page), 'application/pdf', nomFichier('pdf'));
      toast(`PDF téléchargé (${pluriel(pages.length, 'page')}, ${format} ${portrait ? 'portrait' : 'paysage'}).`);
    } catch { toast('Le PDF n\'a pas pu être créé sur cet appareil : utilise « Imprimer », puis « Enregistrer au format PDF ».'); }
    finally { pdfEnCours = false; }
  }
  function modalePdf() {
    $('details.menu')?.removeAttribute('open');
    ouvrirModale('Fichier PDF', `
      <p>Un fichier PDF prêt à imprimer ou à envoyer, sans passer par la boîte d'impression : la disposition qui donne le plus grand texte sur la page est choisie, avec un pied de page et la légende.</p>
      <fieldset class="champ"><legend>Format</legend><div class="pastilles-texte"><label class="case"><input type="radio" name="format" value="A4" checked> A4</label><label class="case"><input type="radio" name="format" value="A3"> A3</label></div></fieldset>
      <fieldset class="champ"><legend>Orientation</legend><div class="pastilles-texte"><label class="case"><input type="radio" name="sens" value="paysage" checked> Paysage</label><label class="case"><input type="radio" name="sens" value="portrait"> Portrait</label></div></fieldset>
      <label class="case"><input type="checkbox" name="detail"> Ajouter une page par ${esc(E.vocab.unite)} (${pluriel(E.unites.length, E.vocab.unite, E.vocab.unites)})</label>
      <p class="aide">Les filtres et les équipes pliées de l'écran s'appliquent à la page d'ensemble.</p>`,
    '<button class="btn primaire" value="ok">Télécharger le PDF</button><button class="btn" value="annuler">Annuler</button>', (f) => {
      exporterPdf({ format: f.get('format'), portrait: f.get('sens') === 'portrait', detail: f.get('detail') === 'on' });
    });
  }

  function imprimer(format) {
    // Surface utile en millimètres (paysage, marges de 8 mm, légende comprise).
    const page = format === 'A3' ? [404, 270] : [281, 186];
    const svg = R.svgOrganigramme(E, dispositionSortie(page), B, { titre: E.nom || 'Organigramme', sousTitre: sousTitreSortie(), fond: '#FFFFFF' });
    let zone = $('#impression');
    if (!zone) { zone = document.createElement('div'); zone.id = 'impression'; document.body.append(zone); }
    const iso = R.isoles(E);
    zone.innerHTML = `${svg}<p class="legende-impression">Trait plein : responsable hiérarchique · pointillés : lien fonctionnel · cadre en tirets : poste à pourvoir.${iso.length ? ` Sans rattachement : ${esc(iso.map((p) => titrePersonne(p)).join(', '))}.` : ''}</p>`;
    zone.dataset.format = format;
    let style = $('#page-impression');
    if (!style) { style = document.createElement('style'); style.id = 'page-impression'; document.head.append(style); }
    style.textContent = `@page{size:${format} landscape;margin:8mm}`;
    document.body.classList.add('impression-active');
    const fin = () => { document.body.classList.remove('impression-active'); window.removeEventListener('afterprint', fin); };
    window.addEventListener('afterprint', fin);
    $('details.menu')?.removeAttribute('open');
    window.print();
  }

  function exporterPng() {
    const lay = dispositionSortie();
    const svg = R.svgOrganigramme(E, lay, B, { titre: E.nom || 'Organigramme', sousTitre: sousTitreSortie(), fond: '#FFFFFF' });
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => {
      const w = img.naturalWidth || lay.largeur + 48, h = img.naturalHeight || lay.hauteur + 104;
      const echelle = Math.max(0.5, Math.min(2, 8000 / Math.max(w, h)));
      const c = document.createElement('canvas');
      c.width = Math.round(w * echelle); c.height = Math.round(h * echelle);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => { if (b) { telecharger(b, 'image/png', nomFichier('png')); toast('Image PNG téléchargée.'); } else toast('L\'image n\'a pas pu être créée.'); }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('L\'image n\'a pas pu être créée sur ce navigateur.'); };
    img.src = url;
    $('details.menu')?.removeAttribute('open');
  }

  // Présentation plein écran : couverture, vue d'ensemble, puis une diapositive par unité.
  let diapos = [], diapo = 0;
  function construireDiapos() {
    const c = R.comptes(E);
    const res = [{ type: 'couverture' }];
    const mgrE = R.managersEffectifs(E);
    const prof = new Map(E.personnes.map((p) => [p.id, R.chaine(E, p.id, mgrE).length]));
    const iso = new Set(R.isoles(E).map((p) => p.id));
    const hauts = E.personnes.filter((p) => prof.get(p.id) <= 1 && !iso.has(p.id)).map((p) => p.id);
    res.push({ titre: 'Vue d\'ensemble', sous: `La direction et ses ${pluriel(hauts.length - R.racines(E).filter((p) => !iso.has(p.id)).length, 'relais direct', 'relais directs')}.`, lay: R.disposition(E, { mode: 'verticale', ids: hauts, extraH: EXTRA_SORTIE, panneaux: true }) });
    for (const { unite: u } of R.unitesOrdonnees(E)) {
      const ids = R.membres(E, u.id, true).map((p) => p.id).filter((id) => !iso.has(id));
      if (!ids.length) continue;
      res.push({ titre: u.nom, sous: R.recitUnite(E, u.id, B), lay: R.disposition(E, { mode: ids.length > 6 ? 'compacte' : 'verticale', ids, extraH: EXTRA_SORTIE, panneaux: true }), couleur: teinte(u.couleur).hex });
    }
    res[0].chiffres = [[c.occupes, 'personnes'], [c.vacants, 'postes à pourvoir'], [E.unites.length, E.vocab.unites], ...(c.etp != null && c.avecTemps === c.occupes ? [[R.nombreTexte(c.etp), 'équivalents temps plein']] : [])];
    return res;
  }
  function presenter() {
    if (!E.personnes.length) return;
    diapos = construireDiapos(); diapo = 0;
    let el = $('#presentation');
    if (!el) { el = document.createElement('div'); el.id = 'presentation'; el.className = 'presentation'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Présentation de l\'organigramme'); document.body.append(el); }
    el.hidden = false;
    document.body.classList.add('en-presentation');
    afficherDiapo();
    try { el.requestFullscreen?.().catch(() => {}); } catch { /* plein écran refusé : la présentation reste dans la fenêtre */ }
    $('details.menu')?.removeAttribute('open');
  }
  function afficherDiapo() {
    const el = $('#presentation');
    const d = diapos[diapo];
    const nav = `<div class="pres-nav"><button class="btn-icone" data-action="voir-diapo-prec" aria-label="Diapositive précédente" ${diapo ? '' : 'disabled'}>${ICONES.gauche}</button><span aria-live="polite">${diapo + 1} / ${diapos.length}</span><button class="btn-icone" data-action="voir-diapo-suiv" aria-label="Diapositive suivante" ${diapo < diapos.length - 1 ? '' : 'disabled'}>${ICONES.droite}</button><button class="btn petit" data-action="voir-fermer-presentation">Quitter</button></div>`;
    if (d.type === 'couverture') {
      el.innerHTML = `<div class="pres-couverture"><p class="surtitre">Organigramme · ${esc(dateLongue(auj()))}</p><h1>${esc(E.nom || 'Organigramme')}</h1><p class="pres-recit">${esc(R.recitStructure(E, B))}</p>
        <div class="pres-chiffres">${d.chiffres.map(([n, l]) => `<div><b>${n}</b><span>${esc(l)}</span></div>`).join('')}</div></div>${nav}`;
    } else {
      const svg = R.svgOrganigramme(E, d.lay, B, { fond: 'transparent', marge: 8 });
      // Petit diagramme : pas plus de 1,6 fois sa taille réelle.
      el.innerHTML = `<div class="pres-tete" style="--c:${d.couleur || 'var(--encre)'}"><h2>${esc(d.titre)}</h2><p>${esc(d.sous)}</p></div><div class="pres-dessin" style="--lmax:${Math.round((d.lay.largeur + 16) * 1.6)}px;--hmax:${Math.round((d.lay.hauteur + 16) * 1.6)}px">${svg}</div>${nav}`;
    }
    (el.querySelector('.pres-nav [data-action="voir-diapo-suiv"]:not([disabled])') || el.querySelector('[data-action="voir-fermer-presentation"]')).focus({ preventScroll: true });
  }
  function quitterPresentation() {
    const el = $('#presentation');
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove('en-presentation');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => { if ($('#toile') && ui.zoom.auto) setTimeout(ajuster, 60); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && $('#presentation') && !$('#presentation').hidden) quitterPresentation(); });
  document.addEventListener('keydown', (e) => {
    const el = $('#presentation');
    if (!el || el.hidden) return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); if (diapo < diapos.length - 1) { diapo++; afficherDiapo(); } }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); if (diapo) { diapo--; afficherDiapo(); } }
    else if (e.key === 'Escape') { e.preventDefault(); quitterPresentation(); }
  });

  // Lien de partage : l'organigramme compressé dans l'ancre (#lecture=…), jamais envoyé au serveur.
  const b64url = (octets) => { let s = ''; for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const depuisB64url = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  async function transformer(octets, Flux) { return new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(new Flux('deflate-raw'))).arrayBuffer()); }
  async function encoderPartage(donnees) {
    const brut = new TextEncoder().encode(JSON.stringify(donnees));
    if (typeof CompressionStream === 'function') return 'z' + b64url(await transformer(brut, CompressionStream));
    return 'j' + b64url(brut);
  }
  async function decoderPartage(t) {
    const octets = depuisB64url(t.slice(1));
    const brut = t[0] === 'z' ? await transformer(octets, DecompressionStream) : octets;
    return JSON.parse(new TextDecoder().decode(brut));
  }
  function modalePartage() {
    $('details.menu')?.removeAttribute('open');
    ouvrirModale('Lien en lecture seule', `
      <p>Le lien ouvre une copie de l'organigramme, à consulter sans clé ni compte : arbre, ${esc(E.vocab.unites)}, personnes, alertes, présentation et impression. Rien n'y est modifiable.</p>
      <p class="aide">C'est un instantané : refais un lien après une modification. L'organigramme est contenu dans le lien lui-même (il ne passe par aucun serveur) : partage-le seulement avec les bonnes personnes. Les photos et les notes n'y sont jamais.</p>
      <label class="case"><input type="checkbox" id="partage-contacts"> Inclure les e-mails et téléphones</label>
      <div class="rang"><button class="btn primaire" type="button" data-action="partager-creer">Créer le lien</button></div>
      <label class="champ" id="partage-sortie" hidden>Lien à copier<textarea rows="3" readonly></textarea></label>
      <div class="rang" id="partage-boutons" hidden><button class="btn" type="button" data-action="copier-lien">Copier le lien</button><a class="btn lien" target="_blank" rel="noopener" id="partage-ouvrir">Ouvrir pour vérifier</a></div>`,
    '<button class="btn" value="ok">Fermer</button>');
  }
  async function creerLien() {
    const lien = `${location.origin}${location.pathname}#lecture=${await encoderPartage(R.instantane(E, { contacts: $('#partage-contacts')?.checked }))}`;
    const sortie = $('#partage-sortie');
    sortie.hidden = false; $('#partage-boutons').hidden = false;
    sortie.querySelector('textarea').value = lien;
    $('#partage-ouvrir').href = lien;
    if (lien.length > 30000) toast('Lien très long : certains logiciels de messagerie peuvent le couper. Préfère l\'image ou le PDF.');
  }

  // ---------- Comment ça marche ----------
  // Guide des grands principes : s'ouvre seul une fois par compte (E.tutorielVu, synchronisé avec les
  // données), puis reste accessible par le bouton « ? » de l'en-tête et par les réglages.
  function modaleTutoriel(auto = false) {
    const v = E.vocab;
    const blocs = [
      ['rose', 'Des personnes et des postes', `Chaque carte est une personne, ou un poste <b>à pourvoir</b> (cadre en tirets) quand le nom manque. Elle a un responsable hiérarchique (trait plein) et, si besoin, des responsables fonctionnels (pointillés). Un intérim se note sur le poste à pourvoir.`],
      ['beurre', `Des ${esc(v.unites)} en couleur`, `Rattache chaque personne à un(e) ${esc(v.unite)} : son liseré prend la couleur de l'unité. Une même personne peut appartenir à plusieurs unités (un comité de direction, un bureau). L'onglet <b>${esc(majuscule(v.unites))}</b> raconte chacune en une phrase.`],
      ['ciel', 'Construire vite', `Le <b>+</b> d'une carte ajoute quelqu'un dessous ; glisser une carte sur une autre la rattache (sur ordinateur). <b>Coller une liste</b> crée tout d'un coup : une ligne «&nbsp;nom ; poste ; responsable&nbsp;» par personne. Toute modification s'annule depuis le message en bas de l'écran.`],
      ['sable', 'Lire et montrer', `Quatre dispositions : horizontale, compacte, éventail et liste (la meilleure sur téléphone). La recherche garde le chemin qui mène aux personnes trouvées. <b>Présenter</b> passe en plein écran, une diapositive par ${esc(v.unite)} ; <b>Exporter</b> imprime en A4 ou A3, crée une image ou un lien en lecture seule.`],
      ['rose', 'Les alertes', `L'onglet <b>Alertes</b> signale les boucles hiérarchiques, les personnes sans responsable (rangées à côté de l'arbre, dans «&nbsp;Sans rattachement&nbsp;»), les ${esc(v.unites)} sans responsable et les postes à pourvoir. Une personne sans responsable est rattachée par défaut au responsable de son unité (trait fin pointillé) ; un lot peut rester sans responsable. Corrige-les depuis la fiche qui s'ouvre.`],
    ];
    const corps = `
      <p>L'organigramme se dessine seul à partir des fiches : ton rôle est de dire qui occupe quel poste et qui répond à qui. Rien n'est relié à un logiciel de paie ou d'annuaire.</p>
      <ol class="tuto">${blocs.map(([t, titre, texte]) => `<li style="--f:var(--${t});--t:var(--${t === 'sable' ? 'encre' : `${t}-texte`})"><b>${titre}</b><span>${texte}</span></li>`).join('')}</ol>
      <p class="aide">Le vocabulaire («&nbsp;service&nbsp;» ou «&nbsp;commission&nbsp;», «&nbsp;salarié&nbsp;» ou «&nbsp;bénévole&nbsp;») se règle dans les réglages. Plusieurs organigrammes distincts tiennent dans le même compte : le menu en haut de l'écran passe de l'un à l'autre ou en crée un nouveau. ${session.demo ? 'En démo, les données restent dans ce navigateur.' : 'Ton organigramme est enregistré en ligne avec ta clé : tu le retrouves sur tous tes appareils.'} Ce guide reste accessible avec le bouton <b>?</b> en haut de l'écran et dans les réglages.</p>`;
    const premiere = auto && !E.personnes.length;
    const pied = premiere
      ? '<button class="btn primaire" value="ajouter">Ajouter la première personne</button><button class="btn" value="ok">Fermer</button>'
      : `<button class="btn primaire" value="ok">${auto ? 'C\'est parti' : 'Compris'}</button>`;
    ouvrirModale('Comment ça marche', corps, pied, (_, choix) => { if (choix === 'ajouter') setTimeout(() => modalePersonne(null), 0); });
  }

  // Premier lancement : le guide d'abord, puis (sur téléphone) la fenêtre « Comme une application ».
  function premiersPas() {
    if (C.tutorielVu) return proposerEcranAccueil();
    setTimeout(() => {
      if (!E || C.tutorielVu || modale().open) return;
      C.tutorielVu = true; sauver();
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
      <p>Enregistre ton organigramme sur ton écran d'accueil : il s'ouvre ensuite d'un geste, en plein écran, comme une application, sans rien télécharger dans un magasin d'applications.</p>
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
  const MODIFIENT = new Set(['org-nouveau', 'org-supprimer', 'ajouter-personne', 'ajouter-sous', 'ajouter-dans-lot', 'ajouter-unite', 'coller-liste', 'partager', 'partager-creer', 'vocab-modele', 'photo-retirer']);
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { action, id } = el.dataset;
    if (MODIFIENT.has(action) && !ecriture()) return;
    switch (action) {
      case 'demo': ouvrirDemo(); break;
      case 'demo-reinit': if (confirm('Effacer les modifications de la démo et repartir de l\'exemple ?')) { stock.suppr(CLE_DEMO); poserCompte(compteDemo(profilDemo())); C.tutorielVu = true; cache(); ui.zoom.auto = true; demarrer(); } break;
      case 'demo-exemple': if (C.organigrammes.some((o) => o.id === `demo-${id}`)) { stock.ecrire(CLE_DEMO_PROFIL, { profil: id }); changerOrganigramme(`demo-${id}`); } break;
      case 'deconnexion': if (modale().open) modale().close(); if (session.lecture) { location.hash = ''; location.reload(); } else deconnecter(); break;
      case 'modele': accueil.modele = id; ecranAccueil(); $(`[data-action="modele"][data-id="${id}"]`)?.focus(); break;
      case 'accueil-fin': terminerAccueil(); break;
      case 'vue': if (modale().open) modale().close(); changerVue(el.dataset.vue); break;
      case 'reglages': modaleReglages(); break;
      case 'ecran-accueil': modaleEcranAccueil(); break;
      case 'tutoriel': modaleTutoriel(); break;
      case 'installer': installer(); break;
      case 'exporter': exporter(); break;
      case 'csv-export': $('details.menu')?.removeAttribute('open'); exporterCsv(); break;
      case 'fermer': modale().close(); break;
      case 'voir-personne': if (id && P(id)) ouvrirPersonne(id); break;
      case 'voir-unite': if (id && U(id)) modaleUnite(id); break;
      case 'ajouter-dans-lot': if (id && U(id) && ecriture()) { const r = U(id).responsable; modalePersonne(null, { manager: r && P(r) ? r : null, unites: [id] }); } break;
      case 'ajouter-personne': modalePersonne(null, el.dataset.unite ? { unites: [el.dataset.unite], manager: U(el.dataset.unite)?.responsable || null } : {}); break;
      case 'ajouter-sous': { const chef = P(id); modalePersonne(null, { manager: id, unites: chef ? chef.unites.slice(0, 1) : [] }); break; }
      case 'ajouter-unite': modaleUnite(null); break;
      case 'coller-liste': modaleColler(); break;
      case 'org-nouveau': if (modale().open) modale().close(); setTimeout(modaleNouvelOrganigramme, 0); break;
      case 'org-supprimer': supprimerOrganigramme(); break;
      case 'voir-organigramme': $('details.menu-org')?.removeAttribute('open'); if (id !== E.id) changerOrganigramme(id); break;
      case 'photo-retirer': photoEnCours = ''; $('.apercu-photo').innerHTML = avatar({ nom: modale().querySelector('[name=nom]').value, unites: [], vacant: false }, 'grand'); el.hidden = true; break;
      case 'vocab-modele': { const m = B.modeles.find((x) => x.id === id); const f = modale().querySelector('form'); for (const k of ['unite', 'unites', 'membre', 'membres']) f.elements[k].value = m.vocab[k]; break; }
      case 'voir-disposition': ui.disposition = el.dataset.mode; ui.zoom.auto = true; rendre(); break;
      case 'voir-zoom-plus': zoomer(1.2); break;
      case 'voir-zoom-moins': zoomer(1 / 1.2); break;
      case 'voir-ajuster': ajuster(); break;
      case 'voir-plein-ecran': { const z = $('.espace-arbre'); if (document.fullscreenElement) document.exitFullscreen?.(); else if (z?.requestFullscreen) z.requestFullscreen().then(() => setTimeout(ajuster, 60)).catch(() => toast('Le plein écran n\'est pas disponible dans ce navigateur.')); else toast('Le plein écran n\'est pas disponible dans ce navigateur.'); break; }
      case 'deplier': if (ui.plies.has(id)) ui.plies.delete(id); else ui.plies.add(id); rendreZone(); document.querySelector(`[data-action="deplier"][data-id="${id}"]`)?.focus({ preventScroll: true }); break;
      case 'voir-tout-deplier': ui.plies.clear(); ui.zoom.auto = true; rendreZone(); break;
      case 'voir-tout-plier': { const mgr = R.managersEffectifs(E); const chefs = new Set(mgr.values()); ui.plies = new Set(E.personnes.filter((p) => R.chaine(E, p.id, mgr).length === 1 && chefs.has(p.id)).map((p) => p.id)); } ui.zoom.auto = true; rendreZone(); break;
      case 'filtres-effacer': ui.filtre = { texte: '', unite: '', statut: '', vacants: false }; ui.zoom.auto = true; rendre(); break;
      case 'voir-presentation': presenter(); break;
      case 'voir-diapo-suiv': if (diapo < diapos.length - 1) { diapo++; afficherDiapo(); } break;
      case 'voir-diapo-prec': if (diapo) { diapo--; afficherDiapo(); } break;
      case 'voir-fermer-presentation': quitterPresentation(); break;
      case 'imprimer-a4': imprimer('A4'); break;
      case 'imprimer-a3': imprimer('A3'); break;
      case 'imprimer-pdf-options': modalePdf(); break;
      case 'voir-image-png': exporterPng(); break;
      case 'partager': modalePartage(); break;
      case 'partager-creer': creerLien().catch(() => toast('Le lien n\'a pas pu être créé sur ce navigateur.')); break;
      case 'copier-lien': { const t = $('#partage-sortie textarea'); (navigator.clipboard?.writeText(t.value) || Promise.reject()).then(() => toast('Lien copié.'), () => { t.select(); toast('Sélectionne le lien et copie-le.'); }); break; }
      default: break;
    }
  });

  // Recherche et filtres : la zone se redessine, le champ garde le focus.
  document.addEventListener('input', (e) => {
    if (e.target.id === 'recherche') { ui.filtre.texte = e.target.value; ui.zoom.auto = true; rendreZone(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-org]')) {
      const v = e.target.value;
      if (v === '+') { e.target.value = E.id; if (ecriture()) modaleNouvelOrganigramme(); return; }
      changerOrganigramme(v); return;
    }
    const f = e.target.dataset?.filtre;
    if (f) { ui.filtre[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; ui.filtresOuverts = !!e.target.closest('.menu-filtres'); ui.zoom.auto = true; rendre(); $(`[data-filtre="${f}"]`)?.focus(); return; }
    if (e.target.id === 'import-csv' && e.target.files[0]) {
      e.target.files[0].text().then((t) => { const err = importerTexte(t, false); if (err) toast(err); });
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target === modale()) modale().close();
    const m = $('details.menu[open]');
    if (m && !e.target.closest('details.menu')) { m.removeAttribute('open'); ui.filtresOuverts = false; }
  });
  MQ_TEL.addEventListener('change', () => { if (E && $('#vue')) { if (estTel() && ui.disposition !== 'liste') ui.disposition = 'liste'; rendre(); } });

  window.addEventListener('online', () => { if (etatSync === 'horsligne' || etatSync === 'attente') envoyer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !E) return;
    rafraichir();
  });
  window.addEventListener('beforeunload', (e) => { if (etatSync === 'attente' || etatSync === 'envoi') { envoyer(); e.preventDefault(); } });

  // ---------- Démarrage ----------
  async function ouvrirLecture(t) {
    try {
      const d = await decoderPartage(t);
      poserCompte(compteDe(normaliser(d), true));
      session.lecture = true; session.lectureLe = d.le || null; session.demo = false;
      demarrer();
    } catch { ecranConnexion('Ce lien de partage est incomplet ou abîmé : demande un nouveau lien.'); }
  }

  async function init() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if (location.hash.startsWith('#lecture=')) return ouvrirLecture(location.hash.slice(9));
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
        poserCompte(normaliserC(c.etat)); session.base = c.base; session.jeton = c.jeton;
        demarrer(); majSync('horsligne');
      } else ecranConnexion('Pas de connexion internet. Réessaie une fois en ligne.');
    }
  }

  // Exposé pour les tests automatisés uniquement (aucune donnée sensible).
  window.__organigramme = { etat: () => E, regles: R, ui };
  init();
})();
