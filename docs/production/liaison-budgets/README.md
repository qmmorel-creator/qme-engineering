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
