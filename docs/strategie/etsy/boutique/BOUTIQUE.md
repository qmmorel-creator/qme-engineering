# Kit de la boutique Etsy QME

Tout ce qu'il faut pour habiller la boutique (graphismes, logo, textes à coller), en complément du mode d'emploi
`docs/strategie/etsy/MODE-EMPLOI-QUENTIN.md` (ouverture, fiches, commandes). Charte : Bauhaus adoucie « Papier »,
logo QME rouge conservé. Régénérer les graphismes : `node docs/strategie/etsy/boutique/generer.mjs`.

Les dimensions sont celles recommandées par Etsy à la date du document (à vérifier à l'envoi : Etsy indique la taille
attendue à côté de chaque champ). Aucun graphisme ne porte d'adresse de site ni de prix.

## 1. Graphismes (`graphismes/`)

| Fichier | Taille | Où le mettre dans Etsy |
|---|---|---|
| `icone-boutique-500.png` | 500 × 500 | Icône de la boutique (affichée en rond) |
| `banniere-3360x840.jpg` | 3360 × 840 | Bannière, format « grande bannière » ; le texte est dans la zone centrale, que le téléphone ne rogne pas |
| `banniere-recu-760x100.png` | 760 × 100 | Infos et apparence → Bannière de reçu de commande |
| `banniere-mini-1200x160.jpg` | 1200 × 160 | Bannière, format « mini-bannière » (si Etsy propose ce format à la place) |
| `photo-profil-400.png` | 400 × 400 | Photo du propriétaire ; à remplacer par une photo de Quentin s'il le souhaite (une vraie photo inspire plus confiance) |
| `a-propos-1-le-principe-1500x1000.jpg` | 1500 × 1000 | Section « À propos », photo 1 |
| `a-propos-2-les-kits-1500x1000.jpg` | 1500 × 1000 | Section « À propos », photo 2 |
| `a-propos-3-conception-1500x1000.jpg` | 1500 × 1000 | Section « À propos », photo 3 |
| `collection-2000.jpg` | 2000 × 2000 | Image d'annonce de lancement (réseaux, message aux abonnés de la boutique), ou 7ᵉ image d'une fiche |
| `logo-qme-1600x600.png` | 1600 × 600 | Logo complet sur fond papier (documents, réseaux) |
| `logo-qme-transparent-1600x600.png` | 1600 × 600 | Logo complet sur fond transparent |

Vidéo à la une (Votre boutique › Données essentielles › Vidéo à la une) : `video/qme-etsy-accueil.mp4`, 15 s,
1920 × 1080, musique QME. Régénérer : `node docs/strategie/etsy/boutique/video.mjs`.

Visuels des fiches (6 par produit) : `docs/strategie/etsy/<produit>/visuels/`.

## 2. Identité

**Nom de la boutique** : **`QMEngineering`** (décision de Quentin du 07/12/2026).

**Titre de la boutique** (sous le nom, 55 caractères au plus) :

> Kits imprimables pour s'organiser · version web offerte

(55 caractères ; variante plus courte : « Kits imprimables en français pour s'organiser », 45.)

**Annonce de la boutique** (en haut de la page boutique) :

> Bienvenue chez QME ! Des kits imprimables en français pour tenir son budget, ranger ses papiers, planifier ses repas,
> réviser ou garder ses bonnes habitudes. Chaque kit est livré avec sa version web, offerte et à vie : votre code
> personnel arrive par la messagerie Etsy sous 24 h ouvrées.

**Message aux acheteurs** (envoyé par Etsy avec chaque commande) :

> Merci pour votre commande ! Votre kit PDF est disponible tout de suite dans « Achats et avis » de votre compte Etsy.
> Votre code d'accès à la version web offerte vous est envoyé par la messagerie Etsy sous 24 h ouvrées, avec sa fiche
> d'accès. Bonne organisation ! Quentin · QME

**Note pour les acheteurs d'articles numériques** (affichée au téléchargement) :

> Imprimez en A4, à l'échelle « taille réelle » (100 %). Réimprimez les pages à remplir autant que vous le souhaitez,
> pour votre usage personnel. Votre code pour la version web arrive par la messagerie Etsy sous 24 h ouvrées.

## 3. Section « À propos »

**Titre** : Le papier, et le téléphone.

**Histoire** :

> Je m'appelle Quentin. Je suis ingénieur, et j'aime les outils simples qui font gagner du temps.
>
> QME est née d'outils que j'ai d'abord construits pour de vrais besoins : savoir où passe l'argent du foyer, retrouver
> un papier en deux minutes, planifier les repas de la semaine, réviser au bon moment, tenir une habitude plus de trois
> semaines.
>
> Chaque kit existe en deux versions qui se complètent. Le papier, pour écrire au crayon, afficher sur le frigo, ranger
> dans un classeur. Et la version web, offerte avec le kit, pour avoir l'outil sur son téléphone, avec les calculs
> faits pour soi.
>
> Tout est conçu en France, en français, sans abonnement. Une question, une idée de kit ? Écrivez-moi par la messagerie
> Etsy : je réponds moi-même.

**Membre de la boutique** : Quentin Morel · fondateur, conception des kits.

## 4. Sections de la boutique

1. Kits imprimables (les 5 kits du test)
2. Budget et papiers (Budget, Papiers du foyer)
3. Maison et habitudes (Repas, Habitudes)
4. Études (Planning de révision)

Au lancement, une seule section « Kits imprimables » suffit ; les autres servent quand il y a plus de 5 fiches.

## 5. Politiques de la boutique

**Retours et échanges** :

> Les kits sont des articles numériques : ils ne sont ni repris ni échangés une fois téléchargés. Si un fichier ne
> s'ouvre pas ou si votre code ne fonctionne pas, écrivez-nous par la messagerie Etsy : nous corrigeons le problème ou
> nous vous remboursons.

**Délais** : fichier PDF immédiat ; code de la version web sous 24 h ouvrées (du lundi au vendredi).

**Utilisation** :

> Pour un usage personnel. Vous pouvez imprimer les pages autant de fois que vous le souhaitez pour vous et votre foyer.
> Le partage, la revente ou la diffusion du PDF ou du code d'accès ne sont pas autorisés.

**Confidentialité** (en complément de la politique d'Etsy) :

> Nous utilisons vos nom et numéro de commande uniquement pour vous envoyer votre code d'accès et vous aider. Les
> données que vous saisissez dans la version web vous appartiennent ; elles servent seulement à faire fonctionner
> l'outil et ne sont ni vendues ni partagées.

**Informations légales du vendeur** : **Quentin Morel EI**, QME · Quentin Morel Engineering (entrepreneur individuel,
micro-entreprise), 5G Rue François Mermet,
69160 Tassin-la-Demi-Lune, quentin.morel@qm-engineering.fr, SIRET 921 017 331 00023, TVA non applicable,
art. 293 B du CGI.

## 6. Questions fréquentes (FAQ de la boutique)

**Est-ce que je reçois un objet par la poste ?**
Non, c'est un article numérique : un PDF à imprimer, disponible tout de suite après l'achat, et l'accès à sa version
web.

**Comment fonctionne la version web offerte ?**
Après la commande, vous recevez un code personnel par la messagerie Etsy. Vous le saisissez sur la page indiquée dans
le kit et l'outil s'ouvre sur votre téléphone ou votre ordinateur. L'accès est à vie, sans abonnement.

**Je n'ai pas reçu mon code.**
Il arrive sous 24 h ouvrées dans la messagerie Etsy (icône d'enveloppe de votre compte). Pensez à regarder les
messages archivés. Sinon, écrivez-nous : nous le renvoyons tout de suite.

**Puis-je utiliser la version web sur plusieurs appareils ?**
Oui, avec le même code : vous retrouvez vos données sur chaque appareil.

**Quel format d'impression ?**
A4, à l'échelle « taille réelle » (100 %). Les pages s'impriment aussi en noir et blanc.

**Puis-je remplir le PDF sur tablette ?**
Le kit est pensé pour être imprimé. Pour un usage sur écran, la version web offerte est plus pratique.

## 7. Messages types (messagerie Etsy)

**Code d'accès** : voir `MODE-EMPLOI-QUENTIN.md` § 3 (message envoyé à chaque commande).

**Code non reçu ou perdu** :

> Bonjour <Prénom>, désolé pour ce contretemps ! Voici à nouveau votre code personnel : <CODE>. Saisissez-le sur
> qm-engineering.fr/etsy et votre version web s'ouvre. Belle journée, Quentin · QME

**Le code ne fonctionne pas** :

> Bonjour <Prénom>, merci de votre message. Pouvez-vous me dire ce qui s'affiche quand vous saisissez le code ? Les
> tirets et les espaces sont facultatifs. En attendant, je vérifie votre code de mon côté et je reviens vers vous
> aujourd'hui. Quentin · QME

**Question d'impression** :

> Bonjour <Prénom>, pour un rendu net, imprimez en A4 à l'échelle « taille réelle » (100 %), sans « ajuster à la page ».
> Les pages à remplir chaque mois peuvent être réimprimées autant que vous le souhaitez. Quentin · QME

**Demande de remboursement** (fichier ou code défectueux) :

> Bonjour <Prénom>, je suis désolé que le kit ne vous convienne pas. Je vous rembourse dès aujourd'hui. Merci de votre
> retour, il m'aide à améliorer les kits. Quentin · QME

(Après un remboursement : révoquer le code, `MODE-EMPLOI-QUENTIN.md` § 3.)

**Suivi à J+7** (une fois, sans insister ; Etsy interdit d'échanger un avis contre une contrepartie) :

> Bonjour <Prénom>, j'espère que le kit vous aide au quotidien ! Si vous avez une question sur la version web ou une
> idée d'amélioration, je suis preneur. Et si le kit vous plaît, un avis sur Etsy aide beaucoup une petite boutique.
> Merci ! Quentin · QME

## 8. Réponses aux avis

**Avis positif** :

> Merci beaucoup <Prénom> ! Ravi que le kit vous aide. N'hésitez pas à m'écrire si vous avez une idée pour l'améliorer.

**Avis mitigé ou négatif** (répondre calmement, une seule fois, puis traiter en message privé) :

> Merci pour votre retour, <Prénom>. Je suis désolé que le kit n'ait pas répondu à vos attentes. Je vous écris en
> message privé pour trouver une solution.

## 9. Avant d'ouvrir : contrôle

- [ ] Icône, bannière, photo de profil et 3 photos « À propos » envoyées.
- [ ] Titre de la boutique, annonce, message aux acheteurs et note pour les articles numériques collés.
- [ ] Politiques, informations légales et FAQ remplies.
- [ ] 5 fiches publiées (`<produit>/FICHE-ETSY.md`), chacune avec ses 6 visuels et son PDF.
- [ ] Aucun lien vers qm-engineering.fr, Gumroad ou une autre boutique dans les textes publics de la boutique (seule
      l'adresse d'activation figure dans les messages privés et les PDF).
