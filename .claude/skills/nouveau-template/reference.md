# Référence technique des templates QME

## Architecture

```
templates/<slug>/          application (statique, non indexée : en-tête dans netlify.toml)
  index.html               coquille : #racine, #toast, <dialog id="modale">, scripts
  app.css                  charte Bauhaus de l'application
  donnees.js               base intégrée (window.BASE)
  app.js                   état, règles pures, synchronisation, vues, actions
  manifest.webmanifest, sw.js, icone.svg, icone-180/192/512.png
templates/index.html       catalogue public (indexé)
connexion/index.html       portail acheteurs (PRODUITS côté client)
netlify/functions/templates.mjs     branchement Netlify Blobs (store « templates-donnees »)
netlify/lib/templates-acces.mjs     codes, licences Gumroad, API ; PRODUITS côté serveur
outils/templates/          tests, serveur local, génération de codes
```

## Accès et données

- **Clé de licence Gumroad** (`XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX`, hexadécimal) : vérifiée à chaque
  connexion par `POST https://api.gumroad.com/v2/licenses/verify` (`product_id`, `license_key`,
  `increment_uses_count=false`) ; remboursé, contesté ou rétrofacturé → 403. Convertie en code interne
  déterministe (HMAC) : mêmes données sur tous les appareils.
- **Code interne** `PRE-XXXX-XXXX-XXXX-XXXX` : 40 bits aléatoires + 40 bits de signature HMAC-SHA256
  (secret `TEMPLATES_SECRET`, jamais changé). Généré à la main par `outils/templates/generer-codes.bat` (tous les préfixes) ou
  `npm run code -- PRE n` pour les accès offerts.
- **API** : `POST /api/templates/connexion {code}` → `{produit, url, jeton, donnees}` ;
  `GET|PUT /api/templates/donnees` avec l'en-tête `x-code: <jeton>` ; `PUT {donnees, base}` renvoie 409
  avec la version du serveur si un autre appareil a écrit depuis `base`.
- **Code administrateur** `ADM-…` (Quentin) : la connexion envoie `{ code, produit: PRODUIT }` ; le
  serveur ouvre l'espace personnel de Quentin pour ce template. Tout nouveau template garde ce `produit`
  dans ses deux appels à `/connexion`.
- **Client** : `session.code` = ce que l'acheteur a saisi (stocké, re-vérifié à chaque ouverture) ;
  `session.jeton` = code interne pour les données. Stockage local : `qme-<pre>-code` (local ou session
  selon « Rester connecté »), `qme-<pre>-cache` (état + jeton + `nonEnvoye`), `qme-<pre>-demo`.
- Enregistrement temporisé (≈ 600 ms) après chaque action ; indicateur Enregistré / Modifié /
  Enregistrement… / Hors ligne / Démo ; renvoi au retour du réseau ; relecture au retour sur l'onglet.

## Ajout à l'écran d'accueil (obligatoire, chaque template)

Décision de Quentin (13/11/2026) : chaque template publié explique comment l'enregistrer sur
l'écran d'accueil d'un téléphone pour l'utiliser comme une application. Référence :
`templates/gantt/app.js`, bloc « Ajout à l'écran d'accueil » (le reprendre tel quel).

- **Au démarrage** (fin de `demarrer()`, `proposerEcranAccueil()`) : fenêtre « Comme une application »
  sur téléphone et tablette (iOS, Android, ou écran ≤ 720 px), après 0,9 s, seulement si aucune autre
  modale n'est ouverte et si la page n'est pas déjà installée (`display-mode: standalone` ou
  `navigator.standalone`). Aussi en démo. Jamais seule sur ordinateur.
- **Contenu** : étapes selon l'appareil. iPhone/iPad : Safari, bouton Partager (sous « ··· » s'il n'est pas
  visible), « Sur l'écran d'accueil », laisser « Ouvrir comme app web », « Ajouter ». Android : Chrome,
  menu ⋮, « Ajouter à l'écran d'accueil » ou « Installer l'application ». Ordinateur : les deux. Si le
  navigateur propose l'installation (`beforeinstallprompt`), bouton « Ajouter à l'écran d'accueil » qui
  ouvre l'invite native. Libellés relevés sur des guides récents, pas sur une page officielle Apple ou
  Google : les revérifier si l'interface change.
- **Boutons** : « Plus tard » (revient au prochain lancement) et « Ne plus afficher » (clé locale
  `qme-<pre>-ecran-accueil` = `masque` ; `installe` après une installation acceptée).
- **Réglages** : groupe « Sur téléphone » avec « Voir comment faire » (`data-action="ecran-accueil"`).
- Le manifeste doit rester `display: standalone` avec les icônes 192 et 512 px.
- Aucune application externe : seule l'invite native du navigateur est utilisée.

## Guide « Comment ça marche » (obligatoire, chaque template)

Décision de Quentin (15/11/2026) : chaque template explique ses grands principes dans une fenêtre
« Comment ça marche ». Référence : `templates/revision/app.js`, bloc « Comment ça marche » (pilote).

- **Contenu** : une phrase d'intro (ce que l'outil fait pour l'utilisateur, ce qui reste à faire), puis
  3 à 5 principes numérotés (`<ol class="tuto">`, titre court + 2 à 4 phrases), puis un encadré `.aide`
  (autres onglets, où sont les données, comment rouvrir le guide). Chaque affirmation est **vérifiée
  dans le code** (règles, seuils, délais) ; les valeurs réglables sont lues dans l'état, jamais écrites en dur.
- **Au premier lancement** : `premiersPas()` à la fin de `demarrer()` (à la place de
  `proposerEcranAccueil()`) ouvre le guide une fois par compte (`E.tutorielVu`, synchronisé, `false`
  dans `etatVide()`), y compris en démo ; la fenêtre « Comme une application » est proposée à sa fermeture.
  Si l'état est vide, le bouton principal lance la première saisie (« Ajouter mon premier … »).
- **Ensuite** : bouton `?` dans l'en-tête, à gauche des réglages (`data-action="tutoriel"`), et groupe
  « Comment ça marche » > « Revoir le guide » dans les réglages.
- **`tutorielVu` doit survivre** au chargement serveur, au cache local, à la démo, à la fusion de conflit,
  à l'import JSON et à « recommencer à zéro » : une normalisation champ par champ (souvent dans `regles.js`)
  le supprime, et le guide reviendrait à chaque ouverture.
- **Typographie** : `&nbsp;` avant « : ; ! ? » et « », après « et dans « 50&nbsp;% », « 6&nbsp;h »
  (sinon un signe isolé en début de ligne sur téléphone). Jamais de remplacement automatique sur le
  code : les ternaires `? :` du JavaScript seraient cassés.
- Si l'écran de bienvenue crée déjà des données, seulement « C'est parti » ; sinon le bouton principal
  lance la première saisie et remplace toute ouverture automatique d'une saisie après la bienvenue.

## Charte (application) : Bauhaus adoucie, variante D « Papier »

**Depuis le 30/11/2026 (décision de Quentin), tout nouveau template est développé directement à la variante D « Papier »** :
les jetons « Pastel » ci-dessous, puis le bloc `docs/production/bauhaus-adouci.css` en fin d'`app.css` (arrondis
`var(--r-doux)`, onglets soulignés, marqueurs géométriques à la place des icônes d'onglets, couleurs adoucies, logo rouge
conservé). Modèle : `templates/habitudes/` (PR #326), suivi : `docs/production/bauhaus-adouci.md`. Les arrondis « grands »
et onglets en pilule décrits plus bas sont **remplacés** par ce bloc ; ne jamais livrer un template en « Pastel » seul.

### Base « Pastel » (13/11/2026)

Décision de Quentin (13/11/2026) : site et templates passent à la variante « Pastel » (maquette
interactive, variante 2). Toujours Bauhaus (formes géométriques, Outfit, couleurs primaires), mais plus doux.
Référence : n'importe quelle application de `templates/` (bloc « Thème Pastel » en fin de `app.css`) et
`assets/site.css` pour le site.

- Jetons (`:root`) : `--papier #FBF7F1`, `--surface #FFFFFF`, `--encre #24221F`, `--texte-2 #514C44`,
  `--discret #6E685F`, `--trait #E4DCCE`, `--rouge #B84A34`, `--jaune #E8B93A`, `--bleu #2E5A88` ;
  fonds teintés `--rose #F8DCD3`, `--beurre #FBEBC2`, `--ciel #D8E4F0`, `--sable #F3EDE3` ; textes sur
  teinte `--rose-texte #8A3322`, `--beurre-texte #6E5310`, `--ciel-texte #22476E`.
- Police Outfit (400 à 800), chiffres tabulaires ; titres 700, interlettrage −0,025em.
- **Filets de 1 px `var(--trait)`**, jamais de cadre noir de 2 px ; **grands arrondis** (boutons en pilule
  `999px`, champs 12 px, cartes et tuiles 16 px, fenêtres 22 px) ; **aucune ombre pleine décalée** :
  au plus une ombre douce (`0 12px 32px rgba(36,34,31,.10)`).
- **Aplats en teintes** : en-têtes de fenêtre et panneau de l'écran de connexion sur `--ciel`, bandeau
  démo et surlignage (`mark`) sur `--beurre`, étiquettes en pilule sur teinte avec le texte foncé
  correspondant. Les couleurs vives (`--rouge`, `--jaune`, `--bleu`) restent pour les données, les
  graphiques, les statuts et les petites formes.
- Onglets : pilule `--beurre` pour l'onglet actif, `--sable` au survol (barre du bas sur téléphone :
  arrondi 16 px).
- Formes Bauhaus (cercle, carré, quart de cercle) pour l'écran de connexion, les états vides, les icônes
  de navigation (rond, grille, barres, triangle), en teintes adoucies (`#E58C74`, `#E8B93A`, `#2E5A88`).
- Le logo garde son rouge `#D9302A` ; son rond central prend la couleur du fond.
- Téléphone : barre d'onglets fixe en bas (5 onglets max), fenêtres en feuille du bas (arrondi en haut),
  cibles ≥ 44 px.
- Couleurs de catégories fixes, dans l'ordre de `BASE.couleurs`, jamais générées.
- Contrastes : texte ≥ 4,5:1 (texte blanc seulement sur `--rouge`, `--bleu` ou `--encre`).

## Mise à jour du site (à chaque nouveau template)

Obligatoire, dans la même PR que le template (la plaquette et la vidéo ne changent pas, les références PDF seulement sur demande) :

- [ ] **Accueil `index.html`** : prix « dès … » de la porte « Templates » si le moins cher change.
- [ ] **Templates en anglais `en/templates/index.html`** : carte du template dans son groupe (Professional /
      Personal life), mention « in French » ; « In preparation » mis à jour.
- [ ] **Avant la mise en vente** (template prêt, fiche Gumroad pas encore publiée) : démo ouverte (pas de
      blocage 404 dans `netlify.toml`), page `catalogue/<slug>/` sans bouton Acheter ni prix, avec « Mise en
      vente prochaine » et la démo en bouton principal, ligne `carte prochaine` dans la liste « En préparation » du catalogue (voir ci-dessous), bandeau
      « Bientôt en vente · Être prévenu de la sortie » dans le bandeau de démo (`.bientot-demo` dans `app.js`
      et `app.css`, lien vers `/catalogue/<slug>/`), bouton « Je suis
      intéressé(e) » (`data-interet="<slug>"`, compteur `/api/interets`, suivi par Quentin sur
      `/admin/interets/` avec son code ADM) (décision de Quentin, 13/11/2026). À la mise en vente, la page et la carte passent au prix et au bouton Acheter, et le lien `.bientot-demo`
      est retiré de la démo (avec un nouveau `?v=` dans `index.html` et `sw.js`).
- [ ] **Catalogue** : page `catalogue/<slug>/index.html` complète (page d'atterrissage : boutons Acheter
      et Démo, captures, FAQ propres au produit) ; carte dans le catalogue de `templates/index.html`
      (section `[data-catalogue]`, décision de Quentin, 13/11/2026). Chaque carte porte `data-slug`,
      `data-pour` (`pro` = Professionnel, `perso` = Vie personnelle), `data-theme` (identifiant d'une puce
      de thème existante) et `style="--c:var(--couleur du thème)"`. En préparation : `<li class="carte
      prochaine">` (nom, phrase, thème, « Bientôt ») dans `.liste-bientot`. En vente : `<li class="carte">`
      (thème, nom, phrase, prix, « Voir le détail ») dans `.vitrine-piste`, retirée de `.liste-bientot`.
      Mettre à jour le compteur de la puce du thème et le sous-titre « N templates · achat unique » (repli sans JS :
      avec JS, `site.js` relit cartes et puces pour construire les vues « Par thème » et « Sommaire » et recalcule
      les nombres ; une puce est donc obligatoire pour que le thème ait son volet). Pas de
      thème d'une seule carte : rattacher le template à un thème voisin, ou créer le thème quand il en
      réunit au moins deux (puce dans `.puces`, mêmes `data-pour` et `data-theme`). Fil d'Ariane de la page
      catalogue : `/templates/?pour=pro#tous` « Professionnel » ou `/templates/?pour=perso#tous`
      « Vie personnelle ».
- [ ] **Packs** (depuis le 14/11/2026) : fiche courte du template dans `outils/packs/donnees.mjs` → `TEMPLATES`
      (`PRE: { slug, prix en centimes, phrase, pour }`), préfixe retiré de `PREVUS` et des listes `prevus` de `PAGES`
      (sans toucher aux étapes `parcours`) ; rattachement au(x) pack(s) dans `netlify/lib/packs.mjs` (`produits`, et
      `ajouts` avec la date si le pack est déjà en vente), puis `node outils/packs/generer.mjs`. La page catalogue
      garde le lien « Packs » dans son menu (après « Templates »). `outils/templates/packs.test.mjs` vérifie tout cela.
- [ ] **Panneau « Mes templates »** : `<script src="/assets/mes-templates.js?v=…" defer></script>` avant `</body>`
      de l'application, logo d'en-tête en `.barre .marque` (contrôlé par `outils/templates/connexion.test.mjs`).
- [ ] **Connexion `connexion/index.html`** : `node outils/connexion/generer.mjs` (liste générée depuis `PRODUITS` et le catalogue) ; textes
      d'aide qui nomment un template (« Ouvrir mon planning »).
- [ ] **Références de l'accueil** (`#references`) : ajouter le template aux « Autres outils construits »
      si c'est pertinent.
- **Plaquette PDF : ne pas la mettre à jour pour un nouveau template** (décision de Quentin, 12/11/2026).
  Elle présente l'offre Templates de façon générique (carte « Templates · dès … »). Seul changement admis :
  le prix « dès … » si le template le moins cher change, et seulement si Quentin le demande.
- [ ] **Références PDF** (facultatif, **sur demande de Quentin** seulement) : page dédiée sur le modèle de
      `docs/qme/references/Revision.dc.html` (dépôt Nexora), puis `node docs/qme/build.mjs` et
      `node docs/qme/en/build.mjs`, PDF recopiés dans `assets/`, `?v=` des liens mis à jour.
- [ ] **Vidéo de présentation** (facultatif, sur demande de Quentin) : générateur dans Nexora.
- [ ] **`netlify.toml`** : en-têtes `noindex` et `sw.js` pour `/templates/<slug>/*`.
- [ ] **`sitemap.xml`** : `node outils/sitemap/generer.mjs` (nouvelle page catalogue ; `outils/templates/sitemap.test.mjs` échoue sinon).
- [ ] **Référencement de la page catalogue** : § « Référencement » ci-dessous (title, description, H2, FAQ,
      `node outils/seo/donnees-structurees.mjs`, ligne de `docs/seo/mots-cles.md`).
- [ ] **`README.md`** et **`docs/templates/IDEES.md`** (statut, liens de communication).
- [ ] **Vérification** : toutes les pages modifiées en Playwright (1280 px et iPhone 13), aucun lien
      mort (boutons Acheter en 200), aucune page plus large que 390 px.

## À chaque publication Gumroad (passage de « bientôt » à « en vente »)

Règle de Quentin (13/11/2026) : dès qu'une fiche Gumroad est publiée (`publish_product`), le site retire le
statut « bientôt » de ce template, dans la même session, par une PR dédiée (fusion avec le feu vert de
Quentin). Vérifier d'abord avec `get_product` que la fiche est publiée et que son `id` est celui de `PRODUITS`.

- [ ] **`PRODUITS`** (`netlify/lib/templates-acces.mjs`) : champ `gumroad` = identifiant du produit.
- [ ] **Essai (tout template payant)** : `permalien` ajouté à l'entrée de `outils/packs/donnees.mjs`, script
      `/assets/essai.js` dans `templates/<slug>/index.html`, puis `node outils/essai/generer.mjs` (bouton
      « Essai gratuit 14 jours » en premier, « Acheter » en second), nombre attendu de `essai.test.mjs` mis à jour,
      `node outils/essai/e2e.cjs <slug>` (§ « Essai gratuit »).
- [ ] **Page `catalogue/<slug>/`** : bloc `prix prochaine` « Mise en vente prochaine » remplacé par le prix
      et « Achat unique · accès à vie · tous vos appareils » ; bouton « Acheter » (lien
      `https://qmengineering.gumroad.com/l/<permalien>`, `data-goatcounter-click="achat-<slug>"`) en bouton
      principal, démo en second ; bouton « Je suis intéressé(e) » et sa note retirés ; bandeau final
      « Bientôt en vente » remplacé par le rappel standard (modèle : `docs/templates/communication/<slug>/section-site.html`).
- [ ] **Vignette du catalogue** (20/11/2026) : capture choisie pour le template dans `outils/x/templates-en.json`
      (`_captures`, une image `assets/templates-<slug>-*.webp` de sa page catalogue), puis
      `node outils/templates/vignettes.mjs` : écrit `assets/vignettes/<slug>.webp` (480 × 300) et l'attribut
      `data-vignette` de la carte dans `templates/index.html`. Le script s'arrête si une carte n'a pas de capture
      choisie. À relancer si la capture choisie change.
- [ ] **Catalogue `templates/index.html`** : `<li class="carte prochaine">` retirée de `.liste-bientot`,
      `<li class="carte">` (prix, « Voir le détail ») ajoutée dans `.vitrine-piste` ; compteurs et
      sous-titre « N templates · achat unique » mis à jour.
- [ ] **`en/templates/index.html`** : carte « Coming soon » passée au prix (« One-time purchase ») avec
      « Buy » et « Try the demo ».
- [ ] **Démo** : lien `.bientot-demo` retiré du bandeau de démo (`app.js`, `app.css`), nouveau `?v=` dans
      `index.html` et `sw.js`.
- [ ] **Accueil** `index.html` et `en/index.html` : prix « dès … » si le template devient le moins cher
      (minimum 12 €).
- [ ] **`docs/templates/IDEES.md`** : statut `en vente`, permalien définitif ; **README** : section
      « Templates payants ».
- [ ] **Plannings** : la remarque « Template pas encore en vente » des lignes LinkedIn et Instagram du
      template peut être levée (lien d'achat vérifié).
- [ ] **Données structurées** : `node outils/seo/donnees-structurees.mjs` (le Product + Offer apparaît dès que le
      prix et le bouton Acheter Gumroad sont sur la page ; `seo.test.mjs` vérifie prix et lien). Title et
      description revus si la page était « bientôt » (§ « Référencement ») ; statut mis à jour dans
      `docs/seo/mots-cles.md` ; fiche Gumroad (nom, résumé, tags, catégorie) selon § « Référencement ».
- [ ] **Vérification après déploiement** : `grep` du slug sans « prochaine » ni « Bientôt » restant sur
      les pages publiques, bouton Acheter en 200, page catalogue et démo en 200 (ordinateur et iPhone 13).

## Essai gratuit (templates vie personnelle depuis le 18/11/2026, professionnels depuis le 21/11/2026)

Décision de Quentin : 14 jours d'essai gratuit sans carte, puis 30 jours en lecture seule, puis effacement ; données
reprises à l'achat ; e-mails (merci, prise en main J+2, J-3, fin, avant effacement ; remerciement à l'achat ; accompagnement J+3 après
achat, template ou pack) envoyés depuis la boîte OVH de Quentin, lui en copie cachée. Document de référence : `docs/templates/essai-gratuit.md`. Pour chaque template payant mis en vente
(vie personnelle ou pro) :

- [ ] `outils/packs/donnees.mjs` : `pour` (`'perso'` ou `'pro'`), `prix`, `permalien` (Gumroad). Le template entre alors dans
      `PRODUITS_ESSAI` (`netlify/lib/essais.mjs`) dès que `PRODUITS` porte son identifiant `gumroad`.
- [ ] `templates/<slug>/index.html` : `<script src="/assets/essai.js?v=…" data-produit="PRE" data-slug="<slug>"></script>`
      avant `donnees.js` et `app.js`.
- [ ] Socle intact : clés `qme-<pre>-code` / `qme-<pre>-cache`, appels `/api/templates/connexion` et `/donnees`,
      `.formulaire-acces` sur l'écran de connexion, données de démo dans `qme-<pre>-demo` (le test de bout en bout
      les reprend).
- [ ] Lecture seule : toute action `data-action` absente de `PERMIS` (`assets/essai.js`) est bloquée après l'essai. Une
      nouvelle action **qui ne modifie rien** (navigation, filtre, période, export, impression) y est ajoutée ; tout
      ce qui modifie reste hors de la liste. Le serveur refuse de toute façon l'écriture (403).
- [ ] `node outils/essai/generer.mjs`, puis `node outils/seo/donnees-structurees.mjs` et `node outils/sitemap/generer.mjs`.
- [ ] `outils/templates/essai.test.mjs` : nombre de templates ouverts à l'essai mis à jour ; `npm test`.
- [ ] `QME_LICENCES_TEST=1 PORT=8899 node outils/templates/serveur-local.mjs` puis
      `node outils/essai/e2e.cjs <slug> <dossier>` : aucune erreur, captures regardées.
- [ ] **Fiche Gumroad** (décision de Quentin, 19/11/2026), comme les 29 fiches mises à jour ce jour-là :
      description : paragraphe « <strong>Essai gratuit de 14 jours, sans carte bancaire</strong> : essaie-le avec tes propres
      données sur <a href="https://qm-engineering.fr/essai/?t=<slug>">qm-engineering.fr/essai</a>. Si tu l'achètes ensuite,
      saisis ta clé dans le template (bouton « J'ai acheté ») : tout ce que tu as saisi pendant l'essai est repris. » juste
      avant la première `<h3>` ; détails : ligne « Essai : 14 jours gratuits, sans carte » ; reçu : ligne « 🧪 Après l'essai
      gratuit : dans le template, bouton « J'ai acheté », colle ta clé, tes données sont reprises. » avant la ligne « ❓ »
      (500 caractères au plus).
- [ ] Communication : appel à l'action principal = essai gratuit (`docs/templates/communication/REGLES-CONTENU.md` § 7).

## Référencement (chaque page catalogue, depuis le 15/11/2026)

Issu de l'audit SEO du 14/11/2026 (`docs/seo/audit-2026-11-14.md`, `plan-action.md`). SEO honnête uniquement : pas
de bourrage de mots-clés, pas de texte caché, pas de faux avis ni d'`aggregateRating`, pas de page satellite.

- **Requête principale** : choisie au cadrage (SKILL § 0) et notée dans `docs/seo/mots-cles.md` (segment, statut,
  requête, variantes de l'autocomplétion, intention, concurrence observée avec l'outil et la date, volume
  « non mesuré » sauf source réelle). La demande dominante est presque toujours « modèle … excel gratuit » :
  viser la formulation la plus précise que le template couvre vraiment (« suivi des levées de réserves » plutôt
  que « réserves »), jamais une promesse de gratuité.
- **Title** : 60 caractères au plus, `<requête principale> : <bénéfice court> · QME`, unique sur le site
  (exemple : « Relance de facture impayée : suivi, pénalités, modèles · QME »). Les pages « bientôt » peuvent
  garder `<nom> · Templates QME` jusqu'à la mise en vente.
- **Meta description** : 155 caractères au plus (au-delà, Google tronque), commence par la requête ou la
  contient tôt, dit ce que fait l'outil et pour qui ; aucune promesse de résultat ; garder « Pas un avis
  médical » ou l'équivalent quand le sujet touche la santé, l'argent, le juridique ou le fiscal. Apostrophes
  écrites `&#x27;` dans l'attribut, comme sur les autres pages.
- **H1** = nom du produit (identique au site, à `PRODUITS` et à la connexion). Le **premier paragraphe**
  (`.section-head p`) contient la requête une fois, naturellement.
- **Hiérarchie** : un seul H1 ; « Ce que vous obtenez » en **H2** (jamais H3 directement sous le H1 ; la règle
  CSS `.produit-texte h2` garde le rendu) ; les gabarits `section-site.html` sont à jour.
- **FAQ** : uniquement dans `<div class="faq">` avec `<details><summary>…</summary><p>…</p></details>` :
  c'est ce que lit le générateur de FAQPage. Une question qui reprend la requête quand elle apporte une vraie
  réponse (« Le document unique est-il obligatoire pour moi ? »).
- **Images** : `alt` descriptif avec « données fictives », `width`/`height`, `loading="lazy"` hors première
  capture (déjà le cas du gabarit).
- **Données structurées** : ne jamais écrire de JSON-LD à la main. `node outils/seo/donnees-structurees.mjs`
  le génère depuis la page (BreadcrumbList depuis `nav.fil`, FAQPage depuis `div.faq`, Product + Offer EUR
  seulement si `<div class="prix"><b>NN €</b>` et un bouton `btn primary` vers `qmengineering.gumroad.com/l/…`
  sont présents). Les pages packs le reçoivent via `outils/packs/generer.mjs`. Contrôle :
  `outils/templates/seo.test.mjs` (dans `npm test`).
- **Vérifier** : `node outils/seo/audit.mjs` (longueurs, doublons, titres, liens cassés) ; après déploiement,
  Rich Results Test de Google sur l'URL en ligne (Produit et Fil d'Ariane sans erreur ; avertissements
  `shippingDetails` / `hasMerchantReturnPolicy` attendus tant qu'aucune politique de remboursement n'est écrite).
- **Fiche Gumroad** (page indexée par Google) : nom qui contient la requête quand le nom du produit ne la
  contient pas (le proposer à Quentin, et garder le site cohérent) ; résumé au tutoiement, requête en tête quand
  c'est naturel ; **8 tags au plus, 20 caractères au plus, minuscules, mots reliés par des tirets, sans espace,
  `francais` toujours présent** ; catégorie et sous-catégorie cohérentes (pas « Interior Design » pour des
  travaux). Propositions des 28 fiches existantes : `docs/seo/hors-site.md`.
- **Guide associé** (facultatif, sur accord de Quentin) : si `docs/seo/guides.md` propose un guide pour le sujet,
  le signaler à Quentin ; sources officielles ouvertes et datées, mention « ne remplace pas un avis
  professionnel ».

## Planning LinkedIn (à chaque template prêt)

Google Sheet « Planning publications LinkedIn »
(`1EejYs9y4AsdoAtQgHc2HzXK6LgWQHwNnZmqbesSxpWU`, onglet `Planning`, outils `mcp__Google_Sheets__*`).
Colonnes : ID · Date · Heure (Europe/Paris) · Statut · Thème · Titre interne · Doc texte (ID) ·
Doc texte (lien) · Fichier image (dossier Images) · Texte alternatif · Publié le · URL publication ·
Remarque · Format. Lignes triées par date ; une publication environ tous les deux jours.

1. **Relire tout l'onglet** (`get_values Planning!A1:N`) juste avant d'écrire : d'autres sessions le
   modifient (statuts, publications).
2. **Trouver le créneau** : en partant du début, la première paire de lignes **consécutives** dont les
   deux statuts sont « Programmé », dont la première date est **après aujourd'hui**, séparées d'au moins
   2 jours, et entre lesquelles aucune ligne n'est déjà intercalée. Date de l'article = le jour du milieu
   (pour un écart de 3 jours ou plus, le lendemain de la première). Ne jamais toucher une ligne
   « Publié », « Erreur » ou déjà passée. Chaque template suivant prend donc le créneau suivant.
3. **Heure** : celle des créneaux voisins la plus fréquente (10:00 ou 12:15) ; à défaut 12:15.
4. **ID** : `LI-` + (plus grand numéro existant + 1), sur deux chiffres au moins.
5. **Texte** : créer un Google Doc nommé `LI-nn · <titre interne>` dans le même dossier Drive que les
   autres docs du planning (le retrouver par les métadonnées d'un doc existant, colonne G), avec le texte
   de `docs/templates/communication/<slug>/linkedin.md` (accroche retenue, texte, hashtags ; le lien
   d'achat en premier commentaire, noté en fin de doc). Renseigner l'ID et le lien du doc.
   **Liens LinkedIn suivis** : tout lien `qm-engineering.fr` ou `qmengineering.gumroad.com/l/` d'un texte ou d'un premier commentaire LinkedIn porte `utm_source=linkedin&utm_medium=social&utm_campaign=li-nn` (ID en minuscules ; `?demo&utm_…` après un `?demo`). Le site transmet ces UTM à Gumroad (`assets/site.js`) : chaque vente est rattachée à son post.
6. **Image** : la couverture `assets/templates-<slug>-couverture.png`, déposée dans le dossier « Images »
   du planning sous le nom `LI-nn-<slug>.png` ; texte alternatif descriptif, mention « données fictives ».
7. **Insérer la ligne à sa place chronologique** (`insert_dimension` puis `update_values`), jamais en bas
   du tableau : Statut « Programmé », Thème « Template QME », Format « Image ».
8. **Relire** la plage écrite et vérifier l'ordre des dates ; donner à Quentin l'ID, la date, l'heure et
   le lien du doc.
9. Ne rien publier sur LinkedIn soi-même : la publication suit le processus habituel du planning.

## Planning Instagram (à chaque template prêt, après le planning LinkedIn)

Compte `@qmengineering`. Kit : `docs/templates/communication/instagram/README.md`. Google Sheet
« Planning publications Instagram » (`1R9l_AHY5fQwGvuZE-ge6F3ghvzx8OvQarkzxBf1mhf8`, onglet `Planning`),
dans le dossier Drive « QME – Publications Instagram » (`1qy8D-0qM7ggs_Nz3EDFBxiUWj2MypcqC`), sous-dossiers
Images (`1ALPahoZEKdYjG5iUnPfa5aYubsOPWN3m`), Textes (`1uOEyjI7iKVDVu9qXxRcxwGvoNouP-ORd`) et Kit de marque.
Colonnes : ID · Date · Heure (Europe/Paris) · Statut · Thème · Titre interne · Doc légende (ID) ·
Doc légende (lien) · Fichier(s) · Texte alternatif · Publié le · URL publication · Remarque · Format
(`Image`, `Carrousel`, `Reel`) · LinkedIn associé · IDs Drive des médias (dans l'ordre ; reel : `ID vidéo | couverture : ID image`).

**Publication par Instinct** (comme LinkedIn), routine « Publications Instagram depuis Drive » (prompt :
`docs/templates/communication/instagram/PROMPT-INSTINCT.md`) : passages à 18h00, 18h15 et 18h30, il publie
les lignes **« Programmé »** dues depuis moins de 24 h. Posty n'est pas utilisé.
Statuts : `À préparer` → `Prêt` (légende et visuels faits, à relire par Quentin) → `Programmé` (accord
de Quentin) → `Publié` ou `Erreur` (écrits par Instinct) ; `Annulé` si abandonné.

1. **Relire tout l'onglet** (`get_values Planning!A1:P`) juste avant d'écrire.
2. **Ligne** : compléter la ligne `À préparer` du template (colonne F `Tnn · …`) ; sinon en insérer une à
   sa place chronologique (`insert_dimension` puis `update_values`), le lendemain de la date LinkedIn du
   template, à 19:00, ID `IG-` + (plus grand numéro + 1), colonne O = ID LinkedIn.
3. **Légende** : Google Doc `IG-nn · <titre interne> · légende` dans Textes, contenant **uniquement** le
   texte à publier (accroche, légende, hashtags) : Instinct publie le doc entier. Les notes (variantes,
   remarques) vont dans `instagram.md` ou la colonne M, jamais dans ce doc.
4. **Médias** dans Images : `IG-nn-<slug>-1.png` … (carrousel 1080 × 1350) ou `IG-nn-<slug>.mp4` +
   `IG-nn-<slug>-couverture.png` (reel 1080 × 1920, `video.mjs`). Colonne I = noms séparés par « | »
   dans l'ordre (reel : `x.mp4 | couverture : y.png`). Colonne J = un texte alternatif par image,
   numérotés et séparés par « | ». Colonne P = les IDs Drive de ces fichiers, dans le même ordre :
   Instinct prend les fichiers par ID. Un fichier remplacé est renommé `OBSOLETE-…`, jamais réutilisé.
   **TikTok (décision de Quentin du 18/11/2026)** : Instinct reprend chaque publication Instagram sur TikTok
   en **vidéo seule, sans légende** (Quentin colle lui-même le texte ensuite), procédure
   `docs/templates/communication/tiktok/`. Un **Reel** est repris tel quel : rien à produire. Un **Carrousel** ou une
   **Image** demande une vidéo : `node docs/videos/diaporama.mjs <PNG dans l'ordre de la colonne I> --sortie
   docs/videos/sortie/IG-nn-<slug>-tiktok.mp4`, vérifier la piste audio (`ffprobe`), puis la déposer dans le dossier
   Images Instagram sous le nom exact `IG-nn-<slug>-tiktok.mp4` (premier fichier de la colonne I, « -1.png » ou
   « .png » remplacé par « -tiktok.mp4 ») : Instinct la cherche par ce nom. Rien à écrire dans le planning.
5. Statut `Prêt` ; donner à Quentin l'ID, la date, les liens du doc et des visuels pour relecture.
6. **Seulement après l'accord explicite de Quentin** : statut `Programmé`. Instinct publie à l'heure.
7. Ne jamais publier soi-même ni écrire `Publié` : c'est Instinct qui le fait.

## Pièges déjà rencontrés (vérifier à chaque template)

1. **Entrée dans un formulaire de modale** déclenche le premier bouton `submit` du DOM : mettre le bouton
   principal en premier dans le DOM (`.modale-pied` est en `row-reverse`), jamais « Supprimer ».
2. **`[hidden]` écrasé** par un `display` de classe : prévoir `[hidden]{display:none!important}` ou une
   règle `.classe[hidden]`.
3. **Noms de classes du site** : `site.css` utilise déjà `.case` (cartes de références), `.family`,
   `.steps`… Préfixer ou choisir un autre nom dans les pages du site.
4. **Lien `?demo`** : ne jamais écraser le code d'un acheteur enregistré ; la démo ouverte par lien n'est
   pas mémorisée.
5. **Formatage de la saisie** : accepter clé Gumroad et code interne, insensible à la casse et aux
   séparateurs ; message précis si incomplet.
6. **Données de démo** : simuler l'historique avec les vraies règles métier, à des dates relatives ;
   forcer au moins un élément de chaque état (sinon la démo paraît vide).
7. **Écran de connexion** : formes décoratives dans le flux (pas en absolu sous le texte) ; champ de
   code en 16 à 18 px sur téléphone (sinon débordement).
8. **Graphiques SVG** : dimensionner le `viewBox` selon la largeur de l'écran (sinon texte illisible
   sur téléphone) ; étiquettes d'axe comptées depuis la fin pour éviter les chevauchements.
9. **Cache** : `?v=AAAAMMJJ` sur CSS et JS, à changer à chaque version ; `sw.js` en réseau d'abord,
   API jamais mise en cache.
10. **Netlify publie tout le dépôt** : ne rien mettre de privé hors des chemins bloqués
    (`/docs/*`, `/.claude/*`, `/CLAUDE.md` renvoient 404).
11. **Référencement** : descriptions de plus de 160 caractères (117 pages sur 129 avant l'audit du 14/11/2026),
    « Ce que vous obtenez » en H3, JSON-LD oublié après un changement de prix ou de FAQ, tags Gumroad avec
    espaces ou accents étrangers (« gestión ») : voir § « Référencement ».
12. **PowerShell** (machine de Quentin) : pas de `VAR=… commande` ; fournir des commandes Windows ou un
    `.bat`. Les commandes `npm` se lancent dans le dossier du dépôt.
