// Gestionnaire de projets complet QME · règles métier pures (aucun accès au DOM ni au stockage).
// Chargé tel quel par le navigateur (window.PJT) et par les tests Node (vm).
// Dates locales « AAAA-MM-JJ ». Chaque entité porte `maj` (horodatage en millisecondes) : il sert à fusionner,
// entité par entité, les modifications faites sur deux appareils (voir `fusionner`).
//
// Projet : { id, nom, couleur, etat, responsable (id de personne), debut, fin (date cible), description,
//            phases: [{ id, nom }], archive, ordre, creeLe, maj }.
// Tâche  : { id, projet, phase, parent ('' ou id d'une tâche de premier niveau), titre, statut, responsable,
//            debut, echeance, charge (heures estimées), priorite, etiquettes: [], checklist: [{ id, texte, fait }],
//            note, jalon, faitLe, ordre, creeLe, maj }.
// Personne : { id, nom, role, couleur, capacite (h / semaine), cout (€ / h, facultatif), maj }.
(function (racine) {
  'use strict';

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const versDate = (s) => { const [a, m, j] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, j); };
  const ajout = (s, n) => { const d = versDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const ecart = (a, b) => Math.round((versDate(b) - versDate(a)) / 86400000);
  const nouvelId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const texte = (v, max = 200) => String(v ?? '').trim().slice(0, max);
  const estDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(versDate(s).getTime());
  const date = (s) => (estDate(s) ? String(s) : '');
  const cleNom = (s) => String(s ?? '').trim().toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const nombre = (v, min = 0, max = 1e7) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && String(v ?? '').trim() !== '' ? Math.min(max, Math.max(min, n)) : null; };
  const lundi = (s) => { const d = versDate(s); const j = (d.getDay() + 6) % 7; return ajout(s, -j); };

  // ---------- Listes réglables ----------
  function ajouterNom(liste, nom) {
    const n = texte(nom, 40);
    if (!n || liste.some((x) => cleNom(x) === cleNom(n))) return false;
    liste.push(n);
    return true;
  }
  function deplacer(liste, i, sens) {
    const j = i + sens;
    if (i < 0 || j < 0 || i >= liste.length || j >= liste.length) return false;
    [liste[i], liste[j]] = [liste[j], liste[i]];
    return true;
  }

  // ---------- Statuts ----------
  const statutDe = (etat, t) => etat.statuts.find((s) => s.id === t.statut) || etat.statuts[0];
  const estClose = (etat, t) => !!statutDe(etat, t)?.clos;
  const statutClos = (etat) => (etat.statuts.find((s) => s.clos) || etat.statuts[etat.statuts.length - 1]).id;
  const statutOuvert = (etat) => (etat.statuts.find((s) => !s.clos) || etat.statuts[0]).id;

  // Change le statut d'une tâche ; la date de fin suit (posée à la clôture, effacée à la réouverture).
  function changerStatut(etat, t, statutId, auj, maj = Date.now()) {
    if (!etat.statuts.some((s) => s.id === statutId)) return false;
    const avant = estClose(etat, t);
    t.statut = statutId;
    const apres = estClose(etat, t);
    if (apres && !avant) t.faitLe = auj;
    if (!apres) t.faitLe = '';
    t.maj = maj;
    return true;
  }
  const terminer = (etat, t, auj, maj) => changerStatut(etat, t, statutClos(etat), auj, maj);
  const rouvrir = (etat, t, auj, maj) => changerStatut(etat, t, statutOuvert(etat), auj, maj);

  // Décale une tâche de n jours (début et échéance ensemble). Sans date, l'échéance part d'aujourd'hui.
  function decaler(t, n, auj, maj = Date.now()) {
    if (!t.debut && !t.echeance) t.echeance = ajout(auj, n);
    else {
      if (t.debut) t.debut = ajout(t.debut, n);
      if (t.echeance) t.echeance = ajout(t.echeance, n);
    }
    t.maj = maj;
  }

  // ---------- Échéances ----------
  // 'retard' (échéance passée), 'aujourdhui', 'bientot' (dans les 3 jours), 'ok', '' (pas d'échéance ou close).
  function etatEcheance(etat, t, auj) {
    if (!t.echeance || estClose(etat, t)) return '';
    const n = ecart(auj, t.echeance);
    if (n < 0) return 'retard';
    if (n === 0) return 'aujourdhui';
    if (n <= 3) return 'bientot';
    return 'ok';
  }

  // ---------- Relations ----------
  const sousTaches = (etat, id) => etat.taches.filter((t) => t.parent === id).sort(parOrdre);
  const aDesSousTaches = (etat, id) => etat.taches.some((t) => t.parent === id);
  const tachesDuProjet = (etat, pid) => etat.taches.filter((t) => t.projet === pid);
  const parOrdre = (a, b) => (a.ordre - b.ordre) || String(a.creeLe).localeCompare(String(b.creeLe));
  const projetsActifs = (etat) => etat.projets.filter((p) => !p.archive).sort(parOrdre);

  // Avancement d'une tâche : 1 si close ; sinon part des sous-tâches closes ; sinon part de la check-list cochée.
  function avancementTache(etat, t) {
    if (estClose(etat, t)) return 1;
    const st = sousTaches(etat, t.id);
    if (st.length) return st.filter((x) => estClose(etat, x)).length / st.length;
    if (t.checklist.length) return t.checklist.filter((c) => c.fait).length / t.checklist.length;
    return 0;
  }

  // Avancement d'un projet : sur les tâches « feuilles » (sans sous-tâches), pondérées par leur charge estimée
  // (1 h si la charge n'est pas renseignée), les jalons exclus.
  function avancementProjet(etat, pid) {
    let fait = 0, total = 0;
    for (const t of tachesDuProjet(etat, pid)) {
      if (t.jalon || aDesSousTaches(etat, t.id)) continue;
      const poids = t.charge > 0 ? t.charge : 1;
      total += poids;
      fait += poids * avancementTache(etat, t);
    }
    return total ? fait / total : 0;
  }

  // Résumé d'un projet pour la carte du portefeuille.
  function resumeProjet(etat, pid, auj) {
    const ts = tachesDuProjet(etat, pid).filter((t) => !aDesSousTaches(etat, t.id));
    const ouvertes = ts.filter((t) => !estClose(etat, t));
    const retard = ouvertes.filter((t) => etatEcheance(etat, t, auj) === 'retard');
    const avenir = ouvertes.filter((t) => t.echeance && t.echeance >= auj).sort((a, b) => a.echeance.localeCompare(b.echeance));
    const jalons = ts.filter((t) => t.jalon && !estClose(etat, t) && t.echeance).sort((a, b) => a.echeance.localeCompare(b.echeance));
    const fins = ts.map((t) => t.echeance).filter(Boolean).sort();
    return {
      total: ts.length, faites: ts.length - ouvertes.length, ouvertes: ouvertes.length, retard: retard.length,
      ratio: avancementProjet(etat, pid), prochaine: avenir[0] || null, prochainJalon: jalons[0] || null,
      finPrevue: fins.length ? fins[fins.length - 1] : '',
    };
  }

  // Santé d'un projet : 'retard' si une tâche est en retard ou si la fin prévue dépasse la date cible,
  // 'vigilance' si une échéance tombe dans les 3 jours, sinon 'ok'.
  function santeProjet(etat, p, auj) {
    const r = resumeProjet(etat, p.id, auj);
    if (r.retard || (p.fin && r.finPrevue && r.finPrevue > p.fin)) return 'retard';
    if (tachesDuProjet(etat, p.id).some((t) => etatEcheance(etat, t, auj) === 'bientot' || etatEcheance(etat, t, auj) === 'aujourdhui')) return 'vigilance';
    return 'ok';
  }

  // ---------- Filtres et vues ----------
  // filtres : { projet: 'tous' | id, personne: '' | id | 'personne' (sans responsable), statut, priorite, etiquette,
  //             echeance: '' | 'retard' | 'semaine', masquerClos }
  function tachesFiltrees(etat, f, auj) {
    const archives = new Set(etat.projets.filter((p) => p.archive).map((p) => p.id));
    const fin = ajout(auj, 7);
    return etat.taches.filter((t) => {
      if (archives.has(t.projet)) return false;
      if (f.projet && f.projet !== 'tous' && t.projet !== f.projet) return false;
      if (f.personne === 'personne' && t.responsable) return false;
      if (f.personne && f.personne !== 'personne' && t.responsable !== f.personne) return false;
      if (f.statut && t.statut !== f.statut) return false;
      if (f.priorite && t.priorite !== f.priorite) return false;
      if (f.etiquette && !t.etiquettes.includes(f.etiquette)) return false;
      if (f.masquerClos && estClose(etat, t)) return false;
      if (f.echeance === 'retard' && etatEcheance(etat, t, auj) !== 'retard') return false;
      if (f.echeance === 'semaine' && !(t.echeance && t.echeance <= fin && !estClose(etat, t))) return false;
      return true;
    });
  }

  // « Mes tâches » : tâches ouvertes (feuilles, projets non archivés) d'une personne (ou de tous), en 4 groupes :
  // retard (échéance passée), aujourdhui (échéance aujourd'hui), semaine (échéance dans les 7 jours), enCours
  // (commencée — début passé ou 2e statut — avec une échéance plus lointaine ou sans échéance).
  function mesTaches(etat, personne, auj) {
    const fin = ajout(auj, 7);
    const archives = new Set(etat.projets.filter((p) => p.archive).map((p) => p.id));
    const groupes = { retard: [], aujourdhui: [], semaine: [], enCours: [] };
    const rangPrio = (t) => -(etat.priorites?.find?.((p) => p.id === t.priorite)?.rang ?? 1);
    for (const t of etat.taches) {
      if (archives.has(t.projet) || estClose(etat, t) || aDesSousTaches(etat, t.id)) continue;
      if (personne && t.responsable !== personne) continue;
      const e = etatEcheance(etat, t, auj);
      if (e === 'retard') groupes.retard.push(t);
      else if (e === 'aujourdhui') groupes.aujourdhui.push(t);
      else if (t.echeance && t.echeance <= fin) groupes.semaine.push(t);
      else if ((t.debut && t.debut <= auj) || t.statut === etat.statuts[1]?.id) groupes.enCours.push(t);
    }
    const tri = (a, b) => rangPrio(a) - rangPrio(b) || String(a.echeance || '9').localeCompare(String(b.echeance || '9'));
    Object.values(groupes).forEach((g) => g.sort(tri));
    return groupes;
  }

  // ---------- Kanban ----------
  function colonnesKanban(etat, taches) {
    return etat.statuts.map((s) => ({ statut: s, taches: taches.filter((t) => t.statut === s.id).sort(parOrdre) }));
  }
  // Place la tâche dans la colonne `statutId`, avant la tâche `avantId` (ou en fin de colonne).
  function deplacerKanban(etat, tacheId, statutId, avantId, auj, maj = Date.now()) {
    const t = etat.taches.find((x) => x.id === tacheId);
    if (!t || !etat.statuts.some((s) => s.id === statutId)) return false;
    if (t.statut !== statutId) changerStatut(etat, t, statutId, auj, maj);
    const col = etat.taches.filter((x) => x.statut === statutId && x.id !== t.id).sort(parOrdre);
    const i = avantId ? col.findIndex((x) => x.id === avantId) : -1;
    col.splice(i < 0 ? col.length : i, 0, t);
    col.forEach((x, k) => { if (x.ordre !== k) { x.ordre = k; x.maj = maj; } });
    return true;
  }

  // ---------- Recherche ----------
  // Cherche dans les projets (nom, description), les tâches (titre, note, check-list, étiquettes) et les personnes.
  // Les projets archivés sont trouvés aussi (marqués). Résultats : titre commençant par la saisie d'abord.
  function rechercher(etat, q, max = 30) {
    const c = cleNom(q);
    if (c.length < 2) return [];
    const res = [];
    const note = (titre, autres) => { const k = cleNom(titre); if (k.startsWith(c)) return 3; if (k.includes(c)) return 2; return autres.some((x) => cleNom(x).includes(c)) ? 1 : 0; };
    for (const p of etat.projets) { const s = note(p.nom, [p.description]); if (s) res.push({ type: 'projet', id: p.id, titre: p.nom, archive: p.archive, score: s + 0.5 }); }
    for (const t of etat.taches) { const s = note(t.titre, [t.note, ...t.etiquettes, ...t.checklist.map((x) => x.texte)]); if (s) res.push({ type: 'tache', id: t.id, titre: t.titre, projet: t.projet, score: s }); }
    for (const p of etat.personnes) { const s = note(p.nom, [p.role]); if (s) res.push({ type: 'personne', id: p.id, titre: p.nom, score: s + 0.2 }); }
    return res.sort((a, b) => b.score - a.score || a.titre.localeCompare(b.titre, 'fr')).slice(0, max);
  }

  // ---------- Suppressions (pierres tombales pour la fusion) ----------
  function marquerSupprime(etat, id, maj = Date.now()) { etat.supprimes[id] = maj; }
  function supprimerTache(etat, id, maj = Date.now()) {
    const ids = new Set([id, ...etat.taches.filter((t) => t.parent === id).map((t) => t.id)]);
    etat.taches = etat.taches.filter((t) => !ids.has(t.id));
    ids.forEach((x) => marquerSupprime(etat, x, maj));
    return ids.size;
  }
  function supprimerProjet(etat, pid, maj = Date.now()) {
    const ids = etat.taches.filter((t) => t.projet === pid).map((t) => t.id);
    etat.taches = etat.taches.filter((t) => t.projet !== pid);
    etat.projets = etat.projets.filter((p) => p.id !== pid);
    [pid, ...ids].forEach((x) => marquerSupprime(etat, x, maj));
    return ids.length;
  }
  function supprimerPersonne(etat, id, maj = Date.now()) {
    etat.personnes = etat.personnes.filter((p) => p.id !== id);
    etat.taches.forEach((t) => { if (t.responsable === id) { t.responsable = ''; t.maj = maj; } });
    etat.projets.forEach((p) => { if (p.responsable === id) { p.responsable = ''; p.maj = maj; } });
    marquerSupprime(etat, id, maj);
  }

  // Sous-tâche : un seul niveau. Une sous-tâche hérite du projet, de la phase et du responsable du parent.
  function nouvelleTache(etat, champs, auj, maj = Date.now()) {
    const parent = champs.parent ? etat.taches.find((t) => t.id === champs.parent && !t.parent) : null;
    const t = normaliserTache({
      statut: statutOuvert(etat), priorite: 'normale', ...champs,
      parent: parent ? parent.id : '', projet: parent ? parent.projet : champs.projet,
      phase: parent ? parent.phase : champs.phase, responsable: champs.responsable ?? parent?.responsable ?? '',
      creeLe: auj, id: nouvelId(), maj,
    }, etat);
    const freres = etat.taches.filter((x) => x.statut === t.statut);
    t.ordre = freres.length ? Math.max(...freres.map((x) => x.ordre)) + 1 : 0;
    etat.taches.push(t);
    return t;
  }

  // ---------- Fusion de deux versions (conflit entre appareils) ----------
  // Entité par entité : la plus récemment modifiée (`maj`) l'emporte ; une suppression plus récente que la
  // dernière modification l'emporte aussi. Réglages (statuts, étiquettes, prénom) : la version la plus récente.
  const COLLECTIONS = ['projets', 'taches', 'personnes'];
  function fusionner(local, serveur) {
    const supprimes = { ...serveur.supprimes };
    for (const [id, m] of Object.entries(local.supprimes || {})) supprimes[id] = Math.max(m, supprimes[id] || 0);
    const r = { ...serveur, supprimes };
    for (const c of COLLECTIONS) {
      const parId = new Map();
      for (const x of serveur[c] || []) parId.set(x.id, x);
      for (const x of local[c] || []) { const y = parId.get(x.id); if (!y || (x.maj || 0) > (y.maj || 0)) parId.set(x.id, x); }
      r[c] = [...parId.values()].filter((x) => !(supprimes[x.id] >= (x.maj || 0)));
    }
    const plusRecent = (local.majReglages || 0) > (serveur.majReglages || 0) ? local : serveur;
    for (const k of ['statuts', 'etiquettes', 'prenom', 'majReglages']) r[k] = plusRecent[k];
    r.tutorielVu = !!(local.tutorielVu || serveur.tutorielVu);
    // Tâches orphelines (projet supprimé d'un côté) : retirées.
    const projets = new Set(r.projets.map((p) => p.id));
    r.taches = r.taches.filter((t) => projets.has(t.projet));
    const parents = new Set(r.taches.map((t) => t.id));
    r.taches.forEach((t) => { if (t.parent && !parents.has(t.parent)) t.parent = ''; });
    return r;
  }

  // Les pierres tombales de plus de 120 jours sont oubliées (l'autre appareil s'est synchronisé depuis).
  function purgerSupprimes(etat, maintenant = Date.now()) {
    const limite = maintenant - 120 * 86400000;
    for (const [id, m] of Object.entries(etat.supprimes)) if (m < limite) delete etat.supprimes[id];
  }

  // ---------- Normalisation (tolérante aux anciennes versions et aux imports) ----------
  const ETATS = ['preparation', 'actif', 'pause', 'termine'];
  const PRIOS = ['basse', 'normale', 'haute', 'urgente'];
  function normaliserProjet(p, i = 0, couleurs = []) {
    const ids = couleurs.map((c) => c.id);
    return {
      id: texte(p.id, 40) || nouvelId(),
      nom: texte(p.nom, 80) || 'Projet sans nom',
      couleur: ids.includes(p.couleur) ? p.couleur : (ids[i % Math.max(ids.length, 1)] || 'bleu'),
      etat: ETATS.includes(p.etat) ? p.etat : 'actif',
      responsable: texte(p.responsable, 40),
      debut: date(p.debut), fin: date(p.fin),
      description: texte(p.description, 2000),
      phases: (Array.isArray(p.phases) ? p.phases : []).map((ph) => ({ id: texte(ph?.id, 40) || nouvelId(), nom: texte(ph?.nom, 60) || 'Phase' })).slice(0, 40),
      archive: !!p.archive,
      ordre: Number.isFinite(p.ordre) ? p.ordre : i,
      creeLe: date(p.creeLe),
      maj: Number.isFinite(p.maj) ? p.maj : 0,
    };
  }
  function normaliserTache(t, etat) {
    const statuts = etat?.statuts || [];
    const debut = date(t.debut);
    let echeance = date(t.echeance);
    if (debut && echeance && echeance < debut) echeance = debut;
    return {
      id: texte(t.id, 40) || nouvelId(),
      projet: texte(t.projet, 40),
      phase: texte(t.phase, 40),
      parent: texte(t.parent, 40),
      titre: texte(t.titre, 160) || 'Tâche sans titre',
      statut: statuts.some((s) => s.id === t.statut) ? t.statut : (statuts[0]?.id || 'a-faire'),
      responsable: texte(t.responsable, 40),
      debut, echeance,
      charge: nombre(t.charge, 0, 10000),
      priorite: PRIOS.includes(t.priorite) ? t.priorite : 'normale',
      etiquettes: (Array.isArray(t.etiquettes) ? t.etiquettes : []).map((x) => texte(x, 40)).filter(Boolean).slice(0, 12),
      checklist: (Array.isArray(t.checklist) ? t.checklist : []).map((c) => ({ id: texte(c?.id, 40) || nouvelId(), texte: texte(c?.texte, 200), fait: !!c?.fait })).filter((c) => c.texte).slice(0, 60),
      note: texte(t.note, 4000),
      jalon: !!t.jalon,
      faitLe: date(t.faitLe),
      ordre: Number.isFinite(t.ordre) ? t.ordre : 0,
      creeLe: date(t.creeLe),
      maj: Number.isFinite(t.maj) ? t.maj : 0,
    };
  }
  function normaliserPersonne(p, i = 0, couleurs = [], capacite = 35) {
    const ids = couleurs.map((c) => c.id);
    return {
      id: texte(p.id, 40) || nouvelId(),
      nom: texte(p.nom, 60) || 'Sans nom',
      role: texte(p.role, 60),
      couleur: ids.includes(p.couleur) ? p.couleur : (ids[i % Math.max(ids.length, 1)] || 'bleu'),
      capacite: nombre(p.capacite, 0, 80) ?? capacite,
      cout: nombre(p.cout, 0, 10000),
      maj: Number.isFinite(p.maj) ? p.maj : 0,
    };
  }

  function normaliserEtat(d, auj, B) {
    const src = d && typeof d === 'object' ? d : {};
    const ids = new Set();
    const statuts = (Array.isArray(src.statuts) && src.statuts.length ? src.statuts : B.statuts).map((s, i) => {
      let id = texte(s?.id, 40) || nouvelId();
      while (ids.has(id)) id = nouvelId();
      ids.add(id);
      return { id, nom: texte(s?.nom, 40) || `Statut ${i + 1}`, couleur: B.couleurs.some((c) => c.id === s?.couleur) ? s.couleur : B.couleurs[i % B.couleurs.length].id, clos: !!s?.clos };
    });
    if (!statuts.some((s) => s.clos)) statuts[statuts.length - 1].clos = true;
    const e = {
      version: 1,
      prenom: texte(src.prenom, 40),
      tutorielVu: !!src.tutorielVu,
      statuts,
      priorites: B.priorites,
      etiquettes: Array.isArray(src.etiquettes) ? src.etiquettes.map((x) => texte(x, 40)).filter(Boolean).slice(0, 60) : [...B.etiquettes],
      majReglages: Number.isFinite(src.majReglages) ? src.majReglages : 0,
      supprimes: src.supprimes && typeof src.supprimes === 'object' ? Object.fromEntries(Object.entries(src.supprimes).filter(([, v]) => Number.isFinite(v))) : {},
      projets: [], taches: [], personnes: [],
    };
    if (src.majLe) e.majLe = src.majLe;
    e.personnes = (Array.isArray(src.personnes) ? src.personnes : []).map((p, i) => normaliserPersonne(p || {}, i, B.couleurs, B.capaciteDefaut));
    e.projets = (Array.isArray(src.projets) ? src.projets : []).map((p, i) => normaliserProjet(p || {}, i, B.couleurs));
    const projets = new Set(e.projets.map((p) => p.id));
    const personnes = new Set(e.personnes.map((p) => p.id));
    e.taches = (Array.isArray(src.taches) ? src.taches : []).map((t) => normaliserTache(t || {}, e)).filter((t) => projets.has(t.projet));
    // Cohérence : responsable connu, phase du projet, parent de premier niveau dans le même projet.
    const parId = new Map(e.taches.map((t) => [t.id, t]));
    for (const t of e.taches) {
      if (t.responsable && !personnes.has(t.responsable)) t.responsable = '';
      const p = e.projets.find((x) => x.id === t.projet);
      if (t.phase && !p.phases.some((ph) => ph.id === t.phase)) t.phase = '';
      const par = parId.get(t.parent);
      if (t.parent && (!par || par.parent || par.projet !== t.projet || par.id === t.id)) t.parent = '';
      if (estClose(e, t) && !t.faitLe) t.faitLe = t.echeance && t.echeance <= auj ? t.echeance : auj;
      if (!estClose(e, t)) t.faitLe = '';
    }
    e.projets.forEach((p) => { if (p.responsable && !personnes.has(p.responsable)) p.responsable = ''; });
    return e;
  }

  // ---------- Export CSV ----------
  function versCsv(etat) {
    const champ = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const nomP = (id) => etat.projets.find((p) => p.id === id)?.nom || '';
    const nomPers = (id) => etat.personnes.find((p) => p.id === id)?.nom || '';
    const tete = ['Projet', 'Phase', 'Tâche', 'Sous-tâche de', 'Statut', 'Responsable', 'Début', 'Échéance', 'Charge (h)', 'Priorité', 'Jalon', 'Étiquettes', 'Terminée le', 'Note'];
    const lignes = etat.taches.slice().sort((a, b) => nomP(a.projet).localeCompare(nomP(b.projet), 'fr') || parOrdre(a, b)).map((t) => {
      const p = etat.projets.find((x) => x.id === t.projet);
      return [nomP(t.projet), p?.phases.find((ph) => ph.id === t.phase)?.nom || '', t.titre, etat.taches.find((x) => x.id === t.parent)?.titre || '', statutDe(etat, t)?.nom, nomPers(t.responsable), t.debut, t.echeance, t.charge ?? '', etat.priorites.find((x) => x.id === t.priorite)?.nom || '', t.jalon ? 'oui' : '', t.etiquettes.join(', '), t.faitLe, t.note];
    });
    return [tete, ...lignes].map((l) => l.map(champ).join(';')).join('\n');
  }

  racine.PJT = {
    iso, versDate, ajout, ecart, lundi, nouvelId, cleNom, nombre,
    ajouterNom, deplacer,
    statutDe, estClose, statutClos, statutOuvert, changerStatut, terminer, rouvrir, decaler,
    etatEcheance, sousTaches, aDesSousTaches, tachesDuProjet, projetsActifs, parOrdre,
    avancementTache, avancementProjet, resumeProjet, santeProjet,
    tachesFiltrees, mesTaches, colonnesKanban, deplacerKanban, rechercher,
    supprimerTache, supprimerProjet, supprimerPersonne, nouvelleTache,
    fusionner, purgerSupprimes,
    normaliserProjet, normaliserTache, normaliserPersonne, normaliserEtat, versCsv,
  };
})(typeof window !== 'undefined' ? window : globalThis);
