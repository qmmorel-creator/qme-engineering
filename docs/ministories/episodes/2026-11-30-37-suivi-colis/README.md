# Mini-story 37 · « Les cadeaux en relais » (Suivi des colis)

Demandée en priorité par Quentin (via la session GOD) le 30/11/2026. Format v2, mascotte Grillon, voix Caroline.

- Script : `script.md` ; montage : `sources/timeline.json` (temps vidéo, voix réelle) ; page : `sources/page.html`.
- Voix : `audio/elevenlabs/voix-elevenlabs.mp3` (prise brute, flow ElevenLabs `k2eBCJ1i37YOdJQd75ui`, 269 crédits) ;
  `voix-elevenlabs.wav` = silences raccourcis par `sources/resserrer_voix.py` (aucun mot coupé).
- Musique : `audio/musique-atlasaudio-funny-606256.mp3` (libre de droits, déjà utilisée par la série).
- Captures réelles : démo `templates/colis/?demo` (branche de la PR #398), données de démonstration remplacées localement
  par des cadeaux fictifs (« Cadeau de Léo : le drone », réseau « Point relais », transporteur non renseigné) pour
  n'afficher aucune vraie marque.

## Contrôles
- 21,1 s, H.264 1080 × 1920, AAC 48 kHz stéréo ; décodage complet sans erreur des 3 MP4.
- Sonie : final -16,9 LUFS, crête -3,5 dB ; voix seule -16,0 LUFS. Décalage voix/mix 239 échantillons ;
  voix au-dessus du fond : médiane +17,8 dB (minimum par demi-seconde +0,4 dB, fins de phrase et bruitages).
- Vosk : toutes les répliques retrouvées (« Léo » entendu « au », « huit » entendu « vie »/« dos » en fin).
- Planche du MP4 final toutes les 0,5 s regardée.
- Écoute humaine : non faite.
