# Liaison Budget commun (T65) → Mon Budget (T05), v2 du 20/12/2026

Demande de Quentin transmise par le GOD au master Production. Sous-session `[Prod] Liaison Budget commun · Mon Budget`.

- Chaque dépense du commun devient une opération de Mon Budget (`commun-<id>`, `origine: 'commun'`), à la quote-part
  du membre (`BCM.lignesMembre`), en lecture seule, recalculée à chaque ouverture : modification et suppression répercutées.
- Choix soumis à Quentin, modifiables dans `templates/budget/app.js` (constante `LIAISON`) :
  A `compte: 'detail'` (sinon `'versement'`, comportement v1) ; B `categoriesNouvelles: 'auto'` (sinon `'unique'`) ;
  C rétroactivité au choix, au plus `retroMax` = 12 mois.
- Migration : les liaisons v1 gardent leur catégorie unique ; leurs lignes mensuelles agrégées sont remplacées par le
  détail sur la fenêtre relue (même total au centime).
- Tests : `outils/templates/liaison-budgets.test.mjs`. Captures `?demo` à 390 et 1280 px dans ce dossier.

## v3 du 20/12/2026 (suite demandée par Quentin)

- Sankey : les catégories gardent leur valeur totale ; une 4e colonne divise chaque catégorie vers deux nœuds,
  « Commun » (gris taupe #8C857A) et « Perso ». Le nœud « Budget commun » est supprimé. Sans dépense commune dans le
  mois, le diagramme reste à trois colonnes.
- Enveloppes et Bilan : chaque catégorie affiche ses sous-sections « Commun » et « Perso » dès qu'une liaison existe.
- Liaisons existantes en catégorie unique : gardées telles quelles, avec un bouton « Ventiler dans mes catégories » dans
  les réglages ; `LIAISON.migrerUnique = true` les bascule d'office.
- Captures : `v3/` (`budget-sankey-*`, `budget-recap-enveloppes-*`, `budget-recap-bilan-*`, `budget-mois-*`).

### Sankey : lisibilité (validé par Quentin le 20/12/2026)

- Téléphone (< 560 px) : colonne des revenus masquée, total et sources affichés au-dessus du graphique ; 4 catégories
  au plus par groupe, postes sous 3 % des dépenses regroupés dans « Autres (n) » ; noms longs sur deux lignes.
- Grand écran : étiquettes des catégories sur une ligne (nom et montant), lignes de 20 px, pour que la colonne des
  catégories ait à peu près la hauteur des autres.
- L'épargne ne se divise pas vers Commun / Perso : seules les dépenses y vont.
