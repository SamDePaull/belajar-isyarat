"""Menyiapkan contoh nyata untuk uji/penilai.mjs (data-mentah/olah/uji_diam.json)."""
import json, os
import numpy as np
from data import AKAR, MENTAH
from fitur import fitur
from latih import muat

O = []
for n, S in muat().items():
    for sumber, (P, y, W, s, _) in S.items():
        if W is None:
            continue
        for k in np.unique(y):
            I = np.flatnonzero(y == k)
            for i in I[np.linspace(0, len(I) - 1, min(8, len(I))).astype(int)]:
                O.append({"model": n, "sumber": sumber, "y": str(k), "f": np.round(fitur(P[i:i + 1])[0], 4).tolist(),
                          "tangan": [{"id": h, "sisi": "kanan" if s[i, h] > 0 else "kiri", "gambar": np.round(P[i, h], 5).tolist(), "dunia": np.round(W[i, h], 5).tolist()}
                                     for h in range(2) if not np.isnan(P[i, h, 0, 0])]})
json.dump(O, open(os.path.join(MENTAH, "olah", "uji_diam.json"), "w"))
print(len(O), "contoh")
