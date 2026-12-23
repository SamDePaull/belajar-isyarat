"""Mengubah foto dan video dataset menjadi titik tangan (landmark) dengan MediaPipe.

    .venv/bin/python alat/ekstrak.py              semua dataset
    .venv/bin/python alat/ekstrak.py sibi_statis  satu dataset

Hasil: data-mentah/olah/<nama>.npz. Zip dibaca langsung, tidak dibongkar, dan zip foto dihapus setelah selesai
supaya tidak memakan penyimpanan (zip video dihapus dengan: alat/kata.py hapus). Tambahkan --simpan untuk menyimpannya.
Model tangan yang dipakai sama dengan yang dipakai di browser (model/hand_landmarker.task).
"""
import os, re, sys, tempfile, time, zipfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

os.environ.setdefault("GLOG_minloglevel", "3")
import cv2
import numpy as np

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MENTAH = os.path.join(AKAR, "data-mentah")
OLAH = os.path.join(MENTAH, "olah")
PEKERJA = 3                      # sisakan inti prosesor untuk pekerjaan lain
GAMBAR_VIDEO = 24                # jumlah gambar yang diambil dari tiap video

# nama: (jenis, pola kelas + kelompok pemeraga, batas contoh per kelas)
DATASET = {
    "bisindo_huruf":  ("foto", r"BISINDO/(?P<k>[A-Z])/(?P<o>[^/(]+) \(", 12),
    "bisindo_statis": ("foto", r"/(?P<k>[0-9])/(?P<o>P\d+)_", 160),
    "sibi_statis":    ("foto", r"(?P<o>train|valid|test)/(?P<k>[A-Z0-9])/", 170),
    "sibi_banding":   ("foto", r"Image/(?P<k>[A-Z])/(?P<o>)", 25),
    "sibi_kata_foto": ("foto", r"(?P<o>train|val|test)/images/(?P<k>[A-Za-z]+)[_ -]*\(?\d", 60),
    "bisindo_kata":   ("video", r"(?P<o>signer\d+)_label(?P<k>\d+)_", 50),
    "bisindo_kata40": ("video", r"raw_video/(?P<k>Halo|Apa Kabar|Baik|Selamat \w+|Kamu|Dia|Kita|Mereka|Minum|Tidur|Senang|Sedih|Marah)/(?P<o>)", 30),
}

_z = _tangan = _pose = None


def _siap(jalur, video):
    os.nice(15)                  # jangan mengganggu pekerjaan lain di laptop
    global _z, _tangan, _pose
    cv2.setNumThreads(1)
    from mediapipe.tasks.python import BaseOptions, vision
    _z = zipfile.ZipFile(jalur)
    m = lambda n: BaseOptions(model_asset_path=os.path.join(AKAR, "model", n))
    _tangan = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=m("hand_landmarker.task"), num_hands=2, min_hand_detection_confidence=0.35))
    if video:
        _pose = vision.PoseLandmarker.create_from_options(
            vision.PoseLandmarkerOptions(base_options=m("pose_landmarker_lite.task")))


def titik(bgr):
    """(2, 21, 6): x, y dalam satuan tinggi gambar, z, lalu x, y, z dunia. NaN kalau tangan tidak ada."""
    import mediapipe as mp
    rgb = np.ascontiguousarray(bgr[:, :, ::-1])
    citra = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    r = _tangan.detect(citra)
    asp = bgr.shape[1] / bgr.shape[0]
    out, sisi = np.full((2, 21, 6), np.nan, np.float32), np.zeros(2, np.float32)
    urut = sorted(range(len(r.hand_landmarks)), key=lambda i: r.hand_landmarks[i][0].x)
    for s, i in enumerate(urut):
        out[s] = [[a.x * asp, a.y, a.z * asp, b.x, b.y, b.z] for a, b in zip(r.hand_landmarks[i], r.hand_world_landmarks[i])]
        h = r.handedness[i][0]
        sisi[s] = h.score if h.category_name == "Right" else -h.score
    return out, sisi, citra


def foto(nama):
    im = cv2.imdecode(np.frombuffer(_z.read(nama), np.uint8), 1)
    if im is None:
        return None
    q = 480 / max(im.shape[:2])
    im = cv2.resize(im, None, fx=q, fy=q, interpolation=cv2.INTER_AREA if q < 1 else cv2.INTER_LINEAR)
    terbaik = None
    for tepi in (0, 0.25):       # foto yang terpotong rapat ke tangan butuh bingkai tambahan
        t = int(tepi * 480)
        b = cv2.copyMakeBorder(im, t, t, t, t, cv2.BORDER_REPLICATE) if t else im
        P, s, _ = titik(b)
        n = int((s != 0).sum())
        if terbaik is None or n > terbaik[0]:
            terbaik = (n, P, s)
        if n == 2:
            break
    return terbaik[1], terbaik[2]


def video(nama):
    with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
        f.write(_z.read(nama)); f.flush()
        c = cv2.VideoCapture(f.name)
        fps = c.get(cv2.CAP_PROP_FPS) or 30
        G = []
        while True:
            ok, im = c.read()
            if not ok:
                break
            q = 480 / max(im.shape[:2])
            G.append(cv2.resize(im, None, fx=q, fy=q, interpolation=cv2.INTER_AREA))
    if len(G) < 5:
        return None
    ids = np.linspace(0, len(G) - 1, GAMBAR_VIDEO).round().astype(int)
    T, S, B = [], [], []
    for n, i in enumerate(ids):
        P, s, citra = titik(G[i])
        T.append(P); S.append(s)
        if n % 8 == 4:           # tubuh hampir diam, cukup beberapa kali
            r = _pose.detect(citra)
            if r.pose_landmarks:
                asp = G[i].shape[1] / G[i].shape[0]
                B.append([[p.x * asp, p.y] for p in r.pose_landmarks[0][:25]])
    tubuh = np.median(B, axis=0).astype(np.float32) if B else np.full((25, 2), np.nan, np.float32)
    return np.stack(T), np.stack(S), tubuh, len(G) / fps


def _kerja(a):
    fn, k, o, nama = a
    try:
        r = (video if fn == "video" else foto)(nama)
    except Exception as e:
        print("  galat", nama, e, flush=True)
        r = None
    return k, o, nama, r


def olah(ds):
    jenis, pola, batas = DATASET[ds]
    jalur = os.path.join(MENTAH, ds, "arsip.zip")
    if not os.path.exists(jalur):
        return print(ds, "belum diunduh")
    grup = defaultdict(list)
    for n in zipfile.ZipFile(jalur).namelist():
        m = re.search(pola, n)
        if m and n.lower().endswith((".jpg", ".jpeg", ".png", ".mp4")):
            grup[m["k"], m["o"]].append(n)
    per = defaultdict(list)
    for (k, o) in grup:
        per[k].append(o)
    tugas = []
    for (k, o), L in sorted(grup.items()):
        n = max(1, round(batas / len(per[k])))
        L.sort()
        tugas += [(jenis, k, o, L[i]) for i in np.unique(np.linspace(0, len(L) - 1, min(n, len(L))).astype(int))]
    t = time.time()
    print(ds, len(per), "kelas,", len(tugas), "contoh", flush=True)
    with ProcessPoolExecutor(PEKERJA, initializer=_siap, initargs=(jalur, jenis == "video")) as p:
        H = []
        for i, h in enumerate(p.map(_kerja, tugas, chunksize=4), 1):
            if h[3] is not None:
                H.append(h)
            if i % 200 == 0:
                print(f"  {ds} {i}/{len(tugas)} ({time.time() - t:.0f} detik)", flush=True)
    os.makedirs(OLAH, exist_ok=True)
    isi = dict(kelas=np.array([h[0] for h in H]), orang=np.array([h[1] for h in H]), berkas=np.array([h[2] for h in H]),
               titik=np.stack([h[3][0] for h in H]), sisi=np.stack([h[3][1] for h in H]))
    if jenis == "video":
        isi |= dict(tubuh=np.stack([h[3][2] for h in H]), lama=np.array([h[3][3] for h in H], np.float32))
    np.savez_compressed(os.path.join(OLAH, ds + ".npz"), **isi)
    if jenis == "foto" and "--simpan" not in sys.argv:
        os.remove(jalur)
    print(ds, "selesai", len(H), f"{time.time() - t:.0f} detik", flush=True)


if __name__ == "__main__":
    for ds in [a for a in sys.argv[1:] if not a.startswith("--")] or DATASET:
        olah(ds)
