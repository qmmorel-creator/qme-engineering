# Codes d'accès gratuits (hors Gumroad)

Registre des codes `PRODUIT-…` offerts. Le site ne stocke aucun code : ce registre est la seule trace.
Dossier `docs/` non servi par Netlify (404).

- Générer : `TEMPLATES_SECRET=… npm run code -- <PRODUIT> 1` (préfixes dans `PRODUITS` de
  `netlify/lib/templates-acces.mjs`), puis ajouter une ligne ici.
- Version privée « Révisions QME X Laurine » (produit `RVX`) : accès par Gumroad ; un code manuel n'est possible qu'en
  secours, avec `TEMPLATES_SECRET=… npm run code -- RVX 1`. Détail : `docs/templates/revisions-laurine.md`.
- Révoquer : ajouter l'identifiant (colonne « Id ») à la variable Netlify `TEMPLATES_CODES_REVOQUES`,
  et passer le statut à `révoqué`.

| Date | Produit | Code | Id (révocation) | Destinataire | Statut |
|---|---|---|---|---|---|
| 13/11/2026 | HBT | `HBT-QK5A-C4M8-HYQE-WV5X` | `QK5AC4M8` | Floriane Jolliot | actif |

## Codes de réduction Gumroad offerts

Créés par l'agent Gumroad (seul habilité). Révoquer : expirer le code sur Gumroad (`expire_discount_code`) et passer
le statut à `expiré`.

| Date | Produit Gumroad | Code | Id Gumroad | Remise | Destinataire | Statut |
|---|---|---|---|---|---|---|
| 30/11/2026 | Suivi d'un animal de compagnie | `ANGELIQUE-ANM-VFB25` | `KViiZbxU-ehmDPqcXpqUlQ==` | 100 %, 1 utilisation, sans expiration | Angélique Benoit (Le van à la française, a-32), via le CR de la visio du 30/11 envoyé par Quentin | actif |
| 30/11/2026 | Carnet de voiture | `ANGELIQUE-CAR-59SMA` | `8VmF4IQe0TsrQvt7_ljGbA==` | 100 %, 1 utilisation, sans expiration | Angélique Benoit (Le van à la française, a-32), via le CR de la visio du 30/11 envoyé par Quentin | actif |
| 07/12/2026 | Mon Budget (BDG, /l/budget-foyer) | `FLORIANE-BUDGET` | `EWebTmCci9KJZI22IWShiA==` | 100 %, 1 utilisation, sans expiration | Floriane Jolliot | créé 07/12, à transmettre |
| 20/12/2026 | Gestion Dépenses Communes (BCM, /l/budget-commun) | `FLORIANE-BUDGET-COMMUN` | `5UNLxhS2TInQ9HxRLHW8JA==` | 100 %, 1 utilisation, sans expiration | Floriane Jolliot | créé 20/12, à transmettre |

## Codes Etsy (voie A, test décidé le 07/12/2026)

Un code par commande Etsy, généré et inscrit ici par `TEMPLATES_SECRET=… node outils/etsy/acces.mjs <PRODUIT> <n° de commande>`
(qui produit aussi la fiche d'accès PDF à envoyer). Révoquer en cas de remboursement Etsy : identifiant dans
`TEMPLATES_CODES_REVOQUES`, statut `révoqué`. Procédure : `docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md`.

| Date | Produit | Code | Id (révocation) | Commande Etsy | Source | Statut |
|---|---|---|---|---|---|---|
