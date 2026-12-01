# Lecture des prix d'une facture · note de faisabilité (01/12/2026)

Demande d'Angélique Benoit (mail du 01/12) : « un module de détection de prix suivant facture ». Décision de Quentin
(cadrage du 01/12) : **prototype en v1** dans Aménagement de Van ; la note vaut aussi pour le Planificateur de voyage.

## Ce qui est fait (prototype, branche `claude/prod-amenagement-van`)

- Dans « Nouvel achat », la photo du ticket lance une **reconnaissance de caractères dans le navigateur**
  (Tesseract.js 5.1.1, modèle de langue française, chargés à la demande depuis jsDelivr la première fois).
- L'image **ne quitte pas l'appareil** : seule la bibliothèque est téléchargée. Aucun service tiers, aucun coût par lecture.
- Règle d'extraction pure et testée (`lireFacture`, `dateFacture` dans `regles.js`) : priorité à « net à payer », puis
  « total TTC », puis « total », sinon le plus grand montant (signalé « lecture incertaine »). La date JJ/MM/AAAA est
  reprise si elle n'est pas dans le futur.
- Le montant est **proposé, jamais enregistré seul** : l'utilisateur vérifie et valide. Saisie manuelle toujours possible.
- Essai le 01/12 sur un ticket fictif net : montant 214,50 € et date 14/11/2026 lus juste en quelques secondes.

## Limites constatées ou attendues

| Point | Constat |
|---|---|
| Fiabilité | Bonne sur une photo nette et droite ; dégradée sur un ticket froissé, thermique pâli, de biais ou en faible lumière. Les factures à plusieurs totaux (acompte, remise) peuvent tromper la règle : d'où la validation obligatoire. |
| Première lecture | Télécharge le moteur et le modèle de langue française (plusieurs mégaoctets, poids exact non mesuré), puis le navigateur les garde en cache. Hors ligne au premier usage : message et saisie manuelle. |
| Durée | Quelques secondes sur ordinateur (essai du 01/12) ; non mesurée sur téléphone, à relever pendant la recette. |
| RGPD | Aucune donnée envoyée à un tiers pour la lecture ; le justificatif réduit (≈ 60 ko) est synchronisé avec le reste du projet, comme toute donnée du template. |
| Stockage | Photos réduites à ≈ 60 ko pour tenir dans la limite de 900 ko par projet (≈ 10 à 12 photos avec le reste des données). Jauge « Espace utilisé » dans les réglages. Au-delà, un stockage de fichiers séparé serait nécessaire (évolution serveur, à décider). |
| Dépendance externe | jsDelivr pour la bibliothèque. Repli possible : héberger les fichiers de Tesseract.js sur qm-engineering.fr (plusieurs Mo dans le dépôt). |

## Alternative écartée pour la v1 : service tiers (API d'OCR ou d'IA)

Meilleure lecture des tickets difficiles et des lignes d'articles, mais coût par lecture, clé à protéger côté serveur
(fonction Netlify), données personnelles envoyées à un tiers (mention RGPD et sous-traitant à déclarer), et pas de
fonctionnement hors ligne. À reconsidérer seulement si les retours montrent que la lecture locale ne suffit pas.

## Pour le Planificateur de voyage

Même brique réutilisable telle quelle (règles `lireFacture` / `dateFacture` et chargement à la demande) pour les
dépenses de voyage ; attention aux devises étrangères (la règle ne lit que des montants décimaux, sans conversion).

## Suite proposée

1. Recette sur 10 vrais tickets (bricolage, sites spécialisés, carburant) avant la mise en vente ; noter le taux de lecture juste.
2. Si < 70 % : améliorer le prétraitement (recadrage, contraste) avant d'envisager un service tiers.
