// Contenu des 5 kits imprimables Etsy (test décidé par Quentin le 07/12/2026, voie A). Produits vendus : ce dossier
// n'est pas publié (docs/ renvoie 404). Rendu : node docs/strategie/etsy/kits/generer.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { RACINE } from '../../../../outils/etsy/pdf.mjs';
import { join } from 'node:path';
import { C, marqueur, e, page, tableau, grilleJours, anneePixels, calendrier, lignes, champs, coches, carte, puces, ronds,
  couverture, modeEmploi, bonus, caseVide, rondVide, MOIS, ANNEE } from './briques.mjs';

const jours7 = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const semCases = `<span style="display:flex;gap:1.2mm;justify-content:center">${caseVide(3).repeat(7)}</span>`;

// ============================================================ HABITUDES
const habitudes = () => ({
  slug: 'habitudes', code: 'HBT', nom: 'Habitudes et routines', fichier: 'QME-Kit-Habitudes-et-routines.pdf',
  pages: [
    couverture({ nom: 'Habitudes et routines', couleur: C.rouge,
      accroche: 'Tenir ses bonnes habitudes jour après jour, sans se décourager.',
      pour: 'Pour celles et ceux qui veulent installer des routines simples : sport, lecture, sommeil, eau, écrans…',
      contenu: ['Trackers du mois et de la semaine (31 jours)', 'Année en un coup d\'œil, calendrier 2027', 'Routines du matin et du soir, défi 30 jours', 'Sommeil, humeur, habitude à arrêter', 'Bilans de la semaine, du mois et du trimestre'] }),
    modeEmploi({ etapes: ['Choisissez <b>3 habitudes au plus</b> pour commencer (page 3), chacune avec sa version minimale.', 'Chaque soir, cochez la case du jour dans le tracker du mois ; un trait si le jour ne compte pas.', 'Le dimanche, remplissez le bilan de la semaine ; à la fin du mois, comptez vos réussites.', 'Ajoutez une habitude seulement quand les premières tiennent depuis trois semaines.'],
      conseils: ['Règle des deux jours : on peut manquer un jour, jamais deux de suite.', 'Accrochez une habitude à une autre déjà acquise (« après le café, je… »).', 'Une version de 2 minutes vaut mieux qu\'une case vide.'] }),
    page({ titre: 'Choisir mes habitudes', intro: 'Une habitude tient quand elle est claire, facile à lancer et accrochée à un moment précis de la journée.',
      corps: tableau([['Habitude', '20%'], ['Pourquoi elle compte pour moi', '24%'], ['Déclencheur (après…)', '20%'], ['Version minimale (2 min)', '20%'], ['Récompense', '16%']], { lignes: 9, h: 22.5 }) }),
    page({ titre: `Calendrier ${ANNEE}`, intro: 'Notez les dates de départ de vos habitudes, vos défis et les jours où vos routines changent (vacances, reprise).', corps: calendrier() }),
    page({ titre: 'Tracker du mois', intro: 'Une ligne par habitude. Case pleine : fait. Demi-case : en partie. Trait : jour non concerné.',
      corps: champs(['Mois', 45], ['Objectif du mois', 80]) + grilleJours({ lignes: 16, h: 11, larg: 34, fin: [['Total', 9]] }) }),
    page({ titre: 'Tracker de la semaine', intro: 'Pour démarrer en douceur ou pour les habitudes qui ne sont pas quotidiennes.',
      corps: champs(['Semaine du', 40], ['au', 40]) + grilleJours({ lignes: 13, h: 12.5, jours: 7, larg: 70, fin: [['Fait', 14], ['Objectif', 16]] }) + `<h2>${marqueur('rond', C.jaune)} Ma priorité de la semaine</h2>` + lignes(3, 8) }),
    page({ titre: 'Mon année en un coup d\'œil', intro: `Coloriez une case par jour réussi : en fin d'année, vous voyez d'un regard ce qui a tenu. Cases grisées : jours qui n'existent pas en ${ANNEE}.`,
      corps: [1, 2, 3].map(() => anneePixels('Habitude : ____________________________', 4.6)).join('<div style="height:3mm"></div>') + `<p class="note" style="margin-top:3mm">Légende libre : ${['rouge', 'bleu', 'jaune'].map((c, i) => `${marqueur('carre', [C.rouge, C.bleu, C.jaune][i], 2.4)} ____________`).join('  ')}</p>` }),
    page({ titre: 'Routine du matin', intro: 'Écrivez votre routine dans l\'ordre, avec une durée réaliste. Cochez chaque jour de la semaine.',
      corps: champs(['Heure de lever visée', 25], ['Durée totale', 25]) + tableau([['Étape', '42%'], ['Durée', '12%'], ['L · M · M · J · V · S · D', '46%']], { lignes: 14, h: 13, pre: Array(14).fill(['', '', semCases]), centre: [2] }) + `<h2>${marqueur('rond', C.jaune)} Ce qui m'aide à m'y tenir</h2>` + lignes(3, 8) }),
    page({ titre: 'Routine du soir', intro: 'Une routine du soir prépare la journée du lendemain et le sommeil. Gardez-la courte.',
      corps: champs(['Heure de coucher visée', 25], ['Écrans éteints à', 25]) + tableau([['Étape', '42%'], ['Durée', '12%'], ['L · M · M · J · V · S · D', '46%']], { lignes: 14, h: 13, pre: Array(14).fill(['', '', semCases]), centre: [2] }) + `<h2>${marqueur('carre', C.bleu)} Trois choses pour demain</h2>` + lignes(3, 8) }),
    page({ titre: 'Défi 30 jours', intro: 'Un défi court et précis : une case barrée par jour réussi. Si vous manquez un jour, reprenez le lendemain.',
      corps: champs(['Mon défi', 110], ['Début le', 35], ['Récompense', 70]) + ronds(30, { mm: 17, col: 6 }) + `<h2>${marqueur('triangle', C.rouge)} Ce que j'ai appris</h2>` + lignes(5, 8) }),
    page({ titre: 'Sommeil et énergie', intro: 'Le sommeil porte toutes les autres habitudes. Notez vos horaires et votre forme de 1 à 5.',
      corps: champs(['Mois', 45]) + tableau([['Jour', '9%'], ['Coucher', '13%'], ['Lever', '13%'], ['Durée', '12%'], ['Qualité 1 à 5', '18%'], ['Énergie 1 à 5', '18%'], ['Remarque', '17%']], { lignes: 31, h: 6.6, pre: Array.from({ length: 31 }, (_, i) => [i + 1]), centre: [0] }) }),
    page({ titre: 'Humeur, eau et mouvement', intro: 'Une ligne par jour : entourez votre humeur, cochez un verre d\'eau par case, notez votre activité.',
      corps: champs(['Mois', 45]) + tableau([['Jour', '8%'], ['Humeur (de triste à très bien)', '30%'], ['Verres d\'eau', '32%'], ['Mouvement', '30%']], { lignes: 31, h: 6.6, pre: Array.from({ length: 31 }, (_, i) => [i + 1, `<span style="display:flex;gap:1.6mm;justify-content:center">${rondVide(3.2).repeat(5)}</span>`, `<span style="display:flex;gap:1.2mm;justify-content:center">${caseVide(3).repeat(8)}</span>`]), centre: [0, 1, 2] }) }),
    page({ titre: 'Une habitude à arrêter', intro: 'On n\'efface pas une habitude : on la remplace. Repérez ce qui la déclenche et prévoyez quoi faire à la place.',
      corps: champs(['Habitude à arrêter', 100]) + `<div class="deux">${carte('Ce qu\'elle m\'apporte vraiment', lignes(4, 7.5), { couleur: C.rouge })}${carte('Ce que je fais à la place', lignes(4, 7.5), { forme: 'rond', couleur: C.vert })}</div>`
        + `<h2>${marqueur('triangle', C.bleu)} Mes déclencheurs</h2>` + tableau([['Situation', '30%'], ['Heure', '12%'], ['Émotion', '22%'], ['Comment l\'éviter', '36%']], { lignes: 5, h: 9 })
        + `<h2>${marqueur('carre', C.jaune)} Journal des écarts</h2>` + tableau([['Date', '14%'], ['Ce qui s\'est passé', '50%'], ['La prochaine fois', '36%']], { lignes: 8, h: 9 }) }),
    page({ titre: 'Bilans de la semaine', intro: 'Cinq minutes chaque dimanche. Un mois tient sur cette page.',
      corps: `<div class="deux" style="flex:1">${[1, 2, 3, 4].map((s) => carte(`Semaine ${s} · du ______ au ______`, `<div class="note" style="margin-bottom:1mm">Habitudes tenues : ____ / ____ jours</div><b style="font-size:8.5pt">Ce qui a marché</b>${lignes(3, 7)}<b style="font-size:8.5pt">Ce qui a coincé</b>${lignes(3, 7)}<b style="font-size:8.5pt">J'ajuste</b>${lignes(2, 7)}`, { forme: ['rond', 'carre', 'triangle', 'rond'][s - 1], couleur: [C.rouge, C.bleu, C.jaune, C.vert][s - 1] })).join('')}</div>` }),
    page({ titre: 'Bilan du mois', intro: 'Taux de réussite = jours réussis ÷ jours prévus. Au-dessus de 80 % : l\'habitude est installée.',
      corps: champs(['Mois', 45]) + tableau([['Habitude', '34%'], ['Jours réussis', '14%'], ['Jours prévus', '14%'], ['Taux', '12%'], ['Meilleure série', '14%'], ['Je garde ?', '12%']], { lignes: 10, h: 9.5 })
        + `<div class="deux" style="margin-top:4mm">${carte('Ma plus grande réussite', lignes(4, 7.5), { couleur: C.vert, forme: 'rond' })}${carte('Ce que je change le mois prochain', lignes(4, 7.5), { couleur: C.rouge })}</div>`
        + `<h2>${marqueur('triangle', C.bleu)} Note du mois (sur 10) et pourquoi</h2>` + lignes(3, 8) }),
    page({ titre: 'Objectifs du trimestre', intro: 'Trois objectifs au plus, chacun relié aux habitudes qui le font avancer.',
      corps: champs(['Trimestre', 30], ['Du', 30], ['Au', 30]) + `<div style="display:grid;gap:3mm">${[1, 2, 3].map((k) => carte(`Objectif ${k}`, `<div class="deux"><div><b style="font-size:8.5pt">Ce que je veux obtenir</b>${lignes(2, 7)}<b style="font-size:8.5pt">Habitudes liées</b>${lignes(2, 7)}</div><div><b style="font-size:8.5pt">Étapes</b>${coches(['', '', ''].map(() => '&nbsp;'))}</div></div>`, { couleur: [C.rouge, C.bleu, C.jaune][k - 1], forme: ['carre', 'rond', 'triangle'][k - 1] })).join('')}</div>`
        + `<div class="trois" style="margin-top:3mm">${['J\'arrête', 'Je continue', 'Je commence'].map((t, i) => carte(t, lignes(3, 7), { couleur: [C.rouge, C.bleu, C.vert][i], forme: 'rond' })).join('')}</div>` }),
    page({ titre: 'Journal de bord', intro: 'Quelques lignes quand vous en avez envie : une victoire, une difficulté, une idée.',
      corps: Array.from({ length: 5 }, () => `<div style="display:flex;gap:3mm;align-items:flex-start;margin-bottom:2mm"><span class="etiquette" style="flex:none;width:24mm">Date</span><div style="flex:1">${lignes(5, 8)}</div></div>`).join('') }),
    bonus({ nomWeb: 'Suivi d\'habitudes et routines', apports: ['Cochage du jour en un geste sur le téléphone.', 'Habitudes chiffrées (pages lues, minutes, verres d\'eau) et jours non applicables.', 'Grille du mois, séries en cours et taux de réussite calculés pour vous.', 'Vos données sur tous vos appareils.'] }),
  ],
});

// ============================================================ BUDGET
const CATEGORIES = ['Logement (loyer, crédit)', 'Énergie et eau', 'Courses', 'Transports', 'Assurances', 'Santé', 'Téléphone et internet', 'Abonnements', 'Enfants', 'Loisirs et sorties', 'Restaurants', 'Vêtements', 'Cadeaux', 'Épargne', 'Imprévus'];
const budget = () => ({
  slug: 'budget', code: 'BDG', nom: 'Mon Budget', fichier: 'QME-Kit-Mon-Budget.pdf',
  pages: [
    couverture({ nom: 'Mon Budget', couleur: C.vert,
      accroche: 'Savoir où passe votre argent, en quinze minutes par mois.',
      pour: 'Pour les particuliers, les couples et les familles qui veulent un budget simple, par enveloppes, au crayon.',
      contenu: ['Budget du mois prévu / réel, enveloppes', 'Journal des dépenses, suivi par semaine', 'Abonnements, dépenses irrégulières, dettes', 'Épargne, fonds d\'urgence, défi 30 jours', 'Bilans du mois et de l\'année'] }),
    modeEmploi({ etapes: ['Notez vos <b>revenus</b> et vos <b>charges fixes</b> (page 4) : c\'est la base de chaque mois.', 'En début de mois, répartissez le reste entre vos <b>enveloppes</b> (courses, loisirs…) jusqu\'à ce que « reste à affecter » soit à zéro.', 'Au fil du mois, notez chaque dépense dans le journal, ou au dos de l\'enveloppe concernée.', 'En fin de mois, reportez le réel, faites le bilan, et reportez les restes sur le mois suivant ou sur l\'épargne.'],
      conseils: ['Payez-vous d\'abord : l\'épargne est une enveloppe comme les autres, servie en premier.', 'Les dépenses annuelles (assurances, cadeaux) se préparent chaque mois par douzièmes.', 'Un budget n\'est jamais juste du premier coup : ajustez au troisième mois.'] }),
    page({ titre: 'Vue de l\'année', intro: 'Une ligne par mois, reportée depuis le bilan du mois. Le solde = revenus − dépenses − épargne.',
      corps: champs(['Année', 25]) + tableau([['Mois', '14%'], ['Revenus', '14%'], ['Dépenses', '14%'], ['Épargne', '14%'], ['Solde', '14%'], ['Commentaire', '30%']], { lignes: 13, h: 14.5, pre: [...MOIS, 'Total'] }) }),
    page({ titre: 'Revenus et charges fixes', intro: 'Tout ce qui revient chaque mois au même montant, ou presque.',
      corps: `<h2>${marqueur('rond', C.vert)} Revenus</h2>` + tableau([['Source', '44%'], ['Versé le', '16%'], ['Montant', '18%'], ['Remarque', '22%']], { lignes: 6, h: 9 })
        + `<h2>${marqueur('carre', C.rouge)} Charges fixes</h2>` + tableau([['Charge', '36%'], ['Prélevée le', '14%'], ['Montant', '16%'], ['Mode', '14%'], ['Fin ou échéance', '20%']], { lignes: 13, h: 9 })
        + `<div style="display:flex;gap:4mm;margin-top:4mm">${carte('Total revenus', '<div style="height:8mm"></div>', { couleur: C.vert, forme: 'rond', style: 'flex:1' })}${carte('Total charges fixes', '<div style="height:8mm"></div>', { couleur: C.rouge, style: 'flex:1' })}${carte('Reste pour vivre', '<div style="height:8mm"></div>', { couleur: C.jaune, forme: 'triangle', style: 'flex:1' })}</div>` }),
    page({ titre: 'Budget du mois', intro: 'Prévu en début de mois, réel en fin de mois. L\'écart montre où ajuster.',
      corps: champs(['Mois', 38], ['Revenus du mois', 38], ['Reste à affecter', 38]) + tableau([['Catégorie', '34%'], ['Prévu', '16%'], ['Réel', '16%'], ['Écart', '14%'], ['Note', '20%']], { lignes: 19, h: 9.4, pre: [...CATEGORIES, '', '', '', 'Total'] })
        + `<div class="carte fond" style="margin-top:3mm"><h3>${marqueur('triangle', C.bleu, 2.6)} Repère facultatif : la règle 50 / 30 / 20</h3><p style="font-size:8.5pt">50 % des revenus pour les besoins (logement, courses, transports), 30 % pour les envies, 20 % pour l'épargne et les dettes. À adapter à votre situation.</p></div>` }),
    page({ titre: 'Mes enveloppes du mois', intro: 'Une enveloppe par poste variable. Notez chaque dépense et le reste disponible : quand il est à zéro, l\'enveloppe est fermée.',
      corps: `<div class="deux">${Array.from({ length: 6 }, (_, k) => carte('Enveloppe ______________ · montant ________', tableau([['Date', '22%'], ['Dépense', '50%'], ['Reste', '28%']], { lignes: 7, h: 7 }), { couleur: [C.rouge, C.bleu, C.jaune, C.vert][k % 4], forme: ['carre', 'rond', 'triangle'][k % 3] })).join('')}</div>` }),
    page({ titre: 'Journal des dépenses', intro: 'Tout ce qui sort, au jour le jour. Réimprimez la page autant que nécessaire.',
      corps: champs(['Mois', 38]) + tableau([['Date', '11%'], ['Libellé', '37%'], ['Catégorie / enveloppe', '24%'], ['Montant', '14%'], ['Moyen', '14%']], { lignes: 27, h: 7.8 }) }),
    page({ titre: 'Suivi par semaine', intro: 'Pour les postes qui dérapent vite : faites le total chaque dimanche et comparez au prévu.',
      corps: champs(['Mois', 38]) + tableau([['Poste', '25%'], ['Semaine 1', '11%'], ['Semaine 2', '11%'], ['Semaine 3', '11%'], ['Semaine 4', '11%'], ['Semaine 5', '11%'], ['Total', '10%'], ['Prévu', '10%']], { lignes: 12, h: 12, pre: ['Courses', 'Carburant', 'Loisirs et sorties', 'Restaurants', 'Achats en ligne'] })
        + `<h2>${marqueur('rond', C.jaune)} Ce que je remarque</h2>` + lignes(4, 8) }),
    page({ titre: 'Abonnements et prélèvements', intro: 'Coût annuel = montant × nombre de prélèvements par an. Demandez-vous pour chacun : « je le reprendrais aujourd\'hui ? »',
      corps: tableau([['Service', '26%'], ['Montant', '12%'], ['Fréquence', '13%'], ['Coût annuel', '13%'], ['Prochaine échéance', '14%'], ['Résiliable', '10%'], ['Je garde ?', '12%']], { lignes: 20, h: 9.4 })
        + `<div style="display:flex;gap:4mm;margin-top:4mm">${carte('Total par mois', '<div style="height:8mm"></div>', { couleur: C.bleu, forme: 'rond', style: 'flex:1' })}${carte('Total par an', '<div style="height:8mm"></div>', { couleur: C.rouge, style: 'flex:1' })}${carte('Économie si je résilie', '<div style="height:8mm"></div>', { couleur: C.vert, forme: 'triangle', style: 'flex:1' })}</div>` }),
    page({ titre: 'Dépenses irrégulières', intro: 'Ce qui tombe une ou deux fois par an. En les divisant par 12, vous les préparez chaque mois sans à-coup.',
      corps: tableau([['Dépense', '34%'], ['Mois', '14%'], ['Montant annuel', '17%'], ['Par mois (÷ 12)', '17%'], ['Mis de côté', '18%']], { lignes: 18, h: 9.4, pre: ['Assurance auto', 'Assurance habitation', 'Impôts et taxes', 'Entretien de la voiture', 'Rentrée scolaire', 'Vacances', 'Fêtes de fin d\'année', 'Anniversaires et cadeaux', 'Équipement de la maison'] })
        + `<div class="carte fond" style="margin-top:4mm"><h3>${marqueur('carre', C.jaune, 2.6)} Total à mettre de côté chaque mois</h3><div style="height:7mm"></div></div>` }),
    page({ titre: 'Objectifs d\'épargne', intro: 'Divisez l\'objectif en 20 parts égales et coloriez une case à chaque part mise de côté.',
      corps: [1, 2].map((k) => carte(`Objectif ${k} · ______________________`, champs(['Montant visé', 30], ['Pour le', 30], ['Une case =', 25]) + `<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:2mm;margin-bottom:3mm">${Array.from({ length: 20 }, (_, i) => `<div style="height:10mm;border:.3mm solid ${C.texte2};border-radius:1mm;display:flex;align-items:flex-end;justify-content:flex-end;padding:.6mm 1mm;font-size:6.5pt;color:${C.discret}">${(i + 1) * 5} %</div>`).join('')}</div>` + tableau([['Date', '20%'], ['Versement', '25%'], ['Total atteint', '25%'], ['Remarque', '30%']], { lignes: 6, h: 7.4 }), { couleur: k === 1 ? C.vert : C.bleu, forme: k === 1 ? 'rond' : 'carre', style: 'margin-bottom:4mm' })).join('') }),
    page({ titre: 'Fonds d\'urgence', intro: 'Une réserve pour l\'imprévu (panne, perte de revenus), séparée de l\'épargne-projet. Repère courant : 3 à 6 mois de dépenses essentielles.',
      corps: `<div class="deux">${carte('Mes dépenses essentielles par mois', tableau([['Poste', '60%'], ['Montant', '40%']], { lignes: 8, h: 8, pre: ['Logement', 'Énergie', 'Courses', 'Transports', 'Assurances', 'Santé', '', 'Total'] }), { couleur: C.rouge })}
        <div>${carte('Mon objectif', `<p style="font-size:9pt;margin-bottom:2mm">Total essentiel × 3 = ____________</p><p style="font-size:9pt;margin-bottom:2mm">Total essentiel × 6 = ____________</p><p style="font-size:9pt">Mon objectif retenu : ____________</p>`, { couleur: C.jaune, forme: 'triangle', style: 'margin-bottom:4mm' })}
        ${carte('Où il est placé', lignes(3, 7.5), { couleur: C.bleu, forme: 'rond' })}</div></div>`
        + `<h2>${marqueur('carre', C.vert)} Ma progression : une case = 2,5 % de l'objectif</h2><div style="display:grid;grid-template-columns:repeat(10,1fr);gap:2mm">${Array.from({ length: 40 }, () => `<div style="height:9mm;border:.3mm solid ${C.texte2};border-radius:1mm"></div>`).join('')}</div>`
        + `<h2>${marqueur('rond', C.rouge)} Quand je l'utilise, et comment je le reconstitue</h2>` + lignes(4, 8) }),
    page({ titre: 'Remboursement de dettes', intro: 'Méthode « boule de neige » : la plus petite dette d\'abord. Méthode « avalanche » : le taux le plus élevé d\'abord. Choisissez-en une et numérotez l\'ordre.',
      corps: tableau([['Créancier', '24%'], ['Reste dû', '14%'], ['Taux', '10%'], ['Mensualité', '14%'], ['Ordre', '10%'], ['Fin prévue', '14%'], ['Soldée le', '14%']], { lignes: 7, h: 9.5 })
        + `<h2>${marqueur('rond', C.vert)} Suivi mois par mois</h2>` + tableau([['Mois', '16%'], ['Dette remboursée en priorité', '34%'], ['Versé', '16%'], ['Reste dû total', '18%'], ['✓', '16%']], { lignes: 12, h: 9.2 }) }),
    page({ titre: 'Défi 30 jours sans dépense superflue', intro: 'Pendant 30 jours, seulement l\'essentiel (logement, courses prévues, transports). Barrez chaque jour réussi et notez ce que vous avez évité.',
      corps: champs(['Début le', 35], ['Mes exceptions autorisées', 90]) + ronds(30, { mm: 16, col: 6 }) + `<h2>${marqueur('carre', C.jaune)} Dépenses évitées</h2>` + tableau([['Date', '18%'], ['Ce que je n\'ai pas acheté', '58%'], ['Montant', '24%']], { lignes: 8, h: 8.4 }) }),
    page({ titre: 'Liste d\'envies (règle des 30 jours)', intro: 'Une envie d\'achat non prévue ? Notez-la et attendez 30 jours. Si l\'envie est toujours là, prévoyez-la dans le budget.',
      corps: tableau([['Envie', '32%'], ['Prix', '12%'], ['Notée le', '14%'], ['Revue le (+ 30 j)', '16%'], ['Toujours envie ?', '13%'], ['Achetée / non', '13%']], { lignes: 22, h: 9.6 }) }),
    page({ titre: 'Bilan du mois', intro: 'Dix minutes en fin de mois : les chiffres, puis trois questions.',
      corps: champs(['Mois', 38]) + `<div class="trois" style="margin-bottom:4mm">${[['Revenus', C.vert], ['Dépenses', C.rouge], ['Épargne', C.bleu]].map(([t, c], i) => carte(t, '<div style="height:9mm"></div>', { couleur: c, forme: ['rond', 'carre', 'triangle'][i] })).join('')}</div>`
        + tableau([['Les 3 enveloppes qui ont dépassé', '50%'], ['De combien', '20%'], ['Pourquoi', '30%']], { lignes: 3, h: 9 })
        + `<div class="deux" style="margin-top:4mm">${carte('Ce dont je suis fier·e', lignes(4, 7.5), { couleur: C.vert, forme: 'rond' })}${carte('Ce que j\'ajuste le mois prochain', lignes(4, 7.5), { couleur: C.rouge })}</div>`
        + `<h2>${marqueur('triangle', C.jaune)} Restes du mois : où vont-ils ?</h2>` + coches(['Reportés dans les mêmes enveloppes', 'Versés sur l\'épargne ou le fonds d\'urgence', 'Remboursement anticipé d\'une dette', 'Autre : ________________________']) }),
    page({ titre: 'Bilan de l\'année', intro: 'Reprenez la vue de l\'année (page 3) et vos bilans mensuels.',
      corps: champs(['Année', 25]) + `<div class="trois" style="margin-bottom:4mm">${[['Revenus de l\'année', C.vert], ['Dépenses de l\'année', C.rouge], ['Épargne de l\'année', C.bleu]].map(([t, c], i) => carte(t, '<div style="height:9mm"></div>', { couleur: c, forme: ['rond', 'carre', 'triangle'][i] })).join('')}</div>`
        + tableau([['Poste', '34%'], ['Total de l\'année', '22%'], ['Par mois en moyenne', '22%'], ['L\'an prochain', '22%']], { lignes: 9, h: 9, pre: ['Logement', 'Courses', 'Transports', 'Loisirs et sorties', 'Abonnements'] })
        + `<div class="deux" style="margin-top:4mm">${carte('Mes victoires de l\'année', lignes(4, 7.5), { couleur: C.vert, forme: 'rond' })}${carte('Mes objectifs pour l\'an prochain', lignes(4, 7.5), { couleur: C.jaune, forme: 'triangle' })}</div>` }),
    bonus({ nomWeb: 'Mon Budget', apports: ['Enveloppes calculées : le reste de chaque poste se met à jour à chaque dépense.', 'Report automatique des restes d\'un mois sur l\'autre.', 'Bilan et diagramme des flux de votre argent.', 'Vos données sur téléphone et ordinateur.'] }),
  ],
});

// ============================================================ PAPIERS DU FOYER
function basePapiers() {
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(readFileSync(join(RACINE, 'templates/papiers/donnees.js'), 'utf8'), ctx);
  return ctx.window.BASE;
}
const dureeTexte = (d) => {
  if (d.r === 'P') return 'À vie';
  if (d.r?.valide) return 'Tant qu\'il est valable';
  if (d.src) return d.src.charAt(0).toUpperCase() + d.src.slice(1);
  if (d.r?.aucune) return 'À votre choix';
  return 'À votre choix';
};
const papiers = () => {
  const B = basePapiers();
  const src = `Durées minimales indicatives : ${B.source.editeur}, ${B.source.reference} (vérifiée le ${B.source.verifiePar}, consultée le 14/11/2026). Pas un conseil juridique : en cas de litige ou de procédure, gardez le document plus longtemps.`;
  const rubriques = B.categories.map((c, k) => {
    const docs = B.documents.filter((d) => d.cat === c.id);
    const n = Math.max(docs.length + 3, 12);
    const h = Math.min(11, 205 / (n + 1));
    return page({ titre: `${c.court} · ${c.long}`, forme: ['rond', 'carre', 'triangle'][k % 3], couleur: [C.rouge, C.bleu, C.jaune, C.vert][k % 4],
      intro: 'Cochez ce que vous avez, notez où est l\'original et si une copie numérique existe. Les lignes vides sont pour vos documents propres.',
      corps: tableau([['Document', '34%'], ['Durée de conservation', '30%'], ['Je l\'ai', '8%'], ['Où est l\'original', '18%'], ['Copie num.', '10%']], { lignes: n, h, pre: docs.map((d) => [e(d.nom) + (d.e ? ` ${marqueur('rond', C.rouge, 1.8)}` : ''), `<span style="font-size:7.5pt">${e(dureeTexte(d))}</span>`, caseVide(3), '', caseVide(3)]), centre: [2, 4] })
        + `<p class="note" style="margin-top:2mm">${marqueur('rond', C.rouge, 1.8)} document essentiel en cas d'urgence (page « En cas d'urgence »). ${e(src)}</p>` });
  });
  const essentiels = B.documents.filter((d) => d.e);
  return {
    slug: 'papiers', code: 'DCS', nom: 'Papiers du foyer', fichier: 'QME-Kit-Papiers-du-foyer.pdf',
    pages: [
      couverture({ nom: 'Papiers du foyer', couleur: C.bleu,
        accroche: 'Retrouver n\'importe quel papier en deux minutes, et savoir quoi garder.',
        pour: `Un classeur en ${B.categories.length} rubriques, ${B.documents.length} documents types avec leur durée de conservation (source officielle datée), et les fiches pour ne plus rien perdre.`,
        contenu: ['Plan de classement et 9 pages-rubriques', 'Durées de conservation de 77 documents types', 'Registre « où est quoi », contrats et échéances', 'Contacts utiles, échéancier de l\'année', 'Fiche « en cas d\'urgence », tri annuel'] }),
      modeEmploi({ etapes: ['Préparez un classeur ou une boîte avec <b>9 intercalaires</b>, un par rubrique (page 3).', 'Pour chaque rubrique, imprimez sa page, rangez les documents derrière et cochez ce que vous avez.', 'Notez dans le registre « où est quoi » ce qui est rangé ailleurs (coffre, cloud, chez un proche).', 'Une fois par an, faites le tri (page 18) : ce qui a dépassé sa durée part au broyeur.'],
        conseils: ['Gardez les originaux importants ensemble ; une copie numérique ne remplace pas toujours l\'original.', 'Ne notez jamais de mot de passe ni de code secret dans ce classeur.', 'Les durées sont des minimums indicatifs : vérifiez-les une fois par an sur service-public.gouv.fr.'] }),
      page({ titre: 'Plan de classement', intro: 'Une rubrique = un intercalaire. Notez l\'emplacement de chacune : classeur, boîte, tiroir ou dossier numérique.',
        corps: `<div class="deux">${B.categories.map((c, k) => carte(`${c.court} · ${e(c.long)}`, `<div class="note" style="margin-bottom:1.5mm">${B.documents.filter((d) => d.cat === c.id).slice(0, 4).map((d) => e(d.nom)).join(', ')}…</div>${champs(['Rangé dans', 48])}`, { couleur: [C.rouge, C.bleu, C.jaune, C.vert][k % 4], forme: ['rond', 'carre', 'triangle'][k % 3] })).join('')}${carte('Rubrique libre', champs(['Nom', 55], ['Rangé dans', 48]), { couleur: C.encre })}</div>` }),
      ...rubriques,
      page({ titre: 'Où est quoi', intro: 'Le registre de tout ce qui n\'est pas dans le classeur : coffre, cloud, chez le notaire, chez un proche.',
        corps: tableau([['Document', '30%'], ['Rubrique', '12%'], ['Lieu (original)', '22%'], ['Copie numérique (où)', '22%'], ['Mis à jour le', '14%']], { lignes: 25, h: 8.6 }) }),
      page({ titre: 'Contrats et échéances', intro: 'Assurances, énergie, téléphone, abonnements, crédits : notez la date d\'échéance et le préavis pour résilier à temps.',
        corps: tableau([['Contrat', '22%'], ['Organisme', '18%'], ['N° de contrat', '16%'], ['Échéance', '12%'], ['Préavis', '10%'], ['Rappel le', '11%'], ['Montant', '11%']], { lignes: 22, h: 9.6 }) }),
      page({ titre: 'Contacts utiles', intro: 'Les organismes du foyer et vos identifiants client (jamais de mot de passe).',
        corps: `<div class="trois">${['Mairie', 'Caisse d\'allocations familiales', 'Assurance maladie', 'Centre des impôts', 'Banque', 'Assurance habitation', 'Assurance auto', 'Mutuelle', 'Employeur', 'Médecin traitant', 'Bailleur ou syndic', 'Notaire', 'École ou crèche', 'Fournisseur d\'énergie', 'Autre'].map((t, k) => carte(e(t), `<div style="font-size:7.5pt;color:${C.discret}">Contact · téléphone · n° client</div>${lignes(3, 6.4)}`, { couleur: [C.rouge, C.bleu, C.jaune, C.vert][k % 4], forme: ['rond', 'carre', 'triangle'][k % 3] })).join('')}</div>` }),
      page({ titre: 'Échéancier de l\'année', intro: 'Ce qui revient chaque année : renouvellements, déclarations, échéances de contrats, contrôles. Reportez-y les dates de la page précédente.',
        corps: champs(['Année', 25]) + `<div class="trois">${MOIS.map((m, k) => carte(m, lignes(4, 6.2), { couleur: [C.rouge, C.bleu, C.jaune, C.vert][k % 4], forme: ['rond', 'carre', 'triangle'][k % 3] })).join('')}</div>` }),
      page({ titre: 'En cas d\'urgence', intro: 'Les documents à retrouver tout de suite (perte, accident, hospitalisation, départ précipité), et les personnes à prévenir. Rangez cette page en tête du classeur.',
        corps: tableau([['Document essentiel', '40%'], ['Pour qui', '18%'], ['Où est-il', '28%'], ['✓', '14%']], { lignes: Math.min(essentiels.length + 2, 16), h: 8.2, pre: essentiels.slice(0, 14).map((d) => [e(d.nom), '', '', caseVide(3)]), centre: [3] })
          + `<h2>${marqueur('rond', C.rouge)} Personnes à prévenir</h2>` + tableau([['Nom', '30%'], ['Lien', '20%'], ['Téléphone', '25%'], ['A une copie des clés / papiers', '25%']], { lignes: 4, h: 8.5 }) }),
      page({ titre: 'Tri annuel', intro: 'Une heure par an, par exemple après la déclaration de revenus. Cochez au fur et à mesure.',
        corps: champs(['Fait le', 35]) + coches(['Vérifier les durées de conservation sur service-public.gouv.fr (elles peuvent changer).', 'Rubrique par rubrique, retirer ce qui a dépassé sa durée (attention aux procédures en cours).', 'Détruire les documents retirés au broyeur ou en les déchirant (données personnelles).', 'Vérifier les dates de validité : pièces d\'identité, permis, carte vitale, titres de séjour.', 'Mettre à jour le registre « où est quoi » et la page « En cas d\'urgence ».', 'Faire ou rafraîchir les copies numériques des documents essentiels.', 'Revoir les contrats : échéances, préavis, offres concurrentes.', 'Classer les papiers de l\'année écoulée (factures, relevés, bulletins de salaire).', 'Vérifier que les personnes à prévenir savent où est le classeur.'])
          + `<h2>${marqueur('carre', C.jaune)} Notes du tri</h2>` + lignes(8, 8) }),
      bonus({ nomWeb: 'Papiers du foyer', apports: ['La date à partir de laquelle chaque document peut être jeté, calculée pour vous.', 'Les échéances de renouvellement (pièces d\'identité, contrats) en un coup d\'œil.', 'L\'emplacement de chaque papier, rangement par rangement.', 'Une fiche « urgence » toujours sur votre téléphone.'] }),
    ],
  };
};

// ============================================================ REPAS
const RAYONS = ['Fruits et légumes', 'Boucherie, poisson, œufs', 'Crèmerie et fromages', 'Épicerie salée', 'Épicerie sucrée et petit-déjeuner', 'Surgelés', 'Boissons', 'Hygiène et maison'];
const repas = () => ({
  slug: 'repas', code: 'RPS', nom: 'Repas de la semaine', fichier: 'QME-Kit-Repas-de-la-semaine.pdf',
  pages: [
    couverture({ nom: 'Repas de la semaine', couleur: C.jaune,
      accroche: 'Fini le « on mange quoi ce soir ? » : les menus de la semaine et une liste de courses rangée par rayon.',
      pour: 'Pour les familles et les foyers qui veulent planifier en vingt minutes, moins gaspiller et faire des courses plus rapides.',
      contenu: ['Menus de la semaine, planning du mois, rotation sur 4 semaines', 'Liste de courses par rayon', 'Index et fiches recettes', 'Batch cooking, inventaire frigo et placards', 'Budget courses, préférences et allergies, repas de fête'] }),
    modeEmploi({ etapes: ['Le week-end, regardez ce qui reste dans le frigo et les placards (page 12).', 'Remplissez les <b>menus de la semaine</b> en partant de ces restes, puis de votre banque d\'idées (page 13).', 'Recopiez les ingrédients manquants dans la <b>liste de courses par rayon</b>, dans l\'ordre du magasin.', 'Notez les préparations à faire à l\'avance et, si vous le pouvez, une session de batch cooking.'],
      conseils: ['Prévoyez un soir « restes » et un soir « simple » par semaine.', 'Doublez une recette sur deux : une part pour le lendemain ou le congélateur.', 'Les rotations de 4 semaines évitent de tout réinventer chaque dimanche.'] }),
    page({ titre: 'Menus de la semaine', intro: 'Midi, soir et ce qui se prépare à l\'avance. Affichez la page sur le frigo.',
      corps: champs(['Semaine du', 40]) + tableau([['Jour', '14%'], ['Midi', '30%'], ['Soir', '30%'], ['À préparer avant', '26%']], { lignes: 7, h: 23, pre: jours7 })
        + `<div class="deux" style="margin-top:4mm">${carte('Petits-déjeuners et goûters', lignes(3, 7), { couleur: C.jaune, forme: 'rond' })}${carte('Restes à utiliser en priorité', lignes(3, 7), { couleur: C.rouge })}</div>` }),
    page({ titre: 'Menus et courses sur une page', intro: 'La version compacte : les menus à gauche, ce qu\'il faut acheter à droite.',
      corps: champs(['Semaine du', 40]) + `<div style="display:grid;grid-template-columns:1.15fr 1fr;gap:5mm;flex:1">
        <div>${jours7.map((j, k) => carte(j, `<div style="font-size:7.5pt;color:${C.discret}">Midi</div>${lignes(1, 6)}<div style="font-size:7.5pt;color:${C.discret}">Soir</div>${lignes(1, 6)}`, { couleur: [C.rouge, C.bleu, C.jaune, C.vert][k % 4], forme: ['rond', 'carre', 'triangle'][k % 3], style: 'margin-bottom:2mm;padding:2mm 3mm' })).join('')}</div>
        <div class="carte">${`<h3>${marqueur('carre', C.vert, 2.6)} À acheter</h3>`}${coches(Array(26).fill('&nbsp;'))}</div></div>` }),
    page({ titre: 'Liste de courses par rayon', intro: 'Rangée dans l\'ordre de votre magasin, la liste se parcourt une seule fois.',
      corps: `<div class="deux">${RAYONS.map((r, k) => carte(e(r), coches(Array(k < 2 ? 7 : 5).fill('&nbsp;')), { couleur: [C.vert, C.rouge, C.bleu, C.jaune][k % 4], forme: ['rond', 'carre', 'triangle'][k % 3], style: 'padding:2.4mm 3mm' })).join('')}</div>` }),
    page({ titre: 'Planning du mois', intro: 'Les dîners du mois en un coup d\'œil. Repérez les soirs chargés (sport, réunions) et prévoyez simple.',
      corps: champs(['Mois', 38]) + tableau([['', '9%'], ...jours7.map((j) => [j.slice(0, 3) + '.', '13%'])], { lignes: 5, h: 41, pre: ['S1', 'S2', 'S3', 'S4', 'S5'].map((s) => [s]) }) }),
    page({ titre: 'Rotation sur 4 semaines', intro: 'Un menu de base qui tourne : semaine A, B, C, D, puis on recommence. Il suffit ensuite d\'ajuster.',
      corps: tableau([['', '9%'], ...jours7.map((j) => [j.slice(0, 3) + '.', '13%'])], { lignes: 8, h: 26, pre: ['A midi', 'A soir', 'B midi', 'B soir', 'C midi', 'C soir', 'D midi', 'D soir'].map((s) => [s]) }) }),
    page({ titre: 'Index de mes recettes', intro: 'Les recettes qui marchent à la maison, avec leur source (livre, fiche, site).',
      corps: tableau([['Recette', '34%'], ['Type', '14%'], ['Temps', '10%'], ['Portions', '10%'], ['Source / page', '22%'], ['♥', '10%']], { lignes: 28, h: 7.9 }) }),
    page({ titre: 'Fiches recettes', intro: 'Deux recettes par page. Découpez-les si vous voulez les ranger dans une boîte.',
      corps: [1, 2].map((k) => carte('Recette · ________________________________', champs(['Portions', 15], ['Préparation', 18], ['Cuisson', 18]) + `<div style="display:grid;grid-template-columns:1fr 1.5fr;gap:4mm"><div><b style="font-size:8.5pt">Ingrédients</b>${lignes(10, 7)}</div><div><b style="font-size:8.5pt">Étapes</b>${lignes(10, 7)}</div></div>`, { couleur: k === 1 ? C.rouge : C.bleu, forme: k === 1 ? 'carre' : 'rond', style: 'margin-bottom:4mm' })).join('') }),
    page({ titre: 'Fiches recettes (suite)', intro: 'Notez aussi l\'astuce qui la rend meilleure et avec quoi la servir.',
      corps: [1, 2].map((k) => carte('Recette · ________________________________', champs(['Portions', 15], ['Préparation', 18], ['Cuisson', 18]) + `<div style="display:grid;grid-template-columns:1fr 1.5fr;gap:4mm"><div><b style="font-size:8.5pt">Ingrédients</b>${lignes(10, 7)}</div><div><b style="font-size:8.5pt">Étapes</b>${lignes(10, 7)}</div></div>`, { couleur: k === 1 ? C.jaune : C.vert, forme: k === 1 ? 'triangle' : 'rond', style: 'margin-bottom:4mm' })).join('') }),
    page({ titre: 'Session de batch cooking', intro: 'Deux heures le week-end pour cuisiner les bases de la semaine. Commencez par ce qui cuit le plus longtemps.',
      corps: champs(['Date', 35], ['Durée prévue', 25]) + tableau([['Ordre', '9%'], ['Préparation', '33%'], ['Pour quels repas', '22%'], ['Conservation', '18%'], ['Prêt ✓', '18%']], { lignes: 12, h: 10.5, pre: Array.from({ length: 12 }, (_, i) => [i + 1]), centre: [0] })
        + `<div class="deux" style="margin-top:4mm">${carte('Matériel à sortir', lignes(4, 7), { couleur: C.bleu, forme: 'rond' })}${carte('Boîtes et étiquettes', lignes(4, 7), { couleur: C.jaune, forme: 'triangle' })}</div>` }),
    page({ titre: 'Inventaire frigo, congélateur, placards', intro: 'À refaire avant les menus de la semaine : on cuisine d\'abord ce qu\'on a, à commencer par ce qui périme bientôt.',
      corps: `<div class="trois" style="flex:1">${['Frigo', 'Congélateur', 'Placards'].map((t, k) => carte(t, tableau([['Produit', '58%'], ['Qté', '18%'], ['Date', '24%']], { lignes: 24, h: 8.4 }), { couleur: [C.bleu, C.vert, C.jaune][k], forme: ['rond', 'carre', 'triangle'][k], style: 'padding:2mm' })).join('')}</div>` }),
    page({ titre: 'Ma banque d\'idées de repas', intro: 'Les plats que tout le monde aime, classés par catégorie. C\'est ici qu\'on pioche quand l\'inspiration manque.',
      corps: `<div class="deux">${['Prêt en 15 minutes', 'Végétarien', 'Plats du four', 'Soupes et salades', 'Poissons', 'Plats du dimanche', 'Avec des restes', 'Repas froids et pique-nique'].map((t, k) => carte(t, lignes(6, 6.8), { couleur: [C.rouge, C.vert, C.bleu, C.jaune][k % 4], forme: ['rond', 'carre', 'triangle'][k % 3] })).join('')}</div>` }),
    page({ titre: 'Préférences et allergies', intro: 'Ce que chacun aime, n\'aime pas ou ne peut pas manger. Utile aussi pour les invités et la personne qui garde les enfants.',
      corps: tableau([['Prénom', '16%'], ['Allergies / intolérances', '24%'], ['N\'aime pas', '20%'], ['Adore', '20%'], ['Portion', '10%'], ['Remarque', '10%']], { lignes: 8, h: 15 })
        + `<h2>${marqueur('rond', C.rouge)} Invités réguliers</h2>` + tableau([['Prénom', '20%'], ['Régime, allergies, préférences', '80%']], { lignes: 5, h: 10 }) }),
    page({ titre: 'Budget courses', intro: 'Le prévu, le dépensé, et où vous avez acheté. Sur un mois, les écarts parlent d\'eux-mêmes.',
      corps: champs(['Mois', 38], ['Budget du mois', 35]) + tableau([['Semaine', '14%'], ['Prévu', '14%'], ['Dépensé', '14%'], ['Écart', '12%'], ['Magasin(s)', '24%'], ['Remarque', '22%']], { lignes: 6, h: 13, pre: ['Semaine 1', 'Semaine 2', 'Semaine 3', 'Semaine 4', 'Semaine 5', 'Total'] })
        + `<div class="deux" style="margin-top:5mm">${carte('Ce qui fait monter la note', lignes(5, 7.5), { couleur: C.rouge })}${carte('Mes astuces pour dépenser moins', lignes(5, 7.5), { couleur: C.vert, forme: 'rond' })}</div>` }),
    page({ titre: 'Repas de fête et invités', intro: 'Anniversaire, repas de famille, fêtes de fin d\'année : le menu, les quantités et le rétroplanning.',
      corps: champs(['Occasion', 60], ['Date', 30], ['Nombre de personnes', 15]) + `<div class="deux">${carte('Menu', `<div style="font-size:7.5pt;color:${C.discret}">Apéritif · entrée · plat · dessert · boissons</div>${lignes(7, 7)}`, { couleur: C.jaune, forme: 'triangle' })}${carte('À acheter', coches(Array(8).fill('&nbsp;')), { couleur: C.vert, forme: 'rond' })}</div>`
        + `<h2>${marqueur('carre', C.rouge)} Rétroplanning</h2>` + tableau([['Quand', '18%'], ['Quoi', '62%'], ['✓', '20%']], { lignes: 7, h: 8.5, pre: ['J−7', 'J−3', 'J−2', 'J−1', 'Le matin', 'Une heure avant', 'Au dernier moment'] }) }),
    bonus({ nomWeb: 'Repas de la semaine et liste de courses', apports: ['100 recettes de base prêtes à placer dans la semaine.', 'La liste de courses calculée toute seule : rangée par rayon, quantités additionnées selon les portions.', 'Restes, placard et articles déjà à la maison déduits de la liste.', 'L\'historique des semaines pour ressortir un menu qui a plu.'] }),
  ],
});

// ============================================================ RÉVISION
const revision = () => ({
  slug: 'revision', code: 'REV', nom: 'Planning de révision', fichier: 'QME-Kit-Planning-de-revision.pdf',
  pages: [
    couverture({ nom: 'Planning de révision', couleur: C.bleu,
      accroche: 'Réviser au bon moment chaque chapitre, jusqu\'au jour de l\'examen.',
      pour: 'Pour les lycéens, étudiants et candidats aux concours : bac, brevet, partiels, examens professionnels.',
      contenu: ['Mes examens, rétroplanning sur 8 semaines', 'Planning de la semaine et de la journée', 'Chapitres et répétition espacée (J+1, J+3, J+7…)', 'Fiche de révision, prise de notes Cornell, carte mentale', 'Notes et moyennes, annales, journal des erreurs, jour J'] }),
    modeEmploi({ etapes: ['Listez vos <b>examens</b> et leurs chapitres (pages 3 et 6).', 'Construisez le <b>rétroplanning</b> en partant de la date de l\'examen : la dernière semaine sert aux annales et aux révisions finales.', 'Chaque chapitre appris entre dans la <b>répétition espacée</b> : vous le revoyez à J+1, J+3, J+7, J+14 et J+30.', 'Chaque soir, préparez la journée du lendemain ; chaque dimanche, faites le bilan.'],
      conseils: ['Se tester (questions, exercices, annales) fait plus progresser que relire.', 'Travaillez par blocs de 25 à 50 minutes avec de vraies pauses.', 'Commencez par la matière la plus difficile, quand vous êtes le plus frais.'] }),
    page({ titre: 'Mes examens', intro: 'Toutes les épreuves au même endroit. Le coefficient aide à répartir le temps de révision.',
      corps: tableau([['Matière', '20%'], ['Date', '12%'], ['Heure', '9%'], ['Coef.', '8%'], ['Type d\'épreuve', '18%'], ['Nombre de chapitres', '15%'], ['Objectif de note', '18%']], { lignes: 16, h: 11.6 })
        + `<div class="carte fond" style="margin-top:4mm"><h3>${marqueur('rond', C.rouge, 2.6)} Premier examen dans ____ jours</h3><p style="font-size:8.5pt">Comptez les jours restants et le nombre total de chapitres : vous savez combien de chapitres apprendre par semaine.</p></div>` }),
    page({ titre: 'Rétroplanning sur 8 semaines', intro: 'On part de l\'examen et on remonte. Semaine −1 : annales et révisions finales, aucun chapitre nouveau.',
      corps: champs(['Examen', 60], ['Date', 30]) + tableau([['Semaine', '13%'], ['Du … au …', '15%'], ['Chapitres à apprendre', '30%'], ['À revoir', '24%'], ['✓', '18%']], { lignes: 8, h: 26, pre: ['S − 8', 'S − 7', 'S − 6', 'S − 5', 'S − 4', 'S − 3', 'S − 2', 'S − 1'] }) }),
    page({ titre: 'Planning de la semaine', intro: 'Bloquez d\'abord les cours, le sport et les repos, puis placez les révisions dans les trous.',
      corps: champs(['Semaine du', 40]) + tableau([['', '8%'], ...jours7.map((j) => [j.slice(0, 3) + '.', '13.1%'])], { lignes: 15, h: 13.2, pre: Array.from({ length: 15 }, (_, i) => [`${i + 8} h`]) }) }),
    page({ titre: 'Chapitres par matière', intro: 'Cochez chaque étape : vu en cours, fiche faite, exercices faits, maîtrisé (je peux l\'expliquer sans notes).',
      corps: tableau([['Matière', '17%'], ['Chapitre', '35%'], ['Vu', '10%'], ['Fiche', '10%'], ['Exos', '10%'], ['Maîtrisé', '18%']], { lignes: 26, h: 8.4, pre: Array(26).fill(['', '', caseVide(3), caseVide(3), caseVide(3), caseVide(3)]), centre: [2, 3, 4, 5] }) }),
    page({ titre: 'Répétition espacée', intro: 'Notez le jour où vous apprenez un chapitre (J0), puis la date de chaque reprise. Cochez quand c\'est fait : la mémoire tient beaucoup plus longtemps.',
      corps: tableau([['Chapitre', '28%'], ['J0', '12%'], ['J + 1', '12%'], ['J + 3', '12%'], ['J + 7', '12%'], ['J + 14', '12%'], ['J + 30', '12%']], { lignes: 22, h: 9.8 })
        + `<p class="note" style="margin-top:2mm">Exemple : appris le 3 mars → reprises le 4, le 6, le 10, le 17 mars et le 2 avril.</p>` }),
    page({ titre: 'Ma journée de révision', intro: 'Préparée la veille au soir : trois objectifs, pas plus.',
      corps: champs(['Date', 35], ['Examen dans', 15]) + `<div class="deux"><div>${carte('Mes 3 objectifs du jour', coches(['&nbsp;', '&nbsp;', '&nbsp;']), { couleur: C.rouge })}
        <div style="height:4mm"></div>${carte('Reprises du jour (répétition espacée)', coches(Array(5).fill('&nbsp;')), { couleur: C.bleu, forme: 'rond' })}
        <div style="height:4mm"></div>${carte('Blocs de travail (un rond = 25 min)', ronds(12, { mm: 10, col: 6 }), { couleur: C.jaune, forme: 'triangle' })}</div>
        <div>${tableau([['Heure', '22%'], ['Programme', '78%']], { lignes: 15, h: 10.2, pre: Array.from({ length: 15 }, (_, i) => [`${i + 8} h`]) })}</div></div>`
        + `<h2>${marqueur('rond', C.vert)} Bilan du soir</h2>` + lignes(3, 8) }),
    page({ titre: 'Fiche de révision', intro: 'Une fiche par chapitre, écrite de mémoire après l\'avoir appris, puis complétée avec le cours.',
      corps: champs(['Matière', 40], ['Chapitre', 80]) + `<div class="deux">${carte('Notions clés', lignes(7, 7.2), { couleur: C.rouge })}${carte('Définitions', lignes(7, 7.2), { couleur: C.bleu, forme: 'rond' })}${carte('Formules, dates, exemples', lignes(7, 7.2), { couleur: C.jaune, forme: 'triangle' })}${carte('Schéma', '<div style="height:50mm"></div>', { couleur: C.vert })}</div>`
        + `<h2>${marqueur('triangle', C.rouge)} Questions pour me tester</h2>` + lignes(4, 8) }),
    page({ titre: 'Prise de notes Cornell', intro: 'À droite, les notes du cours. À gauche, les mots-clés et les questions. En bas, le résumé en trois phrases : c\'est lui qu\'on relit.',
      corps: champs(['Matière', 40], ['Date', 30]) + `<div style="display:grid;grid-template-columns:52mm 1fr;flex:1;border:.3mm solid ${C.trait};border-radius:1.2mm"><div style="border-right:.3mm solid ${C.trait};padding:2mm"><span class="etiquette">Mots-clés, questions</span>${lignes(21, 8)}</div><div style="padding:2mm"><span class="etiquette">Notes</span>${lignes(21, 8)}</div></div>`
        + `<div class="carte" style="margin-top:3mm"><span class="etiquette">Résumé</span>${lignes(3, 7.5)}</div>` }),
    page({ titre: 'Carte mentale', intro: 'Le sujet au centre, une branche par idée principale, puis les détails. Idéal pour vérifier qu\'on voit le chapitre en entier.',
      corps: champs(['Matière', 40], ['Chapitre', 80]) + `<svg viewBox="0 0 182 200" style="width:100%;flex:1" aria-hidden="true">
        ${[[34, 30], [148, 30], [24, 100], [158, 100], [34, 172], [148, 172]].map(([x, y], i) => `<line x1="91" y1="100" x2="${x}" y2="${y}" stroke="${[C.rouge, C.bleu, C.jaune, C.vert][i % 4]}" stroke-width=".8"/><rect x="${x - 20}" y="${y - 9}" width="40" height="18" rx="2" fill="#fff" stroke="${[C.rouge, C.bleu, C.jaune, C.vert][i % 4]}" stroke-width=".6"/>`).join('')}
        <circle cx="91" cy="100" r="24" fill="${C.papier}" stroke="${C.encre}" stroke-width=".7"/></svg>` }),
    page({ titre: 'Notes et moyennes', intro: 'Moyenne = somme des (note × coefficient) ÷ somme des coefficients.',
      corps: tableau([['Matière', '22%'], ['Note 1', '9%'], ['Note 2', '9%'], ['Note 3', '9%'], ['Note 4', '9%'], ['Moyenne', '11%'], ['Coef.', '9%'], ['Moy. × coef.', '11%'], ['Objectif', '11%']], { lignes: 16, h: 10.4 })
        + `<div class="trois" style="margin-top:4mm">${[['Somme moy. × coef.', C.bleu], ['Somme des coef.', C.jaune], ['Moyenne générale', C.rouge]].map(([t, c], i) => carte(t, '<div style="height:9mm"></div>', { couleur: c, forme: ['rond', 'triangle', 'carre'][i] })).join('')}</div>` }),
    page({ titre: 'Sujets et annales faits', intro: 'Faites les sujets en temps réel, puis notez ce qui vous a coûté des points.',
      corps: tableau([['Sujet / année', '26%'], ['Matière', '14%'], ['Fait le', '11%'], ['Durée', '10%'], ['Note', '9%'], ['Points à revoir', '30%']], { lignes: 22, h: 9.8 }) }),
    page({ titre: 'Journal des erreurs', intro: 'Chaque erreur notée est une erreur qu\'on ne refait pas. Relisez cette page la veille de l\'examen.',
      corps: tableau([['Matière', '13%'], ['Mon erreur', '27%'], ['Pourquoi', '20%'], ['La bonne réponse', '27%'], ['Revu le', '13%']], { lignes: 18, h: 12 }) }),
    page({ titre: 'Bilan de la semaine', intro: 'Le dimanche : les heures par matière, ce qui avance, ce qui coince, et le plan de la semaine suivante.',
      corps: champs(['Semaine du', 40]) + tableau([['Matière', '24%'], ['Heures prévues', '15%'], ['Heures faites', '15%'], ['Chapitres maîtrisés', '18%'], ['Ressenti 1 à 5', '14%'], ['Priorité S+1', '14%']], { lignes: 9, h: 9.5 })
        + `<div class="deux" style="margin-top:4mm">${carte('Ce qui a bien marché', lignes(4, 7.5), { couleur: C.vert, forme: 'rond' })}${carte('Ce qui a coincé', lignes(4, 7.5), { couleur: C.rouge })}</div>`
        + `<h2>${marqueur('triangle', C.bleu)} Ma priorité pour la semaine prochaine</h2>` + lignes(3, 8) }),
    page({ titre: 'La veille et le jour J', intro: 'Rien de nouveau la veille : on relit ses fiches et son journal des erreurs, on prépare ses affaires, on dort.',
      corps: `<div class="deux">${carte('La veille', coches(['Relire les fiches et le journal des erreurs', 'Préparer convocation et pièce d\'identité', 'Préparer stylos, calculatrice autorisée, montre', 'Vérifier le trajet et l\'heure de départ', 'Préparer eau et en-cas', 'Se coucher à heure normale']), { couleur: C.bleu, forme: 'rond' })}${carte('Le jour J', coches(['Petit-déjeuner', 'Partir avec de l\'avance', 'Lire tout le sujet avant de commencer', 'Répartir le temps par question', 'Garder 10 minutes pour se relire', 'Ne pas parler de l\'épreuve juste après']), { couleur: C.rouge })}</div>`
        + `<h2>${marqueur('rond', C.jaune)} Mes affaires à emporter</h2>` + coches(Array(5).fill('&nbsp;')) + `<h2>${marqueur('carre', C.vert)} Un mot pour moi-même</h2>` + lignes(3, 8) }),
    bonus({ nomWeb: 'Planning de révision', apports: ['Chaque chapitre revient tout seul au bon moment, jusqu\'au jour de l\'examen (répétition espacée).', 'La liste du jour prête chaque matin, sur le téléphone.', 'Fiches méthodes intégrées et bilan de vos progrès.'] }),
  ],
});

export const KITS = { habitudes, budget, papiers, repas, revision };
