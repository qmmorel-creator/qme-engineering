// Graphismes de la boutique Etsy QME (charte Bauhaus adoucie « Papier ») : icône, logo, bannières, photo de profil,
// images de la section « À propos », visuel de la collection. Couvertures réelles des 5 kits.
// Usage : node docs/strategie/etsy/boutique/generer.mjs   → docs/strategie/etsy/boutique/graphismes/
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { RACINE, C, CSS, SYMBOLE, marqueur, documentHtml, rendre, chromium } from '../../../../outils/etsy/pdf.mjs';
import { KITS } from '../kits/kits.mjs';

const SORTIE = join(RACINE, 'docs/strategie/etsy/boutique/graphismes');
const tmp = join(tmpdir(), `qme-etsy-boutique-${process.pid}`); mkdirSync(tmp, { recursive: true });
const img = (f) => pathToFileURL(f).href;
const ombre = 'box-shadow:0 24px 48px rgba(36,34,31,.18),0 5px 12px rgba(36,34,31,.10)';
const symb = (px) => SYMBOLE(1).replace(/width:1mm;height:1mm/, `width:${px}px;height:${px}px`);
const mot = (px) => `<b style="font-size:${px}px;font-weight:800;letter-spacing:-.02em;color:${C.encre}">Q<span style="color:${C.bleu}">M</span><span style="color:${C.jaune}">E</span></b>`;
const formes = (px) => `<span style="display:inline-flex;gap:${px / 2}px">${marqueur('rond', C.rouge, 1).replace(/1mm/g, `${px}px`)}${marqueur('carre', C.jaune, 1).replace(/1mm/g, `${px}px`)}${marqueur('triangle', C.bleu, 1).replace(/1mm/g, `${px}px`)}</span>`;

// Couvertures réelles des kits (page 1 de chaque PDF).
const couv = {};
for (const slug of Object.keys(KITS)) {
  const kit = KITS[slug](); const total = kit.pages.length;
  kit.sommaire = kit.pages.map((f, i) => [f.titre, i + 1]).filter((_, i) => kit.pages[i].sommaire !== false);
  const { images } = await rendre(documentHtml([kit.pages[0](1, total, kit)]), { pngDossier: join(tmp, slug) });
  couv[slug] = images[0];
}
const ordre = ['budget', 'papiers', 'habitudes', 'repas', 'revision'];

const fichiers = {
  // Icône de boutique : 500 × 500 (Etsy l'affiche en rond).
  'icone-boutique-500.png': [500, 500, 'png', `<div style="width:500px;height:500px;background:${C.papier};display:flex;align-items:center;justify-content:center">${symb(300)}</div>`],
  // Logo complet, fond papier et fond transparent.
  'logo-qme-1600x600.png': [1600, 600, 'png', `<div style="width:1600px;height:600px;background:${C.papier};display:flex;align-items:center;justify-content:center;gap:56px">${symb(300)}<div>${mot(250)}<div style="font-size:46px;color:${C.texte2};margin-top:-6px;letter-spacing:.02em">Kits imprimables · version web offerte</div></div></div>`],
  'logo-qme-transparent-1600x600.png': [1600, 600, 'png', `<div style="width:1600px;height:600px;display:flex;align-items:center;justify-content:center;gap:56px">${symb(300)}<div>${mot(250)}<div style="font-size:46px;color:${C.texte2};margin-top:-6px;letter-spacing:.02em">Kits imprimables · version web offerte</div></div></div>`, true],
  // Photo de profil du vendeur (à remplacer par une photo de Quentin s'il le souhaite) : 400 × 400.
  'photo-profil-400.png': [400, 400, 'png', `<div style="width:400px;height:400px;background:${C.encre};display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden"><div style="position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:${C.jaune};opacity:.5"></div>${SYMBOLE(1).replace(/width:1mm;height:1mm/, 'width:210px;height:210px').replace(`fill="${C.encre}"`, 'fill="#FBF7F1"')}</div>`],
  // Grande bannière : 3360 × 840 (texte dans la zone centrale, Etsy rogne les bords sur téléphone).
  'banniere-3360x840.jpg': [3360, 840, 'jpeg', `<div style="width:3360px;height:840px;background:${C.papier};position:relative;overflow:hidden">
    <svg viewBox="0 0 3360 840" style="position:absolute;inset:0" aria-hidden="true"><circle cx="3260" cy="60" r="330" fill="${C.jaune}" opacity=".4"/><path d="M0 840 V420 A420 420 0 0 1 420 840 Z" fill="${C.bleu}" opacity=".4"/><rect x="1500" y="680" width="160" height="160" fill="${C.rouge}" opacity=".5"/></svg>
    <div style="position:absolute;left:560px;top:170px;width:1250px">
      <div style="display:flex;align-items:center;gap:26px">${symb(120)}${mot(110)}</div>
      <div style="font-size:92px;font-weight:800;letter-spacing:-.03em;line-height:1.02;margin-top:40px">S'organiser à la maison, simplement.</div>
      <div style="font-size:46px;color:${C.texte2};margin-top:26px">Kits imprimables en français · version web offerte</div>
    </div>
    <div style="position:absolute;left:1950px;top:110px;width:1200px;height:700px">${ordre.map((s, i) => `<img src="${img(couv[s])}" style="position:absolute;width:330px;left:${i * 205}px;top:${[60, 20, 0, 20, 60][i]}px;transform:rotate(${[-9, -4, 0, 4, 9][i]}deg);border-radius:6px;${ombre};z-index:${[1, 2, 3, 2, 1][i]}">`).join('')}</div>
  </div>`],
  // Petite bannière (ancien format, encore utilisé) : 1200 × 160.
  'banniere-mini-1200x160.jpg': [1200, 160, 'jpeg', `<div style="width:1200px;height:160px;background:${C.papier};display:flex;align-items:center;gap:26px;padding:0 50px;position:relative;overflow:hidden"><div style="position:absolute;right:-50px;top:-80px;width:220px;height:220px;border-radius:50%;background:${C.jaune};opacity:.45"></div>${symb(80)}${mot(64)}<div style="font-size:34px;color:${C.texte2};margin-left:24px;white-space:nowrap">Kits imprimables · version web offerte</div></div>`],
  // Bannière du reçu de commande : 760 × 100 (Infos et apparence).
  'banniere-recu-760x100.png': [760, 100, 'png', `<div style="width:760px;height:100px;background:${C.papier};display:flex;align-items:center;gap:16px;padding:0 28px;position:relative;overflow:hidden"><div style="position:absolute;right:-30px;top:-60px;width:150px;height:150px;border-radius:50%;background:${C.jaune};opacity:.45"></div>${symb(52)}${mot(42)}<div style="font-size:21px;color:${C.texte2};margin-left:14px;white-space:nowrap">Merci pour votre commande !</div></div>`],
  // Section « À propos » : 3 images 1500 × 1000.
  'a-propos-1-le-principe-1500x1000.jpg': [1500, 1000, 'jpeg', `<div style="width:1500px;height:1000px;background:${C.papier};padding:90px;position:relative;overflow:hidden">
    <div style="position:absolute;right:-120px;bottom:-120px;width:460px;height:460px;border-radius:50%;background:${C.jaune};opacity:.35"></div>
    <div style="font-size:72px;font-weight:800;letter-spacing:-.03em">Le papier, et le téléphone.</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:70px;margin-top:70px">
      ${[['rond', C.rouge, 'Un kit à imprimer', 'Des pages claires, au crayon, utilisables seules. On réimprime celles qu\'on remplit chaque mois.'], ['carre', C.bleu, 'Sa version web offerte', 'Le même outil sur téléphone et ordinateur, avec les calculs faits pour vous. À vie, sans abonnement.']].map(([f, c, t, d]) => `<div>${marqueur(f, c, 1).replace(/1mm/g, '46px')}<div style="font-size:52px;font-weight:800;margin:30px 0 18px">${t}</div><div style="font-size:36px;line-height:1.4;color:${C.texte2}">${d}</div></div>`).join('')}
    </div></div>`],
  'a-propos-2-les-kits-1500x1000.jpg': [1500, 1000, 'jpeg', `<div style="width:1500px;height:1000px;background:${C.papier};padding:80px;position:relative;overflow:hidden">
    <div style="font-size:66px;font-weight:800;letter-spacing:-.03em">Cinq kits pour la maison</div>
    <div style="display:flex;gap:40px;margin-top:70px;justify-content:center">${ordre.map((s, i) => `<img src="${img(couv[s])}" style="width:240px;border-radius:5px;${ombre};transform:rotate(${[-3, 2, -1, 3, -2][i]}deg)">`).join('')}</div>
    <div style="font-size:34px;color:${C.texte2};margin-top:70px;text-align:center">Budget · Papiers du foyer · Habitudes · Repas · Révisions</div></div>`],
  'a-propos-3-conception-1500x1000.jpg': [1500, 1000, 'jpeg', `<div style="width:1500px;height:1000px;background:${C.encre};color:#fff;padding:100px;position:relative;overflow:hidden">
    <svg viewBox="0 0 1500 1000" style="position:absolute;inset:0" aria-hidden="true"><circle cx="1400" cy="120" r="260" fill="${C.jaune}" opacity=".35"/><path d="M0 1000 V640 A360 360 0 0 1 360 1000 Z" fill="${C.bleu}" opacity=".5"/><rect x="1240" y="800" width="260" height="200" fill="${C.rouge}" opacity=".6"/></svg>
    <div style="position:relative">${formes(40)}<div style="font-size:76px;font-weight:800;letter-spacing:-.03em;line-height:1.05;margin-top:50px;max-width:1100px">Conçus en France par un ingénieur qui aime les outils simples.</div>
    <div style="font-size:38px;line-height:1.45;opacity:.85;margin-top:44px;max-width:1050px">Chaque kit vient d'un outil que nous avons d'abord construit pour un vrai besoin : compter, ranger, planifier, sans se compliquer la vie.</div></div></div>`],
  // Visuel de la collection (réseaux, annonce de la boutique) : 2000 × 2000.
  'collection-2000.jpg': [2000, 2000, 'jpeg', `<div style="width:2000px;height:2000px;background:${C.papier};padding:120px;position:relative;overflow:hidden">
    <svg viewBox="0 0 2000 2000" style="position:absolute;inset:0" aria-hidden="true"><circle cx="1880" cy="140" r="460" fill="${C.jaune}" opacity=".35"/><path d="M0 2000 V1380 A620 620 0 0 1 620 2000 Z" fill="${C.bleu}" opacity=".35"/></svg>
    <div style="position:relative;display:flex;align-items:center;gap:24px">${symb(110)}${mot(96)}</div>
    <div style="position:relative;font-size:118px;font-weight:800;letter-spacing:-.03em;line-height:1;margin-top:60px">S'organiser à la maison, simplement.</div>
    <div style="position:relative;font-size:50px;color:${C.texte2};margin-top:34px">5 kits imprimables en français, chacun avec sa version web offerte.</div>
    <div style="position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:44px;margin-top:70px;justify-items:center">${ordre.map((s) => `<img src="${img(couv[s])}" style="width:360px;border-radius:6px;${ombre}">`).join('')}
      <div style="width:420px;display:flex;flex-direction:column;justify-content:center;gap:30px;font-size:44px;font-weight:700">${['Téléchargement immédiat', 'Format A4', 'Version web à vie'].map((t, i) => `<div style="display:flex;align-items:center;gap:20px">${marqueur(['rond', 'carre', 'triangle'][i], [C.rouge, C.jaune, C.bleu][i], 1).replace(/1mm/g, '34px')}${t}</div>`).join('')}</div></div></div>`],
};

rmSync(SORTIE, { recursive: true, force: true }); mkdirSync(SORTIE, { recursive: true });
const nav = await chromium().launch();
try {
  for (const [nom, [w, h, type, html, transparent]] of Object.entries(fichiers)) {
    const pg = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const f = join(tmp, `${nom}.html`);
    writeFileSync(f, `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS()}html,body{margin:0;background:${transparent ? 'transparent' : C.papier}}</style></head><body>${html}</body></html>`);
    await pg.goto(pathToFileURL(f).href, { waitUntil: 'load' }); await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: join(SORTIE, nom), type, ...(type === 'jpeg' ? { quality: 88 } : { omitBackground: Boolean(transparent) }), clip: { x: 0, y: 0, width: w, height: h } });
    await pg.close(); console.log(`OK ${nom} (${w} × ${h})`);
  }
} finally { await nav.close(); rmSync(tmp, { recursive: true, force: true }); }
