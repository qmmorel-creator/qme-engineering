// API de la Liste d'achats (/api/liste-achats/*) : liste partagée par lien et réservations des invités.
// Logique dans netlify/lib/liste-achats-partage.mjs ; ici, le branchement sur Netlify Blobs.
// Données hébergées dans l'Union européenne (Francfort, eu-central-1), comme les autres templates.
import { getStore } from '@netlify/blobs';
import { traiterListeAchats } from '../lib/liste-achats-partage.mjs';
import { revoquesDepuis } from '../lib/templates-acces.mjs';

export default async (requete) => {
  const store = getStore({ name: 'liste-achats-partages', consistency: 'strong', region: 'eu-central-1' });
  return traiterListeAchats(requete, {
    secret: process.env.TEMPLATES_SECRET,
    revoques: revoquesDepuis(process.env.TEMPLATES_CODES_REVOQUES),
    stockage: {
      get: (cle) => store.get(cle, { type: 'json' }),
      set: (cle, valeur) => store.setJSON(cle, valeur),
      supprimer: (cle) => store.delete(cle),
    },
  });
};

export const config = { path: '/api/liste-achats/*', region: 'fra' };
