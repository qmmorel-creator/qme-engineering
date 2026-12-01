// Couvertures Gumroad (1280 × 720) au style Pastel, une par template, à partir des captures du site.
// Lancer depuis la racine du dépôt avec un serveur sur le port 8899 : python3 -m http.server 8899 --directory .
// Usage : node couvertures.cjs [dossier de sortie] (défaut : assets/ du dépôt)
// SANS_SERVEUR=1 : les fichiers du dépôt sont servis par Playwright (page.route), sans serveur local.
const { chromium } = require('playwright');
const fs = require('fs');
const R = process.cwd();
const OUT = process.argv[2] || `${R}/assets`;
const T = {
  'auto-ecole': ["Gestion d'auto-école", 'Chaque leçon à sa place, chaque heure comptée.', 'Planning · élèves · véhicules · coût par heure'],
  budget: ['Mon Budget', 'Chaque euro a une place.', 'Enveloppes · prévu et réel · flux du mois'],
  'budget-commun': ['Gestion Dépenses Communes', 'Qui doit combien à qui.', 'Prorata des revenus · parts · un virement pour équilibrer'],
  'compte-rendu': ["Compte rendu · plan d'actions", "Chaque action suivie jusqu'au bout.", 'Décisions, actions datées, reprises à la réunion suivante'],
  'cout-revient': ['Coût de revient · prix par client', 'Sais-tu ce que te coûte une heure ?', 'Prix plancher, prix conseillé, rentabilité par client'],
  crm: ['CRM et prospection', "Personne à relancer n'est oublié.", 'Cadences de relance · scripts · pipeline · factures suivies'],
  devis: ['Générateur de devis', 'Des devis justes au centime.', 'Catalogue · remises · TVA · mentions vérifiées'],
  evenementiel: ["Organisateur d'événement", 'Mariage, séminaire, salon ou fête.', 'Rétroplanning · budget · invités · plan de table · jour J'],
  flotte: ['Gestion de flotte', 'Ta flotte, sans échéance oubliée.', 'Réservations · entretiens · contrôles · coût au km'],
  projets: ['Gestionnaire de projets complet', 'Tous tes projets, du planning au budget.', 'Gantt · calendrier · charge · budget · risques · tableau de bord'],
  gantt: ['Planning Gantt rapide', 'Ton planning en une ligne par tâche.', 'Liens · jours fériés calculés · chemin critique · A3'],
  inscriptions: ['Inscriptions associatives', 'Chaque place, chaque famille, chaque euro.', "Liste d'attente · quotient familial · échéances · appel"],
  'micro-entreprise': ['Micro-entreprise', 'Ton livre des recettes, à jour.', 'Cotisations estimées · seuils de TVA · export CSV'],
  'non-conformites': ['Registre des non-conformités', "Chaque écart traité jusqu'au bout.", 'Constat · 5 pourquoi · actions · vérification'],
  nutrition: ['Nutrition et dépense', 'Ce que tu manges, face à ce que tu dépenses.', 'Table Ciqual · dépense du jour · menus'],
  'parc-informatique': ['Gestion de parc informatique', "Qui a quoi, jusqu'à quand.", 'Inventaire · affectations · licences · garanties'],
  patrimoine: ['Inventaire valorisé', 'Que valent vraiment tes affaires ?', 'Valeur actuelle · revente frais déduits · objets qui dorment'],
  planner: ['Planner horaire', 'Chaque heure a sa place.', 'Blocs de 30 min · glisser-déposer · prévu / réalisé'],
  reserves: ['Levée de réserves', 'Chaque réserve levée, contrôlée, signée.', 'Lots · entreprises · retards · PV imprimable'],
  'secret-santa': ['Secret Santa · cadeau de Noël', 'Même l\'organisateur ne sait pas.', 'Inscription par lien · exclusions · tirage secret · gratuit'],
  revision: ['Planning de révision', 'Réviser au bon moment.', "J+1, J+3, J+7, J+14, J+30 · jusqu'à l'examen"],
  'temps-de-vie': ['Temps de vie', 'Combien d\'heures de travail pour ça ?', 'Dépense → heures · mode de vie · scénarios A/B/C'],
  taches: ['Gestionnaire de tâches', "Tout noter. Faire l'essentiel.", 'Boîte de réception · triage · focus du jour'],
  tjm: ['Calculateur de TJM', "Ton tarif, à l'euro près.", 'Objectif · jours facturables · statut · seuils'],
  travaux: ['Pilote de travaux maison', 'Tes travaux, devis par devis.', 'Devis comparés · budget · planning · réserves'],
  sinistre: ['Dossier sinistre habitation', 'Ton dossier d\'assurance, complet et suivi.', 'Déclaration guidée · dommages chiffrés · preuves · suivi'],
  tresorerie: ['Trésorerie prévisionnelle · 12 mois', "Voir le creux avant qu'il arrive.", 'Prévu, réalisé, 3 scénarios · alerte sous ton seuil'],
  habitudes: ["Suivi d'habitudes et routines", "Un geste par jour.", "À cocher ou chiffrées · jours non applicables · séries"],
  entretien: ["Entretien de la maison", "Rien d'oublié, chaque saison.", "Échéances calculées · obligations sourcées · historique"],
  dettes: ["Remboursement de dettes", "Une date de fin, enfin.", "Boule de neige · avalanche · date de fin · pointage"],
  abonnements: ["Suivi des abonnements", "Ce que tu paies, chaque mois.", "Coût mensuel et annuel · prélèvements · à décider avant le …"],
  'notes-de-frais': ["Notes de frais et indemnités kilométriques", "Chaque euro avancé, retrouvé.", "Justificatifs · barème kilométrique · note du mois en PDF"],
  impayes: ["Relance des impayés", "Chaque facture payée à temps.", "Retard en jours · pénalités calculées · relances par palier"],
  onboarding: ["Onboarding et offboarding salarié", "Personne n'oublie rien.", "Checklists par profil · J-15 à J+90 · matériel remis et rendu"],
  'appel-decouverte': ["Préparateur d'appel découverte", "Prépare l'appel. Mène-le. Conclus.", "84 questions par phase · objections · score de qualification · prochaine étape datée"],
  visa: ['Circuit de visa des documents', 'Chaque visa dans les délais.', 'Indices · VSO, VAO, REF · relances prêtes'],
  'stocks': ["Stocks et inventaire", "Le bon stock, au bon moment.", "Alertes de seuil · liste à commander · coût moyen · inventaire"],
  'location-saisonniere': ["Location saisonnière", "Tes logements, toujours prêts.", "Calendrier · ménage · taxe de séjour · net par canal"],
  'leasing': ["Simulateur leasing ou achat", "Ta voiture, au vrai prix.", "Comptant · crédit · LOA · LLD : le coût total net côte à côte"],
  'conges': ["Suivi des congés et absences", "Qui est là, qui part, et combien il reste.", "Soldes calculés · demandes · calendrier d'équipe"],
  'tableau-annuel': ["Tableau de bord annuel · roue de vie", "Ton année, domaine par domaine.", "Roue de vie · objectifs et résultats clés · revue chaque trimestre"],
  'epargne': ["Objectif d'épargne · fonds d'urgence", "Chaque euro a un but.", "Fonds d'urgence en mois de dépenses · date d'atteinte · scénarios"],
  voyage: ['Planificateur de voyage', 'Le voyage tient dans ta poche.', 'Étapes et nuits · jour par jour · budget · qui doit quoi'],
  'pilotage-pme': ["Tableau de bord de pilotage PME", "Tes chiffres, face à tes objectifs.", "45 indicateurs expliqués · écarts · alertes · revue du mois"],
  'suivi-chantier': ["Suivi de chantier par lot", "Chaque lot tenu, du marché au solde.", "Avenants · situations · jalons recalés · revue de projet"],
  'maintenance': ["Maintenance préventive · GMAO légère", "Chaque machine entretenue à temps.", "Date ou compteur · bons d'intervention · un site ou plusieurs · coût par site"],
  repas: ['Repas de la semaine · liste de courses', 'Le menu fait, la liste aussi.', 'Midi et soir · courses par rayon · à cocher au magasin'],
  'verifications': ["Vérifications réglementaires", "Aucun contrôle oublié.", "Périodicités sourcées · échéances · observations levées · registre"],
  'contrats': ["Contrats fournisseurs et échéances", "Plus de reconduction subie.", "Date limite de résiliation · alertes J-60 et J-30 · lettre · coût annuel"],
  'revue-hebdo': ["Revue hebdomadaire · journal de bord", "Ta semaine, revue en 20 minutes.", "Journal d'une ligne · revue guidée · 3 priorités · tendance"],
  'planning-equipe': ["Planning d'équipe et staffing", "Qui fait quoi, et qui peut encore prendre.", "Charge par semaine · absences · conflits · disponibles"],
  'competition': ["Gestion de compétition sportive", "Du premier inscrit au podium.", "Inscriptions · vagues et horaires · scores · classement en direct"],
  'voiture': ["Carnet de voiture", "Ta voiture, entretenue à temps.", "Entretiens · kilométrage · dépenses"],
  'gestion-locative': ["Gestion locative", "Tes loyers, à jour chaque mois.", "Loyers et retards · quittances · révision IRL"],
  'bascule': ["Pilotage d'une journée de bascule", "Ta bascule, minute par minute.", "Go/no-go · retour arrière · retard en direct"],
  'gestion-classe': ["Gestion de classe", "Tes classes, de la note au bulletin.", "Notes · compétences · appréciations · bulletins"],
  'emploi-du-temps': ["Emploi du temps d'établissement", "Ton planning, sans conflit.", "Groupes · formateurs · salles · heures suivies"],
  doe: ['Registre du DOE', 'Chaque pièce remise, vérifiée, transmise.', 'Pièces par lot · relances datées · complétude · bordereau'],
  'sous-traitants': ["Conformité des sous-traitants", "Aucune attestation périmée sur ton chantier.", "Lots et rangs · acceptation · vigilance · alertes J-30"],
  emprunt: ["Capacité d'emprunt · prêts", 'Combien emprunter, et à quel coût.', 'Capacité · budget du projet · offres comparées · amortissement'],
  'lecture': ["Suivi culturel", "Lis, regarde, écoute : on compte.", "Livres · films · séries · podcasts"],
  tva: ['Suivi de TVA', 'Ta TVA, période par période.', 'Collectée · déductible · échéances · contrôles'],
  'animal': ["Suivi d'un animal de compagnie", "Ses soins, à temps.", "Soins · poids · visites · frais"],
  'garde-manger': ['Garde-manger et dates de péremption', 'Rien ne se perd au fond du frigo.', 'DLC et DDM · priorités du jour · gaspillage suivi'],
  papiers: ['Papiers du foyer', 'Chaque papier a sa place.', 'Où il est · combien de temps le garder · renouvellements · fiche urgence'],
  memoire: ['Planning de mémoire ou de thèse', 'Le plan, le rythme, la date.', 'Plan et statuts · rétroplanning · mots par jour · directeur'],
  'remboursements-sante': ["Remboursements santé", "Ce qu'on te doit encore, soin par soin.", "Sécu et mutuelle · retards · relances · bilan annuel"],
  candidatures: ['Suivi de candidatures', 'Chaque dossier, à temps.', 'Études · emploi · appels d\'offres · pièces, relances, réponses'],
  'investissement-locatif': ['Investissement locatif', 'Ce bien, rentable ou pas ?', 'Rendement brut et net · cash-flow avant impôt · prix maximal · sensibilité'],
  'musculation': ["Carnet de musculation et cross-training", "Chaque série notée, chaque record vu.", "Séances et WOD · records détectés · minuteur"],
  'repas': ["Repas de la semaine et liste de courses", "Ce soir, on mange quoi ? C'est déjà prévu.", "100 recettes · liste par rayon · placard déduit"],
  'salles': ["Réservation de salles et bureaux", "La salle est libre ? Tu le sais.", "Libre maintenant · jour et semaine · aucune double réservation"],
  'suivi-temps': ["Suivi du temps · rentabilité", "Ce que tu gagnes vraiment de l'heure.", "Chronomètre · budget des missions · taux effectif face au TJM"],
  propositions: ['Propositions commerciales', 'Une proposition claire, trois options, une réponse.', 'Options comparées · planning · PDF soigné · relances et taux de transformation'],
  'references-plaquette': ["Kit références et plaquette", "Tes réalisations, prêtes à convaincre.", "Fiches projets · filtres · une plaquette PDF par prospect"],
  'calendrier-editorial': ["Calendrier éditorial", "Publier chaque semaine, sans chercher quoi dire.", "Piliers · banque de sujets · calendrier · statistiques · régularité"],
  'entretiens-annuels': ["Entretiens annuels et professionnels", "Aucun entretien oublié.", "Échéances par salarié · trames · objectifs et formations suivis"],
  'document-unique': ['Document unique d’évaluation des risques', 'Tes risques évalués, ton document à jour.', 'Unités de travail · cotation G × P · plan d’actions · versions datées'],
  achats: ["Demandes d'achat et fournitures", "Qui a demandé quoi, et où en est le budget.", "Validation · commandes groupées · réception · budget par service"],
  remerciements: ["Cadeaux reçus et remerciements", "Personne n'est oublié.", "Qui a offert quoi · messages prêts · étiquettes d'adresses"],
  notes: ['Notes et moyennes', 'Ta moyenne, au centième près.', 'Coefficients et ECTS · règles de ton diplôme · note à viser au prochain partiel'],
  subventions: ["Subventions", "Chaque dossier à temps, chaque euro justifié.", "Pièces · échéances · versements · budget du projet · bilan"],
  benevoles: ['Bénévoles et planning des créneaux', 'Chaque créneau tenu, sans trou ni doublon.', 'Disponibilités · affectation suggérée · conflits · plannings imprimables'],
  'assemblee-generale': ["Assemblée générale et vie statutaire", "Une AG en règle, sans stress.", "Rétroplanning · convocation · quorum et votes · PV · mandats"],
  competences: ['Matrice compétences et formations', 'Qui sait faire quoi, et qui former.', 'Écarts au poste · compétences fragiles · formations'],
  progression: ['Progression pédagogique', 'Ton programme, séance après séance.', 'Prévu et réel · retard en heures · fin projetée'],
  potager: ['Calendrier du potager', 'Chaque semis à sa date.', 'Tes dates · cette semaine · rotation · récoltes'],
  bebe: ['Suivi du bébé', "Ses journées, notées d'une main.", 'Tétées · sommeil · couches · à deux parents'],
  copropriete: ["Charges et AG de copropriété", "Chaque appel payé, chaque vote préparé.", "Appels de fonds · charges par poste · régularisation · résolutions · travaux votés"],
  'etat-des-lieux': ['État des lieux', 'Entrée, sortie, et ce qui a changé.', 'Pièce par pièce · photos · compteurs et clés · document à signer'],
  'course-a-pied': ['Plan d’entraînement course à pied', 'Tes allures et tes semaines, jusqu’au jour J.', 'Allures calculées · plan du 10 km au marathon · séances cochées'],
  quiz: ['Banque de questions et quiz', 'Tes questions, tes quiz, tes résultats.', 'Questions taguées · quiz et corrigé · statistiques'],
  'sans-voiture': ['Vivre sans voiture', 'Et sans elle, tu gagnes combien ?', 'Coût complet · sortie de contrat · gain par an · parade à chaque urgence'],
};
// Trois ambiances qui alternent : [fond du bloc capture, grande forme, petite forme, pastille]
const AMB = [
  ['#D8E4F0', '#F8DCD3', '#E8B93A', '#D8E4F0', '#22476E'],
  ['#F8DCD3', '#FBEBC2', '#2E5A88', '#F8DCD3', '#8A3322'],
  ['#FBEBC2', '#D8E4F0', '#E58C74', '#FBEBC2', '#6E5310'],
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function page(slug, i) {
  const [sur, h1, sous] = T[slug];
  const cat = fs.readFileSync(`${R}/catalogue/${slug}/index.html`, 'utf8');
  const ecran = cat.match(/<img class="ecran" src="\/assets\/([^"?]+)/)[1];
  const tel = cat.match(/<img class="tel" src="\/assets\/([^"?]+)/)[1];
  const [bloc, forme1, forme2, pastille, pastilleTexte] = AMB[i % 3];
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/fonts/outfit.css">
<style>
html,body{margin:0;width:1280px;height:720px;overflow:hidden;background:#FBF7F1;font-family:Outfit,sans-serif;color:#24221F}
.f{position:absolute}
.bloc{left:600px;top:56px;width:640px;height:608px;background:${bloc};border-radius:36px;overflow:hidden}
.forme1{right:-90px;top:-90px;width:300px;height:300px;border-radius:50%;background:${forme1}}
.forme2{left:-40px;bottom:-40px;width:170px;height:170px;border-radius:0 170px 0 0;background:${forme2};opacity:.9}
.ecran{left:640px;top:126px;width:560px;height:350px;border-radius:16px;overflow:hidden;background:#FBF7F1;box-shadow:0 18px 40px rgba(36,34,31,.16)}
.ecran img{width:100%;height:100%;object-fit:cover;object-position:top left;display:block}
.tel{left:1010px;top:300px;width:180px;height:330px;border-radius:26px;overflow:hidden;background:#FBF7F1;border:6px solid #24221F;box-shadow:0 18px 40px rgba(36,34,31,.20)}
.tel img{width:100%;display:block}
.texte{left:64px;top:0;width:500px;height:720px;display:flex;flex-direction:column;justify-content:center;gap:22px}
.pastille{align-self:flex-start;font-size:18px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:8px 16px;border-radius:999px;background:${pastille};color:${pastilleTexte}}
h1{margin:0;font-size:${h1.length > 34 ? 52 : 62}px;font-weight:700;letter-spacing:-.03em;line-height:1.02}
.sous{margin:0;font-size:22px;font-weight:500;color:#514C44;line-height:1.35}
.marque{left:64px;top:628px;display:flex;align-items:center;gap:12px;font-size:28px;font-weight:800;letter-spacing:-.02em}
.point{left:64px;top:64px;display:flex;gap:10px}
.point i{display:block;width:18px;height:18px;border-radius:50%}
</style></head><body>
<div class="f bloc"><div class="f forme1"></div><div class="f forme2"></div></div>
<div class="f ecran"><img src="/assets/${ecran}"></div>
<div class="f tel"><img src="/assets/${tel}"></div>
<div class="f point"><i style="background:#E58C74"></i><i style="background:#E8B93A;border-radius:4px"></i><i style="background:#2E5A88;border-radius:18px 0 0 0"></i></div>
<div class="f texte"><span class="pastille">${esc(sur)}</span><h1>${esc(h1)}</h1><p class="sous">${esc(sous)}</p></div>
<div class="f marque"><svg viewBox="0 0 80 80" width="36" height="36"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="#24221F"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#FBF7F1"/></svg><span>Q<span style="color:#2E5A88">M</span><span style="color:#E8B93A">E</span></span></div>
</body></html>`;
}
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  if (process.env.SANS_SERVEUR) {
    const TYPES = { '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
    await p.route('http://localhost:8899/**', (r) => {
      const f = `${R}${decodeURIComponent(new URL(r.request().url()).pathname)}`;
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: TYPES[f.slice(f.lastIndexOf('.'))] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
  }
  // SEUL=slug1,slug2 : ne régénérer que ces couvertures (les autres restent intactes).
  const slugs = process.env.SEUL ? process.env.SEUL.split(',') : Object.keys(T);
  for (const s of slugs) { const i = Object.keys(T).indexOf(s);
    fs.mkdirSync(`${R}/.couv-tmp`, { recursive: true }); const f = `${R}/.couv-tmp/couv-${s}.html`; // dossier temporaire, à supprimer ensuite
    fs.writeFileSync(f, page(s, i));
    await p.goto(`http://localhost:8899/.couv-tmp/couv-${s}.html`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    const outfit = await p.evaluate(() => [...document.fonts].some((x) => x.family.replace(/"/g, '') === 'Outfit' && x.status === 'loaded'));
    if (!outfit) console.log('POLICE ABSENTE', s);
    const deborde = await p.evaluate(() => { const t = document.querySelector('.texte'); return [...t.children].some((e) => e.getBoundingClientRect().right > 580); });
    await p.screenshot({ path: `${OUT}/templates-${s}-couverture.png` });
    if (deborde) console.log('débordement', s);
  }
  console.log('couvertures', slugs.length);
  await b.close();
})();
