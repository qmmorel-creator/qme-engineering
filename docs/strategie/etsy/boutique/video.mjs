// Vidéo à la une de la boutique Etsy QMEngineering : 15 s, 1920 × 1080, musique QME, moteur unique docs/videos/rendu.mjs.
// Couvertures réelles des kits et captures réelles du mode démo ; aucune adresse de site, aucun prix.
// Usage : node docs/strategie/etsy/boutique/video.mjs   → docs/strategie/etsy/boutique/video/qme-etsy-accueil.mp4
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { RACINE, C, CSS, SYMBOLE, documentHtml, rendre, chromium } from '../../../../outils/etsy/pdf.mjs';
import { KITS } from '../kits/kits.mjs';
import { rendrePage } from '../../../videos/rendu.mjs';

const DUREE = 15;
const tmp = join(tmpdir(), `qme-etsy-video-${process.pid}`); mkdirSync(tmp, { recursive: true });
const ordre = ['budget', 'papiers', 'habitudes', 'repas', 'revision'];

// 1. Couvertures réelles (page 1 de chaque kit).
for (const slug of ordre) {
  const kit = KITS[slug](); const total = kit.pages.length;
  kit.sommaire = kit.pages.map((f, i) => [f.titre, i + 1]).filter((_, i) => kit.pages[i].sommaire !== false);
  const { images } = await rendre(documentHtml([kit.pages[0](1, total, kit)]), { pngDossier: join(tmp, `c-${slug}`) });
  copyFileSync(images[0], join(tmp, `couv-${slug}.png`));
}
// 2. Captures réelles du mode démo (budget sur téléphone et ordinateur), sans la barre du site ni le panneau d'aide.
const serveur = spawn('python3', ['-m', 'http.server', '8767', '--bind', '127.0.0.1'], { cwd: RACINE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const nav = await chromium().launch();
try {
  for (const [nom, vp, dsf] of [['tel', { width: 390, height: 844 }, 3], ['bureau', { width: 1280, height: 800 }, 2]]) {
    const ctx = await nav.newContext({ viewport: vp, deviceScaleFactor: dsf }); const pg = await ctx.newPage();
    await pg.goto('http://127.0.0.1:8767/templates/budget/?demo'); await pg.waitForTimeout(2500);
    await pg.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); });
    await pg.addStyleTag({ content: '.qme-bandeau,.qme-relier,.bandeau-demo{display:none!important}' });
    await pg.waitForTimeout(400); await pg.screenshot({ path: join(tmp, `demo-${nom}.png`) }); await ctx.close();
  }
} finally { await nav.close(); serveur.kill(); }

// 3. Page animée : window.placer(ms) place chaque image (rendu déterministe).
const symb = (px, fond = C.encre) => SYMBOLE(1).replace(/width:1mm;height:1mm/, `width:${px}px;height:${px}px`).replace(`fill="${C.encre}"`, `fill="${fond}"`);
const mot = (px) => `<b style="font-size:${px}px;font-weight:800;letter-spacing:-.02em">Q<span style="color:${C.bleu}">M</span><span style="color:${C.jaune}">E</span></b>`;
const ombre = 'box-shadow:0 30px 60px rgba(36,34,31,.2),0 6px 14px rgba(36,34,31,.12)';
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS()}
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:${C.papier};font-family:Outfit}
.sc{position:absolute;inset:0;opacity:0}
.t{font-weight:800;letter-spacing:-.03em;line-height:1.02}
.formes{position:absolute;inset:0}
</style></head><body>
<svg class="formes" viewBox="0 0 1920 1080"><circle id="rond" cx="1800" cy="90" r="330" fill="${C.jaune}" opacity=".4"/><path id="quart" d="M0 1080 V700 A380 380 0 0 1 380 1080 Z" fill="${C.bleu}" opacity=".4"/><rect id="carre" x="1660" y="880" width="260" height="200" fill="${C.rouge}" opacity=".5"/></svg>
<div class="sc" id="s1" style="display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
  <div id="logo" style="display:flex;align-items:center;gap:30px">${symb(170)}${mot(150)}</div>
  <div id="s1t" class="t" style="font-size:96px;margin-top:60px">S'organiser à la maison,<br>simplement.</div></div>
<div class="sc" id="s2"><div class="t" style="position:absolute;left:140px;top:110px;font-size:84px">5 kits imprimables<br>en français</div>
  <div style="position:absolute;left:140px;top:340px;font-size:40px;color:${C.texte2}">Budget · Papiers du foyer · Habitudes · Repas · Révisions</div>
  ${ordre.map((s, i) => `<img id="k${i}" src="couv-${s}.png" style="position:absolute;width:310px;left:${190 + i * 320}px;top:440px;border-radius:6px;${ombre}">`).join('')}</div>
<div class="sc" id="s3"><div class="t" style="position:absolute;left:140px;top:200px;font-size:84px;width:780px">+ leur version web,<br>offerte à vie</div>
  <div style="position:absolute;left:140px;top:450px;font-size:42px;line-height:1.5;color:${C.texte2};width:760px">Le même outil sur votre téléphone,<br>avec les calculs faits pour vous.<br>Sans abonnement.</div>
  <img id="bur" src="demo-bureau.png" style="position:absolute;left:1040px;top:150px;width:1000px;border-radius:14px;${ombre}">
  <div id="tel" style="position:absolute;left:960px;top:240px;width:330px;padding:12px;background:${C.encre};border-radius:46px;${ombre}"><img src="demo-tel.png" style="width:100%;display:block;border-radius:36px"></div></div>
<div class="sc" id="s4" style="display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
  <div style="display:flex;gap:70px;font-size:50px;font-weight:800">${['Téléchargez', 'Imprimez', 'Ouvrez la version web'].map((t, i) => `<div id="e${i}" style="display:flex;align-items:center;gap:22px"><span style="width:84px;height:84px;border-radius:10px;background:${C.encre};color:#fff;display:flex;align-items:center;justify-content:center">${i + 1}</span>${t}</div>`).join('')}</div>
  <div id="fin" style="margin-top:110px;display:flex;align-items:center;gap:26px">${symb(120)}${mot(104)}</div>
  <div id="fint" style="font-size:40px;color:${C.texte2};margin-top:26px">Kits imprimables · version web offerte</div></div>
<script>
const $ = (i) => document.getElementById(i);
const lim = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = lim(x); return 1 - Math.pow(1 - x, 3); };
const fenetre = (ms, a, b, f = 400) => Math.min(ease((ms - a) / f), 1 - ease((ms - (b - f)) / f));
window.placer = (ms) => {
  const v = { s1: fenetre(ms, 0, 3200), s2: fenetre(ms, 3200, 7600), s3: fenetre(ms, 7600, 11800), s4: ms < 11800 ? 0 : ease((ms - 11800) / 400) };
  for (const [k, o] of Object.entries(v)) $(k).style.opacity = o;
  $('logo').style.transform = 'scale(' + (0.85 + 0.15 * ease(ms / 700)) + ')';
  $('s1t').style.transform = 'translateY(' + (40 * (1 - ease((ms - 300) / 600))) + 'px)';
  for (let i = 0; i < 5; i++) { const p = ease((ms - 3500 - i * 180) / 600); $('k' + i).style.transform = 'translateY(' + (260 * (1 - p)) + 'px) rotate(' + ((i - 2) * 3 * p) + 'deg)'; }
  $('bur').style.transform = 'translateX(' + (180 * (1 - ease((ms - 7800) / 700))) + 'px)';
  $('tel').style.transform = 'translateY(' + (300 * (1 - ease((ms - 8200) / 700))) + 'px)';
  for (let i = 0; i < 3; i++) { const p = ease((ms - 12000 - i * 300) / 450); $('e' + i).style.opacity = p; $('e' + i).style.transform = 'translateY(' + (30 * (1 - p)) + 'px)'; }
  const f = ease((ms - 13000) / 500); $('fin').style.opacity = f; $('fint').style.opacity = f;
  $('rond').setAttribute('cy', 90 + 40 * Math.sin(ms / 1400)); $('quart').setAttribute('transform', 'translate(0,' + (20 * Math.sin(ms / 1700)) + ')');
};
window.placer(0);
</script></body></html>`;
writeFileSync(join(tmp, 'accueil.html'), html);
const sortie = join(RACINE, 'docs/strategie/etsy/boutique/video/qme-etsy-accueil.mp4');
mkdirSync(join(RACINE, 'docs/strategie/etsy/boutique/video'), { recursive: true });
try {
  const r = await rendrePage({ page: join(tmp, 'accueil.html'), duree: DUREE, couverture: 5600, sortie, largeur: 1920, hauteur: 1080, tailleMax: 12 });
  console.log(`${sortie.replace(RACINE + '/', '')} : ${r.images} images, ${(r.taille / 1e6).toFixed(2)} Mo, musique QME`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
