# Campagne ciblée « architectes d'intérieur » (pack Freelance : trouver ses clients)

Sous-campagne lancée le 27/11/2026 depuis la session « Audit campagnes ciblées », skill
`.claude/skills/campagne-ciblee-pack/`. **Rien n'est fusionné, mis en file ni envoyé avant le feu vert de Quentin**
sur l'aperçu Netlify de la page et le brouillon du mail type.

- Id de campagne : `architectes-interieur` ; vague Nexora : `cible-architectes-interieur`.
- Page : `/concepts/architectes-interieur/` (captures réelles des démos `?demo`, données fictives).
- Modèle de mail : `outils/prospection/campagnes/architectes-interieur.mjs` (structure de
  `docs/prospection/mail-type-packs-niches.md`), liens traçables `?utm_campaign=ai-<id>`.
- Pack principal : **Freelance : trouver ses clients** (PFC, en vente) : Préparateur d'appel découverte (APD), CRM et
  prospection (CRM), Propositions commerciales (PCM), Kit références et plaquette (KRF), Calendrier éditorial (CED),
  Suivi de candidatures (CAN). Prix lus sur `qm-engineering.fr/packs/freelance-clients/` le 27/11/2026 : **76 € au
  lieu de 102 €**, outils seuls **de 12 à 25 €**, achat unique, 14 jours d'essai sans carte bancaire.
- Pack complémentaire cité : **Freelance : chiffrer, facturer, encaisser** (PFG) : **118 € au lieu de 158 €** (page
  `/packs/freelance-gestion/`, 27/11/2026) : suivi du temps comparé au devis (TMP), devis (DVS), relance des impayés (RCV).
- `node outils/gumroad/ecart.mjs` (27/11/2026) : aucun écart, PFC et PFG en vente.

## Cible et règles de sourcing

Architectes d'intérieur et décorateurs indépendants ou petites agences (moins de 10 personnes). **Adresse générique
uniquement** (contact@, agence@, studio@, hello@…), constatée sur le site de l'entreprise ; les adresses nominatives,
fréquentes dans ce métier, sont écartées (vivier réduit assumé). Exclus : cabinets d'architectes DPLG/HMONP sans
activité d'intérieur, enseignes de décoration, franchises, home staging pur.

**Anti-doublon strict** : des architectes ont déjà été prospectés (campagne `btp`, architectes assurant la direction
des travaux ; vague 12 « Professions libérales », dont Qui Plus Est architectes urbanistes en discussion). Un cabinet
qui fait aussi de l'intérieur et figure déjà quelque part est écarté. Trois contrôles par lot (skill § 4) :
`campagne.mjs doublons`, Nexora `list_qme` par nom, Gmail `in:anywhere <domaine>` ; `doublons` relancé juste avant `file`.

## Journal

| Date | Étape | Détail |
|---|---|---|
| 27/11/2026 | Préparation | Page, captures (appel découverte, options d'une proposition, plaquette, pipeline, missions), modèle de mail, journal. PR #337 sans fusion ; concept `cpt-architectes-interieur` dans Nexora (brouillon). |
| 27/11/2026 | Lot 1 | Sourcing : 96 retenus, 142 écartés (59 nominatives, 29 sans adresse visible, 27 sites inaccessibles, 9 plusieurs bureaux, 3 franchises, autres : `lots/architectes-interieur-lot1-ecartes.md`). Contrôles : `doublons` 0 écarté sur 96 (relancé avec l'outil à jour et `--campagne architectes-interieur` : 0 sur 95) ; Nexora 0 (2 567 fiches comparées par nom, puis `list_qme` par radical de domaine pour les 95) ; Gmail 1 (Marion Lanoë, fil existant ; contrôle refait le 27/11 avec une requête `in:anywhere "<domaine>"` par domaine pour les 95 retenus : 0 fil, témoin lanoemarion.com retrouvé en requête isolée) ; opposition 0. **95 adresses prêtes** : `lots/architectes-interieur-lot1.json`. |
| 27/11/2026 | Validation | Brouillon Gmail « [À valider · campagne architectes-interieur] » à Quentin (exemple réel : Studio BLAD, Lyon). Campagne créée sur le site, **en pause**, sans `parJour`, 0 en file. |
| 28/11/2026 | Lancement | Feu vert de Quentin (« go 8 campagnes », 28/11 12:55). PR #337 fusionnée en squash (22a992d), page en production (200, noindex), concept `en-ligne`. Prix relus (inchangés). Contrôles avant file : doublons 0/95, opposition 0/95, Nexora 0, Gmail 0 (une requête par domaine). 95 mails en file, 95 fiches Nexora (a-contacter). Pause levée à 13:14 par la session Audit. Tâche « Pilotage campagne architectes d'intérieur » (trig_01YTXmDytnG2d2ySSjqBSPZm), lun–sam 19:13. |
| 28/11/2026 | Pilotage 19:13 | 13 partis (13:16 → 16:54), 0 erreur, 82 en file. Gmail (une requête par domaine expéditeur) : 0 réponse, 0 non-distribution, 0 opposition. 13 fiches Nexora `contacte`, relance 05/12 ; concept `envoye`. Aucune relance due. File sous 150 : sourcing du lot 2 lancé (contrôles et compte rendu avant mise en file). |
| 28/11/2026 | Lot 2 | Sourcing : 82 retenus (dont 5 des 6 cas limites : Le Décor de Jules, Studio Giberot, Atelier Tassot, Maison Marine, KellYdée ; Les Ateliers de Cécile écarté), 118 écartés. Écartés ensuite par la session : 4 (voir `lots/architectes-interieur-lot2-ecartes.md`). Contrôles : doublons 0, Nexora 0 (nom et radical), Gmail 0 (une requête par domaine, témoins valides), opposition 0. **78 mails mis en file** (160 en file au total), fiches Nexora lot 2. |
| 28/11/2026 | Relecture | Relecture des phrases personnalisées des 173 mails (lots 1 et 2) : articles, élisions, contractions et majuscules devant le nom vérifiés (« de La Maison Rouennaise », « du Décorateur des Alpes », « des Ti de Marie », « d'Hadecoville »…) ; aucune faute. Lot 2 relu avant sa mise en file (4 faits corrigés ou retirés). À partir du lot 3 : relecture complète de la sortie de `messages` avant chaque `file`. |

## Points ouverts (lot 1)

- 14 adresses de messagerie grand public non nominatives, affichées sur le site de l'entreprise (signalées dans `verifie`).
- 2 adresses sur un domaine voisin de celui du site, affiché sur le site : L'Esprit Contemporain (esprit-contemporain.com / espritcontemporain.fr), Mégane Estival (estival-megane.fr / estivalmegane.fr).
- Domaine au nom de la fondatrice ou du fondateur avec une adresse générique (contact@, interieur@) : gardés.
- 25 fiches sans code postal sur le site (`cp` vide).
- Contrôle Gmail : les copies des envois OVH de la campagne `btp` (témoin atelier618.bzh) ne ressortent pas dans la boîte interrogée ; les envois OVH restent couverts par `campagne.mjs doublons` (file du site). À relancer juste avant `file`.

- Lot 2 : 6 cas limites dont l'adresse webmail porte le nom de l'établissement (Maison Marine, Le Décor de Jules, Studio Giberot, Atelier Tassot, KellYdée, Les Ateliers de Cécile), à vérifier sur leur site.
- Envois : la file du site (statut envoye) fait foi ; les copies cachées OVH ne ressortent pas dans Gmail, les réponses se cherchent par domaine expéditeur.
