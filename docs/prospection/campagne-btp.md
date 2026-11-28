# Campagne ciblée « btp » (validée le 25/11/2026)

Demande de Quentin du 25/11/2026 : campagne ciblée sur un **pack** et non un template seul, le **Pack Chef de projet BTP**
(`PBT`, en vente, 192 € au lieu de 256 €), présenté comme prêt à l'emploi avec l'ouverture sur du sur-mesure.
Skill : `.claude/skills/campagne-ciblee-pack/`.

| Élément | Valeur |
|---|---|
| Produit | Pack Chef de projet BTP : Planning Gantt (GNT), Circuit de visa (VSA), Levée de réserves (RSV), Non-conformités (NCF), Compte rendu → plan d'actions (CRA), Suivi de chantier par lot (CHT), Registre du DOE (RDE), Conformité des sous-traitants (STR) ; tous en vente (`outils/gumroad/ecart.mjs` du 25/11/2026 : aucun écart) |
| Page concept | `https://qm-engineering.fr/concepts/btp/` : déroulé d'une opération en 8 étapes, une capture réelle de chaque démo `?demo` (données fictives) et un lien vers chaque démo, bloc « Prêt à l'emploi, ou sur mesure » |
| Modèle de mail | `outils/prospection/campagnes/btp.mjs` : deux profils (`profil: "moe"` → réserves et DOE, entrée Levée de réserves ; `profil: "eg"` → pièces de vigilance des sous-traitants et avenants, entrée Conformité des sous-traitants), puis le pack complet ; relance J+7 |
| Cible | maîtres d'œuvre d'exécution indépendants, petits cabinets d'architectes qui assurent la direction des travaux, économistes de la construction, OPC, petites entreprises générales ; exclus : majors, grands groupes d'ingénierie, réseaux nationaux, fiches déjà dans Nexora |
| Envoi | OVH via le site, file `/api/prospection` (campagne `btp`, sans plafond depuis le 25/11/2026, un mail toutes les 2 minutes toutes campagnes confondues), lundi–samedi, 8 h–18 h |
| Nexora | concept `cpt-btp` (brouillon) ; prospects `vague: "cible-btp"` |
| Validation | page, mail type et lot 1 complet validés par Quentin le 25/11/2026 (« Garde tout. Feu vert ») ; PR #302 fusionnée |

## Captures (production, 25/11/2026)

| Étape | Template | Vue de la démo | Fichier |
|---|---|---|---|
| 01 Préparation | GNT | `#gantt` (seul planning de démo du bâtiment : « Rénovation de cuisine ») | `planning.webp` |
| 02 Préparation | STR | `#bord` (alertes) | `sous-traitants.webp` |
| 03 Études d'exécution | VSA | `#registre` | `visas.webp` |
| 04 Chantier | CHT | `#tableau` | `suivi-lots.webp` |
| 05 Chantier | CRA | `#modeles`, modèle « Réunion de chantier » (les réunions de la démo ne sont pas des réunions de chantier) | `comptes-rendus.webp` |
| 06 Chantier | NCF | `#registre` | `non-conformites.webp` |
| 07 Réception | RSV | `#reserves` | `reserves.webp` |
| 08 Réception | RDE | `#pieces` | `doe.webp` |

## Concurrents relevés (réserves, OPR, suivi de chantier), non cités dans les mails

Archipad (module OPR et levée de réserves ; prix affiché sur Capterra à partir de 54,99 €), BatiScript (tarif sur
demande), Kaliti et Finalcad (prix par chantier selon la surface ; Finalcad à partir de 39 €/mois selon Appvizer),
Fieldwire (version gratuite), BulldozAIR (location mensuelle ou annuelle), Procore, Onaya. Sources : annuaires
(Appvizer, Capterra, GetApp, La Fabrique du Net), non vérifiées auprès des éditeurs. Le pack se distingue par l'achat
unique (pas d'abonnement) et la couverture du circuit de visa, du DOE et de la conformité des sous-traitants ; il
n'a ni plans annotés ni photos géolocalisées.

## Points ouverts

- **Quota** : réglé le 25/11/2026. Le plafond global de 50 par jour a été supprimé (PR #303, envoi toutes les
  2 minutes, 300 par jour au plus) et le plafond d'`auto-ecole` retiré. À la demande de Quentin (« Active btp,
  augmente le nombre d'envoi et lance la campagne »), `btp` est active **sans plafond** (`parJour` retiré). Depuis la PR #305,
  les campagnes actives se relaient mail par mail (la moins servie du jour passe d'abord).

## Lots de sourcing

| Lot | Fichier | Adresses | Profils | Contrôles (25/11/2026) |
|---|---|---|---|---|
| 1 | `docs/prospection/lots/btp-lot1.json` (écartés : `btp-lot1-ecartes.md`) | 71, 40 départements | 47 `moe` (22 MOE d'exécution, 10 architectes, 12 économistes, 3 OPC), 24 `eg` | adresse lue sur la page `source` du site de l'entreprise, domaine avec serveur de messagerie ; désinscrits : 0 ; opposition (API) : 0 ; Nexora : 0 doublon ; Gmail (`in:anywhere`, domaine ou adresse) : 0 échange |
| 2 | `docs/prospection/lots/btp-lot2.json` (écartés : `btp-lot2-ecartes.md`) | 88, 64 départements | 54 `moe`, 34 `eg` (une EG retirée : ECIB Project, déjà contacté) | mêmes contrôles ; désinscrits 0 ; opposition 0 ; Nexora 0 doublon hors ECIB ; Gmail : ECIB seulement |
| 3 | `docs/prospection/lots/btp-lot3.json` (écartés : `btp-lot3-ecartes.md`) | 92, 59 départements (dont 04, 08, 09, 18, 26, 32, 39, 43, 46, 53, 58, 60, 61, 64, 70, 77, 80, 81, 93) | 69 `moe` (56 architectes), 23 `eg` ; Architectes Associés retiré (site injoignable à la relecture) | mêmes contrôles ; désinscrits 0 ; opposition 0 ; Nexora 0 ; Gmail 0 |
| 4 | `docs/prospection/lots/btp-lot4.json` (écartés : `btp-lot4-ecartes.md`) | 71, 51 départements (2 au plus par département) | 55 `moe`, 16 `eg` ; ONICO retiré (30 collaborateurs), IBSE retiré (déjà contacté) | mêmes contrôles ; désinscrits 0 ; opposition 0 ; Nexora 0 ; Gmail : IBSE seulement |
| 5 | `docs/prospection/lots/btp-lot5.json` (écartés : `btp-lot5-ecartes.md`) | 68 | 47 `moe`, 21 `eg` ; EGP Bat et Sinequanon retirés (déjà contactés) | mêmes contrôles ; désinscrits 0 ; opposition 0 ; Nexora 0 ; Gmail : EGP Bat et Sinequanon seulement |
| 6 | `docs/prospection/lots/btp-lot6.json` (écartés : `btp-lot6-ecartes.md`) | 68, 52 départements (dont 971 et 976) | 58 `moe`, 10 `eg` (petites EG pour professionnels rares) | règle « aucun doublon entre campagnes » (skill § 4) : `doublons --campagne btp` 0 écarté (n'a pas vu EGP Bat, Sinequanon et ECIB Project, retirés à la main : déjà contactés, notés dans les lots 2 et 5) ; Nexora (nom + radical du domaine) 0 ; Gmail (une requête par domaine, témoins rhon-eco.fr et domaine inventé corrects) 0 ; désinscrits 0 ; opposition 0 ; `doublons` relancé avant `file` : 0 |

À surveiller dans le lot 6 : clientèle mixte avec particuliers (Atrium Maîtrise d'Œuvre, Périé Architecte, Genius Ingénierie,
Cabinet Adélie Parat, Ecoarchi, Hugues Tournier, Atelier Micarré, Kaizen Architecture, Déelles Ingénierie, SPM Construction,
MS Ingénierie) ; taille limite ou plusieurs agences (Seturec, Planète Management, GV Ingénierie, LT Archi, Ingeco, Cobalp, Oslo) ;
activité à la marge (Delage & Couliou, fluides ; BT Consulting et TEC Études, structure ; Alta Aménagement, L2A, Sprint, agencement) ;
un webmail (AD Quadratum) ; domaine de l'adresse différent du site (Atelier Quatre, Daniel Barbier Architecte).

À surveiller dans le lot 5 : clientèle de particuliers (ARCMO, Agence Makao, Halfa Architecture, Concept Habitation, GGC Bâtiment,
Bati Services 28, DESTPEC, TPP Bâti) ; activité limite (Cantal Construction, gros œuvre ; Baffy, second œuvre en macro-lots ;
EPC Dax, ingénierie pour entreprises ; Esquisse Aménagement, aménagement de bureaux) ; taille (AMGX, GERA Architectes, 13 personnes) ;
webmails (Agence Mobé, Alpes Travaux Locaux, ARCMO, Atelier R-2, AEF, Halfa Architecture, CBC MOE, EG TCE).

À surveiller dans le lot 4 : taille limite (Cosinus, 20 personnes ; Brail Architectes, 11 ; MP Constructions, petit groupe
régional) ; clientèle mixte avec particuliers (EGV Bâtiment, RC Bâtiment, Renovo, Alex Construction, STB Groupe, Atelier 9F,
Atelier Kreizenn, Mi'Mobat) ; trois webmails (CRITIQ, Architecture AML, Cigma Akenine).

À surveiller dans le lot 3 : pour 14 cabinets d'architectes, la direction de travaux est déduite de leurs ouvrages, pas écrite
sur le site ; quatre entreprises générales à forte part de gros œuvre et de maisons (Art Construction, Constructions Tedoldi,
JBM Constructions, Chrétien Bâtiment) ; trois webmails peu explicites (Itinéraires Architecture, Miquel Coordination,
Atelier 223).

À surveiller dans le lot 1 : cinq entreprises générales travaillent surtout pour des particuliers (Aedis Rénovation,
MB Rénovation, 4S Rénovation, Renov Maison Sud, BR Habitat Espace Harnois), l'angle « sous-traitants » leur convient
moins ; sept adresses en webmail générique affichées sur le site ; Bloc Construction : adresse reconstituée depuis
« contact[at]… » ; Auxilium Projets : deux domaines sur le site, seul le `.fr` reçoit du courrier.

## Journal

| Date | Partis | Réponses | Oppositions | Notes |
|---|---|---|---|---|
| 2026-11-25 | 0 | 0 | 0 | Page (PR #302, aperçu contrôlé), captures, modèle de mail, brouillon Gmail de validation, concept Nexora `cpt-btp` (brouillon), lot 1 (71 adresses vérifiées) ; en attente de validation et de décision sur le quota |
| 2026-11-25 | 0 | 0 | 0 | Feu vert de Quentin ; PR #302 fusionnée, page en ligne (200, noindex) ; campagne `btp` créée en pause (`parJour: 12`) ; 71 mails en file (opposition revérifiée : 0) ; 71 fiches Nexora `a-contacter` ; concept `cpt-btp` en ligne. Rien ne part avant la décision sur le quota |
| 2026-11-25 | 0 | 0 | 0 | Campagne `btp` activée sans plafond (pause levée à 13 h 33) après la suppression du plafond global (PR #303) |
| 2026-11-25 | 1 | 0 | 0 | Envoi en parallèle des campagnes (PR #305, autre session) : premier mail btp parti à 13 h 44. Lot 2 (88 adresses) contrôlé, mis en file et versé dans Nexora (`lot: 2`) ; pilotage quotidien planifié lun–sam 18 h 23 |
| 2026-11-25 (bilan 18 h 23) | 34 | 0 | 0 | 34 premiers mails partis sans erreur ni écarté ; 125 en file ; 2 filtres Mailinblack (Time and Co, NJC Economie) attendent la validation d'expéditeur par Quentin ; aucune relance due ; lot 3 de sourcing lancé (file sous 150) |
| 2026-11-25 (soir) | — | — | — | Lot 3 (92 adresses) contrôlé, mis en file et versé dans Nexora (`lot: 3`) |
| 2026-11-26 (bilan traité le 27/11 au matin, pilotage reçu en retard) | 78 | 1 « STOP » | 1 | 112 premiers mails partis au total, aucune erreur ; RHON'ECO « STOP » → liste d'opposition (27/11) et `oppose` ; AMO Services : adresse plus attribuée → `perdu` ; 6 nouveaux filtres Mailinblack (EPC, EIC, Axxion, NiU, Partition, Di Raffaello), 8 au total à valider par Quentin ; 139 en file → lot 4 de sourcing lancé |
| 2026-11-27 (matin) | — | — | — | Lot 4 (71 adresses) contrôlé, mis en file et versé dans Nexora (`lot: 4`) ; 200 en file |
| 2026-11-27 (point de 16 h) | 76 dans la journée | 1 refus poli | 0 | Cabinet Lechevallier : retraite et fermeture au 30/11 → `perdu`, brouillon de réponse courte (Floriane en Cc) à valider ; 2 nouveaux filtres Mailinblack (Artech, BTCE), 10 au total ; 134 en file → lot 5 de sourcing lancé |
| 2026-11-27 (soir) | — | — | — | Lot 5 (68 adresses) contrôlé, mis en file et versé dans Nexora (`lot: 5`) ; EGP Bat et Sinequanon retirés (déjà contactés) ; 194 en file, 196 premiers mails partis au total |
| 2026-11-27 (bilan 18 h 23) | 93 dans la journée | 0 nouvelle | 0 | 205 premiers mails partis au total, aucune erreur ; 92 fiches passées en `contacte` (relance le 04/12), Lechevallier reste `perdu` ; 2 nouveaux filtres Mailinblack (Delgi Constructions, Viano BTP), 12 au total à valider par Quentin ; 185 en file (pas de nouveau lot) ; aucune relance due avant le 02/12 |
| 2026-11-28 (bilan 18 h 23) | 60 dans la journée | 0 | 0 | 265 premiers mails partis au total, aucune erreur ; 60 fiches en `contacte` (relance le 05/12) ; 6 nouveaux filtres Mailinblack (Andrieu Construction, Osiris Bâtiment, Chouzenoux Architecture, Amiot Arnoux Architectes, MAARCHITECTES, Keops Architecture), 18 au total à valider par Quentin ; 125 en file → lot 6 de sourcing lancé ; aucune relance due avant le 02/12 |
| 2026-11-28 (soir) | — | — | — | Lot 6 (68 adresses) contrôlé selon la règle « aucun doublon entre campagnes », mis en file et versé dans Nexora (`lot: 6`) ; 3 doublons retirés à la main (EGP Bat, Sinequanon, ECIB Project) ; 193 en file |
