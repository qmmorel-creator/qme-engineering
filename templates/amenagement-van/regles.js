// Règles métier d'Aménagement de Van : fonctions pures, sans DOM ni stockage.
// Chargé par l'application (window.VAN) et par les tests (outils/templates/amenagement-van.test.mjs).
// Toute fonction qui dépend du jour reçoit la date de référence en paramètre (auj).
(function (g) {
  'use strict';

  // ---------- Dates locales au format AAAA-MM-JJ ----------
  const deux = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
  const versDate = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
  const ajout = (s, n) => { const d = versDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const ecart = (de, a) => Math.round((versDate(a) - versDate(de)) / 86400000);
  const estDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(versDate(s)) === s;
  const dateFr = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
  // 0 = lundi … 6 = dimanche
  const jourIndex = (s) => (versDate(s).getDay() + 6) % 7;
  const lundi = (s) => ajout(s, -jourIndex(s));

  // ---------- Montants (en euros, arrondis au centime) ----------
  const cent = (x) => Math.round((Number(x) || 0) * 100) / 100;
  const somme = (liste, f = (x) => x) => cent(liste.reduce((s, x) => s + (Number(f(x)) || 0), 0));
  const montant = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? cent(v) : null;
    const t = String(v ?? '').replace(/\s| | |€/g, '').replace(',', '.');
    if (!t || !/^\d+(\.\d+)?$/.test(t)) return null;
    return cent(Number(t));
  };

  // ---------- Arborescence étape > groupe > tâche ----------
  const STATUTS = ['a-faire', 'en-cours', 'fait'];
  // Tâches dans l'ordre du projet, étapes masquées exclues (sauf si avecMasquees).
  function tachesOrdonnees(E, avecMasquees = false) {
    const res = [];
    E.etapes.forEach((e) => {
      if (e.masquee && !avecMasquees) return;
      e.groupes.forEach((gr) => gr.taches.forEach((t) => res.push({ t, etape: e, groupe: gr })));
    });
    return res;
  }
  const trouverTache = (E, id) => {
    for (const e of E.etapes) for (const gr of e.groupes) { const t = gr.taches.find((x) => x.id === id); if (t) return { t, etape: e, groupe: gr }; }
    return null;
  };

  // Avancement : part des tâches faites (une tâche en cours compte pour moitié), pondérée par la durée.
  function avancement(liste) {
    let total = 0, fait = 0, n = 0, faites = 0;
    liste.forEach((t) => {
      const p = Math.max(1, Number(t.duree) || 1);
      total += p; n++;
      if (t.statut === 'fait') { fait += p; faites++; } else if (t.statut === 'en-cours') fait += p / 2;
    });
    return { pct: total ? Math.round((fait / total) * 100) : 0, taches: n, faites };
  }
  const tachesEtape = (e) => e.groupes.flatMap((gr) => gr.taches);
  const avancementEtape = (e) => avancement(tachesEtape(e));
  const avancementGlobal = (E) => avancement(tachesOrdonnees(E).map((x) => x.t));

  // Déplace un élément d'une liste d'un cran (sens = -1 ou +1). Renvoie true si déplacé.
  function deplacer(liste, id, sens) {
    const i = liste.findIndex((x) => x.id === id);
    const j = i + sens;
    if (i < 0 || j < 0 || j >= liste.length) return false;
    [liste[i], liste[j]] = [liste[j], liste[i]];
    return true;
  }

  // ---------- Jours de chantier ----------
  // jours : tableau de 7 booléens (lundi → dimanche) des jours où l'on travaille sur le van.
  const joursValides = (jours) => (Array.isArray(jours) && jours.length === 7 && jours.some(Boolean) ? jours : [true, true, true, true, true, true, true]);
  // Premier jour de chantier à partir de s (inclus).
  function prochainJour(s, jours) {
    const j = joursValides(jours);
    let d = s;
    for (let k = 0; k < 7 && !j[jourIndex(d)]; k++) d = ajout(d, 1);
    return d;
  }
  // Date de fin d'une tâche de n jours de chantier qui commence le jour de chantier s.
  function finApres(s, n, jours) {
    const j = joursValides(jours);
    let d = prochainJour(s, j), reste = Math.max(1, Math.round(Number(n) || 1)) - 1;
    while (reste > 0) { d = ajout(d, 1); if (j[jourIndex(d)]) reste--; }
    return d;
  }
  // Nombre de jours de chantier entre deux dates incluses.
  function joursChantier(de, a, jours) {
    const j = joursValides(jours);
    let n = 0;
    for (let d = de; d <= a; d = ajout(d, 1)) if (j[jourIndex(d)]) n++;
    return n;
  }

  // ---------- Planning ----------
  // Calcul du planning :
  // - les tâches s'enchaînent dans l'ordre du projet (une personne, un chantier) ;
  // - « en même temps que la précédente » (avecPrecedente) : même début que la tâche précédente ;
  // - « après » (apres = id d'une tâche) : ne commence pas avant la fin de cette tâche ;
  // - « pas avant le » (pasAvant) : date imposée (rendez-vous d'un artisan, livraison) ;
  // - une tâche faite garde sa date réelle (faitLe) ; une tâche non faite ne peut pas être planifiée
  //   avant aujourd'hui : le reste du planning glisse tout seul quand on prend du retard.
  // Renvoie { taches: Map id → {debut, fin, retard, reference}, debut, fin } ; reference = dates du plan
  // initial (sans glissement), pour mesurer le retard.
  function planning(E, auj) {
    const jours = E.projet.jours;
    const debutProjet = estDate(E.projet.debut) ? E.projet.debut : auj;
    const liste = tachesOrdonnees(E);
    const calc = (glisser) => {
      const res = new Map();
      let curseur = prochainJour(debutProjet, jours), prec = null;
      for (const { t } of liste) {
        let d = t.avecPrecedente && prec ? prec.debut : curseur;
        if (t.apres && res.has(t.apres)) { const a = ajout(res.get(t.apres).fin, 1); if (a > d) d = a; }
        if (estDate(t.pasAvant) && t.pasAvant > d) d = t.pasAvant;
        d = prochainJour(d, jours);
        let f;
        if (glisser && t.statut === 'fait' && estDate(t.faitLe)) {
          f = t.faitLe;
          const dReel = estDate(t.commenceLe) && t.commenceLe <= f ? t.commenceLe : (d <= f ? d : f);
          d = dReel;
        } else {
          if (glisser && t.statut === 'en-cours') d = estDate(t.commenceLe) ? t.commenceLe : (d > auj ? auj : d);
          else if (glisser && t.statut !== 'fait' && d < auj) d = prochainJour(auj, jours);
          f = finApres(d, t.duree, jours);
          if (glisser && t.statut === 'en-cours' && f < auj) f = prochainJour(auj, jours);
        }
        const r = { debut: d, fin: f };
        res.set(t.id, r);
        prec = r;
        const lendemain = ajout(f, 1);
        if (lendemain > curseur) curseur = lendemain;
      }
      return res;
    };
    const reference = calc(false);
    const prevu = calc(true);
    let debut = null, fin = null;
    for (const { t } of liste) {
      const p = prevu.get(t.id), r = reference.get(t.id);
      p.reference = r;
      p.retard = t.statut !== 'fait' && r.fin < auj;
      p.glissement = joursChantier(r.fin, p.fin, jours) - 1;
      if (!debut || p.debut < debut) debut = p.debut;
      if (!fin || p.fin > fin) fin = p.fin;
    }
    const finReference = liste.length ? liste.reduce((m, { t }) => (reference.get(t.id).fin > m ? reference.get(t.id).fin : m), reference.get(liste[0].t.id).fin) : null;
    return { taches: prevu, debut, fin, finReference };
  }

  // Bornes d'une étape dans le planning calculé.
  function bornesEtape(e, P) {
    let debut = null, fin = null;
    tachesEtape(e).forEach((t) => {
      const p = P.taches.get(t.id); if (!p) return;
      if (!debut || p.debut < debut) debut = p.debut;
      if (!fin || p.fin > fin) fin = p.fin;
    });
    return debut ? { debut, fin } : null;
  }

  // « Cette semaine » : tâches non faites dont la période croise la semaine de auj, et tâches en retard.
  function semaine(E, P, auj) {
    const l = lundi(auj), d = ajout(l, 6);
    const prevues = [], retard = [];
    tachesOrdonnees(E).forEach((x) => {
      const p = P.taches.get(x.t.id);
      if (x.t.statut === 'fait') return;
      if (p.retard) retard.push({ ...x, p });
      else if (p.debut <= d && p.fin >= l) prevues.push({ ...x, p });
    });
    return { lundi: l, dimanche: d, prevues, retard };
  }

  // Dépendance circulaire : la tâche id peut-elle dépendre de cible sans boucle ?
  function dependanceValide(E, id, cible) {
    if (!cible) return true;
    if (id === cible) return false;
    const vus = new Set();
    let c = cible;
    while (c && !vus.has(c)) {
      if (c === id) return false;
      vus.add(c);
      const x = trouverTache(E, c);
      c = x ? x.t.apres : null;
    }
    return true;
  }

  // ---------- Budget par étape ----------
  // prévu : saisi par étape ; engagé : devis d'artisans retenus + achats + imprévus ; payé : achats
  // marqués payés + paiements aux artisans ; reste = engagé − payé.
  function budgetEtape(e, E) {
    const retenus = E.devis.filter((d) => d.etapeId === e.id && d.retenu);
    const achats = E.achats.filter((a) => a.etapeId === e.id);
    const imprevus = somme(E.imprevus.filter((i) => i.etapeId === e.id), (i) => i.montant);
    const devis = somme(retenus, (d) => d.ttc);
    const fournitures = somme(achats, (a) => a.ttc);
    const prevu = cent(e.budget);
    const engage = cent(devis + fournitures + imprevus);
    const payeAchats = somme(achats.filter((a) => a.paye), (a) => a.ttc);
    const payeArtisans = somme(E.paiements.filter((p) => retenus.some((d) => d.id === p.devisId)), (p) => p.montant);
    const paye = cent(payeAchats + payeArtisans);
    return {
      prevu, engage, paye, devis, fournitures, imprevus,
      reste: cent(Math.max(0, engage - paye)),
      ecart: cent(engage - prevu),
      depasse: prevu > 0 && engage > prevu + 0.005,
    };
  }

  function budgetGlobal(E) {
    const etapes = E.etapes.filter((e) => !e.masquee).map((e) => ({ etape: e, ...budgetEtape(e, E) }));
    const ids = new Set(etapes.map((x) => x.etape.id));
    // Achats, devis ou imprévus sans étape visible (étape masquée ou supprimée) : comptés à part.
    const horsAchats = E.achats.filter((a) => !ids.has(a.etapeId));
    const horsDevis = E.devis.filter((d) => d.retenu && !ids.has(d.etapeId));
    const horsImprevus = E.imprevus.filter((i) => !ids.has(i.etapeId));
    const autres = {
      engage: cent(somme(horsAchats, (a) => a.ttc) + somme(horsDevis, (d) => d.ttc) + somme(horsImprevus, (i) => i.montant)),
      paye: cent(somme(horsAchats.filter((a) => a.paye), (a) => a.ttc) + somme(E.paiements.filter((p) => horsDevis.some((d) => d.id === p.devisId)), (p) => p.montant)),
    };
    const prevu = somme(etapes, (x) => x.prevu);
    const engage = cent(somme(etapes, (x) => x.engage) + autres.engage);
    const paye = cent(somme(etapes, (x) => x.paye) + autres.paye);
    const pct = Number(E.projet.imprevus) || 0;
    const provision = cent(prevu * pct / 100);
    const imprevusReels = somme(E.imprevus, (i) => i.montant);
    return {
      etapes, autres, prevu, engage, paye, provision, imprevusReels,
      reste: cent(Math.max(0, engage - paye)),
      enveloppe: cent(prevu + provision),
      disponible: cent(prevu + provision - engage),
      consommation: provision > 0 ? Math.round((imprevusReels / provision) * 100) : null,
      depasse: engage > prevu + provision + 0.005,
      etapesDepassees: etapes.filter((x) => x.depasse).length,
    };
  }

  // Liste de courses : total estimé, acheté, restant.
  function courses(E, etapeId) {
    const l = E.courses.filter((c) => !etapeId || c.etapeId === etapeId);
    const ligne = (c) => cent((Number(c.quantite) || 1) * (Number(c.prix) || 0));
    return {
      total: somme(l, ligne),
      achete: somme(l.filter((c) => c.achete), ligne),
      restant: somme(l.filter((c) => !c.achete), ligne),
      aAcheter: l.filter((c) => !c.achete).length,
      ligne,
    };
  }

  // ---------- Homologation VASP ----------
  // pieces : base des pièces ; etat : { [pieceId]: { obtenu: bool, date } } ; etapes masquées : une pièce
  // liée à une étape masquée (ex. pas de gaz) n'est pas demandée.
  function homologation(E, base) {
    const masquees = new Set(E.etapes.filter((e) => e.masquee).map((e) => e.code).filter(Boolean));
    const pieces = base.pieces.filter((p) => !(p.code && masquees.has(p.code)) && !(E.vasp.ignorees || []).includes(p.id));
    const obtenues = pieces.filter((p) => E.vasp.pieces[p.id]?.obtenu);
    const parcours = base.parcours.map((s) => ({ ...s, fait: !!E.vasp.etapes[s.id] }));
    const faitesParcours = parcours.filter((s) => s.fait).length;
    return {
      pieces, obtenues: obtenues.length, total: pieces.length,
      manquantes: pieces.filter((p) => !E.vasp.pieces[p.id]?.obtenu),
      parcours, faitesParcours,
      prochaine: parcours.find((s) => !s.fait) || null,
      pct: pieces.length ? Math.round((obtenues.length / pieces.length) * 100) : 0,
    };
  }
  // Rappels : pièces à obtenir dont l'étape du chantier liée (code) commence dans les 14 jours ou est en cours.
  function rappelsVasp(E, base, P, auj) {
    const H = homologation(E, base);
    const res = [];
    H.manquantes.forEach((p) => {
      if (!p.code) return;
      const e = E.etapes.find((x) => x.code === p.code && !x.masquee);
      if (!e) return;
      const b = bornesEtape(e, P);
      if (!b) return;
      const fini = avancementEtape(e).pct === 100;
      if (!fini && b.debut <= ajout(auj, 14)) res.push({ piece: p, etape: e, debut: b.debut, enCours: b.debut <= auj });
    });
    return res;
  }

  // ---------- Lecture d'une facture (texte reconnu par OCR) ----------
  // Cherche le montant TTC dans un texte : priorité aux lignes « total TTC », « net à payer »,
  // « montant TTC », « total », puis au plus grand montant du document.
  function montantsTexte(ligne) {
    const res = [];
    const re = /(\d{1,3}(?:[ .  ]\d{3})+|\d+)(?:[,.](\d{2}))\s*(?:€|eur\b|euros?\b)?/gi;
    let m;
    while ((m = re.exec(ligne))) {
      const entier = m[1].replace(/[ .  ]/g, '');
      const v = Number(`${entier}.${m[2]}`);
      if (Number.isFinite(v) && v > 0 && v < 1e6) res.push(cent(v));
    }
    return res;
  }
  function lireFacture(texte) {
    const lignes = String(texte || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const plat2 = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const regles = [
      [/net\s*a\s*payer|total\s*a\s*payer|montant\s*a\s*payer/, 'net à payer'],
      [/total\s*t\.?\s*t\.?\s*c|montant\s*t\.?\s*t\.?\s*c|ttc/, 'total TTC'],
      [/^total\b|\btotal\b/, 'total'],
    ];
    for (const [re, source] of regles) {
      for (let i = lignes.length - 1; i >= 0; i--) {
        const l = plat2(lignes[i]);
        if (!re.test(l) || /\bht\b|h\.t|tva/.test(l) && !/ttc/.test(l)) continue;
        let m = montantsTexte(lignes[i]);
        if (!m.length && lignes[i + 1]) m = montantsTexte(lignes[i + 1]);
        if (m.length) return { montant: m[m.length - 1], source, ligne: lignes[i], fiable: source !== 'total' };
      }
    }
    const tous = lignes.flatMap(montantsTexte);
    if (tous.length) return { montant: Math.max(...tous), source: 'plus grand montant', ligne: '', fiable: false };
    return null;
  }
  // Date (JJ/MM/AAAA ou JJ-MM-AAAA ou JJ.MM.AA) la plus probable d'une facture.
  function dateFacture(texte) {
    const m = String(texte || '').match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/);
    if (!m) return null;
    let a = Number(m[3]); if (a < 100) a += 2000;
    const s = `${a}-${deux(Number(m[2]))}-${deux(Number(m[1]))}`;
    return estDate(s) ? s : null;
  }

  // ---------- Normalisation (tolère les anciennes versions et les données incomplètes) ----------
  const texte = (v, max = 400) => String(v ?? '').slice(0, max);
  const tab = (v) => (Array.isArray(v) ? v : []);
  function normaliserTache(t) {
    return {
      id: texte(t.id, 40), nom: texte(t.nom, 200) || 'Tâche',
      statut: STATUTS.includes(t.statut) ? t.statut : 'a-faire',
      duree: Math.min(365, Math.max(1, Math.round(Number(t.duree) || 1))),
      realisation: t.realisation === 'artisan' ? 'artisan' : 'moi',
      artisan: texte(t.artisan, 120),
      apres: t.apres ? texte(t.apres, 40) : null,
      avecPrecedente: !!t.avecPrecedente,
      pasAvant: estDate(t.pasAvant) ? t.pasAvant : null,
      commenceLe: estDate(t.commenceLe) ? t.commenceLe : null,
      faitLe: estDate(t.faitLe) ? t.faitLe : null,
      notes: texte(t.notes, 4000), video: texte(t.video, 500), lien: texte(t.lien, 500),
      photo: typeof t.photo === 'string' && t.photo.startsWith('data:image/') ? t.photo : null,
    };
  }
  function normaliserEtat(d, auj) {
    const s = d && typeof d === 'object' ? d : {};
    const p = s.projet || {};
    return {
      version: 1,
      tutorielVu: s.tutorielVu === true,
      projet: {
        nom: texte(p.nom, 120), vehicule: texte(p.vehicule, 120),
        debut: estDate(p.debut) ? p.debut : auj,
        jours: joursValides(p.jours).map(Boolean),
        imprevus: Math.min(50, Math.max(0, Number(p.imprevus ?? 10) || 0)),
        modele: texte(p.modele, 40),
      },
      etapes: tab(s.etapes).map((e) => ({
        id: texte(e.id, 40), code: texte(e.code, 40), nom: texte(e.nom, 120) || 'Étape',
        masquee: !!e.masquee, budget: montant(e.budget) ?? 0, notes: texte(e.notes, 4000),
        groupes: tab(e.groupes).map((gr) => ({ id: texte(gr.id, 40), nom: texte(gr.nom, 120), taches: tab(gr.taches).map(normaliserTache) })),
      })),
      devis: tab(s.devis).map((x) => ({
        id: texte(x.id, 40), etapeId: texte(x.etapeId, 40), artisan: texte(x.artisan, 120), objet: texte(x.objet, 300),
        ht: montant(x.ht) ?? 0, ttc: montant(x.ttc) ?? 0, date: estDate(x.date) ? x.date : null,
        retenu: !!x.retenu, assurance: x.assurance === true ? true : x.assurance === false ? false : null, notes: texte(x.notes, 2000),
      })),
      paiements: tab(s.paiements).map((x) => ({ id: texte(x.id, 40), devisId: texte(x.devisId, 40), date: estDate(x.date) ? x.date : auj, montant: montant(x.montant) ?? 0, note: texte(x.note, 300) })),
      achats: tab(s.achats).map((x) => ({
        id: texte(x.id, 40), etapeId: texte(x.etapeId, 40), tacheId: x.tacheId ? texte(x.tacheId, 40) : null,
        date: estDate(x.date) ? x.date : auj, fournisseur: texte(x.fournisseur, 120), libelle: texte(x.libelle, 200),
        ttc: montant(x.ttc) ?? 0, paye: x.paye !== false,
        justificatif: typeof x.justificatif === 'string' && x.justificatif.startsWith('data:image/') ? x.justificatif : null,
        lu: x.lu && typeof x.lu === 'object' ? { montant: montant(x.lu.montant), source: texte(x.lu.source, 40) } : null,
      })),
      imprevus: tab(s.imprevus).map((x) => ({ id: texte(x.id, 40), etapeId: texte(x.etapeId, 40), libelle: texte(x.libelle, 200), montant: montant(x.montant) ?? 0, date: estDate(x.date) ? x.date : auj })),
      courses: tab(s.courses).map((x) => ({ id: texte(x.id, 40), etapeId: texte(x.etapeId, 40), nom: texte(x.nom, 200), quantite: Math.max(1, Number(x.quantite) || 1), prix: montant(x.prix) ?? 0, achete: !!x.achete })),
      vasp: {
        pieces: Object.fromEntries(Object.entries((s.vasp && s.vasp.pieces) || {}).map(([k, v]) => [texte(k, 40), { obtenu: !!(v && v.obtenu), date: v && estDate(v.date) ? v.date : null, note: texte(v && v.note, 500) }])),
        etapes: Object.fromEntries(Object.entries((s.vasp && s.vasp.etapes) || {}).filter(([, v]) => v).map(([k]) => [texte(k, 40), true])),
        ignorees: tab(s.vasp && s.vasp.ignorees).map((x) => texte(x, 40)),
        organisme: ['qualigaz', 'veritas', ''].includes(s.vasp && s.vasp.organisme) ? s.vasp.organisme : '',
      },
    };
  }

  // Crée les étapes d'un projet à partir d'un modèle (base intégrée) ; uid() fournit les identifiants.
  function appliquerModele(modele, uid) {
    return modele.etapes.map((e) => ({
      id: uid(), code: e.code || '', nom: e.nom, masquee: false, budget: 0, notes: '',
      groupes: e.groupes.map((gr) => ({
        id: uid(), nom: gr.nom || '',
        taches: gr.taches.map((t) => normaliserTache({ id: uid(), nom: t.nom, duree: t.duree, avecPrecedente: !!t.avec, realisation: t.artisan ? 'artisan' : 'moi', video: t.video || '' })),
      })),
    }));
  }

  const plat = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const taille = (etat) => new TextEncoder().encode(JSON.stringify(etat)).length;

  g.VAN = {
    iso, versDate, ajout, ecart, estDate, dateFr, jourIndex, lundi,
    cent, somme, montant,
    STATUTS, tachesOrdonnees, trouverTache, tachesEtape, avancement, avancementEtape, avancementGlobal, deplacer,
    joursValides, prochainJour, finApres, joursChantier, planning, bornesEtape, semaine, dependanceValide,
    budgetEtape, budgetGlobal, courses,
    homologation, rappelsVasp,
    montantsTexte, lireFacture, dateFacture,
    normaliserTache, normaliserEtat, appliquerModele, plat, taille,
  };
})(typeof window !== 'undefined' ? window : globalThis);
