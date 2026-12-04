# T103 · Pilote de projets (ex-« Gestionnaire de projets complet ») : suivi des lots

Étude : `ETUDE.md` (PR #421). Décisions de Quentin (01/12/2026) : 79 €, lancement 59 €, code de montée en gamme pour
les acheteurs du Gantt (T02), pack « Chef de projet » 113 €, cible TPE et PME de 2 à 15 personnes, v1 complète, mise en
vente visée fin janvier 2027. Une PR par lot, partant de la branche du lot précédent, non fusionnée, démo deploy-preview.

| Lot | Contenu | Branche | PR | État |
|---|---|---|---|---|
| 1 | Portefeuille, liste par phases, Kanban, mes tâches, roue d'actions, recherche Ctrl+K | `claude/t103-lot1-projets` | #422 | fait |
| 2 | Organigramme projet et organisation (moteur RGN de l'Organigramme), lots, charge ; budget prévu / engagé / réel, alertes, courbe, CSV, PDF | `claude/t103-lot2-equipe-budget` | #423 | fait, validé par Quentin le 01/12 (lots en plus des phases compris) |
| 3 | Gantt : vue projet et portefeuille, liens FD/DD/FF/DF avec décalage, chemin critique, recalage, ligne de base et écarts, PDF | `claude/t103-lot3-gantt` | #424 | fait, à valider par Quentin (démo : deploy-preview-424) |
| 4 | Charge (carte de chaleur, absences), risques (matrice), réunions (actions → tâches) | `claude/t103-lot4-charge-risques-reunions` | #425 | fait, à valider par Quentin (démo : deploy-preview-425) |
| 5 | Calendrier, tableau de bord, 8 modèles de projets, préparation de la vente | `claude/t103-lot5` | #426 | fait, à valider par Quentin |
| 6 | Mise en vente (Gumroad, page publiée, essai, pack) | | | après décisions de Quentin (`MISE-EN-VENTE.md`) |

## Lot 3 · Gantt (fait le 01/12/2026)

- **Calcul** : moteur CPM du Gantt T02 réutilisé tel quel (`/templates/gantt/regles.js`, `window.REGLES` :
  calendrier ouvré avec fériés, 4 types de liens, marges, chemin critique). `R.planning(etat, pid)` le nourrit.
- **Principe** : les dates saisies restent la référence ; la date de début vaut « pas avant le ». Un lien qui impose de
  commencer plus tard met la tâche en **conflit** (contour pointillé rouge) ; le **recalage** la décale à la première
  date permise en gardant sa durée. Recalage automatique par défaut (option du projet), sinon bouton « Décaler ».
  Une tâche terminée n'est jamais décalée et ses liens entrants sont ignorés. Un jalon est placé en fin de journée.
- **Données** : tâche `dependances: [{ id, type: 'FD'|'DD'|'FF'|'DF', decalage }]` (liens portés par la tâche qui
  suit, même projet, sans boucle : `nettoyerDependances` à la normalisation) ; projet `ouvres` (défaut vrai),
  `recalageAuto` (défaut vrai), `ligneBase: { le, taches: { id: [debut, echeance] } }`. Fusion inchangée.
- **Interface** : onglet Gantt (entre Kanban et Mes tâches). Portefeuille (une barre par projet) ou projet : phases,
  sous-tâches, zoom jours / semaines / mois, glisser une barre (sous-tâches suivent), tirer son bord (échéance), tirer le
  rond vers une autre barre (lien FD), clic sur une flèche (type, décalage, suppression), ligne de base et écart par
  tâche et sur la fin, export PDF A4/A3 multipage. Prédécesseurs aussi éditables dans la fiche de la tâche. Au
  téléphone : pas de glisser (défilement libre), un appui ouvre la tâche.
- **Tests** : 6 tests ajoutés dans `outils/templates/projets.test.mjs` (normalisation, boucles, CPM, jours ouvrés,
  tâches terminées, ligne de base). Essai navigateur Playwright sans serveur (fichiers servis par `page.route`).
- Versions de cache : `20261201c`.

## Lot 4 · Charge, risques, réunions (fait le 01/12/2026)

- **Charge** : onglet Équipe › sous-onglet « Charge ». `R.chargeSemaines` répartit les heures restantes de chaque
  tâche ouverte (hors jalons et parents à sous-tâches) sur ses jours ouvrés, fériés et absences exclus ; un retard
  pèse sur la semaine en cours ; capacité = capacité hebdo × jours de présence / 5. Carte de chaleur personne × semaine
  (8, 12 ou 26 semaines, navigation), surcharges listées, case cliquable → tâches de la case et « +1 semaine ».
- **Absences** : `personne.absences: [{ debut, fin, motif }]`, saisies dans la fiche personne.
- **Onglet Pilotage** (sous-onglets Risques | Réunions ; le tableau de bord du lot 5 s'y ajoutera) :
  - risques `{ projet, titre, categorie, probabilite 1-4, impact 1-4, reponse, statut, responsable, revue, actions }`,
    score = P × I, niveaux faible / moyen / fort / critique, matrice 4 × 4 cliquable (filtre), revues dépassées ;
  - réunions `{ projet, titre, date, heure, lieu, participants, ordreDuJour, compteRendu, decisions, actions, statut }` ;
    actions des réunions et des risques transformables en tâches (`R.actionsEnTaches`, étiquettes « Réunion » /
    « Risque ») et suivies par l'état de la tâche ; la réunion reprend les actions de la précédente ; compte rendu
    copié en texte (`R.texteCompteRendu`).
- Collections `risques` et `reunions` ajoutées à `COLLECTIONS` (fusion), nettoyées à la suppression d'un projet ou
  d'une personne. Au téléphone, l'onglet Réglages sort de la barre du bas (accès depuis « Compte et sauvegarde »).
- 3 tests ajoutés (36 au total). Versions de cache : `20261201d`.

## Décisions du 02/12/2026 (Quentin, via le GOD), appliquées sur la PR #426

- Nom : **« Pilote de projets »** partout (application, barre à côté du logo, guide, page catalogue, couverture,
  `PRODUITS`). Entre 1021 et 1600 px, l'onglet Réglages quitte la barre pour laisser la place au nom (accès par
  « Compte et sauvegarde », comme au téléphone).
- Recalage automatique : activé par défaut, désactivable par projet (inchangé).
- Aucun code de montée en gamme pour les acheteurs du Gantt.
- **Pack Chef de projet** (ex-Pack Chef de projet BTP, `PBT`, même produit Gumroad) : PJT, VSA, CHT, NCF, RSV, RDE, STR,
  TMP, PCM, 313 € ⇒ 234 € ; GNT et CRA sortis du pack mais gardés dans `conserves` (ouverts à toute clé du pack) ;
  page `/packs/chef-de-projet/`, redirection 301 de `/packs/chef-de-projet-btp/*`. Test dans `packs.test.mjs`.
- Tableau de bord : « Prévu (postes) » = somme des postes ; « Enveloppe du projet » à part ; reste à engager calculé
  sur l'enveloppe.
- Vente préparée (`MISE-EN-VENTE.md`) : page catalogue avec essai, Acheter (`/l/pilote-de-projets`) et prix de
  lancement 59 €, en `noindex` jusqu'à l'identifiant Gumroad dans `PRODUITS.PJT.gumroad`. Versions de cache `20261202a`.

## Lot 5 · Calendrier, tableau de bord, modèles, préparation de la vente (fait le 01/12/2026)

- **Calendrier** (onglet entre Gantt et Mes tâches) : vue mois (tâches à leur échéance, jalons, réunions, absences en
  semaine, fériés hachurés, « +N » ouvre la semaine) et vue semaine (tâches en cours chaque jour) ; filtres projet et
  personne. Glisser-déposer (ordinateur) : `R.deplacerAuCalendrier` décale la tâche en jours calendaires en gardant sa
  durée, puis recale les suivantes si le projet le prévoit ; une réunion change de date. Au téléphone, pas de glisser.
- **Tableau de bord** : premier sous-onglet de Pilotage (portefeuille ou projet) ; `R.tableauDeBord` : avancement
  pondéré, retards, fin prévue face à la cible, budget prévu / engagé / réel / enveloppe, risques ouverts et critiques,
  jalons (en retard et à venir), réunions à venir, charge de la semaine et surcharges sur 4 semaines. Tuiles cliquables.
- **8 modèles** (`modeles.js`, `window.PJT_MODELES`) : événement, chantier, lancement de produit, déménagement, projet
  associatif, projet client, site web, recrutement ; 21 à 27 tâches liées (FD), jalons, postes de budget, risques types,
  réunion de lancement. `R.instancierModele` : dates en jours ouvrés depuis le début ou à rebours depuis la date cible.
  « Nouveau projet » ouvre le choix (projet vierge ou modèle), puis le Gantt du projet créé.
- **Recalage automatique** : déjà actif par défaut depuis le lot 3 (`recalageAuto`), désactivable dans la fiche du
  projet ; inchangé. Quentin doit confirmer ce réglage par défaut.
- Barre du bas au téléphone : 5 colonnes × 2 rangées (10 sections), onglet actif surligné. En-tête resserré de 1021 à
  1400 px.
- Guide intégré réécrit (9 blocs : modèles, Gantt, calendrier, charge, budget, pilotage…).
- **Vente** : voir `MISE-EN-VENTE.md` (page catalogue en `noindex`, captures, couverture, fiche Gumroad proposée, code
  T02, pack 113 €). `outils/templates/couvertures-gumroad.cjs` accepte `SANS_SERVEUR=1`.
- 5 tests ajoutés (41 au total). Versions de cache : `20261201e`.

## Repères techniques pour reprendre (lot 5 : tableau de bord, modèles, préparation de la vente)

- Tableau de bord : premier sous-onglet de Pilotage (`SOUS_PILOTAGE` dans `app.js`) ; données déjà disponibles :
  `resumeProjet`, `santeProjet`, `syntheseBudget`, `planning` (fin prévue, écart ligne de base), `risquesDuProjet`,
  `reunionsDuProjet`, `chargeSemaines` (surcharges).
- Modèles de projet : étude § 4.5 (8 modèles, rétroplanning depuis la date cible) ; `instancierModele` du T02 existe.
- Calendrier (mois, semaine) : v1 dans l'étude, rattachement à un lot demandé au GOD le 01/12.

## Repères techniques (historique, lot 3)


- Fichiers : `templates/projets/` (`regles.js` pur, testé par `outils/templates/projets.test.mjs` ; `app.js` interface ;
  `donnees.js` base). Versions de cache à monter dans `index.html` et `sw.js` (actuellement `20261201b`).
- Tâche : `debut`, `echeance`, `charge`, `jalon`, `phase`, `lot`, `parent` (un niveau). Pas encore de dépendances :
  ajouter `dependances: [{ id, type: 'FD', decalage }]` dans `normaliserTache`, puis fusion (`COLLECTIONS`) inchangée.
- Ligne de base : instantané par projet (`projet.ligneBase = { le, taches: { id: [debut, echeance] } }`).
- Moteurs réutilisés : organigramme `window.RGN` (`/templates/organigramme/regles.js`), PDF `window.QME_PDF`
  (`/assets/pdf-svg.js`, pages SVG → PDF). Le Gantt T02 est dans `templates/gantt/` : réutiliser son calcul.
- Onglets : `ONGLETS`, `TITRES`, `rendre()` (brancher la vue), actions dans `gerer()` / `changement()`.
- Essai navigateur : serveur `python3 -m http.server` à la racine (en tâche de fond), démo `?demo`.
- `npm test` : `achat.test.mjs` échoue déjà avant le lot 2 (hors T103).
