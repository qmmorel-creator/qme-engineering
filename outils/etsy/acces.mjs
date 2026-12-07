// Accès d'un acheteur Etsy à la version web offerte avec un kit imprimable (voie A du test Etsy, 07/12/2026).
// Génère un code d'accès (outils/templates/generer-code.mjs), la fiche d'accès PDF d'une page à envoyer à l'acheteur,
// et inscrit la ligne dans docs/templates/codes-gratuits.md (section « Codes Etsy », source « Etsy »).
//
// Usage : TEMPLATES_SECRET=… node outils/etsy/acces.mjs <PRODUIT> <n° de commande Etsy> [--sortie dossier] [--essai] [--force]
//   PRODUIT : HBT (habitudes), BDG (budget), DCS (papiers), RPS (repas), REV (revision) ; le nom du dossier marche aussi.
//   --essai : n'écrit pas dans le registre (fiche produite dans le dossier temporaire du système).
//   --force : accepte une commande déjà inscrite (second code pour la même commande, à justifier dans le registre).
// Le secret doit être celui du site (variable Netlify TEMPLATES_SECRET), sinon le code sera refusé.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { RACINE, MARQUE, C, marqueur, echapper as e, documentHtml, rendre } from './pdf.mjs';

export const ETSY = {
  HBT: { slug: 'habitudes', nom: 'Habitudes et routines', web: 'Suivi d\'habitudes et routines' },
  BDG: { slug: 'budget', nom: 'Mon Budget', web: 'Mon Budget' },
  DCS: { slug: 'papiers', nom: 'Papiers du foyer', web: 'Papiers du foyer' },
  RPS: { slug: 'repas', nom: 'Repas de la semaine', web: 'Repas de la semaine et liste de courses' },
  REV: { slug: 'revision', nom: 'Planning de révision', web: 'Planning de révision' },
};
const REGISTRE = join(RACINE, 'docs/templates/codes-gratuits.md');
const SECTION = '## Codes Etsy';

export const produitDepuis = (s) => {
  const v = String(s || '').trim();
  if (ETSY[v.toUpperCase()]) return v.toUpperCase();
  return Object.keys(ETSY).find((k) => ETSY[k].slug === v.toLowerCase()) || null;
};
export const idRevocation = (code) => code.split('-').slice(1, 3).join('');
const aujourdhui = () => new Date().toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });

export function ficheHtml({ produit, code, commande, date }) {
  const p = ETSY[produit];
  const lien = `https://qm-engineering.fr/etsy/?code=${encodeURIComponent(code)}`;
  return documentHtml([`<section class="page">
  <div class="tete">${MARQUE(6)}<span class="kit">Fiche d'accès personnelle</span></div>
  <div class="titre">${marqueur('rond', C.vert, 4.2)}<h1>Votre version web offerte</h1></div>
  <p class="intro">Merci pour votre achat du kit « ${e(p.nom)} ». Voici votre accès à vie à la version web « ${e(p.web)} », sur téléphone, tablette et ordinateur. Sans abonnement.</p>
  <div class="corps">
    <div class="carte fond" style="text-align:center;padding:9mm 5mm;margin:4mm 0 6mm">
      <div class="note" style="letter-spacing:.14em;text-transform:uppercase;font-weight:700">Votre code d'accès personnel</div>
      <div style="font-size:24pt;font-weight:800;letter-spacing:.06em;margin:4mm 0 3mm;font-variant-numeric:tabular-nums">${e(code)}</div>
      <div class="note">Commande Etsy n° ${e(commande)} · émis le ${e(date)}</div>
    </div>
    <h2>${marqueur('triangle', C.bleu)} Pour l'ouvrir</h2>
    <ol class="etapes" style="list-style:none;padding:0">
      <li>Ouvrez <b>qm-engineering.fr/etsy</b> dans votre navigateur, ou cliquez ici : <a href="${e(lien)}" style="color:${C.bleu}">ouvrir ma version web</a> (le code est déjà rempli).</li>
      <li>Saisissez votre code, puis « Ouvrir ma version web ».</li>
      <li>Sur téléphone, ajoutez la page à l'écran d'accueil : elle s'ouvrira comme une application.</li>
    </ol>
    <h2>${marqueur('carre', C.rouge)} À savoir</h2>
    <ul class="puces">
      <li>Ce code est personnel : il ouvre <b>vos</b> données. Ne le partagez pas et gardez cette fiche.</li>
      <li>Même code sur tous vos appareils : vous y retrouvez vos données.</li>
      <li>Une question ou un souci d'accès ? Écrivez-nous par la messagerie Etsy : réponse sous 24 h ouvrées.</li>
    </ul>
    <div style="display:flex;gap:2mm;margin-top:auto">${marqueur('rond', C.rouge)}${marqueur('carre', C.jaune)}${marqueur('triangle', C.bleu)}</div>
  </div>
  <div class="pied"><span>QME · ${e(p.nom)}</span><span>Commande ${e(commande)}</span></div>
</section>`], `Accès · ${p.nom} · QME`);
}

export function inscrire(texte, ligne) {
  const lignes = texte.split('\n');
  const debut = lignes.findIndex((l) => l.startsWith(SECTION));
  if (debut < 0) throw new Error(`Section « ${SECTION} » introuvable dans ${REGISTRE}.`);
  let i = lignes.findIndex((l, k) => k > debut && l.startsWith('|---'));
  if (i < 0) throw new Error('Tableau de la section Etsy introuvable.');
  while (i + 1 < lignes.length && lignes[i + 1].startsWith('|')) i++;
  lignes.splice(i + 1, 0, ligne);
  return lignes.join('\n');
}

export const commandeInscrite = (texte, commande) => {
  const section = texte.slice(texte.indexOf(SECTION));
  return section.split('\n').some((l) => l.startsWith('|') && l.split('|').map((c) => c.trim().replace(/`/g, ''))[5] === String(commande));
};

async function main() {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  const essai = args.includes('--essai'); const force = args.includes('--force');
  const libres = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--sortie');
  const produit = produitDepuis(libres[0]);
  const commande = String(libres[1] || '').trim().replace(/^#/, '');
  if (!produit || !/^[0-9A-Za-z-]{4,30}$/.test(commande)) {
    console.error(`Usage : TEMPLATES_SECRET=… node outils/etsy/acces.mjs <${Object.keys(ETSY).join('|')}> <n° de commande Etsy> [--sortie dossier] [--essai] [--force]`);
    process.exit(1);
  }
  if (!process.env.TEMPLATES_SECRET) { console.error('TEMPLATES_SECRET manquant : il doit être celui du site (Netlify).'); process.exit(1); }
  const registre = readFileSync(REGISTRE, 'utf8');
  if (!essai && !force && commandeInscrite(registre, commande)) {
    console.error(`La commande ${commande} a déjà un code dans le registre : renvoyer le même (voir ${REGISTRE.replace(RACINE + '/', '')}), ou --force.`);
    process.exit(1);
  }
  const code = execFileSync(process.execPath, [join(RACINE, 'outils/templates/generer-code.mjs'), produit, '1'], { encoding: 'utf8', env: process.env }).trim();
  if (!new RegExp(`^${produit}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$`).test(code)) throw new Error(`Code inattendu : ${code}`);
  const date = aujourdhui();
  const dossier = opt('--sortie') || (essai ? tmpdir() : join(RACINE, '.etsy-acces'));
  const pdf = join(dossier, `QME-Acces-${ETSY[produit].slug}-${commande}.pdf`);
  await rendre(ficheHtml({ produit, code, commande, date }), { pdf });
  if (!essai) {
    const ligne = `| ${date} | ${ETSY[produit].nom} (${produit}) | \`${code}\` | \`${idRevocation(code)}\` | ${commande} | Etsy | actif |`;
    writeFileSync(REGISTRE, inscrire(registre, ligne));
  }
  console.log(`Code : ${code}\nFiche : ${pdf}\nRegistre : ${essai ? 'non modifié (--essai)' : 'ligne ajoutée (section Codes Etsy)'}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err.message); process.exit(1); });
