// Liste d'achats QME · base intégrée (aucune logique). Tout est modifiable dans Réglages.
// Aucune donnée qui se périme : pas de prix ni de catalogue, seulement des noms, des couleurs et des liens de recherche.
window.BASE = {
  // Couleurs adoucies de la charte « Papier », dans l'ordre : catégories et listes en reçoivent une par rang.
  couleurs: [
    { id: 'bleu', nom: 'Bleu', hex: '#3F6A94', teinte: '#D8E4F0', texte: '#22476E' },
    { id: 'ocre', nom: 'Ocre', hex: '#DCA94A', teinte: '#FBEBC2', texte: '#6E5310' },
    { id: 'terracotta', nom: 'Terracotta', hex: '#B85E48', teinte: '#F8DCD3', texte: '#8A3322' },
    { id: 'vert', nom: 'Vert', hex: '#4E8A5E', teinte: '#DCEBDF', texte: '#2B5A37' },
    { id: 'prune', nom: 'Prune', hex: '#7A5A8C', teinte: '#E9DEEF', texte: '#4D3360' },
    { id: 'encre', nom: 'Encre', hex: '#514C44', teinte: '#E8E2D8', texte: '#24221F' },
  ],
  // Statuts fixes, dans l'ordre de la vie d'un achat. « Commandé » et « Reçu » comptent comme achetés.
  statuts: [
    { id: 'idee', nom: 'Idée', couleur: 'encre' },
    { id: 'a-acheter', nom: 'À acheter', couleur: 'bleu' },
    { id: 'promo', nom: 'Attente promo', couleur: 'ocre' },
    { id: 'commande', nom: 'Commandé', couleur: 'terracotta' },
    { id: 'recu', nom: 'Reçu', couleur: 'vert' },
    { id: 'abandonne', nom: 'Abandonné', couleur: 'encre' },
  ],
  priorites: [
    { id: 1, nom: 'Haute' },
    { id: 2, nom: 'Moyenne' },
    { id: 3, nom: 'Basse' },
  ],
  categories: ['Maison', 'High-tech', 'Vêtements', 'Sport', 'Cadeaux', 'Voiture', 'Bureau', 'Santé', 'Loisirs', 'Autre'],
  // Boutons de recherche : simples liens vers la page de recherche publique de chaque site, {q} = nom de l'article.
  // Adresses relevées le 12/12/2026. Aucun prix n'est lu : la page s'ouvre dans un nouvel onglet.
  recherches: [
    { nom: 'Google Shopping', url: 'https://www.google.com/search?tbm=shop&q={q}' },
    { nom: 'Amazon.fr', url: 'https://www.amazon.fr/s?k={q}' },
    { nom: 'Fnac', url: 'https://www.fnac.com/SearchResult/ResultList.aspx?Search={q}' },
    { nom: 'Darty', url: 'https://www.darty.com/nav/recherche?text={q}' },
    { nom: 'Boulanger', url: 'https://www.boulanger.com/resultats?tr={q}' },
    { nom: 'Decathlon', url: 'https://www.decathlon.fr/search?Ntt={q}' },
    { nom: 'Leroy Merlin', url: 'https://www.leroymerlin.fr/resultats/?q={q}' },
    { nom: 'Ikea', url: 'https://www.ikea.com/fr/fr/search/?q={q}' },
    { nom: 'idealo', url: 'https://www.idealo.fr/prechcat.html?q={q}' },
  ],
  // Réglages par défaut (modifiables) : délai de rétractation courant pour un achat à distance, rappel de garantie.
  retourJours: 14,
  alerteRetourJours: 3,
  alerteGarantieJours: 30,
};
