# Étude produit : gestionnaire de projet premium tout-en-un (T103)

Demande de Quentin transmise par le GOD le 01/12/2026. Statut : `en cours` (développement lancé le 01/12/2026).

> **Décisions de Quentin du 01/12/2026 (via le GOD)** : T103 validé ; prix **79 €**, prix de lancement **59 €**,
> code de montée en gamme pour les acheteurs du Gantt (T02) ; **périmètre v1 complet** tel que proposé au § 4.3 ;
> cible principale **TPE et PME de 2 à 15 personnes** ; pack **« Chef de projet » à 113 €** créé avec le template ;
> nom de travail **« Gestionnaire de projets complet »** (modifiable par Quentin). Développement par lots (une PR non
> fusionnée par lot, démo en deploy-preview), rien sur Gumroad avant la mise en vente (agent Gumroad). Objectif :
> **mise en vente fin janvier 2027**.
Tout ce qui n'a pas été vérifié dans le dépôt ou par une source citée est marqué **à vérifier**.

## 0. En bref

- **Produit** : une application web QME (clé de licence Gumroad, données synchronisées, hors ligne, installable)
  qui gère **plusieurs projets** de bout en bout : tâches et sous-tâches, Gantt avec dépendances et chemin
  critique, Kanban, calendrier, équipe et charge, budget prévu / engagé / réel, jalons, risques, réunions et
  comptes rendus, tableau de bord. Générique, livré avec des modèles de projet prêts.
- **Pourquoi premium** : le plus gros template QME (le plus cher aujourd'hui : 49 €, T52) ; il remplace un
  abonnement de 10 à 30 $ par personne et par mois (§ 3) par un achat unique.
- **Prix proposé** : **79 €** (lancement 59 €), à décider. Remise de passage pour les acheteurs de T02 Gantt.
- **Risque principal** : cannibaliser T02 Gantt (45 €), T03 Tâches (19 €), T31 Compte rendu (15 €), T47
  Planning d'équipe (35 €). Parade : le premium est **multi-projet + budget + charge** ; les outils simples
  restent l'entrée de gamme (§ 6).
- **Limite honnête** : l'architecture actuelle synchronise **un document JSON par clé** (900 ko au plus, conflit
  traité en bloc, `409`). Une vraie collaboration à plusieurs (comptes, droits, modifications simultanées) n'existe
  pas ; la v1 propose un partage de la clé et un lien en lecture seule (§ 5.7).

## 1. État des lieux QME

Sources : `docs/templates/IDEES.md`, `outils/packs/donnees.mjs`, `templates/*/`, `netlify/lib/templates-acces.mjs`.
Taille de `app.js` relevée le 01/12/2026, indicateur grossier de la richesse fonctionnelle.

| Template (préfixe) | Prix | `app.js` | Ce qu'il fait bien | À reprendre | Redondance avec le premium | Risque de cannibalisation |
|---|---|---|---|---|---|---|
| T02 Planning Gantt rapide (GNT) | 45 € | 131 ko | Une ligne par tâche, liens, jours fériés calculés, chemin critique, marges, jalons à plage, planning de référence (retard), impression | **Moteur de planification** (CPM, calendrier ouvré, fériés, référence) : cœur du Gantt premium | Forte (Gantt) | **Élevé** : c'est le produit phare B2B |
| T03 Gestionnaire de tâches (TCH) | 19 € | 120 ko | Boîte de réception, triage, priorités, Kanban, matrice d'Eisenhower, sous-tâches, récurrence, focus du jour | Kanban, saisie rapide, sous-tâches, récurrence, vue « focus » | Moyenne (tâches) | Moyen : cible perso / individuelle |
| T31 Compte rendu → plan d'actions (CRA) | 15 € | 88 ko | Réunions, décisions, actions suivies d'une réunion à l'autre | Modèle réunion → ordre du jour → décisions → actions qui deviennent des tâches du projet | Forte (réunions) | Faible (petit prix) |
| T47 Planning d'équipe et staffing (EQP) | 35 € | 115 ko | Qui fait quoi cette semaine, charge, conflits | Calcul de charge par personne et par semaine, alerte de surcharge | Moyenne (ressources) | Moyen |
| T101 Organigramme (RGN) | 19 € | 125 ko | Personnes, postes, rattachements, vue éventail, lien en lecture seule | Fiches personnes, rattachements, **lien de partage en lecture seule** | Faible (équipe projet ≠ organigramme d'entreprise) | Faible |
| T23 Suivi de chantier par lot (CHT) | 40 € | 153 ko | Jalons, avenants, situations, journal, risques par lot | Registre des risques, journal de bord, budget par lot (marché / avenants) | Moyenne pour le BTP | Faible : vocabulaire BTP, reste dans le pack BTP |
| T34 Tableau de bord PME (TDB) | 39 € | 106 ko | Indicateurs du mois, objectifs, écarts | Cartes d'indicateurs, écarts à l'objectif | Faible (pilotage d'entreprise, pas de projet) | Faible |
| T51 Organisateur d'événement (EVT) | 39 € | 209 ko | Rétroplanning, budget, invités, jour J, modèles (mariage, séminaire…) | Rétroplanning relatif à une date, **modèles de départ**, budget prévu / réel | Moyenne pour l'événement | Moyen : le modèle « Événement » du premium doit rester plus simple (pas d'invités, pas de plan de table) |
| T64 Pilote de travaux maison (TRV) | 25 € | 100 ko | Devis comparés, budget, planning des artisans | Comparaison de devis, budget engagé | Faible (perso) | Faible |
| T73 Suivi du temps (TMP) | 19 € | 112 ko | Temps passé, rentabilité par mission | Saisie du temps passé par tâche (v2) | Faible | Faible |
| T50 Réservation de salles (SDR) | 19 € | — | Réservations sans conflit | Rien (hors sujet) | Nulle | Nulle |
| T33 Pilotage de bascule (BSC) | 29 € | — | Déroulé horaire, go / no-go | Rien en v1 | Nulle | Nulle |
| T65 Budget commun (BCM) / T05 Mon Budget | 15 € | — | Catégories, sous-catégories, Sankey (T05) | Diagramme de Sankey du budget (v2) | Faible | Nulle |

**Packs concernés** : Chef de projet BTP (PBT, 192 € : T02, T24, T32, T25, T31, T23, T77, T78), Petite entreprise
(PPE : T48, T26, T46, T42, T31, T34, T47, T79, T80, + RGN), Productivité perso (PPR : T03…).

**Ventes réelles par template** : non consultées pour économiser les appels ; à lire dans Gumroad (agent Gumroad)
avant de fixer le prix et la stratégie anti-cannibalisation (**à vérifier**).

**Conclusion** : QME possède déjà ~70 % des briques (moteur Gantt, Kanban, réunions, charge, risques, modèles,
lecture seule). Le premium est un **assemblage unifié** de ces briques autour d'un modèle de données « projet »
commun, plus ce qui manque partout : multi-projet, budget de projet prévu / engagé / réel, tableau de bord de
portefeuille.

## 2. Référence fonctionnelle : modules de Nexora Optim

Le dépôt nexora n'est pas accessible depuis cette session : description d'après la liste de Quentin seulement.
Règle d'`IDEES.md` : Nexora n'est jamais nommé dans le produit ; on reprend des **mécaniques**, pas un contenu.

| Module Nexora | Réalisable dans un template web autonome | Version |
|---|---|---|
| Projets, vue projet, arbre en éventail | Oui : arborescence portefeuille → projet → phase ; vue éventail reprise de RGN | v1 (liste), v2 (éventail) |
| Rail de vues | Oui : barre latérale Liste / Kanban / Gantt / Calendrier / Équipe / Budget / Réunions / Tableau de bord | v1 |
| Tâches et sous-tâches | Oui (TCH) | v1 |
| Gantt rapide | Oui (moteur GNT) | v1 |
| Planning rapide, semaine, loupe | Oui : vue semaine par personne (EQP), zoom jour / semaine / mois | v1 (semaine), v2 (loupe) |
| Calendrier | Oui, mois et semaine ; **pas de synchronisation d'agenda** (règle « aucun lien externe ») ; export `.ics` à faire valider par Quentin (**à décider**, l'export de fichier n'est pas une synchronisation) | v1 |
| Équipe et organigramme (fiches, rattachements, charge) | Oui : fiches ressources (personne, rôle, capacité, coût horaire), charge calculée ; organigramme simplifié de l'équipe projet | v1 (fiches + charge), v2 (organigramme) |
| Réunions, ordre du jour, comptes rendus | Oui (CRA) : actions converties en tâches du projet | v1 |
| Focus | Oui : « Mes tâches du jour » par personne (TCH) | v1 |
| Chiffrage rapide | Oui : estimation charge × coût → budget prévisionnel | v1 (simple) |
| Budget commun avec sous-catégories | Oui : postes et sous-postes, prévu / engagé / réel | v1 |
| Heatmap et Sankey | Oui en SVG : heatmap de charge (v1, c'est la vue charge), Sankey du budget (v2) | v1 / v2 |
| Archive | Oui : projets archivés, restaurables | v1 |
| Roue d'actions (créer, terminer, +1 semaine, responsable) | Oui : menu radial ou menu contextuel au clic long, mobile compris | v1 |
| Recherche | Oui : recherche globale tous projets (données locales) | v1 |
| Plusieurs chartes graphiques | Possible, mais contraire à la décision du 30/11/2026 (charte Bauhaus adoucie « Papier » pour tout nouveau template). Proposition : thème clair / sombre + couleur d'accent par projet seulement | v1 (sombre) ; plusieurs chartes : **à décider** |

## 3. Benchmark

Prix relevés le 01/12/2026 dans des comparatifs 2026 (pas toujours sur la page de l'éditeur) : **à revérifier sur
les pages officielles** avant toute communication chiffrée.

| Outil | Modèle | Prix indicatif (par utilisateur et par mois, annuel) | Points forts | Limites pour une TPE, une association, un indépendant |
|---|---|---|---|---|
| Notion | Abonnement | Plus ≈ 10 $, Business ≈ 20 $ | Souplesse totale, bases et pages | Tout est à construire ; Gantt (« timeline ») sans chemin critique ; courbe d'apprentissage |
| monday.com | Abonnement | ≈ 9 à 20 $, **3 sièges minimum** sur les offres payantes selon une source | Tableaux colorés, automatisations | Coût réel élevé dès 3 sièges ; Gantt et charge dans les offres hautes |
| ClickUp | Abonnement | ≈ 9 à 17 $ (offres renommées en 2026) | Très complet | Surcharge fonctionnelle, interface dense |
| Asana | Abonnement | Starter ≈ 11 $, Advanced ≈ 25 $ ; gratuit jusqu'à 2 utilisateurs | Clair, bon pour les équipes | Budget et charge absents ou en offre haute (**à vérifier**) |
| Trello | Abonnement | Standard 5 $, Premium 10 $ | Kanban simplissime | **Pas de chronologie en Standard** ; vue Timeline Premium jugée faible ; pas de dépendances ni de budget |
| MS Project (Planner and Project Plan 3) | Abonnement | ≈ 30 $ (page Microsoft) | Référence du Gantt, CPM, ressources | Cher, complexe, écosystème Microsoft 365 |
| GanttProject | Gratuit, logiciel libre (licence **à vérifier**) | 0 € | Gantt, dépendances, ressources, import/export MS Project (**à vérifier**) | Application de bureau Java, pas de mobile, pas de synchronisation, interface datée, pas de budget |

**Standards attendus** (présents chez la plupart) : liste + Kanban + chronologie, sous-tâches, responsables,
échéances, dépendances, commentaires, pièces jointes, modèles, tableau de bord, mobile, collaboration en temps réel.

**Lacunes pour notre cible** : abonnement par personne (une association de 6 bénévoles paie 6 sièges),
outils en anglais d'abord, budget de projet absent ou sommaire, chemin critique rare hors MS Project, interface
surchargée, aucun modèle de projet « à la française » (association, chantier de particulier, déménagement).

**Prix d'un outil sans abonnement** : repère de coût évité, 1 personne sur Asana Starter ≈ 132 $ / an ; 3 sièges
monday.com Standard ≈ 430 $ / an (calcul sur les prix ci-dessus, à revérifier). Les modèles Notion de gestion de
projet vendus à l'unité se situent souvent entre 20 et 100 $ (**à vérifier** par une recherche Gumroad dédiée).
Un achat unique de 59 à 99 € est donc crédible s'il est rentabilisé en moins d'un an par rapport à un seul siège.

## 4. Proposition

### 4.1 Nom et promesse

Noms descriptifs (règle QME : pas de marque interne, nom qui dit ce que fait l'outil) ; disponibilité des noms
**à vérifier** (INPI, Gumroad) :

1. **Gestionnaire de projets complet** (recommandé : clair, cherchable, cohérent avec la boutique) ;
2. Pilote de projets ;
3. Projets de A à Z.

Préfixe de licence libre : `PJT` (absent de `netlify/lib/templates-acces.mjs` le 01/12/2026). Numéro : **T103**.

**Promesse** : « Tous vos projets, du planning au budget, dans un seul outil acheté une fois, sans abonnement. »

### 4.2 Cibles

| Cible | Besoin | Priorité proposée |
|---|---|---|
| TPE et PME (dirigeant, chef de projet, 2 à 15 personnes) | Plusieurs projets clients en parallèle, charge, budget | **Principale** (recommandée) |
| Indépendants, consultants, agences | Projets clients, jalons, budget, comptes rendus | Secondaire |
| Associations et clubs | Projets associatifs, bénévoles, budget de subvention | Secondaire (forte pour le pack) |
| Particuliers à gros projet (rénovation, déménagement, mariage) | Planning + budget | Hors cible principale : les templates perso existants y répondent mieux et moins cher |

### 4.3 Périmètre

**V1 indispensable**
- Multi-projet : portefeuille, projets, phases ; statut, couleur, responsable, dates, archive.
- Tâches et sous-tâches (1 niveau en v1), responsable, dates, durée, charge estimée, priorité, étiquettes,
  check-list, notes, statut paramétrable.
- Vues : **Liste**, **Kanban**, **Gantt** (dépendances FD, DD, FF, DF avec décalage, chemin critique, marges,
  jalons, planning de référence et retard, calendrier ouvré et fériés français calculés, impression A3),
  **Calendrier** (mois, semaine), **Charge des ressources** (heatmap personne × semaine, surcharge),
  **Budget** (postes et sous-postes, prévu / engagé / réel, écart, reste à engager), **Jalons**, **Risques**
  (probabilité × impact, matrice, actions), **Réunions** (ordre du jour, décisions, actions → tâches),
  **Tableau de bord** (par projet et portefeuille : avancement, retard, budget consommé, risques ouverts,
  prochains jalons).
- Ressources : fiches personnes (rôle, capacité hebdomadaire, coût horaire facultatif, absences simples).
- Roue d'actions (créer, terminer, +1 semaine, changer de responsable), recherche globale, « Mes tâches du jour ».
- Modèles de projet prêts (§ 4.5), mode démo riche, guide intégré, aide contextuelle.
- Import CSV de tâches, export CSV / JSON, sauvegarde et restauration JSON, impression PDF (navigateur).
- Lien de partage en lecture seule d'un projet (mécanique RGN).

**V2**
- Sous-tâches multiniveaux (WBS numéroté 1.2.3), vue éventail du portefeuille, organigramme d'équipe.
- Temps passé par tâche (reprise TMP), Sankey du budget, courbe d'avancement (S-curve) et valeur acquise simple.
- Import MS Project XML / GanttProject (**faisabilité à vérifier**), export `.ics` (**à décider**).
- Nivellement de charge assisté (proposition de décalage, jamais automatique).
- Liaison avec les templates existants par import de fichier (devis T36, compte rendu T31), sans connecteur.

**Plus tard (seulement si l'architecture évolue)**
- Collaboration multi-utilisateur réelle : comptes invités, droits (lecture, édition), modifications fines
  fusionnées, commentaires attribués, historique par personne.
- Pièces jointes (le stockage actuel ne gère que du JSON).
- Notifications (contraires aujourd'hui à la règle « aucune automatisation ni lien externe »).

### 4.4 Vues : écrans clés

Rail de vues à gauche (bureau) ou en bas (téléphone) ; sélecteur de projet en haut avec « Tous les projets ».
Chaque vue est filtrable par personne, étiquette, statut, période. La vue téléphone privilégie Liste, Kanban,
Mes tâches et Tableau de bord ; le Gantt et la charge restent consultables en défilement horizontal.

### 4.5 Modèles de projet prêts (base intégrée qui fait la valeur)

Chaque modèle : phases, 25 à 60 tâches avec durées relatives et dépendances, jalons, postes de budget,
risques types, une réunion de lancement. Dates calculées depuis la date de début ou la date cible (rétroplanning).

1. Événement (séminaire, salon, soirée) ; version allégée de T51, sans invités.
2. Chantier ou rénovation (lots, réception, réserves) ; vocabulaire général, le pack BTP garde le détail.
3. Lancement de produit ou de service.
4. Déménagement d'entreprise ou de bureaux.
5. Projet associatif (événement, subvention, bilan).
6. Projet client (agence ou freelance : cadrage, production, recette, livraison, facturation).
7. Site web ou outil informatique.
8. Recrutement et intégration d'un salarié.
9. Projet vierge.

Contenu entièrement fictif et générique (règle de confidentialité d'`IDEES.md`).

### 4.6 Collaboration avec l'architecture actuelle

Constat dans le code (`netlify/lib/templates-acces.mjs`) : une clé de licence ⇒ un document JSON synchronisé
(`PUT /donnees` avec `base`, réponse `409` si un autre appareil a enregistré entre-temps), taille maximale
900 000 octets.

Ce qui est possible en v1, sans changer le serveur :
- **une équipe partage une même clé** (licence Gumroad « par équipe » à mentionner dans la fiche) : tous voient et
  modifient tout ; en cas d'édition simultanée, le `409` fait recharger et la dernière action est à refaire. Gérable à
  2 ou 3 personnes, pénible au-delà ;
- **fusion plus fine côté client** à étudier : au `409`, fusionner par entité (tâche, projet) à partir d'horodatages
  au lieu de remplacer le document entier (**à vérifier**, développement à prévoir) ;
- **lien en lecture seule** par projet pour un client, un bureau d'association, un partenaire.

Volume : 900 ko de JSON ≈ quelques milliers de tâches (estimation à mesurer sur la démo, **à vérifier**). Prévoir
l'archivage hors document (export JSON) au-delà, ou un découpage par projet côté serveur (v2).

### 4.7 Limites techniques honnêtes (à dire dans la fiche)

- Pas de vrais comptes multi-utilisateurs ni de droits par personne en v1 ; pas de temps réel.
- Pas de pièces jointes, pas de notifications ni de rappels par e-mail, pas de synchronisation d'agenda.
- Gantt pensé jusqu'à ~500 tâches par projet affichées à l'aise (**à mesurer**) ; au-delà, MS Project reste
  plus adapté.
- Pas de facturation ni de comptabilité (renvoi vers T36 Devis, T42 Trésorerie).
- Outil d'aide à l'organisation, pas un logiciel certifié.

### 4.8 Différenciation « premium »

- **Finition** : charte Bauhaus adoucie « Papier », animations sobres, impression A3 du Gantt soignée, vue
  téléphone réelle, mode sombre.
- **Base intégrée** : 8 modèles de projet complets, risques types, postes de budget types.
- **Démo** : portefeuille fictif de 4 projets à différents stades (en retard, en avance, budget dépassé), ouvert
  par `?demo` et sur la page catalogue.
- **Aide** : visite guidée au premier lancement, guide PDF de prise en main, 3 vidéos courtes (moteur
  `docs/videos/`), page « questions fréquentes ».
- **Support** : réponse par e-mail sous 48 h ouvrées et mises à jour gratuites (engagement **à décider** par
  Quentin) ; adaptation payante possible par le Master Production (sur-mesure).
- **Essai** : 14 jours sans carte, comme les autres templates pro (règle actuelle).

### 4.9 Prix et place dans les packs

| Option | Prix | Argument | Risque |
|---|---|---|---|
| A | 59 € | Proche de T02 (45 €), achat d'impulsion | Valeur perçue « petit outil » ; cannibalise T02 |
| **B (recommandée)** | **79 €**, lancement **59 €** pendant 30 jours | 2 à 7 mois d'un seul siège chez un concurrent ; nettement au-dessus de T02 | Plafond psychologique de la boutique (49 € aujourd'hui) |
| C | 99 € | Positionnement haut de gamme, licence équipe incluse | Taux de conversion inconnu sur l'audience actuelle |

- **Montée en gamme** : code de réduction de 45 € pour les acheteurs de T02 (outil de codes Gumroad disponible ;
  application par l'agent Gumroad), pour ne pas pénaliser les premiers clients.
- **Pack dédié recommandé** : « **Chef de projet** » = T103 + T31 Compte rendu + T101 Organigramme + T73 Suivi du
  temps + T74 Propositions commerciales ; valeur 79 + 15 + 19 + 19 + 19 = 151 €, barème −25 % ⇒ **113 €**. T02 et T03
  n'y entrent pas (inclus fonctionnellement).
- **Pack BTP** : garder T02 ; proposer T103 en option, pas en remplacement (décision **à prendre**).
- Licence « équipe » (même clé partagée, jusqu'à N personnes) : prix unique ou variante Gumroad à 149 € (**à décider**).

### 4.10 Risques

| Risque | Gravité | Parade |
|---|---|---|
| Cannibalisation de T02 / T03 / T47 | Moyenne | Positionnement multi-projet + budget ; codes de montée en gamme ; T02 reste le « Gantt rapide » |
| Collaboration jugée insuffisante par les équipes | Élevée | Le dire clairement ; cibler les petites équipes ; fusion par entité au `409` |
| Taille et complexité (outil le plus gros de QME) | Élevée | Réutiliser les moteurs existants ; v1 bornée ; tests de non-régression |
| Limite de 900 ko | Moyenne | Mesure sur données de démo gonflées ; archivage ; découpage serveur en v2 |
| Promesse « remplace monday / Notion » contestable | Moyenne | Ne pas nommer de concurrent dans la communication ; parler « sans abonnement » |
| Support plus lourd que les petits templates | Moyenne | Guide, vidéos, FAQ ; support borné dans la fiche |

### 4.11 Charge estimée

Estimation, à confirmer au cadrage : `app.js` de 350 à 450 ko (T51, le plus gros aujourd'hui, en fait 209 ko).

| Lot | Contenu | Estimation |
|---|---|---|
| 1 | Modèle de données multi-projet, liste, Kanban, tâches, roue d'actions, recherche | 1 à 2 sessions |
| 2 | Gantt (reprise du moteur GNT adapté au multi-projet), jalons, référence | 1 à 2 sessions |
| 3 | Ressources et charge, calendrier, budget, risques, réunions | 2 sessions |
| 4 | Tableau de bord, modèles de projet, démo, import/export, lecture seule | 1 à 2 sessions |
| 5 | Tests (skill `nouveau-template` § 2), page catalogue, Gumroad, communication | 1 à 2 sessions |

Total : **6 à 10 sessions** de développement, soit environ 2 à 3 semaines calendaires au rythme actuel
(**à vérifier**). Proposition de calendrier : cadrage validé la semaine du 07/12/2026, v1 « prête » (PR) mi-janvier
2027, mise en vente fin janvier 2027 après recette de Quentin.

## 5. Décisions de Quentin (prises le 01/12/2026, voir l'encadré en tête)

Questions initiales, gardées pour mémoire :

1. **Périmètre v1** : valider la liste § 4.3 (en particulier : risques et réunions en v1 ou v2 ; une seule charte
   ou plusieurs).
2. **Prix** : 59 / 79 / 99 € (recommandé : 79 €, lancement 59 €) ; licence équipe ; code de montée en gamme T02.
3. **Nom** : « Gestionnaire de projets complet » (recommandé), « Pilote de projets » ou autre.
4. **Cible principale** : TPE / PME (recommandé), indépendants ou associations ; et création du pack « Chef de projet ».
5. **Calendrier** : démarrage du développement et date de mise en vente visée.

## Sources du benchmark (consultées le 01/12/2026)

- Comparatifs de prix 2026 : [getpricepulse.com](https://getpricepulse.com/blog/asana-vs-monday-vs-clickup-pricing-2026.html),
  [taskrhino.ca](https://www.taskrhino.ca/project-management-software/cost-comparison/),
  [costbench.com (monday vs Notion)](https://costbench.com/compare/monday-vs-notion/),
  [clickup.com (comparatif PME)](https://clickup.com/blog/monday-vs-asana-vs-clickup-small-business-pricing/).
- Trello : [trello.com/pricing](https://trello.com/pricing), [tech.co](https://tech.co/project-management-software/trello-review),
  [cloudwards.net](https://www.cloudwards.net/trello-pricing/).
- Microsoft Project : [microsoft.com · Planner and Project Plan 3](https://www.microsoft.com/en-us/microsoft-365/planner/project-plan-3).
- GanttProject : aucune source obtenue dans cette session (caractéristiques citées de mémoire, **à vérifier**).
