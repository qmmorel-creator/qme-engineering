// Organigramme QME · règles métier pures (aucun accès au DOM ni au stockage).
// Chargé tel quel par le navigateur (window.RGN) et par les tests Node (vm).
//
// Une personne (ou un poste) : { id, nom, poste, unites: [ids] (la première est l'unité principale),
// manager (responsable hiérarchique, id ou null), fonctionnels: [ids] (responsables fonctionnels, en pointillés),
// statut, temps (pourcentage d'un temps plein, facultatif), email, tel, photo (data URL), vacant (poste à pourvoir),
// interimPar (id de la personne qui assure l'intérim d'un poste vacant), note }.
// Une unité : { id, nom, type, parent (unité mère ou null), responsable (id d'une personne ou null), couleur, mission }.
(function (racine) {
  'use strict';

  const nouvelId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const cleNom = (s) => sansAccent(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const texte = (v, max = 200) => String(v ?? '').trim().slice(0, max);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nombreTexte = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
  const pluriel = (n, s, p) => `${String(n).replace('.', ',')} ${n > 1 ? (p || s + 's') : s}`;

  function initiales(nom) {
    const mots = String(nom || '').trim().split(/[\s-]+/).filter(Boolean);
    if (!mots.length) return '?';
    return (mots[0][0] + (mots.length > 1 ? mots[mots.length - 1][0] : '')).toUpperCase();
  }

  // ---------- Normalisation (tolérante aux fichiers anciens, importés ou abîmés) ----------
  function normaliserPersonne(p, B) {
    const statuts = B.statuts.map((s) => s.id);
    const temps = p?.temps === '' || p?.temps == null ? null : Math.max(1, Math.min(100, Math.round(Number(p.temps)) || 100));
    return {
      id: texte(p?.id, 40) || nouvelId(),
      nom: texte(p?.nom, 80),
      poste: texte(p?.poste, 120),
      unites: Array.isArray(p?.unites) ? [...new Set(p.unites.map(String))] : [],
      manager: p?.manager ? String(p.manager) : null,
      fonctionnels: Array.isArray(p?.fonctionnels) ? [...new Set(p.fonctionnels.map(String))] : [],
      statut: statuts.includes(p?.statut) ? p.statut : statuts[0],
      temps,
      email: texte(p?.email, 120),
      tel: texte(p?.tel, 40),
      photo: typeof p?.photo === 'string' && p.photo.startsWith('data:image/') && p.photo.length < 60000 ? p.photo : '',
      vacant: !!p?.vacant,
      interimPar: p?.interimPar ? String(p.interimPar) : null,
      note: texte(p?.note, 1000),
    };
  }

  function normaliserUnite(u, B) {
    const types = B.typesUnite.map((t) => t.id);
    const couleurs = B.couleurs.map((c) => c.id);
    return {
      id: texte(u?.id, 40) || nouvelId(),
      nom: texte(u?.nom, 80) || 'Unité sans nom',
      type: types.includes(u?.type) ? u.type : 'service',
      parent: u?.parent ? String(u.parent) : null,
      responsable: u?.responsable ? String(u.responsable) : null,
      couleur: couleurs.includes(u?.couleur) ? u.couleur : couleurs[0],
      mission: texte(u?.mission, 400),
    };
  }

  function normaliserEtat(d, B) {
    const m = B.modeles.find((x) => x.id === d?.modele) || B.modeles.find((x) => x.id === 'entreprise');
    const v = d?.vocab || {};
    const e = {
      id: texte(d?.id, 40) || nouvelId(),
      nom: texte(d?.nom, 80),
      modele: m.id,
      vocab: {
        unite: texte(v.unite, 30) || m.vocab.unite,
        unites: texte(v.unites, 30) || m.vocab.unites,
        membre: texte(v.membre, 30) || m.vocab.membre,
        membres: texte(v.membres, 30) || m.vocab.membres,
      },
      unites: (Array.isArray(d?.unites) ? d.unites : []).map((u) => normaliserUnite(u, B)),
      personnes: (Array.isArray(d?.personnes) ? d.personnes : []).map((p) => normaliserPersonne(p, B)),
      tutorielVu: !!d?.tutorielVu,
    };
    if (d?.majLe) e.majLe = d.majLe;
    // Doublons d'identifiants : le second reçoit un nouvel identifiant.
    for (const liste of [e.unites, e.personnes]) {
      const vus = new Set();
      for (const x of liste) { if (vus.has(x.id)) x.id = nouvelId(); vus.add(x.id); }
    }
    const pIds = new Set(e.personnes.map((p) => p.id));
    const uIds = new Set(e.unites.map((u) => u.id));
    for (const p of e.personnes) {
      p.unites = p.unites.filter((id) => uIds.has(id));
      if (p.manager === p.id || !pIds.has(p.manager)) p.manager = null;
      p.fonctionnels = p.fonctionnels.filter((id) => id !== p.id && id !== p.manager && pIds.has(id));
      if (!p.vacant || p.interimPar === p.id || !pIds.has(p.interimPar)) p.interimPar = null;
    }
    for (const u of e.unites) {
      if (!uIds.has(u.parent) || u.parent === u.id) u.parent = null;
      if (!pIds.has(u.responsable)) u.responsable = null;
    }
    // Boucle entre unités (A dans B dans A) : la première rencontrée est détachée.
    for (const u of e.unites) {
      const vus = new Set([u.id]);
      let x = u;
      while (x.parent) {
        if (vus.has(x.parent)) { x.parent = null; break; }
        vus.add(x.parent);
        x = e.unites.find((y) => y.id === x.parent);
      }
    }
    return e;
  }

  // Compte : plusieurs organigrammes distincts (01/12/2026). { organigrammes: [état…], actif, tutorielVu, majLe }.
  // Les données de l'ancien format (un seul organigramme à la racine) deviennent le premier organigramme.
  function normaliserCompte(d, B) {
    const ancien = d && typeof d === 'object' && !Array.isArray(d.organigrammes) && (Array.isArray(d.personnes) || Array.isArray(d.unites) || !!d.nom);
    const sources = Array.isArray(d?.organigrammes) ? d.organigrammes : ancien ? [d] : [];
    const organigrammes = sources.slice(0, 50).map((o) => { const x = normaliserEtat(o, B); delete x.majLe; delete x.tutorielVu; return x; });
    const vus = new Set();
    for (const o of organigrammes) { if (vus.has(o.id)) o.id = nouvelId(); vus.add(o.id); }
    const c = { organigrammes, actif: organigrammes.some((o) => o.id === d?.actif) ? d.actif : organigrammes[0]?.id || null, tutorielVu: !!d?.tutorielVu, style: d?.style === 'blocs' ? 'blocs' : 'encadree' };
    if (d?.majLe) c.majLe = d.majLe;
    return c;
  }

  // ---------- Hiérarchie ----------
  const personne = (e, id) => e.personnes.find((p) => p.id === id) || null;
  const unite = (e, id) => e.unites.find((u) => u.id === id) || null;
  const enfants = (e, id) => e.personnes.filter((p) => p.manager === id);
  const racines = (e) => e.personnes.filter((p) => !p.manager);
  const sousUnites = (e, id) => e.unites.filter((u) => u.parent === id);

  // ---------- Hiérarchie affichée : rattachements par défaut et blocs de lots ----------
  // Chaque unité de type « lot » forme un bloc (identifiant `lot:<unité>`) où sont rangées ses personnes (décision de
  // Quentin du 01/12/2026). Dans un lot : une personne sans responsable du lot va sous le responsable du lot (ou de
  // son équipe dans le lot), à défaut directement sous le bloc ; le bloc se place sous le responsable hors lot, le
  // supérieur hors lot de ses membres, ou le responsable de l'unité mère. Hors lot : une personne sans supérieur est
  // rattachée au responsable de son unité, à défaut de l'unité mère (décision du 01/12/2026).
  const PREFIXE_BLOC = 'lot:';
  const estBloc = (id) => typeof id === 'string' && id.startsWith(PREFIXE_BLOC);
  const idBloc = (uniteId) => PREFIXE_BLOC + uniteId;
  function hierarchie(e) {
    const parId = new Map(e.personnes.map((p) => [p.id, p]));
    const unites = new Map(e.unites.map((u) => [u.id, u]));
    const lotDe = (p) => {
      const vus = new Set();
      for (let u = unites.get(p?.unites[0]); u && !vus.has(u.id); u = unites.get(u.parent)) { if (u.type === 'lot') return u.id; vus.add(u.id); }
      return null;
    };
    const lotP = new Map(e.personnes.map((p) => [p.id, lotDe(p)]));
    const parent = new Map(), defaut = new Map(), implicites = new Set();
    const remonteA = (depart, cible) => { const vus = new Set(); for (let x = depart; x && !vus.has(x); x = parent.get(x) ?? parId.get(x)?.manager ?? null) { if (x === cible) return true; vus.add(x); } return false; };
    const valide = (id) => !!id && parId.has(id);
    // 1. Personnes rangées dans un lot.
    for (const p of e.personnes) {
      const L = lotP.get(p.id);
      if (!L) continue;
      const m = valide(p.manager) ? p.manager : null;
      if (m && lotP.get(m) === L) { parent.set(p.id, m); continue; }
      if (m) { parent.set(p.id, idBloc(L)); continue; }
      const vus = new Set();
      let fait = false;
      for (let u = unites.get(p.unites[0]); u && !vus.has(u.id); u = unites.get(u.parent)) {
        vus.add(u.id);
        const r = u.responsable;
        if (valide(r) && r !== p.id && lotP.get(r) === L && !remonteA(r, p.id)) { parent.set(p.id, r); defaut.set(p.id, { manager: r, unite: u.id }); implicites.add(p.id); fait = true; break; }
        if (u.id === L) break;
      }
      if (!fait) { parent.set(p.id, idBloc(L)); defaut.set(p.id, { manager: null, unite: L, bloc: true }); }
    }
    // 2. Personnes hors lot : leur supérieur, sinon le responsable de leur unité ou d'une unité mère.
    for (const p of e.personnes) {
      if (lotP.get(p.id)) continue;
      if (valide(p.manager)) { parent.set(p.id, p.manager); continue; }
      const vus = new Set();
      for (let u = unites.get(p.unites[0]); u && !vus.has(u.id); u = unites.get(u.parent)) {
        vus.add(u.id);
        const r = u.responsable;
        if (valide(r) && r !== p.id && !remonteA(r, p.id)) { parent.set(p.id, r); defaut.set(p.id, { manager: r, unite: u.id }); implicites.add(p.id); break; }
      }
      if (!parent.has(p.id)) parent.set(p.id, null);
    }
    // 3. Blocs de lots (même vides) et leur place.
    const blocs = [];
    for (const u of e.unites) {
      if (u.type !== 'lot') continue;
      const id = idBloc(u.id);
      const membres = e.personnes.filter((p) => lotP.get(p.id) === u.id);
      const R = valide(u.responsable) ? u.responsable : null;
      let cand = null;
      if (R && lotP.get(R) !== u.id) cand = R;
      else if (R && valide(parId.get(R).manager) && lotP.get(parId.get(R).manager) !== u.id) cand = parId.get(R).manager;
      if (!cand) {
        const compte = new Map();
        for (const p of membres) if (valide(p.manager) && lotP.get(p.manager) !== u.id) compte.set(p.manager, (compte.get(p.manager) || 0) + 1);
        cand = [...compte].sort((x, y) => y[1] - x[1])[0]?.[0] || null;
      }
      if (!cand) {
        const vus = new Set([u.id]);
        for (let m = unites.get(u.parent); m && !vus.has(m.id); m = unites.get(m.parent)) {
          vus.add(m.id);
          if (m.type === 'lot') { cand = idBloc(m.id); break; }
          if (valide(m.responsable) && lotP.get(m.responsable) !== u.id) { cand = m.responsable; break; }
        }
      }
      parent.set(id, cand);
      blocs.push({ id, unite: u.id, responsable: R, membres: membres.length });
    }
    // 4. Un bloc ne peut pas se retrouver sous lui-même : sa place est alors coupée.
    for (const b of blocs) {
      const vus = new Set([b.id]);
      for (let x = parent.get(b.id); x; x = parent.get(x)) {
        if (x === b.id) { parent.set(b.id, null); break; }
        if (vus.has(x)) break;
        vus.add(x);
      }
    }
    return { parent, defaut, implicites, blocs, lotDe: lotP };
  }
  // Personnes sans supérieur désigné : { manager (ou null), unite, bloc (rangée directement dans le bloc du lot) }.
  const rattachementsParDefaut = (e) => hierarchie(e).defaut;
  // Place de chaque personne et de chaque bloc de lot dans l'arbre affiché (Map id → id parent ou null).
  const managersEffectifs = (e) => hierarchie(e).parent;

  // Responsables hiérarchiques au-dessus d'une personne, du plus proche au plus haut (arrêt sur boucle).
  // `mgr` (facultatif) : Map des places effectives (managersEffectifs), blocs de lots traversés sans être comptés.
  function chaine(e, id, mgr = null) {
    const res = [];
    const vus = new Set([id]);
    if (mgr) {
      for (let x = mgr.get(id); x && !vus.has(x); x = mgr.get(x)) { vus.add(x); const p = personne(e, x); if (p) res.push(p); }
      return res;
    }
    let p = personne(e, id);
    while (p && p.manager && !vus.has(p.manager)) {
      vus.add(p.manager);
      p = personne(e, p.manager);
      if (p) res.push(p);
    }
    return res;
  }

  // Toutes les personnes sous `id` (personne ou bloc), sans boucle infinie.
  function descendants(e, id, mgr = null) {
    const res = [];
    const vus = new Set([id]);
    const pile = [id];
    let enf = null;
    if (mgr) { enf = new Map(); for (const [k, v] of mgr) if (v) { if (!enf.has(v)) enf.set(v, []); enf.get(v).push(k); } }
    while (pile.length) {
      const x = pile.pop();
      const cs = enf ? (enf.get(x) || []) : enfants(e, x).map((c) => c.id);
      for (const c of cs) if (!vus.has(c)) { vus.add(c); const p = personne(e, c); if (p) res.push(p); pile.push(c); }
    }
    return res;
  }

  // Rattacher `id` sous `manager` créerait-il une boucle (manager = id ou un de ses subordonnés) ?
  const creeBoucle = (e, id, manager) => !!manager && (manager === id || descendants(e, id).some((p) => p.id === manager));

  function rattacher(e, id, manager) {
    const p = personne(e, id);
    if (!p) return 'Personne introuvable.';
    if (manager && !personne(e, manager)) return 'Responsable introuvable.';
    if (creeBoucle(e, id, manager)) return 'Impossible : ce rattachement créerait une boucle (une personne au-dessus d\'elle-même).';
    p.manager = manager || null;
    p.fonctionnels = p.fonctionnels.filter((f) => f !== p.manager);
    return null;
  }

  // Supprimer une personne : ses subordonnés remontent à son propre responsable, les liens vers elle disparaissent.
  function supprimerPersonne(e, id) {
    const p = personne(e, id);
    if (!p) return;
    for (const c of e.personnes) {
      if (c.manager === id) c.manager = p.manager;
      c.fonctionnels = c.fonctionnels.filter((f) => f !== id && f !== c.manager);
      if (c.interimPar === id) c.interimPar = null;
    }
    for (const u of e.unites) if (u.responsable === id) u.responsable = null;
    e.personnes = e.personnes.filter((x) => x.id !== id);
  }

  function supprimerUnite(e, id) {
    const u = unite(e, id);
    if (!u) return;
    for (const s of e.unites) if (s.parent === id) s.parent = u.parent;
    for (const p of e.personnes) p.unites = p.unites.filter((x) => x !== id);
    e.unites = e.unites.filter((x) => x.id !== id);
  }

  // Unité et toutes ses sous-unités (identifiants).
  function arbreUnite(e, id) {
    const res = [id];
    for (let i = 0; i < res.length; i++) for (const s of sousUnites(e, res[i])) if (!res.includes(s.id)) res.push(s.id);
    return res;
  }
  const membres = (e, id, avecSous = false) => {
    const ids = avecSous ? arbreUnite(e, id) : [id];
    return e.personnes.filter((p) => p.unites.some((u) => ids.includes(u)));
  };
  // Unités dans l'ordre de l'arbre (mère puis filles), avec leur profondeur.
  function unitesOrdonnees(e) {
    const res = [];
    const vus = new Set();
    const visiter = (u, prof) => { if (vus.has(u.id)) return; vus.add(u.id); res.push({ unite: u, prof }); sousUnites(e, u.id).forEach((s) => visiter(s, prof + 1)); };
    e.unites.filter((u) => !u.parent).forEach((u) => visiter(u, 0));
    e.unites.forEach((u) => visiter(u, 0));
    return res;
  }

  // ---------- Boucles et alertes ----------
  function boucles(e) {
    const dans = new Set();
    for (const p of e.personnes) {
      const vus = [p.id];
      let x = p;
      while (x && x.manager) {
        const i = vus.indexOf(x.manager);
        if (i >= 0) { vus.slice(i).forEach((id) => dans.add(id)); break; }
        vus.push(x.manager);
        x = personne(e, x.manager);
      }
    }
    return [...dans];
  }

  // Têtes légitimes sans responsable : la seule racine, ou les responsables d'unités de premier niveau.
  function tetes(e) {
    const mgr = managersEffectifs(e);
    const r = e.personnes.filter((p) => !mgr.get(p.id));
    if (r.length <= 1) return new Set(r.map((p) => p.id));
    const resp = new Set(e.unites.filter((u) => !u.parent && u.responsable).map((u) => u.responsable));
    const t = r.filter((p) => resp.has(p.id));
    if (t.length) return new Set(t.map((p) => p.id));
    const grande = r.reduce((m, p) => (descendants(e, p.id, mgr).length > descendants(e, m.id, mgr).length ? p : m), r[0]);
    return new Set([grande.id]);
  }

  // Personnes « sans rattachement » : aucun responsable, personne sous elles, et pas tête de l'organigramme.
  // Elles sont rangées à part, à côté de l'arbre, au lieu d'y flotter seules.
  function isoles(e) {
    const t = tetes(e);
    const mgr = managersEffectifs(e);
    const avecEquipe = new Set([...mgr.values()].filter(Boolean));
    return e.personnes.filter((p) => !mgr.get(p.id) && !t.has(p.id) && !avecEquipe.has(p.id));
  }

  // ---------- Taille des cartes : rien n'est jamais tronqué ----------
  // Largeurs moyennes d'un caractère (Outfit), un peu majorées : nom 15 px gras, poste 13 px, unité 12 px.
  const CAR = { nom: 8.6, poste: 7.3, unite: 6.9 };
  // Découpe un texte en lignes d'au plus `largeur` px (estimation), sans jamais couper un mot sauf s'il est trop long.
  function lignes(t, largeur, parCar) {
    const max = Math.max(4, Math.floor(largeur / parCar));
    const res = [];
    let cur = '';
    for (let mot of String(t || '').split(/\s+/).filter(Boolean)) {
      while (mot.length > max) { if (cur) { res.push(cur); cur = ''; } res.push(mot.slice(0, max)); mot = mot.slice(max); }
      if (!cur) cur = mot; else if ((cur + ' ' + mot).length <= max) cur += ' ' + mot; else { res.push(cur); cur = mot; }
    }
    if (cur) res.push(cur);
    return res;
  }
  const texteCarte = (e, p) => ({
    nom: p.vacant ? (p.poste || 'Poste à pourvoir') : (p.nom || 'Sans nom'),
    poste: p.vacant ? `À pourvoir${p.interimPar && personne(e, p.interimPar) ? ` · intérim : ${personne(e, p.interimPar).nom}` : ''}` : p.poste,
    unite: (() => { const u = unite(e, p.unites[0]); return u ? `${u.nom}${p.unites.length > 1 ? ` +${p.unites.length - 1}` : ''}` : ''; })(),
  });
  // Texte d'un bloc de lot (mêmes trois lignes qu'une carte) : nom du lot, responsable, effectif.
  const texteBloc = (e, b) => {
    const u = unite(e, b.unite), r = personne(e, b.responsable);
    return { nom: u?.nom || 'Lot', poste: r ? `Responsable : ${r.vacant ? r.poste || 'à pourvoir' : r.nom || r.poste}` : 'Sans responsable de lot', unite: `Lot · ${pluriel(b.membres, 'personne')}` };
  };
  const PAD_BLOC = 10;
  // Panneau d'un lot pour les exports : bandeau (tete px) puis lignes { id, niv, h } ; mesures du rendu SVG.
  const P_NOM = 7.9, P_POSTE = 6.7;
  function panneauLot(e, b, lignesP, W) {
    const t = texteBloc(e, b);
    const tete = Math.round(36 + lignes(t.nom.toUpperCase(), W - 28, CAR.nom + 1.4).length * 21 + lignes(t.poste, W - 28, CAR.poste).length * 16.5);
    const rangs = lignesP.map(({ id, niv }) => {
      const p = personne(e, id), x = texteCarte(e, p), l = W - 30 - Math.min(niv, 4) * 14;
      return { id, niv, h: Math.round(14 + lignes(x.nom, l, P_NOM).length * 18 + (x.poste ? lignes(x.poste, l, P_POSTE).length * 15 : 0)) };
    });
    return { tete, rangs, h: tete + rangs.reduce((s, r) => s + r.h, 0) + (rangs.length ? 6 : 0) };
  }
  const MARGE_TEXTE = 96; // liseré, avatar, espaces et boutons de la carte
  // Largeur commune la plus petite (232 à 320 px) où chaque nom tient sur une ligne ; la hauteur suit le nombre de lignes.
  function tailleCartes(e, liste = e.personnes, autres = []) {
    const textes = [...liste.map((p) => texteCarte(e, p)), ...autres];
    const besoin = (w) => {
      const l = w - MARGE_TEXTE;
      let n = 1, po = 0, un = 0;
      for (const t of textes) {
        n = Math.max(n, lignes(t.nom, l, CAR.nom).length);
        po = Math.max(po, lignes(t.poste, l, CAR.poste).length);
        un = Math.max(un, lignes(t.unite, l, CAR.unite).length);
      }
      return { n, po, un };
    };
    let w = 232, b = besoin(w);
    while (w < 320 && (b.n > 1 || b.po > 2 || b.un > 1)) { w += 8; b = besoin(w); }
    return { w, h: Math.round(20 + b.n * 19 + b.po * 16.5 + b.un * 15), lignes: b };
  }

  const titre = (p) => (p ? (p.vacant ? p.poste || 'poste à pourvoir' : p.nom || p.poste) : '');
  // Alertes de cohérence : { type, gravite (1 info, 2 à voir, 3 à corriger), texte, personne?, unite? }.
  function alertes(e, nomUnite = 'unité') {
    const res = [];
    for (const id of boucles(e)) {
      const p = personne(e, id);
      res.push({ type: 'boucle', gravite: 3, texte: `${p.nom || p.poste} est dans une boucle hiérarchique : choisis un autre responsable.`, personne: id });
    }
    const t = tetes(e);
    const enBoucle = new Set(boucles(e));
    const seuls = new Set(isoles(e).map((p) => p.id));
    const def = rattachementsParDefaut(e);
    for (const p of racines(e)) {
      if (t.has(p.id) || enBoucle.has(p.id)) continue;
      const d = def.get(p.id);
      if (d?.bloc && unite(e, d.unite)?.responsable === p.id) continue; // responsable de son lot : à sa place
      if (d?.bloc) { res.push({ type: 'rattache-par-defaut', gravite: 1, texte: `${p.vacant ? `Poste « ${p.poste} »` : p.nom || p.poste} : sans responsable, rangé(e) dans le bloc du lot ${unite(e, d.unite).nom}.`, personne: p.id }); continue; }
      if (d) { res.push({ type: 'rattache-par-defaut', gravite: 1, texte: `${p.vacant ? `Poste « ${p.poste} »` : p.nom || p.poste} : sans responsable, rattaché(e) par défaut à ${titre(personne(e, d.manager))} (${unite(e, d.unite).nom}).`, personne: p.id }); continue; }
      res.push({ type: 'sans-responsable', gravite: 2, texte: `${p.vacant ? `Poste « ${p.poste} »` : p.nom || p.poste} : aucun responsable hiérarchique${seuls.has(p.id) ? ' (rangé(e) dans « Sans rattachement »)' : ''}.`, personne: p.id });
    }
    for (const u of e.unites) {
      // Un lot peut ne pas avoir de responsable (décision de Quentin du 01/12/2026).
      if (!u.responsable && u.type !== 'lot') res.push({ type: 'unite-sans-responsable', gravite: 2, texte: `${u.nom} : aucun responsable désigné.`, unite: u.id });
    }
    for (const p of e.personnes) {
      if (p.vacant) {
        const ip = p.interimPar && personne(e, p.interimPar);
        res.push({ type: 'vacant', gravite: 1, texte: `Poste à pourvoir : ${p.poste || 'sans intitulé'}${ip ? ` (intérim : ${ip.nom})` : ''}.`, personne: p.id });
      }
      if (!p.unites.length && e.unites.length) res.push({ type: 'sans-unite', gravite: 1, texte: `${p.nom || p.poste} n'est rattaché(e) à aucun(e) ${nomUnite}.`, personne: p.id });
    }
    return res.sort((a, b) => b.gravite - a.gravite);
  }

  // ---------- Recherche et filtres ----------
  // Renvoie null (tout est visible) ou { trouves, visibles } : les trouvés et le chemin hiérarchique qui y mène.
  function filtrer(e, f = {}) {
    const q = cleNom(f.texte);
    if (!q && !f.unite && !f.statut && !f.vacants) return null;
    const unitesVoulues = f.unite ? new Set(arbreUnite(e, f.unite)) : null;
    const trouves = new Set();
    for (const p of e.personnes) {
      if (f.vacants && !p.vacant) continue;
      if (f.statut && p.statut !== f.statut) continue;
      if (unitesVoulues && !p.unites.some((u) => unitesVoulues.has(u))) continue;
      if (q) {
        const foin = cleNom([p.nom, p.poste, p.email, ...p.unites.map((u) => unite(e, u)?.nom)].join(' '));
        if (!q.split(' ').every((m) => foin.includes(m))) continue;
      }
      trouves.add(p.id);
    }
    const visibles = new Set(trouves);
    const mgr = managersEffectifs(e);
    for (const id of trouves) chaine(e, id, mgr).forEach((p) => visibles.add(p.id));
    return { trouves, visibles };
  }

  // ---------- Mise en page des arbres ----------
  // Modes : 'verticale' (de haut en bas), 'horizontale' (de gauche à droite), 'compacte' (les subordonnés sans
  // équipe sont empilés sous leur responsable : bien plus étroit). Liens à angle droit.
  // options : { mode, plies: Set, visibles: Set|null, ids: liste des personnes à placer (sous-ensemble), w, h }.
  function disposition(e, o = {}) {
    const mode = o.mode || 'verticale';
    const ecartFrere = mode === 'horizontale' ? 14 : 20, ecartNiveau = mode === 'horizontale' ? 56 : 52;
    const retrait = 26, ecartPile = 12;
    const permis = o.ids ? new Set(o.ids) : null;
    const garde = (p) => (!permis || permis.has(p.id)) && (!o.visibles || o.visibles.has(p.id));
    const hi = hierarchie(e);
    const mgrEff = hi.parent;
    const implicite = (id) => hi.implicites.has(id);
    // Blocs de lots : visibles s'ils contiennent une personne affichée (ou vides, sans filtre).
    const gardees = new Set(e.personnes.filter(garde).map((p) => p.id));
    const blocs = hi.blocs.filter((b) => {
      const d = descendants(e, b.id, mgrEff);
      return d.some((p) => gardees.has(p.id)) || (!d.length && (o.blocsVides || (!permis && !o.visibles)));
    }).map((b) => ({ ...b, bloc: true }));
    const affiches = new Set([...gardees, ...blocs.map((b) => b.id)]);
    const fils = new Map();
    for (const p of [...e.personnes.filter(garde), ...blocs]) {
      const mp = mgrEff.get(p.id);
      const m = mp && affiches.has(mp) ? mp : null;
      if (!fils.has(m)) fils.set(m, []);
      fils.get(m).push(p);
    }
    // Exports en panneaux : les personnes des lots n'ont pas de carte, elles ne pèsent pas sur la taille des cartes.
    const aCarte = (p) => garde(p) && !(o.panneaux && hi.lotDe.get(p.id));
    const taille = o.w ? { w: o.w, h: o.h } : tailleCartes(e, e.personnes.filter(aCarte), blocs.map((b) => texteBloc(e, b)));
    // extraH : hauteur ajoutée par certains rendus de cartes (bandeau d'unité).
    const W = taille.w, H = taille.h + (o.extraH || 0);
    const plies = o.plies || new Set();
    // Exports (o.panneaux) : un lot sans lot imbriqué devient un panneau unique, bandeau du lot puis une ligne par
    // personne (retrait selon la hiérarchie interne), au lieu d'une carte par personne (décision du 01/12/2026).
    if (o.panneaux) {
      for (const b of blocs) {
        const lignesP = [];
        let imbrique = false;
        const parcourir = (id, niv) => { for (const c of fils.get(id) || []) { if (c.bloc) { imbrique = true; return; } lignesP.push({ id: c.id, niv }); parcourir(c.id, niv + 1); } };
        if (!plies.has(b.id)) parcourir(b.id, 0);
        if (imbrique) continue;
        b.panneau = panneauLot(e, b, lignesP, W);
        fils.delete(b.id);
      }
    }
    const vus = new Set();
    const enfantsDe = (id) => (plies.has(id) ? [] : (fils.get(id) || []).filter((c) => !vus.has(c.id)));
    const B = mode === 'horizontale' ? H : W; // taille dans le sens de l'étalement
    const D = mode === 'horizontale' ? W : H; // taille dans le sens de la profondeur
    const hauteurDe = (p) => p.panneau?.h || H;
    const tB = (p) => (mode === 'horizontale' ? hauteurDe(p) : W), tD = (p) => (mode === 'horizontale' ? W : hauteurDe(p));
    const parId = new Map([...e.personnes.map((p) => [p.id, p]), ...blocs.map((b) => [b.id, b])]);
    const noeuds = [], liens = [];

    // Place un sous-arbre à partir de `debut` (sens de l'étalement) ; renvoie son encombrement [taille, profondeurMax].
    function placer(p, debut, prof, posProf) {
      vus.add(p.id);
      const n = { id: p.id, prof };
      noeuds.push(n);
      const cs = enfantsDe(p.id);
      cs.forEach((c) => vus.add(c.id));
      if (!cs.length) { n.b = debut; n.d = posProf; return [tB(p), posProf + tD(p)]; }
      // Compacte : sous le premier niveau, toute l'équipe est empilée en retrait (comme une liste indentée).
      // Les blocs de lots restent côte à côte, une colonne par lot (01/12/2026).
      if (mode === 'compacte' && !cs.some((c) => c.bloc) && (prof >= 1 || p.bloc || cs.every((c) => !enfantsDe(c.id).length))) {
        n.b = debut; n.d = posProf;
        let y = posProf + D + ecartPile, maxB = debut + B;
        const empiler = (parent, liste, b, niv) => {
          for (const c of liste) {
            noeuds.push({ id: c.id, prof: niv, b, d: y });
            liens.push({ de: parent, a: c.id, pile: true });
            maxB = Math.max(maxB, b + B);
            y += hauteurDe(c) + ecartPile;
            const sous = enfantsDe(c.id);
            sous.forEach((x) => vus.add(x.id));
            empiler(c.id, sous, b + retrait, niv + 1);
          }
        };
        empiler(p.id, cs, debut + retrait, prof + 1);
        return [maxB - debut, y - ecartPile];
      }
      let curseur = debut, fin = posProf + D;
      const places = [];
      for (const c of cs) {
        vus.delete(c.id);
        const marge = c.bloc ? PAD_BLOC : 0;
        const [taille, f] = placer(c, curseur + marge, prof + 1, posProf + D + ecartNiveau);
        places.push(noeuds.find((x) => x.id === c.id));
        curseur += taille + 2 * marge + ecartFrere;
        fin = Math.max(fin, f);
        liens.push({ de: p.id, a: c.id });
      }
      const total = curseur - ecartFrere - debut;
      const premier = places[0], dernier = places[places.length - 1];
      const centre = (premier.b + tB(parId.get(premier.id)) / 2 + dernier.b + tB(parId.get(dernier.id)) / 2) / 2 - B / 2;
      n.b = centre; n.d = posProf;
      if (total < B) { // parent plus large que ses enfants : on décale le tout
        const dec = (B - total) / 2;
        decaler(cs.map((c) => c.id), dec);
        n.b = debut; return [B, fin];
      }
      return [total, fin];
    }
    function decaler(ids, dec) {
      const pile = [...ids];
      while (pile.length) {
        const id = pile.pop();
        const x = noeuds.find((k) => k.id === id);
        if (x) x.b += dec;
        liens.filter((l) => l.de === id).forEach((l) => pile.push(l.a));
      }
    }

    // Cadre teinté de chaque bloc de lot : le bloc et tout ce qui est placé dessous (marge PAD_BLOC - 2).
    function cadres(pos) {
      const res = [];
      for (const b of blocs) {
        const n = pos.get(b.id);
        if (!n || b.panneau) continue;
        const ids = [b.id, ...descendants(e, b.id, mgrEff).map((p) => p.id).filter((id) => pos.has(id))];
        for (const sb of blocs) if (sb.id !== b.id && pos.has(sb.id) && chaineIds(sb.id).includes(b.id)) ids.push(sb.id);
        const ns = ids.map((id) => pos.get(id));
        const m = PAD_BLOC - 2;
        const x0 = Math.min(...ns.map((k) => k.x)) - m, y0 = Math.min(...ns.map((k) => k.y)) - m;
        const x1 = Math.max(...ns.map((k) => k.x + k.w)) + m, y1 = Math.max(...ns.map((k) => k.y + k.h)) + m;
        res.push({ id: b.id, unite: b.unite, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      }
      return res.sort((a, c) => c.w * c.h - a.w * a.h);
    }
    const chaineIds = (id) => { const r = [], vus = new Set([id]); for (let x = mgrEff.get(id); x && !vus.has(x); x = mgrEff.get(x)) { vus.add(x); r.push(x); } return r; };

    // Personnes prises dans une boucle (aucune racine) : la première rencontrée sert de point d'entrée.
    const enBoucle = new Set(boucles(e));
    const restants = () => e.personnes.filter((p) => enBoucle.has(p.id) && garde(p) && !vus.has(p.id));

    // Liens fonctionnels (pointillés) entre deux personnes placées.
    function liensFonctionnels(pos) {
      const fonctionnels = [];
      for (const p of e.personnes) {
        if (!pos.has(p.id)) continue;
        for (const f of p.fonctionnels) {
          if (!pos.has(f)) continue;
          const a = pos.get(f), b = pos.get(p.id);
          const ay = a.y + H / 2, by = b.y + H / 2;
          let d;
          // Côtés qui se font face ; cartes l'une au-dessus de l'autre : boucle par la droite.
          if (b.x >= a.x + W) { const m = (a.x + W + b.x) / 2; d = `M${a.x + W} ${ay} C${m} ${ay} ${m} ${by} ${b.x} ${by}`; }
          else if (b.x + W <= a.x) { const m = (b.x + W + a.x) / 2; d = `M${a.x} ${ay} C${m} ${ay} ${m} ${by} ${b.x + W} ${by}`; }
          else { const x = Math.max(a.x, b.x) + W; d = `M${a.x + W} ${ay} C${x + 40} ${ay} ${x + 40} ${by} ${b.x + W} ${by}`; }
          fonctionnels.push({ de: f, a: p.id, d });
        }
      }
      return fonctionnels;
    }

    // Éventail (repris de la page Équipe de Nexora Optim) : de gauche à droite, la tête dans une orbe, une colonne par
    // niveau, chaque responsable centré sur son équipe, liens en courbes de Bézier du bord droit de la carte mère au
    // bord gauche de chaque carte fille.
    if (mode === 'eventail') {
      const ORBE = 176, GX = 120, ECART = 10, GAP = 14;
      const enfantsArbre = new Map(), prof = new Map(), posY = new Map(), ordre = [];
      let y = 0;
      const placerE = (p, d) => {
        vus.add(p.id); prof.set(p.id, d); ordre.push(p.id);
        if (p.bloc) y += PAD_BLOC;
        const cs = enfantsDe(p.id);
        cs.forEach((c) => vus.add(c.id));
        enfantsArbre.set(p.id, cs.map((c) => c.id));
        if (!cs.length) { const h = hauteurDe(p); posY.set(p.id, y + h / 2); y += h + ECART + (p.bloc ? PAD_BLOC : 0); return; }
        const y0 = y;
        const ys = cs.map((c) => { vus.delete(c.id); placerE(c, d + 1); return posY.get(c.id); });
        posY.set(p.id, (ys[0] + ys[ys.length - 1]) / 2);
        y = Math.max(y, y0 + H + ECART) + GAP + (p.bloc ? PAD_BLOC : 0);
      };
      const tetesArbre = [];
      for (const r of fils.get(null) || []) if (!vus.has(r.id)) { tetesArbre.push(r.id); placerE(r, 0); y += GAP * 2; }
      for (let r = restants()[0]; r; r = restants()[0]) { tetesArbre.push(r.id); placerE(r, 0); y += GAP * 2; }
      const orbe = tetesArbre.length === 1 && !estBloc(tetesArbre[0]) && enfantsArbre.get(tetesArbre[0]).length ? tetesArbre[0] : null;
      const col0 = orbe ? ORBE : W;
      const colX = (d) => (d === 0 ? 0 : col0 + GX + (d - 1) * (W + GX));
      const pos = new Map();
      for (const id of ordre) {
        const d = prof.get(id), cy = posY.get(id), rond = id === orbe;
        const hh = rond ? ORBE : hauteurDe(parId.get(id));
        pos.set(id, { id, x: colX(d), y: cy - hh / 2, w: rond ? ORBE : W, h: hh, prof: d, orbe: rond || undefined, bloc: estBloc(id) ? id.slice(PREFIXE_BLOC.length) : undefined, panneau: parId.get(id)?.panneau });
      }
      const cadresE = cadres(pos);
      const minY = Math.min(...[...pos.values()].map((n) => n.y), ...cadresE.map((c) => c.y));
      for (const n of pos.values()) n.y -= minY;
      for (const c of cadresE) c.y -= minY;
      const f = (n) => Math.round(n * 10) / 10;
      const liensE = [];
      for (const [id, cs] of enfantsArbre) {
        const a = pos.get(id), x1 = a.x + a.w, ay = a.y + a.h / 2;
        for (const c of cs) {
          const b = pos.get(c), x2 = b.x, by = b.y + (b.panneau ? b.panneau.tete / 2 : b.h / 2), dx = x2 - x1;
          liensE.push({ de: id, a: c, d: `M${f(x1)} ${f(ay)} C${f(x1 + dx * 0.45)} ${f(ay)} ${f(x2 - dx * 0.4)} ${f(by)} ${f(x2)} ${f(by)}`, courbe: true, implicite: implicite(c) || undefined });
        }
      }
      const tous = [...pos.values()];
      return { noeuds: tous, liens: liensE, fonctionnels: liensFonctionnels(pos), cadres: cadresE, largeur: Math.max(W, ...tous.map((n) => n.x + n.w), ...cadresE.map((c) => c.x + c.w)), hauteur: Math.max(H, ...tous.map((n) => n.y + n.h), ...cadresE.map((c) => c.y + c.h)), W, H, orbe };
    }

    let curseur = 0, profMax = 0;
    const premieres = [...(fils.get(null) || [])];
    for (const r of premieres) {
      if (vus.has(r.id)) continue;
      const marge = r.bloc ? PAD_BLOC : 0;
      const [t, f] = placer(r, curseur + marge, 0, marge);
      curseur += t + 2 * marge + ecartFrere * 2; profMax = Math.max(profMax, f + marge);
    }
    for (let r = restants()[0]; r; r = restants()[0]) {
      const [t, f] = placer(r, curseur, 0, 0);
      curseur += t + ecartFrere * 2; profMax = Math.max(profMax, f);
    }
    const etendue = Math.max(0, curseur - ecartFrere * 2);
    // Passage en coordonnées écran.
    const pos = new Map();
    for (const n of noeuds) {
      const x = mode === 'horizontale' ? n.d : n.b;
      const y = mode === 'horizontale' ? n.b : n.d;
      const it = parId.get(n.id);
      pos.set(n.id, { id: n.id, x, y, w: W, h: hauteurDe(it), prof: n.prof, bloc: estBloc(n.id) ? n.id.slice(PREFIXE_BLOC.length) : undefined, panneau: it?.panneau });
    }
    const chemins = liens.map((l) => {
      const a = pos.get(l.de), b = pos.get(l.a);
      let d;
      if (l.pile) {
        const x = a.x + retrait / 2;
        d = `M${x} ${a.y + a.h} V${b.y + (b.panneau ? b.panneau.tete / 2 : H / 2)} H${b.x}`;
      } else if (mode === 'horizontale') {
        const xm = a.x + W + ecartNiveau / 2;
        d = `M${a.x + W} ${a.y + H / 2} H${xm} V${b.y + (b.panneau ? b.panneau.tete / 2 : H / 2)} H${b.x}`;
      } else {
        const ym = a.y + H + ecartNiveau / 2;
        d = `M${a.x + W / 2} ${a.y + H} V${ym} H${b.x + W / 2} V${b.y}`;
      }
      return { de: l.de, a: l.a, d, implicite: implicite(l.a) || undefined };
    });
    const largeur = mode === 'horizontale' ? profMax : etendue;
    const hauteur = mode === 'horizontale' ? etendue : profMax;
    const cadresT = cadres(pos);
    return { noeuds: [...pos.values()], liens: chemins, fonctionnels: liensFonctionnels(pos), cadres: cadresT, largeur: Math.max(W, largeur, ...cadresT.map((c) => c.x + c.w)), hauteur: Math.max(H, hauteur, ...cadresT.map((c) => c.y + c.h)), W, H };
  }

  // ---------- Comptes et récits ----------
  function comptes(e, liste = e.personnes) {
    const parStatut = {};
    let vacants = 0, etp = 0, avecTemps = 0;
    for (const p of liste) {
      if (p.vacant) { vacants++; continue; }
      parStatut[p.statut] = (parStatut[p.statut] || 0) + 1;
      if (p.temps != null) { etp += p.temps / 100; avecTemps++; }
    }
    const occupes = liste.length - vacants;
    return { total: liste.length, occupes, vacants, parStatut, etp: avecTemps ? etp : null, avecTemps };
  }

  function repartitionTexte(c, B) {
    const morceaux = B.statuts.filter((s) => c.parStatut[s.id]).map((s) => `${c.parStatut[s.id]} ${(c.parStatut[s.id] > 1 ? s.pluriel : s.nom).toLowerCase()}`);
    if (c.vacants) morceaux.push(pluriel(c.vacants, 'poste à pourvoir', 'postes à pourvoir'));
    return morceaux.length > 1 ? `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}` : morceaux[0] || '';
  }

  function nomAvecArticle(u, B) {
    const t = B.typesUnite.find((x) => x.id === u.type) || B.typesUnite[0];
    const debut = sansAccent(u.nom).startsWith(sansAccent(t.nom));
    return { texte: debut ? `${t.article}${u.nom}` : `${t.article}${t.nom.toLowerCase()} ${u.nom}`, f: t.f };
  }

  // « de » + article : « du service Commercial », « de la Direction », « de l'équipe… ».
  const contracter = (t) => (t.startsWith('Le ') ? `du ${t.slice(3)}` : t.startsWith('La ') ? `de la ${t.slice(3)}` : t.startsWith('L\'') ? `de l'${t.slice(2)}` : `de ${t}`);

  // L'unité racontée en une phrase (ou deux).
  function recitUnite(e, id, B) {
    const u = unite(e, id);
    if (!u) return '';
    const { texte: nom, f } = nomAvecArticle(u, B);
    const liste = membres(e, id, true);
    const resp = personne(e, u.responsable);
    const c = comptes(e, liste);
    const sous = sousUnites(e, id);
    const mere = unite(e, u.parent);
    let s = `${nom}${resp ? `, dirigé${f ? 'e' : ''} par ${resp.vacant ? `un poste à pourvoir (${resp.poste})` : `${resp.nom}${resp.poste ? ` (${resp.poste})` : ''}`},` : ''} `;
    s += liste.length ? `réunit ${pluriel(c.total, 'poste')} : ${repartitionTexte(c, B)}.` : 'ne compte encore personne.';
    const suite = [];
    if (sous.length) suite.push(`regroupe ${pluriel(sous.length, e.vocab.unite, e.vocab.unites)} (${sous.map((x) => x.nom).join(', ')})`);
    if (mere) suite.push(`dépend ${contracter(nomAvecArticle(mere, B).texte)}`);
    if (suite.length) s += ` ${f ? 'Elle' : 'Il'} ${suite.join(' et ')}.`;
    if (!resp && u.type !== 'lot') s += ' Aucun responsable n\'est désigné.';
    return s.replace(/ ,/g, ',');
  }

  // La structure racontée en une phrase.
  function recitStructure(e, B) {
    const c = comptes(e);
    const nom = e.nom || 'La structure';
    const t = [...tetes(e)].map((id) => personne(e, id)).filter(Boolean);
    let s = `${nom} compte ${pluriel(c.occupes, 'personne')}`;
    if (c.vacants) s += ` et ${pluriel(c.vacants, 'poste à pourvoir', 'postes à pourvoir')}`;
    if (e.unites.length) s += `, réparti${c.total > 1 ? 'es' : 'e'} en ${pluriel(e.unites.length, e.vocab.unite, e.vocab.unites)}`;
    if (t.length === 1) s += `, sous la responsabilité de ${t[0].vacant ? `un poste à pourvoir (${t[0].poste})` : `${t[0].nom}${t[0].poste ? ` (${t[0].poste})` : ''}`}`;
    s += '.';
    const rep = repartitionTexte({ ...c, vacants: 0 }, B);
    if (rep && Object.keys(c.parStatut).length > 1) s += ` On y trouve ${rep}.`;
    if (c.avecTemps === c.occupes && c.occupes > 0 && c.etp != null) s += ` Soit ${nombreTexte(c.etp)} équivalent${c.etp >= 2 ? 's' : ''} temps plein.`;
    return s;
  }

  // ---------- Import : liste collée et CSV ----------
  function lireTableau(txt) {
    const lignes = String(txt || '').replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim());
    if (!lignes.length) return [];
    const sep = lignes[0].includes('\t') ? '\t' : lignes[0].includes(';') ? ';' : ',';
    return lignes.map((l) => {
      const champs = [];
      let cur = '', guill = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (guill) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') guill = false; else cur += ch; }
        else if (ch === '"' && !cur.trim()) guill = true;
        else if (ch === sep) { champs.push(cur.trim()); cur = ''; }
        else cur += ch;
      }
      champs.push(cur.trim());
      return champs;
    });
  }

  const COLONNES = {
    nom: ['nom', 'nom prenom', 'prenom nom', 'personne', 'name'],
    poste: ['poste', 'fonction', 'role', 'titre', 'intitule'],
    responsable: ['responsable', 'manager', 'n 1', 'superieur', 'responsable hierarchique'],
    unites: ['unite', 'unites', 'service', 'services', 'equipe', 'commission', 'pole', 'section', 'departement'],
    statut: ['statut', 'type'],
    temps: ['temps', 'temps de travail', 'temps %', 'quotite'],
    email: ['e mail', 'email', 'mail', 'courriel'],
    tel: ['telephone', 'tel', 'portable'],
    vacant: ['poste vacant', 'vacant', 'a pourvoir'],
    interimPar: ['interim par', 'interim'],
    fonctionnels: ['responsables fonctionnels', 'fonctionnel', 'responsable fonctionnel'],
    note: ['note', 'notes', 'commentaire'],
  };
  const ORDRE_LIBRE = ['nom', 'poste', 'responsable', 'unites', 'statut'];
  const oui = (v) => /^(oui|o|x|1|vrai|yes|true)$/i.test(String(v || '').trim());

  function lireStatut(v, B) {
    const k = cleNom(v);
    if (!k) return null;
    const s = B.statuts.find((x) => cleNom(x.id) === k || cleNom(x.nom).startsWith(k) || k.startsWith(cleNom(x.nom).slice(0, 5)));
    return s ? s.id : null;
  }

  // Ajoute à l'état les personnes d'un tableau (liste collée « nom;poste;responsable » ou CSV avec en-tête).
  // Les responsables sont cherchés par nom puis par poste, parmi les personnes existantes et importées.
  // Les unités inconnues sont créées. Renvoie { ajoutees, unitesCreees, avertissements }.
  function importer(e, txt, B, { remplacer = false } = {}) {
    const rangs = lireTableau(txt);
    const avertissements = [];
    if (!rangs.length) return { ajoutees: 0, unitesCreees: 0, avertissements: ['Aucune ligne à importer.'] };
    let carte = null;
    const tete = rangs[0].map(cleNom);
    if (tete.some((c) => COLONNES.nom.includes(c)) && tete.some((c) => COLONNES.poste.includes(c) || COLONNES.responsable.includes(c))) {
      carte = {};
      tete.forEach((c, i) => { for (const [champ, noms] of Object.entries(COLONNES)) if (noms.includes(c) && carte[champ] == null) carte[champ] = i; });
      rangs.shift();
    } else carte = Object.fromEntries(ORDRE_LIBRE.map((c, i) => [c, i]));
    if (remplacer) { e.personnes = []; e.unites = []; }
    const val = (r, champ) => (carte[champ] == null ? '' : String(r[carte[champ]] ?? '').trim());
    const typeDefaut = (B.modeles.find((m) => m.id === e.modele) || B.modeles[0]).typeUnite || 'service';
    let unitesCreees = 0;
    const uniteParNom = (nom) => {
      const k = cleNom(nom);
      if (!k) return null;
      let u = e.unites.find((x) => cleNom(x.nom) === k);
      if (!u) {
        u = normaliserUnite({ nom, type: typeDefaut, couleur: B.couleurs[e.unites.length % B.couleurs.length].id }, B);
        e.unites.push(u); unitesCreees++;
      }
      return u.id;
    };
    const nouvelles = [];
    rangs.forEach((r, i) => {
      const nom = val(r, 'nom'), poste = val(r, 'poste');
      if (!nom && !poste) return;
      // Sans nom, ou « à pourvoir » / « vacant » à la place du nom : poste à pourvoir.
      const k = cleNom(nom);
      const vacant = oui(val(r, 'vacant')) || !k || /^(poste )?(a pourvoir|vacant)$/.test(k);
      const statutTexte = val(r, 'statut');
      const statut = lireStatut(statutTexte, B);
      if (statutTexte && !statut) avertissements.push(`Ligne ${i + 1} : statut « ${statutTexte} » inconnu, « ${B.statuts[0].nom} » retenu.`);
      const tempsTexte = val(r, 'temps').replace('%', '').replace(',', '.');
      const p = normaliserPersonne({ nom: /^(poste )?(a pourvoir|vacant)$/.test(k) ? '' : nom, poste, statut, vacant, temps: tempsTexte ? Number(tempsTexte) : null, email: val(r, 'email'), tel: val(r, 'tel'), note: val(r, 'note') }, B);
      p.unites = val(r, 'unites').split(/[|,/]/).map((x) => uniteParNom(x.trim())).filter(Boolean);
      nouvelles.push({ p, ligne: i + 1, responsable: val(r, 'responsable'), interim: val(r, 'interimPar'), fonctionnels: val(r, 'fonctionnels') });
    });
    e.personnes.push(...nouvelles.map((n) => n.p));
    const trouver = (nom, soi) => {
      const k = cleNom(nom);
      if (!k) return null;
      const parNom = e.personnes.filter((x) => x !== soi && x.nom && cleNom(x.nom) === k);
      if (parNom.length) return parNom[0];
      const parPoste = e.personnes.filter((x) => x !== soi && cleNom(x.poste) === k);
      return parPoste[0] || null;
    };
    for (const n of nouvelles) {
      if (n.responsable) {
        const m = trouver(n.responsable, n.p);
        if (m) n.p.manager = m.id; else avertissements.push(`Ligne ${n.ligne} : responsable « ${n.responsable} » introuvable, ${n.p.nom || n.p.poste} est laissé(e) sans responsable.`);
      }
      if (n.interim && n.p.vacant) n.p.interimPar = trouver(n.interim, n.p)?.id || null;
      if (n.fonctionnels) n.p.fonctionnels = n.fonctionnels.split(/[|,]/).map((x) => trouver(x.trim(), n.p)?.id).filter((id) => id && id !== n.p.manager);
    }
    const nb = boucles(e).length;
    if (nb) avertissements.push(`${pluriel(nb, 'personne')} dans une boucle hiérarchique : voir les alertes.`);
    return { ajoutees: nouvelles.length, unitesCreees, avertissements };
  }

  function versCsv(e, B) {
    const champ = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const nomDe = (id) => { const p = personne(e, id); return p ? (p.nom || p.poste) : ''; };
    const tete = ['Nom', 'Poste', 'Responsable', 'Unités', 'Statut', 'Temps (%)', 'E-mail', 'Téléphone', 'Poste vacant', 'Intérim par', 'Responsables fonctionnels', 'Note'];
    const lignes = e.personnes.map((p) => [p.nom, p.poste, nomDe(p.manager), p.unites.map((u) => unite(e, u)?.nom).join(' | '), B.statuts.find((s) => s.id === p.statut)?.nom, p.temps ?? '', p.email, p.tel, p.vacant ? 'oui' : 'non', nomDe(p.interimPar), p.fonctionnels.map(nomDe).join(' | '), p.note]);
    return [tete, ...lignes].map((l) => l.map(champ).join(';')).join('\n');
  }

  // ---------- Image SVG autonome (impression, image PNG, présentation) ----------
  function svgOrganigramme(e, lay, B, { titre = '', sousTitre = '', marge = 24, fond = '#FBF7F1' } = {}) {
    const W = lay.W, H = lay.H;
    const largeurTexte = Math.max(lay.largeur, 600);
    const lignesSous = titre ? lignes(sousTitre, largeurTexte, 6.6) : [];
    const haut = titre ? 40 + lignesSous.length * 17 + 8 : 0;
    const larg = Math.max(lay.largeur, titre ? 600 : 0) + marge * 2, haute = lay.hauteur + marge * 2 + haut;
    const coul = (id) => B.couleurs.find((c) => c.id === id) || B.couleurs[0];
    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${larg} ${haute}" width="${larg}" height="${haute}" font-family="Outfit, Arial, Helvetica, sans-serif">`);
    parts.push(`<rect width="${larg}" height="${haute}" fill="${fond}"/>`);
    if (titre) parts.push(`<text x="${marge}" y="${marge + 22}" font-size="24" font-weight="800" fill="#24221F">${esc(titre)}</text>${lignesSous.map((l, i) => `<text x="${marge}" y="${marge + 44 + i * 17}" font-size="13" fill="#6E685F">${esc(l)}</text>`).join('')}`);
    parts.push(`<g transform="translate(${marge} ${marge + haut})">`);
    const couleurDe = (id) => coul(unite(e, estBloc(id) ? id.slice(PREFIXE_BLOC.length) : personne(e, id)?.unites[0])?.couleur).hex;
    for (const k of lay.cadres || []) parts.push(`<rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="8" fill="${coul(unite(e, k.unite)?.couleur).hex}" fill-opacity=".07" stroke="${coul(unite(e, k.unite)?.couleur).hex}" stroke-width="1.2"/>`);
    parts.push(`<g fill="none" stroke="#24221F" stroke-width="1.3">${lay.liens.map((l) => `<path d="${l.d}"${l.implicite ? ' stroke="#8F877A" stroke-width="1.2" stroke-dasharray="2 3"' : l.courbe ? ` stroke="${couleurDe(l.a)}" stroke-opacity=".7" stroke-width="2"` : ''}/>`).join('')}</g>`);
    parts.push(`<g fill="none" stroke="#3F6A94" stroke-width="1.5" stroke-dasharray="5 4">${lay.fonctionnels.map((l) => `<path d="${l.d}"/>`).join('')}</g>`);
    for (const n of lay.noeuds) {
      if (n.panneau) {
        // Panneau de lot (exports) : cadre fin à la couleur du lot, bandeau plein, puis une ligne par personne.
        const u = unite(e, n.bloc), c = coul(u?.couleur), pn = n.panneau;
        const b = hierarchie(e).blocs.find((x) => x.unite === n.bloc) || { unite: n.bloc, responsable: null, membres: 0 };
        const t = texteBloc(e, b);
        parts.push(`<g transform="translate(${n.x} ${n.y})"><rect x=".75" y=".75" width="${W - 1.5}" height="${n.h - 1.5}" rx="6" fill="#FFFFFF" stroke="${c.hex}" stroke-width="1.5"/>`);
        parts.push(`<path d="M0 6 A6 6 0 0 1 6 0 H${W - 6} A6 6 0 0 1 ${W} 6 V${pn.tete} H0 Z" fill="${c.hex}"/>`);
        let y = 16;
        parts.push(`<text x="14" y="${y + 10}" font-size="11" font-weight="700" letter-spacing="1.2" fill="${c.texte}" fill-opacity=".85">${esc(t.unite.toUpperCase())}</text>`);
        y += 14;
        for (const x of lignes(t.nom.toUpperCase(), W - 28, CAR.nom + 1.4)) { y += 21; parts.push(`<text x="14" y="${y - 4}" font-size="17" font-weight="800" letter-spacing=".4" fill="${c.texte}">${esc(x)}</text>`); }
        for (const x of lignes(t.poste, W - 28, CAR.poste)) { y += 16.5; parts.push(`<text x="14" y="${y - 4}" font-size="13" fill="${c.texte}">${esc(x)}</text>`); }
        y = pn.tete + 3;
        pn.rangs.forEach((r, i) => {
          const p = personne(e, r.id), x = texteCarte(e, p), dx = 14 + Math.min(r.niv, 4) * 14, l = W - 16 - dx;
          if (i) parts.push(`<line x1="${dx}" y1="${y}" x2="${W - 12}" y2="${y}" stroke="#E4DED3" stroke-width="1"/>`);
          if (r.niv) parts.push(`<path d="M${dx - 9} ${y + 3} V${y + 17} H${dx - 3}" fill="none" stroke="${c.hex}" stroke-width="1.3"/>`);
          let yy = y + 7;
          for (const z of lignes(x.nom, l, P_NOM)) { yy += 18; parts.push(`<text x="${dx}" y="${yy - 4}" font-size="14" font-weight="700" fill="${p.vacant ? '#8A3322' : '#24221F'}"${p.vacant ? ' font-style="italic"' : ''}>${esc(z)}</text>`); }
          if (x.poste) for (const z of lignes(x.poste, l, P_POSTE)) { yy += 15; parts.push(`<text x="${dx}" y="${yy - 3.5}" font-size="12" fill="${p.vacant ? '#8A3322' : '#5F594F'}">${esc(z)}</text>`); }
          y += r.h;
        });
        parts.push('</g>');
        continue;
      }
      if (n.bloc) {
        // Bloc de lot : bandeau plein à la couleur du lot, nom du lot en grand, même sans responsable.
        const u = unite(e, n.bloc), c = coul(u?.couleur);
        const b = { unite: n.bloc, responsable: u?.responsable && personne(e, u.responsable) ? u.responsable : null, membres: hierarchie(e).blocs.find((x) => x.unite === n.bloc)?.membres || 0 };
        const t = texteBloc(e, b), l = W - 28;
        const ln = lignes(t.nom.toUpperCase(), l, CAR.nom + 1.4), lp = lignes(t.poste, l, CAR.poste);
        const hT = 15 + ln.length * 21 + lp.length * 16.5;
        let y = (H - hT) / 2;
        parts.push(`<g transform="translate(${n.x} ${n.y})"><rect width="${W}" height="${H}" rx="4" fill="${c.hex}"/>`);
        parts.push(`<text x="14" y="${y + 11}" font-size="11" font-weight="700" letter-spacing="1.2" fill="${c.texte}" fill-opacity=".85">${esc(t.unite.toUpperCase())}</text>`);
        y += 15;
        for (const x of ln) { y += 21; parts.push(`<text x="14" y="${y - 4}" font-size="17" font-weight="800" letter-spacing=".4" fill="${c.texte}">${esc(x)}</text>`); }
        for (const x of lp) { y += 16.5; parts.push(`<text x="14" y="${y - 4}" font-size="13" fill="${c.texte}">${esc(x)}</text>`); }
        parts.push('</g>');
        continue;
      }
      const p = personne(e, n.id);
      const c = coul(unite(e, p.unites[0])?.couleur);
      const t = texteCarte(e, p);
      const l = W - MARGE_TEXTE;
      if (n.orbe) {
        const r = n.w / 2, nb = descendants(e, n.id).length;
        const ls = lignes(t.nom, n.w - 36, CAR.nom);
        parts.push(`<g transform="translate(${n.x} ${n.y})"><circle cx="${r}" cy="${r}" r="${r - 1}" fill="#FFFFFF" stroke="#24221F" stroke-width="2"/>`);
        ls.forEach((ligne, i) => parts.push(`<text x="${r}" y="${r - 14 - (ls.length - 1) * 9.5 + i * 19}" text-anchor="middle" font-size="15" font-weight="800" fill="#24221F">${esc(ligne)}</text>`));
        parts.push(`<text x="${r}" y="${r + 10}" text-anchor="middle" font-size="12" fill="#514C44">${esc(lignes(t.poste, n.w - 40, CAR.poste)[0] || '')}</text><text x="${r}" y="${r + 30}" text-anchor="middle" font-size="12" font-weight="700" fill="${c.hex}">${nb} poste${nb > 1 ? 's' : ''}</text></g>`);
        continue;
      }
      // Rendu « Impression » (décision de Quentin du 01/12/2026) : blanc, contour noir, sans avatar, nom en gras,
      // poste dessous, unité dans une pastille à liseré de sa couleur.
      parts.push(`<g transform="translate(${n.x} ${n.y})">`);
      parts.push(`<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="3" fill="#FFFFFF" stroke="#24221F" stroke-width="1.5" ${p.vacant ? 'stroke-dasharray="5 4"' : ''}/>`);
      const lignesNom = lignes(t.nom, l, CAR.nom), lignesPoste = lignes(t.poste, l, CAR.poste), lignesUnite = lignes(t.unite, l - 12, CAR.unite);
      const hT = lignesNom.length * 20 + lignesPoste.length * 16.5 + (lignesUnite.length ? lignesUnite.length * 15 + 6 : 0);
      let y = (H - hT) / 2;
      for (const ligne of lignesNom) { y += 20; parts.push(`<text x="14" y="${y - 5}" font-size="16" font-weight="700" fill="#24221F">${esc(ligne)}</text>`); }
      for (const ligne of lignesPoste) { y += 16.5; parts.push(`<text x="14" y="${y - 4.5}" font-size="13" fill="${p.vacant ? '#8A3322' : '#24221F'}">${esc(ligne)}</text>`); }
      if (lignesUnite.length) {
        const larg = Math.min(W - 24, Math.max(...lignesUnite.map((x) => x.length)) * 7.4 + 22), haut = lignesUnite.length * 15 + 4;
        parts.push(`<rect x="14.5" y="${y + 4.5}" width="${larg}" height="${haut}" rx="2" fill="#FFFFFF" stroke="${c.hex}"/><rect x="14" y="${y + 4}" width="6" height="${haut + 1}" fill="${c.hex}"/>`);
        lignesUnite.forEach((ligne, k) => parts.push(`<text x="26" y="${y + 6 + 15 * (k + 1) - 3.5}" font-size="12" font-weight="600" fill="#24221F">${esc(ligne)}</text>`));
      }
      parts.push('</g>');
    }
    parts.push('</g></svg>');
    return parts.join('');
  }

  // ---------- Partage en lecture seule ----------
  // Instantané réduit (sans photos ; contacts seulement si demandé), transmis dans l'ancre du lien (#lecture=…) :
  // l'ancre n'est jamais envoyée au serveur.
  function instantane(e, { contacts = false } = {}) {
    return {
      nom: e.nom, modele: e.modele, vocab: e.vocab, unites: e.unites,
      personnes: e.personnes.map((p) => ({ ...p, photo: '', email: contacts ? p.email : '', tel: contacts ? p.tel : '', note: '' })),
      le: new Date().toISOString().slice(0, 10),
    };
  }

  racine.RGN = {
    nouvelId, sansAccent, cleNom, esc, initiales, nombreTexte, pluriel,
    normaliserPersonne, normaliserUnite, normaliserEtat,
    normaliserCompte, hierarchie, estBloc, idBloc, rattachementsParDefaut, managersEffectifs, personne, unite, enfants, racines, sousUnites, chaine, descendants, texteBloc, creeBoucle, rattacher,
    supprimerPersonne, supprimerUnite, arbreUnite, membres, unitesOrdonnees,
    boucles, tetes, isoles, alertes, filtrer, disposition, tailleCartes, texteCarte, lignes,
    comptes, repartitionTexte, recitUnite, recitStructure,
    lireTableau, importer, versCsv, svgOrganigramme, instantane,
  };
})(typeof window !== 'undefined' ? window : globalThis);
