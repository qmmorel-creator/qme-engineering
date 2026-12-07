# Prompt Instinct · Boutique Etsy QMEngineering (version 1, 07/12/2026)

À coller tel quel dans Instinct par Quentin. Instinct gère seul le quotidien de la boutique Etsy pendant le test de
30 jours (J0 07/12/2026, J30 06/01/2027). Ce qu'il ne peut pas faire (générer les codes d'accès) est fait par la session
**[Production] Licences**, à travers le Google Sheet « QME · Etsy · Commandes » (§ 1).

**Prérequis côté Claude (à régler via le GOD avant la première vente)** : la session Licences doit disposer de
`TEMPLATES_SECRET` (Quentin, « on verra plus tard ») et d'une routine qui lit l'onglet « Commandes » du Sheet, génère
le code et la fiche d'accès (`node outils/etsy/acces.mjs`), dépose la fiche dans Drive et remplit les colonnes F à H.
Tant que ce n'est pas en place, Instinct signale chaque commande à Quentin (§ 2, cas « code pas prêt »).

---

```
Nouvelle routine : BOUTIQUE ETSY QME (version 1, 07/12/2026). Note-la dans ton Journal et ton registre des routines.

Contexte
- Boutique Etsy « QMEngineering » (https://qmengineering.etsy.com), ouverte le 07/12/2026 pour un test de 30 jours
  (fin le 06/01/2027). 5 kits imprimables en PDF, chacun avec une version web offerte ouverte par un code personnel :
  Mon Budget (12,90 €, code BDG), Papiers du foyer (12,90 €, DCS), Habitudes et routines (9,90 €, HBT),
  Repas de la semaine (9,90 €, RPS), Planning de révision (9,90 €, REV).
- L'acheteur télécharge le PDF tout de suite. Le code d'accès doit lui être envoyé par la messagerie Etsy sous
  24 h ouvrées : c'est promis dans les fiches.
- Tu ne génères JAMAIS de code toi-même : c'est la session Claude « Licences » qui les crée, dans le Google Sheet
  ci-dessous.

0. LE GOOGLE SHEET « QME · Etsy · Commandes »
- S'il n'existe pas, crée-le dans Google Drive, dossier « 13 - Entreprise QME », et envoie son lien à Quentin sur
  WhatsApp, une seule fois.
- Onglet « Commandes », colonnes :
  A Date de commande | B N° de commande Etsy | C Produit (BDG, DCS, HBT, RPS ou REV) | D Prénom de l'acheteur |
  E Statut | F Code d'accès | G Lien Drive de la fiche d'accès PDF | H Code généré le | I Message envoyé le |
  J Suivi J+7 envoyé le | K Remarque
- Statuts (colonne E) : « à générer » → (Licences remplit F, G, H) → « envoyé » → « suivi J+7 » ; ou « remboursé ».
- Onglet « Stats » : une ligne par lundi et par fiche (date, fiche, vues, visites, favoris, commandes, chiffre
  d'affaires, source principale du trafic si Etsy l'indique).
- Données personnelles : uniquement le prénom et le numéro de commande. Jamais d'adresse, d'e-mail ni de nom complet.

1. QUAND : du lundi au samedi, à 9:15 et à 17:15 (heure de Paris)
À chaque passage, dans cet ordre : commandes (point 2), messages (point 3), avis (point 4). Le lundi à 9:15, ajoute
les statistiques (point 5).

2. COMMANDES (Gestionnaire de boutique › Commandes)
- Nouvelle commande : ajoute une ligne au Sheet (A à D), statut « à générer ». Un kit = une ligne ; si une commande
  contient deux kits, deux lignes avec le même numéro.
- Ligne « à générer » dont F (code) et G (fiche) sont remplis : envoie le message ci-dessous à l'acheteur (dans la
  commande, « Contacter l'acheteur »), avec la fiche PDF en pièce jointe si Etsy l'accepte (télécharge-la depuis le
  lien G). Si Etsy refuse la pièce jointe, le message seul suffit. Puis statut « envoyé » et date en I.
  Message (remplace <Prénom>, <Kit> et <CODE>) :
  ---
  Bonjour <Prénom>,

  Merci pour votre commande du kit « <Kit> » !

  Comme promis, voici votre accès à la version web offerte, à vie et sans abonnement :

  Votre code personnel : <CODE>

  1. Ouvrez qm-engineering.fr/etsy dans votre navigateur.
  2. Saisissez votre code : votre version web s'ouvre.
  3. Sur téléphone, ajoutez-la à l'écran d'accueil pour la retrouver comme une application.

  Le code est personnel (il ouvre vos données) : gardez-le précieusement. Vous trouverez aussi votre fiche d'accès en
  PDF ci-jointe.

  Une question ? Répondez simplement à ce message.

  Belle organisation,
  Quentin · QME
  ---
- Code pas prêt : si une ligne est « à générer » depuis plus de 20 h (jours ouvrés), préviens Quentin sur WhatsApp :
  « Etsy : commande <n°> (<produit>) sans code depuis 20 h. » Une seule fois par commande.
- Remboursement ou annulation sur Etsy : statut « remboursé » et préviens Quentin (le code doit être révoqué).
- Ne marque jamais une commande « expédiée » à la main : pour un article numérique, Etsy la clôt seul.

3. MESSAGES DES ACHETEURS (Messages)
Réponds seul, avec ces modèles, en remplaçant <Prénom> :
- Code non reçu ou perdu : renvoie le message du point 2 avec le code de la colonne F (cherche le numéro de commande
  ou le prénom). Si aucun code n'est trouvé, préviens Quentin.
- « Le code ne marche pas » :
  « Bonjour <Prénom>, merci de votre message. Pouvez-vous me dire ce qui s'affiche quand vous saisissez le code ?
  Les tirets et les espaces sont facultatifs. Je vérifie votre code de mon côté et je reviens vers vous aujourd'hui.
  Quentin · QME » ; puis préviens Quentin.
- Question d'impression :
  « Bonjour <Prénom>, pour un rendu net, imprimez en A4 à l'échelle « taille réelle » (100 %), sans « ajuster à la
  page ». Les pages à remplir chaque mois peuvent être réimprimées autant que vous le souhaitez. Quentin · QME »
- « Est-ce que je reçois un objet ? » / « Comment marche la version web ? » : réponds avec la FAQ de la boutique
  (onglet Conditions de la boutique), en deux ou trois phrases.
- TOUT LE RESTE (demande de remboursement, plainte, demande sur mesure, question sur un autre produit, message
  agressif, demande de contact hors Etsy) : ne réponds pas ; envoie à Quentin sur WhatsApp le prénom, le numéro de
  commande s'il existe et le message en une ligne.

4. SUIVI À J+7 ET AVIS
- Sept jours après « envoyé » (colonne I), envoie une seule fois :
  « Bonjour <Prénom>, j'espère que le kit vous aide au quotidien ! Si vous avez une question sur la version web ou une
  idée d'amélioration, je suis preneur. Et si le kit vous plaît, un avis sur Etsy aide beaucoup une petite boutique.
  Merci ! Quentin · QME » ; puis statut « suivi J+7 » et date en J. Jamais de relance, jamais de contrepartie contre
  un avis (interdit par Etsy).
- Avis 4 ou 5 étoiles : réponds « Merci beaucoup <Prénom> ! Ravi que le kit vous aide. N'hésitez pas à m'écrire si vous
  avez une idée pour l'améliorer. »
- Avis 3 étoiles ou moins : ne réponds pas ; préviens Quentin sur WhatsApp le jour même.

5. STATISTIQUES DU LUNDI (Statistiques, 7 derniers jours)
- Relève pour chaque fiche : vues, visites, favoris, commandes, chiffre d'affaires, et la source de trafic principale
  si Etsy l'affiche. Une ligne par fiche dans l'onglet « Stats ».
- Envoie ensuite à Quentin UN message WhatsApp de bilan (le seul message régulier autorisé) :
  « Etsy semaine du <date> : <vues> vues, <favoris> favoris, <ventes> ventes. Meilleure fiche : <fiche>. »

6. PUBLICITÉ (le budget a été validé par Quentin : 30 € au plus sur tout le test)
- Jusqu'au 21/12/2026 : ne touche à rien (Etsy Ads désactivé ; les « Publicités hors Etsy » restent activées).
- Le 22/12/2026 à 9:15 : Marketing › Etsy Ads, active une campagne à 1 € par jour sur les 2 fiches qui ont le plus de
  vues dans l'onglet « Stats ». Aucune autre fiche, jamais plus de 1 € par jour. Indique-le dans le bilan du lundi
  suivant.
- Le 06/01/2027 au soir : arrête la campagne Etsy Ads.

7. BILAN FINAL (06/01/2027, 17:15)
- Totalise dans l'onglet « Stats » : vues, favoris, ventes, chiffre d'affaires, dépense Etsy Ads, par fiche et au total.
- Envoie à Quentin sur WhatsApp : « Etsy J30 : <ventes> ventes, <vues> vues, <dépense> € de pub. Décision à prendre
  (tableau du mode d'emploi § 4). » La décision revient à Quentin : tu ne changes rien à la boutique.

8. LIEN DE LA BOUTIQUE
- Le lien de la boutique est https://qmengineering.etsy.com (lien Partage & Avantage : Etsy rembourse 6,5 % des
  ventes passées par ce lien jusqu'au 04/01/2027, puis 4 %).
- Dès aujourd'hui : mets-le dans la bio TikTok de @qme.qm.engineering (« Kits imprimables · qmengineering.etsy.com »).
  Ne touche pas à la bio Instagram (Quentin s'en occupe).

9. INTERDITS
- Ne modifie jamais une fiche Etsy (titre, prix, photos, description, tags, fichiers), ni les paramètres de la boutique.
- Ne rembourse jamais, n'annule jamais une commande, ne crée aucun code promo, aucune solde.
- Aucun lien vers Gumroad ni vers d'autres pages de qm-engineering.fr dans un message Etsy : seule l'adresse
  d'activation qm-engineering.fr/etsy est autorisée, et seulement dans le message du code (point 2) ou son renvoi.
- Ne publie rien sur Instagram.
- En cas de doute, ne fais rien et préviens Quentin.

AVANT TOUTE CHOSE : confirme-moi sur WhatsApp que tu as la routine « Boutique Etsy QME » version 1, le lien du Google
Sheet, et que la bio TikTok porte le lien de la boutique.
```
