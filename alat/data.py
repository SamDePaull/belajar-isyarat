"""Memuat hasil ekstraksi untuk huruf, angka, dan kata diam."""
import csv, io, os, zipfile
import numpy as np
from fitur import urutkan

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MENTAH = os.path.join(AKAR, "data-mentah")

# banyak tangan yang dipakai tiap isyarat, dibaca dari foto dataset
DUA_BISINDO = set("ABDFGHKMNPQSTWXY") | {"0"}
DUA_SIBI = {"KASIH", "RUMAH", "TIDUR", "TOLONG", "NAMA"}


def olahan(nama):
    d = np.load(os.path.join(MENTAH, "olah", nama + ".npz"))
    return {k: d[k] for k in d.files}


def titik_csv(jalur, aspek=4 / 3):
    """Dataset yang hanya berisi titik tangan (suryaadji, CC BY 4.0)."""
    z = zipfile.ZipFile(os.path.join(MENTAH, "bisindo_angka", "arsip.zip"))
    r = list(csv.reader(io.TextIOWrapper(z.open(jalur))))[1:]
    X = np.array([x[:126] for x in r], np.float32).reshape(-1, 2, 21, 3)
    X[np.abs(X).sum((2, 3)) < 1e-6] = np.nan
    X[..., 0] *= aspek
    X[..., 2] *= aspek
    y = np.array([chr(65 + int(x[126])) if "Alphabet" in jalur else str(int(float(x[126]))) for x in r])
    return X, y


def saring(P, y, dua):
    """Buang contoh yang jumlah tangannya tidak terbaca benar."""
    n = (~np.isnan(P[:, :, 0, 0])).sum(1)
    m = n == np.array([2 if k in dua else 1 for k in y])
    return m
