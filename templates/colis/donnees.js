// Suivi des colis QME · base intégrée (aucune logique). Tout est modifiable dans Réglages.
// Liens de suivi : modèle d'adresse où {n} est remplacé par le numéro de suivi. Ce sont les pages publiques de suivi
// des transporteurs (relevées le 30/11/2026) ; le lien est seulement ouvert, aucune donnée n'est lue automatiquement.
window.BASE = {
  // Couleurs des statuts, dans l'ordre : le rang d'un statut donne sa couleur par défaut dans les deux listes.
  couleurs: [
    { id: 'bleu', nom: 'Bleu', hex: '#3F6A94', teinte: '#D8E4F0', texte: '#22476E' },
    { id: 'ocre', nom: 'Ocre', hex: '#DCA94A', teinte: '#FBEBC2', texte: '#6E5310' },
    { id: 'terracotta', nom: 'Terracotta', hex: '#B85E48', teinte: '#F8DCD3', texte: '#8A3322' },
    { id: 'vert', nom: 'Vert', hex: '#4E8A5E', teinte: '#DCEBDF', texte: '#2B5A37' },
    { id: 'prune', nom: 'Prune', hex: '#7A5A8C', teinte: '#E9DEEF', texte: '#4D3360' },
    { id: 'encre', nom: 'Encre', hex: '#514C44', teinte: '#E8E2D8', texte: '#24221F' },
  ],
  // Le dernier statut de chaque liste clôt le colis (il peut être masqué sur la carte et dans la liste).
  statuts: {
    recu: [
      { id: 'commande', nom: 'Commandé', couleur: 'bleu' },
      { id: 'livraison', nom: 'En livraison', couleur: 'ocre' },
      { id: 'retrait', nom: 'Prêt au retrait', couleur: 'terracotta' },
      { id: 'termine', nom: 'Terminé', couleur: 'vert' },
    ],
    envoye: [
      { id: 'preparer', nom: 'À préparer', couleur: 'bleu' },
      { id: 'depose', nom: 'Déposé', couleur: 'ocre' },
      { id: 'livraison', nom: 'En livraison', couleur: 'terracotta' },
      { id: 'livre', nom: 'Livré', couleur: 'vert' },
    ],
  },
  reseaux: ['La Poste', 'Mondial Relais', 'Vinted Go', 'Relais Colis', 'Chronopost Pickup', 'UPS Access Point', 'DPD Pickup', 'Amazon Locker'],
  expediteurs: ['Amazon', 'Vinted', 'Leboncoin', 'Fnac', 'Cdiscount', 'Decathlon', 'Zalando', 'Particulier'],
  plateformes: ['Vinted', 'Leboncoin', 'Amazon', 'eBay', 'Beebs', 'Vestiaire Collective', 'Site du vendeur'],
  transporteurs: [
    { id: 'colissimo', nom: 'La Poste · Colissimo', lien: 'https://www.laposte.fr/outils/suivre-vos-envois?code={n}' },
    { id: 'chronopost', nom: 'Chronopost', lien: 'https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT={n}' },
    { id: 'mondial-relay', nom: 'Mondial Relay', lien: 'https://www.mondialrelay.fr/suivi-de-colis/?NumeroExpedition={n}' },
    { id: 'relais-colis', nom: 'Relais Colis', lien: 'https://www.relaiscolis.com/suivi-de-colis/' },
    { id: 'vinted-go', nom: 'Vinted Go', lien: 'https://vintedgo.com/fr/' },
    { id: 'ups', nom: 'UPS', lien: 'https://www.ups.com/track?loc=fr_FR&tracknum={n}' },
    { id: 'dpd', nom: 'DPD', lien: 'https://trace.dpd.fr/fr/trace/{n}' },
    { id: 'gls', nom: 'GLS', lien: 'https://gls-group.com/FR/fr/suivi-colis?match={n}' },
    { id: 'dhl', nom: 'DHL', lien: 'https://www.dhl.com/fr-fr/home/tracking.html?tracking-id={n}' },
    { id: 'colis-prive', nom: 'Colis Privé', lien: 'https://www.colisprive.com/moncolis/pages/detailColis.aspx?numColis={n}' },
    { id: 'fedex', nom: 'FedEx', lien: 'https://www.fedex.com/fedextrack/?trknbr={n}' },
    { id: 'amazon', nom: 'Amazon Logistics', lien: 'https://www.amazon.fr/gp/css/order-history' },
  ],
  // Délai de garde habituel en point relais, proposé à la saisie (modifiable colis par colis).
  gardeJours: 10,
  alerteJours: 2,
};
