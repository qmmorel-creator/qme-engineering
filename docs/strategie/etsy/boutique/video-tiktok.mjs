// Vidéo TikTok de lancement de la boutique Etsy QMEngineering (demande de Quentin via le GOD, 07/12/2026) : 18 s, 1080 × 1920,
// musique QME, moteur unique docs/videos/rendu.mjs. Couvertures réelles des kits et captures réelles du mode démo ;
// aucune adresse de site ni Gumroad : seulement « QMEngineering sur Etsy ». Prix lus dans la demande (Budget et Papiers 12,90 €,
// Habitudes, Repas, Révision 9,90 €). Accroche entière dès la première image.
// Usage : node docs/strategie/etsy/boutique/video-tiktok.mjs   → docs/strategie/etsy/boutique/video/qme-etsy-lancement-tiktok.mp4
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { RACINE, C, CSS, SYMBOLE, documentHtml, rendre, chromium } from '../../../../outils/etsy/pdf.mjs';
import { KITS } from '../kits/kits.mjs';
import { rendrePage } from '../../../videos/rendu.mjs';

const DUREE = 18;
const tmp = join(tmpdir(), `qme-etsy-tiktok-${process.pid}`); mkdirSync(tmp, { recursive: true });
const ordre = ['budget', 'papiers', 'habitudes', 'repas', 'revision'];

// 1. Couvertures réelles (page 1 de chaque kit).
for (const slug of ordre) {
  const kit = KITS[slug](); const total = kit.pages.length;
  kit.sommaire = kit.pages.map((f, i) => [f.titre, i + 1]).filter((_, i) => kit.pages[i].sommaire !== false);
  const { images } = await rendre(documentHtml([kit.pages[0](1, total, kit)]), { pngDossier: join(tmp, `c-${slug}`) });
  copyFileSync(images[0], join(tmp, `couv-${slug}.png`));
}
// 2. Captures réelles du mode démo (budget sur téléphone et ordinateur), sans la barre du site ni le panneau d'aide.
const serveur = spawn('python3', ['-m', 'http.server', '8768', '--bind', '127.0.0.1'], { cwd: RACINE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const nav = await chromium().launch();
try {
  for (const [nom, vp, dsf] of [['tel', { width: 390, height: 844 }, 3], ['bureau', { width: 1280, height: 800 }, 2]]) {
    const ctx = await nav.newContext({ viewport: vp, deviceScaleFactor: dsf }); const pg = await ctx.newPage();
    await pg.goto('http://127.0.0.1:8768/templates/budget/?demo'); await pg.waitForTimeout(2500);
    await pg.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); });
    await pg.addStyleTag({ content: '.qme-bandeau,.qme-relier,.bandeau-demo{display:none!important}' });
    await pg.waitForTimeout(400); await pg.screenshot({ path: join(tmp, `demo-${nom}.png`) }); await ctx.close();
  }
} finally { await nav.close(); serveur.kill(); }

// 3. Page animée verticale : window.placer(ms) place chaque image (rendu déterministe).
const symb = (px, fond = C.encre) => SYMBOLE(1).replace(/width:1mm;height:1mm/, `width:${px}px;height:${px}px`).replace(`fill="${C.encre}"`, `fill="${fond}"`);
const mot = (px) => `<b style="font-size:${px}px;font-weight:800;letter-spacing:-.02em">Q<span style="color:${C.bleu}">M</span><span style="color:${C.jaune}">E</span></b>`;
const ombre = 'box-shadow:0 30px 60px rgba(36,34,31,.2),0 6px 14px rgba(36,34,31,.12)';
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS()}
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:${C.papier};font-family:Outfit}
.sc{position:absolute;inset:0;opacity:0}
.t{font-weight:800;letter-spacing:-.03em;line-height:1.02}
.formes{position:absolute;inset:0}
.etq{display:inline-block;background:${C.encre};color:#fff;padding:8px 22px;border-radius:8px}
</style></head><body>
<svg class="formes" viewBox="0 0 1080 1920"><circle id="rond" cx="1000" cy="300" r="260" fill="${C.jaune}" opacity=".45"/><path id="quart" d="M0 1920 V1560 A360 360 0 0 1 360 1920 Z" fill="${C.bleu}" opacity=".4"/><rect id="carre" x="860" y="1700" width="220" height="220" fill="${C.rouge}" opacity=".5"/></svg>
<div class="sc" id="s1" style="opacity:1">
  <div style="position:absolute;left:90px;top:330px;font-size:40px;font-weight:700;letter-spacing:.12em;color:${C.rouge}">NOUVEAU · BOUTIQUE ETSY</div>
  <div class="t" style="position:absolute;left:90px;top:400px;font-size:112px;width:900px">Votre maison<br>organisée,<br><span style="background:${C.jaune};padding:0 14px">sur papier</span><br>et sur téléphone.</div>
  <div class="t" style="position:absolute;left:90px;top:1060px;font-size:64px;color:${C.texte2}">5 kits imprimables<br>en français, dès 9,90 €</div>
  <div id="logo" style="position:absolute;left:90px;top:1330px;display:flex;align-items:center;gap:24px">${symb(110)}${mot(96)}</div></div>
<div class="sc" id="s2"><div class="t" style="position:absolute;left:90px;top:300px;font-size:92px">5 kits<br>imprimables</div>
  <div style="position:absolute;left:90px;top:540px;font-size:42px;line-height:1.45;color:${C.texte2}">Budget · Papiers du foyer<br>Habitudes · Repas · Révisions</div>
  ${ordre.map((s, i) => `<img id="k${i}" src="couv-${s}.png" style="position:absolute;width:400px;left:${[90, 590, 90, 590, 340][i]}px;top:${[760, 760, 1060, 1060, 1360][i]}px;border-radius:6px;${ombre}">`).join('')}</div>
<div class="sc" id="s3"><div class="t" style="position:absolute;left:90px;top:300px;font-size:88px">+ leur version<br>web, offerte</div>
  <div style="position:absolute;left:90px;top:540px;font-size:44px;line-height:1.45;color:${C.texte2}">Le même outil sur votre téléphone,<br>avec les calculs faits pour vous.</div>
  <div id="tel" style="position:absolute;left:300px;top:760px;width:480px;padding:14px;background:${C.encre};border-radius:56px;${ombre}"><img src="demo-tel.png" style="width:100%;display:block;border-radius:44px"></div></div>
<div class="sc" id="s4"><div class="t" style="position:absolute;left:90px;top:300px;font-size:88px">Les prix</div>
  <div style="position:absolute;left:90px;top:470px;font-size:54px;line-height:1.7;font-weight:700">
  ${[['Budget', '12,90 €'], ['Papiers du foyer', '12,90 €'], ['Habitudes', '9,90 €'], ['Repas', '9,90 €'], ['Planning de révision', '9,90 €']].map(([n, p], i) => `<div id="p${i}" style="display:flex;justify-content:space-between;width:900px;border-bottom:3px solid ${C.encre}22">${n}<span>${p}</span></div>`).join('')}</div>
  <div style="position:absolute;left:90px;top:1060px;font-size:44px;color:${C.texte2}">Chaque kit avec sa version web offerte.</div></div>
<div class="sc" id="s5">
  <div style="position:absolute;left:90px;top:420px;display:flex;flex-direction:column;gap:40px;font-size:56px;font-weight:800">${['Téléchargez', 'Imprimez', 'Ouvrez la version web'].map((t, i) => `<div id="e${i}" style="display:flex;align-items:center;gap:26px"><span style="width:96px;height:96px;border-radius:12px;background:${C.encre};color:#fff;display:flex;align-items:center;justify-content:center">${i + 1}</span>${t}</div>`).join('')}</div>
  <div id="fin" style="position:absolute;left:90px;top:900px;display:flex;align-items:center;gap:26px">${symb(130)}${mot(112)}</div>
  <div id="fint" class="t" style="position:absolute;left:90px;top:1100px;font-size:76px"><span class="etq">QMEngineering</span><br>sur Etsy</div>
  <div id="bio" style="position:absolute;left:90px;top:1320px;font-size:44px;color:${C.texte2}">Lien en bio.</div></div>
<script>
const $ = (i) => document.getElementById(i);
const lim = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = lim(x); return 1 - Math.pow(1 - x, 3); };
const fenetre = (ms, a, b, f = 350) => Math.min(a === 0 ? 1 : ease((ms - a) / f), 1 - ease((ms - (b - f)) / f));
window.placer = (ms) => {
  const v = { s1: fenetre(ms, 0, 3400), s2: fenetre(ms, 3400, 7400), s3: fenetre(ms, 7400, 11000), s4: fenetre(ms, 11000, 14400), s5: ms < 14400 ? 0 : ease((ms - 14400) / 350) };
  for (const [k, o] of Object.entries(v)) $(k).style.opacity = o;
  for (let i = 0; i < 5; i++) { const p = ease((ms - 3600 - i * 160) / 550); $('k' + i).style.transform = 'translateY(' + (300 * (1 - p)) + 'px) rotate(' + ((i % 2 ? 2 : -2) * p) + 'deg)'; }
  $('tel').style.transform = 'translateY(' + (400 * (1 - ease((ms - 7600) / 700))) + 'px)';
  for (let i = 0; i < 5; i++) { const p = ease((ms - 11200 - i * 220) / 400); $('p' + i).style.opacity = p; }
  for (let i = 0; i < 3; i++) { const p = ease((ms - 14500 - i * 280) / 400); $('e' + i).style.opacity = p; $('e' + i).style.transform = 'translateX(' + (-40 * (1 - p)) + 'px)'; }
  const f = ease((ms - 15500) / 450); $('fin').style.opacity = f; $('fint').style.opacity = f; $('bio').style.opacity = ease((ms - 16000) / 450);
  $('rond').setAttribute('cy', 300 + 40 * Math.sin(ms / 1400)); $('quart').setAttribute('transform', 'translate(0,' + (20 * Math.sin(ms / 1700)) + ')');
};
window.placer(0);
</script></body></html>`;
writeFileSync(join(tmp, 'tiktok.html'), html);
const sortie = join(RACINE, 'docs/strategie/etsy/boutique/video/qme-etsy-lancement-tiktok.mp4');
try {
  const r = await rendrePage({ page: join(tmp, 'tiktok.html'), duree: DUREE, couverture: 300, sortie, largeur: 1080, hauteur: 1920 });
  console.log(`${sortie.replace(RACINE + '/', '')} : ${r.images} images, ${(r.taille / 1e6).toFixed(2)} Mo, musique QME`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
