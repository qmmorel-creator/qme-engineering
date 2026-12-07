// Épingles Pinterest des kits Etsy QME (1000 × 1500, JPEG) + CSV prêt à l'import en masse.
// Chaque épingle = un bandeau de texte propre à l'angle + un visuel RÉEL du kit (docs/strategie/etsy/<kit>/visuels/,
// pages réelles des kits et captures réelles du mode démo). Aucune image générée, aucun chiffre hors des fiches Etsy.
// Usage : node docs/marketing/pinterest/epingles.mjs [--debut 2026-12-09] [--heures 08:30,13:30,20:30]
// Sorties : assets/pinterest/*.jpg (publiées par le site : le CSV de Pinterest exige une URL d'image publique) et
// docs/marketing/pinterest/epingles.csv. Heures données à l'heure de Paris, écrites en UTC dans le CSV (exigence Pinterest).
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { RACINE, C, CSS, MARQUE, echapper, chromium } from '../../../outils/etsy/pdf.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const SORTIE = join(RACINE, 'assets', 'pinterest');
const MEDIA = 'https://qm-engineering.fr/assets/pinterest/';
const BOUTIQUE = 'https://qmengineering.etsy.com';

// Liens des fiches Etsy : à remplacer par l'URL de chaque fiche dès qu'elle est connue (sinon la boutique).
const LIENS = { budget: BOUTIQUE, papiers: BOUTIQUE, habitudes: BOUTIQUE, repas: BOUTIQUE, revision: BOUTIQUE };

// Tableaux Pinterest (noms exacts à créer, voir MODE-EMPLOI-QUENTIN.md § 4).
const TABLEAUX = {
  budget: 'Budget mensuel et gestion de l\'argent',
  papiers: 'Organisation des papiers administratifs',
  habitudes: 'Habitudes et routines du quotidien',
  repas: 'Menus de la semaine et liste de courses',
  revision: 'Révisions, examens et planning d\'étude',
};

// Données reprises des fiches Etsy (docs/strategie/etsy/<kit>/FICHE-ETSY.md) : rien d'inventé.
const KITS = {
  budget: {
    titre: 'Mon Budget', pages: 18, prix: '12,90 €', couleur: C.vert,
    probleme: 'Où passe votre argent chaque mois ?',
    solution: 'Un budget par enveloppes, au crayon, en quinze minutes par mois.',
    contenu: ['Budget du mois : prévu, réel, écart', 'Mes enveloppes du mois', 'Journal des dépenses', 'Abonnements et prélèvements', 'Objectifs d\'épargne, fonds d\'urgence', 'Remboursement de dettes'],
    web: 'Enveloppes calculées à chaque dépense, restes reportés d\'un mois sur l\'autre.',
    motsCles: 'budget mensuel, planner budget, gestion budget, suivi des dépenses, budget familial, épargne, méthode des enveloppes, budget imprimable',
  },
  papiers: {
    titre: 'Papiers du foyer', pages: 19, prix: '12,90 €', couleur: C.bleu,
    probleme: 'Vous cherchez encore ce papier ?',
    solution: 'Un classeur en 9 rubriques et les durées de conservation de 77 documents types.',
    contenu: ['Plan de classement en 9 rubriques', 'Durées de conservation de 77 documents', 'Registre « où est quoi »', 'Contrats et échéances', 'Fiche « en cas d\'urgence »', 'Tri annuel'],
    web: 'La date à laquelle jeter chaque papier, et la fiche urgence sur votre téléphone.',
    motsCles: 'organisation papiers, classement administratif, papiers à garder, durée de conservation des documents, classeur maison, rangement papiers',
  },
  habitudes: {
    titre: 'Habitudes et routines', pages: 18, prix: '9,90 €', couleur: C.rouge,
    probleme: 'Vos bonnes résolutions tiennent rarement ?',
    solution: 'Des routines simples, cochées jour après jour, sans vous décourager.',
    contenu: ['Choisir mes habitudes', 'Tracker du mois (31 jours)', 'Routine du matin et du soir', 'Défi 30 jours', 'Sommeil, humeur, eau et mouvement', 'Bilans de la semaine et du mois'],
    web: 'Cochez votre journée en un geste : séries et taux de réussite calculés pour vous.',
    motsCles: 'habit tracker, suivi des habitudes, routine du matin, bonnes habitudes, bullet journal, défi 30 jours, développement personnel',
  },
  repas: {
    titre: 'Repas de la semaine', pages: 17, prix: '9,90 €', couleur: C.jaune,
    probleme: '« On mange quoi ce soir ? »',
    solution: 'Les menus de la semaine en vingt minutes et une liste de courses par rayon.',
    contenu: ['Menus de la semaine (midi et soir)', 'Liste de courses par rayon', 'Planning du mois, rotation sur 4 semaines', 'Fiches recettes', 'Session de batch cooking', 'Inventaire frigo et placards'],
    web: '100 recettes de base et la liste de courses calculée toute seule, par rayon.',
    motsCles: 'menu de la semaine, planning repas, liste de courses, batch cooking, organisation repas, anti-gaspillage, meal planner',
  },
  revision: {
    titre: 'Planning de révision', pages: 17, prix: '9,90 €', couleur: C.bleu,
    probleme: 'Vous révisez tout la veille ?',
    solution: 'Chaque chapitre revient au bon moment : J+1, J+3, J+7, J+14, J+30.',
    contenu: ['Mes examens, rétroplanning sur 8 semaines', 'Planning de la semaine', 'Répétition espacée par chapitre', 'Fiche de révision, méthode Cornell', 'Carte mentale', 'La veille et le jour J'],
    web: 'Vos reprises planifiées pour vous, la liste du jour prête chaque matin.',
    motsCles: 'planning de révision, méthode de révision, répétition espacée, bac, partiels, concours, organisation étudiant, fiches de révision',
  },
};

// Six angles par kit. visuel = fichier réel ; haut = hauteur du bandeau de texte.
const ANGLES = [
  { id: 'apercu', visuel: '03-pages', haut: 470,
    texte: (k) => ({ puce: 'Aperçu', h1: `Les vraies pages du kit ${k.titre}`, p: `${k.pages} pages A4 en français, à remplir au crayon.` }),
    titre: (k) => `Aperçu du kit ${k.titre} : ${k.pages} pages imprimables en français`,
    desc: (k) => `Voici les vraies pages du kit ${k.titre} : ${k.pages} pages A4 en français, sobres et économes en encre. ${k.solution}` },
  { id: 'probleme', visuel: '06-pages-detail', haut: 520,
    texte: (k) => ({ puce: 'La solution', h1: k.probleme, p: k.solution }),
    titre: (k) => `${k.probleme} Le kit ${k.titre}, à imprimer en français`,
    desc: (k) => `${k.probleme} ${k.solution} Kit ${k.titre} à imprimer, avec la version web offerte.` },
  { id: 'imprimer', visuel: '01-couverture', haut: 520,
    texte: (k) => ({ puce: 'À imprimer', h1: `${k.titre}, à imprimer chez vous`, p: `PDF A4 de ${k.pages} pages, téléchargé tout de suite après l'achat.` }),
    titre: (k) => `${k.titre} : kit PDF à imprimer, A4, ${k.pages} pages en français`,
    desc: (k) => `Kit ${k.titre} à imprimer chez vous ou en reprographie : PDF A4 de ${k.pages} pages, disponible tout de suite après l'achat. Réimprimez les pages à remplir autant que vous voulez.` },
  { id: 'contenu', visuel: '02-contenu', haut: 760,
    texte: (k) => ({ puce: 'Dans le kit', h1: `Ce que contient le kit ${k.titre}`, liste: k.contenu }),
    titre: (k) => `Kit ${k.titre} : ce qu'il contient, page par page`,
    desc: (k) => `Dans le kit ${k.titre} (${k.pages} pages) : ${k.contenu.join(', ').toLowerCase()}, et le mode d'emploi.` },
  { id: 'prix', visuel: '05-comment-ca-marche', haut: 520,
    texte: (k) => ({ puce: 'Prix', h1: `${k.prix}, une seule fois`, p: `Le kit ${k.titre} et sa version web, accès à vie, sans abonnement.` }),
    titre: (k) => `Kit ${k.titre} à ${k.prix} : PDF à imprimer et version web offerte, sans abonnement`,
    desc: (k) => `${k.prix} une seule fois : le kit ${k.titre} à imprimer (${k.pages} pages A4) et votre code d'accès à la version web, à vie, sans abonnement. Téléchargez, imprimez, recevez votre code, ouvrez l'outil.` },
  { id: 'web', visuel: '04-version-web', haut: 470,
    texte: (k) => ({ puce: 'Offerte', h1: 'La version web est offerte', p: k.web }),
    titre: (k) => `${k.titre} : le kit papier et sa version web offerte sur téléphone`,
    desc: (k) => `Avec le kit ${k.titre}, la version web est offerte : ${k.web.charAt(0).toLowerCase()}${k.web.slice(1)} Accès à vie sur téléphone, tablette et ordinateur, sans abonnement.` },
];

const ORDRE = ['budget', 'papiers', 'habitudes', 'repas', 'revision'];

// Typographie française : espace insécable avant ? ! : ; » et après «.
const nbsp = (s) => echapper(s).replace(/ ([?!:;»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');

function html(slug, k, a) {
  const t = a.texte(k);
  const img = pathToFileURL(join(RACINE, 'docs/strategie/etsy', slug, 'visuels', `${a.visuel}.jpg`)).href;
  const liste = t.liste ? `<ul style="list-style:none;padding:0;margin:34px 0 0;display:grid;gap:18px">${t.liste.map((l) =>
    `<li style="display:flex;gap:18px;align-items:center;font-size:36px;font-weight:600"><span style="width:20px;height:20px;flex:none;background:${k.couleur};border-radius:4px"></span>${nbsp(l)}</li>`).join('')}</ul>` : '';
  const p = t.p ? `<p style="font-size:36px;line-height:1.3;color:${C.texte2};margin-top:24px">${nbsp(t.p)}</p>` : '';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS()}
body{width:1000px;height:1500px;background:${C.papier};font-family:Outfit;overflow:hidden}</style></head><body>
<div style="height:${a.haut}px;padding:58px 64px 0;position:relative">
  <div style="display:flex;align-items:center;gap:22px;font-size:30px">${MARQUE(12)}
    <span style="margin-left:auto;background:${k.couleur};color:#fff;border-radius:10px;padding:10px 22px;font-size:28px;font-weight:700;letter-spacing:.04em;text-transform:uppercase">${echapper(t.puce)}</span></div>
  <h1 style="font-size:${t.h1.length > 34 ? 66 : 80}px;line-height:1.04;letter-spacing:-.03em;font-weight:800;margin-top:40px">${nbsp(t.h1)}</h1>
  ${p}${liste}
</div>
<div style="position:absolute;left:0;right:0;bottom:0;top:${a.haut}px;overflow:hidden;border-top:6px solid ${k.couleur}">
  <img src="${img}" style="width:100%;height:100%;object-fit:cover;object-position:center ${a.id === 'contenu' ? '62%' : '50%'};display:block"></div>
</body></html>`;
}

function arguments_() {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
  return { debut: arg('--debut', '2026-12-09'), heures: arg('--heures', '08:30,13:30,20:30').split(',') };
}

const csvCase = (v) => `"${String(v).replace(/"/g, '""')}"`;

async function main() {
  const { debut, heures } = arguments_();
  // Ordre de publication : angle par angle, kit par kit → 3 kits différents chaque jour.
  const epingles = [];
  ANGLES.forEach((a, ia) => ORDRE.forEach((slug) => {
    const k = KITS[slug]; const n = epingles.length;
    // Décembre à Paris = UTC+1 (heure d'hiver) : 08:30 Paris → 07:30 UTC.
    const [h, m] = heures[n % heures.length].split(':').map(Number);
    const jour = new Date(`${debut}T00:00:00Z`); jour.setUTCDate(jour.getUTCDate() + Math.floor(n / heures.length));
    jour.setUTCHours(h - 1, m, 0, 0);
    const titre = a.titre(k); const desc = `${a.desc(k)} Mots-clés : ${k.motsCles}.`;
    if (titre.length > 100) throw new Error(`Titre trop long (${titre.length}) : ${titre}`);
    if (desc.length > 500) throw new Error(`Description trop longue (${desc.length}) : ${slug}/${a.id}`);
    epingles.push({ n: n + 1, slug, a, k, titre, desc, fichier: `PIN-${String(n + 1).padStart(2, '0')}-${slug}-${a.id}.jpg`,
      date: jour.toISOString().slice(0, 19), paris: `${jour.toISOString().slice(0, 10)} ${heures[n % heures.length]}` });
  }));

  mkdirSync(SORTIE, { recursive: true });
  const navigateur = await chromium().launch();
  try {
    const page = await navigateur.newPage({ viewport: { width: 1000, height: 1500 }, deviceScaleFactor: 1 });
    for (const e of epingles) {
      const tmp = join(tmpdir(), `qme-pin-${process.pid}.html`);
      writeFileSync(tmp, html(e.slug, e.k, e.a));
      await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      // Garde-fou : le texte ne doit pas déborder du bandeau.
      const deborde = await page.evaluate(() => { const b = document.body.firstElementChild; return b.scrollHeight > b.clientHeight + 2; });
      if (deborde) throw new Error(`Texte trop long pour le bandeau : ${e.fichier}`);
      await page.screenshot({ path: join(SORTIE, e.fichier), type: 'jpeg', quality: 88 });
    }
  } finally { await navigateur.close(); }

  // CSV : en-têtes du modèle d'import en masse de Pinterest (vérifier contre le modèle téléchargé, voir MODE-EMPLOI § 5).
  const lignes = [['Title', 'Media URL', 'Pinterest board', 'Thumbnail', 'Description', 'Link', 'Publish date', 'Keywords']
    .map(csvCase).join(',')];
  for (const e of epingles) lignes.push([e.titre, MEDIA + e.fichier, TABLEAUX[e.slug], '', e.desc, LIENS[e.slug], e.date, e.k.motsCles].map(csvCase).join(','));
  writeFileSync(join(ICI, 'epingles.csv'), `${lignes.join('\n')}\n`);
  console.log(`${epingles.length} épingles dans ${SORTIE}, CSV : ${join(ICI, 'epingles.csv')}`);
  console.log(`Du ${epingles[0].paris} au ${epingles.at(-1).paris} (heure de Paris).`);
  writeFileSync(join(ICI, 'calendrier.md'), `# Calendrier des 30 premières épingles (heure de Paris)\n\nGénéré par \`epingles.mjs\`.\n\n| # | Date (Paris) | Kit | Angle | Fichier | Titre |\n|---|---|---|---|---|---|\n${
    epingles.map((e) => `| ${e.n} | ${e.paris} | ${e.k.titre} | ${e.a.id} | ${e.fichier} | ${e.titre.replace(/\|/g, '/')} |`).join('\n')}\n`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
