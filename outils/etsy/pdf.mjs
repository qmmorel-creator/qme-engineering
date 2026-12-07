// Socle des PDF Etsy de QME (kits imprimables et PDF d'accès) : charte Bauhaus adoucie « Papier », logo QME,
// rendu A4 par Chromium (Playwright). Aucun contenu de kit ici : les kits vendus vivent dans docs/strategie/etsy/kits/
// (dossier non publié). Utilisé par outils/etsy/acces.mjs et docs/strategie/etsy/kits/generer.mjs.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
export const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function chromium() {
  try { return require('playwright').chromium; } catch { /* installation globale */ }
  try { return require('/opt/node-tools/node_modules/playwright').chromium; } catch { /* absent */ }
  throw new Error('Playwright introuvable : il sert à produire les PDF (npm i -D playwright, ou environnement Claude).');
}

// Couleurs de la variante « Papier » (docs/production/bauhaus-adouci.css) ; rouge du logo conservé.
export const C = { papier: '#FBF7F1', encre: '#24221F', texte2: '#514C44', discret: '#6E685F', trait: '#E4DCCE',
  rouge: '#B85E48', jaune: '#DCA94A', bleu: '#3F6A94', vert: '#4E8A5E', logo: '#D9302A' };

export const SYMBOLE = (mm = 7) => `<svg viewBox="0 0 80 80" style="width:${mm}mm;height:${mm}mm" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="${C.encre}"/><rect x="40" y="40" width="40" height="40" fill="${C.logo}"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg>`;
export const MARQUE = (mm = 7) => `<span class="marque">${SYMBOLE(mm)}<b><span>Q</span><span style="color:${C.bleu}">M</span><span style="color:${C.jaune}">E</span></b></span>`;

// Marqueurs géométriques (onglets de la charte) : rond, carré, triangle.
export const FORMES = ['rond', 'carre', 'triangle'];
export const marqueur = (forme = 'carre', couleur = C.rouge, mm = 3.2) => {
  const s = `width:${mm}mm;height:${mm}mm;display:inline-block;flex:none;vertical-align:middle`;
  if (forme === 'rond') return `<i style="${s};border-radius:50%;background:${couleur}"></i>`;
  if (forme === 'triangle') return `<i style="${s};background:${couleur};clip-path:polygon(50% 0,100% 100%,0 100%)"></i>`;
  return `<i style="${s};border-radius:.6mm;background:${couleur}"></i>`;
};

export const echapper = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const polices = () => {
  const f = (n) => pathToFileURL(join(RACINE, 'assets', 'fonts', n)).href;
  return `@font-face{font-family:Outfit;font-style:normal;font-weight:100 900;src:url(${f('outfit-latin.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:Outfit;font-style:normal;font-weight:100 900;src:url(${f('outfit-latin-ext.woff2')}) format('woff2');unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}`;
};

export const CSS = () => `${polices()}
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font:400 10pt/1.45 Outfit,system-ui,sans-serif;color:${C.encre};font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3,p,ul,ol{margin:0}
.page{width:210mm;height:297mm;padding:12mm 14mm 13mm;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column;background:#fff}
.page:last-child{break-after:auto}
.tete{display:flex;align-items:center;gap:3mm;padding-bottom:2.4mm;border-bottom:.35mm solid ${C.encre};margin-bottom:5mm;font-size:7.5pt;letter-spacing:.14em;text-transform:uppercase;color:${C.discret};font-weight:600}
.tete .kit{margin-left:auto}
.marque{display:inline-flex;align-items:center;gap:2mm}
.marque b{font-size:12pt;letter-spacing:-.02em;color:${C.encre};text-transform:none}
.titre{display:flex;align-items:center;gap:3mm;margin-bottom:2mm}
h1{font-size:21pt;font-weight:800;letter-spacing:-.025em;line-height:1.05}
h2{font-size:11.5pt;font-weight:800;letter-spacing:-.01em;margin:4mm 0 2mm;display:flex;align-items:center;gap:2mm}
h3{font-size:9.5pt;font-weight:700}
.intro{color:${C.texte2};font-size:9.5pt;max-width:165mm;margin-bottom:4mm}
.corps{flex:1;display:flex;flex-direction:column;min-height:0}
.remplir{flex:1;min-height:0}
.pied{position:absolute;left:14mm;right:14mm;bottom:6mm;display:flex;justify-content:space-between;font-size:7pt;color:${C.discret};letter-spacing:.08em;text-transform:uppercase}
table{border-collapse:collapse;width:100%;table-layout:fixed}
th{font-size:7pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;text-align:left;color:${C.texte2};background:${C.papier};border:.25mm solid ${C.trait};padding:1.4mm 1.6mm;line-height:1.2;vertical-align:bottom}
td{border:.25mm solid ${C.trait};padding:0 1.6mm;font-size:8.5pt;vertical-align:middle;line-height:1.2}
td.libre{color:${C.encre}}
td.pre{font-weight:600}
td.petit,th.petit{font-size:6.5pt;padding:0;text-align:center}
.grille td{padding:0;text-align:center}
.lignes{display:flex;flex-direction:column}
.lignes i{display:block;border-bottom:.25mm solid ${C.trait}}
.cases{display:grid;gap:2.2mm}
.carte{border:.3mm solid ${C.trait};border-radius:1.2mm;padding:3mm;background:#fff;position:relative}
.carte.fond{background:${C.papier};border-color:${C.papier}}
.carte h3{display:flex;align-items:center;gap:2mm;margin-bottom:1.6mm}
.case{display:inline-block;width:3.6mm;height:3.6mm;border:.3mm solid ${C.texte2};border-radius:.6mm;vertical-align:middle;margin-right:2mm;flex:none}
.coche{display:flex;align-items:center;padding:1.4mm 0;border-bottom:.25mm solid ${C.trait};font-size:9pt}
.coche:last-child{border-bottom:0}
.puces{list-style:none;padding:0}
.puces li{margin:0 0 1.6mm 0;padding-left:5mm;position:relative}
.puces li::before{content:"";position:absolute;left:0;top:1.6mm;width:2mm;height:2mm;background:${C.jaune};border-radius:50%}
.etapes{counter-reset:e;display:grid;gap:3mm}
.etapes li{counter-increment:e;padding-left:10mm;position:relative;min-height:7mm}
.etapes li::before{content:counter(e);position:absolute;left:0;top:0;width:7mm;height:7mm;border-radius:1mm;background:${C.encre};color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:10pt}
.deux{display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.trois{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4mm}
.note{font-size:7.5pt;color:${C.discret}}
.etiquette{display:inline-block;font-size:7pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:.8mm 2mm;border-radius:1mm;background:${C.papier};color:${C.texte2}}
.mois-mini{font-size:6.5pt}
.mois-mini table td,.mois-mini table th{border:0;padding:.5mm 0;text-align:center;font-size:6.5pt;background:none;letter-spacing:0;height:auto}
.mois-mini h3{font-size:8.5pt;margin-bottom:1mm}
`;

export const documentHtml = (pages, titre = 'QME') => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(titre)}</title><style>${CSS()}</style></head><body>${pages.join('\n')}</body></html>`;

// Rendu : PDF A4 et, si demandé, une image PNG par page (pour les visuels Etsy).
export async function rendre(html, { pdf, pngDossier, echelle = 2 } = {}) {
  const tmp = join(tmpdir(), `qme-etsy-${process.pid}-${Date.now()}.html`);
  writeFileSync(tmp, html);
  const navigateur = await chromium().launch();
  try {
    const page = await navigateur.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: echelle });
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    // Étirement : sur chaque page, le principal tableau (ou bloc de lignes) posé directement dans le corps grandit
    // jusqu'au pied de page, pour ne pas laisser de blanc inutile en bas des pages à remplir.
    await page.evaluate(() => {
      const mm = 96 / 25.4;
      for (const p of document.querySelectorAll('.page')) {
        const corps = p.querySelector('.corps'); const pied = p.querySelector('.pied');
        if (!corps || !pied || p.dataset.etirer === 'non') continue;
        const enfants = [...corps.children];
        const cands = enfants.filter((el) => el.tagName === 'TABLE' || el.classList.contains('lignes'));
        if (!cands.length) continue;
        const lignesDe = (el) => el.tagName === 'TABLE' ? [...el.rows].slice(1) : [...el.children];
        const cible = cands.reduce((a, b) => (lignesDe(b).length > lignesDe(a).length ? b : a));
        const bas = Math.max(...enfants.map((el) => el.getBoundingClientRect().bottom));
        const libre = pied.getBoundingClientRect().top - 5 * mm - bas;
        const rangs = lignesDe(cible);
        if (libre < 4 * mm || !rangs.length) continue;
        if (cible.classList.contains('lignes')) {
          // Bloc de lignes : on ajoute des lignes de même hauteur plutôt que d'agrandir l'interligne.
          const h = rangs[0].getBoundingClientRect().height;
          for (let k = 0; k < Math.floor(libre / h); k++) cible.appendChild(rangs[0].cloneNode());
          continue;
        }
        // Tableau : lignes agrandies, sans dépasser 2,5 fois leur hauteur d'origine.
        for (const r of rangs) { const h = r.getBoundingClientRect().height; r.style.height = `${h + Math.min(libre / rangs.length, 1.5 * h)}px`; }
      }
    });
    if (pdf) { mkdirSync(dirname(pdf), { recursive: true }); await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true }); }
    const images = [];
    if (pngDossier) {
      mkdirSync(pngDossier, { recursive: true });
      const blocs = await page.$$('.page');
      for (let i = 0; i < blocs.length; i++) {
        const f = join(pngDossier, `page-${String(i + 1).padStart(2, '0')}.png`);
        await blocs[i].screenshot({ path: f }); images.push(f);
      }
    }
    const nbPages = await page.$$eval('.page', (l) => l.length);
    // Contrôle : aucun contenu ne doit sortir de sa page A4 (zone .corps ou pied de page).
    const debordements = await page.$$eval('.page', (l) => l.map((p, i) => {
      const c = p.querySelector('.corps'); const pied = p.querySelector('.pied');
      const bas = pied ? pied.getBoundingClientRect().top : p.getBoundingClientRect().bottom;
      const trop = c && (c.scrollHeight > c.clientHeight + 1 || c.getBoundingClientRect().bottom > bas + 1);
      return trop ? i + 1 : 0;
    }).filter(Boolean));
    return { nbPages, images, debordements };
  } finally { await navigateur.close(); rmSync(tmp, { force: true }); }
}
