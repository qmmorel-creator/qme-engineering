# Pinterest QMEngineering · mode d'emploi pour Quentin

Préparé le 07/12/2026 par la session [Marketing] Pinterest et fiche Google. Objectif : amener du trafic vers la
boutique Etsy (https://qmengineering.etsy.com, test de 30 jours) avec des épingles des 5 kits.
**Tout ce qui suit se fait par Quentin** : aucun compte n'a été créé, rien n'a été publié.

Pages officielles lues le 07/12/2026 (aide Pinterest en français) :
[compte professionnel](https://help.pinterest.com/fr/business/article/get-a-business-account) ·
[revendiquer un site](https://help.pinterest.com/fr/business/article/claim-your-website) ·
[programmer des épingles](https://help.pinterest.com/fr/business/article/schedule-pins) ·
[import en masse](https://help.pinterest.com/fr/business/article/bulk-upload-video-pins).

## 1. Créer le compte professionnel (sur ordinateur, 10 min)

1. Sur https://www.pinterest.fr, « S'inscrire » puis **« Créer un compte professionnel »**. Utiliser une adresse
   e-mail qui n'a jamais servi à un compte Pinterest (proposition : `quentin.morel@qm-engineering.fr`).
2. Nom du profil : **QMEngineering** ; nom d'utilisateur : `qmengineering` (ou le plus proche disponible).
3. Photo de profil : `docs/strategie/etsy/boutique/graphismes/photo-profil-400.png` (la même que sur Etsy).
4. Description du profil (à coller) :
   > Kits à imprimer en français pour s'organiser à la maison : budget, papiers, habitudes, repas, révisions.
   > Chaque kit PDF est livré avec sa version web offerte. Conçus par QME.
5. Site web : `https://qm-engineering.fr`. Pays : France. Langue : français.
6. Étape « publicité » : répondre « pas maintenant » (aucune dépense).

Variante : convertir un compte personnel (il doit être public) : photo de profil › Paramètres › « Gestion du compte »
› « Passer à un compte professionnel ». Déconseillé ici : un compte neuf, propre à QME, est plus clair.

## 2. Revendiquer qm-engineering.fr

Pinterest propose quatre méthodes : balise HTML, fichier HTML à la racine, enregistrement TXT DNS (jusqu'à 72 h) et
Google Merchant Center (certains comptes). **Retenue : la balise HTML**, déjà préparée.

1. Paramètres › « Lien vers Pinterest » › « Revendiquer » à côté de « sites Web » › « Ajouter une balise HTML ».
2. Copier la **valeur** `content="…"` de la balise affichée et la donner au GOD (ou la coller dans la PR
   « Pinterest : balise de revendication et images des épingles ») : la balise
   `<meta name="p:domain_verify" content="">` est déjà dans `index.html`, valeur vide.
   **Non vérifié** : l'aide ne montre pas le format exact ; si la balise donnée par Pinterest a un autre nom
   d'attribut, la copier telle quelle à la place de la nôtre.
3. Après fusion de la PR et déploiement, revenir sur Pinterest, saisir `https://qm-engineering.fr`, « Vérifier ».

## 3. La boutique Etsy

L'aide Pinterest le dit : on ne peut pas revendiquer « les boutiques en ligne hébergées sur des sites marchands tels
que Etsy, eBay et Amazon ». **Pas de liaison possible** : les épingles pointent simplement vers les fiches Etsy.
D'après l'aide Pinterest sur les épingles enrichies (non relue en détail), les pages Etsy fournissent d'elles-mêmes
les informations produit, sans balisage à ajouter.

## 4. Créer les 5 tableaux (noms exacts, utilisés par le CSV)

| Tableau | Description (à coller) |
|---|---|
| Budget mensuel et gestion de l'argent | Idées et outils pour tenir un budget mensuel simple : méthode des enveloppes, suivi des dépenses, épargne, budget familial à imprimer. |
| Organisation des papiers administratifs | Classer ses papiers à la maison : quoi garder et combien de temps, classeur par rubriques, échéances des contrats, fiche urgence. |
| Habitudes et routines du quotidien | Installer de bonnes habitudes : habit tracker, routine du matin et du soir, défi 30 jours, suivi du sommeil et de l'humeur. |
| Menus de la semaine et liste de courses | Planifier ses repas : menus de la semaine, liste de courses par rayon, batch cooking, anti-gaspillage, idées de repas en famille. |
| Révisions, examens et planning d'étude | S'organiser pour réviser : planning de révision, répétition espacée, fiches de révision, méthode Cornell, bac, partiels et concours. |

Les titres et descriptions reprennent les mots que les gens tapent dans la recherche (budget mensuel, menu de la
semaine, habit tracker…). L'import CSV crée un tableau s'il n'existe pas, mais sans sa description : mieux vaut les
créer d'abord.

## 5. Programmer les 30 premières épingles

**Images** : `assets/pinterest/PIN-01…30-*.jpg` (1000 × 1500), aussi dans Drive :
`13 - Entreprise QME / 03 - Marque QME & site / Pinterest`
(https://drive.google.com/drive/folders/15K-t0B6ZdSeRYayGI8zOsO9EJE15qEtf). Calendrier : `calendrier.md`
(3 par jour, 08:30, 13:30 et 20:30, du 09/12 au 18/12/2026).

### Voie recommandée : import en masse par CSV

Vérifié dans l'aide : compte professionnel, **sur ordinateur**, jusqu'à 200 images par import, une épingle par ligne ;
titre 100 caractères au plus, description 500 ; l'image doit être un **lien public** ; date au format
`2026-12-09T07:30:00`, **en heure UTC** (date vide = publication immédiate).

1. Prérequis : la PR qui publie `assets/pinterest/` sur le site est fusionnée (sinon les liens d'image ne répondent pas).
2. Paramètres › « Importer du contenu » › « Importer un fichier .csv ou .txt » : télécharger le **modèle** proposé et
   comparer ses en-têtes avec ceux de `epingles.csv` (Title, Media URL, Pinterest board, Thumbnail, Description, Link,
   Publish date, Keywords). **Non vérifié** : l'orthographe exacte des en-têtes du modèle ; si elle diffère, renommer
   les colonnes de notre fichier comme le modèle.
3. Importer `docs/marketing/pinterest/epingles.csv` (aussi dans le dossier Drive). Pinterest envoie un e-mail de
   confirmation ; vérifier dans le profil que 30 épingles sont programmées.
4. Si les fiches Etsy individuelles sont en ligne : remplacer d'abord le lien de la boutique par celui de chaque fiche
   (`LIENS` dans `epingles.mjs`, puis `node docs/marketing/pinterest/epingles.mjs` pour régénérer le CSV).

### Voie de secours : programmation à la main

Aide Pinterest : une épingle se programme jusqu'à **30 jours** à l'avance, une à une, et **10 épingles programmées au
total au plus**. À la main, il faudrait donc revenir tous les 3 jours. Créer une épingle › image › titre, description,
lien, tableau (colonnes du CSV) › « Publier plus tard ».

## 6. Proposition de routine (non créée)

| Rôle | Qui | Détail |
|---|---|---|
| Produire les épingles suivantes | Agent de contenu unique (10:07) ou une session `[Routine] Pinterest` (Sonnet) | Une fois par semaine : 21 épingles (3 par jour), angles nouveaux (saisons, rentrée, « avant / après », une page en gros plan), ajout de `ANGLES` dans `epingles.mjs`, rendu, dépôt Drive, CSV de la semaine, PR `assets/pinterest/` |
| Publier | **Quentin**, par l'import CSV (5 min par semaine) | Instinct ne publie pas sur Pinterest aujourd'hui (aucun accès vérifié) ; à revoir si Instinct obtient un accès |
| Mesurer | Bilan du lundi | Clics sortants vers Etsy (statistiques Pinterest) et visites Etsy venant de Pinterest |

Coût estimé (ordre de grandeur, non mesuré) : une session neuve d'une heure par semaine sur Sonnet, environ 150 000 à
250 000 tokens lus (rendu, dépôt Drive de 21 fichiers, PR), soit nettement moins qu'un réveil quotidien. Pas de
réveil quotidien nécessaire : Pinterest publie seul ce qui est programmé.

Décision attendue de Quentin : feu vert pour la routine hebdomadaire, et une fusion par semaine des images
`assets/pinterest/` (hors `docs/marketing/`, donc hors feu vert permanent).
