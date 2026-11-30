// Suivi des colis QME · règles métier pures (aucun accès au DOM ni au stockage).
// Chargé tel quel par le navigateur (window.PQT) et par les tests Node (vm).
// Dates locales « AAAA-MM-JJ » ; instants « AAAA-MM-JJTHH:MM » (comparables comme des chaînes).
//
// Un colis : { id, sens: 'recu' | 'envoye', contenu, tiers (expéditeur d'un colis reçu, destinataire d'un colis
// envoyé), plateforme, montant, typeMontant: 'paye' | 'rembourser', relais (booléen), reseau, relaisNom,
// adresse: { libelle, lat, lon, ville, cp }, numero, transporteur, statut, limite (date limite de retrait),
// livraison (date de livraison estimée, facultative, ajoutée le 30/11/2026 : absente des anciennes données),
// historique: [{ statut, le }], note, creeLe }.
// Le dernier statut de la liste du sens clôt le colis (« Terminé », « Livré » par défaut).
(function (racine) {
  'use strict';

  const SENS = ['recu', 'envoye'];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const instant = (d) => `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const versDate = (s) => { const [a, m, j] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, j); };
  const ajout = (s, n) => { const d = versDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const ecart = (a, b) => Math.round((versDate(b) - versDate(a)) / 86400000);
  const nouvelId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const texte = (v, max = 200) => String(v ?? '').trim().slice(0, max);
  const estDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const estInstant = (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(s || ''));
  const cleNom = (s) => texte(s).toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '');

  // ---------- Listes réglables ----------
  // Ajoute un nom à une liste s'il n'y est pas déjà (sans tenir compte de la casse ni des accents).
  function ajouterNom(liste, nom) {
    const n = texte(nom, 60);
    if (!n) return false;
    if (liste.some((x) => cleNom(x) === cleNom(n))) return false;
    liste.push(n);
    return true;
  }
  function deplacer(liste, i, delta) {
    const j = i + delta;
    if (i < 0 || j < 0 || i >= liste.length || j >= liste.length) return false;
    [liste[i], liste[j]] = [liste[j], liste[i]];
    return true;
  }
  // Couleur proposée pour un statut ajouté : celle de son rang, pour que les deux listes restent alignées.
  const couleurDuRang = (rang, couleurs) => couleurs[rang % couleurs.length];

  // ---------- Statuts ----------
  const statutsDe = (etat, sens) => etat.statuts[sens] || [];
  const statutDe = (etat, c) => statutsDe(etat, c.sens).find((s) => s.id === c.statut) || statutsDe(etat, c.sens)[0] || null;
  const rangStatut = (etat, c) => Math.max(0, statutsDe(etat, c.sens).findIndex((s) => s.id === c.statut));
  const statutFinal = (etat, sens) => statutsDe(etat, sens).at(-1) || null;
  const estTermine = (etat, c) => !!statutFinal(etat, c.sens) && c.statut === statutFinal(etat, c.sens).id;
  // Prêt au retrait (reçu) : avant-dernier statut d'un colis en relais. Sert à l'alerte de date limite.
  const enAttenteDeRetrait = (etat, c) => !!c.relais && !estTermine(etat, c);

  // Change le statut et date le changement dans l'historique (aucune entrée si le statut ne change pas).
  function changerStatut(c, statut, le) {
    if (c.statut === statut) return false;
    c.statut = statut;
    c.historique.push({ statut, le });
    return true;
  }

  // ---------- Date limite de retrait ----------
  // Jours restants avant la date limite : 0 = c'est aujourd'hui, négatif = dépassée.
  const joursRestants = (limite, auj) => (estDate(limite) ? ecart(auj, limite) : null);
  function alerteRetrait(etat, c, auj, seuil = 2) {
    if (!enAttenteDeRetrait(etat, c) || !estDate(c.limite)) return null;
    const j = joursRestants(c.limite, auj);
    return { jours: j, niveau: j < 0 ? 'depassee' : j <= seuil ? 'urgente' : 'ok' };
  }
  function compteRebours(j) {
    if (j === null || j === undefined) return '';
    if (j < -1) return `dépassée de ${-j} jours`;
    if (j === -1) return 'dépassée depuis hier';
    if (j === 0) return 'dernier jour aujourd\'hui';
    if (j === 1) return 'plus que demain';
    return `encore ${j} jours`;
  }

  // ---------- Livraison estimée ----------
  // En retard : date estimée passée (avant aujourd'hui) et colis pas encore au statut final. Exception : un colis
  // reçu en relais déjà à l'avant-dernière étape (« Prêt au retrait ») est livré au relais ; il relève de l'alerte de
  // date limite de retrait, pas d'un retard de livraison.
  function retardLivraison(etat, c, auj) {
    if (!estDate(c.livraison) || estTermine(etat, c)) return null;
    if (c.sens === 'recu' && c.relais && rangStatut(etat, c) >= statutsDe(etat, c.sens).length - 2) return null;
    const j = ecart(c.livraison, auj);
    return j > 0 ? j : null;
  }

  // ---------- Calendrier ----------
  const premierDuMois = (s) => `${String(s).slice(0, 7)}-01`;
  const moisSuivant = (s, n) => { const d = versDate(premierDuMois(s)); d.setMonth(d.getMonth() + n); return iso(d); };
  // Semaines complètes (lundi → dimanche) qui couvrent le mois : 4 à 6 lignes de 7 dates.
  function grilleMois(premier) {
    const d = versDate(premierDuMois(premier));
    const decalage = (d.getDay() + 6) % 7;
    const debut = ajout(iso(d), -decalage);
    const nbJours = ecart(iso(d), moisSuivant(premier, 1));
    const total = Math.ceil((decalage + nbJours) / 7) * 7;
    const semaines = [];
    for (let i = 0; i < total; i++) { if (i % 7 === 0) semaines.push([]); semaines.at(-1).push(ajout(debut, i)); }
    return semaines;
  }
  // Colis visibles regroupés par date de livraison estimée ({ 'AAAA-MM-JJ': [colis…] }), triés par contenu.
  function colisParJour(liste) {
    const jours = {};
    for (const c of liste) { if (!estDate(c.livraison)) continue; (jours[c.livraison] ||= []).push(c); }
    for (const k of Object.keys(jours)) jours[k].sort((a, b) => a.contenu.localeCompare(b.contenu, 'fr'));
    return jours;
  }

  // ---------- Kanban ----------
  // Une colonne par statut du sens, dans l'ordre des réglages ; colis triés par livraison estimée puis contenu.
  function colonnesKanban(etat, sens, liste) {
    const tri = (a, b) => (a.livraison || '9999').localeCompare(b.livraison || '9999') || a.contenu.localeCompare(b.contenu, 'fr');
    return statutsDe(etat, sens).map((statut, rang) => ({ statut, rang, final: rang === statutsDe(etat, sens).length - 1, colis: liste.filter((c) => c.sens === sens && c.statut === statut.id).sort(tri) }));
  }

  // ---------- Suivi ----------
  function lienSuivi(transporteur, numero) {
    if (!transporteur?.lien) return '';
    const n = texte(numero, 60).replace(/\s+/g, '');
    if (transporteur.lien.includes('{n}')) return n ? transporteur.lien.replaceAll('{n}', encodeURIComponent(n)) : '';
    return transporteur.lien;
  }

  // ---------- Statistiques ----------
  // Délai d'un colis clos : jours entre sa première étape datée et son passage au statut final.
  function delai(etat, c) {
    if (!estTermine(etat, c) || c.historique.length < 2) return null;
    const fin = [...c.historique].reverse().find((h) => h.statut === c.statut);
    const debut = c.historique[0];
    if (!fin || !debut || fin.le < debut.le) return null;
    return ecart(debut.le, fin.le);
  }
  // Moyenne des délais regroupés par une clé (transporteur, relais), du plus rapide au plus lent.
  function statsDelais(etat, cle, sens = null) {
    const groupes = new Map();
    for (const c of etat.colis) {
      if (sens && c.sens !== sens) continue;
      const d = delai(etat, c);
      if (d === null) continue;
      const k = cle(c);
      if (!k) continue;
      const g = groupes.get(k) || { nom: k, n: 0, total: 0, min: Infinity, max: -Infinity };
      g.n += 1; g.total += d; g.min = Math.min(g.min, d); g.max = Math.max(g.max, d);
      groupes.set(k, g);
    }
    return [...groupes.values()].map((g) => ({ nom: g.nom, n: g.n, moyenne: Math.round((g.total / g.n) * 10) / 10, min: g.min, max: g.max }))
      .sort((a, b) => a.moyenne - b.moyenne || b.n - a.n || a.nom.localeCompare(b.nom, 'fr'));
  }
  const nomRelais = (c) => (c.relais && c.relaisNom ? `${c.relaisNom}${c.adresse?.ville ? ` (${c.adresse.ville})` : ''}` : '');
  function totaux(etat, sens = null) {
    const liste = etat.colis.filter((c) => !sens || c.sens === sens);
    const somme = (t) => liste.filter((c) => c.typeMontant === t && Number.isFinite(c.montant)).reduce((s, c) => s + c.montant, 0);
    return { nombre: liste.length, enCours: liste.filter((c) => !estTermine(etat, c)).length, paye: somme('paye'), rembourser: somme('rembourser') };
  }

  // ---------- Carte ----------
  const aUnPoint = (c) => Number.isFinite(c.adresse?.lat) && Number.isFinite(c.adresse?.lon);
  // Même relais ou même adresse : même point arrondi à 4 décimales (une dizaine de mètres).
  const cleLieu = (c) => `${c.adresse.lat.toFixed(4)},${c.adresse.lon.toFixed(4)}`;
  function colisVisibles(etat, filtre = 'tous', masquerTermines = false) {
    return etat.colis.filter((c) => (filtre === 'tous' || c.sens === filtre) && !(masquerTermines && estTermine(etat, c)));
  }
  function grouperParLieu(liste) {
    const groupes = new Map();
    for (const c of liste) {
      if (!aUnPoint(c)) continue;
      const k = cleLieu(c);
      if (!groupes.has(k)) groupes.set(k, { cle: k, lat: c.adresse.lat, lon: c.adresse.lon, colis: [] });
      groupes.get(k).colis.push(c);
    }
    return [...groupes.values()];
  }
  // Forme de l'épingle : goutte pour un lieu où l'on reçoit, carré pour un lieu où l'on envoie, mixte si les deux.
  function formeGroupe(g) {
    const sens = new Set(g.colis.map((c) => c.sens));
    return sens.size > 1 ? 'mixte' : sens.has('envoye') ? 'carre' : 'goutte';
  }
  // Couleur d'un groupe : celle du colis le moins avancé (le plus en attente d'une action).
  function colisPrioritaire(etat, g) {
    return [...g.colis].sort((a, b) => Number(estTermine(etat, a)) - Number(estTermine(etat, b))
      || (a.limite || '9999').localeCompare(b.limite || '9999') || rangStatut(etat, b) - rangStatut(etat, a))[0];
  }

  // ---------- Normalisation (tolère les anciennes versions et les fichiers importés) ----------
  function normaliserStatuts(liste, defaut, couleurs) {
    const ids = couleurs.map((c) => c.id);
    const vus = new Set();
    const sortie = (Array.isArray(liste) && liste.length ? liste : defaut).map((s, i) => {
      let id = texte(s?.id, 40) || nouvelId();
      while (vus.has(id)) id = nouvelId();
      vus.add(id);
      return { id, nom: texte(s?.nom, 40) || `Statut ${i + 1}`, couleur: ids.includes(s?.couleur) ? s.couleur : couleurDuRang(i, couleurs).id };
    });
    return sortie;
  }
  function normaliserColis(c, etat, auj) {
    const sens = SENS.includes(c?.sens) ? c.sens : 'recu';
    const statuts = statutsDe(etat, sens);
    const a = c?.adresse || {};
    const lat = Number(a.lat), lon = Number(a.lon);
    const sortie = {
      id: texte(c?.id, 40) || nouvelId(),
      sens,
      contenu: texte(c?.contenu, 120),
      tiers: texte(c?.tiers, 80),
      plateforme: texte(c?.plateforme, 60),
      montant: Number.isFinite(Number(c?.montant)) && c?.montant !== '' && c?.montant !== null ? Math.round(Number(c.montant) * 100) / 100 : null,
      typeMontant: c?.typeMontant === 'rembourser' ? 'rembourser' : 'paye',
      relais: !!c?.relais,
      reseau: texte(c?.reseau, 60),
      relaisNom: texte(c?.relaisNom, 80),
      adresse: { libelle: texte(a.libelle, 160), ville: texte(a.ville, 60), cp: texte(a.cp, 10), lat: Number.isFinite(lat) && a.lat !== null && a.lat !== '' ? lat : null, lon: Number.isFinite(lon) && a.lon !== null && a.lon !== '' ? lon : null },
      numero: texte(c?.numero, 60),
      transporteur: texte(c?.transporteur, 40),
      statut: statuts.some((s) => s.id === c?.statut) ? c.statut : statuts[0]?.id,
      limite: estDate(c?.limite) ? c.limite : '',
      livraison: estDate(c?.livraison) ? c.livraison : '',
      historique: (Array.isArray(c?.historique) ? c.historique : []).filter((h) => estInstant(h?.le) && statuts.some((s) => s.id === h.statut)).map((h) => ({ statut: h.statut, le: h.le })),
      note: texte(c?.note, 400),
      creeLe: estDate(c?.creeLe) ? c.creeLe : auj,
    };
    sortie.historique.sort((x, y) => x.le.localeCompare(y.le));
    if (!sortie.historique.length) sortie.historique.push({ statut: sortie.statut, le: `${sortie.creeLe}T12:00` });
    if (!sortie.relais) { sortie.reseau = ''; sortie.relaisNom = ''; sortie.limite = ''; }
    return sortie;
  }
  function normaliserEtat(d, auj, base) {
    const e = d && typeof d === 'object' ? d : {};
    const listeNoms = (v, defaut) => { const l = []; (Array.isArray(v) ? v : defaut).forEach((x) => ajouterNom(l, x)); return l; };
    const etat = {
      version: 1,
      prenom: texte(e.prenom, 40),
      tutorielVu: !!e.tutorielVu,
      statuts: {
        recu: normaliserStatuts(e.statuts?.recu, base.statuts.recu, base.couleurs),
        envoye: normaliserStatuts(e.statuts?.envoye, base.statuts.envoye, base.couleurs),
      },
      reseaux: listeNoms(e.reseaux, base.reseaux),
      expediteurs: listeNoms(e.expediteurs, base.expediteurs),
      plateformes: listeNoms(e.plateformes, base.plateformes),
      transporteurs: (Array.isArray(e.transporteurs) ? e.transporteurs : base.transporteurs).map((t) => ({ id: texte(t?.id, 40) || nouvelId(), nom: texte(t?.nom, 60) || 'Transporteur', lien: /^https:\/\//.test(String(t?.lien || '')) ? texte(t.lien, 300) : '' })),
      colis: [],
    };
    if (e.majLe) etat.majLe = e.majLe;
    etat.colis = (Array.isArray(e.colis) ? e.colis : []).map((c) => normaliserColis(c, etat, auj));
    return etat;
  }

  // Ordre d'affichage : alertes de retrait d'abord, puis colis en cours (le plus récent d'abord), puis clos.
  function trier(etat, liste, auj) {
    const poids = (c) => { const a = alerteRetrait(etat, c, auj); return a && a.niveau !== 'ok' ? 0 : estTermine(etat, c) ? 2 : 1; };
    const dernier = (c) => c.historique.at(-1)?.le || '';
    return [...liste].sort((a, b) => poids(a) - poids(b) || (poids(a) === 0 ? a.limite.localeCompare(b.limite) : dernier(b).localeCompare(dernier(a))));
  }

  function versCsv(etat) {
    const champ = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const tete = ['Sens', 'Contenu', 'Expéditeur ou destinataire', 'Plateforme', 'Montant', 'Type de montant', 'Statut', 'Point relais', 'Réseau', 'Relais', 'Adresse', 'Transporteur', 'Numéro de suivi', 'Date limite de retrait', 'Livraison estimée', 'Créé le', 'Délai (jours)'];
    const lignes = etat.colis.map((c) => [c.sens === 'recu' ? 'Reçu' : 'Envoyé', c.contenu, c.tiers, c.plateforme, c.montant === null ? '' : String(c.montant).replace('.', ','), c.montant === null ? '' : c.typeMontant === 'paye' ? 'Payé' : 'À rembourser',
      statutDe(etat, c)?.nom, c.relais ? 'oui' : 'non', c.reseau, c.relaisNom, c.adresse.libelle, etat.transporteurs.find((t) => t.id === c.transporteur)?.nom || '', c.numero, c.limite, c.livraison, c.creeLe, delai(etat, c) ?? '']);
    return [tete, ...lignes].map((l) => l.map(champ).join(';')).join('\n');
  }

  racine.PQT = {
    SENS, iso, instant, versDate, ajout, ecart, nouvelId, cleNom,
    ajouterNom, deplacer, couleurDuRang,
    statutsDe, statutDe, rangStatut, statutFinal, estTermine, enAttenteDeRetrait, changerStatut,
    joursRestants, alerteRetrait, compteRebours, lienSuivi,
    colonnesKanban, retardLivraison, premierDuMois, moisSuivant, grilleMois, colisParJour,
    delai, statsDelais, nomRelais, totaux,
    aUnPoint, cleLieu, colisVisibles, grouperParLieu, formeGroupe, colisPrioritaire,
    normaliserColis, normaliserEtat, trier, versCsv,
  };
})(typeof window !== 'undefined' ? window : globalThis);
