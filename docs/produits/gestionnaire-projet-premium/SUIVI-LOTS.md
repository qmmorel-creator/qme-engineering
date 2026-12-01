# T103 · Gestionnaire de projets complet : suivi des lots

Étude : `ETUDE.md` (PR #421). Décisions de Quentin (01/12/2026) : 79 €, lancement 59 €, code de montée en gamme pour
les acheteurs du Gantt (T02), pack « Chef de projet » 113 €, cible TPE et PME de 2 à 15 personnes, v1 complète, mise en
vente visée fin janvier 2027. Une PR par lot, partant de la branche du lot précédent, non fusionnée, démo deploy-preview.

| Lot | Contenu | Branche | PR | État |
|---|---|---|---|---|
| 1 | Portefeuille, liste par phases, Kanban, mes tâches, roue d'actions, recherche Ctrl+K | `claude/t103-lot1-projets` | #422 | fait |
| 2 | Organigramme projet et organisation (moteur RGN de l'Organigramme), lots, charge ; budget prévu / engagé / réel, alertes, courbe, CSV, PDF | `claude/t103-lot2-equipe-budget` | #423 | fait, validé par Quentin le 01/12 (lots en plus des phases compris) |
| 3 | Gantt : dépendances, chemin critique, ligne de base | à créer depuis la branche du lot 2 | | à faire |
| 4 | Charge, risques, réunions | | | à faire |
| 5 | Tableau de bord, modèles de projets | | | à faire |
| 6 | Mise en vente (fiche, page, packs) | | | à faire |

## Repères techniques pour reprendre (lot 3)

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
