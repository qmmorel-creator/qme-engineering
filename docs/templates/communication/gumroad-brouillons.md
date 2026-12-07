# Brouillons Gumroad (14/11/2026)

> **23/11/2026 : option « Pack évolutif » supprimée** (décision de Quentin). Les prix « évolutif » et les mentions de
> versions ci-dessous sont historiques : chaque pack n'a qu'une version et inclut les templates ajoutés plus tard.

> **Priorité de la file Gumroad** : voir `gumroad-priorite.md` (liste unique, Pack Étudiant en tête depuis le 16/11/2026).


**Mise à jour 14/11, 23 h 30** : les 8 produits créés sont publiés (en vente) et le site est passé à « en
vente » pour chacun. T12 et T68 restent à créer.

Choix de Quentin (13/11) : T08, T12, T14, T15, T24, T36, T42, T53, T67, T68. Brouillons **non publiés**.
Avant publication : Quentin active la clé de licence (Content → Insert → License key) ; puis appliquer
`reference.md` § « À chaque publication Gumroad ». Limite Gumroad : 10 créations par 24 h glissantes.

| N° | Slug | Préfixe | Identifiant Gumroad | Lien | Fiche remplie | Lien contenu + couverture |
|----|------|---------|---------------------|------|---------------|---------------------------|
| T08 | habitudes | HBT | DvjP1MxGl7bGDZiHfGgcfQ== | /l/suivi-habitudes | oui | fait |
| T14 | abonnements | ABN | 5wUF3mCVqbG3yAF-coM12A== | /l/suivi-abonnements | oui | fait |
| T15 | mariage | MRG | TmtmeDwq1OsE2Y9gL6rDag== | /l/organisateur-mariage | oui | fait |
| T36 | devis | DVS | RmzvzczQ7xnP2IP7yRfwBg== | /l/generateur-devis | oui | fait |
| T42 | tresorerie | TRS | no1AEwLFPlXydqFGU7vRzg== | /l/tresorerie-previsionnelle | oui | fait |
| T24 | visa | VSA | zJsheWedmR4QFEZA1e15mA== | /l/circuit-visa | oui | fait |
| T53 | inscriptions | ASC | 5XuVWuitD2ZzpVkwQFHlVw== | /l/inscriptions-associatives | oui | fait |
| T67 | travaux | TRV | leplToyYwMtXCmdXZa9T4Q== | /l/pilote-travaux | oui | fait |
| T12 | dettes | DTT | brouillon créé le 16/11/2026 (voir lot du 16/11), `-5-cTF1xpPORIx5P_zGn7w==`, clé à activer | | | |
| T68 | secret-santa | SNT | brouillon créé le 15/11/2026 (prix libre 0 €), `fCyii9wIVdIfFc1YQdbZzQ==`, clé de licence à activer | | | |

T24 visa : 2 couvertures (doublon à supprimer dans l'éditeur Gumroad).

Hors de ce choix, créés par d'autres sessions : « Dossier sinistre habitation », « Registre des non-conformités ».

## Lot du 14/11/2026, 22 h 30 UTC (choix de Quentin : les 8 à plus forte probabilité de vente)

Fiches créées et remplies (permalien, catégorie, résumé, tags, détails, reçu, bouton, lien vers
`/connexion/`, couverture). **Publication seulement quand `is_licensed` vaut `true`** (bloc License key
inséré par Quentin dans l'éditeur Gumroad).

| N° | Slug | Préfixe | Identifiant Gumroad | Lien | Clé de licence | Statut |
|----|------|---------|---------------------|------|----------------|--------|
| T80 | document-unique | DRP | KZHfWPckpGMOxeFYDPcrow== | /l/document-unique-evaluation-risques | oui | **publié**, site en vente |
| T43 | impayes | RCV | xbHURXS0w79P1ap-nFBbWQ== | /l/relance-impayes | oui | **publié**, site en vente |
| T32 | reserves | RSV | 1xyF3Lz36TxDCOz4KnVB4A== | /l/levee-reserves | oui | **publié**, site en vente |
| T94 | etat-des-lieux | ETD | eo2d-2oYp7KgqGwQQ_v4OA== | /l/etat-des-lieux | oui | **publié**, site en vente |
| T22 | tableau-annuel | RDV | XMvZIWF4YueA-fSR5lunEg== | /l/tableau-annuel-roue-de-vie | oui | **publié**, site en vente |
| T47 | planning-equipe | EQP | uGMwDvkv48r4plEy5vFJNQ== | /l/planning-equipe-staffing | oui | **publié**, site en vente |
| T28 | crm | CRM | OGiloE9iB6oIL0UuitwyBA== | /l/crm-freelance | oui | **publié**, site en vente |
| T95 | investissement-locatif | RNT | geVSrMzs3CshVaDi9IeCaQ== | /l/rentabilite-investissement-locatif | oui | **publié**, site en vente |

Écarts avec les `gumroad.json` (limites Gumroad : tag de 2 à 20 caractères, bouton de 26 caractères au plus) :
tags `evaluation-risques` (T80), `developpement-perso` (T22), `invest-locatif` (T95) ; bouton du reçu de T47
« Ouvrir mon planning ». T12 et T68 restent à créer.

## Lot du 16/11/2026, 08 h 45 UTC (demande de Quentin : « les 10 prochains produits, pour que je mette les clés »)

Brouillons **non publiés**, fiches remplies (permalien, résumé, catégorie, tags, détails, reçu, bouton, lien
vers `/connexion/`, couverture). Identifiants **non ajoutés** à `PRODUITS` (`netlify/lib/templates-acces.mjs`) :
l'ajout ferait passer le template « en vente » sur le site avant la publication. À faire pour chacun : activer
la clé de licence (Content → Insert → License key), publier, puis appliquer `reference.md` § « À chaque
publication Gumroad » (dont l'ajout de `gumroad: '<id>'` dans `PRODUITS`).

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| TMP | suivi-temps | u-ySqLkS21aA1mhfeG9EFQ== | /l/suivi-temps-rentabilite | 19 € | **en vente** (publié le 16/11/2026) |
| DTT | dettes | -5-cTF1xpPORIx5P_zGn7w== | /l/remboursement-dettes | 12 € | **en vente** (publié le 16/11/2026) |
| TDV | temps-de-vie | sz94ceBG8cN4BLBpImKYxQ== | /l/temps-de-vie | 19 € | **en vente** (publié le 16/11/2026) |
| PTM | patrimoine | A8JdI_BV8_BHRmFHWK4r3A== | /l/inventaire-valorise | 19 € | **en vente** (publié le 16/11/2026) |
| EPG | epargne | sEO7sJxS14azsCZ761I-yQ== | /l/objectif-epargne | 12 € | **en vente** (publié le 16/11/2026) |
| DCS | papiers | uJxPWSYtiXp3nixYfudDoQ== | /l/papiers-du-foyer | 15 € | clé non détectée le 16/11 (`is_licensed` false) |
| CPT | emprunt | -yAS1RKHFCUmacHWd-lOAw== | /l/capacite-emprunt-comparateur-prets | 15 € | clé non détectée le 16/11 (`is_licensed` false) |

Prix identiques dans IDEES.md, la fiche et `outils/packs/donnees.mjs` (les pages catalogue affichent « Mise en
vente prochaine », sans prix). Écarts avec les `gumroad.json` : tag `finances-perso` au lieu de
`finances-personnelles` (TDV, EPG), `amortissement` au lieu de `tableau-amortissement` (CPT) ; catégorie
« Gigs & Side Projects » pour TMP et « Real Estate » pour CPT (plus proches que les fiches). Gumroad accentue
certains tags (« rentabilité », « dépenses », « économies », « épargne »).

**Limite Gumroad atteinte** au 8e : création refusée à 08 h 45 UTC, prochaine possible après le 16/11 à
02:41 PST (10 h 41 UTC, 11 h 41 à Paris). Restent à créer, dans l'ordre : VYG voyage (complète le Pack
Voyage), puis VTR leasing et CAR voiture (complètent le Pack Ma voiture). RBS remboursements-sante sauté
(point **bloquant** de `QUESTIONS.md` : données de santé).

## Lot du 17/11/2026, 07 h 47 UTC (file `gumroad-priorite.md`, Pack Étudiant en tête)

Brouillons **non publiés**, fiches remplies (permalien, résumé, catégorie, tags, détails, reçu, bouton, lien
vers `/connexion/`, couverture). Identifiants **non ajoutés** à `PRODUITS`.

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| PHR | planner | 6uyeEBR91feI1tM2Wbij8Q== | /l/planner-horaire | 15 € | **en vente** (clé activée et publié le 17/11/2026, 08 h 00 UTC) |
| PGS | lecture | cfXnYcVohgvMwrn0ONglsQ== | /l/suivi-lecture | 12 € | **en vente** (clé activée et publié le 17/11/2026) |
| NTS | notes | mfJW49fm4F0bQ7rUSdY8Kw== | /l/notes-moyennes | 12 € | **en vente** (clé activée et publié le 17/11/2026) |
| CAN | candidatures | 3hYVauouIDMw3cQ-RA5gCQ== | /l/candidatures-etudes-stages-alternance | 12 € | **en vente** (clé activée et publié le 17/11/2026) |
| MMR | memoire | -JA7LGCBFecmAERfqUDnZQ== | /l/planning-memoire | 15 € | **en vente** (clé activée et publié le 17/11/2026) |
| CAR | voiture | -cFP8vq3TQIStzfF1gSA-w== | /l/carnet-voiture | 13 € | **en vente** (clé activée et publié le 17/11/2026) |

Catégorie « Self Improvement » (la fiche `planner/gumroad.md` n'en donne pas) ; détail « Pour » ajouté :
étudiants, cadres, freelances. **Limite Gumroad atteinte** à la 2e création : prochaine possible le 17/11 à
00:15 PST (09:15 à Paris). Reprise à 09:16 : PGS, NTS, CAN, MMR et CAR créés (08 h 16-08 h 22 UTC). Boutons du reçu
raccourcis à 26 caractères au plus (limite Gumroad) : « Ouvrir mon suivi » (PGS), « Ouvrir mon carnet » (CAR).
Nouvelle limite atteinte sur la fiche du Pack Freelance : prochaine création à 09:38 (Paris), reprise programmée
pour PFG puis PVY.

### Fiches de packs du 17/11/2026, 08 h 40 UTC

Brouillons **non publiés** ; identifiants **non ajoutés** à `PACKS`. Avant publication : clé de licence **et**
versions « Pack » et « Pack évolutif » (prix ci-dessous), à ajouter par Quentin.

| Code | Pack | Identifiant Gumroad | Permalien | Pack | Pack évolutif | Statut |
|------|------|---------------------|-----------|------|---------------|--------|
| PET | Pack Étudiant | YtS6AIhqXdCedt-AqQtjmw== | /l/pack-etudiant | 69 € | 87 € | **en vente** (clé, versions et publication le 17/11/2026) |
| PFG | Pack Freelance : chiffrer, facturer, encaisser | TdGXvyeaHjN_iKZ4zHr9gw== | /l/pack-freelance-gestion | 118 € | 148 € | **en vente** (clé, versions et publication le 17/11/2026) |

| PVY | Pack Voyage | Kwfo3TDSuJWfngx4ZTJ4xQ== | /l/pack-voyage | 25 € | 34 € | **en vente** (clé, versions et publication le 17/11/2026) |
| PVT | Pack Ma voiture | nVivzNvD6qcdSi5wf1UqXQ== | /l/pack-voiture | 22 € | 31 € | **en vente** (clé, versions et publication le 17/11/2026) |

PVY et PVT créés à 10 h 54 UTC. **Limite Gumroad atteinte** sur Stocks et inventaire (STK) : prochaine création
le 17/11 à 23:48 PST (18/11 à 08:48, Paris). Reprise programmée le 18/11 à 08:50 : STK, TVA (publication après
accord de Quentin sur les valeurs « à vérifier », `QUESTIONS.md` § T44), CMP, RPS, MSC.

## Lot du 18/11/2026

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| STK | stocks | 4yl9UwCwQPGWahkhI0oJUA== | /l/stocks-inventaire | 25 € | **en vente** (créé à 07 h 51 UTC, clé activée et publié le 18/11/2026) |

Suivi de TVA refusé à 07 h 51 UTC (limite Gumroad) : prochaine création à 09:17 (Paris), reprise programmée à 09:18
pour TVA, CMP, RPS, MSC.

Reprise du 18/11/2026 (session « Sans voiture à Tassin », demande de Quentin « publie tout ce qui a une clé ») :

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| SVT | sans-voiture | 1DfML3czjZu5bg95z3KuRg== | /l/simulateur-vivre-sans-voiture | 9 € | **en vente** (clé vérifiée, publié le 18/11/2026) ; pack Ma voiture passé à 28 € |
| TVA | tva | aGMrUCFVZ9yzLWfaNIWQ1w== | /l/suivi-tva | 19 € | **en vente** (clé vérifiée, publié le 18/11/2026) ; tags « gestión » et « comptabilité » : Gumroad garde les accents malgré la mise à jour (à corriger dans l'éditeur) |
| CMP | competition | 1evFhHOrqZyrgIdg9T483A== | /l/odhsh | 49 € | brouillon **non publié** : clé active mais fiche inachevée (ni couverture, ni résumé, ni catégorie, ni tags, ni reçu, permalien par défaut) |

Doublon `Xw7qeUhC65CrQW-X8XjqVQ==` (« DOUBLON À SUPPRIMER – Vivre sans voiture », /l/wdipoh) créé par erreur le 18/11 :
absent de la liste des produits à 09 h 40, supprimé par Quentin.

### Suite du 18/11/2026

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| TVA | tva | aGMrUCFVZ9yzLWfaNIWQ1w== | /l/suivi-tva | 19 € | **en vente** (créé ici, publié et mis en vente par une autre session, PR #157) |
| CMP | competition | 1evFhHOrqZyrgIdg9T483A== | /l/gestion-competition | 49 € | **en vente** (18/11/2026) |
| RPS | repas | EnpmgktOylLJZJST9_Tfhg== | /l/repas-liste-de-courses | 13 € | **en vente** (18/11/2026) |
| MSC | musculation | 1T1zE6319ZF9qexKr8Kzzw== | /l/carnet-musculation-cross-training | 19 € | **en vente** (18/11/2026) |
| APD | appel-decouverte | NOhwt805chMWKwJGEDhgJQ== | /l/preparateur-appel-decouverte | 12 € | **en vente** (18/11/2026) |

Hors de cette session : deux brouillons « Vivre sans voiture » créés le 18/11 par une autre session ; l'un est publié
(`1DfML3czjZu5bg95z3KuRg==`), l'autre a disparu. Pack Ma voiture passé à 28 € (3 templates) sur Gumroad.

## Lot du 19/11/2026 (rang 14 de la file : Pack Freelance « trouver ses clients »)

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| PRS | prospection | 7Ie2c3Qgcxkl1coobiiNXg== | /l/pipeline-prospection | 25 € | **en vente** (19/11/2026) |
| PCM | propositions | N9GYtihcDeqRncRUYwVwew== | /l/propositions-commerciales | 19 € | **en vente** (19/11/2026) |
| KRF | references-plaquette | Y_zjhtlT4nxXqSdqeT_mEA== | /l/kit-references-plaquette | 19 € | **en vente** (19/11/2026) |
| CED | calendrier-editorial | qUwb0nm4TaFmXgiSoc2aJA== | /l/calendrier-editorial | 15 € | **en vente** (19/11/2026) |
| CND | appels-offres | q9_HDtnCNGmEe4PrNEOQyA== | /l/suivi-appels-offres | 15 € | **en vente** (19/11/2026) |
| CHT | suivi-chantier | 78_8FuKW6L-Dk5kT50W8-Q== | /l/suivi-chantier-lot | 40 € | **en vente** (19/11/2026) |
| RDE | doe | rusN6tG2fwT6JE_JZMEZIA== | /l/registre-doe | 29 € | **en vente** (19/11/2026) |
| STR | sous-traitants | 6skYhUNcKgwFwua1a56TVw== | /l/conformite-sous-traitants | 29 € | **en vente** (19/11/2026) |
| CNG | conges | gJVooOi5p2lDuVx2azvvtA== | /l/suivi-conges-absences | 19 € | **en vente** (19/11/2026) |
| NDF | notes-de-frais | vI2luLWgaztzc9s7FcujWQ== | /l/notes-de-frais | 15 € | **en vente** (19/11/2026) |

Ajustements Gumroad : tag « proposition-commerciale » (23 caractères) ramené à « proposition » ; bouton du reçu KRF
« Ouvrir mon kit » (limite de 26 caractères) ; catégorie PCM « Marketing & Sales » (la fiche indiquait
`business-and-money/sales`, absente de Gumroad).

Limite Gumroad atteinte sur CND à 07:58 UTC, reprise à 09:20 (Paris) : CND, CHT, RDE, STR, CNG, NDF créés. Nouvelle limite sur ARD
(Onboarding) : prochaine création le 20/11 à 08:48 (Paris), reprise programmée à 08:50. Tags raccourcis à 20 caractères :
« situations-travaux » (CHT), « vigilance » (STR), « indemnites-km » (NDF) ; boutons du reçu « Ouvrir mon chantier » (CHT),
« Ouvrir mes congés » (CNG).

## Lot du 20/11/2026 (packs complets, puis Pack Petite entreprise)

Brouillons **non publiés** ; identifiants **non ajoutés** à `PRODUITS` ni `PACKS`.

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| PFC | Pack Freelance : trouver ses clients | jE3iyCKKK07ALZrBhP7j_w== | /l/pack-freelance-clients | 97 € (évolutif 122 €) | **en vente** (20/11/2026) |
| PBT | Pack Chef de projet BTP | Oi7gqrAFzTtGi5bCk205ZA== | /l/pack-chef-de-projet-btp | 192 € (évolutif 240 €) | **en vente** (20/11/2026) |
| ARD | Onboarding et offboarding salarié | u_RxsaNkRuszAnjeMFxKZw== | /l/onboarding-offboarding | 19 € | **en vente** (20/11/2026) |
| TDB | Tableau de bord de pilotage PME | qzhJTzOWF59ZJo1a1Xbetg== | /l/tableau-de-bord-pme | 39 € | **en vente** (20/11/2026) |
| ENP | Entretiens annuels et professionnels | iOZ0cB8ONCrvvkxMdbL7BQ== | /l/entretiens-annuels-professionnels | 19 € | **en vente** (20/11/2026) |

Tag « entretien-professionnel » (23 caractères) ramené à « entretien-pro » ; bouton du reçu ENP « Ouvrir mes entretiens ».
**Limite Gumroad atteinte** sur PRC (Gestion de parc informatique) : prochaine création le 20/11 à 09:45 (Paris), reprise
programmée à 09:46 pour le pack Moyens généraux.

### Suite du 20/11/2026 (pack Moyens généraux)

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| PRC | Gestion de parc informatique | gykL5ZVrrICGHSLM0V3xlQ== | /l/parc-informatique | 35 € | **en vente** (20/11/2026) |
| VHC | Gestion de flotte de véhicules | a212qy8CvDD90dc-7gV5NQ== | /l/gestion-flotte | 39 € | **en vente** (20/11/2026) |
| GMA | Maintenance préventive (GMAO légère) | MAPRhk5_um6ZexYxe09jFw== | /l/maintenance-preventive | 39 € | **en vente** (20/11/2026) |
| VRF | Vérifications réglementaires | Psy92JPZ8s82uwzImkxZZg== | /l/verifications-reglementaires | 35 € | **en vente** (20/11/2026) |
| SDR | Réservation de salles et bureaux | JfjqpZBC0Qk1T2ouOdMcNQ== | /l/reservation-salles | 19 € | **en vente** (20/11/2026) |

Tags raccourcis : « maintenance-prev » (GMA), « verifications », « registre-securite » (VRF) ; boutons du reçu « Ouvrir le planning »
(SDR). **Limite Gumroad atteinte** sur BSC (Bascule) : prochaine création le 21/11 à 08:51 (Paris), reprise programmée à 08:53.

## Pack Budget perso et famille (PBF) · brouillon créé le 21/11/2026, 08 h 05 UTC

| Code | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|------|------|---------------------|-----------|------|--------|
| PBF | budget-perso-famille | FbVA2eJXNqKeGcjM5sA1aQ== | /l/pack-budget-perso-famille | 47 € (évolutif 59 €) | **publié le 22/11/2026** (clé de licence vérifiée, `is_licensed` true ; versions « Pack » et « Pack évolutif » activées par Quentin) ; site déjà en vente (`PACKS.PBF`) |

À la publication : `gumroad: 'FbVA2eJXNqKeGcjM5sA1aQ=='` et `permalien: 'pack-budget-perso-famille'` dans `PACKS.PBF`
(`netlify/lib/packs.mjs`), `node outils/packs/generer.mjs`, tests, PR de mise en vente.

## Vague du 22/11/2026 (10 brouillons, vers 11 h 45 UTC)

Créés depuis `<slug>/gumroad.json` et `packs/gumroad-packs.json`, sans publication. Ajouts par rapport aux fiches :
paragraphe et ligne « Essai : 14 jours gratuits, sans carte », et ligne d'essai dans le reçu (modèle de la fiche SDR) ;
lien de contenu `https://qm-engineering.fr/connexion/`. Libellés de bouton raccourcis à 26 caractères au plus (PRK
« Ouvrir mes parcs », BSC « Ouvrir ma bascule », ACH « Ouvrir les achats », CDX « Ouvrir mes remerciements ») ;
tag `maintenance-preventive` remplacé par `maintenance-prev` (PRK) et `rituel` par `routine` (RVH), Gumroad ayant
transformé `rituel` en `ritüel`. Couvertures non ajoutées (comme les précédents brouillons).

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| PPE | Pack Petite entreprise | hHV1OaACgMmSJW0Vkv0SXQ== | /l/pack-petite-entreprise | 164 € (évolutif 205 €) | **en vente** (22/11/2026, sans versions « Pack » / « Pack évolutif » sur Gumroad) |
| PCA | Pack Commerçant et artisan | YqkUp-9uupBcFHTAAjlkQg== | /l/pack-commercant-artisan | 95 € (évolutif 119 €) | **en vente** (22/11/2026, sans versions « Pack » / « Pack évolutif » sur Gumroad) |
| RVH | Revue hebdomadaire et journal de bord | 4avh-xwvvFj0eRmC4rqDcg== | /l/revue-hebdomadaire | 12 € | **en vente** (22/11/2026) |
| CRS | Plan d'entraînement course à pied | AGzHi8ozc6S4vQwmvGmOPA== | /l/plan-entrainement-course-a-pied | 15 € | **en vente** (22/11/2026) |
| DMN | Déménagement | eeYVGKI0XJJMFQGwKEMl1Q== | /l/demenagement | 12 € | **en vente** (22/11/2026) |
| CDX | Cadeaux reçus et remerciements | MCs3LoKvVl7DtQhtn_dWTA== | /l/cadeaux-remerciements | 12 € | **en vente** (22/11/2026) |
| CTR | Contrats fournisseurs et échéances | AcRfb_xMr-mqRGpwNLgotw== | /l/contrats-fournisseurs | 25 € | **en vente** (22/11/2026) |
| PRK | Pilotage de parcs multi-sites | hOn6wGUScmPpb--BuJTl-g== | /l/pilotage-parcs-multi-sites | 49 € | **en vente** (22/11/2026) |
| BSC | Pilotage d'une journée de bascule | xH5b6U76Zzjy5ADJBYu03g== | /l/pilotage-bascule | 29 € | **en vente** (22/11/2026) |
| ACH | Demandes d'achat et fournitures | qdpoGVR4hsFttsxDiKTSyw== | /l/demandes-achat-fournitures | 19 € | **en vente** (22/11/2026) |

À la publication (règle 7 de `gumroad-priorite.md`) : identifiants dans `PRODUITS` (templates) ou `PACKS` (PPE, PCA),
`mettre-en-vente.py`, fiche de prise en main de l'essai pour chaque template (`netlify/lib/essais-prise-en-main.mjs`,
sinon `npm test` échoue), pages des packs régénérées, tests, PR de mise en vente.

## Vague du 23/11/2026 (6 brouillons, vers 11 h 55 UTC)

Créés par la reprise programmée (limite Gumroad libérée le 23/11 à 12 h 47, Paris), depuis `packs/gumroad-packs.json`
régénéré sur `main` du 23/11 (compositions issues de la rationalisation #225 et de la fusion F1 #246) et
`garde-manger/gumroad.json`. Fiches des packs sur le modèle de PPE et PCA ; Garde-manger avec paragraphe, ligne de
détail et ligne de reçu de l'essai. Catégorie `food-and-cooking` de la fiche GRD inexistante sur Gumroad : remplacée
par `self-improvement` (celle de Repas de la semaine). Aucune couverture.

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| PMG | Pack Moyens généraux (10 templates) | 1CYQ2oN8TLxj6g8e44Kw9g== | /l/pack-moyens-generaux | 223 € (évolutif 279 €) | **en vente** (23/11/2026, sans versions « Pack » / « Pack évolutif ») |
| PXP | Pack Exploitation et maintenance (4 templates) | 6pupGzmPEgp_aHGFUAWNxA== | /l/pack-exploitation | 95 € (évolutif 119 €) | **en vente** (23/11/2026, sans versions « Pack » / « Pack évolutif ») |
| PMR | Pack Vie à deux (6 templates) | C2H9t1xP_lZgL5YglwRfbA== | /l/pack-vie-a-deux | 79 € (évolutif 99 €) | **en vente** (23/11/2026, sans versions « Pack » / « Pack évolutif ») |
| PFM | Pack Forme (5 templates) | tJE8UvI9P1QAjGsqyFFe2g== | /l/pack-forme | 58 € (évolutif 73 €) | **en vente** (23/11/2026, sans versions « Pack » / « Pack évolutif ») |
| PPR | Pack Productivité perso (5 templates) | DGl_v1KCgWfTxbstgh_PWw== | /l/pack-productivite | 54 € (évolutif 68 €) | **en vente** (23/11/2026, sans versions « Pack » / « Pack évolutif ») |
| GRD | Garde-manger et dates de péremption | NgehMPonwFhDQl_wIgF8XA== | /l/garde-manger-dates-peremption | 12 € | **en vente** (23/11/2026) |

À la publication : `gumroad` et `permalien` dans `PACKS` (packs) ou `PRODUITS` + permalien dans `TEMPLATES` (GRD),
`mettre-en-vente.py "garde-manger:12 €:garde-manger-dates-peremption:T09"` (retire aussi « Bientôt en vente » de la
démo), fiche de prise en main GRD dans `essais-prise-en-main.mjs`, compteur perso du test d'essai, meta description
≤ 160 caractères, générateurs (essai, connexion, packs, données structurées, sitemap), tests, PR de mise en vente.

## Vague du 24/11/2026 (4 brouillons, vers 08 h 30 UTC, file quotidienne)

Rang 18 de `gumroad-priorite.md` (Pack Propriétaire). Fiches depuis `docs/templates/communication/<slug>/gumroad.json` :
permalien, catégorie, résumé, tags, détails, reçu, bouton, lien vers `/connexion/`, couverture. **Brouillons non
publiés**, identifiants **non ajoutés** à `PRODUITS` (règle 4). Clés activées par Quentin ; **publiés le 24/11/2026** et mis en
vente sur le site le même jour (identifiants dans `PRODUITS`, essai 14 jours).

| Préfixe | Slug | Identifiant Gumroad | Permalien | Prix | Statut |
|---------|------|---------------------|-----------|------|--------|
| SJR | location-saisonniere | ZaouZbVb6UFX-RhQ5SoPFw== | /l/location-saisonniere | 25 € | publié, en vente (24/11) |
| ENT | entretien | zVzaMLQH4U6jK-OgqPPpeA== | /l/entretien-maison | 12 € | publié, en vente (24/11) |
| GST | gestion-locative | CkLescudHVhLiY3Az2CNsg== | /l/gestion-locative | 20 € | publié, en vente (24/11) |
| CPR | copropriete | renWMolXr2qZZPKpWtlnnA== | /l/charges-ag-copropriete | 15 € | publié, en vente (24/11) |

Écart avec la fiche : tag `proprietaire-bailleur` (21 caractères, refusé par Gumroad) remplacé par `proprio-bailleur`
(GST). Gumroad accentue `copropriété` et `propriétaire` (CPR). Limite atteinte (6 créations le 23/11 vers 11 h 55 UTC
et 4 ce matin) : prochaine création possible le 24/11 vers 12 h 55 (Paris).

## Vague du 24/11/2026, soir (6 brouillons, vers 18 h 45 UTC, demande de Quentin « crée les brouillons des 10 premiers »)

Rangs 19, 20 et 22 de `gumroad-priorite.md`. Fiches depuis `docs/templates/communication/<slug>/gumroad.json`, avec en plus le
paragraphe, la ligne de détail et la ligne de reçu de l'essai gratuit (les 9 templates sont perso ou pro, donc ouverts à
l'essai dès leur mise en vente). Boutons raccourcis à 26 caractères et tags à 20 (limites Gumroad). Pack Propriétaire :
fiche de `packs/gumroad-packs.json` (9/9 en vente), au prix « Pack » avec le paragraphe « Templates ajoutés plus tard :
inclus », comme PPE et PCA ; catégorie Real Estate ; pas de couverture. **Brouillons non publiés**, identifiants
**non ajoutés** à `PRODUITS` / `PACKS` (règle 4). Clés activées par Quentin ; **publiés le 24/11/2026 au soir** et mis en
vente sur le site le même jour (identifiants dans `PRODUITS` et `PACKS`, essai 14 jours pour les 5 templates).

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| PPB | Pack Propriétaire (9 templates) | 6t2dFMV7m7ZFZi9WCufCbA== | /l/pack-proprietaire | 131 € | publié, en vente (24/11) |
| SBV | Subventions | G7arZe0pxGazVy5-3XgvEg== | /l/subventions-association | 25 € | publié, en vente (24/11) |
| BNV | Bénévoles et planning des créneaux | N6EbHSaltmNDn25dK6MqaQ== | /l/benevoles-planning-creneaux | 19 € | publié, en vente (24/11) |
| AGS | Assemblée générale et vie statutaire | E2646FHpnUNH_Q7KS43Ylg== | /l/assemblee-generale-association | 19 € | publié, en vente (24/11) |
| PRG | Progression pédagogique | UyQhzM7uwEOVCI-QjMJP0Q== | /l/progression-pedagogique | 15 € | publié, en vente (24/11) |
| QZZ | Banque de questions et quiz | LmF33uw6vlpiC0CrcqnQPQ== | /l/banque-questions-quiz | 19 € | publié, en vente (24/11) |

Limite Gumroad atteinte à la 7e création (Emploi du temps d'établissement) : « after November 24 at 11:47 PM PST »,
soit le 25/11 à 08:47 (Paris). Restent EDT, ANM, FRM, PTG, programmés le 25/11 à 09:15 (Paris).

## Vague du 25/11/2026 (agent Gumroad, passage quotidien)

Écart du jour (`node outils/gumroad/ecart.mjs`) : AEC, EDT, ANM, FRM, PTG et le Pack Associations et clubs (PAS). Gumroad
n'a accepté qu'une création à 08 h 57 puis trois à partir de 09 h 40 (limite glissante de 10 par 24 h) ; ANM et PAS
sont refusés jusqu'à 19 h 38 (Paris), reprise programmée à 19 h 45. Fiches : `<slug>/gumroad.json` (AEC :
`auto-ecole/gumroad.md`, reçu raccourci sous 500 caractères), paragraphe, ligne de détail et ligne de reçu de l'essai
ajoutés, couverture ajoutée. Tags réécrits par Gumroad : `auto-école`.

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| AEC | Gestion d'auto-école | orao9JfHB37GPMbC8DMOZA== | /l/gestion-auto-ecole | 45 € | **en vente** (25/11/2026) |
| EDT | Emploi du temps d'établissement | -QR6i4YdVpKiitm12RP6Ag== | /l/emploi-du-temps-etablissement | 45 € | **en vente** (25/11/2026) |
| FRM | Matrice compétences et formations | C4nN47ATR7v4pbDgAb7xRQ== | /l/matrice-competences-formations | 25 € | **en vente** (25/11/2026) |
| PTG | Calendrier du potager | ufjDjj77mM7DcT2U36eugw== | /l/calendrier-potager | 13 € | **en vente** (25/11/2026) |
| ANM | Suivi d'un animal de compagnie | qTRUd4Yu81y5L2aUm3_BXA== | /l/suivi-animal-compagnie | 12 € | **en vente** (27/11/2026) |
| PAS | Pack Associations et clubs | DhT6c4E8Oxyl2FLStzkI5A== | /l/pack-associations | 156 € | **en vente** (27/11/2026) |

## Vague du 26/11/2026 (agent Gumroad, passage quotidien)

Décisions de Quentin du 25/11 : Gestion de classe, Suivi du bébé et Remboursements santé vendus tels quels. Fiches
`docs/…/gumroad.json` avec paragraphe, détail et reçu de l'essai ; couverture et lien `/connexion/` ajoutés. Corrections :
bouton CSE « Ouvrir ma classe » (26 caractères max), tag RBS « finances-perso ». Tags réécrits par Gumroad : `bébé`, `santé`.

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| CSE | Gestion de classe | N0d_juDeqcKyEc39Hjhtxw== | /l/gestion-classe | 25 € | **en vente** (27/11/2026) |
| BBE | Suivi du bébé | N0y4vz6Fr5o-N3RegOv6ug== | /l/suivi-bebe | 13 € | **en vente** (27/11/2026) |
| RBS | Remboursements santé | 0RqWTv8TckHFj_8bbMmo5Q== | /l/remboursements-sante | 12 € | **en vente** (27/11/2026) |

## Vague du 27/11/2026 (agent Gumroad, packs devenus complets)

Fiches `packs/gumroad-packs.json` (une version, « Templates ajoutés plus tard : inclus »), lien `/connexion/`,
bouton « Ouvrir mon pack ». Aucune couverture : pas d'image `packs-<slug>-couverture.png` sur le site. Tag réécrit : `pédagogie`.

| Code | Produit | Identifiant Gumroad | Permalien | Prix | Statut |
|------|---------|---------------------|-----------|------|--------|
| PNS | Pack Écoles et formateurs | ShSmzOm_zm-_El2YWLbgYg== | /l/pack-enseignant | 111 € | **en vente** (27/11/2026) |
| PFA | Pack Maison et famille | 99eGWGaue9QqJFk_Rh_4SA== | /l/pack-famille | 67 € | **en vente** (27/11/2026) |
| PAR | Pack Papiers et décisions d’argent | M6p4-RqavJe9FM9mxSsokw== | /l/pack-argent | 60 € | **en vente** (27/11/2026) |

## Passage du 07/12/2026 : écarts relevés (aucune publication, aucune création)

| Produit | Identifiant Gumroad | Permalien | État | Suite |
|---------|---------------------|-----------|------|-------|
| Pilote de projets · Gantt, budget, équipe (QME) | K5sHgIFTc5n0kwhszLr58Q== | /l/pilote-de-projets | **brouillon non référencé** : 59 € lancement puis 79 €, couverture présente, aucun template `projets` dans `templates/`, `PRODUITS` ni `catalogue/` | pas publié ; origine et prix à confirmer par Quentin |
| Aménagement de Van (VAN) | — | — | prêt (`ecart.mjs`), **sans fiche** : fiche partenariat « QME × Le Van à la Française » à appliquer après accord de Quentin (`partenariats/README.md` § Proposition pour Gumroad) | fiche non créée avant son accord |
