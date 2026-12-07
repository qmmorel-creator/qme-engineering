// Concept métier « vidangeurs agréés » (master Concept métier, décision de Quentin du 27/11/2026) : outil SUR MESURE pour
// les entreprises agréées pour la vidange des installations d'assainissement non collectif, à partir de 1 500 € HT ;
// jamais un template. Page : /concepts/vidangeurs/ (plaquette PDF de 4 pages « Trois Volets »).
// Texte validé par Quentin avant tout envoi (via le GOD).
// Le serveur ajoute la signature « Bandeau » et la mention d'opposition : ne jamais les écrire ici.
// Obligations citées : arrêté du 7 septembre 2009 définissant les modalités d'agrément des personnes réalisant les
// vidanges (art. 9 et annexe II), texte du JO du 9 octobre 2009 relu le 07/12/2026.

export const campagne = {
  id: 'metier-vidangeurs',
  nom: 'Concept métier · vidangeurs agréés ANC (Trois Volets)',
  vague: 'metier-vidangeurs',
  segment: 'Vidange agréée (assainissement non collectif)',
  concept: 'https://qm-engineering.fr/concepts/vidangeurs/',
};

// Lien traçable par prospect (GoatCounter garde utm_campaign).
const lien = (p) => `${campagne.concept}?utm_campaign=metier-vidangeurs-${p.id}`;
// Le fait relevé sur le site, sans point final en double.
const fait = (p) => String(p.fait || '').trim().replace(/[.;\s]+$/, '');
// « de » élidé devant une voyelle ou un h.
const de = (nom) => (/^[aeiouyhàâäéèêëîïôöùûü]/i.test(String(nom).trim()) ? `d'${nom}` : `de ${nom}`);

export const objet = () => 'Bordereaux en trois volets, registre, bilan du 1er avril : un outil fait pour les vidangeurs agréés';

export const texte = (p) => `Bonjour,

Je suis Quentin Morel : je conçois des outils sur mesure pour des métiers dont le besoin ne rentre pas dans un logiciel standard (QME).

J'ai consulté le site ${de(p.nom)}, à ${p.ville}${fait(p) ? ` : ${fait(p)}` : ''}. Pour un vidangeur agréé, chaque vidange laisse derrière elle sa paperasse : un bordereau de suivi en trois volets à faire signer au propriétaire puis à la filière d'élimination, un registre classé par dates à garder dix ans, et chaque année, avant le 1er avril, le bilan d'activité au préfet, avec les vidanges par commune, les volumes par filière d'élimination et l'attestation signée de chaque filière.

J'ai imaginé pour ce métier « Trois Volets » :
- la tournée du jour sur téléphone, fosse par fosse, avec le bordereau rempli et signé sur place ;
- le volet de la filière signé au dépotage, et le cumul livré à chaque filière suivi au fil de l'année ;
- le registre tenu tout seul, classé par dates, retrouvable en quelques secondes en cas de contrôle ;
- le bilan d'activité prêt fin mars, relié à vos outils actuels (devis, factures, agenda).

La plaquette de 4 pages (données fictives) est ici :
${lien(p)}

Ce n'est pas un logiciel tout fait : je construis l'outil autour de votre organisation, à partir de 1 500 € HT, en commençant par le module qui vous fait gagner le plus de temps.

Si cela vous parle, répondez simplement à ce message : trente minutes d'échange suffisent pour voir par quoi commencer chez vous.

Bien à vous,`;

// Relance unique à J+7, dans le même fil, seulement sans réponse (vérifiée dans Gmail par la session).
export const relance = (p) => `Bonjour,

Je me permets de revenir vers vous au sujet de « Trois Volets », l'outil pour les vidangeurs agréés que je vous ai présenté la semaine dernière :
${lien(p)}

Si les bordereaux, le registre ou le bilan du 1er avril vous prennent du temps, un échange de 30 minutes suffit pour voir ce qui vous ferait gagner le plus. Sinon, dites-le-moi simplement : je ne vous relancerai pas.

Bien à vous,`;
