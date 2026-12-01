// Partenariats influenceurs (templates sponsorisés) : tout part de assets/partenaires.json.
// - assets/partenaires.js : données compactes + pastille « QME × <nom> » posée sur les cartes du catalogue
//   (.carte[data-slug]) et des packs (.t-pack avec un lien /catalogue/<slug>/), chargé par assets/site.js ;
// - catalogue/<slug>/index.html : pastille dans l'en-tête et bloc « Partenariat » sous l'en-tête, en HTML statique
//   (lisible sans JavaScript), entre les marqueurs PARTENARIAT-*. Un partenariat inactif ou retiré est effacé.
// « Mon espace » lit le champ `partenaire` ajouté par outils/connexion/generer.mjs.
// À relancer après toute modification : node outils/partenaires/generer.mjs && node outils/connexion/generer.mjs
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const racine = new URL('../../', import.meta.url);
const VERSION = '2026120101'; // à changer avec assets/partenaires.css
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function lirePartenariats() {
  const { partenariats } = JSON.parse(await readFile(new URL('assets/partenaires.json', racine), 'utf8'));
  for (const p of partenariats) {
    for (const c of ['id', 'slug', 'nom', 'court', 'personne', 'role', 'texte', 'mention', 'debut']) {
      if (p[c] === undefined || p[c] === '' || p[c] === null) throw new Error(`partenaires.json : champ « ${c} » manquant (${p.id || '?'})`);
    }
    if (!/^QME × /.test(p.nom)) throw new Error(`partenaires.json : le nom affiché commence par « QME × » (${p.id})`);
    // Décision de Quentin du 01/12/2026 : étiquette « Partenariat » seulement, jamais « rémunéré ».
    if (p.mention !== 'Partenariat') throw new Error(`partenaires.json : la mention est « Partenariat » (${p.id})`);
    if (/rémunér/i.test(JSON.stringify(p))) throw new Error(`partenaires.json : pas de « rémunéré » dans les textes (${p.id})`);
  }
  return partenariats;
}

export const actifs = (liste) => liste.filter((p) => p.actif);

export function pastilleHtml(p) {
  return `<span class="pastille-partenaire" title="${esc(p.mention)} · ${esc(p.personne)}">${esc(p.nom)}</span>`;
}

export function blocHtml(p) {
  const visuel = (src, alt, _txt, classe) => `<img class="${classe}" src="${esc(src)}" alt="${esc(alt)}" width="96" height="96" loading="lazy">`;
  const reseaux = (p.reseaux || []).filter((r) => r.url)
    .map((r) => `<a class="pt-reseau" href="${esc(r.url)}" target="_blank" rel="noopener" data-goatcounter-click="partenaire-${esc(p.id)}-${esc(r.nom.toLowerCase())}">${esc(r.nom)} <span aria-hidden="true">↗</span></a>`).join('');
  // Sans photo ni logo (accord écrit non reçu), le bloc n'a aucun emplacement d'image.
  const visuels = p.photo || p.logo ? `<div class="pt-visuels">${p.photo ? visuel(p.photo, p.photoAlt || p.personne, '', 'pt-photo') : ''}${p.logo ? visuel(p.logo, p.logoAlt || p.court, '', 'pt-logo') : ''}</div>` : '';
  return `<link rel="stylesheet" href="/assets/partenaires.css?v=${VERSION}">
  <aside class="partenariat${visuels ? '' : ' sans-visuel'}" id="partenariat" aria-labelledby="partenariat-titre">
    ${visuels}
    <div class="pt-texte">
      <p class="pt-mention">${esc(p.mention)}</p>
      <h2 id="partenariat-titre">${esc(p.nom)}</h2>
      <p class="pt-role">${esc(p.role)}</p>
      ${p.texte.map((t) => `<p>${esc(t)}</p>`).join('\n      ')}
      ${reseaux ? `<p class="pt-reseaux">${reseaux}</p>` : ''}
      ${p.mentionDetail ? `<p class="pt-detail">${esc(p.mention)} : ${esc(p.mentionDetail)}</p>` : ''}
    </div>
  </aside>`;
}

const RE_PASTILLE = /<!-- PARTENARIAT-PASTILLE-DEBUT -->[\s\S]*?<!-- PARTENARIAT-PASTILLE-FIN -->\n?/;
const RE_BLOC = /\n {2}<!-- PARTENARIAT-BLOC-DEBUT -->[\s\S]*?<!-- PARTENARIAT-BLOC-FIN -->/;

export function appliquerPage(page, p) {
  let html = page.replace(RE_PASTILLE, '').replace(RE_BLOC, '');
  if (!p) return html;
  const tete = html.match(/<div class="section-head">\n?/);
  if (!tete) throw new Error(`section-head absente de catalogue/${p.slug}/`);
  html = html.replace(tete[0], `${tete[0]}<!-- PARTENARIAT-PASTILLE-DEBUT -->${pastilleHtml(p)}<!-- PARTENARIAT-PASTILLE-FIN -->\n`);
  // Le bloc suit la fin de l'en-tête (premier </div> après section-head).
  const i = html.indexOf('</div>', html.indexOf('<div class="section-head">')) + '</div>'.length;
  return `${html.slice(0, i)}\n  <!-- PARTENARIAT-BLOC-DEBUT -->\n  ${blocHtml(p)}\n  <!-- PARTENARIAT-BLOC-FIN -->${html.slice(i)}`;
}

export function scriptCartes(liste) {
  const donnees = Object.fromEntries(actifs(liste).map((p) => [p.slug, { nom: p.nom, personne: p.personne, mention: p.mention }]));
  return `// Généré par outils/partenaires/generer.mjs depuis assets/partenaires.json : ne pas modifier à la main.
window.QME_PARTENAIRES=${JSON.stringify(donnees)};
(function(){var P=window.QME_PARTENAIRES;if(!document.querySelector('link[href^="/assets/partenaires.css"]')){var k=document.createElement('link');k.rel='stylesheet';k.href='/assets/partenaires.css?v=${VERSION}';document.head.appendChild(k);}function pastille(d){var s=document.createElement('span');s.className='pastille-partenaire';s.textContent=d.nom;s.title=d.mention+' · '+d.personne;return s;}
function poser(){document.querySelectorAll('.carte[data-slug],.outil[data-slug]').forEach(function(c){var d=P[c.dataset.slug],a=c.querySelector('a');if(!d||!a||c.querySelector('.pastille-partenaire'))return;var i=a.querySelector('img'),p=pastille(d);if(i){p.classList.add('sur-vignette');a.insertBefore(p,a.firstChild);}else a.insertBefore(p,a.querySelector('b')||a.firstChild);c.classList.add('partenaire');});
document.querySelectorAll('.t-pack').forEach(function(c){var l=c.querySelector('a[href^="/catalogue/"]'),m=l&&l.getAttribute('href').match(/^\\/catalogue\\/([^/]+)\\//),d=m&&P[m[1]],t=c.querySelector('.t-tete');if(!d||!t||c.querySelector('.pastille-partenaire'))return;var i=c.querySelector('img'),p=pastille(d);if(i){p.classList.add('sur-vignette');c.insertBefore(p,c.firstChild);}else t.parentNode.insertBefore(p,t);c.classList.add('partenaire');});}
poser();var r=0;new MutationObserver(function(){if(!r)r=requestAnimationFrame(function(){r=0;poser();});}).observe(document.body,{childList:true,subtree:true});})();
`;
}

// Filtre « Partenariat » du sélecteur du catalogue (templates/index.html), après « Vie personnelle ».
const RE_FILTRE = /<!-- PARTENARIAT-FILTRE-DEBUT -->[\s\S]*?<!-- PARTENARIAT-FILTRE-FIN -->\n?/;
export function appliquerCatalogue(html, liste) {
  const h = html.replace(RE_FILTRE, '');
  const slugs = actifs(liste).map((p) => p.slug);
  if (!slugs.length) return h;
  const ancre = h.match(/ *<button type="button" data-pour="perso"[^>]*>[^<]*<\/button>\n/);
  if (!ancre) throw new Error('bouton « Vie personnelle » absent de templates/index.html');
  const i = h.indexOf(ancre[0]) + ancre[0].length;
  return `${h.slice(0, i)}<!-- PARTENARIAT-FILTRE-DEBUT -->\n        <button type="button" data-pour="partenariat" data-slugs="${esc(slugs.join(' '))}" aria-pressed="false"><span class="seg-point" aria-hidden="true"></span>Partenariat</button>\n<!-- PARTENARIAT-FILTRE-FIN -->\n${h.slice(i)}`;
}

export async function generer() {
  const liste = await lirePartenariats();
  await writeFile(new URL('assets/partenaires.js', racine), scriptCartes(liste));
  const parSlug = Object.fromEntries(actifs(liste).map((p) => [p.slug, p]));
  const pages = [];
  for (const d of await readdir(new URL('catalogue/', racine), { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const f = new URL(`catalogue/${d.name}/index.html`, racine);
    const page = await readFile(f, 'utf8').catch(() => null);
    if (page === null || (!parSlug[d.name] && !page.includes('PARTENARIAT-'))) continue;
    const neuve = appliquerPage(page, parSlug[d.name]);
    if (neuve !== page) { await writeFile(f, neuve); pages.push(d.name); }
  }
  const fc = new URL('templates/index.html', racine), cat = await readFile(fc, 'utf8'), cat2 = appliquerCatalogue(cat, liste);
  if (cat2 !== cat) { await writeFile(fc, cat2); pages.push('templates (filtre)'); }
  return { actifs: Object.keys(parSlug), pagesModifiees: pages };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await generer());
