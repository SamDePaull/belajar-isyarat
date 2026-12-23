"""Melatih pengenal huruf, angka, dan kata diam, lalu memilih contoh acuan untuk tangan 3D.

    .venv/bin/python alat/latih.py         latih dan simpan ke data/
    .venv/bin/python alat/latih.py uji     uji lintas-dataset saja (dilatih di satu sumber, diuji di sumber lain)
"""
import base64, json, os, sys, warnings
for _v in ("VECLIB_MAXIMUM_THREADS", "OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ.setdefault(_v, "1")          # satu utas per proses, supaya laptop tetap ringan
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from sklearn.neural_network import MLPClassifier
from fitur import PANJANG, cermin, fitur, goyang, ukuran, urutkan
from data import AKAR, DUA_BISINDO, DUA_SIBI, olahan, saring, titik_csv

warnings.filterwarnings("ignore")
GERAK_SIBI = {"J", "Z"}          # huruf bergerak: bentuk diamnya sama dengan I dan telunjuk


# Acuan yang dipilih dengan mata, karena contoh paling tengahnya salah terbaca oleh pelacak: (dataset, nomor contoh)
PILIH = {"bisindo:0": ("bisindo_statis", 20), "bisindo:O": ("bisindo_huruf", 178), "bisindo:V": ("bisindo_huruf", 261),
         "bisindo:Y": ("bisindo_huruf", 297), "sibi:O": ("sibi_banding", 292)}


def jadi_acuan(P, S):
    """Satu contoh (2, 21, 6) -> acuan untuk aplikasi, tangan diurutkan dari kiri gambar."""
    ada = sorted((h for h in range(2) if not np.isnan(P[h, 0, 0])), key=lambda h: P[h, 0, 0])
    return {"tangan": [{"sisi": "kanan" if S[h] > 0 else "kiri", "yakin": round(float(abs(S[h])), 2),
                        "dunia": np.round(P[h, :, 3:], 4).tolist(), "gambar": np.round(P[h, :, :3], 4).tolist()} for h in ada]}


def kunci_pilihan(ac):
    for nama, (ds, i) in PILIH.items():
        d = olahan(ds)
        assert str(d["kelas"][i]).upper() == nama.split(":")[1], nama
        ac[nama] = jadi_acuan(d["titik"][i], d["sisi"][i])


def muat():
    """nama model -> {sumber: (titik xyz, label, titik dunia, sisi tangan)}"""
    def ambil(nama, dua, pilih):
        d = olahan(nama)
        y = np.char.upper(d["kelas"].astype(str))
        P = d["titik"].copy()
        x = np.where(np.isnan(P[:, :, 0, 0]), np.inf, P[:, :, 0, 0])
        t = x[:, 0] > x[:, 1]
        P[t], s = P[t][:, ::-1], d["sisi"].copy()
        s[t] = s[t][:, ::-1]
        m = pilih(y) & saring(P, y, dua)
        return P[m][..., :3], y[m], P[m][..., 3:], s[m], d["orang"][m]

    huruf = lambda y: (np.char.str_len(y) == 1) & np.char.isalpha(y)
    angka = np.char.isdigit
    diam = lambda y: huruf(y) & ~np.isin(y, list(GERAK_SIBI))
    D = {"bisindo_huruf": {"foto": ambil("bisindo_huruf", DUA_BISINDO, huruf)},
         "sibi_huruf": {n: ambil(n, DUA_SIBI, diam) for n in ("sibi_statis", "sibi_banding", "sibi_kata_foto")},
         "angka": {"bisindo": ambil("bisindo_statis", DUA_BISINDO, angka), "sibi": ambil("sibi_statis", set(), angka)},
         "sibi_kata": {"foto": ambil("sibi_kata_foto", DUA_SIBI, lambda y: np.char.str_len(y) > 1)}}
    for j, n in (("Alphabet/landmarks_train.csv", "bisindo_huruf"), ("Numbers/Static/landmarks_numbers_train.csv", "angka")):
        P, y = titik_csv(j)
        P = urutkan(P)
        m = saring(P, y, DUA_BISINDO) & (np.char.str_len(y) == 1)
        D[n]["titik"] = (P[m], y[m], None, None, None)
    return D


def latih(P, y, benih=0, k=4, lapis=(96, 48)):
    r = np.random.default_rng(benih)
    # tiap kelas dibuat seimbang supaya huruf yang contohnya sedikit tidak kalah
    n = int(np.median(np.unique(y, return_counts=True)[1]))
    ids = np.concatenate([r.choice(np.flatnonzero(y == c), n, replace=(y == c).sum() < n) for c in np.unique(y)])
    P, y = P[ids], y[ids]
    X = [P, cermin(P)] + [goyang(P if i % 2 else cermin(P), r) for i in range(k)]
    return MLPClassifier(lapis, alpha=2e-3, max_iter=35, random_state=benih, learning_rate_init=2e-3).fit(
        fitur(np.concatenate(X)), np.tile(y, k + 2))


def nilai(m, P, y):
    p = m.predict(fitur(P))
    salah = {}
    for a, b in zip(y, p):
        if a != b:
            salah[f"{a}>{b}"] = salah.get(f"{a}>{b}", 0) + 1
    return round(float((p == y).mean()), 3), sorted(salah.items(), key=lambda t: -t[1])[:8]


def satu_uji(a):
    judul, latihan, ujian = a
    P = np.concatenate([x[0] for x in latihan]); y = np.concatenate([x[1] for x in latihan])
    return judul, len(ujian[1]), *nilai(latih(P, y), ujian[0], ujian[1])


def uji(D):
    T = []
    for n, S in D.items():
        if n == "sibi_kata":     # hanya satu sumber: bagi menurut bagian train/val/test dari pembuatnya
            P, y, _, _, o = S["foto"]
            T.append((n + " / bagian uji", [(P[o == "train"], y[o == "train"])], (P[o != "train"], y[o != "train"])))
            continue
        for t in S:
            T.append((f"{n} / {t}", [S[k][:2] for k in S if k != t], S[t][:2]))
    P, y, _, _, o = D["angka"]["bisindo"]
    baru = np.isin(o, ["P2", "P5", "P9"])
    T.append(("angka / 3 orang baru", [(P[~baru], y[~baru]), D["angka"]["sibi"][:2], D["angka"]["titik"][:2]], (P[baru], y[baru])))
    with ProcessPoolExecutor(3) as p:
        H = list(p.map(satu_uji, T))
    for h in H:
        print(f"{h[0]:32s} {h[1]:5d} contoh  {h[2]:.1%}  {h[3]}", flush=True)
    return {h[0]: h[2] for h in H}


def b64(a):
    return base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()


def simpan_model(m):
    return {"kelas": list(map(str, m.classes_)), "lapis": [
        {"n": W.shape[0], "w": b64(W.T), "b": b64(b)} for W, b in zip(m.coefs_, m.intercepts_)]}


def acuan(P, y, W, S, model, k):
    """Contoh paling tengah dari satu kelas: jadi peraga 3D sekaligus pembanding jari."""
    ids = np.flatnonzero(y == k)
    F = fitur(P[ids])
    p = model.predict_proba(F)[:, list(model.classes_).index(k)] if k in model.classes_ else np.ones(len(ids))
    baik = p > 0.8 if (p > 0.8).sum() >= 3 else p >= np.median(p)
    ids, F = ids[baik], F[baik]
    d = ((F[:, None] - F[None]) ** 2).sum(-1) ** 0.5
    i = np.median(d, 1).argmin()
    return jadi_acuan(np.concatenate([P[ids[i]], W[ids[i]]], -1), S[ids[i]])


def main():
    D = muat()
    print({n: {k: len(v[1]) for k, v in S.items()} for n, S in D.items()}, flush=True)
    berkas_uji = os.path.join(AKAR, "data", "uji.json")
    if sys.argv[1:] == ["uji"]:
        return json.dump(uji(D), open(berkas_uji, "w"), indent=1)
    H = json.load(open(berkas_uji)) if os.path.exists(berkas_uji) else {}
    model, ac = {}, {}
    for n, S in D.items():
        P = np.concatenate([x[0] for x in S.values()]); y = np.concatenate([x[1] for x in S.values()])
        m = latih(P, y, k=6)
        model[n] = simpan_model(m)
        punya = {k: v for k, v in S.items() if v[2] is not None}
        for sumber, (P1, y1, W1, S1, _) in punya.items():
            for k in np.unique(y1):
                nama = {"angka": f"{sumber}:{k}", "bisindo_huruf": f"bisindo:{k}"}.get(n, f"sibi:{k}")
                if nama in ac and sumber != "sibi_banding":
                    continue     # acuan huruf SIBI diutamakan dari foto yang tidak diputar-putar
                ac[nama] = acuan(P1, y1, W1, S1, m, k)
        print("model", n, len(m.classes_), "kelas", flush=True)
    # J dan Z SIBI: bentuk awalnya saja, gerakannya ditangani di aplikasi
    d = olahan("sibi_banding")
    y = np.char.upper(d["kelas"].astype(str)); P = d["titik"]
    for k in GERAK_SIBI:
        i = np.flatnonzero((y == k) & ((~np.isnan(P[:, :, 0, 0])).sum(1) == 1))
        ac["sibi:" + k] = acuan(P[i][..., :3], y[i], P[i][..., 3:], d["sisi"][i], type("M", (), {"classes_": []}), k)
    kunci_pilihan(ac)
    json.dump({"panjang": PANJANG, "uji": H, "model": model}, open(os.path.join(AKAR, "data", "model.json"), "w"))
    json.dump(ac, open(os.path.join(AKAR, "data", "acuan.json"), "w"), separators=(",", ":"))
    print("acuan", len(ac), [round(os.path.getsize(os.path.join(AKAR, "data", f)) / 1e3) for f in ("model.json", "acuan.json")], "KB")


if __name__ == "__main__":
    main()
