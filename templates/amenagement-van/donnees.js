// Base intégrée d'Aménagement de Van (window.BASE) : modèle d'étapes, homologation, fiches méthode.
// Aucune logique ici. Modèle d'étapes rédigé par QME (version provisoire du 01/12/2026) : durées
// indicatives en jours de chantier, à ajuster par chacun.
window.BASE = {
  version: '2026-12-01',

  // Étapes du modèle : code stable (lien avec l'homologation et les fiches), groupes, tâches.
  // artisan: true = tâche souvent confiée à un professionnel (modifiable).
  modeles: [{
    id: 'qme',
    nom: 'Modèle QME : fourgon aménagé complet',
    etapes: [
      { code: 'plans', nom: 'Projet et plans', groupes: [
        { nom: 'Définir le projet', taches: [
          { nom: 'Lister mes usages : couchages, saisons, durée d\'autonomie', duree: 1 },
          { nom: 'Fixer le budget global et la provision pour imprévus', duree: 1 },
          { nom: 'Relever les cotes intérieures du fourgon', duree: 1 },
        ] },
        { nom: 'Implantation', taches: [
          { nom: 'Dessiner l\'implantation à plat (2D)', duree: 2 },
          { nom: 'Modéliser l\'aménagement en 3D', duree: 3 },
          { nom: 'Matérialiser l\'implantation dans le fourgon (ruban, cartons)', duree: 1 },
          { nom: 'Vérifier l\'implantation au regard des exigences d\'homologation', duree: 1 },
          { nom: 'Figer les plans', duree: 1 },
        ] },
        { nom: 'Réseaux', taches: [
          { nom: 'Bilan de consommation électrique et schéma', duree: 2 },
          { nom: 'Schéma eau propre et eaux usées', duree: 1 },
          { nom: 'Choisir l\'énergie de chauffage et de cuisson', duree: 1 },
        ] },
      ] },
      { code: 'mecanique', nom: 'Mécanique', groupes: [
        { nom: 'Révision', taches: [
          { nom: 'Faire le point mécanique (freins, pneus, distribution, vidange)', duree: 1, artisan: true },
          { nom: 'Remplacer les pièces d\'usure', duree: 2 },
        ] },
        { nom: 'Carrosserie', taches: [
          { nom: 'Reprendre les joints et l\'étanchéité extérieure', duree: 1 },
          { nom: 'Traiter les points de rouille visibles', duree: 1 },
        ] },
      ] },
      { code: 'preparation', nom: 'Démontage et préparation', groupes: [
        { nom: 'Démontage', taches: [
          { nom: 'Déposer l\'habillage et le plancher d\'origine', duree: 1 },
          { nom: 'Déposer la cloison de cabine (si prévu)', duree: 1 },
        ] },
        { nom: 'Préparation de la tôle', taches: [
          { nom: 'Photographier l\'intérieur avant toute découpe', duree: 1 },
          { nom: 'Aspirer, laver et dégraisser', duree: 1 },
          { nom: 'Traiter la rouille et retoucher la peinture', duree: 2 },
        ] },
      ] },
      { code: 'decoupes', nom: 'Ouvertures dans la carrosserie', groupes: [
        { nom: 'Toit', taches: [
          { nom: 'Poser les barres ou la galerie de toit', duree: 2 },
          { nom: 'Découper et poser les lanterneaux', duree: 2 },
          { nom: 'Poser le passe-toit des câbles solaires', duree: 1 },
        ] },
        { nom: 'Côtés', taches: [
          { nom: 'Découper et poser les baies', duree: 2 },
          { nom: 'Poser les aérations hautes et basses', duree: 1 },
        ] },
        { nom: 'Contrôle', taches: [
          { nom: 'Tester l\'étanchéité au jet d\'eau', duree: 1 },
        ] },
      ] },
      { code: 'isolation', nom: 'Isolation', groupes: [
        { nom: 'Plancher', taches: [
          { nom: 'Poser les tasseaux et l\'isolant du plancher', duree: 2 },
          { nom: 'Poser le plancher', duree: 1 },
        ] },
        { nom: 'Parois et plafond', taches: [
          { nom: 'Passer les gaines électriques avant fermeture', duree: 1 },
          { nom: 'Isoler les parois', duree: 2 },
          { nom: 'Isoler le plafond', duree: 1 },
          { nom: 'Traiter la vapeur d\'eau (frein-vapeur)', duree: 1 },
        ] },
      ] },
      { code: 'menuiserie', nom: 'Menuiserie et habillage', groupes: [
        { nom: 'Structure', taches: [
          { nom: 'Fixer l\'ossature (tasseaux)', duree: 2 },
          { nom: 'Monter la cloison de séparation', duree: 1 },
        ] },
        { nom: 'Habillage', taches: [
          { nom: 'Habiller les parois et le plafond', duree: 3 },
        ] },
        { nom: 'Mobilier', taches: [
          { nom: 'Construire le lit', duree: 3 },
          { nom: 'Construire le meuble de cuisine', duree: 4 },
          { nom: 'Construire les rangements', duree: 3 },
          { nom: 'Aménager le coin toilette ou douche', duree: 3 },
          { nom: 'Aménager le coin repas', duree: 2 },
        ] },
      ] },
      { code: 'electricite', nom: 'Électricité', groupes: [
        { nom: 'Production et stockage', taches: [
          { nom: 'Poser les panneaux solaires', duree: 1 },
          { nom: 'Installer batterie, régulateur et coupleur', duree: 2 },
        ] },
        { nom: 'Distribution', taches: [
          { nom: 'Câbler le 12 V : éclairage, prises, pompe', duree: 3 },
          { nom: 'Installer le convertisseur 230 V (si prévu)', duree: 1 },
        ] },
      ] },
      { code: 'eau-gaz', nom: 'Eau, chauffage et gaz', groupes: [
        { nom: 'Eau', taches: [
          { nom: 'Installer le réservoir d\'eau propre et la pompe', duree: 1 },
          { nom: 'Installer le réservoir d\'eaux usées', duree: 1 },
          { nom: 'Poser les canalisations et la robinetterie', duree: 2 },
        ] },
        { nom: 'Chauffage', taches: [
          { nom: 'Installer le chauffage', duree: 2 },
          { nom: 'Installer le chauffe-eau (si prévu)', duree: 1 },
        ] },
        { nom: 'Gaz', taches: [
          { nom: 'Installer le coffre à bouteille étanche et ventilé', duree: 1 },
          { nom: 'Faire réaliser le réseau gaz', duree: 1, artisan: true },
        ] },
      ] },
      { code: 'mise-en-service', nom: 'Mise en service', groupes: [
        { nom: 'Essais', taches: [
          { nom: 'Contrôler l\'installation électrique', duree: 1 },
          { nom: 'Faire contrôler l\'installation gaz', duree: 1, artisan: true },
          { nom: 'Mettre en eau et chercher les fuites', duree: 1 },
          { nom: 'Faire une nuit d\'essai', duree: 1 },
        ] },
      ] },
      { code: 'homologation', nom: 'Homologation', groupes: [
        { nom: 'Démarches', taches: [
          { nom: 'Rassembler les pièces du dossier', duree: 2 },
          { nom: 'Faire peser le véhicule', duree: 1 },
          { nom: 'Passer la réception à titre isolé', duree: 1 },
          { nom: 'Demander la nouvelle carte grise', duree: 1 },
        ] },
      ] },
    ],
  }],

  // Homologation : réception à titre isolé (RTI) d'un fourgon aménagé en autocaravane par un particulier.
  // Rédigé par QME d'après les sources officielles ci-dessous, vérifiées le 01/12/2026 (sourcesDate).
  // code : étape du chantier où la pièce se prépare (null = dossier) ; exigee: false = selon la situation ou la DREAL.
  sourcesDate: '2026-12-01',
  sourcesVasp: [
    { id: 'fiche', nom: 'Fiches de constitution de dossier « Aménagement de véhicules » (ministère, fiche du 18/03/2026)', url: 'https://www.ecologie.gouv.fr/politiques-publiques/fiches-constitution-dossier-limmatriculation-mise-circulation-vehicules', note: 'liste des pièces, annexe 1 autocaravane, modèle de pesée et de plaque' },
    { id: 'deroulement', nom: 'Déroulement d\'une réception unitaire de véhicule (ministère)', url: 'https://www.ecologie.gouv.fr/politiques-publiques/deroulement-dune-reception-unitaire-vehicule', note: 'dépôt, instruction, contrôle, documents remis' },
    { id: 'pdl', nom: 'Fiche « Vans aménagés » de la DREAL Pays de la Loire', url: 'https://www.pays-de-la-loire.developpement-durable.gouv.fr/IMG/pdf/fiche_constitutive_dossier_van_amenage.pdf', note: 'exemple de liste régionale : chaque DREAL peut demander davantage' },
    { id: 'sp-transfo', nom: 'Carte grise après transformation du véhicule (service-public.gouv.fr, vérifié le 10/01/2025)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F34300', note: 'délai d\'un mois, démarche ANTS, pièces' },
    { id: 'sp-cout', nom: 'Coût de la carte grise (service-public.gouv.fr, vérifié le 08/09/2026)', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F19211', note: 'taxe fixe et redevance d\'acheminement' },
  ],
  parcours: [
    { id: 'v-plans', titre: 'Vérifier le projet avant les travaux', sources: ['fiche'], texte: 'Une autocaravane doit avoir au moins des sièges et une table, des couchages (les sièges peuvent se transformer), un coin cuisine et des rangements, fixés de façon rigide (seule la table peut s\'enlever facilement). Les vitrages ajoutés (baies, lanterneaux) doivent être homologués, avec leur marquage visible. Une découpe de toit ou de côté touche la structure : l\'accord écrit du constructeur peut être exigé, demande-le dès les plans. Repère aussi la DREAL (ou DRIEAT, DEAL) de ton département et sa propre liste de pièces.' },
    { id: 'v-gaz', titre: 'Faire contrôler l\'installation gaz', sources: ['fiche'], texte: 'Si l\'installation gaz n\'est pas faite par un constructeur professionnel, sa conformité aux normes EN 1949 (installations GPL) et EN 721 (ventilation) est attestée par un organisme agréé : la fiche nationale cite Qualigaz et Bureau Veritas. Garde le certificat ou le rapport de contrôle. Sans gaz à bord, cette étape ne te concerne pas (le chauffage additionnel a son propre justificatif).' },
    { id: 'v-pesee', titre: 'Peser le véhicule', sources: ['fiche'], texte: 'Sur une balance de métrologie légale (déchetterie, coopérative agricole, carrière, négoce de matériaux) : trois tickets, essieu avant, véhicule entier, essieu arrière. Véhicule vide de passagers, plein de carburant, bouteille de gaz et réservoir d\'eau propre pleins. Les tickets servent au calcul de répartition des charges fourni avec la fiche.' },
    { id: 'v-dossier', titre: 'Constituer et déposer le dossier', sources: ['fiche', 'deroulement', 'pdl'], texte: 'Réunis les pièces de la liste ci-dessous et dépose la demande auprès de la DREAL. Depuis le 20 juillet 2026, la demande peut être déposée sur la plateforme Octave2 (pièces en PDF, JPG ou tableur, une par une) ; sinon, suis les modalités de ta DREAL. Le formulaire de demande est celui de la fiche nationale : ce n\'est pas un Cerfa.' },
    { id: 'v-controle', titre: 'Présenter le véhicule à la DREAL', sources: ['deroulement', 'fiche'], texte: 'Le rendez-vous n\'est donné que sur dossier complet. La DREAL peut demander des compléments, des essais (payants) ou des modifications. Le jour du contrôle : véhicule propre, en bon état mécanique, originaux des pièces, plaque de transformation posée à demeure. La réception coûte 86,90 €, réglés le jour même (par chèque à l\'ordre du régisseur de recettes selon la fiche du 18/03/2026 : vérifie auprès de ta DREAL).' },
    { id: 'v-carte-grise', titre: 'Demander la nouvelle carte grise', sources: ['sp-transfo', 'sp-cout'], texte: 'Dans le mois qui suit la fin des travaux (amende jusqu\'à 750 € sinon), sur le site de l\'ANTS : « Demander une carte grise suite à la transformation du véhicule ». Joins le document de réception remis par la DREAL et le Cerfa n° 13750 (case « changement des caractéristiques techniques »). Tu reçois un certificat provisoire valable un mois en France, puis la carte grise par lettre suivie. Coût : taxe fixe de 11 € et 2,76 € d\'acheminement, plus une éventuelle taxe régionale (simulateur de l\'ANTS).' },
  ],
  pieces: [
    { id: 'p-carte-grise', nom: 'Copie du certificat d\'immatriculation actuel', code: null },
    { id: 'p-coc', nom: 'Certificat de conformité (COC) ou notice descriptive d\'origine', code: null, detail: 'À demander au constructeur ou à un concessionnaire si tu ne l\'as pas.' },
    { id: 'p-constructeur', nom: 'Accord écrit du constructeur', code: 'plans', exigee: false, detail: 'Si découpe de toit ou de côté, modification de la cabine ou des montants, ou autre modification hors aménagement (suspension…).' },
    { id: 'p-plans', nom: 'Plans cotés de l\'aménagement', code: 'plans', detail: 'Places assises, coffres, réservoirs d\'eau avec leur volume, portes et issues.' },
    { id: 'p-ct', nom: 'Contrôle technique en cours de validité au dépôt', code: 'mecanique', exigee: false, detail: 'Pour un véhicule déjà soumis au contrôle technique ; le seuil d\'âge varie selon les DREAL.' },
    { id: 'p-photos-avant', nom: 'Photos de l\'intérieur avant les découpes', code: 'preparation', exigee: false, detail: 'Non listées par la fiche nationale, mais utiles pour montrer l\'état d\'origine.' },
    { id: 'p-vitrages', nom: 'Photo du marquage d\'homologation des baies et lanterneaux', code: 'decoupes', detail: 'Les vitrages ajoutés doivent être homologués, marquage visible.' },
    { id: 'p-sieges', nom: 'Rapports d\'essais des sièges, ceintures et ancrages, et attestation d\'installation', code: 'menuiserie', exigee: false, detail: 'Si tu ajoutes ou déplaces des places assises (règlements ONU R14, R16, R17).' },
    { id: 'p-cem', nom: 'Justificatifs de compatibilité électromagnétique', code: 'electricite', detail: 'Photo du marquage des appareils utilisables en roulant (régulateur solaire, réfrigérateur…), règlement ONU R10.' },
    { id: 'p-chauffage', nom: 'Rapport technique du chauffage additionnel', code: 'eau-gaz', exigee: false, detail: 'Si le van a un chauffage additionnel (règlement ONU R122).' },
    { id: 'p-gaz', nom: 'Certificat de conformité EN 1949 et EN 721', code: 'mise-en-service', exigee: false, detail: 'Si installation gaz : délivré par un organisme agréé (Qualigaz, Bureau Veritas).' },
    { id: 'p-pesee', nom: 'Trois tickets de pesée', code: 'homologation', detail: 'Essieu avant, véhicule entier, essieu arrière.' },
    { id: 'p-charges', nom: 'Calcul de répartition des charges', code: 'homologation', detail: 'Tableur fourni avec la fiche nationale.' },
    { id: 'p-photos', nom: 'Photos ¾ avant, ¾ arrière et de l\'intérieur aménagé', code: 'homologation' },
    { id: 'p-attestation', nom: 'Attestation de travaux du transformateur', code: 'homologation', detail: 'Modèle fourni avec la fiche nationale.' },
    { id: 'p-tableau', nom: 'Tableau des justificatifs réglementaires (catégorie M1)', code: 'homologation' },
    { id: 'p-demande', nom: 'Demande de réception', code: 'homologation', detail: 'Formulaire de la fiche nationale (pas un Cerfa).' },
    { id: 'p-plaque', nom: 'Plaque de transformation posée sur le véhicule', code: 'homologation', detail: 'Modèle fourni, caractères d\'au moins 4 mm.' },
    { id: 'p-cerfa', nom: 'Cerfa n° 13750, pièce d\'identité, justificatif de domicile', code: 'homologation', detail: 'Pour la carte grise, avec le document de réception de la DREAL.' },
  ],

  // Fiches méthode rédigées par QME : repères généraux, à compléter par la notice de chaque produit.
  fiches: [
    { id: 'f-plans', code: 'plans', couleur: 'bleu', titre: 'Plans et implantation', resume: 'Figer un plan qui tient compte du poids, des réseaux et de l\'homologation avant de couper ou visser quoi que ce soit.',
      materiel: ['Mètre, niveau, ruban adhésif de masquage', 'Cartons pour simuler les meubles', 'Logiciel de dessin (2D ou 3D) ou papier millimétré'],
      etapes: ['Relever les cotes intérieures, passages de roue et renforts compris', 'Placer d\'abord les éléments lourds (eau, batterie) près de l\'axe et bas', 'Dessiner les réseaux (eau, 12 V, gaz) en même temps que les meubles', 'Tester l\'implantation à l\'échelle dans le fourgon, puis figer les plans'],
      vigilance: ['Vérifier le poids total autorisé en charge dès le départ', 'Une découpe de structure peut exiger l\'accord du constructeur', 'Prévoir la table, les couchages, la cuisine et les rangements exigés pour l\'homologation'] },
    { id: 'f-ouvertures', code: 'decoupes', couleur: 'rouge', titre: 'Ouvertures et étanchéité', resume: 'Une découpe mal traitée rouille, un joint mal posé fuit : préparation de la tôle et collage font tout.',
      materiel: ['Scie sauteuse lame métal ou grignoteuse', 'Antirouille, primaire d\'accroche', 'Mastic de collage-étanchéité adapté à la carrosserie', 'Gabarit du fabricant'],
      etapes: ['Photographier avant de découper', 'Tracer au gabarit, percer les angles, découper', 'Ébavurer, dégraisser, traiter les chants à l\'antirouille', 'Coller et visser selon la notice, lisser le joint', 'Tester l\'étanchéité au jet d\'eau après séchage'],
      vigilance: ['Respecter les temps de séchage de la notice', 'Ne pas couper un renfort sans l\'avoir repéré', 'Garder la photo du marquage d\'homologation des vitrages'] },
    { id: 'f-isolation', code: 'isolation', couleur: 'jaune', titre: 'Isolation et condensation', resume: 'Isoler sans créer de point froid ni piéger l\'humidité derrière l\'habillage.',
      materiel: ['Isolant adapté aux véhicules (résistant à l\'humidité et aux vibrations)', 'Frein-vapeur côté chaud', 'Colle ou fixations sans perçage de la tôle'],
      etapes: ['Passer les gaines avant de fermer', 'Isoler plancher, parois, plafond et portes en continu', 'Traiter les ponts thermiques (montants, renforts)', 'Poser le frein-vapeur sans le percer inutilement'],
      vigilance: ['Ne pas boucher les aérations obligatoires', 'Laisser l\'accès aux points de fixation et aux faisceaux du véhicule'] },
    { id: 'f-electricite', code: 'electricite', couleur: 'vert', titre: 'Électricité 12 V', resume: 'Dimensionner d\'abord, câbler ensuite : chaque circuit protégé par un fusible adapté à la section du câble.',
      materiel: ['Câbles de section calculée selon intensité et longueur', 'Fusibles ou disjoncteurs, coupe-circuit batterie', 'Cosses et pince à sertir adaptées'],
      etapes: ['Faire le bilan de consommation journalier', 'Choisir batterie, panneaux et chargeur en conséquence', 'Câbler depuis la batterie avec une protection au plus près', 'Repérer chaque circuit et tester avant de fermer les habillages'],
      vigilance: ['Le 230 V (convertisseur, prise de quai) relève de règles plus strictes : faire vérifier par un professionnel', 'Garder la photo du marquage des appareils utilisés en roulant (compatibilité électromagnétique)'] },
    { id: 'f-eau', code: 'eau-gaz', couleur: 'bleu', titre: 'Eau, chauffage et gaz', resume: 'L\'eau se teste avant de fermer, le gaz se confie à un professionnel et se fait contrôler.',
      materiel: ['Réservoirs alimentaires (eau propre) et réservoir d\'eaux usées', 'Pompe, raccords, tuyaux adaptés', 'Coffre à bouteille étanche et ventilé vers l\'extérieur'],
      etapes: ['Placer les réservoirs bas, au plus près de l\'axe', 'Poser les canalisations avec pente et vidange', 'Mettre en eau et chercher les fuites avant d\'habiller', 'Faire réaliser puis contrôler l\'installation gaz (EN 1949, EN 721)'],
      vigilance: ['Le gaz ne s\'improvise pas : installation et contrôle par des professionnels', 'Le chauffage additionnel demande son propre justificatif pour l\'homologation', 'Prévoir la mise hors gel'] },
  ],

  fournisseurs: ['Magasin de bricolage', 'Site spécialisé van', 'Grande surface', 'Artisan', 'Occasion', 'Autre'],
};
