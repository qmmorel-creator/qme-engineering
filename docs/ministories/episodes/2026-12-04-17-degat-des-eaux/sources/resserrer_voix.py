"""Raccourcit seulement les silences de la prise ElevenLabs (aucun mot coupé) et écrit les répliques mesurées."""
import numpy as np, subprocess, json
SR = 48000
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', 'audio/elevenlabs/brute.wav', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
# segments de parole (début, fin) relevés par silencedetect -38 dB
seg = [(0, 0.5875), (1.066, 2.124), (2.653, 3.456), (3.796, 4.474), (4.884, 5.996), (6.354, 7.283), (7.683, 8.273), (8.599, 9.371),
       (9.593, 10.868), (11.182, 11.970), (12.335, 13.43), (13.79, 15.049), (15.419, 16.323), (16.766, 18.118)]
# répliques : indices de segments ; pause après chaque segment
rep = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 13]]
txt = ["Samedi : ça goutte du plafond.", "Le voisin du dessus ? En vacances.", "Le parquet gondole. Le canapé boit.",
       "Les factures ? Introuvables.", "Cinq jours pour déclarer. Il en reste deux.", "Le dossier liste tout. Même la facture manquante.",
       "Ça goutte encore. Mais la déclaration est partie."]
MARGE = 0.03
out, t, voix = [], 0.0, []
for r, ids in enumerate(rep):
    deb = t
    for k, i in enumerate(ids):
        a, b = max(0, seg[i][0] - MARGE), seg[i][1] + MARGE
        out.append(x[int(a * SR):int(b * SR)]); t += b - a
        if k < len(ids) - 1: out.append(np.zeros(int(.16 * SR), np.float32)); t += .16
    voix.append({'id': f'v{r + 1:02d}', 'texte': txt[r], 'debut_prise': round(deb, 3), 'fin_prise': round(t, 3)})
    if r < len(rep) - 1:
        p = .36 if r == len(rep) - 2 else .22
        out.append(np.zeros(int(p * SR), np.float32)); t += p
y = np.concatenate(out)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', 'audio/elevenlabs/voix-elevenlabs.wav'], input=y.tobytes(), check=True)
json.dump(voix, open('sources/repliques-prise.json', 'w'), ensure_ascii=False, indent=1)
print(round(len(y) / SR, 2)); print(json.dumps(voix, ensure_ascii=False))
