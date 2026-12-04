# Prompt de la session « [Prospection] Dernières relances sur mesure » (04/12/2026)

Feu vert du GOD (décision de Quentin du 04/12/2026). Création refusée à l'agent prospection par le contrôle d'outil :
à lancer par le GOD ou par Quentin (titre ci-dessus, tag `prospection`, modèle Sonnet), avec ce texte.

---

Français, économe (sorties filtrées), pas de sous-agent ni de workflow, aucune question à Quentin. Lis CLAUDE.md (main),
`.claude/skills/campagne-ciblee-pack/SKILL.md` (§ envoi OVH) et `docs/templates/communication/REGLES-PROSPECTION.md`.

Objectif : envoyer en douceur, par la file OVH du site (`/api/prospection`, outil `outils/prospection/campagne.mjs`, jeton
injecté par le proxy), la « dernière relance » aux prospects **sur mesure** en retard.

1. **Export** : Nexora (`list_qme` prospects, `dueOnly: true`, suivre `nextOffset`) → seulement les vagues numériques 1 à 36
   (exclure `cible-*`, `metier-*`, `registres`, et les étapes repondu, rdv, concept, devis, perdu, oppose). Pour chacune,
   `get_qme` : adresse (`emailSource` ou `contact`), `mailObjet`, date du premier mail (notes « JJ/MM/2026 : mail vague N
   envoyé »), vague. Lots de 50, résultat dans un JSON du scratchpad.
2. **Écarts (anti-doublon, obligatoire)** : Gmail `in:sent to:<adresse> after:2026/11/27` ; si une dernière relance (« Je me
   permets un dernier message ») est déjà partie, écarter (couvre les anciens lots 1-2). Écarter toute adresse ayant répondu
   (`from:` adresse ou domaine) et toute adresse ou domaine en opposition (`campagne.mjs opposition`).
3. **File OVH** : campagne `derniere-relance-surmesure` (`POST /api/prospection/campagne { id, nom, pause: false }`), messages
   type « premier », objet « Re: <mailObjet> », texte de la dernière relance du 02/12 (exemple envoyé : fil Gmail
   `1a1b730e30f9297b`) : « Bonjour, Je me permets un dernier message au sujet de ma proposition du <date>. Si le sujet n'est
   pas d'actualité pour vous, c'est tout à fait compris : je ne vous relancerai plus. Si la question revient un jour, ma
   plaquette et des exemples d'outils restent disponibles ici : https://qm-engineering.fr/?utm_campaign=derniere-relance-v<vague>#documents
   Je vous souhaite une bonne fin d'année. Bien cordialement, » (signature et mention ajoutées par le serveur, pas de Cc).
   Campagnes actives non interrompues (tour de rôle). Premier lot de 20, contrôle `etat`, puis le reste.
4. **Nexora** (`upsert_many`, 400 au plus, `echanges` relus puis complétés) : échange daté « Dernière relance mise en file OVH »,
   `dernierMessage`, `relance` = J+7, `prochaineAction` « Sans réponse au <J+7> : perdu (sans réponse) ». Fiches écartées car
   déjà relancées : `relance` vide, « Dernière relance faite : plus de relance ».

Suivi : envois (`etat … details`), passage en perdu « sans réponse » à J+7. Compte rendu : une ligne datée en tête de
`docs/pilotage/etat/prospection.md` (branche `claude/etat-routines`). Contact du GOD seulement en cas de blocage.
