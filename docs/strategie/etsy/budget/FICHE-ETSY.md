# Fiche Etsy · Mon Budget (BDG)

Test Etsy décidé par Quentin le 07/12/2026 (voie A, livraison manuelle des codes). Étude : `docs/strategie/ETUDE-ETSY.md` ;
mise en ligne et commandes : `docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md`.

| Champ | Valeur |
|---|---|
| Fichier à téléverser (téléchargement numérique) | `QME-Kit-Mon-Budget.pdf` (18 pages, A4) |
| Prix | **12,90 €** TTC |
| Quantité | 999 (article numérique) |
| Type | Numérique · « Je l'ai fabriqué » · « Un produit fini » · réalisé en 2026 |
| Catégorie | Papeterie et fêtes › Papeterie › Agendas et planificateurs (ou la catégorie « imprimables » proposée par Etsy) |
| Template ouvert par le code | `BDG` → /templates/budget/ |

## Titre (131 caractères sur 140)

Planner budget mensuel en français, kit imprimable PDF A4 + application web offerte, suivi des dépenses et épargne, budget familial

## 13 tags (20 caractères au plus chacun)

À coller dans le champ « Tags » d'Etsy, puis « Ajouter » (virgules obligatoires) :

```
budget mensuel, planner budget, budget français, gestion budget, suivi des dépenses, budget familial, budget 2027, tableau budget, épargne mensuelle, budget 50 30 20, finances perso, budget imprimable, application budget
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

Aucun visuel ne montre d'adresse de site ni de prix. Régénérer : `node docs/strategie/etsy/kits/visuels.mjs budget`.

## Description (à coller telle quelle)

```
Savoir où passe votre argent, en quinze minutes par mois. Un budget par enveloppes, simple, au crayon, pour les particuliers, les couples et les familles, avec en bonus la version web qui fait les calculs pour vous.

━━━━━━━━━━━━━━━━━━━━
DANS LE KIT (18 PAGES)
━━━━━━━━━━━━━━━━━━━━
• Vue de l'année
• Revenus et charges fixes
• Budget du mois (prévu, réel, écart) et repère 50/30/20
• Mes enveloppes du mois
• Journal des dépenses, suivi par semaine
• Abonnements et prélèvements
• Dépenses irrégulières (provisions par douzièmes)
• Objectifs d'épargne, fonds d'urgence
• Remboursement de dettes (boule de neige ou avalanche)
• Défi 30 jours sans dépense superflue, liste d'envies (règle des 30 jours)
• Bilan du mois, bilan de l'année, mode d'emploi

━━━━━━━━━━━━━━━━━━━━
CE QUE VOUS RECEVEZ
━━━━━━━━━━━━━━━━━━━━
• Le kit PDF A4 de 18 pages, à télécharger tout de suite après l'achat.
• Votre code d'accès personnel à la version web, envoyé par la messagerie Etsy sous 24 h ouvrées, avec sa fiche d'accès PDF.

━━━━━━━━━━━━━━━━━━━━
LA VERSION WEB OFFERTE
━━━━━━━━━━━━━━━━━━━━
Enveloppes calculées à chaque dépense, report automatique des restes d'un mois sur l'autre, bilan et diagramme des flux de votre argent.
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
