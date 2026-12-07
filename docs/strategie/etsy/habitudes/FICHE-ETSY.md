# Fiche Etsy · Habitudes et routines (HBT)

Test Etsy décidé par Quentin le 07/12/2026 (voie A, livraison manuelle des codes). Étude : `docs/strategie/ETUDE-ETSY.md` ;
mise en ligne et commandes : `docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md`.

| Champ | Valeur |
|---|---|
| Fichier à téléverser (téléchargement numérique) | `QME-Kit-Habitudes-et-routines.pdf` (18 pages, A4) |
| Prix | **9,90 €** TTC |
| Quantité | 999 (article numérique) |
| Type | Numérique · « Je l'ai fabriqué » · « Un produit fini » · réalisé en 2026 |
| Catégorie | Papeterie et fêtes › Papeterie › Agendas et planificateurs (ou la catégorie « imprimables » proposée par Etsy) |
| Template ouvert par le code | `HBT` → /templates/habitudes/ |

## Titre (131 caractères sur 140)

Habit tracker en français, kit imprimable PDF A4 : suivi des habitudes, routines matin et soir, défi 30 jours + application offerte

## 13 tags (20 caractères au plus chacun)

À coller dans le champ « Tags » d'Etsy, puis « Ajouter » (virgules obligatoires) :

```
habit tracker, suivi habitudes, tracker habitudes, routine du matin, planner habitudes, routine du soir, défi 30 jours, bullet journal, suivi sommeil, mood tracker, objectifs 2027, développement perso, planner imprimable
```

## Visuels (2000 × 2000, dans l'ordre)

| # | Fichier | Contenu |
|---|---|---|
| 1 | `visuels/01-couverture.jpg` | Couverture (image principale) |
| 2 | `visuels/02-contenu.jpg` | Les pages du kit |
| 3 | `visuels/03-pages.jpg` | Gros plan sur deux pages |
| 4 | `visuels/04-version-web.jpg` | Bonus : la version web (captures réelles) |
| 5 | `visuels/05-comment-ca-marche.jpg` | Comment ça marche |
| 6 | `visuels/06-pages-detail.jpg` | Deux autres pages |

Aucun visuel ne montre d'adresse de site ni de prix. Régénérer : `node docs/strategie/etsy/kits/visuels.mjs habitudes`.

## Description (à coller telle quelle)

```
Tenez vos bonnes habitudes jour après jour, sans vous décourager. Un kit complet en français pour installer des routines simples (sport, lecture, sommeil, eau, écrans), avec en bonus la version web pour cocher votre journée sur téléphone.

━━━━━━━━━━━━━━━━━━━━
DANS LE KIT (18 PAGES)
━━━━━━━━━━━━━━━━━━━━
• Choisir mes habitudes (déclencheur, version minimale, récompense)
• Calendrier 2027
• Tracker du mois (31 jours) et tracker de la semaine
• Mon année en un coup d'œil (3 habitudes)
• Routine du matin, routine du soir
• Défi 30 jours
• Sommeil et énergie, humeur, eau et mouvement
• Une habitude à arrêter (déclencheurs, journal des écarts)
• Bilans de la semaine, bilan du mois, objectifs du trimestre
• Journal de bord, mode d'emploi

━━━━━━━━━━━━━━━━━━━━
CE QUE VOUS RECEVEZ
━━━━━━━━━━━━━━━━━━━━
• Le kit PDF A4 de 18 pages, à télécharger tout de suite après l'achat.
• Votre code d'accès personnel à la version web, envoyé par la messagerie Etsy sous 24 h ouvrées, avec sa fiche d'accès PDF.

━━━━━━━━━━━━━━━━━━━━
LA VERSION WEB OFFERTE
━━━━━━━━━━━━━━━━━━━━
Cochage du jour en un geste, habitudes chiffrées (pages lues, minutes, verres d'eau), jours non applicables, séries et taux de réussite calculés pour vous.
Accès à vie, sans abonnement, sur téléphone, tablette et ordinateur. La page d'activation est indiquée dans le kit et dans votre message.

━━━━━━━━━━━━━━━━━━━━
BON À SAVOIR
━━━━━━━━━━━━━━━━━━━━
• Produit numérique : rien n'est envoyé par la poste.
• Impression A4, à la maison ou en reprographie. Couleurs douces, économes en encre.
• Usage personnel. Le partage ou la revente du PDF ou du code n'est pas autorisé.
• Une question ? Écrivez-nous par la messagerie Etsy.

Kit conçu par QME ; textes et mise en page réalisés avec l'aide d'outils d'intelligence artificielle, puis relus. Visuels : pages réelles du kit et captures réelles de la version web, sans image générée.
```

## Points de vigilance

- Ne jamais ajouter de lien vers qm-engineering.fr, Gumroad ou une autre boutique dans le titre, les tags, la description
  ou les visuels (règle Etsy sur le contournement des frais). L'adresse d'activation n'apparaît que dans le PDF et dans
  le message envoyé après l'achat.
- Pas de mot « licence », « logiciel » ni « abonnement » dans le titre : l'article est le kit imprimable, la version web
  est un bonus.
- Mention de transparence (règle Etsy sur l'IA, gardée par décision de Quentin du 07/12/2026) : « Kit conçu par QME ; textes et mise en page réalisés avec l'aide d'outils d'intelligence artificielle, puis relus. Visuels : pages réelles du kit et captures réelles de la version web, sans image générée. »
