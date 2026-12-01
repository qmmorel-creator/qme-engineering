# T103 · Gestionnaire de projets complet : préparation de la mise en vente

Préparé le 01/12/2026 (lot 5). **Rien n'est fait sur Gumroad** : tout ce qui touche Gumroad passe par l'agent Gumroad
(`session_0183EW569cgV6TXMdunVEq3r`) après le feu vert de Quentin. Mise en vente visée : fin janvier 2027.

## 1. Ce qui est prêt dans le dépôt

| Élément | Emplacement | État |
|---|---|---|
| Application, démo complète (`?demo` : 4 projets à des stades différents, risques, réunions, absences, ligne de base) | `templates/projets/` | prête |
| Guide intégré « Comment ça marche » (9 blocs, relu contre le code) | `app.js`, `modaleTutoriel` | prêt |
| Page catalogue | `catalogue/projets/` | prête, **en `noindex`, sans bouton Acheter ni essai** |
| Captures du site (1600 × 1000, téléphone 780 × 1328) | `assets/templates-projets-{tableau,gantt,calendrier,tel}.webp` | prêtes |
| Couverture Gumroad 1280 × 720 | `assets/templates-projets-couverture.png` (`SANS_SERVEUR=1 SEUL=projets node outils/templates/couvertures-gumroad.cjs`) | prête |
| Compte admin de Quentin | `PJT` dans `PRODUITS` de `connexion/index.html` (`vente: false`), étendu par `etendreAdmin` | fait |
| Préfixe de licence | `PJT` dans `netlify/lib/templates-acces.mjs` | fait |

## 2. Fiche Gumroad (texte proposé, à valider par Quentin)

- **Nom** : Gestionnaire de projets complet · Gantt, budget, équipe (QME)
- **Prix** : 79 € ; **prix de lancement 59 €** pendant 30 jours (prix de la fiche à 59 €, remonté à 79 € à J+30 ;
  pas de code, Gumroad n'en cumule pas deux, voir § 3).
- **Résumé** : Tous vos projets, du planning au budget, dans un seul outil acheté une fois, sans abonnement.
- **Description** : reprendre les 7 points « Ce que vous obtenez » de la page catalogue, puis les limites honnêtes :
  pas de comptes séparés ni de droits par personne (une clé partagée par l'équipe), pas de notifications ni de pièces
  jointes, outil d'aide à l'organisation.
- **Catégorie / tags** : selon `reference.md` § « Référencement » (gestion de projet, Gantt, planning, budget projet,
  PME, chef de projet, tableau de bord).
- **Contenu** : lien vers `https://qm-engineering.fr/connexion/` ; **bloc License key à activer par Quentin**
  (sans multi-postes), vérifier `is_licensed:true` avant publication.
- **Reçu** : bouton « Ouvrir mon gestionnaire de projets ».

## 3. Code de montée en gamme pour les acheteurs du Gantt (T02, 45 €)

- Proposition de l'étude : **45 € de réduction** sur T103, code réservé aux acheteurs de T02, limité au produit T103.
- Avec le prix de lancement (59 €), le code ramène T103 à 14 € (au-dessus du minimum de 12 €) ; au prix normal, 34 €.
- **À décider par Quentin** : montant (45 € ou moins pendant le lancement), durée de validité, nombre d'utilisations.
- Diffusion : annonce aux acheteurs de T02 à leur adresse d'achat Gumroad, **uniquement sur ordre de Quentin**
  (`docs/production/licences.md` § 8). Création du code : agent Gumroad (`create_discount_code`).

## 4. Pack « Chef de projet » (113 €)

- Contenu : T103 Gestionnaire de projets (79 €) + CRA Compte rendu (15 €) + RGN Organigramme (19 €) + TMP Suivi du
  temps (19 €) + PCM Propositions commerciales (19 €) = 151 € ; barème −25 % ⇒ **113 €**. T02 et T03 n'y entrent pas.
- **Point à trancher** : le nom est proche du « Pack Chef de projet BTP » existant (`PBT`). Proposition : « Pack Chef
  de projet · PME ».
- À la mise en vente : ajout dans `outils/packs/donnees.mjs` (`TEMPLATES.PJT`) et `netlify/lib/packs.mjs`, puis
  `node outils/packs/generer.mjs` ; création du bundle Gumroad par l'agent Gumroad. Non fait avant, pour ne pas publier
  une page de pack qui vendrait un produit indisponible.

## 5. Le jour de la mise en vente (ordre)

1. Gumroad (agent Gumroad) : fiche, couverture, clé de licence (Quentin), publication ; identifiant dans `PRODUITS`.
2. `catalogue/projets/` : retirer `noindex`, ajouter les boutons « Essai gratuit 14 jours » et « Acheter » (lien
   Gumroad), carte dans `/templates/`, `index.html`, `en/index.html` ; `vente: true` dans `PRODUITS`.
3. `node outils/essai/generer.mjs`, `node outils/connexion/generer.mjs`, `node outils/seo/donnees-structurees.mjs`,
   `node outils/sitemap/generer.mjs`, packs (§ 4) ; `npm test`.
4. `docs/templates/IDEES.md` : statut `en vente`. Communication : skills `video-demo`, `publication-classique`.
