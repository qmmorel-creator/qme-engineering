# Campagne ciblée « ecoles-hors-contrat » (préparée le 27/11/2026)

Sous-campagne lancée depuis la session « Audit campagnes ciblées » : pack **Écoles et formateurs** (PNS, en vente depuis
le 27/11/2026) présenté aux écoles privées hors contrat et aux centres de soutien scolaire indépendants. Skill :
`.claude/skills/campagne-ciblee-pack/` ; structure du mail : `docs/prospection/mail-type-packs-niches.md`.

| Élément | Valeur |
|---|---|
| Page concept | `https://qm-engineering.fr/concepts/ecoles-hors-contrat/` (captures réelles des démos du 27/11/2026, données fictives) |
| Démos | `/templates/gestion-classe/?demo`, `/templates/progression/?demo`, `/templates/quiz/?demo`, `/templates/emploi-du-temps/?demo` |
| Modèle de mail | `outils/prospection/campagnes/ecoles-hors-contrat.mjs` (objet, texte, relance J+7) ; lien traçable `?utm_campaign=ehc-<id>` |
| Angle | notes et bulletins, progression par classe, quiz, emploi du temps des classes et des salles |
| Prix | décision de Quentin du 27/11/2026 : pack sans l'auto-école, PRG, QZZ, CSE, EDT pour 83 € au lieu de 104 € (PR #347, vérifiée sur sa branche : `/packs/enseignant/` « 4 templates pour 83 € ») ; seuls : PRG 15 €, QZZ 19 €, CSE 25 €, EDT 45 € |
| Ordre de fusion | **PR #347 (prix du pack) avant PR #332 (cette campagne)** ; sinon la page et le mail annonceraient 83 € alors que le site affiche 111 € |
| Envoi | OVH via le site, file `/api/prospection` (campagne `ecoles-hors-contrat`, créée sans `parJour`, en pause jusqu'au feu vert), un mail toutes les 2 minutes au total, campagnes en parallèle à tour de rôle, lundi–samedi, 8 h–18 h |
| Copie | copie cachée `quentin.morel@qm-engineering.fr` ; pas de Floriane (mail de masse) |
| Nexora | concept `cpt-ecoles-hors-contrat` ; prospects `vague: "cible-ecoles-hors-contrat"`, segment « Écoles hors contrat et soutien scolaire » |
| Projets Nexora | seulement pour les retours intéressés, après accord de Quentin |
| Validation | page (aperçu Netlify de la PR) et brouillon Gmail validés par Quentin avant tout envoi |

## Cible et exclusions

- Écoles privées hors contrat (primaire, collège, lycée, pédagogies alternatives) et centres de soutien scolaire
  indépendants ; adresse générique ou de l'établissement relevée sur une page précise de son site ; un seul fait vérifié.
- Exclus : établissements sous contrat et publics, réseaux nationaux et franchises de soutien scolaire, écoles de
  musique, danse, théâtre ou langues, auto-écoles, et tout établissement déjà prospecté (campagne `formation`, vagues 14
  et 15 « Écoles privées », Montessori, écoles de musique, Compagnie Antarès, École de musique de Givry).
- Anti-doublon (§ 4 du skill) : `campagne.mjs doublons`, puis Nexora `list_qme` par nom, puis Gmail `in:anywhere
  <domaine>` ; `doublons` relancé juste avant `file`.

## Points ouverts

- **Prix** : réglé par Quentin le 27/11/2026 (pack à 83 € sans l'auto-école, PR #347).
- La démo de l'emploi du temps montre un centre de formation fictif (pas une école) : la page le présente comme
  « établissement fictif ».
- La gestion de classe signale elle-même qu'elle ne remplace pas un logiciel de vie scolaire : la page le dit.

- **Contrôle `doublons` insuffisant** : sur le lot 1, l'outil (PR #330) n'a écarté aucune adresse, alors que 8 établissements
  déjà prospectés en vague 12 ou 14 (dont `info@cipec.com`, adresse identique) ont été trouvés par Nexora et par Gmail.
  Les contrôles Nexora et Gmail restent indispensables.
- **Gmail** : une recherche `in:anywhere {d1 … d16}` renvoie toute la boîte (résultat faux) ; paquets de 6 domaines au
  plus, méthode vérifiée sur 6 domaines déjà contactés (6 trouvés sur 6).
- Aucun centre de soutien scolaire indépendant trouvé : les recherches ne ramènent que des réseaux nationaux ou des
  plateformes, ou des adresses nominatives. Lot dédié à faire, ville par ville, si Quentin le souhaite.

## Lots

### Lot 1 (27/11/2026) : 160 adresses retenues sur 182 trouvées

Repérage dans l'annuaire de l'Éducation nationale (data.education.gouv.fr, filtre « hors contrat ») et dans l'annuaire
de la Fondation pour l'école ; chaque adresse a été relevée sur une page précise du site de l'établissement (champ
`source`), avec un fait tiré de ce site. Fichier hors dépôt (adresses) ; versé dans Nexora au lancement.

| Contrôle | Écartés |
|---|---|
| Relecture (statut à confirmer, réseau, établissement en double, grande école internationale, adresse d'un tiers) | 14 : Al-Kindi, IBS of Provence, Le Lieu Utile, Cours Aliénor d'Aquitaine (Excellence Ruralités), Cours Charles Péguy, Cours Charlemagne, Cours La Boussole (Espérance banlieues), École de Tarcisius (même lieu que le Collège de la Trinité), American School of Paris, British School of Paris, International School of Paris, IDSP, Kingsworth, École de l'Étoile-du-Matin (réseau FSSPX) |
| `campagne.mjs doublons` | 0 |
| Nexora (2 567 fiches, comparaison des noms) | 8 : Steiner-Waldorf Lyon, L'Envolée, Da Vinci School, Mésanges, CIPEC, Boutons d'Or, English School Lyon, Les Pouces Verts |
| Gmail, paquets de 6 domaines (`in:anywhere {…}`) | 0 (méthode jugée insuffisante, refaite ci-dessous) |
| Nexora, seconde recherche par radical du domaine (160 requêtes, témoin `steiner-aix` trouvé) | 0 |
| Gmail, une requête par domaine `in:anywhere "<domaine>"` (160 requêtes ; témoins : `cipec.com` trouvé, domaine inventé vide ; 13 requêtes refaites après dépassement du quota Gmail) | 0 |
| Liste d'opposition | 0 |

Relecture avant mise en file (règle commune du 28/11) : les 160 phrases personnalisées générées par `messages` ont été relues avant `file` le 27/11 ; articles corrigés dans le modèle (« de l'Archipel », « de l'Institution Sainte-Anne », « de l'Ensemble scolaire », « de la Maison d'éducation »), puis mails régénérés.

Répartition : Sud 47, Ouest 48, Nord et Île-de-France 65. À revoir par Quentin s'il le souhaite : Ein Gedi (jeunes
avec un trouble du développement intellectuel), The Old School (anglophone), écoles de deux classes (Montessori by the
Sea, 1-2-3 Colibris, Croque la Vie, 1, 2, 3 Soleil), statut non écrit sur le site mais « hors contrat » dans l'annuaire
officiel (Avicenne, Yunus Emre, Saint-Dominique, Saint-Bernard, Collège Louis et Zélie Martin).

## Journal

| Date | Partis | Réponses | Oppositions | Notes |
|---|---|---|---|---|
| 2026-11-28 (18:57) | 13 | 0 | 0 | Pilotage : 13 premiers mails partis de 14:10 à 17:48, 0 erreur ; 147 en file. Gmail : aucune réponse (une requête par domaine, 13 domaines). Fiches Nexora des 13 : `contacte`, relance au 05/12. Aucune relance due. File sous 150 : lot 2 de sourcing reporté (plusieurs jours d'avance au rythme actuel) |
| 2026-11-28 | 0 | 0 | 0 | Feu vert de Quentin (« go 8 campagnes », 28/11 12:55, vérifié dans la session Audit) : PR #332 fusionnée (squash 7d54b71), page en production (200, noindex, 83 €) ; campagne `ecoles-hors-contrat` créée sans parJour, 160 mails en file (doublons relancé : 0 écarté ; opposition : 0), 160 fiches Nexora `ehc-*` (`a-contacter`), concept `en-ligne` ; pause levée à 14:08 ; tâche planifiée de pilotage lun–sam 18:57 (trig_016NWzdHjzHdLM393bxtDXyh) |
| 2026-11-27 | 0 | 0 | 0 | Mail et page passés à 83 € (décision de Quentin, PR #347 à fusionner avant) ; brouillon Gmail de validation refait |
| 2026-11-27 | 0 | 0 | 0 | Page (PR #332), captures, modèle de mail, brouillon Gmail de validation ; lot 1 : 160 adresses contrôlées ; rien en file, campagne non créée |
