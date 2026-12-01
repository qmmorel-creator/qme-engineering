# T103 · Gestionnaire de projets complet : suivi des lots

Étude : `ETUDE.md` (PR #421). Décisions de Quentin (01/12/2026) : 79 €, lancement 59 €, code de montée en gamme pour
les acheteurs du Gantt (T02), pack « Chef de projet » 113 €, cible TPE et PME de 2 à 15 personnes, v1 complète, mise en
vente visée fin janvier 2027. Une PR par lot, partant de la branche du lot précédent, non fusionnée, démo deploy-preview.

| Lot | Contenu | Branche | PR | État |
|---|---|---|---|---|
| 1 | Portefeuille, liste par phases, Kanban, mes tâches, roue d'actions, recherche Ctrl+K | `claude/t103-lot1-projets` | #422 | fait |
| 2 | Organigramme projet et organisation (moteur RGN de l'Organigramme), lots, charge ; budget prévu / engagé / réel, alertes, courbe, CSV, PDF | `claude/t103-lot2-equipe-budget` | #423 | fait, validé par Quentin le 01/12 (lots en plus des phases compris) |
| 3 | Gantt : vue projet et portefeuille, liens FD/DD/FF/DF avec décalage, chemin critique, recalage, ligne de base et écarts, PDF | `claude/t103-lot3-gantt` | #424 | fait, à valider par Quentin (démo : deploy-preview-424) |
| 4 | Charge, risques, réunions | | | à faire |
| 5 | Tableau de bord, modèles de projets | | | à faire |
| 6 | Mise en vente (fiche, page, packs) | | | à faire |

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

## Repères techniques pour reprendre (lot 4 : charge, risques, réunions)

- Charge : `chargePersonne` (lot 2) donne déjà heures par semaine ; le lot 4 peut s'appuyer sur `R.planning` pour
  répartir la charge sur les dates calculées.
- Onglets : ajouter dans `ONGLETS`, `TITRES`, `rendre()` ; actions dans `gerer()` / `changement()`.
- Nouvelles collections (risques, réunions) : les ajouter à `COLLECTIONS` (fusion) et à `normaliserEtat`.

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
