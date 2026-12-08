# Oh ! Délices Paysans · devis QME-2026-017 et proposition technique (08/12/2026)

**Statut : NON envoyés, prix à valider par Quentin.** Aucun brouillon Gmail tant que le prix n'est pas validé (un
brouillon avec pièces jointes ne se modifie pas : il faudrait le refaire).

Sources : compte rendu de Quentin après sa discussion avec Alice Bacquart et ses arbitrages du 08/12/2026 (session GOD,
transmis à la conversation dédiée `[Tunnel] Alice Bacquart · Oh ! Délices Paysans`).

| Fichier | Statut |
|---|---|
| `2026-12-08 - Devis - Oh ! Délices Paysans.pdf` (2 p.) | Brouillon. Forfait unique 8 000 € HT (4 000 + 4 000), sans abonnement, validité 08/01/2027, premier planning pour mars 2027 sous réserve d'une signature au plus tard le 08/01/2027, identité légale complète (EI, SIRET 921 017 331 00023, APE 6201Z) |
| `2026-12-08 - Proposition - Oh ! Délices Paysans.pdf` (3 p.) | Brouillon. Besoin retenu, modules, cycle mensuel, moteur, comptes et données, déroulé jusqu'à mars 2027, forfait, abonnements techniques à la charge de la boutique (Supabase gratuit / Pro), éléments à préciser au lancement (une ligne) |

Sources : `devis.html`, `proposition.html`, `commun.css` (charte des offres Pendulier, ARVA et Antarès, police Outfit
locale), rendu Playwright A4.

## Chiffrage au temps passé (TJM 500 € des réglages Nexora, 8 h par jour)

| Poste | Heures |
|---|---:|
| Cadrage avec Alice et reprise des données Baserow | 10 |
| Socle : base de données, comptes et deux profils, connexion, écrans mobile et ordinateur | 16 |
| Annuaire des producteurs et contraintes extensibles | 10 |
| Réglages : jours, créneaux, effectif par créneau, fériés, quotas en % | 6 |
| Saisie des indisponibilités, date limite, e-mails | 8 |
| Moteur d'optimisation (quotas, samedis et fériés, contraintes, report du solde, rapport des non pourvus) | 32 |
| Planning : affichage, ajustement manuel contrôlé, publication | 12 |
| Échanges de dernière minute | 10 |
| Tableau de bord des quotas | 6 |
| Export iCal et PDF imprimable | 6 |
| Recette sur un vrai mois, formation, mise en service | 12 |
| **Total** | **128 h = 16 j × 500 € = 8 000 € HT** |

**Écart à trancher par Quentin** : la fourchette annoncée à Alice le 17/11 était de 1 000 à 5 000 € de mise en place.
8 000 € la dépasse ; 5 000 € correspondrait à un TJM effectif de 312,50 €.

## Hypothèses retenues

- Éléments à préciser au lancement du projet (décision de Quentin du 08/12, via le GOD) : jours d'ouverture et
  horaires, effectif type, contraintes initiales, nombre d'administrateurs, fériés travaillés, date limite de saisie.
  Simples réglages de l'outil, sans effet sur le prix : ni questions à Alice, ni hypothèse chiffrée. Une seule ligne
  dans la proposition.
- Hébergement de l'application et envoi des e-mails sur des offres gratuites ; base Supabase au nom de la boutique
  (tarifs vérifiés le 02/12/2026 pour l'offre Pendulier). Taux hors garantie 65 € HT/h (repris des offres envoyées).
- Échéancier 50 / 50 comme les offres déjà envoyées.

À ranger dans Drive (`02 - Proposition`, `03 - Devis`) le jour de l'envoi seulement, dans la version réellement émise.
