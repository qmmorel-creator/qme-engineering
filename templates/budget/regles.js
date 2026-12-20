// Mon Budget QME · règles métier pures (aucun accès au DOM ni au stockage).
// Chargé tel quel par le navigateur (window.BDG) et par les tests Node (vm).
// Tous les montants sont des centimes entiers : aucune erreur d'arrondi dans les calculs.
(function (racine) {
  'use strict';

  const GROUPES = ['besoins', 'envies', 'epargne'];

  // ---------- Montants ----------
  // « 1 234,56 », « 12.5 », « 12 € », « 0,05 » → centimes entiers ; null si illisible, négatif ou au-delà
  // d'un milliard d'euros (faute de frappe probable ; les calculs restent exacts en entiers).
  const MAX_CENTIMES = 100000000000;
  function versCentimes(saisie) {
    if (typeof saisie === 'number') return Number.isFinite(saisie) && saisie >= 0 && saisie * 100 <= MAX_CENTIMES ? Math.round(saisie * 100) : null;
    const s = String(saisie ?? '').replace(/[\s  €]/g, '').replace(/^\+/, '');
    if (!/^\d+(?:[.,]\d{0,2})?$/.test(s)) return null;
    const [ent, dec = ''] = s.split(/[.,]/);
    const c = Number(ent) * 100 + Number((dec + '00').slice(0, 2));
    return c <= MAX_CENTIMES ? c : null;
  }

  const milliers = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  // 1 234,56 € (espace insécable entre les milliers) ; signe : « + » devant un positif.
  function euros(c, { signe = false } = {}) {
    const n = Math.abs(Math.round(c));
    const s = `${milliers(Math.floor(n / 100))},${String(n % 100).padStart(2, '0')} €`;
    if (c < 0) return `−${s}`;
    return signe && c > 0 ? `+${s}` : s;
  }

  // Arrondi à l'euro, pour les graphiques et les tuiles : 1 235 €.
  function eurosRonds(c) {
    const n = Math.round(Math.abs(c) / 100);
    return `${c < 0 && n ? '−' : ''}${milliers(n)} €`;
  }

  // ---------- Mois ----------
  const deux = (n) => String(n).padStart(2, '0');
  const moisDe = (date) => String(date).slice(0, 7);
  function ajoutMois(mois, n) {
    const [a, m] = mois.split('-').map(Number);
    const t = a * 12 + (m - 1) + n;
    return `${Math.floor(t / 12)}-${deux((t % 12) + 1)}`;
  }
  const joursDansMois = (mois) => { const [a, m] = mois.split('-').map(Number); return new Date(a, m, 0).getDate(); };
  function ecartMois(de, a) {
    const [a1, m1] = de.split('-').map(Number), [a2, m2] = a.split('-').map(Number);
    return (a2 - a1) * 12 + (m2 - m1);
  }

  // ---------- Répartition exacte ----------
  // Partage un montant selon des poids positifs, méthode du plus fort reste : la somme vaut exactement le montant.
  function repartirPoids(montant, poids) {
    const W = poids.reduce((s, p) => s + p, 0);
    if (!poids.length || W <= 0) return poids.map(() => 0);
    const base = poids.map((p) => Math.floor((montant * p) / W));
    const restes = poids.map((p, i) => ({ i, r: (montant * p) % W }));
    let manque = montant - base.reduce((s, b) => s + b, 0);
    restes.sort((a, b) => b.r - a.r || a.i - b.i);
    for (let k = 0; manque > 0; k++, manque--) base[restes[k % restes.length].i] += 1;
    return base;
  }

  // ---------- Enveloppes ----------
  const categorie = (E, id) => E.categories.find((c) => c.id === id);

  // Montant de l'enveloppe d'une catégorie pour un mois : montant propre au mois, sinon montant par défaut.
  function enveloppeDu(E, catId, mois) {
    const a = E.ajustements?.[mois];
    if (a && Number.isInteger(a[catId])) return a[catId];
    return Number.isInteger(categorie(E, catId)?.enveloppe) ? categorie(E, catId).enveloppe : 0;
  }

  // Dépenses par mois et par catégorie (un seul passage sur les opérations).
  function indexDepenses(E) {
    const idx = {};
    for (const o of E.operations) {
      if (o.type !== 'depense') continue;
      const m = moisDe(o.date);
      const x = (idx[m] ||= {});
      x[o.categorieId] = (x[o.categorieId] || 0) + o.montant;
    }
    return idx;
  }

  function depensesDuMois(E, mois) {
    const parCat = {}, parSous = {};
    let total = 0;
    for (const o of E.operations) {
      if (o.type !== 'depense' || moisDe(o.date) !== mois) continue;
      parCat[o.categorieId] = (parCat[o.categorieId] || 0) + o.montant;
      const cle = `${o.categorieId}/${o.sousId || ''}`;
      parSous[cle] = (parSous[cle] || 0) + o.montant;
      total += o.montant;
    }
    return { parCat, parSous, total };
  }

  function revenusDuMois(E, mois) {
    const parSource = {};
    let total = 0;
    for (const o of E.operations) {
      if (o.type !== 'revenu' || moisDe(o.date) !== mois) continue;
      const s = E.sources.some((x) => x.id === o.sourceId) ? o.sourceId : 'autre';
      parSource[s] = (parSource[s] || 0) + o.montant;
      total += o.montant;
    }
    return { parSource, total };
  }

  const revenusPrevus = (E) => E.sources.reduce((s, x) => s + (Number.isInteger(x.prevu) ? x.prevu : 0), 0);

  // Statut d'une enveloppe : dépassée, utilisée pile, presque vide (≥ 90 %), hors budget (dépense sans enveloppe),
  // aucune (ni enveloppe ni dépense), ok.
  function statutEnveloppe(disponible, depense) {
    if (disponible < 0) return 'depasse';
    if (disponible === 0) return depense > 0 ? 'hors' : 'aucune';
    if (depense > disponible) return 'depasse';
    if (depense === disponible) return 'pile';
    if (depense * 10 >= disponible * 9) return 'presque';
    return 'ok';
  }

  // État de chaque enveloppe pour un mois, report des restes compris (depuis le mois de départ du budget).
  function etatEnveloppes(E, mois, idx = indexDepenses(E)) {
    const debut = E.debut && E.debut <= mois ? E.debut : mois;
    const n = Math.min(ecartMois(debut, mois), 240);
    return E.categories.map((c) => {
      let report = 0;
      if (c.report) {
        for (let i = n; i >= 1; i--) {
          const m = ajoutMois(mois, -i);
          report = report + enveloppeDu(E, c.id, m) - (idx[m]?.[c.id] || 0);
        }
      }
      const enveloppe = enveloppeDu(E, c.id, mois);
      const disponible = enveloppe + report;
      const depense = idx[mois]?.[c.id] || 0;
      return { id: c.id, groupe: c.groupe, enveloppe, report, disponible, depense, reste: disponible - depense,
        taux: disponible > 0 ? depense / disponible : (depense > 0 ? Infinity : 0), statut: statutEnveloppe(disponible, depense) };
    });
  }

  // Totaux par groupe d'une liste { groupe, valeur }.
  function parGroupe(liste, cle = 'valeur') {
    const t = { besoins: 0, envies: 0, epargne: 0 };
    for (const x of liste) if (x.groupe in t) t[x.groupe] += x[cle];
    return t;
  }

  // Repère 50/30/20 : part réelle de chaque groupe dans la base (revenus), cible et écart, en centimes.
  function repere503020(montants, base, reperes = { besoins: 50, envies: 30, epargne: 20 }) {
    return GROUPES.map((g) => {
      const montant = montants[g] || 0;
      const cible = Math.round((base * reperes[g]) / 100);
      return { groupe: g, montant, repere: reperes[g], cible, ecart: montant - cible,
        part: base > 0 ? Math.round((montant * 1000) / base) / 10 : null };
    });
  }

  // ---------- Flux (diagramme de Sankey) ----------
  // sources (revenus réels) → groupes (besoins, envies, épargne, non dépensé) → catégories.
  // Si les sorties dépassent les revenus, une source « manque » équilibre le diagramme.
  // Liaison commun (v3, 20/12/2026) : les catégories gardent leur valeur totale ; une 4e colonne (origines) divise
  // chaque catégorie vers deux nœuds, « Commun » (part venue du budget commun) et « Perso ». Sans dépense commune
  // dans le mois, le diagramme reste à trois colonnes, identique à avant la liaison.
  // compact (téléphone) : 4 catégories au plus par groupe et les postes sous 3 % des sorties regroupés dans « Autres ».
  function fluxSankey(E, mois, { maxParGroupe = 6, separerCommun = true, compact = false } = {}) {
    if (compact) maxParGroupe = Math.min(maxParGroupe, 4);
    const dep = depensesDuMois(E, mois);
    const rev = revenusDuMois(E, mois);
    const com = separerCommun ? communDuMois(E, mois) : { parCat: {}, total: 0 };
    const connues = new Set(E.categories.map((c) => c.id));
    const sources = [...E.sources, { id: 'autre', nom: 'Autres revenus' }]
      .map((s) => ({ id: s.id, nom: s.nom, valeur: rev.parSource[s.id] || 0 })).filter((s) => s.valeur > 0);
    const categories = [];
    for (const g of GROUPES) {
      const liste = E.categories.filter((c) => c.groupe === g).map((c) => ({ id: c.id, nom: c.nom, groupe: g, valeur: dep.parCat[c.id] || 0 }))
        .filter((c) => c.valeur > 0).sort((a, b) => b.valeur - a.valeur);
      const seuil = compact ? dep.total * 0.03 : 0;
      const petits = liste.findIndex((c) => c.valeur < seuil);
      const coupe = Math.min(liste.length > maxParGroupe ? maxParGroupe - 1 : liste.length, petits >= 0 && liste.length - petits >= 2 ? Math.max(1, petits) : liste.length);
      if (coupe < liste.length) {
        const autres = liste.splice(coupe);
        liste.push({ id: `autres-${g}`, nom: `Autres (${autres.length})`, groupe: g, valeur: autres.reduce((s, c) => s + c.valeur, 0), regroupe: autres.map((c) => c.id) });
      }
      categories.push(...liste);
    }
    // Dépenses dans une catégorie supprimée : comptées en besoins, « Sans catégorie ».
    const orphelines = Object.entries(dep.parCat).filter(([id]) => !connues.has(id)).reduce((s, [, v]) => s + v, 0);
    if (orphelines) categories.push({ id: 'sans', nom: 'Sans catégorie', groupe: 'besoins', valeur: orphelines });
    const tg = parGroupe(categories);
    const groupes = GROUPES.map((g) => ({ id: g, valeur: tg[g] })).filter((g) => g.valeur > 0);
    const sorties = dep.total;
    if (rev.total > sorties) groupes.push({ id: 'reste', valeur: rev.total - sorties });
    if (sorties > rev.total) sources.push({ id: 'manque', nom: 'Pris sur l\'épargne ou le découvert', valeur: sorties - rev.total });

    // Liens sources → groupes : chaque groupe est financé au prorata des sources.
    // Le plus gros groupe est traité en dernier et prend le reste de chaque source : sommes exactes des deux côtés.
    const liensSG = [];
    if (sources.length && groupes.length) {
      const ordre = groupes.map((g, i) => i).sort((a, b) => groupes[a].valeur - groupes[b].valeur);
      const restant = sources.map((s) => s.valeur);
      const parts = {};
      ordre.forEach((gi, k) => {
        const g = groupes[gi];
        const v = k === ordre.length - 1 ? [...restant] : repartirPoids(g.valeur, sources.map((s) => s.valeur));
        v.forEach((x, si) => { restant[si] -= x; });
        parts[gi] = v;
      });
      groupes.forEach((g, gi) => sources.forEach((s, si) => { if (parts[gi][si] > 0) liensSG.push({ de: s.id, vers: g.id, valeur: parts[gi][si] }); }));
    }
    const liensGC = categories.map((c) => ({ de: c.groupe, vers: c.id, valeur: c.valeur }));
    // Colonne des origines : part commune de chaque catégorie (regroupées et orphelines comprises), le reste en perso.
    const origines = [], liensCO = [];
    if (com.total > 0) {
      const communDe = (c) => (c.id === 'sans' ? Object.entries(com.parCat).filter(([id]) => !connues.has(id)).reduce((s, [, v]) => s + v, 0)
        : (c.regroupe || [c.id]).reduce((s, id) => s + (com.parCat[id] || 0), 0));
      let tc = 0, tp = 0;
      // L'épargne ne vient jamais du commun : ses catégories s'arrêtent à la 3e colonne (pas de lien vers « Perso »).
      for (const c of categories) {
        if (c.groupe === 'epargne') continue;
        const vc = Math.min(c.valeur, communDe(c)), vp = c.valeur - vc;
        if (vc > 0) { liensCO.push({ de: c.id, vers: 'commun', valeur: vc, groupe: c.groupe }); tc += vc; }
        if (vp > 0) { liensCO.push({ de: c.id, vers: 'perso', valeur: vp, groupe: c.groupe }); tp += vp; }
      }
      if (tc) origines.push({ id: 'commun', nom: 'Commun', valeur: tc, commun: true });
      if (tp) origines.push({ id: 'perso', nom: 'Perso', valeur: tp });
    }
    return { sources, groupes, categories, liensSG, liensGC, origines, liensCO, revenus: rev.total, sorties };
  }

  // Disposition du Sankey pour une largeur donnée (pixels réels : le texte reste lisible sur téléphone).
  // Chaque nœud occupe au moins `ligne` pixels de haut (deux lignes de texte), sans chevauchement.
  // Téléphone (compact) : la colonne des revenus est masquée (total affiché au-dessus du graphique, détail dans le
  // tableau) pour laisser la place aux noms des catégories ; lignes plus hautes pour des noms sur deux lignes.
  function dispositionSankey(flux, { largeur = 720, ligne = 34, ecart = 8, hauteurUtile } = {}) {
    const L = Math.max(280, Math.round(largeur));
    const compact = L < 560;
    if (compact) ligne = Math.max(ligne, 42);
    const bloc = compact ? 84 : 132;
    // Quatre colonnes quand la liaison commun a des dépenses ce mois-ci : catégories en barres fines au centre,
    // nœuds Commun et Perso en blocs à droite. Sinon trois colonnes, disposition d'origine.
    const quatre = (flux.origines || []).length > 0;
    const blocO = compact ? 62 : 110;
    const xs = compact ? (quatre ? [0, 0, Math.round(L * 0.66), L - blocO] : [0, 0, L - 12])
      : quatre ? [0, Math.round(L * 0.24), Math.round(L * 0.70), L - blocO] : [0, Math.round(L * 0.36), L - 12];
    const ws = compact ? (quatre ? [0, 80, 10, blocO] : [0, 92, 12]) : quatre ? [bloc, bloc, 12, blocO] : [bloc, bloc, 12];
    const total = Math.max(flux.revenus, flux.sorties);
    const Hv = hauteurUtile || (compact ? 240 : 320);
    const k = total > 0 ? Hv / total : 0;
    const sources = compact ? [] : flux.sources;
    const colonnes = quatre ? [sources, flux.groupes, flux.categories, flux.origines] : [sources, flux.groupes, flux.categories];
    const noeuds = [];
    let H = 0;
    // Grand écran : les catégories ont une étiquette sur une ligne (nom et montant), donc des lignes serrées,
    // pour que leur colonne ne soit pas beaucoup plus haute que les autres.
    const serre = !compact;
    colonnes.forEach((col, ci) => {
      let y = 0;
      const [lg, ec] = serre && ci === 2 ? [20, 4] : [ligne, ecart];
      col.forEach((n) => {
        const h = Math.max(2, n.valeur * k);
        const slot = Math.max(h, lg);
        noeuds.push({ col: ci, id: n.id, nom: n.nom, groupe: n.groupe, commun: !!n.commun, valeur: n.valeur, x: xs[ci], w: ws[ci], y: y + (slot - h) / 2, h, haut: y, slot });
        y += slot + ec;
      });
      H = Math.max(H, y - ec);
    });
    const parId = (col, id) => noeuds.find((n) => n.col === col && n.id === id);
    const curseurs = new Map(noeuds.map((n) => [n, { sortie: n.y, entree: n.y }]));
    const liens = [];
    const tracer = (liste, c0, c1) => {
      for (const l of liste) {
        const a = parId(c0, l.de), b = parId(c1, l.vers);
        if (!a || !b) continue;
        const e = Math.max(1, l.valeur * k);
        const y0 = curseurs.get(a).sortie, y1 = curseurs.get(b).entree;
        curseurs.get(a).sortie += l.valeur * k; curseurs.get(b).entree += l.valeur * k;
        const x0 = a.x + a.w, x1 = b.x, xm = (x0 + x1) / 2;
        const r = (v) => Math.round(v * 10) / 10;
        liens.push({ de: l.de, vers: l.vers, valeur: l.valeur, c0, groupe: l.groupe || (c0 === 0 ? l.vers : l.de),
          d: `M${r(x0)},${r(y0)}C${r(xm)},${r(y0)} ${r(xm)},${r(y1)} ${r(x1)},${r(y1)}L${r(x1)},${r(y1 + e)}C${r(xm)},${r(y1 + e)} ${r(xm)},${r(y0 + e)} ${r(x0)},${r(y0 + e)}Z` });
      }
    };
    tracer(flux.liensSG, 0, 1);
    tracer(flux.liensGC, 1, 2);
    if (quatre) tracer(flux.liensCO, 2, 3);
    return { L, H: Math.ceil(H), compact, quatre, sansSources: compact, uneLigne: serre, noeuds, liens };
  }

  // ---------- Opérations fixes ----------
  // Opérations à créer pour un mois : une seule par fixe et par mois, jour ramené à la fin des mois courts.
  function genererFixes(E, mois) {
    const deja = new Set(E.operations.filter((o) => o.fixeId && moisDe(o.date) === mois).map((o) => o.fixeId));
    return E.fixes.filter((f) => !deja.has(f.id) && Number.isInteger(f.montant) && f.montant > 0).map((f) => ({
      id: `fx-${f.id}-${mois}`, fixeId: f.id, type: f.type, montant: f.montant, libelle: f.libelle,
      categorieId: f.type === 'depense' ? f.categorieId : null, sousId: f.type === 'depense' ? (f.sousId || null) : null,
      sourceId: f.type === 'revenu' ? f.sourceId : null,
      date: `${mois}-${deux(Math.min(Math.max(1, f.jour || 1), joursDansMois(mois)))}`,
    }));
  }

  // ---------- Bilan ----------
  // Série des n derniers mois jusqu'à `fin` : revenus, dépenses par groupe, total des enveloppes.
  function serieMois(E, fin, n = 12) {
    const idx = indexDepenses(E);
    const groupeDe = Object.fromEntries(E.categories.map((c) => [c.id, c.groupe]));
    return Array.from({ length: n }, (_, i) => {
      const m = ajoutMois(fin, i - n + 1);
      const d = { besoins: 0, envies: 0, epargne: 0 };
      for (const [id, v] of Object.entries(idx[m] || {})) d[groupeDe[id] || 'besoins'] += v;
      return { mois: m, revenus: revenusDuMois(E, m).total, depenses: d, total: d.besoins + d.envies + d.epargne, commun: communDuMois(E, m).total,
        enveloppes: E.categories.reduce((s, c) => s + enveloppeDu(E, c.id, m), 0) };
    });
  }

  // Écart au budget par catégorie sur une liste de mois (sans report) : positif = dépensé de plus que prévu.
  function ecartsCategories(E, mois) {
    const idx = indexDepenses(E);
    return E.categories.map((c) => {
      const budget = mois.reduce((s, m) => s + enveloppeDu(E, c.id, m), 0);
      const total = mois.reduce((s, m) => s + (idx[m]?.[c.id] || 0), 0);
      const commun = mois.reduce((s, m) => s + (communDuMois(E, m).parCat[c.id] || 0), 0);
      return { id: c.id, groupe: c.groupe, budget, total, commun, ecart: total - budget, moyenne: mois.length ? Math.round(total / mois.length) : 0 };
    });
  }

  // ---------- Liaison avec Gestion Dépenses Communes (T99) ----------
  // Une opération « importée » par mois (id commun-AAAA-MM, origine 'commun') porte la part du commun calculée par
  // BCM.partDuMois. Elle est remplacée à chaque mise à jour, jamais doublée, et retirée si la part tombe à zéro.
  // Les mois sans part calculée (absents de `parts`) gardent leur opération telle quelle.
  const ID_COMMUN = (mois) => `commun-${mois}`;
  function libelleCommun(mode) { return mode === 'compte' ? 'Versement au compte commun' : 'Ma part des dépenses communes'; }
  function appliquerPartsCommun(operations, parts, { categorieId, sousId = null } = {}) {
    const parMois = new Map(parts.map((p) => [p.mois, p]));
    const garde = operations.filter((o) => o.origine !== 'commun' || !parMois.has(moisDe(o.date)));
    const ajout = [];
    for (const p of parts) {
      if (!Number.isInteger(p.montant) || p.montant <= 0) continue;
      ajout.push({ id: ID_COMMUN(p.mois), type: 'depense', montant: p.montant, categorieId, sousId, sourceId: null,
        libelle: libelleCommun(p.mode), date: `${p.mois}-01`, origine: 'commun' });
    }
    return [...garde, ...ajout].sort((a, b) => a.date.localeCompare(b.date));
  }
  // Mois à recalculer : depuis la liaison (au plus 12 mois en arrière) jusqu'au mois courant.
  function moisALier(depuis, courant) {
    const debut = depuis && depuis <= courant ? (ecartMois(depuis, courant) > 11 ? ajoutMois(courant, -11) : depuis) : courant;
    const liste = [];
    for (let m = debut; m <= courant; m = ajoutMois(m, 1)) liste.push(m);
    return liste;
  }

  // ---------- Liaison v2 : une opération par dépense commune (20/12/2026) ----------
  // Chaque dépense du commun devient une opération perso en lecture seule : id commun-<id de la dépense>,
  // origine 'commun', montant = quote-part du membre (calculée par BCM.lignesMembre), métadonnées dans `commun`.
  // Remplacement complet des mois relus : une dépense modifiée ou supprimée dans le commun se répercute,
  // et les anciennes opérations agrégées (commun-AAAA-MM, liaison v1) de ces mois disparaissent au profit du détail.
  // Catégorie : mode 'auto' → correspondance commun → perso, à défaut la catégorie choisie ; mode 'unique' → la
  // catégorie choisie pour tout. Les mois hors de la liste relue restent tels quels.
  const CORRESPONDANCE_COMMUN = {
    logement: ['logement'], energie: ['energie'], courses: ['alimentation', 'Courses'], abonnements: ['telecoms'],
    assurances: ['assurances'], transport: ['transports'], maison: ['shopping', 'Maison et décoration'], enfants: ['enfants'],
    sorties: ['sorties'], sante: ['sante'], animaux: ['animaux'],
  };
  const normaliserNom = (s) => String(s || '').trim().toLocaleLowerCase('fr-FR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function categorieCommun(ligne, categories, { mode = 'auto', categorieId } = {}) {
    const existe = (id) => categories.find((c) => c.id === id);
    const defaut = existe(categorieId) ? categorieId : (categories[0]?.id || null);
    if (mode !== 'auto') return { categorieId: defaut, sousId: null };
    const [cat, sousNom] = CORRESPONDANCE_COMMUN[ligne.categorie] || [];
    let c = cat && existe(cat);
    if (!c) c = categories.find((x) => normaliserNom(x.nom) === normaliserNom(ligne.categorieNom));
    if (!c) return { categorieId: defaut, sousId: null };
    const s = sousNom ? (c.sous || []).find((x) => x.nom === sousNom) : null;
    return { categorieId: c.id, sousId: s?.id || null };
  }
  function appliquerDetailCommun(operations, lignes, mois, { mode = 'auto', categorieId, categories = [], foyer = '' } = {}) {
    const relus = new Set(mois);
    const garde = operations.filter((o) => o.origine !== 'commun' || !relus.has(moisDe(o.date)));
    const ajout = [];
    for (const l of lignes) {
      if (!relus.has(moisDe(l.date)) || !Number.isInteger(l.montant) || l.montant <= 0) continue;
      const cat = categorieCommun(l, categories, { mode, categorieId });
      ajout.push({ id: `commun-${l.id}`, type: 'depense', montant: l.montant, categorieId: cat.categorieId, sousId: cat.sousId, sourceId: null,
        libelle: l.libelle, date: l.date, origine: 'commun',
        commun: { total: l.total, payeur: l.payeur, categorie: l.categorieNom, foyer } });
    }
    return [...garde, ...ajout].sort((a, b) => a.date.localeCompare(b.date));
  }
  // Mois à relire, avec un départ choisi à la liaison (rétroactivité) borné à `max` mois en arrière.
  const RETRO_MAX = 12;
  const estCommun = (o) => o?.origine === 'commun';
  // Filtre d'origine pour les vues : '' (tout), 'perso', 'commun'.
  const garderOrigine = (o, origine) => !origine || (origine === 'commun' ? estCommun(o) : !estCommun(o));
  // Total « dont commun » d'un mois, global et par catégorie.
  function communDuMois(E, mois) {
    const parCat = {};
    let total = 0;
    for (const o of E.operations) {
      if (o.type !== 'depense' || !estCommun(o) || moisDe(o.date) !== mois) continue;
      parCat[o.categorieId] = (parCat[o.categorieId] || 0) + o.montant;
      total += o.montant;
    }
    return { parCat, total };
  }

  racine.BDG = {
    appliquerDetailCommun, categorieCommun, CORRESPONDANCE_COMMUN, RETRO_MAX, estCommun, garderOrigine, communDuMois,
    GROUPES, versCentimes, euros, eurosRonds, moisDe, ajoutMois, joursDansMois, ecartMois, repartirPoids,
    enveloppeDu, indexDepenses, depensesDuMois, revenusDuMois, revenusPrevus, statutEnveloppe, etatEnveloppes,
    parGroupe, repere503020, fluxSankey, dispositionSankey, genererFixes, serieMois, ecartsCategories,
    appliquerPartsCommun, moisALier, libelleCommun,
  };
})(typeof window !== 'undefined' ? window : globalThis);
