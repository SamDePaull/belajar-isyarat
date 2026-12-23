"""Mengunduh dataset mentah ke data-mentah/ (tidak ikut git).

    python3 alat/unduh.py              semua dataset
    python3 alat/unduh.py sibi_statis  satu dataset saja

Berkas yang sudah lengkap dilewati, jadi aman dijalankan ulang.
"""
import os, sys, time, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor

AKAR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data-mentah")

# nama: (jenis, alamat)
SUMBER = {
    "sibi_video":     ("manual", "44pbrbsnkh/3"),
    "sibi_kata":      ("manual", "rmmdntvpft/1"),
    "bisindo_video":  ("manual", "f33k9w86wr/1"),
    "sibi_statis":    ("kaggle", "anissatrilahitani/dataset-sistem-isyarat-bahasa-indonesia-sibi"),
    "sibi_banding":   ("kaggle", "merdinabrori/hand-gesture-dataset"),
    "sibi_kata_foto": ("kaggle", "zakiahmadbasyary/dataset-sibi"),
    "bisindo_kata40": ("kaggle", "anggiyohanespardede/bisindo-40-kata-mp4"),
    "bisindo_angka":  ("kaggle", "suryaadji/bisindo-alphabet-mediapipe-hand-landmarks"),
    "bisindo_huruf":  ("kaggle", "achmadnoer/alfabet-bisindo"),
    "bisindo_statis": ("kaggle", "muhammadrizkiramadan/dataset-bahasa-isyarat-statis-bisindo"),
    "bisindo_kata":   ("kaggle", "glennleonali/wl-bisindo"),
}


def buka(url, mulai=0):
    """mulai > 0: lanjutkan unduhan yang terputus dari bita ke-mulai."""
    kepala = {"User-Agent": "belajar-isyarat"}
    if mulai:
        kepala["Range"] = f"bytes={mulai}-"
    return urllib.request.urlopen(urllib.request.Request(url, headers=kepala), timeout=60)


def ambil(url, tujuan, ukuran=None):
    if os.path.exists(tujuan) and (ukuran is None or os.path.getsize(tujuan) == ukuran):
        return True
    os.makedirs(os.path.dirname(tujuan), exist_ok=True)
    for coba in range(4):
        try:
            sudah = os.path.getsize(tujuan + ".sebagian") if os.path.exists(tujuan + ".sebagian") else 0
            with buka(url, sudah) as r, open(tujuan + ".sebagian", "ab" if r.status == 206 else "wb") as f:
                while blok := r.read(1 << 20):
                    f.write(blok)
            if ukuran and os.path.getsize(tujuan + ".sebagian") != ukuran:
                raise OSError("ukuran tidak cocok")
            os.replace(tujuan + ".sebagian", tujuan)
            return True
        except Exception as e:
            galat = e
            time.sleep(1.5 * (coba + 1))
    print("  GAGAL", os.path.basename(tujuan), galat, flush=True)
    return False


def manual(nama, ident):
    """Mendeley memeriksa pengunjung di browser, jadi berkasnya diunduh sendiri oleh pengguna."""
    folder = os.path.join(AKAR, nama)
    if os.path.isdir(folder) and os.listdir(folder):
        print(nama, "sudah ada")
        return
    print(f"{nama}: buka https://data.mendeley.com/datasets/{ident} lalu klik Download All,\n"
          f"    simpan zip-nya sebagai data-mentah/{nama}/arsip.zip", flush=True)


def arsip(nama, url):
    t = os.path.join(AKAR, nama, "arsip.zip")
    ok = ambil(url, t)
    print(nama, "selesai" if ok and zipfile.is_zipfile(t) else "GAGAL",
          round(os.path.getsize(t) / 1e6) if ok else 0, "MB", flush=True)


def jalankan(nama):
    jenis, alamat = SUMBER[nama]
    try:
        if jenis == "manual":
            manual(nama, alamat)
        elif jenis == "kaggle":
            arsip(nama, "https://www.kaggle.com/api/v1/datasets/download/" + alamat)
        else:
            arsip(nama, alamat)
    except Exception as e:
        print(nama, "GAGAL", repr(e), flush=True)


if __name__ == "__main__":
    pilih = sys.argv[1:] or list(SUMBER)
    with ThreadPoolExecutor(4) as p:
        list(p.map(jalankan, pilih))
