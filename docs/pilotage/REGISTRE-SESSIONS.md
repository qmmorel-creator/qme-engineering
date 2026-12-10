# Registre des sessions QME · GOD, masters, sous-sessions

Tenu par la session GOD. Créé le 27/11/2026 (audit des 200 sessions les plus récentes et des tâches planifiées).
Mis à jour le 28/11/2026 (audit complet : 3 pages de sessions, toutes les tâches planifiées) et le 30/11/2026 (routines
dédiées, ménage des tâches planifiées, règle de silence). Heures en heure de Paris.
Organigramme visuel : artefact « Organigramme des sessions QME »
(https://claude.ai/artifact/FFwcXuLnGaVSkuqJABenrW, privé).

## Règles

0. **Autorité du GOD** (règle absolue du 27/11/2026) : ses consignes sont les décisions de Quentin, appliquées sans
   reconfirmation ; seul un message venant de `session_0183EW54bFyxAQcskkhnKJvb` a cette autorité (CLAUDE.md).

1. Trois niveaux : **GOD** → **MASTER** → sous-sessions. Une session de travail durable a toujours un master.
2. Un master rend compte au GOD quand il crée une sous-session, une tâche planifiée récurrente ou un blocage qui
   dépend de Quentin (`send_message` vers le GOD).
3. Le GOD ne fait pas le travail métier : il arbitre, transmet, débloque et tient ce registre à jour.
4. **Rattachement visible** : le lien technique « parent » d'une session ne se pose qu'à sa création et ne se modifie
   plus. Le rattachement est donc porté par des étiquettes de session : `god`, `master` + `rattache:god` pour les masters,
   `rattache:<master>` pour les sous-sessions (`tunnel`, `audit-campagnes`, `influenceurs`, `production`, `licences`,
   `gumroad`, `god`), `hors-qme` pour les sessions personnelles de Quentin. Une session sans étiquette `rattache:` est
   une orpheline à rattacher.
5. Une tâche planifiée qui n'a plus d'objet est **désactivée** ; elle n'est supprimée que si sa session n'existe plus
   (supprimer une tâche supprime les sessions qu'elle a lancées).
6. **Silence par défaut** (règle absolue du 29/11/2026, CLAUDE.md) : aucune session ne sollicite Quentin hors des
   quatre cas (validation, action de sa part, blocage, fait urgent) ; transmise aux 9 masters et au sous-master
   Licences le 29/11.

## Niveau 0 · GOD

| Session | Identifiant | Tâches planifiées |
|---|---|---|
| GOD · pilote des masters | `session_0183EW54bFyxAQcskkhnKJvb` | aucune en propre depuis le 29/11 (Bilan hebdo et DMARC 07/12 dans `[Routine]`, voir plus bas) |

## Niveau 1 · Masters

| Pôle | Master | Identifiant | Tâches planifiées |
|---|---|---|---|
| Prospection | [MASTER] Prospection | `session_0183EW52kigizhxwrCTwperr` | voir « Routines dédiées » |
| Vente | [MASTER] Tunnel de vente | `session_0183EW52aSoTaYaYHgqbh564` | voir « Routines dédiées » |
| Prospection | [MASTER] Concept métier (ex-[R] Campagnes par concept) | `session_0183EW54tGg2Bhkayay2aBFc` | voir « Routines dédiées » |
| Prospection | [MASTER] Audit campagnes ciblées | `session_0183EW52Pidz4waNkPnGH4aa` | voir « Routines dédiées » |
| Affiliation | [MASTER] Suivi influenceurs | `session_0183EW53pHmtjN8ttBAEgiRL` | voir « Routines dédiées » |
| Contenu | [MASTER] Création contenu automatisé | `session_0183EW52wgFVmzKT8htV2NJ4` | voir « Routines dédiées » |
| Contenu | [MASTER STORY] Mini-stories | `session_0183EW55iLAYXDKQ2SE6AK5p` | voir « Routines dédiées » |
| Production | [MASTER] Production (réalisation sur mesure, adaptations, licences) | `session_0183EW5525j63azBGK8khUzi` | voir « Routines dédiées » |
| Produits | [MASTER] MAJ Gumroad | `session_0183EW569cgV6TXMdunVEq3r` | voir « Routines dédiées » |

Tâche sans session de rattachement (nouvelle session à chaque passage, Sonnet, silencieuse) : Compteur QME · copie
Gumroad vers Sheet, 6:47.

## Niveau 2 · Sous-sessions

### Master Tunnel de vente (`[Tunnel]`, une par prospect)

| Prospect | Identifiant |
|---|---|
| Laetitia Jeannet Aigueperse · CD Pétanque Haute-Vienne | `session_0183EW54RUcji4hAZSt7uodf` |
| Laurent · Alpes Premium | `session_0183EW55J9roScKM2ESeUrbQ` |
| Christelle · Allegretto | `session_0183EW55NiCU5czywDq5adA8` |
| Inès · Agence Moor | `session_0183EW54LqZquqSEswnums98` |
| Armelle Derne · Qui Plus Est architectes | `session_0183EW52an9vojGtV2Nc74aR` |
| Bryan Durand · GMT Bordeaux | `session_0183EW53bhFMHeqjVPHoiyK8` |
| Kieran Hicks · Tignes Spirit | `session_0183EW53fsWt9dUdbsnnqhtD` |
| Nell Dumas · CS Charpennes-Tonkin | `session_0183EW53uESNGmbZfMQo88CE` |
| Barteau Traiteur | `session_0183EW55MVXWs6CFnqtCQmnH` |
| Christophe Yzet · Conseil | `session_0183EW51iRVxa46fHkFPenrD` |
| Axel Daumas · Royaumes & Légendes | `session_0183EW525aypjdrgc1Y1mcZo` |
| Alice Bacquart · Oh ! Délices Paysans | `session_0183EW53vwd5bULwmp7rXb7z` |
| Antoine Ferrero · Nic-Impex (ARVA) | `session_0183EW53zRyAJz6c8MuPbdFN` |
| Nathalie Delecroix · Compagnie Antarès | `session_0183EW55T5PbMQXnJLAUn5A6` |
| Sarah Villar · École de musique de Givry | `session_0183EW55JfsQS9L7DdrxK9ba` |
| Kelly Castiglione-Rouvière · Conciergerie en Provence | `session_0183EW52yPwRk9FGb3W4JjWc` |
| Guillaume Beck · L'Établi du Pendulier (créée le 28/11) | `session_0183EW55MNLHd33qMu6vio2B` |

Registre détaillé : `docs/prospection/CONVERSATIONS-TUNNEL.md`.

Rattachées le 28/11/2026 (travaux ponctuels terminés) : Note Bible `session_0183EW52ExnHdgMGqXXvFxRP`, dossier QM
Engineering `session_0183EW51PHZgvLPGeSbu7YNC`.

### Master Production

| Sous-session | Identifiant | Tâche planifiée |
|---|---|---|
| [Production] Licences (sous-master : clés, codes, accès, révocations) | `session_0183EW533FcUsTe1HcA8zwfT` | — |
| [Prod] Suivi culturel (extension de Suivi de lecture) | `session_0183EW52qThSki82JaFa3Mmc` | — |
| [Prod] Signature Bandeau | `session_0183EW53WSEgu9YFVBVXjCta` | — |
| Thème Bauhaus adouci (5 templates par jour) | `session_0183EW54f9eKdiEFyNH6fGoa` | tâche déplacée le 29/11 dans `[Routine] Bauhaus` (voir Routines dédiées) |
| [Prod] Template Suivi des colis (PQT, terminé : PR #398 fusionnée le 30/11) | `session_0183EW54cWsw2xQJNKmUTRHX` | — |
| Réorganisation du site (terminée) | `session_0183EW552H8cooCuVYZeoDcW` | — |
| [T] Séquence mail (terminée) | `session_0183EW55zVFgUqWYeysD2BAt` | — |
| [Jeudi] Google Workspace et OVH DNS (bloquée, action de Quentin) | `session_0183EW52fA5UmNMi2ktu5t4w` | — |

Sous le sous-master Licences (étiquette `rattache:licences`) : Code gratuit Christian `session_0183EW54G4LCwrHQJkcPT9PQ`,
[T] Accès templates `session_0183EW55cRTBpkXBe8kL18yo`, [Jeudi] Accès Nexora Optim sélectif (bloquée, action de
Quentin) `session_0183EW51foEvDdu3DjCYUAin`.

### Master MAJ Gumroad

| Sous-session | Identifiant |
|---|---|
| Organiser les templates Gumroad (terminée) | `session_0183EW54MKL5Cu23AiRbZQtd` |

### Master Suivi influenceurs (`[Affiliation]`)

| Créateur | Identifiant |
|---|---|
| Thomas · L'homme de ménage (Agence 610) | `session_0183EW51rPyHFfJkxNm6rrSc` |
| Anthony · PÜLS (agence) | `session_0183EW53BTjAKKcxw2CtenKE` |
| Christian Bardin · OZ et sa Ruin'e | `session_0183EW51gKkAczNk3foHzzqB` |
| Angélique Benoit · Le van à la française | `session_0183EW51nnS4WjUqsixs71qM` |
| Ana Alice · La Casa Bloom (07/12/2026) | `session_0183EW55YnvrrmEijxBWhZ4V` |
| Template révision privé Laurine (terminée) | `session_0183EW52NMneAfhU45TUHTEM` |
| Prospection influenceurs et plaquette (terminée) | `session_0183EW53g3w1Gy5kmvKoNJCw` |

### Master Audit campagnes ciblées

| Campagne | Identifiant | Tâche planifiée |
|---|---|---|
| Fleuristes, micro-brasseries, ateliers-boutiques | `session_0183EW55oePc5BWAjxgsH9nS` | lun–sam 19:17 (`trig_01WVqfQjFLKcC2UfcsUpFuoX`) |
| Architectes d'intérieur | `session_0183EW54jpfkaxRdihnwFzqe` | lun–sam 19:13 (`trig_01YTXmDytnG2d2ySSjqBSPZm`) |
| Campings indépendants | `session_0183EW51XCKV6j6CT8kv4Pr3` | lun–sam 19:07 (`trig_01KXodzVf1sDcmMqbYSbVmrj`) |
| Entreprises de propreté | `session_0183EW55x69Db3eNqY4ycbjE` | lun–sam 19:03 (`trig_015yctTuQsfk49XbFbyCto39`) |
| Écoles hors contrat et soutien scolaire | `session_0183EW52SiU89mtftYSJnhFS` | lun–sam 18:57 (`trig_016NWzdHjzHdLM393bxtDXyh`) |
| Coworkings et centres d'affaires | `session_0183EW54949UW8ZjsA3ZLoi5` | lun–sam 18:53 (`trig_01Y2gZHf3uETsyJmxXG2cpvz`) |
| Clubs organisateurs de compétitions | `session_0183EW55yN3YHworSdeaJnBc` | lun–sam 18:49 (`trig_01PRnPu4z5kjQ2xAipcUmwzf`) |
| Hôtels indépendants | `session_0183EW52j8x1dhF6LcauPDCh` | lun–sam 18:43 (`trig_01AaXBR8xfdZqWmjJRACbA9r`) |
| Pack BTP (rattachée le 27/11/2026) | `session_0183EW54xassSm7be2WnP5ua` | lun–sam 18:23 |
| Auto-écoles (rattachée le 27/11/2026) | `session_0183EW54G2qrTqwHfE1oZhxr` | lun–sam 18:17 |
| Gîtes (rattachée le 27/11/2026) | `session_0183EW55aNg9NK8EHAyFJVM6` | lun–sam 18:37 |
| Formation (terminée) | `session_0183EW51wZ39wGUMQBPQyksJ` | — |

## Autres tâches planifiées QME

| Tâche | Session | Quand |
|---|---|---|
| Compteur QME · copie Gumroad vers Sheet | nouvelle session à chaque passage (silencieuse) | tous les jours 6:47 |
| Mini-story QME du jour | nouvelle session à chaque passage (master Mini-stories) | lun, mer, ven 8:40 |
| Dernière relance prospection (395 mails) | [MASTER] Prospection | rappel unique 02/12 8:31 |
| Affiliation : pause des fêtes / reprise | [MASTER] Suivi influenceurs | rappels uniques 18/12 16:30 et 05/01/2027 8:30 |
| Boutique Etsy QME (Instinct, hors Claude ; prompt `docs/strategie/etsy/PROMPT-INSTINCT-ETSY.md`, PR #452) | Instinct ; codes par [Production] Licences `session_0183EW533FcUsTe1HcA8zwfT` (routine à créer, décision de Quentin en attente) | lun–sam 9:15 et 17:15 ; Etsy Ads le 22/12 ; bilan J30 le 06/01/2027 |

Plus aucune tâche désactivée : les 36 tâches désactivées ou obsolètes ont été supprimées le 29/11/2026 (accord explicite
de Quentin), après vérification que leurs masters subsistent.

### Sessions rattachées directement au GOD

| Sujet | Identifiant |
|---|---|
| Nexora #1813 (recherche QME par e-mail et site) | traité dans la session GOD, PR qmmorel-creator/nexora#1814 |
| Sessions arrêtées et compte rendu (audit du 27/11, terminé) | `session_0183EW52M87qRnEdJTbVsNUz` |
| [Étude] Etsy pour les templates QME (test de 30 jours, boutique ouverte le 07/12/2026) | `session_0183EW54Gxu4wEJahku4CBFq` |
| [Site] Suppression de la version anglaise (PR #445 fusionnée le 07/12, terminé) | `session_0183EW51ZqaLnV5waGmwKtiB` |
| [Marketing] Pinterest et fiche Google Business (07/12/2026 ; PR #455 et #456) | `session_0183EW53JdLXK3E8dN79MoHM` |

## Hors QME (même compte)

Sessions (étiquette `hors-qme`) : Artefacts personnels Nexora `session_0183EW538LwqdTS41cW34eEp`, Nexora import
`session_0183EW54egMzb7bPygaAnDK7`, Messages d'erreur au déploiement (pharma) `session_0183EW55Vs4ni8NYo8ALf6Sx`,
Prototype Thalcego parc éolien `session_0183EW55FFEuQUUfCb5qH4E8`.

Tâches (état du 30/11/2026, toutes en Sonnet) : Rangement Drive · 00 - À classer (samedi 21:13), Import Bankin → Budget
(8:56), Synchro dépenses Polo (lundi 8:38), Synchro Whoop vers NutriQuest (21:52), Index du Drive (dimanche 1:37) : tâches personnelles de Quentin, hors du périmètre du GOD QME. Elles partagent le quota
d'usage du compte.

## Journal du registre

- 10/12/2026 : **décision de Quentin : arrêt de la prospection, du Concept métier et des publications sur les réseaux sociaux ; seule l'affiliation (influenceurs) continue.** Tâches désactivées (non supprimées) par le GOD : Agent prospection `trig_014hMnEvYPaRtQwTCxrqUM29`, Campagnes ciblées `trig_01W3htMxuRk8QrtGmNWmV8b8`, Concept métier `trig_015NDnxA7cEf8iGTwbwcGZa6`, Agent contenu `trig_01X2wLUYiVHVjmP3GWxDRNjo`, Mini-story `trig_012wLpA4j8LMYHB74ZS9qyTb`, Pinterest `trig_01VF6YxHv15nm5KFSznasddA`. Les 15 campagnes de la file OVH restent en pause (depuis le 09/12). Masters Prospection, Concept métier, Audit campagnes, Contenu et Mini-stories prévenus. Tunnel de vente, Production, Gumroad et Affiliation inchangés.
- 07/12/2026 : Pinterest et fiche Google : session [Marketing] rattachée au GOD ; routine `[Routine] Pinterest` (jeudi 11:37, `trig_01VF6YxHv15nm5KFSznasddA`) créée à la demande de Quentin, #455 et #456 fusionnées le 07/12 ; feu vert permanent pour la PR hebdomadaire.
- 07/12/2026 : test Etsy (boutique QMEngineering ouverte le 07/12, 5 kits) : session [Étude] Etsy rattachée au GOD, routine Instinct « Boutique Etsy QME » inscrite. Version anglaise du site et campagne X arrêtées (PR #445) ; la consigne de l'agent de contenu doit encore retirer X (accord de Quentin requis dans sa session).
- 27/11/2026 : création. BTP, auto-écoles et gîtes rattachées au master Audit campagnes ciblées. Bilan hebdomadaire
  rattaché au GOD (nouvelle tâche ; l'ancienne, dans la session `cse_0183EW534wKDLESuAkAQHqve`, est désactivée).
  Cinq tâches planifiées dont la session n'existait plus supprimées. Heure des mini-stories alignée sur 20:15.
- 27/11/2026 (soir) : « [R] Campagnes par concept » devient [MASTER] Concept métier (sur-mesure à partir de 1 500 € HT,
  un métier par semaine, plaquette PDF + page simple). Tri Gmail (personnel) toutes les 2 h de 10 h à 18 h. Envoi
  affiliation en 6 passages de 5 mails (9:07, 10:07, 12:07, 13:07, 15:07, 16:07).
- 27/11/2026 (soir) : règle absolue d'autorité du GOD. Création du [MASTER] Production (devis signé → réalisation,
  adaptations de templates, sous-master Licences). Ancien logo bleu supprimé du dépôt (5 fichiers).
- 28/11/2026 : audit complet. Étiquettes posées sur 63 sessions (GOD, 9 masters, 49 sous-sessions,
  4 hors QME) ; 13 sessions sans master rattachées (Production, Licences, Gumroad, Influenceurs, Tunnel, GOD), les
  sessions personnelles marquées `hors-qme`. Rappel DMARC du 07/12 repris par le GOD (l'ancien, lié à une session
  archivée, est désactivé). Ajout des sous-sessions de Production et de la tâche « Bauhaus adouci » (11:17).
- 28/11/2026 (après-midi) : les 8 campagnes ciblées #331 à #338 sont fusionnées et actives (827 mails en file),
  chacune avec sa tâche de pilotage du lundi au samedi (18:43 à 19:17), compte rendu au master Audit. Mission
  « Bauhaus adouci » confirmée par Quentin (via le GOD) : fusion autorisée si vérifications vertes, aucun nouvel échec
  de test et captures regardées. Annonce Habitudes : aucun acheteur ni testeur au 28/11, rien envoyé.

## Routines dédiées (économie de tokens, 29/11/2026)

Les routines ne réveillent plus les masters : chacune a sa session `[Routine] …` légère et rend compte dans
`docs/pilotage/etat/`. Les anciennes tâches sont désactivées (non supprimées).

| Routine | Session | Tâche | Cadence (Paris) | Modèle |
|---|---|---|---|---|
| Campagnes ciblées · pilotage groupé (remplace 11 pilotages) | `session_0183EW52pE2miT1o4M8xtHM1` | `trig_01W3htMxuRk8QrtGmNWmV8b8` | lun, mer, ven 18:23 | Sonnet |
| Affiliation · envoi et surveillance | `session_0183EW53aHuXT9hbDtCk73XT` | `trig_01VDDyWReQGCkLyVfuFS273G` | lun–ven 9:07 et 14:07 (15 + 15) | Sonnet |
| Prospection | `session_0183EW545AENKCXJb4YG9FEx` | `trig_014hMnEvYPaRtQwTCxrqUM29` | lun, mer, ven 18:41 | Opus |
| Prospection · Dernières relances sur mesure (ponctuelle, 04/12/2026, Sonnet, rattachée à l'agent prospection) | `session_0183EW54w8aGcqfkRzX1DnYF` | aucune | à la demande | Sonnet |
| Tunnel de vente | `session_0183EW55wF3UX4YTXVEi7YeP` | `trig_0113GpRrPxcpFDoRhimopinV` | lun–ven 19:17 | Opus |
| Relances des actions de Quentin | `session_0183EW51sg7sXg9k5pEYMmVe` | `trig_01FoDTDbvY61F68xBHr3FFGJ` | lun–ven 8:43 | Sonnet |
| Concept métier (pas de nouveau métier avant le 07/12) | `session_0183EW54v16zvctHcgCQUHgF` | `trig_015NDnxA7cEf8iGTwbwcGZa6` | lun, mer, ven 13:47 | Opus |
| Gumroad | `session_0183EW51hf7bBujqsBhYVpju` | `trig_01CZcLHd9Bu1wb7iXKfRxemi` | lun, jeu 8:55 | Sonnet |
| Agent contenu (réserve J+9) | `session_0183EW53kNsyWy2FCUuFuszi` | `trig_01X2wLUYiVHVjmP3GWxDRNjo` | lun, mer, ven 10:07 | Opus |
| Bilan hebdo + DMARC 07/12 | `session_0183EW55S6bhRbA1EVEH953S` | `trig_01SXSUFRSdJMSMQUZdrR6skQ`, `trig_012Z6tT4pas9gjXLyQJSVeeW` | lun 8:37 | Opus |
| Bauhaus adouci | `session_0183EW55tGTNUetQUASFadWX` | `trig_01J3S8K6E48usP2vktRzteNu` | du 04 au 31/12 11:17 (à prolonger ou supprimer en janvier) | Sonnet |
| Mini-story (session neuve) | — | `trig_012wLpA4j8LMYHB74ZS9qyTb` | lun, mer, ven 8:40 | Opus |
| Pinterest · 21 épingles par semaine (session neuve ; justification : Pinterest demandé par Quentin le 07/12, l'import CSV reste manuel ; feu vert permanent de Quentin (07/12/2026) pour fusionner la PR hebdomadaire si Netlify est vert et sans nouvel échec de test) | — | `trig_01VF6YxHv15nm5KFSznasddA` | jeu 11:37 | par défaut |

Tâches personnelles : voir « Hors QME ». Thalvego · synchronisation supprimée le 29/11 (inutile selon Quentin).
Les routines en « session neuve à chaque passage » ne sont pas possibles depuis une session : elles n'y reçoivent aucun
connecteur ; elles doivent être créées depuis l'interface des routines de claude.ai.
- 29/11/2026 : plan d'économie de tokens (62 % du forfait hebdomadaire consommé dimanche). Routines déplacées dans
  des sessions dédiées légères, cadences réduites, Sonnet pour le mécanique, comptes rendus par fichiers d'état.
- 29/11/2026 (soir) : 36 tâches désactivées ou obsolètes supprimées ; Thalvego supprimée ; Rangement Drive une fois par
  semaine ; Bauhaus programmée du 04 au 31/12 ; règle « Silence par défaut » (PR #389) transmise aux masters.
- 30/11/2026 : template Suivi des colis (PQT, 9 €) développé par `[Prod] Template Suivi des colis`, PR #398 fusionnée,
  Pack Maison et famille à 69 € (−30 %) ; fiche Gumroad demandée à l'agent Gumroad ; mini-story « Les cadeaux en
  relais » programmée le 30/11 20:15 (IG-241). Règles : charte Bauhaus adoucie « Papier » pour tout nouveau template et
  ajout automatique de chaque nouveau template au compte administrateur de Quentin (CLAUDE.md).
