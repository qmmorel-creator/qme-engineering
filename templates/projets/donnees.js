// Gestionnaire de projets complet QME · base intégrée (aucune logique). Tout est modifiable dans Réglages.
window.BASE = {
  // Palette adoucie de la charte « Papier » : couleur des projets, des statuts et des personnes.
  couleurs: [
    { id: 'bleu', nom: 'Bleu', hex: '#3F6A94', teinte: '#D8E4F0', texte: '#22476E' },
    { id: 'ocre', nom: 'Ocre', hex: '#DCA94A', teinte: '#FBEBC2', texte: '#6E5310' },
    { id: 'terracotta', nom: 'Terracotta', hex: '#B85E48', teinte: '#F8DCD3', texte: '#8A3322' },
    { id: 'vert', nom: 'Vert', hex: '#4E8A5E', teinte: '#DCEBDF', texte: '#2B5A37' },
    { id: 'prune', nom: 'Prune', hex: '#7A5A8C', teinte: '#E9DEEF', texte: '#4D3360' },
    { id: 'encre', nom: 'Encre', hex: '#514C44', teinte: '#E8E2D8', texte: '#24221F' },
  ],
  // Colonnes du Kanban, dans l'ordre. Une colonne « clôt » la tâche (Terminé) ; il en faut au moins une.
  statuts: [
    { id: 'a-faire', nom: 'À faire', couleur: 'bleu', clos: false },
    { id: 'en-cours', nom: 'En cours', couleur: 'ocre', clos: false },
    { id: 'en-attente', nom: 'En attente', couleur: 'prune', clos: false },
    { id: 'termine', nom: 'Terminé', couleur: 'vert', clos: true },
  ],
  // Priorités : rang croissant = plus urgent.
  priorites: [
    { id: 'basse', nom: 'Basse', rang: 0, couleur: 'encre' },
    { id: 'normale', nom: 'Normale', rang: 1, couleur: 'bleu' },
    { id: 'haute', nom: 'Haute', rang: 2, couleur: 'ocre' },
    { id: 'urgente', nom: 'Urgente', rang: 3, couleur: 'terracotta' },
  ],
  // États d'un projet.
  etatsProjet: [
    { id: 'preparation', nom: 'En préparation', couleur: 'bleu' },
    { id: 'actif', nom: 'En cours', couleur: 'vert' },
    { id: 'pause', nom: 'En pause', couleur: 'ocre' },
    { id: 'termine', nom: 'Terminé', couleur: 'encre' },
  ],
  etiquettes: ['Client', 'Interne', 'Achat', 'Validation', 'Communication', 'Administratif'],
  roles: ['Chef de projet', 'Responsable', 'Membre de l\'équipe', 'Prestataire', 'Bénévole'],
  // Capacité par défaut d'une personne, en heures par semaine.
  capaciteDefaut: 35,
};
