# L'Établi du Pendulier · besoin produit (suivi des réparations d'atelier)

> **NE PAS DÉVELOPPER POUR L'INSTANT.** Document d'information pour le Master Production. Le développement ne démarre
> qu'après signature d'un devis (QME-2026-014) et passation officielle par le Master Tunnel de vente.

- **Client potentiel** : Guillaume Beck, L'Établi du Pendulier, 52 rue Louis le Grand, 39140 Bletterans
  (réparation et restauration d'horloges et de pendules anciennes, vente de pendules neuves).
- **Source** : compte rendu de Quentin de la visio du 02/12/2026, transmis par la session GOD. Rien n'est ajouté au-delà
  de ce compte rendu ; les points ouverts sont listés à la fin.
- **Suivi commercial** : fiche Nexora QME `p-2d8cfa3696`, client `c-etabli-pendulier`, projet Nexora
  « L'Établi du Pendulier-horlogerie », conversation dédiée `session_0183EW55MNLHd33qMu6vio2B`.

## 1. Contexte

- L'atelier compte 2 personnes aujourd'hui et va passer à 4 ou 5 salariés.
- Besoin principal : centraliser ce qui est fait sur chaque horloge ou pendule, y compris quand le patron n'est pas là.
- Attente de simplicité : **pas de vue éclatée, rien de compliqué**. Un produit de **suivi de réparation uniquement**.

## 2. Données

| Base | Contenu | Qui la tient |
|---|---|---|
| Clients | Coordonnées des propriétaires | Atelier |
| Pièces | Horloges, pendules, montres (au sens large) ; caractéristiques ; propriétaire | Atelier |
| Prestations | Catalogue validé par le patron ; chaque prestation a un **prix** et un **délai de réalisation** | Patron |
| Instructions d'entretien | Consignes d'entretien et de nettoyage **par type de pendule**, reprises dans le PDF remis au client | Patron |
| Fiches d'entretien | Une fiche par passage d'une pièce à l'atelier, rattachée à la pièce et à son propriétaire | Horlogers |

## 3. Parcours

1. **Réception d'une pièce** : l'horloger crée une fiche d'entretien rattachée à la pièce et à son propriétaire
   (création rapide du client ou de la pièce s'ils n'existent pas).
2. **Diagnostic** saisi sur la fiche.
3. **Opérations** : choisies dans la base de prestations (prix et délai repris), ou **opération libre** avec une durée
   et un montant libres.
4. **Devis** au client à partir des opérations retenues.
5. **Réalisation**, puis **PDF de fin de prestation** (voir § 5), envoyé par mail au client.
6. **Traçabilité** : si la pièce revient (par exemple 3 mois plus tard avec un défaut), n'importe quel horloger
   retrouve tout son historique : fiches, diagnostics, opérations, PDF émis.

## 4. Supports

- **Tablette tactile pour les horlogers (prioritaire)** : création de fiche facilitée, recherche par liste déroulante,
  création rapide.
- **Ordinateur** pour le tableau de bord et les réglages (bases, prestations, instructions d'entretien).

## 5. Documents produits

- **Devis : oui. Facture : non.** Aucune gestion financière (ni facturation, ni encaissement, ni comptabilité).
- **PDF de fin de prestation**, qui sert de **garantie** :
  - détaille le diagnostic et les réparations faites ;
  - affiche ou non le prix, **au choix du client** ;
  - reprend les instructions d'entretien et de nettoyage associées au type de pendule (base dédiée) ;
  - s'envoie par mail au client.

## 6. Calendrier

- Annoncé en visio : livraison à partir de fin janvier 2027, mise en service fin février 2027.
- Dans le devis : **T0 = signature**, livraison **T0 + 8 semaines**, mise en service définitive **T0 + 12 semaines**.

## 7. Offre en cours (non signée, non envoyée au 02/12/2026)

- **Seule offre retenue par Quentin (02/12/2026, soir)** : devis QME-2026-014, forfait unique de 2 700 € HT, sans
  abonnement ; suivi des fonctionnalités pendant 3 mois et correction des anomalies pendant 12 mois après la mise en
  service ; aucune évolution incluse.
- Hébergement : compte Supabase au nom de l'atelier, qui choisit sa formule (gratuite, ou Pro recommandée) et la paie
  directement à Supabase ; QME n'est pas intermédiaire et ne refacture rien.
- Le devis QME-2026-015 (abonnement) est abandonné.
- Proposition technique et devis : `docs/prospection/offres/pendulier-2026-12-02/`.

## 8. Points ouverts (à préciser au cadrage, après signature)

- Liste des caractéristiques d'une pièce (type, marque, époque, mouvement, sonnerie…) et des types de pendule servant
  aux instructions d'entretien.
- Comptes et droits : patron (réglages, prestations) et horlogers (fiches).
- Adresse d'envoi des PDF (adresse de l'atelier ou service d'envoi).
- Reprise éventuelle de données existantes (fichiers, carnets).
- Modèle de tablette utilisé à l'atelier.
