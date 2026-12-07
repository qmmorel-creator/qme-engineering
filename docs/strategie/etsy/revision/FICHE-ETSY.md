# Fiche Etsy · Planning de révision (REV)

Test Etsy décidé par Quentin le 07/12/2026 (voie A, livraison manuelle des codes). Étude : `docs/strategie/ETUDE-ETSY.md` ;
mise en ligne et commandes : `docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md`.

| Champ | Valeur |
|---|---|
| Fichier à téléverser (téléchargement numérique) | `QME-Kit-Planning-de-revision.pdf` (17 pages, A4) |
| Prix | **9,90 €** TTC |
| Quantité | 999 (article numérique) |
| Type | Numérique · « Je l'ai fabriqué » · « Un produit fini » · réalisé en 2026 |
| Catégorie | Papeterie et fêtes › Papeterie › Agendas et planificateurs (ou la catégorie « imprimables » proposée par Etsy) |
| Template ouvert par le code | `REV` → /templates/revision/ |

## Titre (129 caractères sur 140)

Planning de révision étudiant en français, PDF imprimable A4 bac, brevet, concours, examens + application web de planning offerte

## 13 tags (20 caractères au plus chacun)

À coller dans le champ « Tags » d'Etsy, puis « Ajouter » (virgules obligatoires) :

```
planning révision, planner étudiant, révision bac, organisation études, planning examens, fiches de révision, agenda étudiant, révision brevet, planner révision, concours révision, emploi du temps, méthode de travail, cadeau étudiant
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

Aucun visuel ne montre d'adresse de site ni de prix. Régénérer : `node docs/strategie/etsy/kits/visuels.mjs revision`.

## Description (à coller telle quelle)

```
Révisez chaque chapitre au bon moment, jusqu'au jour de l'examen. Un kit en français pour les lycéens, étudiants et candidats aux concours, construit sur la répétition espacée (J+1, J+3, J+7, J+14, J+30), avec en bonus la version web qui planifie vos reprises pour vous.

━━━━━━━━━━━━━━━━━━━━
DANS LE KIT (17 PAGES)
━━━━━━━━━━━━━━━━━━━━
• Mes examens, rétroplanning sur 8 semaines
• Planning de la semaine (8 h – 22 h), ma journée de révision
• Chapitres par matière, répétition espacée
• Fiche de révision, prise de notes Cornell, carte mentale
• Notes et moyennes
• Sujets et annales faits, journal des erreurs
• Bilan de la semaine, la veille et le jour J, mode d'emploi

━━━━━━━━━━━━━━━━━━━━
CE QUE VOUS RECEVEZ
━━━━━━━━━━━━━━━━━━━━
• Le kit PDF A4 de 17 pages, à télécharger tout de suite après l'achat.
• Votre code d'accès personnel à la version web, envoyé par la messagerie Etsy sous 24 h ouvrées, avec sa fiche d'accès PDF.

━━━━━━━━━━━━━━━━━━━━
LA VERSION WEB OFFERTE
━━━━━━━━━━━━━━━━━━━━
Chaque chapitre revient au bon moment jusqu'au jour de l'examen, la liste du jour prête chaque matin sur le téléphone, fiches méthodes intégrées et bilan de vos progrès.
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
