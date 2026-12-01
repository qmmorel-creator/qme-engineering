// Gestionnaire de projets complet QME · règles métier pures (aucun accès au DOM ni au stockage).
// Chargé tel quel par le navigateur (window.PJT) et par les tests Node (vm).
// Dates locales « AAAA-MM-JJ ». Chaque entité porte `maj` (horodatage en millisecondes) : il sert à fusionner,
// entité par entité, les modifications faites sur deux appareils (voir `fusionner`).
//
// Projet : { id, nom, couleur, etat, responsable (id de personne), debut, fin (date cible), description,
//            phases: [{ id, nom }], lots: [{ id, nom, responsable, couleur }],
//            membres: [{ personne, role, rattache (id de personne), lot }], budget (enveloppe € HT ou null),
//            moInterne (compter la main-d'œuvre interne au budget), archive, ordre, creeLe, maj }.
// Tâche  : { id, projet, phase, parent ('' ou id d'une tâche de premier niveau), titre, statut, responsable,
//            debut, echeance, charge (heures estimées), priorite, etiquettes: [], checklist: [{ id, texte, fait }],
//            note, jalon, faitLe, lot, ordre, creeLe, maj }.
// Personne : { id, nom, role, couleur, capacite (h / semaine), cout (€ / h, facultatif), manager (rattachement
//              hiérarchique dans l'organisation), equipe (id d'équipe), maj }.
// Équipe (organisation) : { id, nom, responsable, couleur, maj }.
// Poste budgétaire : { id, projet, nom, categorie, phase, lot, prevu (€ HT), note, ordre, maj }.
// Dépense : { id, projet, poste ('' = hors poste), libelle, fournisseur, montant (€ HT), statut ('engagee' : commande
//             ou devis signé ; 'facturee' : facture reçue ; 'payee'), date (engagement), dateFacture, numero, note, maj }.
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
    etat.taches.forEach((t) => { if (t.dependances?.some((d) => ids.has(d.id))) { t.dependances = t.dependances.filter((d) => !ids.has(d.id)); t.maj = maj; } });
    ids.forEach((x) => marquerSupprime(etat, x, maj));
    return ids.size;
  }
  function supprimerProjet(etat, pid, maj = Date.now()) {
    const ids = etat.taches.filter((t) => t.projet === pid).map((t) => t.id);
    etat.taches = etat.taches.filter((t) => t.projet !== pid);
    etat.projets = etat.projets.filter((p) => p.id !== pid);
    const budget = [...etat.postes, ...etat.depenses].filter((x) => x.projet === pid).map((x) => x.id);
    etat.postes = etat.postes.filter((x) => x.projet !== pid);
    etat.depenses = etat.depenses.filter((x) => x.projet !== pid);
    const suivi = [...(etat.risques || []), ...(etat.reunions || [])].filter((x) => x.projet === pid).map((x) => x.id);
    etat.risques = (etat.risques || []).filter((x) => x.projet !== pid);
    etat.reunions = (etat.reunions || []).filter((x) => x.projet !== pid);
    budget.push(...suivi);
    [pid, ...ids, ...budget].forEach((x) => marquerSupprime(etat, x, maj));
    return ids.length;
  }
  function supprimerPersonne(etat, id, maj = Date.now()) {
    etat.personnes = etat.personnes.filter((p) => p.id !== id);
    etat.taches.forEach((t) => { if (t.responsable === id) { t.responsable = ''; t.maj = maj; } });
    etat.projets.forEach((p) => {
      let m = false;
      if (p.responsable === id) { p.responsable = ''; m = true; }
      const n = p.membres.length;
      p.membres = p.membres.filter((x) => x.personne !== id);
      p.membres.forEach((x) => { if (x.rattache === id) { x.rattache = ''; m = true; } });
      p.lots.forEach((l) => { if (l.responsable === id) { l.responsable = ''; m = true; } });
      if (m || n !== p.membres.length) p.maj = maj;
    });
    etat.personnes.forEach((p) => { if (p.manager === id) { p.manager = ''; p.maj = maj; } });
    (etat.risques || []).forEach((r) => { if (r.responsable === id) { r.responsable = ''; r.maj = maj; } });
    (etat.reunions || []).forEach((r) => { const n = r.participants.length; r.participants = r.participants.filter((x) => x !== id); let m = n !== r.participants.length; r.actions.forEach((a) => { if (a.responsable === id) { a.responsable = ''; m = true; } }); if (m) r.maj = maj; });
    etat.equipes.forEach((q) => { if (q.responsable === id) { q.responsable = ''; q.maj = maj; } });
    marquerSupprime(etat, id, maj);
  }

  // Sous-tâche : un seul niveau. Une sous-tâche hérite du projet, de la phase et du responsable du parent.
  function nouvelleTache(etat, champs, auj, maj = Date.now()) {
    const parent = champs.parent ? etat.taches.find((t) => t.id === champs.parent && !t.parent) : null;
    const t = normaliserTache({
      statut: statutOuvert(etat), priorite: 'normale', ...champs,
      parent: parent ? parent.id : '', projet: parent ? parent.projet : champs.projet,
      phase: parent ? parent.phase : champs.phase, lot: parent ? parent.lot : champs.lot, responsable: champs.responsable ?? parent?.responsable ?? '',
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
  const COLLECTIONS = ['projets', 'taches', 'personnes', 'equipes', 'postes', 'depenses', 'risques', 'reunions'];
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
    for (const k of ['statuts', 'etiquettes', 'categoriesBudget', 'seuilBudget', 'prenom', 'majReglages']) r[k] = plusRecent[k];
    r.tutorielVu = !!(local.tutorielVu || serveur.tutorielVu);
    // Tâches orphelines (projet supprimé d'un côté) : retirées.
    const projets = new Set(r.projets.map((p) => p.id));
    r.taches = r.taches.filter((t) => projets.has(t.projet));
    r.postes = (r.postes || []).filter((x) => projets.has(x.projet));
    r.depenses = (r.depenses || []).filter((x) => projets.has(x.projet));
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
  // Dépendances (lot 3) : liens portés par la tâche qui suit ; FD fin → début, DD, FF, DF ; décalage en jours.
  const TYPES_LIEN = ['FD', 'DD', 'FF', 'DF'];
  function lireDependances(l) {
    const vus = new Set();
    return (Array.isArray(l) ? l : []).map((d) => ({ id: texte(d?.id, 40), type: TYPES_LIEN.includes(d?.type) ? d.type : 'FD', decalage: Math.max(-365, Math.min(365, Math.round(Number(d?.decalage) || 0))) }))
      .filter((d) => d.id && !vus.has(d.id) && vus.add(d.id)).slice(0, 30);
  }
  // Ligne de base : dates de chaque tâche au moment où elle a été posée.
  function lireLigneBase(b) {
    if (!b || typeof b !== 'object' || !b.taches || typeof b.taches !== 'object') return null;
    const taches = {};
    for (const [id, v] of Object.entries(b.taches).slice(0, 2000)) if (Array.isArray(v) && (date(v[0]) || date(v[1]))) taches[texte(id, 40)] = [date(v[0]), date(v[1])];
    return { le: date(b.le), taches };
  }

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
      lots: (Array.isArray(p.lots) ? p.lots : []).map((l, k) => ({ id: texte(l?.id, 40) || nouvelId(), nom: texte(l?.nom, 60) || 'Lot', responsable: texte(l?.responsable, 40), couleur: ids.includes(l?.couleur) ? l.couleur : (ids[(k + 1) % Math.max(ids.length, 1)] || 'bleu') })).slice(0, 40),
      membres: (Array.isArray(p.membres) ? p.membres : []).map((m) => ({ personne: texte(m?.personne, 40), role: texte(m?.role, 60), rattache: texte(m?.rattache, 40), lot: texte(m?.lot, 40) })).filter((m, k, a) => m.personne && a.findIndex((x) => x.personne === m.personne) === k).slice(0, 200),
      budget: nombre(p.budget, 0, 1e9),
      moInterne: !!p.moInterne,
      ouvres: p.ouvres !== false,
      recalageAuto: p.recalageAuto !== false,
      ligneBase: lireLigneBase(p.ligneBase),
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
      lot: texte(t.lot, 40),
      dependances: lireDependances(t.dependances),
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
      manager: texte(p.manager, 40),
      equipe: texte(p.equipe, 40),
      absences: (Array.isArray(p.absences) ? p.absences : []).map((a) => { const d = date(a?.debut), f = date(a?.fin); return { debut: d || f, fin: (f && f >= (d || f) ? f : d || f), motif: texte(a?.motif, 60) }; }).filter((a) => a.debut).slice(0, 60),
      maj: Number.isFinite(p.maj) ? p.maj : 0,
    };
  }
  function normaliserEquipe(q, i = 0, couleurs = []) {
    const ids = couleurs.map((c) => c.id);
    return { id: texte(q.id, 40) || nouvelId(), nom: texte(q.nom, 60) || 'Équipe', responsable: texte(q.responsable, 40), couleur: ids.includes(q.couleur) ? q.couleur : (ids[i % Math.max(ids.length, 1)] || 'bleu'), maj: Number.isFinite(q.maj) ? q.maj : 0 };
  }
  function normaliserPoste(x, i = 0) {
    return { id: texte(x.id, 40) || nouvelId(), projet: texte(x.projet, 40), nom: texte(x.nom, 80) || 'Poste', categorie: texte(x.categorie, 40), phase: texte(x.phase, 40), lot: texte(x.lot, 40), prevu: nombre(x.prevu, 0, 1e9) ?? 0, note: texte(x.note, 1000), ordre: Number.isFinite(x.ordre) ? x.ordre : i, maj: Number.isFinite(x.maj) ? x.maj : 0 };
  }
  const STATUTS_DEPENSE = ['engagee', 'facturee', 'payee'];
  function normaliserDepense(x) {
    const d = date(x.date);
    return { id: texte(x.id, 40) || nouvelId(), projet: texte(x.projet, 40), poste: texte(x.poste, 40), libelle: texte(x.libelle, 120) || 'Dépense', fournisseur: texte(x.fournisseur, 80), montant: nombre(x.montant, 0, 1e9) ?? 0, statut: STATUTS_DEPENSE.includes(x.statut) ? x.statut : 'engagee', date: d, dateFacture: date(x.dateFacture), numero: texte(x.numero, 40), note: texte(x.note, 1000), maj: Number.isFinite(x.maj) ? x.maj : 0 };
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
      categoriesBudget: Array.isArray(src.categoriesBudget) ? src.categoriesBudget.map((x) => texte(x, 40)).filter(Boolean).slice(0, 40) : [...(B.categoriesBudget || [])],
      seuilBudget: nombre(src.seuilBudget, 50, 100) ?? 90,
      projets: [], taches: [], personnes: [], equipes: [], postes: [], depenses: [], risques: [], reunions: [],
    };
    if (src.majLe) e.majLe = src.majLe;
    e.personnes = (Array.isArray(src.personnes) ? src.personnes : []).map((p, i) => normaliserPersonne(p || {}, i, B.couleurs, B.capaciteDefaut));
    e.projets = (Array.isArray(src.projets) ? src.projets : []).map((p, i) => normaliserProjet(p || {}, i, B.couleurs));
    const projets = new Set(e.projets.map((p) => p.id));
    const personnes = new Set(e.personnes.map((p) => p.id));
    e.equipes = (Array.isArray(src.equipes) ? src.equipes : []).map((q, i) => normaliserEquipe(q || {}, i, B.couleurs));
    e.taches = (Array.isArray(src.taches) ? src.taches : []).map((t) => normaliserTache(t || {}, e)).filter((t) => projets.has(t.projet));
    e.postes = (Array.isArray(src.postes) ? src.postes : []).map((x, i) => normaliserPoste(x || {}, i)).filter((x) => projets.has(x.projet));
    e.depenses = (Array.isArray(src.depenses) ? src.depenses : []).map((x) => normaliserDepense(x || {})).filter((x) => projets.has(x.projet));
    e.risques = (Array.isArray(src.risques) ? src.risques : []).map((x) => normaliserRisque(x || {})).filter((x) => projets.has(x.projet));
    e.reunions = (Array.isArray(src.reunions) ? src.reunions : []).map((x) => normaliserReunion(x || {})).filter((x) => projets.has(x.projet));
    const tachesIds = new Set(e.taches.map((t) => t.id));
    e.risques.forEach((x) => { if (x.responsable && !personnes.has(x.responsable)) x.responsable = ''; x.actions.forEach((a) => { if (a.tache && !tachesIds.has(a.tache)) a.tache = ''; }); });
    e.reunions.forEach((x) => { x.participants = x.participants.filter((id) => personnes.has(id)); x.actions.forEach((a) => { if (a.responsable && !personnes.has(a.responsable)) a.responsable = ''; if (a.tache && !tachesIds.has(a.tache)) a.tache = ''; }); });
    // Cohérence : responsable connu, phase du projet, parent de premier niveau dans le même projet.
    const parId = new Map(e.taches.map((t) => [t.id, t]));
    for (const t of e.taches) {
      if (t.responsable && !personnes.has(t.responsable)) t.responsable = '';
      const p = e.projets.find((x) => x.id === t.projet);
      if (t.phase && !p.phases.some((ph) => ph.id === t.phase)) t.phase = '';
      if (t.lot && !p.lots.some((l) => l.id === t.lot)) t.lot = '';
      const par = parId.get(t.parent);
      if (t.parent && (!par || par.parent || par.projet !== t.projet || par.id === t.id)) t.parent = '';
      if (estClose(e, t) && !t.faitLe) t.faitLe = t.echeance && t.echeance <= auj ? t.echeance : auj;
      if (!estClose(e, t)) t.faitLe = '';
    }
    nettoyerDependances(e);
    e.projets.forEach((p) => {
      if (p.responsable && !personnes.has(p.responsable)) p.responsable = '';
      const lots = new Set(p.lots.map((l) => l.id));
      p.lots.forEach((l) => { if (l.responsable && !personnes.has(l.responsable)) l.responsable = ''; });
      p.membres = p.membres.filter((m) => personnes.has(m.personne));
      p.membres.forEach((m) => { if (!lots.has(m.lot)) m.lot = ''; if (m.rattache && (!personnes.has(m.rattache) || m.rattache === m.personne)) m.rattache = ''; });
    });
    const equipes = new Set(e.equipes.map((q) => q.id));
    e.equipes.forEach((q) => { if (q.responsable && !personnes.has(q.responsable)) q.responsable = ''; });
    e.personnes.forEach((p) => { if (!equipes.has(p.equipe)) p.equipe = ''; if (p.manager && (!personnes.has(p.manager) || p.manager === p.id)) p.manager = ''; });
    const parProjet = new Map(e.projets.map((p) => [p.id, p]));
    const postesIds = new Set(e.postes.map((x) => x.id));
    e.postes.forEach((x) => { const p = parProjet.get(x.projet); if (x.phase && !p.phases.some((ph) => ph.id === x.phase)) x.phase = ''; if (x.lot && !p.lots.some((l) => l.id === x.lot)) x.lot = ''; });
    e.depenses.forEach((x) => { if (x.poste && (!postesIds.has(x.poste) || e.postes.find((y) => y.id === x.poste).projet !== x.projet)) x.poste = ''; });
    return e;
  }

  // ---------- Équipe du projet et charge (lot 2) ----------
  // Membres effectifs d'un projet : les membres déclarés, puis le chef de projet, les responsables de lot et les
  // responsables de tâches (rôle déduit). Une personne n'apparaît qu'une fois.
  function membresProjet(etat, pid) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p) return [];
    const connus = new Set(etat.personnes.map((x) => x.id));
    const res = new Map();
    const ajouter = (m, explicite) => { if (connus.has(m.personne) && !res.has(m.personne)) res.set(m.personne, { personne: m.personne, role: m.role || '', rattache: m.rattache || '', lot: m.lot || '', explicite }); };
    p.membres.forEach((m) => ajouter(m, true));
    if (p.responsable) ajouter({ personne: p.responsable, role: 'Chef de projet' }, false);
    p.lots.forEach((l) => { if (l.responsable) ajouter({ personne: l.responsable, role: 'Responsable de lot', lot: l.id }, false); });
    tachesDuProjet(etat, pid).forEach((t) => { if (t.responsable) ajouter({ personne: t.responsable, role: 'Membre de l\'équipe' }, false); });
    // Rôle vide d'un membre déclaré : celui qu'on déduirait.
    for (const m of res.values()) {
      if (m.role) continue;
      m.role = m.personne === p.responsable ? 'Chef de projet' : p.lots.some((l) => l.responsable === m.personne) ? 'Responsable de lot' : 'Membre de l\'équipe';
    }
    return [...res.values()];
  }

  // Ajoute ou met à jour la fiche de membre d'une personne dans un projet (rôle, rattachement, lot).
  function definirMembre(etat, pid, champs, maj = Date.now()) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p || !etat.personnes.some((x) => x.id === champs.personne)) return false;
    const m = { personne: champs.personne, role: texte(champs.role, 60), rattache: champs.rattache && champs.rattache !== champs.personne ? texte(champs.rattache, 40) : '', lot: p.lots.some((l) => l.id === champs.lot) ? champs.lot : '' };
    // Un rattachement qui créerait une boucle (A sous B sous A) est refusé.
    const chef = (id) => (p.membres.find((x) => x.personne === id) || {}).rattache;
    for (let x = m.rattache, n = 0; x && n < 300; x = chef(x), n++) if (x === m.personne) return false;
    const i = p.membres.findIndex((x) => x.personne === m.personne);
    if (i < 0) p.membres.push(m); else p.membres[i] = m;
    p.maj = maj;
    return true;
  }
  function retirerMembre(etat, pid, personneId, maj = Date.now()) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p) return false;
    p.membres = p.membres.filter((x) => x.personne !== personneId);
    p.membres.forEach((x) => { if (x.rattache === personneId) x.rattache = ''; });
    p.maj = maj;
    return true;
  }

  // Heures restantes d'une tâche feuille ouverte : charge × (1 − avancement).
  const resteTache = (etat, t) => (t.charge > 0 ? t.charge * (1 - avancementTache(etat, t)) : 0);
  // Charge d'une personne (dans un projet ou partout) : tâches ouvertes, heures restantes, retards, et heures prévues
  // sur les `jours` à venir (une tâche répartit ses heures restantes sur ses jours ; une tâche échue compte en entier)
  // comparées à sa capacité sur la même période.
  function chargePersonne(etat, id, { projet = '', auj, jours = 28 } = {}) {
    const pers = etat.personnes.find((x) => x.id === id);
    const archives = new Set(etat.projets.filter((p) => p.archive).map((p) => p.id));
    const fin = ajout(auj, jours - 1);
    let ouvertes = 0, heures = 0, retard = 0, periode = 0;
    for (const t of etat.taches) {
      if (t.responsable !== id || archives.has(t.projet) || (projet && t.projet !== projet)) continue;
      if (t.jalon || estClose(etat, t) || aDesSousTaches(etat, t.id)) continue;
      ouvertes += 1;
      const r = resteTache(etat, t);
      heures += r;
      if (etatEcheance(etat, t, auj) === 'retard') retard += 1;
      if (!r) continue;
      const d = t.debut || t.echeance || auj, f = t.echeance || t.debut || auj;
      if (f < auj) { periode += r; continue; }
      const a = d < auj ? auj : d, b = f > fin ? fin : f;
      if (a > b) continue;
      periode += (r * (ecart(a, b) + 1)) / (ecart(d < auj ? auj : d, f) + 1);
    }
    const capacite = ((pers?.capacite ?? 35) * jours) / 7;
    return { ouvertes, heures: Math.round(heures * 10) / 10, retard, periode: Math.round(periode * 10) / 10, capacite: Math.round(capacite * 10) / 10, taux: capacite > 0 ? periode / capacite : (periode > 0 ? 9 : 0) };
  }

  // Données au format du moteur de l'Organigramme QME (templates/organigramme/regles.js, window.RGN) : même mise en
  // page (horizontale, compacte, éventail, liste), mêmes lots en blocs, même rendu d'impression.
  // portee : 'organisation' (équipes et rattachements de l'entreprise) ou l'id d'un projet (membres, rôles, lots).
  const RACINE_PROJET = '__projet';
  function donneesOrganigramme(etat, portee) {
    const nomDe = (id) => etat.personnes.find((x) => x.id === id);
    if (portee === 'organisation') {
      return {
        nom: 'Organisation', modele: 'entreprise',
        unites: etat.equipes.map((q) => ({ id: q.id, nom: q.nom, type: 'equipe', parent: null, responsable: q.responsable || null, couleur: q.couleur })),
        personnes: etat.personnes.map((p) => ({ id: p.id, nom: p.nom, poste: p.role, unites: p.equipe ? [p.equipe] : [], manager: p.manager || null, statut: 'membre' })),
      };
    }
    const p = etat.projets.find((x) => x.id === portee);
    if (!p) return { nom: '', modele: 'entreprise', unites: [], personnes: [] };
    const membres = membresProjet(etat, p.id);
    const ids = new Set(membres.map((m) => m.personne));
    const chef = p.responsable && ids.has(p.responsable) ? p.responsable : null;
    const lotDe = new Map(p.lots.map((l) => [l.id, l]));
    const unites = [{ id: RACINE_PROJET, nom: p.nom, type: 'direction', parent: null, responsable: chef, couleur: p.couleur },
      ...p.lots.map((l) => ({ id: l.id, nom: l.nom, type: 'lot', parent: RACINE_PROJET, responsable: l.responsable && ids.has(l.responsable) ? l.responsable : null, couleur: l.couleur }))];
    const personnes = membres.map((m) => {
      const lot = lotDe.get(m.lot);
      let manager = m.rattache && ids.has(m.rattache) ? m.rattache : null;
      // Sans rattachement : sous le responsable de son lot, sinon sous le chef de projet (traits pleins).
      if (!manager && lot && lot.responsable && lot.responsable !== m.personne && ids.has(lot.responsable)) manager = lot.responsable;
      if (!manager && !lot && chef && m.personne !== chef) manager = chef;
      if (!manager && lot && lot.responsable === m.personne && chef && m.personne !== chef) manager = chef;
      return { id: m.personne, nom: nomDe(m.personne)?.nom || '', poste: m.role, unites: [lot ? lot.id : RACINE_PROJET], manager, statut: 'membre' };
    });
    return { nom: p.nom, modele: 'entreprise', unites, personnes };
  }

  // ---------- Budget (lot 2) ----------
  // Même logique que le budget de l'Événementiel : prévu (postes), engagé (commandes, devis signés et factures),
  // réel (factures reçues ou payées), payé, reste à engager, écart (engagé − prévu), dépassement.
  const rond2 = (n) => Math.round(n * 100) / 100;
  const sommes = (liste) => {
    const r = { engage: 0, reel: 0, paye: 0 };
    for (const d of liste) { r.engage += d.montant; if (d.statut !== 'engagee') r.reel += d.montant; if (d.statut === 'payee') r.paye += d.montant; }
    return r;
  };
  function etatBudget(prevu, engage, seuil = 90) {
    if (prevu <= 0) return engage > 0 ? 'sans-budget' : 'ok';
    if (engage > prevu + 0.005) return 'depasse';
    if (engage >= (prevu * seuil) / 100) return 'vigilance';
    return 'ok';
  }
  const ligneChiffree = (base, prevu, s, seuil) => ({ ...base, prevu: rond2(prevu), engage: rond2(s.engage), reel: rond2(s.reel), paye: rond2(s.paye), reste: rond2(prevu - s.engage), ecart: rond2(s.engage - prevu), taux: prevu > 0 ? s.engage / prevu : null, etat: etatBudget(prevu, s.engage, seuil) });
  const postesDuProjet = (etat, pid) => etat.postes.filter((x) => x.projet === pid).sort(parOrdre);
  const depensesDuProjet = (etat, pid) => etat.depenses.filter((x) => x.projet === pid);
  // Main-d'œuvre interne (si cochée sur le projet) : charge estimée × coût horaire du responsable ; consommé au prorata
  // de l'avancement de chaque tâche. Elle compte en engagé et en réel au fur et à mesure.
  function mainOeuvre(etat, pid) {
    let prevu = 0, reel = 0, heures = 0, sansCout = 0;
    for (const t of tachesDuProjet(etat, pid)) {
      if (t.jalon || aDesSousTaches(etat, t.id) || !(t.charge > 0)) continue;
      const c = etat.personnes.find((x) => x.id === t.responsable)?.cout;
      if (c == null) { sansCout += 1; continue; }
      heures += t.charge;
      prevu += t.charge * c;
      reel += t.charge * c * avancementTache(etat, t);
    }
    return { prevu: rond2(prevu), reel: rond2(reel), heures, sansCout };
  }
  // Lignes du budget d'un projet : un poste par ligne, puis « Hors poste » et la main-d'œuvre interne si besoin.
  function lignesBudget(etat, pid) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p) return [];
    const deps = depensesDuProjet(etat, pid);
    const seuil = etat.seuilBudget;
    const lignes = postesDuProjet(etat, pid).map((x) => ligneChiffree({ id: x.id, nom: x.nom, categorie: x.categorie, phase: x.phase, lot: x.lot, type: 'poste' }, x.prevu, sommes(deps.filter((d) => d.poste === x.id)), seuil));
    const hors = deps.filter((d) => !d.poste);
    if (hors.length) lignes.push(ligneChiffree({ id: '', nom: 'Hors poste', categorie: '', phase: '', lot: '', type: 'hors' }, 0, sommes(hors), seuil));
    if (p.moInterne) {
      const mo = mainOeuvre(etat, pid);
      lignes.push(ligneChiffree({ id: '__mo', nom: 'Main-d\'œuvre interne', categorie: 'Main-d\'œuvre interne', phase: '', lot: '', type: 'mo', heures: mo.heures, sansCout: mo.sansCout }, mo.prevu, { engage: mo.reel, reel: mo.reel, paye: mo.reel }, seuil));
    }
    return lignes;
  }
  // Regroupe des lignes par catégorie, phase ou lot (cle : 'categorie' | 'phase' | 'lot'), avec leur libellé.
  function regrouperBudget(etat, pid, lignes, cle) {
    const p = etat.projets.find((x) => x.id === pid);
    const nom = (v) => (cle === 'phase' ? p?.phases.find((x) => x.id === v)?.nom : cle === 'lot' ? p?.lots.find((x) => x.id === v)?.nom : v) || (cle === 'categorie' ? 'Sans catégorie' : cle === 'phase' ? 'Sans phase' : 'Sans lot');
    const ordre = cle === 'phase' ? (p?.phases || []).map((x) => x.id) : cle === 'lot' ? (p?.lots || []).map((x) => x.id) : etat.categoriesBudget;
    const groupes = new Map();
    for (const l of lignes) {
      const v = l[cle] || '';
      if (!groupes.has(v)) groupes.set(v, { prevu: 0, engage: 0, reel: 0, paye: 0, n: 0 });
      const g = groupes.get(v);
      g.prevu += l.prevu; g.engage += l.engage; g.reel += l.reel; g.paye += l.paye; g.n += 1;
    }
    const rang = (v) => { const i = ordre.indexOf(v); return v === '' ? 1e6 : i < 0 ? 1e5 : i; };
    return [...groupes].sort((a, b) => rang(a[0]) - rang(b[0]) || nom(a[0]).localeCompare(nom(b[0]), 'fr'))
      .map(([v, g]) => ligneChiffree({ id: v, nom: nom(v), n: g.n }, g.prevu, g, etat.seuilBudget));
  }
  // Synthèse d'un projet : total, enveloppe, reste à payer (factures reçues non payées), alertes.
  function syntheseBudget(etat, pid) {
    const p = etat.projets.find((x) => x.id === pid);
    const lignes = lignesBudget(etat, pid);
    const t = lignes.reduce((o, l) => ({ prevu: o.prevu + l.prevu, engage: o.engage + l.engage, reel: o.reel + l.reel, paye: o.paye + l.paye }), { prevu: 0, engage: 0, reel: 0, paye: 0 });
    const total = ligneChiffree({ nom: 'Total' }, t.prevu, t, etat.seuilBudget);
    const enveloppe = p?.budget ?? null;
    const deps = depensesDuProjet(etat, pid);
    return {
      lignes, total, enveloppe,
      aPayer: rond2(deps.filter((d) => d.statut === 'facturee').reduce((s, d) => s + d.montant, 0)),
      nbAPayer: deps.filter((d) => d.statut === 'facturee').length,
      nbDepenses: deps.length,
      etat: enveloppe != null && (t.engage > enveloppe + 0.005) ? 'depasse' : total.etat === 'sans-budget' ? (t.engage > 0 ? 'depasse' : 'ok') : lignes.some((l) => l.etat === 'depasse') && total.etat === 'ok' ? 'vigilance' : total.etat,
      actif: !!(lignes.length || enveloppe != null),
    };
  }
  // Alertes budgétaires (un projet ou tous les projets non archivés), les plus graves d'abord.
  function alertesBudget(etat, pid = '') {
    const res = [];
    const projets = pid ? etat.projets.filter((p) => p.id === pid) : etat.projets.filter((p) => !p.archive);
    const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
    for (const p of projets) {
      const s = syntheseBudget(etat, p.id);
      if (s.enveloppe != null && s.total.engage > s.enveloppe + 0.005) res.push({ niveau: 'depasse', projet: p.id, poste: '', texte: `${p.nom} : l'engagé (${eur(s.total.engage)}) dépasse l'enveloppe de ${eur(s.enveloppe)} de ${eur(s.total.engage - s.enveloppe)}.` });
      else if (s.enveloppe != null && s.total.prevu > s.enveloppe + 0.005) res.push({ niveau: 'vigilance', projet: p.id, poste: '', texte: `${p.nom} : les postes prévus (${eur(s.total.prevu)}) dépassent l'enveloppe de ${eur(s.enveloppe)}.` });
      for (const l of s.lignes) {
        if (l.etat === 'depasse') res.push({ niveau: 'depasse', projet: p.id, poste: l.id, texte: `${p.nom} · ${l.nom} : ${eur(l.engage)} engagés pour ${eur(l.prevu)} prévus (+${eur(l.ecart)}).` });
        else if (l.etat === 'sans-budget' && l.type !== 'hors') res.push({ niveau: 'vigilance', projet: p.id, poste: l.id, texte: `${p.nom} · ${l.nom} : ${eur(l.engage)} engagés sans montant prévu.` });
        else if (l.etat === 'sans-budget') res.push({ niveau: 'vigilance', projet: p.id, poste: '', texte: `${p.nom} : ${eur(l.engage)} de dépenses ne sont rattachés à aucun poste.` });
        else if (l.etat === 'vigilance') res.push({ niveau: 'vigilance', projet: p.id, poste: l.id, texte: `${p.nom} · ${l.nom} : ${Math.round((l.taux || 0) * 100)} % du prévu déjà engagé.` });
      }
      if (s.nbAPayer) res.push({ niveau: 'info', projet: p.id, poste: '', texte: `${p.nom} : ${s.nbAPayer} facture${s.nbAPayer > 1 ? 's' : ''} reçue${s.nbAPayer > 1 ? 's' : ''} à payer (${eur(s.aPayer)}).` });
    }
    const rang = { depasse: 0, vigilance: 1, info: 2 };
    return res.sort((a, b) => rang[a.niveau] - rang[b.niveau]);
  }

  // Courbe de consommation : prévu cumulé (chaque poste réparti sur les dates de sa phase, sinon de son lot, sinon du
  // projet), engagé cumulé (date d'engagement) et réel cumulé (date de facture). Points hebdomadaires + chaque dépense.
  function courbeBudget(etat, pid, auj) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p) return null;
    const ts = tachesDuProjet(etat, pid);
    const etendue = (liste) => {
      const d = liste.flatMap((t) => [t.debut, t.echeance]).filter(Boolean).sort();
      return d.length ? [d[0], d[d.length - 1]] : null;
    };
    const projetE = (() => { const e = etendue(ts); const a = p.debut || e?.[0] || auj; let b = p.fin || e?.[1] || ajout(a, 30); if (b < a) b = a; return [a, b]; })();
    const deps = depensesDuProjet(etat, pid);
    const repartis = [];
    for (const l of lignesBudget(etat, pid)) {
      if (!(l.prevu > 0)) continue;
      const e = (l.phase && etendue(ts.filter((t) => t.phase === l.phase))) || (l.lot && etendue(ts.filter((t) => t.lot === l.lot))) || projetE;
      repartis.push({ montant: l.prevu, a: e[0], b: e[1] });
    }
    const prevuA = (d) => repartis.reduce((s, r) => s + (d < r.a ? 0 : d >= r.b ? r.montant : (r.montant * (ecart(r.a, d) + 1)) / (ecart(r.a, r.b) + 1)), 0);
    const mo = p.moInterne ? mainOeuvre(etat, pid) : null;
    const datesDep = deps.flatMap((x) => [x.date, x.dateFacture]).filter(Boolean);
    const tous = [projetE[0], projetE[1], ...datesDep, ...repartis.flatMap((r) => [r.a, r.b])].sort();
    const debut = tous[0], fin = tous[tous.length - 1];
    const pas = Math.max(1, Math.ceil(ecart(debut, fin) / 60));
    const jours = new Set([debut, fin, ...datesDep, ...(auj >= debut && auj <= fin ? [auj] : [])]);
    for (let d = debut; d < fin; d = ajout(d, pas)) jours.add(d);
    const liste = [...jours].sort();
    // La main-d'œuvre interne consommée n'a pas de date : elle est portée à aujourd'hui dans l'engagé et le réel.
    const engageA = (d) => deps.filter((x) => (x.date || x.dateFacture) && (x.date || x.dateFacture) <= d).reduce((s, x) => s + x.montant, 0) + (mo && d >= auj ? mo.reel : 0);
    const reelA = (d) => deps.filter((x) => x.statut !== 'engagee' && (x.dateFacture || x.date) && (x.dateFacture || x.date) <= d).reduce((s, x) => s + x.montant, 0) + (mo && d >= auj ? mo.reel : 0);
    return {
      debut, fin, auj,
      points: liste.map((d) => ({ date: d, prevu: rond2(prevuA(d)), engage: d <= auj ? rond2(engageA(d)) : null, reel: d <= auj ? rond2(reelA(d)) : null })),
      total: rond2(repartis.reduce((s, r) => s + r.montant, 0)),
    };
  }

  // Export CSV du budget : postes chiffrés puis dépenses et factures.
  function versCsvBudget(etat, pid) {
    const champ = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const n = (v) => String(rond2(v)).replace('.', ',');
    const pids = pid ? [pid] : etat.projets.filter((p) => !p.archive).map((p) => p.id);
    const STAT = { engagee: 'Engagée', facturee: 'Facturée', payee: 'Payée', ok: 'Dans le budget', vigilance: 'Seuil atteint', depasse: 'Dépassement', 'sans-budget': 'Sans montant prévu' };
    const lignes = [['Projet', 'Poste', 'Catégorie', 'Phase', 'Lot', 'Prévu (€ HT)', 'Engagé (€ HT)', 'Réel facturé (€ HT)', 'Payé (€ HT)', 'Reste à engager (€ HT)', 'Écart (€ HT)', 'État']];
    for (const id of pids) {
      const p = etat.projets.find((x) => x.id === id);
      for (const l of lignesBudget(etat, id)) lignes.push([p.nom, l.nom, l.categorie, p.phases.find((x) => x.id === l.phase)?.nom || '', p.lots.find((x) => x.id === l.lot)?.nom || '', n(l.prevu), n(l.engage), n(l.reel), n(l.paye), n(l.reste), n(l.ecart), STAT[l.etat]]);
    }
    lignes.push([], ['Projet', 'Dépense', 'Fournisseur', 'Poste', 'Montant (€ HT)', 'Statut', 'Engagée le', 'Facture n°', 'Facturée le', 'Note']);
    for (const id of pids) {
      const p = etat.projets.find((x) => x.id === id);
      depensesDuProjet(etat, id).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((d) => lignes.push([p.nom, d.libelle, d.fournisseur, etat.postes.find((x) => x.id === d.poste)?.nom || 'Hors poste', n(d.montant), STAT[d.statut], d.date, d.numero, d.dateFacture, d.note]));
    }
    return lignes.map((l) => l.map(champ).join(';')).join('\n');
  }

  // ---------- Export CSV ----------
  function versCsv(etat) {
    const champ = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const nomP = (id) => etat.projets.find((p) => p.id === id)?.nom || '';
    const nomPers = (id) => etat.personnes.find((p) => p.id === id)?.nom || '';
    const tete = ['Projet', 'Phase', 'Lot', 'Tâche', 'Sous-tâche de', 'Statut', 'Responsable', 'Début', 'Échéance', 'Charge (h)', 'Priorité', 'Jalon', 'Étiquettes', 'Terminée le', 'Note'];
    const lignes = etat.taches.slice().sort((a, b) => nomP(a.projet).localeCompare(nomP(b.projet), 'fr') || parOrdre(a, b)).map((t) => {
      const p = etat.projets.find((x) => x.id === t.projet);
      return [nomP(t.projet), p?.phases.find((ph) => ph.id === t.phase)?.nom || '', p?.lots.find((l) => l.id === t.lot)?.nom || '', t.titre, etat.taches.find((x) => x.id === t.parent)?.titre || '', statutDe(etat, t)?.nom, nomPers(t.responsable), t.debut, t.echeance, t.charge ?? '', etat.priorites.find((x) => x.id === t.priorite)?.nom || '', t.jalon ? 'oui' : '', t.etiquettes.join(', '), t.faitLe, t.note];
    });
    return [tete, ...lignes].map((l) => l.map(champ).join(';')).join('\n');
  }

  // ---------- Gantt : dépendances, chemin critique, ligne de base (lot 3) ----------
  // Le calcul (calendrier ouvré, fériés, CPM à 4 types de liens) est celui du planning Gantt T02 (window.REGLES).
  // Les dates saisies restent la référence : la date de début vaut « pas avant le » ; un lien qui impose de commencer
  // plus tard met la tâche en conflit, et le recalage la décale en gardant sa durée.
  const moteur = (G) => G || racine.REGLES;
  // Liens valides : tâche existante du même projet, pas sur soi, sans boucle (le lien fautif est retiré).
  function nettoyerDependances(etat, maj) {
    const parId = new Map(etat.taches.map((t) => [t.id, t]));
    const gardes = new Map();
    const boucle = (pred, succ) => { const vus = new Set(); const pile = [pred]; while (pile.length) { const id = pile.pop(); if (id === succ) return true; if (vus.has(id)) continue; vus.add(id); for (const d of gardes.get(id) || []) pile.push(d.id); } return false; };
    let n = 0;
    for (const t of etat.taches) {
      const avant = (t.dependances || []).length;
      const ok = [];
      gardes.set(t.id, ok);
      for (const d of t.dependances || []) { const p = parId.get(d.id); if (p && p.id !== t.id && p.projet === t.projet && !boucle(d.id, t.id)) ok.push(d); }
      t.dependances = ok;
      if (ok.length !== avant) { n += avant - ok.length; if (maj) t.maj = maj; }
    }
    return n;
  }
  function creeBoucle(etat, predId, succId) {
    if (predId === succId) return true;
    const parId = new Map(etat.taches.map((t) => [t.id, t]));
    const vus = new Set(); const pile = [predId];
    while (pile.length) { const id = pile.pop(); if (id === succId) return true; if (vus.has(id)) continue; vus.add(id); for (const d of parId.get(id)?.dependances || []) pile.push(d.id); }
    return false;
  }
  function ajouterDependance(etat, succId, predId, type = 'FD', decalage = 0, maj = Date.now()) {
    const s = etat.taches.find((t) => t.id === succId), p = etat.taches.find((t) => t.id === predId);
    if (!s || !p) return 'Tâche introuvable.';
    if (s.projet !== p.projet) return 'Les deux tâches doivent appartenir au même projet.';
    if (creeBoucle(etat, predId, succId)) return predId === succId ? 'Une tâche ne peut pas dépendre d\'elle-même.' : `Ce lien créerait une boucle : « ${p.titre} » dépend déjà de « ${s.titre} ».`;
    const d = { id: predId, type: TYPES_LIEN.includes(type) ? type : 'FD', decalage: Math.max(-365, Math.min(365, Math.round(Number(decalage) || 0))) };
    const i = s.dependances.findIndex((x) => x.id === predId);
    if (i >= 0) s.dependances[i] = d; else s.dependances.push(d);
    s.maj = maj;
    return '';
  }
  function retirerDependance(etat, succId, predId, maj = Date.now()) {
    const s = etat.taches.find((t) => t.id === succId);
    if (!s || !s.dependances.some((d) => d.id === predId)) return false;
    s.dependances = s.dependances.filter((d) => d.id !== predId);
    s.maj = maj;
    return true;
  }
  const successeurs = (etat, id) => etat.taches.filter((t) => t.dependances.some((d) => d.id === id));
  const calendrierProjet = (p, G) => moteur(G).calendrier({ ouvres: p?.ouvres !== false });
  // Position d'une tâche datée sur le calendrier du projet : [es, ef[ en index de jours ; un jalon est à la fin de son jour.
  function position(t, cal, G) {
    const g = moteur(G);
    const d0 = t.debut || t.echeance, e0 = t.echeance || t.debut;
    if (t.jalon) { const i = cal.idx(g.ajout(e0, 1)); return { es: i, dur: 0 }; }
    const es = cal.idx(d0);
    return { es, dur: Math.max(1, cal.idx(g.ajout(e0, 1)) - es) };
  }
  // Dates d'une position calculée (inverse de position()).
  function datesPosition(es, dur, jalon, cal) {
    if (jalon) { const d = cal.date(es - 1); return { debut: d, echeance: d }; }
    return { debut: cal.date(es), echeance: cal.date(es + Math.max(1, dur) - 1) };
  }

  // Planning d'un projet : tâches datées ordonnancées, marges, chemin critique, conflits, écarts à la ligne de base.
  function planning(etat, pid, G) {
    const g = moteur(G);
    const p = etat.projets.find((x) => x.id === pid);
    const cal = calendrierProjet(p, g);
    const toutes = etat.taches.filter((t) => t.projet === pid);
    const datees = toutes.filter((t) => t.debut || t.echeance);
    const ids = new Set(datees.map((t) => t.id));
    const pos = new Map(datees.map((t) => [t.id, position(t, cal, g)]));
    // Une tâche terminée garde ses dates réelles : ses liens entrants ne la contraignent plus.
    const entree = datees.map((t) => ({ id: t.id, debut: cal.date(pos.get(t.id).es), duree: pos.get(t.id).dur, deps: estClose(etat, t) ? [] : t.dependances.filter((d) => ids.has(d.id)) }));
    const o = g.ordonnancer(entree, cal, p?.debut || datees[0]?.debut || datees[0]?.echeance || '2026-01-01');
    const base = p?.ligneBase?.taches || null;
    const lignes = new Map();
    for (const t of datees) {
      const r = o.taches.get(t.id), ps = pos.get(t.id), close = estClose(etat, t);
      const conflit = !close && r.es > ps.es;
      const calc = datesPosition(r.es, ps.dur, t.jalon, cal);
      const b = base && base[t.id];
      let ecart = null;
      if (b) { const bf = b[1] || b[0]; ecart = cal.idx(g.ajout(t.echeance || t.debut, 1)) - cal.idx(g.ajout(bf, 1)); }
      lignes.set(t.id, {
        id: t.id, es: ps.es, ef: ps.es + ps.dur, dur: ps.dur,
        margeTotale: Math.max(0, r.margeTotale), margeLibre: r.margeLibre,
        critique: !close && r.margeTotale <= 0, conflit, decalage: conflit ? r.es - ps.es : 0,
        debutCalcule: calc.debut, echeanceCalculee: calc.echeance,
        base: b ? { debut: b[0] || b[1], echeance: b[1] || b[0] } : null, ecart, nouvelle: !!base && !b,
      });
    }
    const fins = datees.map((t) => t.echeance || t.debut).sort();
    const debuts = datees.map((t) => t.debut || t.echeance).sort();
    let ecartFin = null, finBase = null;
    if (base) {
      const fb = Object.values(base).map((v) => v[1] || v[0]).filter(Boolean).sort();
      finBase = fb[fb.length - 1] || null;
      if (finBase && fins.length) ecartFin = cal.idx(g.ajout(fins[fins.length - 1], 1)) - cal.idx(g.ajout(finBase, 1));
    }
    return {
      projet: p, cal, lignes, ordre: o.ordre, boucles: o.boucles,
      debut: debuts[0] || p?.debut || '', fin: fins[fins.length - 1] || p?.fin || '',
      nonPlanifiees: toutes.filter((t) => !ids.has(t.id)),
      conflits: [...lignes.values()].filter((l) => l.conflit).length,
      critiques: [...lignes.values()].filter((l) => l.critique).length,
      liens: datees.reduce((n, t) => n + t.dependances.filter((d) => ids.has(d.id)).length, 0),
      finBase, ecartFin,
    };
  }
  // Recalage : chaque tâche ouverte en conflit est décalée à la première date permise, sa durée gardée.
  function recaler(etat, pid, G, maj = Date.now()) {
    const pl = planning(etat, pid, G);
    const deplacees = [];
    for (const l of pl.lignes.values()) {
      if (!l.conflit) continue;
      const t = etat.taches.find((x) => x.id === l.id);
      deplacees.push({ id: t.id, titre: t.titre, avant: [t.debut, t.echeance], jours: l.decalage });
      if (t.jalon) { t.echeance = l.echeanceCalculee; if (t.debut) t.debut = l.echeanceCalculee; } else { t.debut = l.debutCalcule; t.echeance = l.echeanceCalculee; }
      t.maj = maj;
    }
    return deplacees;
  }
  // Déplacer une tâche de n jours (calendaires) ou changer son échéance, puis recaler si le projet le demande.
  function deplacerTache(etat, id, debut, echeance, G, maj = Date.now()) {
    const t = etat.taches.find((x) => x.id === id);
    if (!t) return [];
    t.debut = debut || ''; t.echeance = echeance || debut || '';
    if (t.debut && t.echeance < t.debut) t.echeance = t.debut;
    t.maj = maj;
    const p = etat.projets.find((x) => x.id === t.projet);
    return p?.recalageAuto ? recaler(etat, t.projet, G, maj) : [];
  }
  function poserLigneBase(etat, pid, auj, maj = Date.now()) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p) return 0;
    const taches = {};
    etat.taches.filter((t) => t.projet === pid && (t.debut || t.echeance)).forEach((t) => { taches[t.id] = [t.debut || t.echeance, t.echeance || t.debut]; });
    p.ligneBase = { le: auj, taches };
    p.maj = maj;
    return Object.keys(taches).length;
  }
  function effacerLigneBase(etat, pid, maj = Date.now()) {
    const p = etat.projets.find((x) => x.id === pid);
    if (!p || !p.ligneBase) return false;
    p.ligneBase = null; p.maj = maj;
    return true;
  }
  // Vue portefeuille : une barre par projet (premières et dernières dates de ses tâches, sinon dates du projet).
  function barresPortefeuille(etat, projets, auj) {
    return projets.map((p) => {
      const d = etat.taches.filter((t) => t.projet === p.id && (t.debut || t.echeance));
      const debuts = d.map((t) => t.debut || t.echeance).sort(), fins = d.map((t) => t.echeance || t.debut).sort();
      const debut = [debuts[0], p.debut].filter(Boolean).sort()[0] || '', fin = [fins[fins.length - 1], p.fin].filter(Boolean).sort().pop() || '';
      const jalons = d.filter((t) => t.jalon).map((t) => ({ id: t.id, titre: t.titre, date: t.echeance || t.debut }));
      return { p, debut, fin, finPrevue: fins[fins.length - 1] || '', jalons, avancement: avancementProjet(etat, p.id), retard: !!(p.fin && fins.length && fins[fins.length - 1] > p.fin), auj };
    }).filter((x) => x.debut && x.fin);
  }

  // ---------- Charge, risques, réunions (lot 4) ----------
  // Personne absente un jour donné (absences simples : du … au … inclus).
  const estAbsent = (pers, d) => (pers?.absences || []).some((a) => d >= a.debut && d <= a.fin);
  // Charge par personne et par semaine : les heures restantes de chaque tâche ouverte sont réparties sur ses jours
  // ouvrés (fériés et absences exclus) ; ce qui est en retard est reporté sur la semaine en cours. La capacité de la
  // semaine est la capacité hebdomadaire au prorata des jours ouvrés de présence.
  function chargeSemaines(etat, { projet = '', debut, semaines = 12, auj }, G) {
    const g = moteur(G);
    const cal = g.calendrier({ ouvres: true });
    const lundis = Array.from({ length: semaines }, (_, k) => ajout(debut, 7 * k));
    const finFenetre = ajout(debut, 7 * semaines - 1);
    const archives = new Set(etat.projets.filter((p) => p.archive).map((p) => p.id));
    const indexSemaine = (d) => { const k = Math.floor(ecart(debut, d) / 7); return k >= 0 && k < semaines ? k : -1; };
    const ligne = (pers) => ({
      id: pers?.id || '', nom: pers?.nom || 'Sans responsable', couleur: pers?.couleur || '', nonPlanifie: 0, total: 0,
      semaines: lundis.map((l) => {
        let jours = 0;
        for (let i = 0; i < 5; i++) { const d = ajout(l, i); if (cal.estOuvre(d) && !estAbsent(pers, d)) jours += 1; }
        const absent = [0, 1, 2, 3, 4].filter((i) => estAbsent(pers, ajout(l, i))).length;
        return { lundi: l, heures: 0, capacite: pers ? Math.round(((pers.capacite ?? 35) * jours) / 5 * 10) / 10 : 0, absent, taches: [] };
      }),
    });
    const lignes = new Map(etat.personnes.map((p) => [p.id, ligne(p)]));
    const sans = ligne(null);
    for (const t of etat.taches) {
      if (archives.has(t.projet) || (projet && t.projet !== projet)) continue;
      if (t.jalon || estClose(etat, t) || aDesSousTaches(etat, t.id)) continue;
      const r = resteTache(etat, t);
      if (!r) continue;
      const L = lignes.get(t.responsable) || sans;
      const pers = etat.personnes.find((x) => x.id === t.responsable);
      let d = t.debut || t.echeance, f = t.echeance || t.debut;
      if (!d) { L.nonPlanifie += r; continue; }
      const retard = f < auj;
      if (retard) { d = auj; f = auj; } else if (d < auj) d = auj;
      if (d > finFenetre || f < debut) continue;
      let jours = [];
      for (let x = d; x <= f && jours.length < 800; x = ajout(x, 1)) if (cal.estOuvre(x) && !estAbsent(pers, x)) jours.push(x);
      if (!jours.length) jours = [f];
      const parJour = r / jours.length;
      for (const x of jours) {
        const k = indexSemaine(x);
        if (k < 0) continue;
        const s = L.semaines[k];
        s.heures += parJour;
        const e = s.taches.find((y) => y.id === t.id);
        if (e) e.heures += parJour; else s.taches.push({ id: t.id, heures: parJour, retard });
      }
    }
    const finir = (L) => {
      L.semaines.forEach((s) => { s.heures = Math.round(s.heures * 10) / 10; s.taches.forEach((y) => { y.heures = Math.round(y.heures * 10) / 10; }); s.taux = s.capacite > 0 ? s.heures / s.capacite : (s.heures > 0 ? 9 : 0); });
      L.total = Math.round(L.semaines.reduce((n, s) => n + s.heures, 0) * 10) / 10;
      L.nonPlanifie = Math.round(L.nonPlanifie * 10) / 10;
      return L;
    };
    const personnes = [...lignes.values()].map(finir);
    const sansResp = finir(sans);
    const surcharges = personnes.flatMap((L) => L.semaines.filter((s) => s.taux > 1.001).map((s) => ({ personne: L.id, nom: L.nom, lundi: s.lundi, heures: s.heures, capacite: s.capacite, taux: s.taux })));
    return { lundis, personnes, sansResponsable: sansResp.total || sansResp.nonPlanifie ? sansResp : null, surcharges };
  }
  const niveauCharge = (taux, heures) => (!heures ? 'vide' : taux > 1.001 ? 'surcharge' : taux >= 0.85 ? 'plein' : taux >= 0.4 ? 'moyen' : 'leger');

  // Risques : probabilité et impact de 1 à 4 ; score = produit ; réponse et actions (transformables en tâches).
  const STATUTS_RISQUE = ['ouvert', 'surveille', 'clos'];
  const REPONSES_RISQUE = ['reduire', 'eviter', 'transferer', 'accepter'];
  const note4 = (v, d = 2) => { const n = Math.round(Number(v)); return n >= 1 && n <= 4 ? n : d; };
  const lireActions = (l, avecPers) => (Array.isArray(l) ? l : []).map((a) => ({ id: texte(a?.id, 40) || nouvelId(), texte: texte(a?.texte, 200), fait: !!a?.fait, tache: texte(a?.tache, 40), ...(avecPers ? { responsable: texte(a?.responsable, 40), echeance: date(a?.echeance) } : {}) })).filter((a) => a.texte).slice(0, 60);
  function normaliserRisque(x) {
    return {
      id: texte(x.id, 40) || nouvelId(), projet: texte(x.projet, 40),
      titre: texte(x.titre, 160) || 'Risque sans titre', description: texte(x.description, 2000), categorie: texte(x.categorie, 40),
      probabilite: note4(x.probabilite), impact: note4(x.impact),
      statut: STATUTS_RISQUE.includes(x.statut) ? x.statut : 'ouvert', reponse: REPONSES_RISQUE.includes(x.reponse) ? x.reponse : 'reduire',
      responsable: texte(x.responsable, 40), revue: date(x.revue), actions: lireActions(x.actions, true),
      creeLe: date(x.creeLe), maj: Number.isFinite(x.maj) ? x.maj : 0,
    };
  }
  const scoreRisque = (r) => r.probabilite * r.impact;
  const niveauRisque = (s) => (s >= 12 ? 'critique' : s >= 8 ? 'fort' : s >= 4 ? 'moyen' : 'faible');
  function risquesDuProjet(etat, pid = '') {
    const actifs = new Set(etat.projets.filter((p) => !p.archive).map((p) => p.id));
    return (etat.risques || []).filter((r) => (pid ? r.projet === pid : actifs.has(r.projet)))
      .sort((a, b) => (a.statut === 'clos') - (b.statut === 'clos') || scoreRisque(b) - scoreRisque(a) || a.titre.localeCompare(b.titre, 'fr'));
  }
  // Matrice 4 × 4 (probabilité en lignes, de 4 à 1 ; impact en colonnes, de 1 à 4) des risques non clos.
  function matriceRisques(etat, pid = '') {
    const m = [4, 3, 2, 1].map((p) => [1, 2, 3, 4].map((i) => ({ probabilite: p, impact: i, niveau: niveauRisque(p * i), risques: [] })));
    risquesDuProjet(etat, pid).filter((r) => r.statut !== 'clos').forEach((r) => m[4 - r.probabilite][r.impact - 1].risques.push(r.id));
    return m;
  }

  // Réunions : ordre du jour, compte rendu, décisions, actions (responsable, échéance) transformables en tâches.
  function normaliserReunion(x) {
    const heure = /^([01]\d|2[0-3]):[0-5]\d$/.test(x.heure) ? x.heure : '';
    return {
      id: texte(x.id, 40) || nouvelId(), projet: texte(x.projet, 40),
      titre: texte(x.titre, 120) || 'Réunion', date: date(x.date), heure, duree: nombre(x.duree, 0, 1440), lieu: texte(x.lieu, 120),
      participants: [...new Set((Array.isArray(x.participants) ? x.participants : []).map((p) => texte(p, 40)).filter(Boolean))].slice(0, 60),
      ordreDuJour: lireActions(x.ordreDuJour, false).map(({ id, texte: t, fait }) => ({ id, texte: t, fait })),
      compteRendu: texte(x.compteRendu, 8000),
      decisions: (Array.isArray(x.decisions) ? x.decisions : []).map((d) => ({ id: texte(d?.id, 40) || nouvelId(), texte: texte(d?.texte, 300) })).filter((d) => d.texte).slice(0, 60),
      actions: lireActions(x.actions, true),
      statut: x.statut === 'tenue' ? 'tenue' : 'prevue',
      creeLe: date(x.creeLe), maj: Number.isFinite(x.maj) ? x.maj : 0,
    };
  }
  function reunionsDuProjet(etat, pid = '') {
    const actifs = new Set(etat.projets.filter((p) => !p.archive).map((p) => p.id));
    return (etat.reunions || []).filter((r) => (pid ? r.projet === pid : actifs.has(r.projet))).sort((a, b) => `${b.date}${b.heure}`.localeCompare(`${a.date}${a.heure}`));
  }
  // Réunion précédente du même projet (pour reprendre ses actions en début de séance).
  function reunionPrecedente(etat, r) {
    return (etat.reunions || []).filter((x) => x.projet === r.projet && x.id !== r.id && `${x.date}${x.heure}` < `${r.date}${r.heure}`).sort((a, b) => `${b.date}${b.heure}`.localeCompare(`${a.date}${a.heure}`))[0] || null;
  }
  // État d'une action : celui de sa tâche si elle en a une.
  function etatAction(etat, a, auj) {
    const t = a.tache ? etat.taches.find((x) => x.id === a.tache) : null;
    if (t) return estClose(etat, t) ? 'faite' : (t.echeance && t.echeance < auj ? 'retard' : 'ouverte');
    return a.fait ? 'faite' : (a.echeance && a.echeance < auj ? 'retard' : 'ouverte');
  }
  // Transforme en tâches du projet les actions qui n'en ont pas encore (réunion ou risque).
  function actionsEnTaches(etat, source, { etiquette = '', note = '' } = {}, auj, maj = Date.now()) {
    const creees = [];
    for (const a of source.actions) {
      if (a.tache || a.fait) continue;
      const t = nouvelleTache(etat, { projet: source.projet, titre: a.texte, responsable: a.responsable || '', echeance: a.echeance || '', etiquettes: etiquette ? [etiquette] : [], note }, auj, maj);
      a.tache = t.id;
      creees.push(t);
    }
    if (creees.length) source.maj = maj;
    return creees;
  }
  // Compte rendu en texte brut (copier-coller dans un e-mail).
  function texteCompteRendu(etat, r, { fmt = (d) => d } = {}) {
    const nom = (id) => etat.personnes.find((p) => p.id === id)?.nom || '';
    const pj = etat.projets.find((p) => p.id === r.projet)?.nom || '';
    const l = [`${r.titre} · ${pj}`, `${r.date ? fmt(r.date) : ''}${r.heure ? ` à ${r.heure}` : ''}${r.lieu ? ` · ${r.lieu}` : ''}`.trim()];
    if (r.participants.length) l.push(`Participants : ${r.participants.map(nom).filter(Boolean).join(', ')}`);
    if (r.ordreDuJour.length) l.push('', 'Ordre du jour', ...r.ordreDuJour.map((x, i) => `${i + 1}. ${x.texte}`));
    if (r.compteRendu) l.push('', 'Compte rendu', r.compteRendu);
    if (r.decisions.length) l.push('', 'Décisions', ...r.decisions.map((x) => `- ${x.texte}`));
    if (r.actions.length) l.push('', 'Actions', ...r.actions.map((x) => `- ${x.texte}${x.responsable ? ` (${nom(x.responsable)}` : ''}${x.echeance ? `${x.responsable ? ', ' : ' ('}pour le ${fmt(x.echeance)}` : ''}${x.responsable || x.echeance ? ')' : ''}`));
    return l.join('\n');
  }

  // ---------- Modèles de projet, tableau de bord, calendrier (lot 5) ----------
  // Indices des prédécesseurs d'une tâche de modèle (liens vers une tâche placée avant elle seulement).
  const depsModele = (deps, i) => [].concat(deps).filter((k) => Number.isInteger(k) && k >= 0 && k < i);
  // Passe avant d'un modèle (liens fin → début, en jours du calendrier) : début et fin de chaque tâche, durée totale.
  function planModele(m) {
    const es = [], ef = [];
    m.taches.forEach(([, , dur, deps], i) => { const l = depsModele(deps, i); es[i] = l.length ? Math.max(...l.map((k) => ef[k])) : 0; ef[i] = es[i] + dur; });
    return { es, ef, total: Math.max(0, ...ef) };
  }
  // Crée un projet complet depuis un modèle : phases, tâches datées et liées, jalons, postes de budget, risques types et
  // réunion de lancement. sens 'debut' : le projet commence à `date` ; sens 'fin' : il se termine au plus tard à `date`
  // (rétroplanning). Jours ouvrés, fériés français exclus.
  function instancierModele(etat, m, { nom = '', date: d0, sens = 'debut', responsable = '', couleurs = [] }, auj, G, maj = Date.now()) {
    const g = moteur(G);
    const p = normaliserProjet({ nom: nom || m.nom, couleur: m.couleur, etat: 'actif', responsable, description: m.phrase, phases: m.phases.map((n) => ({ id: nouvelId(), nom: n })), ordre: etat.projets.length, creeLe: auj, maj }, etat.projets.length, couleurs);
    const cal = calendrierProjet(p, g);
    const { es, total } = planModele(m);
    const depart = date(d0) || auj;
    const s = sens === 'fin' ? cal.idx(g.ajout(depart, 1)) - total : cal.idx(depart);
    p.debut = cal.date(s);
    p.fin = sens === 'fin' ? depart : cal.date(s + Math.max(1, total) - 1);
    etat.projets.push(p);
    const ids = m.taches.map(() => nouvelId());
    const statut = statutOuvert(etat);
    const ordre0 = etat.taches.filter((x) => x.statut === statut).reduce((n, x) => Math.max(n, x.ordre + 1), 0);
    m.taches.forEach(([ph, titre, dur, deps, charge], i) => {
      const jalon = dur === 0;
      const d = datesPosition(s + es[i], dur, jalon, cal);
      etat.taches.push(normaliserTache({ id: ids[i], projet: p.id, phase: p.phases[ph]?.id || '', titre, statut, debut: d.debut, echeance: d.echeance, charge: charge > 0 ? charge : null, jalon, dependances: depsModele(deps, i).map((k) => ({ id: ids[k], type: 'FD', decalage: 0 })), ordre: ordre0 + i, creeLe: auj, maj }, etat));
    });
    (m.postes || []).forEach(([n, categorie, prevu], i) => {
      etat.postes.push(normaliserPoste({ projet: p.id, nom: n, categorie, prevu, ordre: i, maj }, i));
      if (categorie && Array.isArray(etat.categoriesBudget)) ajouterNom(etat.categoriesBudget, categorie);
    });
    if (m.postes?.length) p.budget = Math.round(m.postes.reduce((n, x) => n + x[2], 0));
    etat.risques = etat.risques || [];
    (m.risques || []).forEach(([titre, categorie, probabilite, impact, reponse]) => etat.risques.push(normaliserRisque({ projet: p.id, titre, categorie, probabilite, impact, reponse, statut: 'ouvert', responsable, revue: g.ajout(p.debut, 14), creeLe: auj, maj })));
    if (m.reunion) {
      etat.reunions = etat.reunions || [];
      etat.reunions.push(normaliserReunion({ projet: p.id, titre: m.reunion[0], date: p.debut, heure: '09:30', duree: 60, participants: responsable ? [responsable] : [], ordreDuJour: m.reunion[1].map((x) => ({ texte: x })), statut: 'prevue', creeLe: auj, maj }));
    }
    return p;
  }

  // Tableau de bord d'un projet (pid) ou du portefeuille (pid vide : projets non archivés et non terminés).
  function tableauDeBord(etat, pid, auj, G) {
    const projets = pid ? etat.projets.filter((p) => p.id === pid) : projetsActifs(etat).filter((p) => p.etat !== 'termine');
    const ids = new Set(projets.map((p) => p.id));
    const lignes = projets.map((p) => {
      const r = resumeProjet(etat, p.id, auj);
      const b = syntheseBudget(etat, p.id);
      const rq = (etat.risques || []).filter((x) => x.projet === p.id && x.statut !== 'clos');
      const depassementFin = p.fin && r.finPrevue && r.finPrevue > p.fin ? ecart(p.fin, r.finPrevue) : 0;
      return {
        p, sante: santeProjet(etat, p, auj), resume: r, depassementFin,
        budget: { prevu: b.total.prevu, engage: b.total.engage, reel: b.total.reel, enveloppe: b.enveloppe, etat: b.etat, actif: b.actif },
        risques: rq.length, critiques: rq.filter((x) => niveauRisque(scoreRisque(x)) === 'critique').length,
      };
    });
    const somme = (f) => Math.round(lignes.reduce((n, l) => n + (f(l) || 0), 0) * 100) / 100;
    const poids = somme((l) => l.resume.total);
    const totaux = {
      projets: lignes.length, taches: poids, faites: somme((l) => l.resume.faites), ouvertes: somme((l) => l.resume.ouvertes), retard: somme((l) => l.resume.retard),
      avancement: poids ? lignes.reduce((n, l) => n + l.resume.ratio * l.resume.total, 0) / poids : 0,
      prevu: somme((l) => l.budget.prevu), engage: somme((l) => l.budget.engage), reel: somme((l) => l.budget.reel),
      enveloppe: lignes.some((l) => l.budget.enveloppe != null) ? somme((l) => l.budget.enveloppe) : null,
      risques: somme((l) => l.risques), critiques: somme((l) => l.critiques),
      enRetard: lignes.filter((l) => l.sante === 'retard').length, depassementsBudget: lignes.filter((l) => l.budget.etat === 'depasse').length,
    };
    const ouvertes = etat.taches.filter((t) => ids.has(t.projet) && !estClose(etat, t));
    const jalons = ouvertes.filter((t) => t.jalon && t.echeance).sort((a, b) => a.echeance.localeCompare(b.echeance));
    const risques = (etat.risques || []).filter((x) => ids.has(x.projet) && x.statut !== 'clos').sort((a, b) => scoreRisque(b) - scoreRisque(a) || a.titre.localeCompare(b.titre, 'fr'));
    const reunions = (etat.reunions || []).filter((x) => ids.has(x.projet) && x.statut === 'prevue' && x.date >= auj).sort((a, b) => `${a.date}${a.heure}`.localeCompare(`${b.date}${b.heure}`));
    const charge = chargeSemaines(etat, { projet: pid, debut: lundi(auj), semaines: 4, auj }, G);
    return {
      lignes, totaux,
      jalonsRetard: jalons.filter((t) => t.echeance < auj), jalons: jalons.filter((t) => t.echeance >= auj).slice(0, 8),
      risques: risques.slice(0, 6), reunions: reunions.slice(0, 4),
      surcharges: charge.surcharges.sort((a, b) => a.lundi.localeCompare(b.lundi) || b.taux - a.taux),
      chargeEquipe: charge.personnes.filter((L) => L.total > 0).map((L) => ({ id: L.id, nom: L.nom, couleur: L.couleur, heures: L.semaines[0].heures, capacite: L.semaines[0].capacite, taux: L.semaines[0].taux })),
    };
  }

  // Calendrier : tâches (de leur début à leur échéance), jalons, réunions et absences qui touchent la période [debut, fin].
  function elementsCalendrier(etat, { debut, fin, projet = '', personne = '' }, auj) {
    const actifs = new Set(etat.projets.filter((p) => !p.archive && (!projet || p.id === projet)).map((p) => p.id));
    const l = [];
    for (const t of etat.taches) {
      if (!actifs.has(t.projet) || (personne && t.responsable !== personne) || aDesSousTaches(etat, t.id)) continue;
      const d = t.debut || t.echeance, f = t.echeance || t.debut;
      if (!d || f < debut || d > fin) continue;
      l.push({ type: t.jalon ? 'jalon' : 'tache', id: t.id, titre: t.titre, projet: t.projet, debut: t.jalon ? f : d, fin: f, close: estClose(etat, t), retard: !estClose(etat, t) && !!t.echeance && t.echeance < auj, responsable: t.responsable });
    }
    for (const r of etat.reunions || []) {
      if (!actifs.has(r.projet) || !r.date || r.date < debut || r.date > fin || (personne && !r.participants.includes(personne))) continue;
      l.push({ type: 'reunion', id: r.id, titre: r.titre, projet: r.projet, debut: r.date, fin: r.date, heure: r.heure, close: r.statut === 'tenue' });
    }
    for (const p of etat.personnes) {
      if (personne && p.id !== personne) continue;
      for (const a of p.absences || []) if (a.debut <= fin && a.fin >= debut) l.push({ type: 'absence', id: `${p.id}-${a.debut}`, personne: p.id, titre: p.nom, motif: a.motif, debut: a.debut, fin: a.fin });
    }
    const rang = { absence: 0, reunion: 1, jalon: 2, tache: 3 };
    return l.sort((a, b) => a.debut.localeCompare(b.debut) || rang[a.type] - rang[b.type] || (a.heure || '').localeCompare(b.heure || '') || a.titre.localeCompare(b.titre, 'fr'));
  }
  // Éléments d'un jour donné ; mode 'echeance' : une tâche n'apparaît qu'à son échéance (vue mois).
  const elementsDuJour = (l, d, mode = 'duree') => l.filter((x) => (mode === 'echeance' && (x.type === 'tache') ? x.fin === d : x.debut <= d && x.fin >= d));
  // Glisser une tâche ou un jalon dans le calendrier : décalage en jours calendaires, durée gardée, recalage si le projet le demande.
  function deplacerAuCalendrier(etat, type, id, versJour, depuisJour, G, maj = Date.now()) {
    const n = ecart(depuisJour, versJour);
    if (!n) return { deplace: false, recales: [] };
    if (type === 'reunion') {
      const r = (etat.reunions || []).find((x) => x.id === id);
      if (!r) return { deplace: false, recales: [] };
      r.date = ajout(r.date, n); r.maj = maj;
      return { deplace: true, recales: [] };
    }
    const t = etat.taches.find((x) => x.id === id);
    if (!t) return { deplace: false, recales: [] };
    const d = t.debut ? ajout(t.debut, n) : '', f = t.echeance ? ajout(t.echeance, n) : '';
    return { deplace: true, recales: deplacerTache(etat, id, d, f || d, G, maj).filter((x) => x.id !== id) };
  }

  racine.PJT = {
    planModele, instancierModele, tableauDeBord, elementsCalendrier, elementsDuJour, deplacerAuCalendrier,
    iso, versDate, ajout, ecart, lundi, nouvelId, cleNom, nombre,
    ajouterNom, deplacer,
    statutDe, estClose, statutClos, statutOuvert, changerStatut, terminer, rouvrir, decaler,
    etatEcheance, sousTaches, aDesSousTaches, tachesDuProjet, projetsActifs, parOrdre,
    avancementTache, avancementProjet, resumeProjet, santeProjet,
    tachesFiltrees, mesTaches, colonnesKanban, deplacerKanban, rechercher,
    supprimerTache, supprimerProjet, supprimerPersonne, nouvelleTache,
    fusionner, purgerSupprimes,
    normaliserProjet, normaliserTache, normaliserPersonne, normaliserEquipe, normaliserPoste, normaliserDepense, normaliserEtat, versCsv,
    membresProjet, definirMembre, retirerMembre, chargePersonne, donneesOrganigramme, RACINE_PROJET,
    TYPES_LIEN, nettoyerDependances, creeBoucle, ajouterDependance, retirerDependance, successeurs, calendrierProjet, position, datesPosition,
    estAbsent, chargeSemaines, niveauCharge, STATUTS_RISQUE, REPONSES_RISQUE, normaliserRisque, scoreRisque, niveauRisque, risquesDuProjet, matriceRisques,
    normaliserReunion, reunionsDuProjet, reunionPrecedente, etatAction, actionsEnTaches, texteCompteRendu,
    planning, recaler, deplacerTache, poserLigneBase, effacerLigneBase, barresPortefeuille,
    etatBudget, postesDuProjet, depensesDuProjet, mainOeuvre, lignesBudget, regrouperBudget, syntheseBudget, alertesBudget, courbeBudget, versCsvBudget,
  };
})(typeof window !== 'undefined' ? window : globalThis);
