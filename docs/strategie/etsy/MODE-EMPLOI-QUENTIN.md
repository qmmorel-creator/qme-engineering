# Etsy · mode d'emploi pour Quentin

Test Etsy de 30 jours, décidé par Quentin le 07/12/2026 (voie A : codes livrés à la main). Étude et seuils de décision :
`docs/strategie/ETUDE-ETSY.md` (§ 5). Cinq produits : Habitudes, Budget, Papiers du foyer, Repas, Planning de révision
(Micro-entreprise en réserve).

Tout ce qui sert à la boutique est ici, dans `docs/strategie/etsy/` (dossier non publié sur le site) :

| Produit | Prix | Fiche (titre, tags, description) | Kit PDF à téléverser | Visuels |
|---|---|---|---|---|
| Habitudes et routines (HBT) | 9,90 € | `habitudes/FICHE-ETSY.md` | `habitudes/QME-Kit-Habitudes-et-routines.pdf` (18 p.) | `habitudes/visuels/` (6) |
| Mon Budget (BDG) | 12,90 € | `budget/FICHE-ETSY.md` | `budget/QME-Kit-Mon-Budget.pdf` (18 p.) | `budget/visuels/` (6) |
| Papiers du foyer (DCS) | 12,90 € | `papiers/FICHE-ETSY.md` | `papiers/QME-Kit-Papiers-du-foyer.pdf` (19 p.) | `papiers/visuels/` (6) |
| Repas de la semaine (RPS) | 9,90 € | `repas/FICHE-ETSY.md` | `repas/QME-Kit-Repas-de-la-semaine.pdf` (17 p.) | `repas/visuels/` (6) |
| Planning de révision (REV) | 9,90 € | `revision/FICHE-ETSY.md` | `revision/QME-Kit-Planning-de-revision.pdf` (17 p.) | `revision/visuels/` (6) |

Habillage de la boutique (icône, bannières, logo, photos « À propos », textes à coller, politiques, FAQ, messages
types) : `boutique/BOUTIQUE.md` et `boutique/graphismes/`.

Pour télécharger un fichier : l'ouvrir sur GitHub (dépôt `qme-engineering`, branche `main`, même chemin), puis
« Download raw file ». Page d'activation des acheteurs : `qm-engineering.fr/etsy/` (non indexée, sans prix ni lien
vers une autre boutique).

Les libellés des écrans Etsy ci-dessous sont ceux connus à la date du document ; ils peuvent varier légèrement.

---

## 1. Ouvrir la boutique (une fois, environ 45 minutes)

Ce qu'il faut avoir sous la main : pièce d'identité, IBAN du compte professionnel, carte bancaire (Etsy y prélève ses
frais si le solde ne suffit pas), téléphone pour la double authentification, l'adresse et l'identité de QME.

1. **etsy.com/fr/sell** → « Commencer ». Créer le compte avec l'adresse pro `quentin.morel@qm-engineering.fr`.
2. **Préférences de la boutique** : langue **français**, pays **France**, devise **euro (EUR)** (sinon 2,5 % de frais
   de conversion à chaque vente).
3. **Nom de la boutique** : **`QMEngineering`** (décision de Quentin du 07/12/2026).
4. **Première fiche** : Etsy en exige une pour terminer l'ouverture. Prendre le Budget (§ 2), qui sert de modèle.
5. **Paiements (Etsy Payments)** : type de vendeur **entreprise individuelle** (micro-entreprise), identité de
   Quentin, adresse **5G Rue François Mermet, 69160 Tassin-la-Demi-Lune**, **SIRET 921 017 331 00023** (code APE 6201Z),
   IBAN.
6. **Facturation** : carte bancaire pour les frais. Activer la **double authentification**.
7. **Informations légales du vendeur professionnel** (obligatoires dans l'UE, menu Paramètres) : **Quentin Morel EI**, QME · Quentin Morel
   Engineering (entrepreneur individuel, micro-entreprise), adresse ci-dessus, `quentin.morel@qm-engineering.fr`, SIRET 921 017 331 00023,
   « TVA non applicable, art. 293 B du CGI ».
8. **Politiques de la boutique** : articles numériques **non retournés ni échangés**, sauf fichier défectueux (on
   renvoie le fichier ou on rembourse). Délai de réponse : 24 h ouvrées.
9. **Profil** : logo (symbole QME, `assets/qme-symbole.svg` exporté en carré 500 × 500), courte présentation :
   « Kits imprimables pour s'organiser à la maison, avec leur version web offerte. »
10. **Publicité** : laisser les **Offsite Ads** comme proposées (on ne paie que sur une vente qu'elles apportent :
    15 %). **Etsy Ads : rien avant le jour 15** du test (§ 4).

## 2. Mettre une fiche en ligne (10 minutes par fiche)

Gestionnaire de boutique → **Annonces** → **Ajouter une annonce**. Tout le contenu est dans `FICHE-ETSY.md` du produit.

1. **Photos** : les 6 visuels du dossier `visuels/`, dans l'ordre `01` à `06` (le `01` est l'image principale).
2. **Titre** : copier celui de la fiche (déjà vérifié : 140 caractères au plus).
3. **Détails** : « Je l'ai fabriqué », « Un produit fini », « Réalisé en 2020-2026 » ; type **numérique**.
4. **Catégorie** : celle de la fiche (agendas et planificateurs / imprimables) ; attributs proposés : remplir ce qui
   correspond (format A4, langue française).
5. **Description** : copier le bloc de la fiche tel quel, mention de transparence sur l'IA comprise (voir § 5).
6. **Prix** : celui de la fiche. **Quantité** : 999.
7. **Fichiers numériques** : téléverser le **kit PDF** du produit. Rien d'autre : le code arrive par message (§ 3).
8. **Tags** : coller la ligne de la fiche (tags séparés par des virgules), puis « Ajouter ». **Matériaux** : vide.
9. **Section de boutique** : « Kits imprimables ».
10. Vérifier l'aperçu, puis **Publier** (0,20 $ par fiche, pour 4 mois).

Règles à ne jamais enfreindre sur une fiche : aucun lien vers qm-engineering.fr, Gumroad ou une autre boutique (titre,
tags, description, visuels) ; pas de « licence », « logiciel » ni « abonnement » dans le titre ; pas de faux prix barré.

## 3. À chaque commande (5 minutes)

> **Automatisation** : la routine Instinct « Boutique Etsy QME » (`PROMPT-INSTINCT-ETSY.md`) fait ce paragraphe
> seule (Sheet « QME · Etsy · Commandes », code généré par la session Licences, message envoyé par Instinct). Les étapes
> ci-dessous servent de secours tant que la routine Licences n'est pas en place.

Etsy envoie un e-mail « Vous avez fait une vente ». L'acheteur a déjà son kit PDF (téléchargement immédiat). Il reste à
lui envoyer son code, **sous 24 h ouvrées** (promis dans le kit et la fiche).

1. **Relever** dans la commande Etsy : le **numéro de commande** et le **produit** acheté.
2. **Générer le code et la fiche d'accès** : demander à la session chargée des licences (sous-master Licences du
   Master Production) « Etsy : commande n° 1234567890, produit Budget », ou lancer soi-même, depuis le dépôt :

   ```
   TEMPLATES_SECRET=<secret Netlify> node outils/etsy/acces.mjs BDG 1234567890
   ```

   Produits : `HBT` habitudes, `BDG` budget, `DCS` papiers, `RPS` repas, `REV` révision. Le secret est celui de la
   variable Netlify `TEMPLATES_SECRET` ; il n'est jamais écrit dans un fichier ni un commit. La commande affiche le
   code, produit la fiche `.etsy-acces/QME-Acces-<produit>-<commande>.pdf` (ignorée par git) et inscrit la ligne dans
   `docs/templates/codes-gratuits.md` (section « Codes Etsy », source « Etsy »), à committer le jour même. Elle refuse
   un second code pour une commande déjà inscrite : on renvoie alors le même code.
3. **Envoyer le message** : dans la commande, « Contacter l'acheteur ». Coller le message type ci-dessous, avec le code
   et la fiche d'accès PDF en pièce jointe si Etsy l'accepte (sinon, le code dans le texte suffit).
4. C'est tout : la commande d'un article numérique se clôt seule.

**Message type** (remplacer `<Prénom>`, `<Kit>` et `<CODE>`) :

```
Bonjour <Prénom>,

Merci pour votre commande du kit « <Kit> » !

Comme promis, voici votre accès à la version web offerte, à vie et sans abonnement :

Votre code personnel : <CODE>

1. Ouvrez qm-engineering.fr/etsy dans votre navigateur.
2. Saisissez votre code : votre version web s'ouvre.
3. Sur téléphone, ajoutez-la à l'écran d'accueil pour la retrouver comme une application.

Le code est personnel (il ouvre vos données) : gardez-le précieusement. Vous trouverez aussi votre fiche d'accès en PDF
ci-jointe.

Une question ? Répondez simplement à ce message.

Belle organisation,
Quentin · QME
```

**Remboursement Etsy** : révoquer le code (son identifiant dans la variable Netlify `TEMPLATES_CODES_REVOQUES`, statut
`révoqué` dans le registre), comme pour un code offert (`docs/production/licences.md` § 5).

**Code perdu** : retrouver la ligne de la commande dans la section « Codes Etsy » du registre et renvoyer le même code.

## 4. Pendant le test (J0 à J30)

**Dates du test** : J0 = **07/12/2026** (5 fiches publiées) ; J15 = **22/12/2026** (Etsy Ads) ; J30 = **06/01/2027** (bilan).

**Lien de la boutique : `https://qmengineering.etsy.com`** (lien unique du programme Partage & Avantage, Marketing ›
Partager et économiser). Etsy déduit de sa facture **6,5 %** de chaque commande éligible passée par ce lien jusqu'au
**04/01/2027** (bonus des fêtes), puis **4 %** (conditions : « Voir conditions » sur la page du programme). À utiliser
partout où la boutique est citée : bio TikTok et Instagram, messages au réseau. Pour un kit précis : « Partager une fiche
produit » sur la même page, ou roue dentée de la fiche › Partager (lien lui aussi traçable). Jamais de lien vers
qm-engineering.fr ou Gumroad à la place.

| Quand | Quoi |
|---|---|
| J0 | 5 fiches publiées (§ 2). Aucune publicité Etsy Ads. |
| Chaque lundi | Relever dans **Statistiques** : vues, visites, favoris, commandes, taux de conversion, par fiche ; et le nombre de codes activés. |
| J15 | Etsy Ads **1 € par jour** sur les **2 fiches qui ont le plus de vues** : 30 € au plus sur la fin du test. |
| J30 | Bilan et décision selon le tableau ci-dessous. |

| Résultat à J30 | Décision (étude § 5) |
|---|---|
| ≥ 5 ventes au total | Continuer : 10 à 15 fiches, tester les prix |
| 1 à 4 ventes | Prolonger 30 jours sur les fiches qui vendent ; refaire titres et premières images des autres |
| 0 vente et < 300 vues | Arrêter |
| 0 vente et ≥ 300 vues | Une itération de 15 jours (prix 7,90 €, nouvelles couvertures), puis arrêt si toujours 0 |
| Avertissement d'Etsy sur une fiche | Retirer la fiche, lire le motif, décision de Quentin avant toute autre publication |

## 5. Décisions de Quentin (07/12/2026)

- **Mention de transparence sur l'IA** : gardée dans chaque description (règle Etsy : « Seller-prompted AI creations must
  disclose the use of AI »). Ne pas la retirer.
- **Nom de la boutique** : `QMEngineering`. **SIRET** : 921 017 331 00023 (référence : `docs/production/identite-qme.md`).
- **Codes d'accès des commandes** : générés par la session **[Production] Licences**
  (`session_0183EW533FcUsTe1HcA8zwfT`), qui tient le registre « Codes Etsy » ; Quentin lui transmet le numéro de commande
  et le produit (§ 3).

## 6. Régénérer les fichiers

- Kits PDF : `node docs/strategie/etsy/kits/generer.mjs [habitudes budget papiers repas revision]` (contrôle de
  débordement intégré ; `--png <dossier>` pour une image par page).
- Visuels : `node docs/strategie/etsy/kits/visuels.mjs [produit…]` (pages réelles + captures `?demo` des templates).
- Contenu des kits : `docs/strategie/etsy/kits/kits.mjs` ; socle de mise en page : `outils/etsy/pdf.mjs`.
