// Génère les kits imprimables Etsy : PDF dans docs/strategie/etsy/<produit>/ et, avec --png <dossier>, une image par page
// (pour les visuels). Usage : node docs/strategie/etsy/kits/generer.mjs [habitudes budget papiers repas revision] [--png dossier]
import { join } from 'node:path';
import { RACINE, documentHtml, rendre } from '../../../../outils/etsy/pdf.mjs';
import { KITS } from './kits.mjs';

const args = process.argv.slice(2);
const iPng = args.indexOf('--png');
const dossierPng = iPng >= 0 ? args[iPng + 1] : null;
const choix = args.filter((a, i) => !a.startsWith('--') && (iPng < 0 || i !== iPng + 1));
let erreur = false;
for (const nom of choix.length ? choix : Object.keys(KITS)) {
  const kit = KITS[nom]();
  const total = kit.pages.length;
  kit.sommaire = kit.pages.map((f, i) => [f.titre, i + 1]).filter((_, i) => kit.pages[i].sommaire !== false);
  const html = documentHtml(kit.pages.map((f, i) => f(i + 1, total, kit)), `${kit.nom} · QME`);
  const pdf = join(RACINE, 'docs/strategie/etsy', kit.slug, kit.fichier);
  const r = await rendre(html, { pdf, pngDossier: dossierPng ? join(dossierPng, kit.slug) : null });
  const ok = r.debordements.length === 0 && total >= 15 && total <= 30;
  if (!ok) erreur = true;
  console.log(`${ok ? 'OK ' : 'KO '} ${kit.slug} : ${r.nbPages} pages${r.debordements.length ? `, débordement page(s) ${r.debordements.join(', ')}` : ''} → ${pdf.replace(RACINE + '/', '')}`);
}
process.exit(erreur ? 1 : 0);
