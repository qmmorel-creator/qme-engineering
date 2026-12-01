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

  // ---------- Hiérarchie ----------
  const personne = (e, id) => e.personnes.find((p) => p.id === id) || null;
  const unite = (e, id) => e.unites.find((u) => u.id === id) || null;
  const enfants = (e, id) => e.personnes.filter((p) => p.manager === id);
  const racines = (e) => e.personnes.filter((p) => !p.manager);
  const sousUnites = (e, id) => e.unites.filter((u) => u.parent === id);

  // Responsables hiérarchiques au-dessus d'une personne, du plus proche au plus haut (arrêt sur boucle).
  function chaine(e, id) {
    const res = [];
    const vus = new Set([id]);
    let p = personne(e, id);
    while (p && p.manager && !vus.has(p.manager)) {
      vus.add(p.manager);
      p = personne(e, p.manager);
      if (p) res.push(p);
    }
    return res;
  }

  function descendants(e, id) {
    const res = [];
    const vus = new Set([id]);
    const pile = [id];
    while (pile.length) {
      const x = pile.pop();
      for (const c of enfants(e, x)) if (!vus.has(c.id)) { vus.add(c.id); res.push(c); pile.push(c.id); }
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
    const r = racines(e);
    if (r.length <= 1) return new Set(r.map((p) => p.id));
    const resp = new Set(e.unites.filter((u) => !u.parent && u.responsable).map((u) => u.responsable));
    const t = r.filter((p) => resp.has(p.id));
    if (t.length) return new Set(t.map((p) => p.id));
    const grande = r.reduce((m, p) => (descendants(e, p.id).length > descendants(e, m.id).length ? p : m), r[0]);
    return new Set([grande.id]);
  }

  // Personnes « sans rattachement » : aucun responsable, personne sous elles, et pas tête de l'organigramme.
  // Elles sont rangées à part, à côté de l'arbre, au lieu d'y flotter seules.
  function isoles(e) {
    const t = tetes(e);
    const avecEquipe = new Set(e.personnes.map((p) => p.manager).filter(Boolean));
    return e.personnes.filter((p) => !p.manager && !t.has(p.id) && !avecEquipe.has(p.id));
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
  const MARGE_TEXTE = 96; // liseré, avatar, espaces et boutons de la carte
  // Largeur commune la plus petite (232 à 320 px) où chaque nom tient sur une ligne ; la hauteur suit le nombre de lignes.
  function tailleCartes(e, liste = e.personnes) {
    const textes = liste.map((p) => texteCarte(e, p));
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
    for (const p of racines(e)) {
      if (t.has(p.id) || enBoucle.has(p.id)) continue;
      res.push({ type: 'sans-responsable', gravite: 2, texte: `${p.vacant ? `Poste « ${p.poste} »` : p.nom || p.poste} : aucun responsable hiérarchique${seuls.has(p.id) ? ' (rangé(e) dans « Sans rattachement »)' : ''}.`, personne: p.id });
    }
    for (const u of e.unites) {
      if (!u.responsable) res.push({ type: 'unite-sans-responsable', gravite: 2, texte: `${u.nom} : aucun responsable désigné.`, unite: u.id });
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
    for (const id of trouves) chaine(e, id).forEach((p) => visibles.add(p.id));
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
    const parId = new Map(e.personnes.map((p) => [p.id, p]));
    const fils = new Map();
    for (const p of e.personnes) {
      if (!garde(p)) continue;
      const m = p.manager && parId.has(p.manager) && garde(parId.get(p.manager)) ? p.manager : null;
      if (!fils.has(m)) fils.set(m, []);
      fils.get(m).push(p);
    }
    const taille = o.w ? { w: o.w, h: o.h } : tailleCartes(e, e.personnes.filter(garde));
    // extraH : hauteur ajoutée par certains rendus de cartes (bandeau d'unité).
    const W = taille.w, H = taille.h + (o.extraH || 0);
    const plies = o.plies || new Set();
    const vus = new Set();
    const enfantsDe = (id) => (plies.has(id) ? [] : (fils.get(id) || []).filter((c) => !vus.has(c.id)));
    const B = mode === 'horizontale' ? H : W; // taille dans le sens de l'étalement
    const D = mode === 'horizontale' ? W : H; // taille dans le sens de la profondeur
    const noeuds = [], liens = [];

    // Place un sous-arbre à partir de `debut` (sens de l'étalement) ; renvoie son encombrement [taille, profondeurMax].
    function placer(p, debut, prof, posProf) {
      vus.add(p.id);
      const n = { id: p.id, prof };
      noeuds.push(n);
      const cs = enfantsDe(p.id);
      cs.forEach((c) => vus.add(c.id));
      if (!cs.length) { n.b = debut; n.d = posProf; return [B, posProf + D]; }
      // Compacte : sous le premier niveau, toute l'équipe est empilée en retrait (comme une liste indentée).
      if (mode === 'compacte' && (prof >= 1 || cs.every((c) => !enfantsDe(c.id).length))) {
        n.b = debut; n.d = posProf;
        let y = posProf + D + ecartPile, maxB = debut + B;
        const empiler = (parent, liste, b, niv) => {
          for (const c of liste) {
            noeuds.push({ id: c.id, prof: niv, b, d: y });
            liens.push({ de: parent, a: c.id, pile: true });
            maxB = Math.max(maxB, b + B);
            y += D + ecartPile;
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
        const [taille, f] = placer(c, curseur, prof + 1, posProf + D + ecartNiveau);
        places.push(noeuds.find((x) => x.id === c.id));
        curseur += taille + ecartFrere;
        fin = Math.max(fin, f);
        liens.push({ de: p.id, a: c.id });
      }
      const total = curseur - ecartFrere - debut;
      const centre = (places[0].b + places[places.length - 1].b) / 2;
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

    // Éventail : la racine en haut, les branches s'ouvrent vers le bas en courbes, sur un demi-cercle ; chaque niveau
    // sur un arc plus large. Une équipe sans sous-équipe s'empile le long de sa branche (comme en disposition compacte).
    // L'angle d'une branche est proportionnel à son nombre de « rayons » ; les arcs s'élargissent tant que deux cartes
    // se touchent.
    if (mode === 'eventail') {
      const enfantsArbre = new Map(), prof = new Map(), ordre = [];
      const visiter = (p, d) => {
        vus.add(p.id); prof.set(p.id, d); ordre.push(p.id);
        const cs = enfantsDe(p.id);
        cs.forEach((c) => vus.add(c.id));
        enfantsArbre.set(p.id, cs.map((c) => c.id));
        cs.forEach((c) => { vus.delete(c.id); visiter(c, d + 1); });
      };
      const tetesArbre = [];
      for (const r of fils.get(null) || []) if (!vus.has(r.id)) { tetesArbre.push(r.id); visiter(r, 0); }
      for (let r = restants()[0]; r; r = restants()[0]) { tetesArbre.push(r.id); visiter(r, 0); }
      const virtuel = tetesArbre.length > 1; // plusieurs têtes : un centre invisible les réunit
      const enPile = (id) => { const cs = enfantsArbre.get(id); return cs.length > 0 && cs.every((c) => !enfantsArbre.get(c).length); };
      const poids = new Map();
      const peser = (id) => { const v = enPile(id) || !enfantsArbre.get(id).length ? 1 : enfantsArbre.get(id).reduce((t, c) => t + peser(c), 0); poids.set(id, v); return v; };
      tetesArbre.forEach(peser);
      const OUVERTURE = Math.PI;
      const angle = new Map(), niveau = new Map(), pile = new Map(); // pile : rang dans la pile du responsable
      const repartir = (ids, a0, a1, d) => {
        const total = ids.reduce((t, id) => t + poids.get(id), 0);
        let a = a0;
        for (const id of ids) {
          const l = ((a1 - a0) * poids.get(id)) / total;
          angle.set(id, a + l / 2); niveau.set(id, d);
          if (enPile(id)) enfantsArbre.get(id).forEach((c, k) => { angle.set(c, a + l / 2); pile.set(c, { de: id, rang: k + 1 }); });
          else repartir(enfantsArbre.get(id), a, a + l, d + 1);
          a += l;
        }
      };
      if (virtuel) repartir(tetesArbre, -OUVERTURE / 2, OUVERTURE / 2, 1);
      else {
        const t = tetesArbre[0];
        angle.set(t, 0); niveau.set(t, 0);
        if (enPile(t)) enfantsArbre.get(t).forEach((c, k) => { angle.set(c, 0); pile.set(c, { de: t, rang: k + 1 }); });
        else repartir(enfantsArbre.get(t), -OUVERTURE / 2, OUVERTURE / 2, 1);
      }
      const radial = (t) => (W * Math.abs(Math.sin(t)) + H * Math.abs(Math.cos(t))) / 2;
      const pas = (t) => 2 * radial(t) + 12;
      const maxNiv = Math.max(0, ...niveau.values());
      const base = [0];
      for (let d = 1; d <= maxNiv; d++) {
        const ext = (dd) => ordre.filter((id) => niveau.get(id) === dd).reduce((m, id) => Math.max(m, radial(angle.get(id))), dd === 0 && virtuel ? 0 : H / 2);
        base[d] = base[d - 1] + ext(d - 1) + ext(d) + 44;
      }
      const point = (r, t) => [r * Math.sin(t), r * Math.cos(t)];
      let echelle = 1, centres;
      const rayon = (id) => (pile.has(id) ? rayon(pile.get(id).de) + pile.get(id).rang * pas(angle.get(id)) : base[niveau.get(id)] * echelle);
      for (let essai = 0; essai < 40; essai++) {
        centres = new Map(ordre.map((id) => [id, point(rayon(id), angle.get(id))]));
        const c = [...centres.values()];
        let touche = false;
        for (let a = 0; a < c.length && !touche; a++) for (let b = a + 1; b < c.length; b++) {
          if (Math.abs(c[a][0] - c[b][0]) < W + 10 && Math.abs(c[a][1] - c[b][1]) < H + 10) { touche = true; break; }
        }
        if (!touche) break;
        echelle *= 1.1;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of centres.values()) { minX = Math.min(minX, x - W / 2); minY = Math.min(minY, y - H / 2); maxX = Math.max(maxX, x + W / 2); maxY = Math.max(maxY, y + H / 2); }
      const pos = new Map();
      for (const id of ordre) { const [x, y] = centres.get(id); pos.set(id, { id, x: x - W / 2 - minX, y: y - H / 2 - minY, w: W, h: H, prof: prof.get(id) }); }
      const f = (n) => Math.round(n * 10) / 10;
      const pt = (r, t) => { const [x, y] = point(r, t); return `${f(x - minX)} ${f(y - minY)}`; };
      const liensE = [];
      for (const [id, cs] of enfantsArbre) {
        const tp = angle.get(id), rp = rayon(id);
        if (enPile(id)) { cs.forEach((c, k) => liensE.push({ de: k ? cs[k - 1] : id, a: c, d: `M${pt(k ? rayon(cs[k - 1]) : rp, tp)} L${pt(rayon(c), tp)}`, pile: true })); continue; }
        for (const c of cs) {
          const tc = angle.get(c), rc = rayon(c), rm = rp + (rc - rp) * 0.55;
          // Depuis la racine : rayons droits ; plus loin : courbes qui partent dans l'axe de la branche.
          liensE.push({ de: id, a: c, d: rp < 1 ? `M${pt(0, 0)} L${pt(rc, tc)}` : `M${pt(rp, tp)} C${pt(rm, tp)} ${pt(rm, tc)} ${pt(rc, tc)}` });
        }
      }
      return { noeuds: [...pos.values()], liens: liensE, fonctionnels: liensFonctionnels(pos), largeur: Math.max(W, maxX - minX), hauteur: Math.max(H, maxY - minY), W, H };
    }

    let curseur = 0, profMax = 0;
    const premieres = [...(fils.get(null) || [])];
    for (const r of premieres) {
      if (vus.has(r.id)) continue;
      const [t, f] = placer(r, curseur, 0, 0);
      curseur += t + ecartFrere * 2; profMax = Math.max(profMax, f);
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
      pos.set(n.id, { id: n.id, x, y, w: W, h: H, prof: n.prof });
    }
    const chemins = liens.map((l) => {
      const a = pos.get(l.de), b = pos.get(l.a);
      let d;
      if (l.pile) {
        const x = a.x + retrait / 2;
        d = `M${x} ${a.y + H} V${b.y + H / 2} H${b.x}`;
      } else if (mode === 'horizontale') {
        const xm = a.x + W + ecartNiveau / 2;
        d = `M${a.x + W} ${a.y + H / 2} H${xm} V${b.y + H / 2} H${b.x}`;
      } else {
        const ym = a.y + H + ecartNiveau / 2;
        d = `M${a.x + W / 2} ${a.y + H} V${ym} H${b.x + W / 2} V${b.y}`;
      }
      return { de: l.de, a: l.a, d };
    });
    const largeur = mode === 'horizontale' ? profMax : etendue;
    const hauteur = mode === 'horizontale' ? etendue : profMax;
    return { noeuds: [...pos.values()], liens: chemins, fonctionnels: liensFonctionnels(pos), largeur: Math.max(W, largeur), hauteur: Math.max(H, hauteur), W, H };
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
    if (!resp) s += ' Aucun responsable n\'est désigné.';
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
    const haut = titre ? 56 : 0;
    const larg = lay.largeur + marge * 2, haute = lay.hauteur + marge * 2 + haut;
    const coul = (id) => B.couleurs.find((c) => c.id === id) || B.couleurs[0];
    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${larg} ${haute}" width="${larg}" height="${haute}" font-family="Outfit, Arial, Helvetica, sans-serif">`);
    parts.push(`<rect width="${larg}" height="${haute}" fill="${fond}"/>`);
    if (titre) parts.push(`<text x="${marge}" y="${marge + 22}" font-size="24" font-weight="800" fill="#24221F">${esc(titre)}</text><text x="${marge}" y="${marge + 44}" font-size="13" fill="#6E685F">${esc(sousTitre)}</text>`);
    parts.push(`<g transform="translate(${marge} ${marge + haut})">`);
    parts.push(`<g fill="none" stroke="#B9AE9C" stroke-width="1.5">${lay.liens.map((l) => `<path d="${l.d}"/>`).join('')}</g>`);
    parts.push(`<g fill="none" stroke="#3F6A94" stroke-width="1.5" stroke-dasharray="5 4">${lay.fonctionnels.map((l) => `<path d="${l.d}"/>`).join('')}</g>`);
    for (const n of lay.noeuds) {
      const p = personne(e, n.id);
      const c = coul(unite(e, p.unites[0])?.couleur);
      const t = texteCarte(e, p);
      const l = W - MARGE_TEXTE;
      const blocs = [[lignes(t.nom, l, CAR.nom), 15, 700, '#24221F', 19], [lignes(t.poste, l, CAR.poste), 13, 400, p.vacant ? '#8A3322' : '#514C44', 16.5], [lignes(t.unite, l, CAR.unite), 12, 400, '#6E685F', 15]];
      const hauteurTexte = blocs.reduce((h, [ls, , , , lh]) => h + ls.length * lh, 0);
      parts.push(`<g transform="translate(${n.x} ${n.y})">`);
      parts.push(`<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="4" fill="${p.vacant ? '#FBF7F1' : '#FFFFFF'}" stroke="${p.vacant ? '#B85E48' : '#E4DCCE'}" ${p.vacant ? 'stroke-dasharray="5 4"' : ''}/>`);
      parts.push(`<rect x="0" y="0" width="5" height="${H}" rx="2" fill="${c.hex}"/>`);
      if (p.photo) parts.push(`<clipPath id="c${esc(n.id)}"><circle cx="38" cy="${H / 2}" r="20"/></clipPath><image href="${p.photo}" x="18" y="${H / 2 - 20}" width="40" height="40" clip-path="url(#c${esc(n.id)})" preserveAspectRatio="xMidYMid slice"/>`);
      else parts.push(`<circle cx="38" cy="${H / 2}" r="20" fill="${p.vacant ? '#F3EDE3' : c.teinte}"/><text x="38" y="${H / 2 + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${p.vacant ? '#6E685F' : '#24221F'}">${p.vacant ? '?' : esc(initiales(p.nom))}</text>`);
      let y = (H - hauteurTexte) / 2;
      for (const [ls, taille, graisse, couleur, lh] of blocs) for (const ligne of ls) { y += lh; parts.push(`<text x="68" y="${y - lh * 0.28}" font-size="${taille}" font-weight="${graisse}" fill="${couleur}">${esc(ligne)}</text>`); }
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
    personne, unite, enfants, racines, sousUnites, chaine, descendants, creeBoucle, rattacher,
    supprimerPersonne, supprimerUnite, arbreUnite, membres, unitesOrdonnees,
    boucles, tetes, isoles, alertes, filtrer, disposition, tailleCartes, texteCarte, lignes,
    comptes, repartitionTexte, recitUnite, recitStructure,
    lireTableau, importer, versCsv, svgOrganigramme, instantane,
  };
})(typeof window !== 'undefined' ? window : globalThis);
