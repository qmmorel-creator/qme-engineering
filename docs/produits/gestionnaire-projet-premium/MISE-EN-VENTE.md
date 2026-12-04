# T103 · Pilote de projets : mise en vente

Préparé le 01/12/2026 (lot 5), mis à jour le 02/12/2026 avec les décisions de Quentin transmises par le GOD :
nom **« Pilote de projets »**, recalage automatique activé par défaut et désactivable par projet, **aucun code de montée
en gamme** pour les acheteurs du Gantt, Pack Chef de projet BTP fusionné en **« Pack Chef de projet »**.
**Rien n'est fait sur Gumroad dans le dépôt** : la fiche et le bundle sont créés par l'agent Gumroad
(`session_0183EW569cgV6TXMdunVEq3r`).

## 1. Ce qui est prêt dans le dépôt

| Élément | Emplacement | État |
|---|---|---|
| Application, démo complète (`?demo`), guide intégré | `templates/projets/` | prête |
| Page catalogue avec essai gratuit, bouton Acheter et démo | `catalogue/projets/` | prête, **en `noindex`** jusqu'à la fiche Gumroad |
| Lien d'achat | `https://qmengineering.gumroad.com/l/pilote-de-projets` (permalien dans `outils/packs/donnees.mjs`) | **à créer** sur Gumroad avec ce permalien |
| Captures et couverture 1280 × 720 | `assets/templates-projets-*.webp`, `assets/templates-projets-couverture.png` | prêtes |
| Compte admin de Quentin | `PJT` dans `PRODUITS` de `connexion/index.html` | fait |
| Pack Chef de projet | `netlify/lib/packs.mjs` (`PBT`), page `/packs/chef-de-projet/`, redirection de `/packs/chef-de-projet-btp/` | prêt, affiché « bientôt » tant que PJT n'est pas en vente |

## 2. Fiche Gumroad « Pilote de projets » (agent Gumroad)

- **Nom** : Pilote de projets · Gantt, budget, équipe (QME). **Permalien : `pilote-de-projets`** (déjà utilisé par le site).
- **Prix** : **59 € pendant 30 jours** (prix de lancement), **puis 79 € le 01/01/2027** (rappel programmé par le GOD). Le jour du passage à 79 €, mettre aussi à jour
  le prix affiché de `catalogue/projets/` (bloc `prix`) puis `node outils/seo/donnees-structurees.mjs`.
- **Résumé** : Tous vos projets, du planning au budget, dans un seul outil acheté une fois, sans abonnement.
- **Description** : les 7 points « Ce que vous obtenez » de la page catalogue, puis les limites : pas de comptes séparés
  ni de droits par personne (une clé partagée par l'équipe), pas de notifications ni de pièces jointes.
- **Contenu** : lien vers `https://qm-engineering.fr/connexion/` ; **bloc License key activé par Quentin** (sans
  multi-postes), `is_licensed:true` vérifié avant publication. Reçu : bouton « Ouvrir mon Pilote de projets ».
- **Couverture** : `assets/templates-projets-couverture.png`.

## 3. Pack Chef de projet (bundle Gumroad existant `pack-chef-de-projet-btp`, à renommer)

- Contenu (9 templates) : **PJT** Pilote de projets (79 €), **VSA** Circuit de visa des documents (39 €), **CHT** Suivi de chantier
  par lot (40 €), **NCF** Registre des non-conformités (20 €), **RSV** Levée de réserves (39 €), **RDE** Registre du DOE (29 €),
  **STR** Conformité des sous-traitants (29 €), **TMP** Suivi du temps (19 €), **PCM** Propositions commerciales (19 €).
  Valeur 313 €, barème −25 % ⇒ **234 €**.
- Sortis du pack (doublons de Pilote de projets) : **GNT** Planning Gantt et **CRA** Compte rendu. Ils restent ouverts à
  toutes les clés du pack (`conserves` dans `packs.mjs`) : les acheteurs d'avant la fusion ne perdent rien. Une clé de
  pack ne porte pas de date d'achat : les nouveaux acheteurs les ouvrent aussi, sans qu'ils soient affichés ni vendus.
- Bundle Gumroad : même produit (identifiant `Oi7gqrAFzTtGi5bCk205ZA==`, les clés existantes restent valables), renommé
  « Pack Chef de projet », prix 234 €, contenu ci-dessus, lien de la page `https://qm-engineering.fr/packs/chef-de-projet/`.

## 4. Le jour de la mise en vente (ordre)

1. Agent Gumroad : fiche Pilote de projets (§ 2) puis bundle (§ 3) ; Quentin active la clé de licence.
2. `netlify/lib/templates-acces.mjs` : identifiant Gumroad dans `PRODUITS.PJT.gumroad` (c'est ce qui met PJT et le
   pack « en vente » sur le site).
3. `catalogue/projets/` : retirer `<meta name="robots" content="noindex">` ; carte dans `/templates/`, `index.html`,
   `en/index.html` (« in French »).
4. `node outils/essai/generer.mjs`, `node outils/connexion/generer.mjs`, `node outils/packs/generer.mjs`,
   `node outils/seo/donnees-structurees.mjs`, `node outils/sitemap/generer.mjs`, puis `npm test`.
5. `docs/templates/IDEES.md` : statut `en vente`.
6. **01/01/2027 : passage à 79 €** sur Gumroad (agent Gumroad) et sur `catalogue/projets/` (bloc `prix` : « 79 € », retirer la
   mention du lancement), puis `node outils/seo/donnees-structurees.mjs` et `npm test`.
