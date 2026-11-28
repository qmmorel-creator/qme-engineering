# Campagne ciblée « proprete » (préparée le 27/11/2026)

Sous-campagne lancée depuis la session « Audit campagnes ciblées » : le **Pack Petite entreprise** (`PPE`, en vente,
164 € au lieu de 219 € sur `/packs/petite-entreprise/` au 27/11/2026) présenté aux entreprises de propreté et de
nettoyage indépendantes, prêt à l'emploi, avec l'ouverture sur du sur-mesure. Skill : `.claude/skills/campagne-ciblee-pack/`.

| Élément | Valeur |
|---|---|
| Produit | Pack Petite entreprise : Suivi des congés (CNG), Notes de frais et IK (NDF), Onboarding et offboarding (ARD), Trésorerie prévisionnelle (TRS), Compte rendu → plan d'actions (CRA), Tableau de bord PME (TDB), Planning d'équipe (EQP), Entretiens annuels et professionnels (ENP), Document unique (DRP) ; tous en vente (`outils/gumroad/ecart.mjs` du 27/11/2026 : aucun écart) |
| Prix | calculés par le modèle depuis `netlify/lib/packs.mjs` et `outils/packs/donnees.mjs` : pack 164 € au lieu de 219 €, outils seuls de 15 à 39 €, achat unique, 14 jours d'essai sans carte bancaire (conforme à la page du pack lue le 27/11/2026) |
| Page concept | `https://qm-engineering.fr/concepts/proprete/` : neuf sections (équipes, obligations d'employeur, quotidien, pilotage), une capture réelle de chaque démo `?demo`, bloc « Prêt à l'emploi, ou sur mesure » ; contrôle Playwright 1280, 1024, 768, 390, 360 px : aucun défilement horizontal |
| Modèle de mail | `outils/prospection/campagnes/proprete.mjs`, structure de `docs/prospection/mail-type-packs-niches.md` (renvoi vers le pack) ; relance J+7 |
| Cible | entreprises de propreté et de nettoyage indépendantes de 10 à 50 salariés (bureaux, copropriétés, vitrerie, fin de chantier) ; exclus : groupes, franchises et réseaux nationaux, services à la personne, Conciergerie en Provence, toute fiche Nexora, campagnes `btp` et `gites` |
| Envoi | OVH via le site, file `/api/prospection` (campagne `proprete`, sans `parJour`, créée en pause après feu vert), lundi–samedi, 8 h–18 h, à tour de rôle avec les autres campagnes |
| Nexora | concept `cpt-proprete` (brouillon) ; prospects `vague: "cible-proprete"` (après feu vert) |
| Validation | page (aperçu Netlify de la PR) et brouillon du mail type validés par Quentin avant tout envoi |

## Captures (production, 27/11/2026)

| Section | Template | Vue de la démo | Fichier |
|---|---|---|---|
| 01 Équipes | EQP | `#planning` (semaine par personne) | `planning.webp` |
| 02 Équipes | CNG | tableau de bord (absents, demandes, chevauchements) | `conges.webp` |
| 03 Équipes | ARD | tableau de bord (parcours, retards, objets non rendus) | `onboarding.webp` |
| 04 Obligations | ENP | `#echeances` | `entretiens.webp` |
| 05 Obligations | DRP | tableau de bord (priorités, matrice) ; la vue Évaluation montre une menuiserie, peu parlante ici | `document-unique.webp` |
| 06 Quotidien | NDF | aperçu (kilomètres et indemnité au barème) | `notes-de-frais.webp` |
| 07 Quotidien | CRA | `#actions` | `comptes-rendus.webp` |
| 08 Pilotage | TRS | `#synthese` | `tresorerie.webp` |
| 09 Pilotage | TDB | tableau de bord | `tableau-de-bord.webp` |

Bande « Mode démo » masquée, fenêtre d'accueil fermée. Les démos sont des entreprises fictives d'autres métiers
(atelier, agence) : la page le dit.

## Vérifications du contenu

- **Document unique** : la famille « Produits chimiques, émissions et déchets » cite bien la situation « Produits de
  nettoyage, colles, vernis ou solvants utilisés sans aération », les produits transvasés sans étiquette et les fiches de
  données de sécurité ; les familles chute de hauteur, plain-pied, postures et risque routier existent. **Mais il n'y a
  aucun modèle de secteur « propreté »** (modèles : bureaux, commerce, restauration, bâtiment, atelier, logistique, aide
  à domicile, coiffure, autre) : l'entreprise crée ses unités de travail elle-même. La page et le mail ne promettent pas
  de modèle propreté.
- **Onboarding** : DPAE, badge et clés figurent dans les checklists par défaut ; « Tenue de travail » dans le matériel.
- **Entretiens** : EPP et état des lieux récapitulatif (8 ans) calculés, paramétrables.

## Points ouverts

- Les entreprises les plus structurées ont déjà un logiciel de planning des interventions (sites, passages, pointage) :
  l'angle du mail porte sur la gestion du personnel et les obligations d'employeur, pas sur le planning de chantiers.
- Planning d'équipe : il raisonne en heures par semaine et par projet (le site client devient un « poste à couvrir »),
  pas en créneaux horaires ni en tournées ; une entreprise qui planifie à l'heure près le verra vite.
- **Vague 31 de Nexora** (« Sécurité privée et propreté multisite », 45 fiches, Auvergne-Rhône-Alpes, PACA,
  Occitanie, premier mail le 06/11/2026) : des entreprises de propreté ont déjà été approchées. Elles ne sont que dans
  Nexora (l'outil `doublons` ne les voit pas) : 3 retirées du lot 1. Tout lot suivant passe le contrôle Nexora.
- Modèle de secteur « propreté » absent du document unique : à ajouter au template si Quentin le souhaite (hors de
  cette campagne).

## Lots de sourcing

| Lot | Fichier | Adresses | Contrôles (27/11/2026) |
|---|---|---|---|
| 1 | `docs/prospection/lots/proprete-lot1.json` (écartés : `proprete-lot1-ecartes.md`) | 96, 56 départements (49 nord, 47 sud) ; 19 webmails affichés sur le site de l'entreprise | 100 sourcées → 1 écartée à la relecture (taille) ; `doublons --campagne proprete` : 0 écarté ; Nexora par nom : 3 écartés (vague 31) ; Nexora par radical du domaine : 0 ; Gmail, une requête par domaine entre guillemets, témoins `melko-nettoyage.fr` (trouvé) et domaine inventé (rien) : 3 écartés (les mêmes) ; désinscrits : 0 ; opposition (API) : 0 |
| 2 | `docs/prospection/lots/proprete-lot2.json` (écartés : `proprete-lot2-ecartes.md`) | 52 (20 avec effectif affiché, 32 « taille à confirmer ») ; départements absents du lot 1 et grandes villes | ~230 examinées ; `doublons --campagne proprete` (référence 2 968 adresses) : 0 ; Nexora par nom : 0 ; Nexora par radical et par adresse : 0 ; Gmail, une requête par domaine, témoins conformes : 0 ; désinscrits : 0 ; opposition : 0. Cugnaux : Marti-Clean et Plus de Services aux Pros distinctes (adresse, téléphone, hébergement ; SIRET de la seconde non publié). Éclanet Saint-Nazaire : aucun lien trouvé avec Candor (l'Eclanet rachetée est celle de Dieppe). Mis en file le 28/11 au soir |

À surveiller dans le lot 1 : taille incertaine ou faible (Solhygie, Allo Services, Ann'Net, DRT Propreté, Aquitaine
Nettoyage, Clair & Net, ABC Propreté, ECOCLEAN 07, SouaClean, Éclat Vitres Services, Propreté Mosellane, MS PRO',
Puissance Propre, Magnou, PropreTIX, Green Propreté, LB Propreté, Indigo Propreté, Novalis, SV Propreté, Atout
Propreté) ; peut-être plus de 50 salariés (SPN NET, RegioNettoyage, Astic et Clean Aveyron à 50) ; activité en partie
chez les particuliers (Top Clean, Caen c'est propre, DL Nettoyage 51, ISM, Airnova, RM Services, Net et Clean, SDI,
Éclat Vitres, SouaClean) ; adresse relevée seulement dans les mentions légales (MIL'SERVICES écartée, Senet, Toupin,
Clean Aveyron, SDI, Ann'Net, Pro Service, Perez) ; domaine de l'adresse différent du site, serveur de messagerie
vérifié (Alpes Maintenance Nettoyage, ATN Services, PPS, RegioNettoyage, E.N.S, Puissance Propre, IMA Propreté, Clean
Action Services, Green Propreté) ; EDEN Nettoyage écrit depuis `eden-groupe.net` (aucun site, deux agences :
pas de groupe national identifié) ; Atout Propreté (Lorient, `.bzh`) homonyme sans lien de la fiche vague 31 de
Grésy-sur-Aix. Effectifs non recoupés avec l'annuaire des entreprises (inaccessible depuis la session).

## Journal

| Date | Partis | Réponses | Oppositions | Notes |
|---|---|---|---|---|
| 2026-11-27 | 0 | 0 | 0 | Page, captures, modèle de mail, concept Nexora `cpt-proprete` (brouillon), PR #333 (aperçu contrôlé), brouillon Gmail de validation ; lot 1 : 96 adresses contrôlées ; campagne non créée sur le serveur, rien en file ; en attente de validation |
| 2026-11-28 | 13 | 0 | 0 | Feu vert de Quentin (« go 8 campagnes »), PR #333 fusionnée (84aab67), page en production ; campagne créée, 96 mails en file, 96 fiches Nexora ; pause levée par la session Audit à 13:04. Envois de 13:18 à 16:56, aucune erreur ; 13 fiches passées à « contacte », relance au 05/12. Aucune réponse ni rejet dans Gmail (copies cachées OVH absentes de la boîte Gmail, toutes campagnes). File : 83 ; sourcing du lot 2 lancé |
| 2026-11-28 (soir) | — | — | — | Lot 2 : 52 adresses contrôlées et mises en file (135 en file) ; 52 fiches Nexora (lot 2) |
| 2026-11-28 (relecture) | — | — | — | Relecture des 148 mails (lots 1 et 2), faite après la mise en file (règle commune reçue ensuite) : aucune faute d'article, d'élision ni d'accord ; maladresses non corrigeables (adresses déjà en file) : nom suivi d'une parenthèse (PPS Propreté, DL Nettoyage 51 — déjà partis —, NMO, NPV, SNNS), ville « Allonne (Beauvais) », redites « à Démouville : depuis Démouville » et Haguenau. Pour les lots suivants : relecture de tous les mails avant `file`, nom commercial sans parenthèse, ville seule |
