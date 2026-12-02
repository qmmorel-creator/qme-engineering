# Partenariats influenceurs : templates sponsorisés « QME × <nom> »

Créé le 01/12/2026 (demande de Quentin via le GOD). Premier partenariat : Angélique Benoit (« Le van à la française »)
sur **Aménagement de Van** (`VAN`, `templates/amenagement-van/`, PR #415), et non sur le Planificateur de voyage
(décision de Quentin du 01/12/2026). Tant que le template n'est pas sur `main`, rien ne s'affiche ; après sa fusion,
relancer les trois générateurs ci-dessous (le test l'exige dès que `catalogue/amenagement-van/` existe).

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

## Catalogue : filtre « Partenariat » et badge sur la vignette

- Bouton « Partenariat » du sélecteur « Tous / Professionnel / Vie personnelle » de `templates/index.html`, écrit par
  le générateur entre les marqueurs `PARTENARIAT-FILTRE-*` avec les slugs actifs (`data-slugs`), absent s'il n'y a aucun
  partenariat actif. Il affiche directement la liste des templates partenaires, en vente ou en préparation
  (`?pour=partenariat`).
- La pastille « QME × <nom> » se pose sur la vignette des cartes du catalogue et des packs (`.sur-vignette`).
- Page du template : ni mention d'accord ni autre modèle proposé (décision du 01/12/2026).

## Droits à l'image

`photo` et `logo` à `null` : le bloc s'affiche sans aucun visuel. Le Van à la Française (01/12/2026, à la demande de
Quentin) : photo = photo de profil de sa chaîne YouTube `@levanalafrancaise`, logo = logo « LVAF » de son site
`levanalafrancaise.com`, enregistrés dans `assets/partenaires/` (`van-a-la-francaise-photo.webp` 400 px,
`van-a-la-francaise-logo.webp` 256 px). Son accord écrit du 01/12 (message `1a2310a2bf325766`) porte sur l'outil, pas
explicitement sur ses images : le lui faire confirmer par écrit. En cas de refus, remettre `photo` et `logo` à `null`
et relancer les générateurs.
Réseaux (relevés sur son site le 01/12/2026) : site, YouTube, Instagram `le_van_a_la_francaise`. Patreon : présent dans
le menu de son site mais sans adresse lisible, `url: null` tant qu'elle ne l'a pas donnée.

## Mention de transparence (décision de Quentin du 01/12/2026)

- Étiquette **« Partenariat »** seulement, **jamais « Partenariat rémunéré »**, ni le mot « rémunéré » dans les textes
  (contrôlé par le générateur et le test).
- Pas de phrase juridique dans le bloc (décision de Quentin du 01/12/2026 : page pour les clients, ton vivant et
  incitatif) ; l'étiquette « Partenariat » suffit. `mentionDetail` reste possible mais n'est pas utilisé.
- Côté créatrice : ses publications qui présentent le template portent la mention « Publicité » ou « Collaboration
  commerciale » (loi n° 2023-451 du 9 juin 2023 sur l'influence commerciale).

## Proposition pour Gumroad (à appliquer par l'agent Gumroad après accord de Quentin)

1. **Nom** : suffixe « Aménagement de Van · QME × Le Van à la Française » (le nom du template reste en tête pour
   la recherche Gumroad).
2. **Bloc en tête de description** :
   > **QME × Le Van à la Française** · *Partenariat*
   > La méthode d'Angélique Benoit, créatrice du « Van à la française », dans un outil pensé avec elle : 10 étapes,
   > 270 tâches, un calendrier de 87 jours et ses vidéos au bon moment. Vous ouvrez, vous suivez, vous cochez : votre van
   > prend forme, semaine après semaine.
3. **Couverture 1280 × 720** : pastille « QME × Le Van à la Française » et étiquette « Partenariat » en haut à droite, sans photo ni logo, exemple `amenagement-van-couverture-gumroad-exemple.png`, rendu par
   `couverture-gumroad.html` (paramètres `img`, `nom`, `mention`) avec Playwright à 1280 × 720.

## Captures (01/12/2026)

`captures/` : `catalogue-1280.png`, `catalogue-390.png`, `detail-1280.png`, `detail-390.png`, faites sur un assemblage
local de la PR #415 (template) et de ce système, avant fusion du template. « Mon espace » n'est pas capturé (compte
connecté nécessaire) ; la donnée est vérifiée par le test.
