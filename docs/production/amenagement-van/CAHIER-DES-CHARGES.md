# Aménagement de Van · cahier des charges (v1, 01/12/2026)

Produit lancé par Quentin le 01/12/2026, en partenariat avec Angélique Benoit (« Le van à la française »,
@le_van_a_la_francaise, fiche affiliation Nexora a-32). Dossier `docs/` : non publié (404).

- **Nom du produit** : « Aménagement de Van » (décision de Quentin du 01/12). Dans les mails à Angélique, Quentin écrit
  « Aménagement d'un Van » : à trancher à la séance de cadrage (question 1).
- **Origine** : visio du 30/11/2026 (compte rendu sur la réunion Nexora `mcp-30b00035-d369-4192-b12d-c3e50ef4388e`) et
  mail du 01/12 (Gmail `1a230ce68c87afbd`, fil `1a22bfe58f1935cd`) avec deux PDF : `calendrier_etapes_amenagement.pdf`
  (Gantt) et `checklist_etapes_amenagement.pdf`.
- **Base technique** : Pilote de travaux maison (T67, `templates/travaux/`, en vente 25 €), étendu à l'auto-construction
  d'un fourgon aménagé.
- **Procédure** : skill `.claude/skills/nouveau-template/`, charte Bauhaus adoucie variante D « Papier »
  (`docs/production/bauhaus-adouci.md`), ajout au compte administrateur de Quentin dès la mise en ligne.

## 0. Condition bloquante : droits d'Angélique

Ses deux PDF portent : « © 2024 Angélique BENOIT. Ce document […] ne peut être diffusé ou reproduit sans son
autorisation écrite ». Quentin lui demande cette autorisation par écrit (brouillon du 01/12).

- **Tant que l'accord écrit n'est pas reçu** : on peut développer la structure (modèle de données, écrans, budget,
  planning, page des sources) avec des étapes **rédigées par QME** ou génériques ; on **ne copie pas** ses libellés, son
  découpage exact ni ses liens vidéo dans le dépôt (le dépôt entier est publié par Netlify, sauf `docs/`).
- **Après l'accord** : ses étapes et ses liens vidéo peuvent devenir le modèle par défaut, avec la page « D'où viennent
  ces informations » (§ 3.8). L'accord (mail daté) est noté dans la Note Bible du projet Nexora et dans ce fichier.
- Les PDF restent dans Gmail (pièces jointes du message `1a230ce68c87afbd`) ; ne pas les ajouter au dépôt.

## 1. Public et besoin

- **Qui** : particuliers qui aménagent eux-mêmes un fourgon (van, utilitaire) en camping-car, seuls ou avec quelques
  artisans ; audience d'Angélique (YouTube, Instagram, Patreon).
- **Problème** : un chantier de plusieurs mois, des dizaines d'étapes dans un ordre contraint (on isole avant
  d'habiller, on teste l'étanchéité avant d'isoler…), un budget qui dérape, et une homologation VASP (Qualigaz ou Veritas,
  puis DREAL et carte grise) qui demande des pièces préparées dès le début.
- **Promesse** : savoir à chaque instant quoi faire ensuite, combien on a dépensé par rapport au prévu, et ce qui manque
  pour l'homologation.

## 2. Structure de la matière (d'après le Gantt, sans en reprendre le texte)

Dix grandes étapes, chacune découpée en sous-groupes puis en tâches cochables, avec parfois un lien vidéo et la mention
« En préparation » quand la vidéo n'existe pas encore :

1. Plans (2D, 3D, tests dans le véhicule, conformité VASP)
2. Mécanique
3. Nettoyage (cabine avant, arrière)
4. Découpes (galerie de toit, lanterneaux, baies, autres découpes, aérations)
5. Isolation
6. Menuiserie et habillage (cloison, structure, lit, parois, coins douche-WC, salon, cuisine, placards)
7. Électricité (panneaux solaires, coffre électrique, branchements)
8. Eau et gaz (chauffage et chauffe-eau, cuves eau propre et eau sale, caisson étanche)
9. Mise en service (tests électriques, gaz, eau)
10. Homologation VASP (préparation, Qualigaz/Veritas, DREAL : dossier RTI, pesées, carte grise)

Le Gantt place chaque tâche sur une échelle de 87 colonnes (jours de chantier) : c'est un **planning type**, que chacun
doit pouvoir décaler et réordonner (« sous réserve de pouvoir parfois les modifier en chronologie, suivant le projet de
la personne »).

## 3. Fonctions

### 3.1 Étapes et tâches (cœur)
- Arborescence étape > groupe > tâche, cochable ; avancement par étape et global.
- Modèle par défaut chargé à la création (cf. § 0), entièrement modifiable : ajouter, renommer, supprimer, **réordonner**
  (glisser ou flèches), masquer une étape qui ne concerne pas le projet (ex. pas de gaz, pas de galerie).
- Par tâche : statut (à faire, en cours, fait), réalisation **« je le fais moi-même »** ou **artisan** (avec le
  fonctionnement devis du Pilote de travaux), durée estimée, notes, photo ou lien, lien vidéo de référence.

### 3.2 Planning
- Gantt simple par jour ou semaine, calculé à partir d'une date de début et des durées, avec dépendances simples
  (une tâche après une autre) ; décalage automatique quand une tâche glisse.
- Vue « Cette semaine » : ce qui est prévu, ce qui est en retard.

### 3.3 Budget prévisionnel et réel (demande d'Angélique du 01/12)
- Reprendre `budgetPoste` / `budgetGlobal` du Pilote de travaux : **prévu, engagé, payé, reste**, mais **par étape** (et
  par tâche si utile) au lieu de par poste de travaux.
- Achats de fournitures (date, fournisseur, montant TTC, étape, justificatif) en plus des devis d'artisans ; provision
  pour imprévus.
- Écart prévu / réel par étape, graphique en barres comme le Pilote de travaux.

### 3.4 Lecture des prix d'une facture (à étudier, non promis)
- Demande d'Angélique : « un module de détection de prix suivant facture ». N'existe dans aucun template QME.
- Quentin veut l'étudier pour Aménagement de Van **et** pour le Planificateur de voyage (Road Trip).
- Livrable attendu de la session : une note de faisabilité (lecture locale dans le navigateur ou service tiers ;
  coût, fiabilité, RGPD, hors-ligne), avant tout développement. Repli simple : photo du justificatif rattachée à la
  dépense, montant saisi à la main.

### 3.5 Fiches méthode
- Fiches par thème (électricité, isolation, étanchéité, gaz…) à la place des fiches artisans du Pilote de travaux :
  matériel, étapes, points de vigilance, lien vidéo. Contenu rédigé par QME ou repris d'Angélique **après son accord**.
- Mention claire : information générale, pas un conseil technique ou réglementaire ; un professionnel reste nécessaire
  pour le gaz et l'électricité quand la réglementation l'exige.

### 3.6 Homologation VASP
- Liste des pièces à réunir au fil du chantier (photos avant/après découpes, certificats des lanterneaux, baies et
  panneaux, attestation gaz, pesées, dossier RTI), avec état « à obtenir / obtenu » et rappel au bon moment.
- Sources officielles datées (DREAL, ANTS, service-public.fr) vérifiées par la session avant la mise en vente.

### 3.7 Matériel et achats
- Liste de courses par étape (quantité, prix estimé, acheté oui/non) qui alimente le budget réel.

### 3.8 Page « D'où viennent ces informations »
- Promise à Angélique dans le mail du 01/12 : méthode d'Angélique Benoit, nom, compte (@le_van_a_la_francaise), liens
  vers ses vidéos. Texte exact validé par Quentin et par Angélique avant la mise en ligne.

### 3.9 Socle commun des templates
- Clé de licence, synchronisation, mode démo (données fictives d'un fourgon type), export et restauration d'une copie,
  guide « ? », vue téléphone, hors ligne (sw.js), compte admin de Quentin.

## 4. Hors périmètre (v1)
- Plans 2D/3D dessinés dans l'outil (on y attache des fichiers ou des liens).
- Calculs électriques ou de charges automatiques (dimensionnement batterie, répartition des masses) : éventuel v2.
- Marketplace, comparateur de prix en ligne.

## 5. Questions à poser à Quentin (séance de cadrage guidée)
1. Nom affiché : « Aménagement de Van » ou « Aménagement d'un Van » ?
2. Produit : nouveau template séparé, ou mode « van » du Pilote de travaux ? (incidence prix, licence, acheteurs T67)
3. Prix de vente visé, et accès offert à Angélique (code via l'agent Gumroad) ?
4. Contenu par défaut tant que l'accord d'Angélique n'est pas reçu : étapes génériques QME, ou on attend ?
5. Planning : granularité (jour ou semaine), dépendances simples suffisantes ?
6. Budget : par étape seulement, ou aussi par tâche ? Achats de fournitures avec justificatif photo ?
7. Lecture de facture : note de faisabilité seulement, ou prototype ?
8. Homologation : niveau de détail attendu (simple liste de pièces ou parcours guidé) ?
9. Démo personnalisée pour Angélique (`/demo/angelique-van`) au premier aperçu ?
10. Échéance souhaitée (avant ou après le giveaway de Noël) ?

## 6. Livraison et règles
- Branche `claude/prod-amenagement-van`, PR vers `main` **non fusionnée** sans feu vert de Quentin.
- Ligne dans `docs/templates/IDEES.md` (nouvel identifiant T, statut suivi) ; fiche Gumroad par l'agent Gumroad
  uniquement ; codes par l'agent Gumroad, registre `docs/templates/codes-gratuits.md`.
- Suivi Nexora : projet « Le van à la française-affiliation » (`224f8e5a-e159-422d-a8c5-927567c526dc`), tâche « Quentin :
  lancer le projet Aménagement de Van… » (`mcp-76da6c5d-1201-4c03-b1c2-54f6f953de5b`).
- Rien n'est envoyé à Angélique sans Quentin ; la relation avec elle reste à la sous-conversation d'affiliation
  (`session_0183EW51nnS4WjUqsixs71qM`), qui transmet ses retours.

## 7. Critères de recette (v1)
- Créer un projet à partir du modèle, réordonner deux étapes, en masquer une : planning et avancement recalculés.
- Saisir un budget prévu par étape, un devis artisan retenu, deux achats et un paiement : prévu, engagé, payé, reste et
  écarts justes (tests `outils/templates/*.test.mjs`).
- Cocher les pièces d'homologation ; voir ce qui manque.
- Page des sources présente ; démo sans erreur JS sur téléphone (390 px) et bureau ; aucune donnée d'Angélique dans le
  dépôt sans son accord écrit.
