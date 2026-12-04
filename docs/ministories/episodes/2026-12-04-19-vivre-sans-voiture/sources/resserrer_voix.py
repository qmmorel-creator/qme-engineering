"""Raccourcit seulement les silences de la prise ElevenLabs (aucun mot coupé) et écrit les répliques mesurées."""
import numpy as np, subprocess, json
SR = 48000
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', 'audio/elevenlabs/brute.wav', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
# segments de parole (début, fin) relevés par silencedetect -38 dB
seg = [(0, 0.951), (1.245, 1.749), (2.232, 3.392), (3.735, 4.352), (4.648, 5.272), (5.705, 7.873), (8.164, 9.093), (9.592, 10.798),
       (11.128, 11.828), (12.267, 13.066), (13.543, 14.344), (14.841, 15.441)]
# répliques : indices de segments ; pause après chaque segment
rep = [[0, 1], [2], [3, 4], [5, 6], [7, 8], [9, 10, 11]]
txt = ["Lâcher sa voiture ? Jamais.", "Et si le petit est malade ?", "Et la grève ? Et les courses ?",
       "Assurance, plein, parking : il n'a jamais compté.", "Une parade par urgence. Trois mille par an.",
       "Lâcher sa voiture ? Il hésite encore. Chiffre en main."]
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
