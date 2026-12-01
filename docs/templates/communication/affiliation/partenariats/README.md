# Partenariats influenceurs : templates sponsorisés « QME × <nom> »

Créé le 01/12/2026 (demande de Quentin via le GOD). Exemple : Angélique Benoit (« Le van à la française ») et le
Planificateur de voyage (`VYG`, `templates/voyage/`).

## Source unique et génération

- **Données** : `assets/partenaires.json` (slug du template, code produit, nom affiché, personne, rôle, texte,
  mention de transparence, photo, logo, réseaux, date de début, actif).
- **Générer** : `node outils/partenaires/generer.mjs && node outils/connexion/generer.mjs && node outils/packs/generer.mjs`
  - `assets/partenaires.js` : pastille « QME × <nom> » posée sur les cartes du catalogue (`/templates/`, `/perso/`,
    `/pro/`, tuiles de thème) et des packs, chargé par `assets/site.js` ;
  - `catalogue/<slug>/index.html` : pastille dans l'en-tête et bloc « Partenariat » sous l'en-tête, en HTML statique,
    entre les marqueurs `PARTENARIAT-*` (retirés si `actif: false`) ;
  - « Mon espace » (`connexion/`, `packs/espace/`, panneau « Mes templates ») : champ `partenaire` des produits.
- **Styles** : `assets/partenaires.css` (charte Bauhaus adoucie « Papier »). Contrôle : `outils/templates/partenaires.test.mjs`.

## Droits à l'image

`photo` et `logo` restent `null` tant que la personne n'a pas donné son **accord écrit pour ses images** : le bloc
affiche ses initiales dans un cadre en pointillés. L'accord d'Angélique du 01/12/2026 (message `1a2310a2bf325766`)
porte sur la construction de l'outil « Aménagement de Van », **pas sur sa photo ni son logo**. Fichiers reçus :
`assets/partenaires/<id>-photo.webp` et `<id>-logo.webp` (carrés, 400 px), chemins à mettre dans le JSON.
Réseaux : seuls les liens publics vérifiés sont mis (`url: null` = non affiché). Vérifié : YouTube
`https://www.youtube.com/@levanalafrancaise`. Instagram et Patreon : liens exacts à demander à Angélique.

## Mention de transparence (loi n° 2023-451 du 9 juin 2023 sur l'influence commerciale)

- Sur le site (proposée, appliquée dans l'exemple) : étiquette **« Partenariat rémunéré »** en tête du bloc et sous la
  pastille (infobulle), et la phrase : « Partenariat rémunéré : Angélique Benoit est rémunérée par QME sur les ventes de
  ce template. Elle n'a pas accès à vos données. » Aucun taux.
- Si le partenariat n'est pas rémunéré (aucune commission ni avantage) : `remunere: false`, mention « Partenariat ».
  Attention : des codes d'accès offerts sont un avantage en nature ; dans ce cas « Partenariat rémunéré » reste la
  formulation prudente.
- Côté créatrice : ses publications qui présentent le template portent la mention « Publicité » ou « Collaboration
  commerciale » (obligation de l'influenceur, art. 5 de la loi), de façon claire et pendant toute la publication.

## Proposition pour Gumroad (à appliquer par l'agent Gumroad après accord de Quentin)

1. **Nom** : suffixe « Planificateur de voyage · QME × Le Van à la Française » (le nom du template reste en tête pour
   la recherche Gumroad).
2. **Bloc en tête de description** :
   > **QME × Le Van à la Française** · *Partenariat rémunéré*
   > Méthode co-construite avec Angélique Benoit, créatrice du « Van à la française ». Testée sur la préparation d'un
   > vrai road trip de cinq jours en Catalogne, ses retours de terrain ont donné la version 2 (prise en main en trois
   > gestes, frise de chaque journée, carte des étapes, code couleur de ce qui reste à réserver).
   > Angélique Benoit est rémunérée par QME sur les ventes de ce template.
3. **Couverture 1280 × 720** : pastille en haut à droite, exemple `voyage-couverture-gumroad-exemple.png`, rendu par
   `couverture-gumroad.html` (paramètres `img`, `nom`, `mention`) avec Playwright à 1280 × 720.

## Captures (01/12/2026)

`captures/` : `catalogue-1280.png`, `catalogue-390.png`, `detail-1280.png`, `detail-390.png`, `pack-1280.png`,
`pack-390.png`. « Mon espace » n'est pas capturé (compte connecté nécessaire) ; la donnée est vérifiée par le test.
