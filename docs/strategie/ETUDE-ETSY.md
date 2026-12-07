# Étude : vendre les templates QME sur Etsy

Étude du 07/12/2026, demandée par Quentin via le GOD. Aucun compte n'a été touché (ni Etsy, ni Gumroad).
Point de départ : 1 vente en 90 jours ; prospection par e-mail et affiliation sans résultat.

> **Décision du 07/12/2026 (Quentin, via le GOD)** : test lancé, voie A. Les 5 produits retenus sont Habitudes,
> Budget, Papiers du foyer, Repas et Planning de révision ; Micro-entreprise reste en réserve. Kits, fiches, visuels et
> procédure : `docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md`.

**Fiabilité des sources.** Les pages juridiques d'Etsy (`etsy.com/legal/...` : règlement vendeur, frais,
articles interdits, services) ont renvoyé une erreur **HTTP 403** à la lecture automatique : elles n'ont **pas** été
lues. Seule la page d'aide officielle « What Can I Sell on Etsy? » a été lue en entier. Le reste vient de
recherches web (blogs, calculateurs, annonces de la communauté Etsy), signalé comme tel. Tout ce qui est marqué
**à vérifier** doit être relu sur les pages officielles, depuis le compte vendeur, avant l'ouverture de la boutique.
Les nombres de ventes des boutiques n'ont pas pu être relevés (voir § 2).

---

## 1. Faisabilité et règles

### Ce qu'Etsy autorise (source officielle lue)

Page d'aide [What Can I Sell on Etsy?](https://help.etsy.com/hc/en-us/articles/360024112614-What-Can-I-Sell-on-Etsy) :

- « Digital items listed in your store must be made and/or designed by you, the seller. » → les templates QME,
  conçus par Quentin, remplissent la condition ;
- « Digital items can either be premade files, or files you custom make and deliver to the buyer after
  purchase. » → deux modes : fichier identique pour tous, ou fichier propre à chaque acheteur, livré après l'achat ;
- « **In general, services, including rentals, are not allowed to be sold on Etsy.** » et « Only services that
  produce a new tangible item that meets our Seller Policies may be sold on Etsy. » ;
- IA : contenus générés par un robot interdits, et « Seller-prompted AI creations must disclose the use of AI ».

### Ce qui pose problème pour QME

1. **Accès à un logiciel.** Plusieurs analyses de la mise à jour de la politique « Services » de juin 2025 indiquent
   que l'accès à un logiciel ou l'abonnement à une application (« access to software or app membership
   subscriptions »), le streaming et les abonnements de jeux sont interdits
   ([Value Added Resource](https://www.valueaddedresource.net/etsy-updates-services-policy-allows-tailoring-repairs-modifications/),
   [CindyLouWho2](https://www.cindylouwho2.com/blog/2025/6/16/etsy-now-allows-shops-to-sell-services-that-the-site-used-to-prohibit),
   [eRank](https://help.erank.com/blog/recent-updates-to-etsy-standards-and-policies/)) ; texte officiel
   ([Services](https://www.etsy.com/legal/policy/services/242665313101)) **non lu (403), à vérifier**. Un template QME
   est un achat unique (pas un abonnement), mais c'est bien un **accès à une application hébergée**, ouvert par une
   clé : c'est la zone grise la plus proche de l'interdit. Vendu tel quel (« clé de licence pour notre appli »), il
   s'expose à un retrait de la fiche ou à une suspension.
2. **Contournement des frais (« fee avoidance »).** Etsy interdit de diriger un acheteur venu d'Etsy vers un autre site
   pour acheter le même article ; selon un fil de la communauté, cela couvre aussi les liens qui aident à trouver ce
   site ([community.etsy.com](https://community.etsy.com/t5/Etsy-Success/Can-I-have-a-web-site-besides-etsy/td-p/52113144),
   [FeeProofed](https://www.feeproofed.com/guides/how-to-reduce-etsy-fees/)). Les mêmes templates sont en vente sur
   Gumroad et sur qm-engineering.fr : un PDF Etsy qui renverrait vers une page avec prix ou bouton Gumroad est un
   risque direct.
3. **Interdit de fait dans les titres et visuels** : marques tierces (Excel, Google Sheets, Notion, GoodNotes cités
   comme compatibilité sont courants, mais QME n'en a pas besoin), faux prix barrés, contenu généré par IA non
   déclaré. Causes de suspension citées par les guides : propriété intellectuelle, fichiers qui ne marchent pas comme
   annoncé, taux de remboursement élevé
   ([ShieldMyShop](https://www.shieldmyshop.com/blog/2026-03-23-what-causes-etsy-shop-suspension-complete-list-2026),
   [InsightAgent](https://www.insightagent.app/guides/avoid-etsy-shop-suspension)) ; sources tierces.

### Format recommandé (le plus sûr)

**L'article vendu sur Etsy est un kit imprimable, l'application est un bonus.**

- **Fichier téléchargé** : un **PDF A4 imprimable** de 15 à 30 pages, utilisable seul (pages mensuelles, tableaux,
  listes, mode d'emploi), à la charte Bauhaus adoucie « Papier ». Il a une valeur propre : la fiche ne vend pas un
  accès logiciel.
- **Bonus** : la dernière page du PDF (et un 2ᵉ PDF « Accès à la version web ») explique comment ouvrir la **version
  web offerte**, avec un **code d'accès personnel**. La fiche le mentionne comme bonus (« version web offerte »),
  jamais comme l'objet principal, sans mot « licence », « abonnement » ni « logiciel » dans le titre.
- **Page d'activation dédiée** (`qm-engineering.fr/etsy/` ou équivalent) : aucun prix, aucun lien Gumroad, aucun
  catalogue ; seulement la saisie du code, puis l'ouverture du template. C'est ce qui limite le risque « fee
  avoidance ».
- **Accès à vie** au template acheté, sans renouvellement : pas d'abonnement.
- **Sans IA générative** dans les visuels et le PDF ; sinon, la déclarer.

Risque résiduel : Etsy peut juger que le bonus est le vrai produit. Ce risque est faible si le PDF tient seul ; il
n'est pas nul. On ne le saura qu'à l'usage, d'où un test limité à 5 fiches (§ 5).

---

## 2. Demande sur Etsy (France et francophonie)

### Ce qui a pu être observé

Pages de recherche Etsy indexées ([budget planner français](https://www.etsy.com/market/budget_planner_francais),
[planner en français](https://www.etsy.com/market/planner_en_fran%C3%A7ais),
[planificateur financier](https://www.etsy.com/market/planificateur_financier),
[révision planner](https://www.etsy.com/fr/market/r%C3%A9vision_planner),
[plannings à imprimer](https://www.etsy.com/fr/market/plannings_%C3%A0_imprimer)), relevées par recherche web :

| Segment | Exemples relevés | Prix | Signal |
|---|---|---|---|
| Budget (Google Sheets, Excel, PDF) | « Budget mensuel français » Google Sheets | ≈ 2,40 $ (barré 4,80 $) | 133 avis |
| | Planificateur budgétaire 50/30/20 en français | 2,40 à 3,40 $ | — |
| | Budget familial, épargne et objectifs | 5,85 $ (barré 8,36 $) | 43 avis |
| | « Simplified Budget Planner – French » | 14,90 à 17,90 € | peu d'avis |
| Planners tout-en-un | Modèle Notion français (finances, objectifs, habitudes) | 7,95 $ | 101 avis |
| Étudiants | Agenda scolaire A5 révisions, examens, notes | 7,90 € | — |
| | Cartes de révision vierges (planning, checklist) | 5,88 € | — |
| Papiers / administratif | aucune fiche nette « classeur administratif » trouvée | — | **peu de concurrence visible** |

Repères généraux (études tierces sur les 100 premières fiches par type) : planners numériques ≈ 6,97 $, planners
imprimables ≈ 4,93 $ ([LitCommerce, sept. 2026](https://litcommerce.com/blog/digital-products-to-sell-on-etsy/)) ;
d'autres guides citent 8 à 25 $ pour un planner complet ([Outfy](https://www.outfy.com/blog/top-selling-digital-products-on-etsy/),
[InsightAgent](https://www.insightagent.app/guides/selling-digital-planners-on-etsy)).

### Lecture

- **La demande existe** (budget, planners, études), mais le marché francophone est **à bas prix** : 2 à 8 € la norme,
  15 à 18 € l'exception. Les remises de 30 à 75 % affichées en permanence font partie du jeu.
- **Les nombres d'avis** (40 à 130 pour les fiches françaises vues, plusieurs milliers pour les fiches anglaises) sont
  le seul signal visible ; ce ne sont pas des ventes.
- **Nombre de ventes des boutiques de référence : non relevé.** Les pages boutique d'Etsy n'étaient pas lisibles
  automatiquement (403) et aucune donnée eRank ou EverBee publique n'a été trouvée. À faire avant le lancement, depuis
  un navigateur : ouvrir les 10 premières boutiques des recherches « budget mensuel », « planning révision »,
  « menu de la semaine », relever le compteur « ventes » de chaque boutique et la date d'ouverture (gratuit, 20 min),
  ou utiliser la version gratuite d'eRank.
- **Avantage QME** : aucune fiche française vue ne combine un PDF propre et une vraie application web synchronisée sur
  téléphone ; et les **papiers du foyer** et la **compta micro-entreprise** semblent peu couverts en français.
- **Packs à 60–234 €** : sans équivalent observé en français sur Etsy ; **à ne pas mettre** dans le test.

### Mots-clés qui reviennent

budget mensuel, budget français, 50/30/20, suivi d'épargne, Google Sheets / Excel (à ne pas utiliser : QME n'est pas
un fichier tableur), planner en français, planner étudiant, planning révision, à imprimer, l'année (2026, 2027).

---

## 3. Coûts

### Barème (sources tierces concordantes ; page officielle [Fees](https://www.etsy.com/legal/fees/) non lue, à vérifier)

| Frais | Montant | Source |
|---|---|---|
| Mise en vente | 0,20 $ par fiche (≈ 0,18–0,19 €), pour 4 mois **et à chaque vente** (renouvellement automatique) | [mon-revenu.fr](https://mon-revenu.fr/blog/etsy-france/), [Lyvora](https://www.lyvora.agency/blog/guides/frais-etsy-cout-reel-par-vente) |
| Commission de transaction | 6,5 % du prix payé | idem |
| Traitement des paiements (France) | 4 % + 0,30 € par commande | [globalfeecalculator](https://globalfeecalculator.com/etsy-fee-france/) ; Etsy dit seulement que le taux dépend du pays du compte bancaire ([aide Etsy](https://help.etsy.com/hc/en-us/articles/115014483627-)) |
| Frais réglementaires France | **1,14 %** depuis le 22/06/2026 (0,47 % avant) | [annonce Etsy](https://community.etsy.com/forum/announcements-290/topic/regulatory-operating-fee-updates-for-some-markets-181930/), [Alura](https://www.alura.io/news/regulatory-operating-fee-june-2026) |
| TVA sur les frais Etsy | 20 % (micro-entreprise sans numéro de TVA) | [LiveMentor](https://www.livementor.com/blog/vendre-creations-etsy/) ; assiette exacte **à vérifier** |
| Conversion de devise | 2,5 % si la devise de la boutique diffère de celle du compte | ouvrir la boutique en **euros** : 0 |
| Offsite Ads (pubs Etsy hors Etsy) | 15 % de la vente attribuée (12 % au-delà de 10 000 $ de ventes sur 12 mois, alors obligatoire), plafond 100 $ par commande | [Alura](https://www.alura.io/docs/article/etsys-offsite-ads-explained), [Craftybase](https://craftybase.com/blog/everything-you-should-know-about-etsy-offsite-ads) |
| Etsy Ads (pubs dans Etsy) | budget à partir de 1 $ par jour ; coût par clic estimé 0,20 à 1,50 $ | [aide Etsy](https://help.etsy.com/hc/articles/360033701174), [Enrich Labs](https://www.enrichlabs.ai/blog/etsy-ads-complete-guide-2026) |
| Frais d'ouverture de boutique | possible dans certains pays | **à vérifier** à l'inscription |

### Ce qui reste par vente

Hypothèses : boutique en euros, prix TTC affiché = prix encaissé, mise en vente 0,19 €, TVA de 20 % appliquée à la
mise en vente, à la commission et aux frais réglementaires, **pas** aux frais de paiement (hypothèse prudente à
vérifier sur la première facture Etsy). Calcul :
`frais = 1,2 × (0,19 + 6,5 % P + 1,14 % P) + (4 % P + 0,30)`.

| Prix | Frais Etsy | **Reste** | Reste si la vente vient d'une Offsite Ad (+ 15 % × 1,2) |
|---|---|---|---|
| 15 € | 2,50 € (16,7 %) | **12,50 €** | 9,80 € |
| 30 € | 4,48 € (14,9 %) | **25,52 €** | 20,12 € |
| 60 € | 8,43 € (14,0 %) | **51,57 €** | 40,77 € |
| 9,90 € (prix de lancement possible) | 1,97 € | **7,93 €** | 6,15 € |

Le reste est ensuite soumis aux cotisations de la micro-entreprise, comme toute vente. Etsy Ads n'est pas compté :
c'est un budget fixe, pas un coût par vente.

---

## 4. Sélection : 5 templates

Critères : demande visible sur Etsy, achat personnel (Etsy est un marché grand public), produit simple à
convertir en PDF imprimable, prix compatible avec le marché, peu de données datées.

| # | Template (dépôt) | Prix Gumroad | Prix Etsy conseillé | Pourquoi |
|---|---|---|---|---|
| 1 | Mon Budget (`templates/budget/`, T05) | 15 € | 12,90 € | 1ᵉʳ segment d'Etsy en français ; concurrence forte mais à bas niveau de finition |
| 2 | Papiers du foyer (`templates/papiers/`, T83) | 15 € | 12,90 € | besoin réel, **peu de concurrence française vue** |
| 3 | Planning de révision (`templates/revision/`, T01) | 14,90 € | 9,90 € | public étudiant présent sur Etsy, achat d'impulsion à petit prix ; pic avant bac et partiels |
| 4 | Repas de la semaine et courses (`templates/repas/`, T06) | 13 € | 9,90 € | « meal planner » est un grand classique des imprimables |
| 5 | Livre recettes-dépenses micro-entreprise (`templates/micro-entreprise/`, T41) | 25 € | 14,90 € | les vendeurs Etsy eux-mêmes sont souvent micro-entrepreneurs ; niche française |

Prix : l'écart avec Gumroad est assumé (Etsy = kit imprimable + version web offerte, marché plus bas). Pas de faux
prix barré : en France, une réduction doit se référer au prix le plus bas pratiqué dans les 30 jours précédents.
Une remise de lancement (−20 %) via l'outil « Soldes » d'Etsy n'est possible qu'après 30 jours au prix plein.
T41 contient des règles datées (cotisations) : la fiche dit « à jour 2026 » et le PDF reste un registre, sans taux.

### Fiches prêtes (titre ≤ 140 caractères, 13 tags ≤ 20 caractères, vérifiés)

**1. Mon Budget**
- Titre : *Planner budget mensuel en français, kit imprimable PDF A4 + application web offerte, suivi des dépenses et épargne, budget familial*
- Tags : budget mensuel · planner budget · budget français · gestion budget · suivi des dépenses · budget familial ·
  budget 2027 · tableau budget · épargne mensuelle · budget 50 30 20 · finances perso · budget imprimable ·
  application budget

**2. Papiers du foyer**
- Titre : *Classeur des papiers du foyer, kit imprimable PDF A4 : où est quoi, durées de conservation, checklist administrative + appli offerte*
- Tags : papiers maison · classement papiers · organisation admin · dossier familial · durée conservation ·
  papiers importants · classeur imprimable · organiser maison · documents foyer · checklist papiers ·
  kit administratif · classeur admin · rangement papiers

**3. Planning de révision**
- Titre : *Planning de révision étudiant en français, PDF imprimable A4 bac, brevet, concours, examens + application web de planning offerte*
- Tags : planning révision · planner étudiant · révision bac · organisation études · planning examens ·
  fiches de révision · agenda étudiant · révision brevet · planner révision · concours révision · emploi du temps ·
  méthode de travail · cadeau étudiant

**4. Repas de la semaine**
- Titre : *Menu de la semaine et liste de courses, planner repas imprimable PDF A4 en français, organisation famille + application web offerte*
- Tags : menu de la semaine · planning repas · liste de courses · meal planner · menu semaine · planner cuisine ·
  organisation repas · menus famille · batch cooking · liste courses · planning menus · repas imprimable ·
  budget courses

**5. Micro-entreprise**
- Titre : *Livre des recettes et registre des achats micro-entreprise, tableau imprimable PDF A4 en français + application web offerte*
- Tags : micro entreprise · livre des recettes · registre achats · comptabilité micro · auto entrepreneur ·
  chiffre d affaires · déclaration urssaf · tableau comptable · compta freelance · gestion entreprise ·
  suivi factures · registre recettes · tableau de bord pro

Catégorie : Papeterie et fêtes › Papeterie › Agendas et planificateurs (ou l'équivalent proposé par Etsy pour les
imprimables). Attribut : téléchargement numérique.

### Visuels (par fiche)

1. Couverture : le PDF à plat sur fond papier, titre en grand, mention « + version web offerte » ;
2. Grand chiffre ou bénéfice (ex. « Où passe votre argent, en 10 min par mois ») ;
3. 3 à 4 pages du PDF imprimé (vues réelles, pas de maquette générée par IA) ;
4. La version web sur téléphone (captures réelles du mode démo, données fictives) ;
5. « Ce que vous recevez » : nombre de pages, formats A4, page d'activation ;
6. Mode d'emploi en 3 étapes ;
7. Vidéo de 5 à 15 s (moteur `docs/videos/`, sans voix, musique QME).

Aucune marque tierce, aucun nom réel, données de démo uniquement (règles de `docs/templates/IDEES.md`).

---

## 5. Plan de test sur 30 jours

| Jour | Action |
|---|---|
| J−7 à J0 | Ouverture de la boutique par Quentin (identité, IBAN, carte, statut professionnel, boutique en euros) ; relevé des ventes des boutiques concurrentes (§ 2) ; 5 PDF et 5 jeux de visuels produits ; page d'activation en ligne |
| J0 | **5 fiches** publiées (≈ 1 € de frais de mise en vente) ; Offsite Ads laissées actives par défaut ou coupées selon la règle officielle (à vérifier : coupables sous 10 000 $ de ventes) |
| J0–J14 | **Sans Etsy Ads** : mesure du trafic naturel |
| J15–J30 | Etsy Ads **1 € par jour sur les 2 fiches qui ont le plus de vues** : 30 € au plus sur la période |
| J30 | Bilan et décision |

**Budget total maximum** : ≈ 1 € de mise en vente + 30 € de publicité + frais par vente. Aucune autre dépense.

**Indicateurs** (tableau de bord « Statistiques » d'Etsy, relevé une fois par semaine) : impressions (visites dans
les résultats), vues des fiches, favoris, ventes, taux de conversion (ventes / vues), coût publicitaire par vente,
activations réelles sur la page d'activation, demandes de remboursement.

**Seuils de décision à J30** (règles de décision QME, pas des moyennes Etsy) :

| Résultat | Décision |
|---|---|
| ≥ 5 ventes au total | **Continuer** : passer à 10–15 fiches, tester les prix |
| 1 à 4 ventes | Prolonger 30 jours sur les fiches qui vendent ; refaire titres et premières images des autres |
| 0 vente et < 300 vues au total | **Arrêter** : Etsy ne montre pas les fiches, la publicité n'y changera rien à ce budget |
| 0 vente et ≥ 300 vues | Problème d'offre (prix, visuels) : une seule itération de 15 jours (prix 7,90 €, nouvelles couvertures), puis arrêt si toujours 0 |
| Avertissement Etsy sur une fiche (service, logiciel, contournement) | **Arrêt immédiat** de la fiche, lecture du motif, décision de Quentin avant toute autre publication |

---

## 6. Conséquences pour le dépôt

### Ce qui existe déjà

- Codes d'accès **sans Gumroad** : `npm run code -- <PRODUIT> 1` (`outils/templates/generer-code.mjs`), codes signés
  par `TEMPLATES_SECRET`, non stockés, révocables par leur identifiant (`TEMPLATES_CODES_REVOQUES`), registre
  `docs/templates/codes-gratuits.md`. Un acheteur Etsy peut donc ouvrir un template sans aucun changement de
  l'application.
- Les templates ont un mode démo (captures pour les visuels) et le moteur vidéo `docs/videos/`.

### Ce qu'Etsy impose

Un fichier Etsy « tout fait » est **le même pour tous les acheteurs** : un code écrit dans le PDF serait partagé.
Deux voies :

| Voie | Fonctionnement | Développement | Limite |
|---|---|---|---|
| **A. Manuelle (pour le test)** | Fiche « fichier livré après l'achat » ; à chaque commande, un code unique est généré et livré via Etsy (fichier PDF personnalisé ou message Etsy) | aucun ; un petit script qui produit le PDF d'accès personnalisé à partir du code | intervention à chaque vente, délai de livraison ; acceptable à moins de 2–3 ventes par jour |
| **B. Automatique** | PDF identique pour tous ; la page `/etsy/` demande le **numéro de commande Etsy** ; une fonction Netlify vérifie la commande via l'API Etsy (Open API v3, accès du propriétaire de la boutique), contrôle le produit acheté, refuse un numéro déjà utilisé, puis délivre le code | fonction `netlify/functions/etsy.mjs`, page `etsy/index.html` (sans prix ni lien Gumroad), stockage des commandes utilisées (Netlify Blobs), clé d'application Etsy (à demander, validation par Etsy) | délai d'approbation de l'application Etsy ; les données d'acheteur obtenues par l'API ne servent qu'à la livraison, jamais à du marketing |

Recommandation : **voie A pendant le test**, voie B seulement si le seuil « continuer » est atteint.

### À développer pour le test (voie A)

1. 5 PDF imprimables à la charte « Papier » (source HTML + export, dans `templates/<slug>/imprimable/` ou
   `docs/etsy/`) ; pas de lien vers le catalogue ni vers Gumroad dans le PDF.
2. Page `etsy/` (ou `activer/`) : saisie du code, redirection vers le template ; aucun prix, aucun catalogue, pas
   d'en-tête de navigation vers la boutique.
3. Script `outils/etsy/acces.mjs` : génère le code (`generer-code.mjs`) et le PDF d'accès personnalisé, ajoute la
   ligne au registre.
4. Registre : section « Etsy » dans `docs/templates/codes-gratuits.md` (date, n° de commande Etsy, produit, code,
   identifiant de révocation, statut). Révocation en cas de remboursement Etsy.
5. Nexora : les ventes Etsy n'apparaissent pas dans `get_qme_dashboard` (Gumroad seulement) ; relevé hebdomadaire
   manuel dans le fichier d'état, ou lecteur Etsy à ajouter si le test continue.

### Gumroad et licences

- **Gumroad n'est pas modifié** : fiches, prix et clés restent tels quels. Etsy est un canal à part.
- Les codes Etsy relèvent du **sous-master Licences** (Master Production), comme les codes gratuits ; la boutique et les
  fiches Etsy n'ont pas encore de référent : à désigner par le GOD (l'agent Gumroad est le candidat naturel).
- Les règles CLAUDE.md valent pour Etsy : mail d'information à l'adresse d'inscription (ici, pas d'adresse : la
  messagerie Etsy seulement), aucune donnée d'acheteur réutilisée.

---

## 7. Recommandation

**Oui, à conditions — un test limité, pas un nouveau canal principal.**

1. **Vendre un kit imprimable PDF avec la version web offerte en bonus**, jamais « une clé de licence » ou « un accès
   à une application » : c'est la seule forme compatible avec la règle « services interdits » et l'interdiction
   rapportée des accès logiciels.
2. **Page d'activation sans prix ni lien Gumroad**, pour ne pas tomber sous le contournement des frais.
3. **5 fiches, 30 jours, 30 € de publicité au plus**, livraison manuelle des codes ; arrêt à J30 si moins de 300 vues
   et aucune vente.
4. **Avant l'ouverture**, relire sur le compte vendeur les pages officielles non lues ici (Services, Prohibited
   items, Fees, Seller Policy) et relever les ventes des boutiques concurrentes.

Attentes réalistes : le marché francophone d'Etsy vend surtout entre 2 et 8 €. À 9,90–14,90 €, il reste 7,90 à
12,40 € par vente sans Offsite Ads. Etsy apporte du trafic que QME n'a pas, mais pas de garantie de ventes ; le test
coûte peu (≈ 31 € et 3 à 5 jours de production) et répond à la question en un mois.

Actions qui reviennent à Quentin : ouverture de la boutique (identité, IBAN, statut professionnel, SIRET « en cours
d'attribution » à vérifier comme acceptable), validation des 5 fiches et des prix, feu vert pour le budget publicitaire.
