# Fiche Etsy · Papiers du foyer (DCS)

Test Etsy décidé par Quentin le 07/12/2026 (voie A, livraison manuelle des codes). Étude : `docs/strategie/ETUDE-ETSY.md` ;
mise en ligne et commandes : `docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md`.

| Champ | Valeur |
|---|---|
| Fichier à téléverser (téléchargement numérique) | `QME-Kit-Papiers-du-foyer.pdf` (19 pages, A4) |
| Prix | **12,90 €** TTC |
| Quantité | 999 (article numérique) |
| Type | Numérique · « Je l'ai fabriqué » · « Un produit fini » · réalisé en 2026 |
| Catégorie | Papeterie et fêtes › Papeterie › Agendas et planificateurs (ou la catégorie « imprimables » proposée par Etsy) |
| Template ouvert par le code | `DCS` → /templates/papiers/ |

## Titre (132 caractères sur 140)

Classeur des papiers du foyer, kit imprimable PDF A4 : où est quoi, durées de conservation, checklist administrative + appli offerte

## 13 tags (20 caractères au plus chacun)

À coller dans le champ « Tags » d'Etsy, puis « Ajouter » (virgules obligatoires) :

```
papiers maison, classement papiers, organisation admin, dossier familial, durée conservation, papiers importants, classeur imprimable, organiser maison, documents foyer, checklist papiers, kit administratif, classeur admin, rangement papiers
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

Aucun visuel ne montre d'adresse de site ni de prix. Régénérer : `node docs/strategie/etsy/kits/visuels.mjs papiers`.

## Description (à coller telle quelle)

```
Retrouvez n'importe quel papier en deux minutes, et sachez enfin quoi garder et combien de temps. Un classeur en 9 rubriques avec les durées de conservation de 77 documents types (source officielle datée : service-public.gouv.fr), et en bonus la version web qui calcule pour vous quand jeter chaque papier.

━━━━━━━━━━━━━━━━━━━━
DANS LE KIT (19 PAGES)
━━━━━━━━━━━━━━━━━━━━
• Plan de classement en 9 rubriques
• 9 pages-rubriques : identité, famille et scolarité, logement, impôts, banque, santé, travail, véhicule, assurances
• Durées de conservation de 77 documents types (minimums indicatifs, source datée)
• Registre « où est quoi »
• Contrats et échéances (préavis de résiliation)
• Contacts utiles, échéancier de l'année
• Fiche « en cas d'urgence »
• Tri annuel, mode d'emploi

━━━━━━━━━━━━━━━━━━━━
CE QUE VOUS RECEVEZ
━━━━━━━━━━━━━━━━━━━━
• Le kit PDF A4 de 19 pages, à télécharger tout de suite après l'achat.
• Votre code d'accès personnel à la version web, envoyé par la messagerie Etsy sous 24 h ouvrées, avec sa fiche d'accès PDF.

━━━━━━━━━━━━━━━━━━━━
LA VERSION WEB OFFERTE
━━━━━━━━━━━━━━━━━━━━
Date à partir de laquelle chaque document peut être jeté, échéances de renouvellement (pièces d'identité, contrats), emplacement de chaque papier, fiche « urgence » toujours sur votre téléphone.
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
