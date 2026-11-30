// Applique la variante D « Papier » (Bauhaus adouci) à un template, sur le modèle de templates/habitudes.
// Usage : node docs/production/bauhaus-adouci.mjs <slug…>   (idempotent : un template déjà traité est ignoré)
import { readFileSync, writeFileSync } from 'node:fs';
const MARQ = '/* ============ Bauhaus doux · variante « Papier »';
const M = (f) => `<svg class="marqueur" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">${f}</svg>`;
const FORMES = [
  M('<circle cx="5" cy="5" r="5" fill="var(--rouge)"/>'),
  M('<rect width="10" height="10" fill="var(--bleu)"/>'),
  M('<path d="M0 10V5h5V0h5v10Z" fill="var(--vert)"/>'),
  M('<path d="M5 0 10 10H0Z" fill="var(--jaune)"/>'),
  M('<path d="M0 10A5 5 0 0 1 10 10Z" fill="var(--rouge)"/>'),
  M('<rect x="1.5" y="1.5" width="7" height="7" transform="rotate(45 5 5)" fill="var(--bleu)"/>'),
];
const T = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TRAIT = {
  reglages: T('<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="1.8" fill="var(--surface)"/><circle cx="15" cy="12" r="1.8" fill="var(--surface)"/><circle cx="10" cy="17" r="1.8" fill="var(--surface)"/>'),
  aide: T('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>'),
};
const CSS = readFileSync(new URL('./bauhaus-adouci.css', import.meta.url), 'utf8');
for (const slug of process.argv.slice(2)) {
  const d = `templates/${slug}`;
  let css = readFileSync(`${d}/app.css`, 'utf8');
  const deja = css.includes(MARQ);
  if (deja) css = css.slice(0, css.indexOf(MARQ));
  // Arrondis Pastel propres au template (pilules, grands rayons) ramenés à 4 px ; les ronds (50 %) restent.
  const sels = new Set();
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*border-radius:\s*(?:999px|[1-9]\d+px)[^{}]*)\}/g)) {
    for (const sel of m[1].split(',').map((x) => x.trim())) if (sel && !sel.startsWith('@') && !/\.onglet|::?(before|after|backdrop)/.test(sel)) sels.add(sel);
  }
  const propre = sels.size ? `/* Arrondis propres à ce template */\n${[...sels].join(',\n')}{border-radius:var(--r-doux)}\n` : '';
  if (deja) { writeFileSync(`${d}/app.css`, css.replace(/\n*$/, '\n\n') + CSS + propre); console.log(`${slug} : bloc régénéré, ${sels.size} sélecteurs arrondis`); continue; }
  let js = readFileSync(`${d}/app.js`, 'utf8');
  const ong = js.match(/const ONGLETS = \[(.*?)\];/s);
  let ids = ong ? [...ong[1].matchAll(/\['([\w-]+)'/g)].map((m) => m[1]) : [];
  // Quelques templates construisent leurs onglets à l'exécution (modes ou vocabulaire variable).
  // Dans ce cas, les clés de leur table ICONES donnent la liste complète des marqueurs à remplacer.
  if (!ids.length) {
    const icones = js.match(/const ICONES = \{([\s\S]*?)^\s*\};/m);
    if (!icones) throw new Error(`${slug} : ONGLETS et table ICONES introuvables`);
    ids = [...icones[1].matchAll(/^\s*([\w-]+):\s*'<svg/gm)].map((m) => m[1]);
  }
  const rempl = Object.fromEntries(ids.map((id, i) => [id, FORMES[i % FORMES.length]]));
  Object.assign(rempl, TRAIT);
  const vus = [];
  js = js.replace(/^(\s*)([\w-]+|'[\w-]+'): '<svg.*?<\/svg>',/gm, (l, esp, k) => {
    const cle = k.replace(/'/g, '');
    if (!rempl[cle]) return l;
    vus.push(cle); return `${esp}${k}: '${rempl[cle]}',`;
  });
  const manquants = ids.filter((id) => !vus.includes(id));
  writeFileSync(`${d}/app.js`, js);
  writeFileSync(`${d}/app.css`, css.replace(/\n*$/, '\n\n') + CSS + propre);
  console.log(`${slug} : ${vus.length} icônes remplacées${manquants.length ? ` ; sans icône : ${manquants.join(', ')}` : ''}`);
}
