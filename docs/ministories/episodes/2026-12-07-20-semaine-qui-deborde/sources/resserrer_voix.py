"""Raccourcit seulement les silences de la prise ElevenLabs (aucun mot coupé) et écrit les répliques mesurées."""
import numpy as np, subprocess, json
SR = 48000
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', 'audio/elevenlabs/brute.wav', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
# segments de parole (début, fin) relevés par silencedetect -38 dB
seg = [(0, 0.80), (1.147, 1.421), (1.618, 2.273), (2.722, 3.380), (3.660, 3.979), (4.323, 4.798), (5.192, 8.263), (8.756, 9.415),
       (9.849, 10.416), (10.828, 11.310), (11.535, 11.956), (12.330, 13.512), (14.005, 14.658), (14.984, 15.974), (16.407, 17.078), (17.456, 18.230), (18.592, 19.051)]
# répliques : indices de segments ; pause après chaque segment
rep = [[0, 1, 2], [3, 4, 5], [6], [7, 8, 9, 10], [11, 12, 13], [14, 15, 16]]
txt = ["Tout est urgent. Tout, cette semaine.", "Un post-it. Deux. Douze.", "Le rapport, le sport, les mails, le dentiste…",
       "Vendredi : rien de fait. Enfin… presque.", "Blocs de trente minutes. Vendredi : quatre-vingt-un pour cent.",
       "Tout est urgent. Sauf ce bloc : libre."]
MARGE = 0.03
out, t, voix = [], 0.0, []
for r, ids in enumerate(rep):
    deb = t
    for k, i in enumerate(ids):
        a, b = max(0, seg[i][0] - MARGE), seg[i][1] + MARGE
        out.append(x[int(a * SR):int(b * SR)]); t += b - a
        if k < len(ids) - 1: out.append(np.zeros(int(.13 * SR), np.float32)); t += .13
    voix.append({'id': f'v{r + 1:02d}', 'texte': txt[r], 'debut_prise': round(deb, 3), 'fin_prise': round(t, 3)})
    if r < len(rep) - 1:
        p = .32 if r == len(rep) - 2 else .2
        out.append(np.zeros(int(p * SR), np.float32)); t += p
y = np.concatenate(out)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', 'audio/elevenlabs/voix-elevenlabs.wav'], input=y.tobytes(), check=True)
json.dump(voix, open('sources/repliques-prise.json', 'w'), ensure_ascii=False, indent=1)
print(round(len(y) / SR, 2)); print(json.dumps(voix, ensure_ascii=False))
