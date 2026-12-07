// Briques de mise en page des kits imprimables Etsy (A4, charte « Papier »). Contenu des kits : kits.mjs.
import { C, MARQUE, marqueur, echapper as e } from '../../../../outils/etsy/pdf.mjs';
export { C, marqueur, e };

export const COULEURS = [C.rouge, C.bleu, C.jaune, C.vert];
export const ANNEE = 2027;
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export { MOIS };

// Une page de contenu : en-tête (marque + nom du kit), titre à marqueur, introduction, corps, pied numéroté.
// Renvoie une fonction (n, total, kit) → HTML, pour numéroter une fois toutes les pages connues.
let rang = 0;
export function page({ titre, intro = '', corps, forme, couleur, sommaire = true }) {
  const i = rang++;
  const f = (n, total, kit) => `<section class="page">
  <div class="tete">${MARQUE(6)}<span class="kit">${e(kit.nom)}</span></div>
  <div class="titre">${marqueur(forme || ['carre', 'rond', 'triangle'][i % 3], couleur || COULEURS[i % 4], 4.2)}<h1>${e(titre)}</h1></div>
  ${intro ? `<p class="intro">${intro}</p>` : ''}
  <div class="corps">${typeof corps === 'function' ? corps(kit) : corps}</div>
  <div class="pied"><span>QME · ${e(kit.nom)}</span><span>${n} / ${total}</span></div>
</section>`;
  f.titre = titre; f.sommaire = sommaire;
  return f;
}

// Tableau à remplir. cols : [[libellé, largeur en % ou ''], …] ; pre : valeurs déjà écrites dans les premières colonnes.
export function tableau(cols, { lignes = 10, h = 8, pre = [], classe = '', centre = [] } = {}) {
  const tete = `<tr>${cols.map(([t, w], j) => `<th style="${w ? `width:${w}` : ''}${centre.includes(j) ? ';text-align:center' : ''}">${t}</th>`).join('')}</tr>`;
  const n = Math.max(lignes, pre.length);
  const corps = Array.from({ length: n }, (_, i) => {
    const v = pre[i] == null ? [] : Array.isArray(pre[i]) ? pre[i] : [pre[i]];
    return `<tr style="height:${h}mm">${cols.map((_, j) => `<td class="${v[j] != null && j === 0 ? 'pre' : ''}"${centre.includes(j) ? ' style="text-align:center"' : ''}>${v[j] ?? ''}</td>`).join('')}</tr>`;
  }).join('');
  return `<table class="${classe}">${tete}${corps}</table>`;
}

export const caseVide = (mm = 3.4) => `<span class="case" style="width:${mm}mm;height:${mm}mm;margin:0"></span>`;
export const rondVide = (mm = 3.4) => `<span class="case" style="width:${mm}mm;height:${mm}mm;margin:0;border-radius:50%"></span>`;

// Grille de suivi : une ligne par élément, une colonne par jour (1 à 31 ou L…D).
export function grilleJours({ lignes = 12, h = 8, libelle = 'Habitude', jours = 31, larg = 40, fin = [] } = {}) {
  const tetes = jours === 7 ? ['L', 'M', 'M', 'J', 'V', 'S', 'D'] : Array.from({ length: jours }, (_, i) => i + 1);
  const tete = `<tr><th style="width:${larg}mm">${libelle}</th>${tetes.map((t) => `<th class="petit">${t}</th>`).join('')}${fin.map(([t, w]) => `<th class="petit" style="width:${w}mm">${t}</th>`).join('')}</tr>`;
  const ligne = `<tr style="height:${h}mm"><td></td>${tetes.map((_, i) => `<td class="petit"${i % 7 === 6 && jours === 31 ? ` style="border-right:.45mm solid ${C.texte2}"` : ''}></td>`).join('')}${fin.map(() => '<td></td>').join('')}</tr>`;
  return `<table class="grille">${tete}${ligne.repeat(lignes)}</table>`;
}

// « Année en pixels » : 12 mois × 31 jours, jours inexistants grisés (année ANNEE).
export function anneePixels(titre, h = 5.2) {
  const nb = (m) => new Date(ANNEE, m + 1, 0).getDate();
  const tete = `<tr><th style="width:15mm"></th>${Array.from({ length: 31 }, (_, i) => `<th class="petit">${i + 1}</th>`).join('')}</tr>`;
  const lignes = MOIS.map((m, k) => `<tr style="height:${h}mm"><td class="petit" style="text-align:left;padding-left:1.2mm;font-weight:600">${m.slice(0, 4)}.</td>${Array.from({ length: 31 }, (_, j) => `<td class="petit"${j >= nb(k) ? ` style="background:${C.trait}"` : ''}></td>`).join('')}</tr>`).join('');
  return `<h2>${marqueur('rond', C.jaune)} ${titre}</h2><table class="grille">${tete}${lignes}</table>`;
}

// Calendrier annuel en 12 petits mois (lundi en premier).
export function calendrier(annee = ANNEE) {
  const mois = MOIS.map((nom, m) => {
    const premier = (new Date(annee, m, 1).getDay() + 6) % 7; const n = new Date(annee, m + 1, 0).getDate();
    const cases = [...Array(premier).fill(''), ...Array.from({ length: n }, (_, i) => i + 1)];
    while (cases.length % 7) cases.push('');
    const sem = []; for (let i = 0; i < cases.length; i += 7) sem.push(cases.slice(i, i + 7));
    return `<div class="mois-mini carte"><h3>${marqueur(['rond', 'carre', 'triangle'][m % 3], COULEURS[m % 4], 2.4)} ${nom}</h3><table><tr>${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j) => `<th>${j}</th>`).join('')}</tr>${sem.map((s) => `<tr>${s.map((d, k) => `<td style="${k > 4 ? `color:${C.discret}` : ''}">${d}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }).join('');
  return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3.5mm">${mois}</div>`;
}

export const lignes = (n, h = 8) => `<div class="lignes">${`<i style="height:${h}mm"></i>`.repeat(n)}</div>`;
export const champ = (libelle, larg = 40) => `<span style="display:inline-flex;align-items:flex-end;gap:2mm;margin-right:6mm"><span class="etiquette">${libelle}</span><span style="display:inline-block;width:${larg}mm;border-bottom:.3mm solid ${C.texte2};height:5mm"></span></span>`;
export const champs = (...l) => `<div style="display:flex;flex-wrap:wrap;gap:2mm 0;margin-bottom:4mm">${l.map(([t, w]) => champ(t, w)).join('')}</div>`;
export const coches = (items) => `<div>${items.map((t) => `<div class="coche"><span class="case"></span>${t}</div>`).join('')}</div>`;
export const carte = (titre, contenu, { forme = 'carre', couleur = C.rouge, fond = false, style = '' } = {}) => `<div class="carte${fond ? ' fond' : ''}" style="${style}"><h3>${marqueur(forme, couleur, 2.6)} ${titre}</h3>${contenu}</div>`;
export const puces = (items) => `<ul class="puces">${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;
export const etapes = (items) => `<ol class="etapes" style="list-style:none;padding:0">${items.map((t) => `<li>${t}</li>`).join('')}</ol>`;
export const ronds = (n, { mm = 13, col = 6, depart = 1 } = {}) => `<div style="display:grid;grid-template-columns:repeat(${col},1fr);gap:3mm;justify-items:center">${Array.from({ length: n }, (_, i) => `<div style="width:${mm}mm;height:${mm}mm;border:.35mm solid ${C.texte2};border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;color:${C.discret};font-size:9pt">${i + depart}</div>`).join('')}</div>`;

// Couverture : grandes formes Bauhaus en filigrane, titre, contenu du kit, mention du bonus.
export function couverture({ nom, accroche, pour, contenu, couleur = C.rouge }) {
  const f = (n, total, kit) => `<section class="page" style="padding:0">
  <svg viewBox="0 0 210 297" style="position:absolute;inset:0;width:210mm;height:297mm" aria-hidden="true">
    <circle cx="196" cy="18" r="52" fill="${C.jaune}" opacity=".55"/>
    <path d="M0 297 V205 A92 92 0 0 1 92 297 Z" fill="${C.bleu}" opacity=".6"/>
    <rect x="150" y="226" width="60" height="71" fill="${couleur}" opacity=".7"/>
    <circle cx="150" cy="226" r="14" fill="#fff"/>
  </svg>
  <div style="position:relative;padding:16mm 16mm 0;display:flex;flex-direction:column;height:100%">
    <div>${MARQUE(10)}</div>
    <div style="margin-top:40mm"><span class="etiquette" style="background:#fff;border:.3mm solid ${C.trait}">Kit imprimable · A4 · ${total} pages</span></div>
    <h1 style="font-size:40pt;line-height:.98;margin:5mm 0 5mm;max-width:150mm">${e(nom)}</h1>
    <p style="font-size:14pt;color:${C.texte2};max-width:140mm;line-height:1.3">${accroche}</p>
    <p style="font-size:10pt;color:${C.discret};margin-top:3mm;max-width:140mm">${pour}</p>
    <div class="carte" style="margin-top:10mm;max-width:118mm;background:rgba(255,255,255,.92)">
      <h3>${marqueur('carre', couleur, 2.6)} Dans ce kit</h3>${puces(contenu)}
    </div>
    <div style="margin-top:6mm;display:inline-flex;align-items:center;gap:3mm;background:${C.encre};color:#fff;border-radius:1.2mm;padding:3mm 4mm;align-self:flex-start;font-weight:700;font-size:10.5pt">${marqueur('rond', C.jaune, 3)} + votre version web offerte (voir la dernière page)</div>
  </div>
</section>`;
  f.titre = 'Couverture'; f.sommaire = false;
  return f;
}

// Mode d'emploi + sommaire automatique (deuxième page de chaque kit).
export function modeEmploi({ etapes: et, conseils }) {
  return page({ titre: 'Mode d\'emploi', sommaire: false, forme: 'rond', couleur: C.jaune,
    intro: 'Ce kit s\'utilise seul, au crayon. Imprimez-le une fois en entier, puis réimprimez les pages à remplir chaque semaine ou chaque mois.',
    corps: (kit) => `<div class="deux" style="align-items:start">
      <div>${etapes(et)}
        <h2>${marqueur('carre', C.rouge)} Bien imprimer</h2>${puces(['Format A4, échelle « taille réelle » (100 %) : ne pas « ajuster à la page ».', 'Papier 90 g ou plus si vous écrivez au feutre.', 'Recto seul pour les pages à réimprimer ; recto-verso pour le reste.', 'Perforez à gauche (marge prévue) pour un classeur ou un trieur.'])}
        <h2>${marqueur('triangle', C.bleu)} Conseils</h2>${puces(conseils)}
      </div>
      <div class="carte fond"><h3>${marqueur('carre', C.encre, 2.6)} Sommaire</h3>
        ${kit.sommaire.map(([t, n]) => `<div style="display:flex;justify-content:space-between;gap:3mm;padding:1.25mm 0;border-bottom:.25mm solid ${C.trait};font-size:9pt"><span>${e(t)}</span><b>${n}</b></div>`).join('')}
      </div>
    </div>` });
}

// Page bonus commune : version web offerte, ouverte avec le code personnel envoyé après la commande.
export function bonus({ nomWeb, apports }) {
  return page({ titre: 'Bonus : votre version web offerte', sommaire: true, forme: 'rond', couleur: C.vert,
    intro: `Votre achat comprend aussi l'accès à vie à la version web de « ${e(nomWeb)} », sur téléphone, tablette et ordinateur. Sans abonnement.`,
    corps: `<div class="deux" style="align-items:start">
      <div>
        <h2>${marqueur('carre', C.rouge)} Ce qu'elle ajoute au papier</h2>${puces(apports)}
        <h2>${marqueur('triangle', C.bleu)} Comment l'ouvrir</h2>
        ${etapes(['Après votre commande, vous recevez par la messagerie Etsy votre <b>code d\'accès personnel</b> (format <b>XXX-XXXX-XXXX-XXXX-XXXX</b>) et sa fiche d\'accès en PDF.', 'Ouvrez <b>qm-engineering.fr/etsy</b> dans votre navigateur.', 'Saisissez votre code : la version web s\'ouvre. Ajoutez-la à l\'écran d\'accueil de votre téléphone pour la retrouver comme une application.'])}
      </div>
      <div>
        <div class="carte fond" style="text-align:center;padding:8mm 4mm">
          <div class="note" style="letter-spacing:.14em;text-transform:uppercase;font-weight:700">Page d'activation</div>
          <div style="font-size:19pt;font-weight:800;margin:3mm 0;letter-spacing:-.02em">qm-engineering.fr/etsy</div>
          <div style="display:flex;justify-content:center;gap:2mm">${marqueur('rond', C.rouge)}${marqueur('carre', C.jaune)}${marqueur('triangle', C.bleu)}</div>
        </div>
        <h2>${marqueur('rond', C.jaune)} À savoir</h2>${puces(['Le code est personnel : il ouvre <b>vos</b> données. Ne le partagez pas.', 'Vos données sont enregistrées en ligne et sur votre appareil ; la version web fonctionne aussi hors connexion.', 'Une question, un code non reçu ? Écrivez-nous par la messagerie Etsy : réponse sous 24 h ouvrées.', 'Le kit imprimable reste utilisable seul, avec ou sans la version web.'])}
      </div>
    </div>` });
}
