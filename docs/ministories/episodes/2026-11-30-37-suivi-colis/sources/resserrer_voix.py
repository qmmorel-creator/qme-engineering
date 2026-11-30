"""Raccourcit seulement les silences de la prise ElevenLabs (aucun mot coupé) et écrit les répliques mesurées."""
import numpy as np, subprocess, json
SR = 48000
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', 'audio/elevenlabs/brute.wav', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
# segments de parole (début, fin) relevés par silencedetect -38 dB
seg = [(0, 1.1875), (1.628, 2.990), (3.475, 4.162), (4.610, 5.202), (5.616, 6.055), (6.450, 7.091), (7.461, 8.082), (8.502, 9.672),
       (10.195, 11.695), (11.986, 13.441), (13.919, 14.224), (14.663, 15.381), (15.832, 16.494), (16.818, 17.628), (18.104, 19.089)]
# répliques : indices de segments ; pause après chaque segment
rep = [[0, 1], [2, 3], [4, 5], [6, 7], [8], [9, 10, 11], [12, 13, 14]]
txt = ["Huit cadeaux commandés. Noël, c'est dans dix jours.", "Celui de Mamie ? En point relais.", "Lequel ? Aucune idée.",
       "Celui de Papa ? Retour à l'expéditeur.", "Les avis de passage s'empilent.", "La carte épingle tout. Léo : retrait demain.",
       "Huit cadeaux. Huit épingles. Noël peut venir."]
MARGE = 0.03
out, t, voix = [], 0.0, []
for r, ids in enumerate(rep):
    deb = t
    for k, i in enumerate(ids):
        a, b = max(0, seg[i][0] - MARGE), seg[i][1] + MARGE
        out.append(x[int(a * SR):int(b * SR)]); t += b - a
        if k < len(ids) - 1: out.append(np.zeros(int(.14 * SR), np.float32)); t += .14
    voix.append({'id': f'v{r + 1:02d}', 'texte': txt[r], 'debut_prise': round(deb, 3), 'fin_prise': round(t, 3)})
    if r < len(rep) - 1:
        p = .36 if r == len(rep) - 2 else .22
        out.append(np.zeros(int(p * SR), np.float32)); t += p
y = np.concatenate(out)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', 'audio/elevenlabs/voix-elevenlabs.wav'], input=y.tobytes(), check=True)
json.dump(voix, open('sources/repliques-prise.json', 'w'), ensure_ascii=False, indent=1)
print(round(len(y) / SR, 2)); print(json.dumps(voix, ensure_ascii=False))
