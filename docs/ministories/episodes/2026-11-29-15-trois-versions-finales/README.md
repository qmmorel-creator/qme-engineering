# Mini-story QME n° 15 · « Les 3 versions finales » · format v2 (29/11/2026)

Produit : **Planning de mémoire ou de thèse** (`catalogue/memoire/`). Texte dit, accroche et « à qui l'envoyer ? » :
`script.md`. Texte ElevenLabs : `docs/ministories/elevenlabs/qme_ministory_15-trois-versions-finales_elevenlabs.txt`
(flow ElevenLabs `1nC8C6i5naqJmXgbXOLt`, 257 crédits, une seule génération, voix « Caroline - Warm, Sweet and Soft »,
eleven_v4 ; « 294 » écrit en toutes lettres dans le prompt). Prise de 17,44 s resserrée à 14,50 s par
`sources/voix_montage.py` (silences > 0,3 s ramenés à 0,2 s, tempo × 1,06 sans changement de hauteur).

## Fichiers
- `rendu/qme_ministory_15-trois-versions-finales_final.mp4` (3 853 813 o, AAC 192k, 19,2 s), version Drive
  `qme_ministory_15-trois-versions-finales.mp4` (2 566 278 o, H.264 780k deux passes, AAC 112k), `_tiktok.mp4`
  (1 998 903 o, 16,7 s, 1,5 s de carton, fondu audio final), `_couverture.png` (image à 0,8 s, accroche visible),
  `_tiktok-legende.txt`, `qme_ministory_15-trois-versions-finales.srt`. Les MP4 et WAV ne sont pas versionnés
  (comme les épisodes du 28/11) : sources texte seulement.
- Drive « QME - Vidéos Ministories » : vidéo `1L6DHSUTYVbfc9G24OtoyS5TPzK7SHoVX`, TikTok `1BohkKEoHlcoNmpvZU9-isvHH2BBxWlf7`,
  légende TikTok `1sCWrRmQtiyzGvOaXGLG-n2Zp3tnV_93q` ; couverture `1os_3Z3QSAYqvTiwlREzBA1QMdGW0qqUY` (dossier couvertures).
  Non programmée à la production (Doc légende à créer à la programmation).

## Provenance
Voix : ElevenLabs (Caroline). Musique : `alex-morgan-funny-funny-music-545489.mp3`, Drive « QME - Musiques MiniStories »
(libre de droits, confirmé par Quentin le 27/11/2026 ; différente de l'épisode précédent). Bruitages : synthétisés par
`sources/audio.py`. Capture produit : `assets/templates-memoire-tel.webp` du dépôt (démo, étudiante fictive ; seul
ajout : cadre rouge autour de « 294 mots par jour de travail »). Police Outfit (OFL). Carton officiel (Drive Assets).
Grillon : module officiel `carreau.js`, sans accessoire (écran, fichiers et calendrier sont des objets du décor).

## Contrôle qualité

| # | Contrôle | Méthode | Résultat |
|---|---|---|---|
| 1 | Décodage intégral | `ffmpeg -v error -f null` | OK sur final, Drive et TikTok |
| 2 | 1080 × 1920, 30 i/s, H.264 | ffprobe | OK (3 fichiers) |
| 3 | AAC 48 kHz stéréo ; durée audio = vidéo | ffprobe | OK : 19,200 s (final, Drive), 16,700 s (TikTok) |
| 4 | Sonie, crête ≤ -1,5 dB | ebur128=peak=true | Mix -16,0 LUFS (final, Drive), -15,6 (TikTok) ; crête -3,8 à -4,3 dBFS ; voix seule -15,4 LUFS |
| 5 | Voix présente, dominante | corrélation voix / mix | Non fait ce jour (voix placée d'un seul tenant, sonie voix mesurée) |
| 6 | Intelligibilité | Vosk (small-fr 0.22) sur le final | Les 40 mots au bon moment ; écarts du modèle : « deux » → « de », « finales » → « finale » |
| 7 | Visionnage complet | images toutes les 0,5 s (planche 10 × 4) | Examiné ; aperçu corrigé avant rendu (Grillon remonté hors des sous-titres, calendrier hors des zones non sûres) |
| 8 | Continuité Grillon / accessoires | planches | OK : écran, icônes de fichiers, calendrier « J−30 » identiques |
| 9 | Zones sûres, lisibilité mobile | planches | OK ; capture du téléphone à l'échelle 0,92, ligne encadrée lisible |
| 10 | Sous-titres | SRT + planches | 7 répliques, 2 lignes au plus, calés sur la voix réelle |
| 11 | Carton exact, 4 s | planches | 15,2–19,2 s, plein cadre ; TikTok 1,5 s |
| 12 | Faits produit conformes à la fiche | relecture | « mots par jour de travail » (fiche, FAQ) ; aucune autre fonction, aucun prix dit |
| 13 | Bruitages hors des mots | timeline | pop, zap, ding placés dans les silences ; chute et pose retirés (tombaient sur la voix) |
| 14 | Écoute humaine sur téléphone | Quentin | à faire |

Format v2 : 19,2 s ; accroche écrite dès la 1re image (« POV : ton mémoire s'appelle memoire_FINAL_v3_VRAI.docx ») ;
1re réplique = tension (« Plus qu'un mois. ») ; produit à 9,5 s en une réplique de 7 mots ; 40 mots ; chute qui boucle
sur la 1re réplique et le même écran, avec un seul fichier.
