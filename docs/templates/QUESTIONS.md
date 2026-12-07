# Questions en attente pour Quentin

Fichier unique, tenu à jour par les sessions Claude (décision de Quentin du 14/11/2026 : « garde tes
questions pour plus tard, centralise-les »). Les sessions continuent sans attendre : chaque point ci-dessous
a une valeur par défaut déjà appliquée, sauf ceux marqués **bloquant**. Quand tu tranches, écris ta réponse
sous la question (ou dis-la à une session) : elle l'applique et déplace le point dans « Tranché ».

Ordre : bloquant d'abord, puis Gumroad, puis par lot. Dernière mise à jour : 14/11/2026 (lot 9 complété).

## Bloquant

- **Décisions de Quentin du 25/11/2026 (agent Gumroad)** : les trois points ci-dessous sont tranchés : **T84 Remboursements
  santé, T19 Suivi du bébé et T55 Gestion de classe sont vendus tels quels**, avec le consentement explicite déjà codé
  (T84, T19, comme Nutrition) et les avertissements actuels (T55 : prénom + initiale, rappel RGPD). À faire à la mise en
  vente : paragraphe propre à chaque template dans `/confidentialite/` (celui de T19 est proposé dans
  `communication/bebe/integration.md`), test `bebe.test.mjs` à adapter (il exige encore le bandeau « Bientôt en vente »),
  publications IG-80, IG-90, LI-125 et LI-135 libérées (à signaler à l'agent contenu).
- **T55 Gestion de classe : RGPD des données d'élèves mineurs** hébergées en ligne par QME. À trancher avant
  toute vente et avant de publier LI-125 et IG-80. Options : `docs/templates/fiches/gestion-classe.md`. Déjà
  en place : prénom + initiale ou pseudonyme, aucun champ sensible, avertissements, effacement en fin d'année.
- **T19 Suivi du bébé : vendre un outil qui héberge en ligne des données de santé d'enfants ?** Consentement
  explicite demandé avant tout enregistrement ; certification HDS non vérifiée ; paragraphe pour
  `/confidentialite/` proposé dans `docs/templates/communication/bebe/integration.md`, non appliqué. IG-90 ne
  passe pas en « Programmé » avant ta décision. LI-135 (10/03) est déjà « Programmé » avec la remarque « pas encore en
  vente » : à décaler ou annuler si la réponse est non.
- **Lot 2 (T26, T38, T43, T46) : fiches Gumroad à mettre en ligne avant le 22/01/2027.** IG-67 à IG-70 sont
  « Programmé » depuis le 14/11 (« Publie ») : Instinct les publiera les 22, 24, 26 et 28/01 à 18:30, même si
  la fiche n'est pas en ligne (la remarque de la colonne M n'est pas garantie lue). Sans fiche à ces dates :
  repasser la ligne en « Prêt » ou la décaler. Même condition pour LI-112 à LI-115 (21, 23, 25, 27/01).
  Entrées prêtes dans `docs/templates/communication/gumroad-a-creer.json`.
- **T84 Remboursements santé : données de santé d'adultes hébergées en ligne par QME** (soins, montants,
  remboursements). Même question que T19 : à trancher avant toute vente. Par défaut : en « Mise en vente
  prochaine », pas de fiche Gumroad créée avant ta décision.

## Gumroad (à faire dans l'éditeur, aucun outil ne le permet)

- **Décisions attendues de Quentin (07/12/2026, agent Gumroad)** : (1) brouillon Gumroad « Pilote de projets » (59 € puis 79 €, permalien `pilote-de-projets`) créé hors registre, sans template dans le dépôt : à garder, supprimer ou rattacher à un template ; (2) fiche « Aménagement de Van · QME × Le Van à la Française » (29 €) : accord pour la créer en brouillon.
- **Clés de licence à activer (27/11/2026)** : aucune (packs PNS, PFA et PAR activés et en vente le 27/11). Ces 3 packs et le Pack Associations n'ont pas de couverture.
- Couverture en double à supprimer : Générateur de devis, Trésorerie prévisionnelle, Organisateur d'événement (garder la
  nouvelle couverture « evenementiel » ajoutée le 24/11, supprimer l'ancienne couverture mariage),
  Circuit de visa (garder la couverture Pastel).
- Tags remplacés par Gumroad par une version accentuée : « qualité » (non-conformités), « gestión » et
  « indépendant » (trésorerie), « rétroplanning » (mariage). À corriger à la main si ça te gêne.
- T14 abonnements : tag « finances-personnelles » trop long, remplacé par « finances-perso ». OK ?
- ~~Fiches de packs : versions « Pack » et « Pack évolutif »~~ : sans objet, option supprimée le 23/11/2026.
- T68 Secret Santa : brouillon prévu gratuit à prix libre (0 € minimum, aucun montant suggéré). Un montant
  suggéré ?

## Noms, prix, permaliens et catégories Gumroad (valeurs proposées, appliquées par défaut)

| Template | Prix | Permalien / catégorie |
|---|---|---|
| T48 Suivi des congés et absences | 19 € | `suivi-conges-absences`, management-and-leadership |
| T62 Stocks et inventaire | 25 € | — |
| T64 Location saisonnière | 25 € | — |
| T66 Simulateur leasing ou achat | 12 € | — |
| T06 Repas de la semaine | 13 € | food-and-cooking |
| T07 Carnet de musculation | 19 € | fitness-and-health |
| T10 Carnet de voiture | 13 € | personal-finance |
| T27 Gestion locative | 20 € | personal-finance |
| T33 Pilotage d'une journée de bascule | 29 € | `pilotage-bascule`, management-and-leadership (à vérifier) |
| T55 Gestion de classe | 25 € | `gestion-classe`, education (catégorie à vérifier) |
| T56 Emploi du temps d'établissement | 45 € | `emploi-du-temps-etablissement`, education ou business-and-money (à vérifier) |
| T60 Pilotage de parcs multi-sites | 49 € | `pilotage-parcs-multi-sites`, catégorie à choisir |
| T09 Garde-manger | 12 € | `garde-manger-dates-peremption`, food-and-cooking (à vérifier) |
| T17 Suivi de lecture | 12 € | `suivi-lecture`, self-improvement ou writing-and-publishing (à vérifier) |
| T20 Animal de compagnie | 12 € | `suivi-animal-compagnie`, self-improvement (à vérifier) |
| T44 Suivi de TVA | 19 € | `suivi-tva`, business-and-money |
| T49 Matrice compétences et formations | 25 € | `matrice-competences-formations`, business-and-money/management-and-leadership |
| T59 Progression pédagogique | 15 € | `progression-pedagogique`, education |
| T18 Calendrier du potager | 13 € | `calendrier-potager`, self-improvement/productivity (à vérifier) |
| T19 Suivi du bébé | 13 € | `suivi-bebe`, fitness-and-health (à vérifier) |
| T73 Suivi du temps passé et rentabilité | 19 € | `suivi-temps-rentabilite` |
| T74 Propositions commerciales | 19 € | `propositions-commerciales` |
| T75 Calendrier éditorial | 15 € | `calendrier-editorial` |
| T76 Suivi des appels d'offres | 15 € | `suivi-appels-offres` |
| T77 Registre du DOE | 29 € | `registre-doe` |
| T78 Conformité des sous-traitants | 29 € | `conformite-sous-traitants` |
| T79 Entretiens annuels et professionnels | 19 € | `entretiens-annuels-professionnels` |
| T80 Document unique (DUERP) | 29 € | `document-unique-evaluation-risques` |
| T81 Contrats fournisseurs | 25 € | `contrats-fournisseurs` |
| T82 Demandes d'achat | 19 € | `demandes-achat-fournitures` |
| T83 Papiers du foyer | 15 € | `papiers-du-foyer` |
| T84 Remboursements santé | 12 € | `remboursements-sante` |
| T85 Capacité d'emprunt | 15 € | `capacite-emprunt-comparateur-prets` |
| T86 Cadeaux et remerciements | 12 € | `cadeaux-remerciements` |
| T87 Revue hebdomadaire | 12 € | `revue-hebdomadaire` |
| T88 Notes et moyennes | 12 € | `notes-moyennes` |
| T89 Candidatures études | 12 € | `candidatures-etudes-stages-alternance` |
| T90 Planning de mémoire | 15 € | `planning-memoire` |
| T91 Subventions | 25 € | `subventions-association` |
| T92 Bénévoles | 19 € | `benevoles-planning-creneaux` |
| T93 Assemblée générale | 19 € | `assemblee-generale-association` |
| T94 État des lieux | 19 € | `etat-des-lieux` |
| T95 Investissement locatif | 15 € | `rentabilite-investissement-locatif` |
| T96 Copropriété | 15 € | `copropriete` |
| T97 Course à pied | 15 € | `course-a-pied`, fitness-and-health (à confirmer) |
| T54 Séminaire / offsite | 35 € | `seminaire-offsite`, business-and-money (à vérifier) |
| T58 Banque de questions et quiz | 19 € | `banque-questions-quiz`, education (à vérifier) |

- **Prix des templates à clé partagée (T50 Salles, T82 Achats, T92 Bénévoles)** : une clé utilisée par
  plusieurs personnes d'une même structure. Par défaut : prix unitaire du tableau, sans majoration ; le
  vendre plus cher ou par nombre d'utilisateurs ?

## Plannings LinkedIn et Instagram

- IG-62 (T14 abonnements, lun. 21/12 18:30) tombe sur le même créneau que IG-48 (« À préparer ») : lequel
  décaler ?
- LI-107 (T14, 20/12) et LI-108 (T08, 13/01), IG-62 et IG-63 : produits en vente, la remarque « ne publier
  que si la fiche Gumroad est en ligne » peut être levée (lien d'achat en premier commentaire). LI-109 et
  IG-64 (T11 entretien, hors de ton choix du 13/11) et LI-110 et IG-65 (T12 dettes) : pas encore sur Gumroad,
  remarque maintenue.
- Lignes Instagram en « Prêt » à relire avant de les passer en « Programmé » : IG-63 (vue 5 « bientôt en
  vente » à refaire), IG-71 à IG-92. Instinct risque d'annoncer des produits pas encore achetables : elles
  restent en « Prêt » tant que tu ne dis rien.
- Publications qui tombent un samedi ou un dimanche : LI-113 (sam. 23/01, maintenue), LI-119 (dim. 07/02),
  LI-122 (sam. 13/02), LI-124 (sam. 30/01), LI-127 (T60, dim. 21/02), LI-130 (T20, sam. 27/02). Décaler ?
- Images à refaire : T60 carrousel vue 1 (« trente équipements », la démo en a 29) ; T44 couverture et vue 3
  (ancien libellé « Prochaine échéance »).
- Hashtags hors du kit (T27, T56, T60, T64, lot 7, lot 8, lot 9, T54, T58) : les garder ? Texte LinkedIn de T58
  long (~1 600 caractères).
- LI-136 (T54, 12/03) et LI-137 (T58, 14/03) placés après LI-135 ; un créneau plus tôt existait (31/01,
  après LI-124) mais aurait aligné trois templates d'affilée. OK ?
- Lot 9 : LI-132 à LI-135 en « Programmé » (04, 06, 08 et 10/03) alors que les quatre templates ne sont pas en vente ;
  la remarque demande de vérifier le lien d'achat avant publication. Les laisser en « Programmé » ?
- T27 : accroche LinkedIn « beaucoup de propriétaires oublient » non chiffrée : l'adoucir ?

## Classement dans le catalogue

- Prix minimum 12 € (règle du 13/11) : la valeur du pack Flotte passe de 109 € à 111 € (T66 à 12 €), son
  prix reste 69 €. OK ?
- T62 Stocks sous « Indépendants » (public : commerces, artisans) ; T44 TVA sous « Indépendants » ;
  T09, T17, T20 sous « Organisation et études » ; T60 sous « Équipements et véhicules » ; T59, T54 et T58 sous
  « Associations, formation et événements » ; T49 sous « Organisation et réunions » ; T18 sous « Organisation et
  études » ; T19 sous « Santé et forme ». OK ou nouveaux thèmes ?
- Packs : T49 et T18 ne sont rattachés à aucun pack (T49 irait dans « Petite entreprise », T18 dans « Propriétaire »
  ou « Famille »). Les ajouter ?

## Par template : périmètre et choix appliqués par défaut

- **T08 Habitudes** : sources des réglages types (eau, sport, sommeil) marquées « à vérifier » ; habitudes de
  santé (médicaments) hébergées en ligne avec un simple rappel « pas un avis médical » : même question RGPD
  que T19, en moins sensible (l'acheteur saisit ses propres données). OK ?
- **T11 Entretien** : trois règles non revérifiées sur source primaire (vidange de l'assainissement
  individuel, contrôle du SPANC, débroussaillement), affichées « à vérifier » et modifiables.
- **T12 Dettes** : points conseil budget annoncés en refonte (labels 2027-2029), à revérifier chaque année ;
  calcul d'intérêts mensuel simple (taux annuel ÷ 12), expliqué dans l'outil.
- **T14 Abonnements** : repères juridiques de résiliation (L215-1, L224-28, loi Hamon, résiliation en ligne
  depuis le 01/06/2023) rédigés de mémoire, affichés « à vérifier ».
- **T48 Congés** : Code du travail relu seulement sur code.travail.gouv.fr (Légifrance en 404) ; règles non
  vérifiées (équivalence en jours ouvrés 2,0833/mois et 25 max, maladie 1,6667 et 20 ; samedi en jours
  ouvrables ; événement familial = travail effectif ; prorata calendaire au lieu de L3141-4) ; pas de report de
  15 mois après maladie ni rétroactivité 2009 ; fractionnement saisi à la main ; un seul gestionnaire, demande
  en attente comptée dans les chevauchements, seuil d'absents par équipe, solde négatif possible.
- **T62 Stocks** : obligation d'inventaire annuel (L123-12 C. com.) marquée « à vérifier ».
- **T64 Location saisonnière** : exonération de taxe de séjour des mineurs (source secondaire) ; collecte par
  les plateformes non vérifiée.
- **T66 Leasing** : hypothèses par défaut sans source (décote 20 % puis 12 %/an, entretien 500 €/an,
  assurance 60 €/mois) ; seuil calculé en km/an seulement.
- **T06 Repas** : 100 recettes rédigées par QME, non testées en cuisine ; 14 allergènes non revérifiés sur
  EUR-Lex.
- **T07 Musculation** : garder « WOD » ? Formules Epley, Brzycki et échelle RPE non vérifiées sur source
  primaire.
- **T10 Voiture** : délai d'une contre-visite défavorable non vérifié (service-public F2878) ; intervalles
  d'entretien indicatifs sans source.
- **T27 Gestion locative** : articles autres que l'art. 21 de la loi de 1989, liste des charges récupérables
  et gel des loyers des logements E à vérifier.
- **T33 Bascule** : 5 séquences types fictives et libellé « point d'arrêt » ; accès unique partagé sans rôles ;
  impression non vérifiée en aperçu PDF ; bouton « Je suis intéressé(e) » non cliqué en test.
- **T55 Gestion de classe** : D122-1 et D122-3 du Code de l'éducation lus en résumé (à relire mot pour mot) ;
  Éduscol (403) et cnil.fr non consultés ; moyenne annuelle = moyenne des périodes, chacune pesant autant ;
  bonus compté seulement s'il fait monter la moyenne ; bilan d'une compétence = moyenne des positionnements de
  la période, arrondie (,5 vers le haut) ; classes dans l'ordre de création ; page `/confidentialite/` à
  compléter selon ta décision RGPD.
- **T56 Emploi du temps** : placement manuel ; demi-groupes non rattachés à leur classe ; une séance = un
  groupe ; accès unique ; ~200 séances par semaine sur un an ; L3133-1 non relu (fériés repris du template
  congés) ; alternance A/B qui saute les semaines entièrement fermées ; « réalisé » = séance terminée, sans
  émargement ; chaque séance au-delà du volume ou du quota signalée ; nom de l'organisme fictif de la démo
  (« Centre de formation des Tilleuls ») non comparé aux organismes réels ; impression papier et Safari réels
  non testés.
- **T60 Parcs multi-sites** : pas de périodicités réglementaires, de pièces jointes ni de bons
  d'intervention ; accès unique ; démo avec de vraies villes (Rennes, Lille, Lyon) : garder ? « Modèle
  tableur » traité par import et export CSV avec deux modèles vides, pas de fichier tableur séparé : suffisant ?
  Ouverture des CSV dans Excel ou LibreOffice non testée.
- **T09 Garde-manger** : deux durées seulement (Anses), DGCCRF inaccessible ; DLC non suivie au congélateur ;
  gaspillage en nombre de produits ; « Restes : 2 jours » dans la démo présenté comme le choix du foyer fictif.
- **T17 Lecture** : rythme sur 14 jours ; objectif réparti uniformément sur l'année ; livres audio hors objectif
  en pages ; livre noté lu sans sessions compté à sa date de fin ; périmètre V1 sans relecture, séries de livres,
  prêt ni import ; titres et auteurs fictifs de la démo non vérifiés contre de vrais livres.
- **T20 Animal** : pas de calendrier vaccinal intégré, traitements en texte libre ; un seul accès par foyer.
- **T44 TVA** : **tranché le 17/11/2026** (recherche sur les pages officielles demandée par Quentin, voir
  `communication/tva/verification-2026-11-17.md`). Confirmés : acomptes de 55 % (juillet) et 40 % (décembre), dispense
  sous 1 000 €, CA12 au 2e jour ouvré après le 1er mai ou dans les 3 mois de la clôture, suppression du réel simplifié
  au 01/01/2027 (dernière CA12 le 4 mai 2027), trimestriel 2027 selon le chiffre d'affaires (1 000 000 € / 1 100 000 €,
  CGI art. 287 version 2027). Corrigé dans l'application : acomptes en juillet et décembre aussi pour un exercice décalé
  (ils tombaient au 7e et au 12e mois), règle 2027 du trimestriel. Restent « à vérifier » et réglables : jour limite des
  acomptes et des CA3 (propre à chaque entreprise), report des week-ends et jours fériés. Pas de modèle tableur en plus.
- **T49 Compétences** : référentiel CNIL RH non vérifié ; choix de calcul dans `IDEES.md` (bloc du lot 9).
  Application web au lieu du « tableur seul » du backlog (modèle tableur non fait : en faire un ?) ; référentiel de
  44 compétences, 9 postes et choix des 8 compétences critiques à relire ; seuil de couverture à 2 personnes et
  réévaluation à 12 mois par défaut ; formations sans date hors budget ; une clé partagée entre managers, sans
  droits par personne ; nom de l'entreprise de la démo « Ateliers Brunet (fictif) » : homonymie avec une vraie
  entreprise non vérifiée, le garder ?
- **T59 Progression** : prévu posé à la suite sans réserve ; séquence terminée = durée prévue ; retard en
  séances avec la durée moyenne d'un créneau ; A/B saute les semaines sans cours ; lundi de Pentecôte sans
  cours ; un utilisateur par clé ; Bloom et L3133-1 non vérifiés sur source primaire.
- **T18 Potager** : aucune date de semis ni association intégrée (licence de la source DRAAF contradictoire) ;
  60 légumes avec leur famille ; dates saisies par l'utilisateur. Risque commercial de ce choix (promesse « vos
  dates ») : l'accepter, ou chercher une source sous licence ouverte (API data.gouv.fr non interrogée) ? Rotation
  par défaut sur 1 an (réglable de 1 à 5) ; familles botaniques à relire (mâche en Caprifoliacées ; blette,
  betterave et épinard en Amaranthacées, selon APG IV) ; associations de la démo (tomate et basilic, oignon et
  fève) présentées comme les notes du jardinier fictif.
- **T19 Bébé** : courbes de croissance non intégrées (licence OMS non commerciale, AFPA–Inserm sans licence
  trouvée) ; seules les mesures saisies sont tracées. Demander une autorisation à l'OMS ou aux auteurs
  AFPA–Inserm (contact Inserm : courbesdecroissance.cress@inserm.fr, non sollicité) ? Numéros d'urgence 15 et 112
  dans l'avertissement : OK ? Fusion des saisies de deux appareils : la dernière modification gagne, élément par
  élément : OK ?

- **T26 Notes de frais** : majoration de 20 % des véhicules électriques appliquée aux deux-roues non
  confirmée ; barème des trajets 2026 publié au printemps 2027 (l'application utilise celui de 2025 et le
  dit) ; pages impots.gouv.fr et BOFiP non lues (source : service-public.fr A14686 du 09/04/2026).
- **T38 Appel découverte** : durée de conservation CNIL des prospects (3 ans) à confirmer ; règle du score
  de qualification (sur 8, « qualifié » dès 6 avec besoin « oui ») choisie par QME.
- **T43 Impayés** : taux de l'intérêt légal 2026 tiré d'une source secondaire (à confirmer au JORF) ; base
  365 jours et pénalités sur le TTC à vérifier ; taux BCE à mettre à jour au 01/01/2027 (2,65 % annoncé).
- **T46 Onboarding** : articles R4624-10 et L1221-13 du Code du travail non relus sur Légifrance ; 89 tâches
  types rédigées par QME.

- **Sources juridiques à relire sur source primaire (T77, T78, T79, T80, T83, T85)** : DOE (pièces par lot),
  attestations de vigilance (périodicité de 6 mois), entretien professionnel (tous les 2 ans, bilan à 6 ans),
  DUERP (obligation, mise à jour, conservation), durées de conservation des papiers, taux d'endettement
  (35 % HCSF). Par défaut : règles citées avec leur source secondaire datée (service-public, INRS…) ou
  marquées « à vérifier » ; Légifrance non relu.
- **T89 Candidatures études : utilisateurs mineurs (lycéens)**. Par défaut : aucune donnée sensible demandée,
  avertissement d'usage ; même question de principe que T55.
- **T86 Cadeaux, T92 Bénévoles : données de tiers** (noms, adresses, disponibilités). Par défaut :
  avertissement RGPD et effacement possible ; rien de plus.
- **T97 Course à pied** :
  - allures (footing, seuil, sortie longue…) = repères QME présentés comme tels, seule la formule de Riegel
    est sourcée ;
  - la démo propose d'alléger une semaine déjà allégée (l'utilisateur garde le choix) : OK ?
  - LinkedIn ouvre sur « Autour de moi » sans dire que tu cours ;
  - 3 hashtags génériques seulement (pas de jeu « Sport » dans le kit).
- **T54 Séminaire** : rattaché à aucun pack (Moyens généraux ou Associations et clubs possibles) ; « sans porc »
  gardé, « sans gluten » via la case allergie ; « en attente » comptés mais jamais placés automatiquement ;
  répartition par service sans critère de genre ; tous présents sur toute la durée ; pas d'accès participant,
  ni rétroplanning ni badges ; définition CNIL des données sensibles non relue.
- **T58 Quiz** : QCM multiple en tout ou rien, blanc compté faux, note au demi-point ; seuils 85 % / 35 %
  (5 réponses minimum, distracteur signalé dès 15 %) ; passation sur l'appareil du formateur seulement (pas de
  compte apprenant), un utilisateur par clé ; 30 questions de démo rédigées pour QME ;
  conservation 12 mois par défaut ; textes RGPD non vérifiés sur source primaire ; argument du pack
  Enseignant remplacé par « Questions, quiz et corrections dans le même pack ».

## Non vérifié (lot 7 : T09, T17, T20, T44)

- Safari réel (émulation Chromium seulement) et impression papier réelle.
- Publications LI-128 à LI-131 déjà en « Programmé » alors que les fiches Gumroad n'existent pas : elles
  portent la remarque « ne publier que si la fiche Gumroad est en ligne, sinon décaler ».

## Prospects

- Organismes marqués « à vérifier » dans les `prospects.md` des lots 2 à 9 (lot 2 : AGA/OMGA, CAE et
  portage pour T26).
- T97 Course à pied : FFA, FFSE, UFOLEP, FSGT, intérêt et interlocuteur à vérifier. Idem pour les
  `prospects.md` de T73 à T96.
- Organismes marqués « à vérifier » dans les `prospects.md` de T08, T11, T12 et T14.
- Organismes marqués « à vérifier » dans les `prospects.md` des lots 3 à 9.

## Tranché

- 14/11 : images du lot 5 déposées dans Drive (LI-124, LI-125, IG-79, IG-80) ; IG-79 et IG-80 passées en
  « Prêt », à relire avant « Programmé » (IG-80 seulement après la décision RGPD de T55).

- 14/11 : IG-67 à IG-70 (lot 2) passés en « Programmé » (« Publie »).
- 14/11 : noms et prix du lot 2 (T26 15 €, T38 12 €, T43 19 €, T46 19 €), LI-113 maintenue, points « à
  vérifier » du lot 2 laissés en l'état (« ok pour tout »).
- 14/11 : packs créés sur Gumroad après les templates ; un pack n'est créé qu'une fois tous ses templates en
  vente ; une seule session gère la file Gumroad. Ordre de priorité : `communication/gumroad-priorite.md` (16/11).
- 14/11 : publication sans demander quand la clé de licence est active (`is_licensed`).
