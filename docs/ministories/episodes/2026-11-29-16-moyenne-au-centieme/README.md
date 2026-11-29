# Mini-story QME n° 16 · « La moyenne au centième » · format v2 (29/11/2026)

Produit : **Notes et moyennes** (`catalogue/notes/`). Texte dit, accroche et « à qui l'envoyer ? » : `script.md`.
Texte ElevenLabs : `docs/ministories/elevenlabs/qme_ministory_16-moyenne-au-centieme_elevenlabs.txt` (flow ElevenLabs
`KE1hbNOTlorehEaP1i7P`, 283 crédits, une seule génération, voix « Caroline - Warm, Sweet and Soft », eleven_v4 ;
nombres écrits en toutes lettres dans le prompt). Prise de 20,32 s resserrée à 16,24 s par `sources/voix_montage.py`
(silences > 0,3 s ramenés à 0,2 s, tempo × 1,06 sans changement de hauteur). Répliques calées par transcription Vosk.

## Fichiers
- `rendu/qme_ministory_16-moyenne-au-centieme_final.mp4` (3 533 326 o, AAC 192k, 21,0 s), version Drive
  `qme_ministory_16-moyenne-au-centieme.mp4` (2 825 457 o, H.264 760k deux passes, AAC 112k), `_tiktok.mp4`
  (2 034 857 o, 18,5 s, 1,5 s de carton, fondu audio final), `_couverture.png` (image à 0,8 s), `_tiktok-legende.txt`,
  `qme_ministory_16-moyenne-au-centieme.srt`. MP4 et WAV non versionnés : sources texte seulement.
- Drive « QME - Vidéos Ministories » : vidéo `1EyhKxRhvaLRn9eW1XwNVToPWlaQkfx9p`, TikTok `1w4fujs5i0FDL0Fb4-fPB-23w_L_4Osd4`,
  légende TikTok `1oKW1hPa4tMkEX8Rv0h6_3ki_CQr3a3bg` ; couverture `1ca81KHlhypIVwXk80jfdm-rdSMy0rt6-` (dossier couvertures).
  Non programmée à la production.

## Provenance
Voix : ElevenLabs (Caroline). Musique : `viacheslavstarostin-funny-funny-music-634353.mp3`, Drive « QME - Musiques
MiniStories » (libre de droits ; différente de l'épisode précédent). Bruitages : synthétisés par `sources/audio.py`.
Capture produit : `assets/templates-notes-tel.webp` du dépôt (démo, étudiant fictif ; seuls ajouts : cadres rouges
autour des cartes « Moyenne provisoire 11,47 » et « Objectif 12, il manque 0,53 »). Police Outfit (OFL). Carton
officiel (Drive Assets). Grillon : module officiel `carreau.js`, sans accessoire (feuilles, calendrier : décor).

## Contrôle qualité

| # | Contrôle | Méthode | Résultat |
|---|---|---|---|
| 1 | Décodage intégral | `ffmpeg -v error -f null` | OK sur final, Drive et TikTok |
| 2 | 1080 × 1920, 30 i/s, H.264 | ffprobe | OK (3 fichiers) |
| 3 | AAC 48 kHz stéréo ; durée audio = vidéo | ffprobe | OK : 21,000 s (final, Drive), 18,500 s (TikTok) |
| 4 | Sonie, crête ≤ -1,5 dB | ebur128=peak=true | Mix -15,8 LUFS (final, Drive), -15,5 (TikTok) ; crête -2,5 à -3,0 dBFS ; voix seule -15,5 LUFS |
| 5 | Voix présente, dominante | transcription du mix | Voix reconnue mot à mot sur le mix final (ligne 6) ; corrélation non calculée |
| 6 | Intelligibilité | Vosk (small-fr 0.22) sur le final | Les 41 mots au bon moment ; écarts du modèle : « deux » → « de », « TP » → « thé paix », « trois brouillons » → « un brouillon », « Partiel » → « parcelle » (2e occurrence) |
| 7 | Visionnage complet | images toutes les 0,5 s (planche 11 × 4) | Examiné ; aperçu corrigé avant rendu (étiquette COEF 2 déplacée hors du texte) |
| 8 | Continuité Grillon / accessoires | planches | OK : feuille, calendrier « PARTIEL DEMAIN », lignes du calcul identiques d'un plan à l'autre |
| 9 | Zones sûres, lisibilité mobile | planches | OK ; capture à l'échelle 0,92, cartes 11,47 et 0,53 lisibles |
| 10 | Sous-titres | SRT + planches | 7 répliques, 2 lignes au plus, calés sur la voix réelle |
| 11 | Carton exact, 4 s | planches | 17,0–21,0 s, plein cadre ; TikTok 1,5 s |
| 12 | Faits produit conformes à la fiche | relecture | moyenne au centième, objectif de moyenne (fiche) ; aucune autre fonction, aucun prix dit |
| 13 | Bruitages hors des mots | timeline | pop, zap, whoosh, ding dans les silences |
| 14 | Écoute humaine sur téléphone | Quentin | à faire |

Format v2 : 21,0 s ; accroche écrite dès la 1re image (10 mots) ; 1re réplique = tension ; produit à 11,0 s en une
réplique de 5 mots ; 41 mots ; chute qui boucle sur « Partiel demain. » et le même bureau.
