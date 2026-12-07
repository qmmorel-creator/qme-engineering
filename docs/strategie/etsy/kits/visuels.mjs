// Visuels des fiches Etsy (2000 × 2000, JPEG) : pages réelles des kits et captures réelles du mode démo (?demo) des
// templates. Aucune adresse de site, aucun prix, aucune marque tierce sur les visuels.
// Usage : node docs/strategie/etsy/kits/visuels.mjs [habitudes budget …]   (lance un serveur local sur le port 8765)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { RACINE, C, CSS, MARQUE, marqueur, documentHtml, rendre, chromium } from '../../../../outils/etsy/pdf.mjs';
import { KITS } from './kits.mjs';

const V = {
  habitudes: { titre: 'Habitudes et routines', accroche: 'Tenir ses bonnes habitudes, jour après jour.', grille: [5, 7, 8, 10, 14, 11], gros1: [5, 15], gros2: [3, 13],
    web: ['Cochez votre journée en un geste', 'Séries et taux de réussite calculés', 'Sur téléphone et ordinateur'] },
  budget: { titre: 'Mon Budget', accroche: 'Savoir où passe votre argent, en 15 minutes par mois.', grille: [5, 6, 7, 9, 11, 13], gros1: [5, 6], gros2: [10, 12],
    web: ['Enveloppes calculées à chaque dépense', 'Restes reportés d\'un mois sur l\'autre', 'Bilan et flux de votre argent'] },
  papiers: { titre: 'Papiers du foyer', accroche: 'Retrouver n\'importe quel papier en deux minutes.', grille: [3, 6, 13, 14, 17, 16], gros1: [6, 17], gros2: [3, 15],
    web: ['Date à laquelle jeter chaque papier', 'Renouvellements à venir en un coup d\'œil', 'Fiche « urgence » sur votre téléphone'] },
  repas: { titre: 'Repas de la semaine', accroche: 'Les menus de la semaine et une liste de courses par rayon.', grille: [3, 5, 6, 9, 11, 12], gros1: [3, 5], gros2: [9, 11],
    web: ['100 recettes de base prêtes à placer', 'Liste de courses calculée par rayon', 'Placard et restes déduits'] },
  revision: { titre: 'Planning de révision', accroche: 'Réviser chaque chapitre au bon moment, jusqu\'au jour J.', grille: [4, 5, 7, 9, 10, 11], gros1: [7, 8], gros2: [9, 11],
    web: ['Chapitres replanifiés au bon moment', 'Liste du jour prête chaque matin', 'Fiches méthodes et bilan des progrès'] },
};

const img = (f) => pathToFileURL(f).href;
const ombre = 'box-shadow:0 30px 60px rgba(36,34,31,.18),0 6px 14px rgba(36,34,31,.10)';
const pageImg = (f, w, style = '') => `<img src="${img(f)}" style="width:${w}px;display:block;border-radius:6px;${ombre};${style}">`;
const fond = `<svg viewBox="0 0 2000 2000" style="position:absolute;inset:0;width:2000px;height:2000px" aria-hidden="true">
  <circle cx="1880" cy="140" r="460" fill="${C.jaune}" opacity=".35"/><path d="M0 2000 V1380 A620 620 0 0 1 620 2000 Z" fill="${C.bleu}" opacity=".35"/>
  <rect x="1660" y="1640" width="340" height="360" fill="${C.rouge}" opacity=".45"/></svg>`;
const cadre = (contenu) => `<div style="position:relative;width:2000px;height:2000px;background:${C.papier};overflow:hidden;font-family:Outfit">${fond}<div style="position:relative;height:100%;padding:110px">${contenu}</div></div>`;
const badge = (t, fondC = '#fff', coul = C.encre) => `<span style="display:inline-flex;align-items:center;gap:14px;background:${fondC};color:${coul};border:2px solid ${fondC === '#fff' ? C.trait : fondC};border-radius:10px;padding:16px 26px;font-size:38px;font-weight:700">${t}</span>`;
const titreV = (t, s = 104) => `<h1 style="font-size:${s}px;line-height:1;letter-spacing:-.03em;font-weight:800;margin:0">${t}</h1>`;
const tete = `<div style="display:flex;align-items:center;gap:20px;transform:scale(1);font-size:40px">${MARQUE(22)}</div>`;

function visuels(slug, kit, pages, demo) {
  const v = V[slug]; const p = (n) => pages[n - 1];
  return [
    ['01-couverture', cadre(`${tete}
      <div style="display:grid;grid-template-columns:860px 1fr;gap:60px;margin-top:90px;align-items:start">
        <div>${titreV(v.titre, 128)}<p style="font-size:54px;line-height:1.2;color:${C.texte2};margin:40px 0 56px">${v.accroche}</p>
          <div style="display:flex;flex-direction:column;gap:22px;align-items:flex-start">${badge(`${marqueur('carre', C.rouge, 9)} Kit imprimable A4 · ${pages.length} pages`)}${badge(`${marqueur('rond', C.jaune, 9)} En français`)}${badge(`${marqueur('triangle', C.jaune, 9)} + version web offerte`, C.encre, '#fff')}</div></div>
        <div style="position:relative;height:1500px">${pageImg(p(v.grille[1]), 640, 'position:absolute;left:190px;top:120px;transform:rotate(6deg)')}${pageImg(p(v.grille[0]), 640, 'position:absolute;left:90px;top:60px;transform:rotate(-2deg)')}${pageImg(p(1), 680, 'position:absolute;left:0;top:0;transform:rotate(-7deg)')}</div>
      </div>`)],
    ['02-contenu', cadre(`${tete}<div style="margin-top:30px">${titreV(`${pages.length} pages à imprimer`, 96)}<p style="font-size:44px;color:${C.texte2};margin:20px 0 40px">Imprimez une fois, réimprimez les pages à remplir chaque mois.</p></div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:40px 50px;justify-items:center">${v.grille.map((n) => `<div>${pageImg(p(n), 450)}<div style="font-size:30px;font-weight:700;margin-top:18px">${kit.pages[n - 1].titre}</div></div>`).join('')}</div>`)],
    ['03-pages', cadre(`${tete}<div style="display:flex;gap:70px;margin-top:60px;justify-content:center">${v.gros1.map((n, i) => `<div style="transform:rotate(${i ? 2 : -2}deg)">${pageImg(p(n), 820)}<div style="font-size:40px;font-weight:800;margin-top:30px">${marqueur(i ? 'rond' : 'carre', i ? C.bleu : C.rouge, 9)} ${kit.pages[n - 1].titre}</div></div>`).join('')}</div>`)],
    ['04-version-web', cadre(`${tete}<div style="display:grid;grid-template-columns:780px 1fr;gap:70px;margin-top:70px">
        <div>${titreV('Bonus : la version web offerte', 96)}<p style="font-size:44px;line-height:1.3;color:${C.texte2};margin:36px 0 50px">Le même outil sur votre téléphone, avec les calculs faits pour vous. Accès à vie, sans abonnement.</p>
          ${v.web.map((t, i) => `<div style="display:flex;gap:24px;align-items:center;font-size:42px;font-weight:700;margin-bottom:34px">${marqueur(['rond', 'carre', 'triangle'][i], [C.rouge, C.jaune, C.bleu][i], 12)} ${t}</div>`).join('')}
          <p style="font-size:30px;color:${C.discret};margin-top:40px">Captures réelles, données d'exemple fictives.</p></div>
        <div style="position:relative;height:1550px">
          <img src="${img(demo.bureau)}" style="position:absolute;right:-260px;top:40px;width:1100px;border-radius:14px;${ombre}">
          <div style="position:absolute;left:40px;top:300px;width:470px;padding:16px;background:${C.encre};border-radius:64px;${ombre}"><img src="${img(demo.tel)}" style="width:100%;display:block;border-radius:50px"></div>
        </div></div>`)],
    ['05-comment-ca-marche', cadre(`${tete}<div style="margin-top:60px">${titreV('Comment ça marche', 110)}</div>
      <div style="display:grid;gap:56px;margin-top:90px;max-width:1500px">${[
        ['Téléchargez le kit', 'Le PDF est disponible tout de suite après l\'achat, dans votre compte Etsy.'],
        ['Imprimez et remplissez', 'Format A4, au crayon ou au feutre. Réimprimez les pages à remplir autant que vous voulez.'],
        ['Recevez votre code', 'Votre code d\'accès personnel arrive par la messagerie Etsy, avec sa fiche d\'accès.'],
        ['Ouvrez la version web', 'Saisissez le code : l\'outil s\'ouvre sur votre téléphone et votre ordinateur, à vie.'],
      ].map(([t, d], i) => `<div style="display:grid;grid-template-columns:130px 1fr;gap:44px;align-items:start"><div style="width:130px;height:130px;border-radius:12px;background:${C.encre};color:#fff;font-size:70px;font-weight:800;display:flex;align-items:center;justify-content:center">${i + 1}</div><div><div style="font-size:62px;font-weight:800;letter-spacing:-.02em">${t}</div><div style="font-size:42px;color:${C.texte2};margin-top:12px;line-height:1.3">${d}</div></div></div>`).join('')}</div>`)],
    ['06-pages-detail', cadre(`${tete}<div style="display:flex;gap:70px;margin-top:60px;justify-content:center">${v.gros2.map((n, i) => `<div style="transform:rotate(${i ? -2 : 2}deg)">${pageImg(p(n), 820)}<div style="font-size:40px;font-weight:800;margin-top:30px">${marqueur(i ? 'triangle' : 'rond', i ? C.vert : C.jaune, 9)} ${kit.pages[n - 1].titre}</div></div>`).join('')}</div>`)],
  ];
}

const choix = process.argv.slice(2).filter((a) => KITS[a]);
const tmp = join(tmpdir(), `qme-etsy-visuels-${process.pid}`); mkdirSync(tmp, { recursive: true });
const serveur = spawn('python3', ['-m', 'http.server', '8766', '--bind', '127.0.0.1'], { cwd: RACINE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const nav = await chromium().launch();
try {
  for (const slug of choix.length ? choix : Object.keys(KITS)) {
    const kit = KITS[slug](); const total = kit.pages.length;
    kit.sommaire = kit.pages.map((f, i) => [f.titre, i + 1]).filter((_, i) => kit.pages[i].sommaire !== false);
    const { images } = await rendre(documentHtml(kit.pages.map((f, i) => f(i + 1, total, kit))), { pngDossier: join(tmp, slug) });
    const demo = {};
    for (const [nom, vp, dsf] of [['tel', { width: 390, height: 844 }, 3], ['bureau', { width: 1280, height: 800 }, 2]]) {
      const ctx = await nav.newContext({ viewport: vp, deviceScaleFactor: dsf }); const pg = await ctx.newPage();
      await pg.goto(`http://127.0.0.1:8766/templates/${slug}/?demo`); await pg.waitForTimeout(2500);
      await pg.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); });
      await pg.addStyleTag({ content: '.qme-bandeau,.qme-relier,.bandeau-demo{display:none!important}' });
      await pg.waitForTimeout(400);
      demo[nom] = join(tmp, `${slug}-${nom}.png`); await pg.screenshot({ path: demo[nom] }); await ctx.close();
    }
    const dossier = join(RACINE, 'docs/strategie/etsy', slug, 'visuels'); rmSync(dossier, { recursive: true, force: true }); mkdirSync(dossier, { recursive: true });
    const pg = await nav.newPage({ viewport: { width: 2000, height: 2000 }, deviceScaleFactor: 1 });
    for (const [nom, html] of visuels(slug, kit, images, demo)) {
      const f = join(tmp, `${slug}-${nom}.html`);
      writeFileSync(f, `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS()}body{margin:0}.marque b{font-size:60px}.marque{gap:18px}</style></head><body>${html}</body></html>`);
      await pg.goto(pathToFileURL(f).href, { waitUntil: 'load' }); await pg.evaluate(() => document.fonts.ready);
      await pg.screenshot({ path: join(dossier, `${nom}.jpg`), type: 'jpeg', quality: 84, clip: { x: 0, y: 0, width: 2000, height: 2000 } });
    }
    await pg.close();
    console.log(`OK ${slug} : 6 visuels → docs/strategie/etsy/${slug}/visuels/`);
  }
} finally { await nav.close(); serveur.kill(); if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true }); }
