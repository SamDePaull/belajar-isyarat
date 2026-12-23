"""Melatih pengenal kata BISINDO yang bergerak dan membuat peragaan 3D-nya dari video dataset.

    .venv/bin/python alat/kata.py          latih, lalu buat data/kata.json
    .venv/bin/python alat/kata.py uji      uji saja: dilatih pada 4 pemeraga, diuji pada pemeraga ke-5
    .venv/bin/python alat/kata.py hapus    hapus zip video (2,9 GB) kalau hasilnya sudah diperiksa

Rumus fitur sama persis dengan js/kata.js; ubah keduanya bersamaan.
"""
import base64, json, os, sys, tempfile, warnings, zipfile
for _v in ("VECLIB_MAXIMUM_THREADS", "OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from sklearn.neural_network import MLPClassifier
from data import AKAR, MENTAH, olahan
from latih import b64, simpan_model

warnings.filterwarnings("ignore")
LANGKAH, PER, BATAS_BAWAH = 16, 18, 1.3          # di bawah batas ini tangan dianggap menggantung diam, bukan berisyarat
DEKAT = 0.7                                       # jarak pergelangan, dalam lebar bahu
UJUNG, PANGKAL = [4, 8, 12, 16, 20], [1, 5, 9, 13, 17]
WL = ("Air Belajar Cari Hari Ingat Lagi Maaf Makan Motor Saya Terima_kasih Tuli Apa Siapa Kapan Di_mana Mengapa Bagaimana "
      "Merah Kuning Hijau Hitam Dengar Berangkat Datang Teman Keluarga Rumah Pagi Siang Sore Malam").replace("_", "~").split()
WL = [w.replace("~", " ") for w in WL]
# dari dataset kedua hanya kata yang tidak ada di WL-BISINDO, supaya satu kata tidak punya dua versi daerah
TAMBAHAN = ["Halo", "Apa Kabar", "Baik", "Selamat Pagi", "Selamat Siang", "Selamat Sore", "Selamat Malam", "Kamu", "Dia", "Kita",
            "Mereka", "Minum", "Tidur", "Senang", "Sedih", "Marah"]


def kembar(a, b):
    """Satu tangan kadang terbaca dua kali di tempat yang sama, dengan sisi yang sama."""
    return np.hypot(*(a[:, :2] - b[:, :2]).T).mean() < 0.6 * np.hypot(*(a[9, :2] - a[0, :2]))


def pisah(P, s):
    """Dua slot terurut x -> (kanan, kiri) milik pemeraga, atau None."""
    ada = [i for i in range(2) if not np.isnan(P[i, 0, 0])]
    if len(ada) == 2 and s[0] * s[1] > 0 and kembar(P[0], P[1]):
        ada = ada[:1]
    if len(ada) == 2:
        if (s[0] > 0) == (s[1] > 0):
            return P[0], P[1]                 # pemeraga menghadap kamera: tangan kanannya di kiri gambar
        return (P[0], P[1]) if s[0] > 0 else (P[1], P[0])
    if len(ada) == 1:
        return (P[ada[0]], None) if s[ada[0]] > 0 else (None, P[ada[0]])
    return None, None


def fitur_tangan(H, bahu):
    if H is None:
        return None
    c, w = bahu.mean(0), np.hypot(*(bahu[0] - bahu[1])) or 1e-3
    p = (H[0, :2] - c) / w
    if p[1] > BATAS_BAWAH:
        return None
    j = lambda a, b: np.linalg.norm(H[a, 3:] - H[b, 3:])
    lurus = [j(a, u) / (j(a, a + 1) + j(a + 1, a + 2) + j(a + 2, u) + 1e-6) for a, u in zip(PANGKAL, UJUNG)]
    return np.concatenate([[1], p, ((H[UJUNG, :2] - H[0, :2]) / w).ravel(), lurus])


def satukan(B):
    """Kalau dua tangan hampir tidak pernah terlihat bersamaan, itu satu tangan yang label sisinya berganti-ganti."""
    n = [sum(b[0] is not None and b[1] is None for b in B), sum(b[1] is not None and b[0] is None for b in B)]
    dua = sum(b[0] is not None and b[1] is not None for b in B)
    if dua >= max(3, 0.15 * sum(n)):
        return B
    u = 0 if n[0] >= n[1] else 1
    return [[(b[u] if b[u] is not None else b[1 - u]) if h == u else None for h in range(2)] for b in B]


def tumpuk(B):
    """Telapak yang menempel sering terbaca sebagai satu tangan. Kalau dua tangan terakhir terlihat berdekatan lalu
    satu hilang, tangan itu dianggap masih menempel: bentuk terakhirnya mengikuti tangan yang masih terlihat."""
    H, akhir, n = [], None, 0
    for b in B:
        b = list(b)
        if b[0] is not None and b[1] is not None:
            n += 1
            akhir = b if n >= 3 and np.hypot(*(b[0][1:3] - b[1][1:3])) < DEKAT else None
        elif akhir and (b[0] is not None or b[1] is not None):
            h = 0 if b[0] is not None else 1
            g = akhir[1 - h].copy()
            g[1:3] += b[h][1:3] - akhir[h][1:3]
            b[1 - h] = g
        H.append(b)
    return H


def rangkai(B, t):
    """B: daftar (kanan, kiri) fitur per bingkai -> (LANGKAH, 2, PER), porsi pemakaian tiap tangan."""
    B = tumpuk(satukan(B))
    ada = [i for i, b in enumerate(B) if b[0] is not None or b[1] is not None]
    if not ada or ada[-1] - ada[0] < 3:
        return None
    a, z = ada[0], ada[-1]
    X, porsi = np.zeros((LANGKAH, 2, PER), np.float32), [0.0, 0.0]
    u = np.linspace(t[a], t[z], LANGKAH)
    for h in range(2):
        K = [i for i in range(a, z + 1) if B[i][h] is not None]
        porsi[h] = len(K) / (z - a + 1)
        if len(K) < 2 or porsi[h] < 0.2:
            porsi[h] = 0.0
            continue
        F = np.stack([B[i][h] for i in K])
        X[:, h] = np.stack([np.interp(u, t[K], F[:, k]) for k in range(PER)], 1)
    return X, porsi, (a, z)


def muat(nama):
    d = olahan(nama)
    X, y, o, porsi, berkas = [], [], [], [], []
    for n in range(len(d["titik"])):
        b = d["tubuh"][n][[11, 12]]
        if np.isnan(b).any():
            continue
        P, s = d["titik"][n], d["sisi"][n]
        B = [tuple(fitur_tangan(h, b) for h in pisah(P[i], s[i])) for i in range(len(P))]
        r = rangkai(B, np.linspace(0, d["lama"][n], len(P)))
        if r is None:
            continue
        k = str(d["kelas"][n])
        X.append(r[0]); porsi.append(r[1]); o.append(str(d["orang"][n])); berkas.append(str(d["berkas"][n]))
        y.append(WL[int(k)] if nama == "bisindo_kata" else k)
    return np.stack(X), np.array(y), np.array(o), np.array(porsi), np.array(berkas)


def variasi(X, r):
    """Tempo, letak, dan ukuran sedikit berbeda, ditambah getaran titik."""
    N = len(X)
    a, z = r.uniform(-0.8, 1.6, N), LANGKAH - 1 + r.uniform(-1.6, 0.8, N)
    g = r.uniform(0.75, 1.33, N)
    Y = np.empty_like(X)
    for n in range(N):
        u = np.clip(a[n] + (z[n] - a[n]) * np.linspace(0, 1, LANGKAH) ** g[n], 0, LANGKAH - 1)
        i = np.minimum(u.astype(int), LANGKAH - 2)
        e = (u - i)[:, None, None]
        Y[n] = X[n, i] * (1 - e) + X[n, i + 1] * e
    ada = Y[..., :1] > 0
    Y[..., 1:3] = Y[..., 1:3] * r.uniform(0.88, 1.14, (N, 1, 1, 1)) + r.normal(0, 0.09, (N, 1, 1, 2))
    Y[..., 3:13] *= r.uniform(0.85, 1.18, (N, 1, 1, 1))
    Y[..., 1:] += r.normal(0, 0.03, Y[..., 1:].shape)
    # kadang tangan kedua tidak terlacak sebentar; bentuknya tetap diisi antar bingkai, jadi cukup derau tambahan
    return (Y * ada).astype(np.float32)


def cermin(X):
    """Kidal: x dibalik dan kedua tangan ditukar."""
    Y = X[:, :, ::-1].copy()
    Y[..., [1, 3, 5, 7, 9, 11]] *= -1
    return Y


def menempel(X):
    """Video yang kedua tangannya menempel (jarak pergelangan rata-rata < 0,35 lebar bahu)."""
    return (X[:, 0, :, 0].min(1) > 0) & (np.median(np.hypot(*np.moveaxis(X[:, :, 0, 1:3] - X[:, :, 1, 1:3], -1, 0)), 1) < 0.35)


def latih(X, y, benih=0, k=7):
    r = np.random.default_rng(benih)
    # kamera langsung sering melihat dua telapak yang menempel sebagai satu tangan; model juga belajar bentuk itu
    m = menempel(X)
    if m.any():
        S = np.concatenate([X[m], cermin(X[m])])
        S[:, :, 1] = 0
        X, y = np.concatenate([X, S]), np.concatenate([y, y[m], y[m]])
    A = np.concatenate([X] + [variasi(X, r) for _ in range(k)])
    return MLPClassifier((128, 64), alpha=4e-3, max_iter=30, random_state=benih, learning_rate_init=1.5e-3).fit(
        A.reshape(len(A), -1), np.tile(y, k + 1))


def uji_orang(a):
    X, y, o, k = a
    m = o == k
    M = latih(X[~m], y[~m])
    p = M.predict(X[m].reshape(m.sum(), -1))
    P = M.predict_proba(X[m].reshape(m.sum(), -1))
    tiga = np.mean([y_ in M.classes_[np.argsort(-q)[:3]] for y_, q in zip(y[m], P)])
    return k, int(m.sum()), float((p == y[m]).mean()), float(tiga), [(a_, b_) for a_, b_ in zip(y[m], p) if a_ != b_]


def uji(X, y, o):
    from collections import Counter
    with ProcessPoolExecutor(3) as p:
        H = list(p.map(uji_orang, [(X, y, o, k) for k in np.unique(o)]))
    c = Counter(s for h in H for s in h[4])
    for h in H:
        print(f"  {h[0]}: {h[1]} video, tepat {h[2]:.1%}, masuk tiga besar {h[3]:.1%}")
    print("  paling sering tertukar:", c.most_common(12))
    n = sum(h[1] for h in H)
    return sum(h[1] * h[2] for h in H) / n


def id_kata(t):
    return t.lower().replace(" ", "-")


def pilih_acuan(X, y, porsi, k):
    """Video paling khas untuk satu kata; pemeraga kidal tidak dipilih."""
    i = np.flatnonzero(y == k)
    dua = np.median(porsi[i], 0).min() > 0.35
    baik = i[(porsi[i, 0] > 0.75) & ((porsi[i, 1] > 0.75) if dua else (porsi[i, 1] < 0.35))]
    if len(baik) < 3:
        baik = i[np.argsort(-porsi[i, 0])[:max(5, len(i) // 3)]]
    F = X[i].reshape(len(i), -1)
    G = X[baik].reshape(len(baik), -1)
    d = np.sqrt(((G[:, None] - F[None]) ** 2).mean(-1))
    return baik[np.argsort(np.median(d, 1))[:8 if dua else 4]], bool(dua)


_t = _p = None


def bingkai_video(a):
    """Lacak ulang satu video dengan rapat (tangan dan siku) untuk peragaan 3D."""
    global _t, _p
    os.nice(10)
    import cv2, mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    arsip, nama = a
    cv2.setNumThreads(1)
    m = lambda n: BaseOptions(model_asset_path=os.path.join(AKAR, "model", n))
    V = vision.RunningMode.VIDEO
    T = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=m("hand_landmarker.task"), num_hands=2, running_mode=V, min_hand_detection_confidence=0.35, min_tracking_confidence=0.35, min_hand_presence_confidence=0.35))
    Q = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=m("pose_landmarker_lite.task"), running_mode=V))
    H = []
    with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
        f.write(zipfile.ZipFile(os.path.join(MENTAH, arsip, "arsip.zip")).read(nama)); f.flush()
        c = cv2.VideoCapture(f.name)
        fps, n = c.get(cv2.CAP_PROP_FPS) or 30, 0
        while True:
            ok, im = c.read()
            if not ok:
                break
            q = 640 / max(im.shape[:2])
            im = cv2.resize(im, None, fx=q, fy=q)
            asp, t = im.shape[1] / im.shape[0], int(n * 1000 / fps)
            citra = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(im[:, :, ::-1]))
            r, b = T.detect_for_video(citra, t), Q.detect_for_video(citra, t)
            P, s = np.full((2, 21, 6), np.nan), np.zeros(2)
            for k, i in enumerate(sorted(range(len(r.hand_landmarks)), key=lambda i: r.hand_landmarks[i][0].x)):
                P[k] = [[u.x * asp, u.y, u.z * asp, v.x, v.y, v.z] for u, v in zip(r.hand_landmarks[i], r.hand_world_landmarks[i])]
                s[k] = r.handedness[i][0].score * (1 if r.handedness[i][0].category_name == "Right" else -1)
            H.append((P, s, np.array([[p.x * asp, p.y] for p in b.pose_landmarks[0][:17]]) if b.pose_landmarks else None))
            n += 1
    return H, fps


def langsung(H, fps):
    b = [h[2][[11, 12]] for h in H if h[2] is not None]
    if not b:
        return None
    b = np.median(b, 0)
    return rangkai([tuple(fitur_tangan(h, b) for h in pisah(P, s)) for P, s, _ in H], np.arange(len(H)) / fps)


def halus(A, lebar):
    k = np.exp(-0.5 * (np.arange(-3, 4) / lebar) ** 2)
    k /= k.sum()
    B = np.pad(A, ((3, 3),) + ((0, 0),) * (A.ndim - 1), mode="edge")
    return sum(w * B[i:i + len(A)] for i, w in enumerate(k))


def peragaan(H, fps, dua):
    """-> (daftar kunci, lama, mutu). Lubang pelacakan diisi antar bingkai, lalu dihaluskan."""
    tubuh = [h[2] for h in H if h[2] is not None]
    if len(H) < 8 or not tubuh:
        return None
    med = np.median(tubuh, 0)
    c, w = med[[11, 12]].mean(0), np.hypot(*(med[11] - med[12]))
    jalur, akhir = [[], []], [None, None]
    for i, (P, s, b) in enumerate(H):
        T = list(pisah(P, s))
        if dua and (T[0] is None) != (T[1] is None) and akhir[0] is not None and akhir[1] is not None:
            # label sisi kadang tertukar saat hanya satu tangan terlihat: ikuti tangan yang terakhir paling dekat
            X = T[0] if T[0] is not None else T[1]
            j = [np.hypot(*(X[0, :2] - akhir[h])) for h in range(2)]
            if abs(j[0] - j[1]) > 0.25 * w:
                T = [X, None] if j[0] < j[1] else [None, X]
        for h, X in enumerate(T):
            if X is not None:
                akhir[h] = X[0, :2]
            if X is not None and (X[0, 1] - c[1]) / w < 1.6:
                siku = (b if b is not None else med)[14 if h == 0 else 13]
                jalur[h].append((i, np.concatenate([(X[0, :2] - c) / w, (siku - c) / w, X[:, 3:].ravel() - np.tile(X[0, 3:], 21)])))
    pakai = [0] + ([1] if dua else [])
    if any(len(jalur[h]) < 6 for h in pakai):
        return None
    a = min(jalur[h][0][0] for h in pakai); z = max(jalur[h][-1][0] for h in pakai)
    n = max(8, min(44, round((z - a) / fps * 15) + 1))
    u, hasil, mutu = np.linspace(a, z, n), {}, 1.0
    for h in pakai:
        mutu = min(mutu, len(jalur[h]) / (z - a + 1))
        # tangan yang sudah selesai lebih dulu (atau baru mulai belakangan) turun ke sisi badan, tidak membeku di udara
        m, n1 = -1 if h == 0 else 1, round(0.4 * fps)
        diam = lambda x: np.concatenate([[m * 0.62, 1.85, m * 0.62, 0.92], x[4:]])
        if z - jalur[h][-1][0] > 1.5 * n1:
            i, x = jalur[h][-1]
            jalur[h] += [(i + n1 + q, diam(x)) for q in range(z - i - n1 + 1)]
        if jalur[h][0][0] - a > 1.5 * n1:
            i, x = jalur[h][0]
            jalur[h] = [(q, diam(x)) for q in range(a, i - n1 + 1)] + jalur[h]
        I = np.array([j[0] for j in jalur[h]]); A = np.stack([j[1] for j in jalur[h]])
        # buang lompatan: titik yang jauh dari median tetangganya
        m = np.stack([np.median(A[max(0, i - 2):i + 3, :2], 0) for i in range(len(A))])
        ok = np.hypot(*(A[:, :2] - m).T) < 0.35
        penuh = np.stack([np.interp(np.arange(a, z + 1), I[ok], A[ok, k]) for k in range(A.shape[1])], 1)
        penuh = halus(penuh, 1.4)
        hasil[h] = np.stack([np.interp(u, np.arange(a, z + 1), penuh[:, k]) for k in range(A.shape[1])], 1)
    kunci = [{nama: {"p": np.round(hasil[h][i, :2], 3).tolist(), "s": np.round(hasil[h][i, 2:4], 3).tolist(), "d": np.round(hasil[h][i, 4:] * 1000).astype(int).tolist()}
              for h, nama in ((0, "kanan"), (1, "kiri")) if h in hasil} for i in range(n)]
    return kunci, (z - a) / fps, mutu


def hapus():
    for ds in ("bisindo_kata", "bisindo_kata40"):
        j = os.path.join(MENTAH, ds, "arsip.zip")
        if os.path.exists(j):
            b = os.path.getsize(j); os.remove(j); print("dihapus:", j, f"{b / 1e9:.2f} GB")


def main():
    if "hapus" in sys.argv:
        return hapus()
    X, y, o, porsi, berkas = muat("bisindo_kata")
    print("WL-BISINDO", X.shape, {k: int((o == k).sum()) for k in np.unique(o)}, flush=True)
    if "tanpa-uji" not in sys.argv:
        H = uji(X, y, o)
        print(f"rata-rata pada pemeraga baru: {H:.1%}", flush=True)
        j = os.path.join(AKAR, "data", "uji.json")
        U = json.load(open(j)); U["kata / orang baru"] = round(H, 3); json.dump(U, open(j, "w"), indent=1)
        if "uji" in sys.argv:
            return
    X2, y2, o2, porsi2, berkas2 = muat("bisindo_kata40")
    m = np.isin(y2, TAMBAHAN)
    X, y = np.concatenate([X, X2[m]]), np.concatenate([y, y2[m]])
    porsi, berkas = np.concatenate([porsi, porsi2[m]]), np.concatenate([berkas, berkas2[m]])
    sumber = np.array(["wl"] * len(o) + ["40"] * int(m.sum()))
    M = latih(X, np.array([id_kata(k) for k in y]))
    F, daftar = X.reshape(len(X), -1), []
    tugas = {}
    for k in list(dict.fromkeys(WL + TAMBAHAN)):
        if (y == k).sum() < 5:
            print("terlalu sedikit contoh:", k); continue
        tugas[k] = pilih_acuan(X, y, porsi, k)
    semua = [("bisindo_kata" if sumber[i] == "wl" else "bisindo_kata40", str(berkas[i])) for v, _ in tugas.values() for i in v]
    with ProcessPoolExecutor(4) as p:
        V = dict(zip([b for _, b in semua], p.map(bingkai_video, semua)))
    for k, (calon, dua) in tugas.items():
        C = [(r, i) for i in calon if (r := peragaan(*V[str(berkas[i])], dua))]
        if not C:
            print("peragaan gagal:", k); continue
        (kunci, lama, mutu), i = max(C, key=lambda c: c[0][2])
        if mutu < 0.6:
            print(f"  mutu pelacakan rendah: {k} {mutu:.0%}")
        n = np.flatnonzero(y == k)
        d = np.sqrt(((F[n] - F[i]) ** 2).mean(-1))
        daftar.append({"id": id_kata(k), "teks": k[0] + k[1:].lower(), "sumber": str(sumber[i]), "dua": dua, "lama": round(float(lama), 2),
                       "batas": 0.8 if menempel(X[n]).mean() > 0.5 else round(float(np.clip(np.quantile(d, 0.95) * 1.2, 0.5, 0.6)), 3), "rata": b64(F[i]), "kunci": kunci})
    j = os.path.join(AKAR, "data", "kata.json")
    U = json.load(open(os.path.join(AKAR, "data", "uji.json")))
    json.dump({"daftar": daftar, "uji": {k: v for k, v in U.items() if k.startswith("kata /")}, "model": simpan_model(M)}, open(j, "w"), separators=(",", ":"))
    print("kata.json", len(daftar), "kata", round(os.path.getsize(j) / 1e6, 2), "MB")
    uj = {"X": [b64(x) for x in F[::9]], "y": [id_kata(k) for k in y[::9]], "langsung": {"X": [], "y": []}}
    for k, (calon, _) in tugas.items():               # video yang sama, tetapi dilacak seperti di aplikasi (mode video)
        for i in calon:
            r = langsung(*V[str(berkas[i])])
            if r is not None:
                uj["langsung"]["X"].append(b64(r[0])); uj["langsung"]["y"].append(id_kata(k))
    json.dump(uj, open(os.path.join(MENTAH, "olah", "uji_kata.json"), "w"))


if __name__ == "__main__":
    main()
