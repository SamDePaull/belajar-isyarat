"""Titik tangan -> angka masukan model. Rumus yang sama persis ada di js/kenal.js; ubah keduanya bersamaan.

Masukan: P (N, 2, 21, 3) = x, y, z dalam satuan tinggi gambar kamera (belum dicermin), NaN kalau tangan tidak ada.
Slot 0 = tangan yang pergelangannya lebih kiri di gambar.
"""
import numpy as np

KUNCI = [0, 4, 8, 12, 16, 20]
PANJANG = 2 * 60 + 24 + 1


def ukuran(H):
    """Ukuran tangan: jarak rata-rata (rms) 21 titik ke titik tengahnya."""
    return np.sqrt(((H - H.mean(-2, keepdims=True)) ** 2).sum(-1).mean(-1)) + 1e-6


def fitur(P):
    N = len(P)
    F = np.zeros((N, PANJANG), np.float32)
    ada = ~np.isnan(P[:, :, 0, 0])
    Q = np.nan_to_num(P)
    s = ukuran(Q)
    for i in range(2):
        q = (Q[:, i, 1:] - Q[:, i, :1]) / s[:, i, None, None]
        F[:, i * 60:(i + 1) * 60] = q.reshape(N, 60) * ada[:, i, None]
    dua = ada.all(1)
    tengah = Q[..., :2].mean((1, 2))[:, None, None]
    hub = (Q[:, :, KUNCI, :2] - tengah) / s.mean(1)[:, None, None, None]
    F[:, 120:144] = hub.reshape(N, 24) * dua[:, None]
    F[:, 144] = dua
    return F


def urutkan(P):
    """Satu tangan selalu di slot 0; dua tangan diurutkan menurut x pergelangan."""
    P = P.copy()
    x = np.where(np.isnan(P[:, :, 0, 0]), np.inf, P[:, :, 0, 0])
    tukar = x[:, 0] > x[:, 1]
    P[tukar] = P[tukar][:, ::-1]
    return P


def cermin(P):
    P = P.copy()
    P[..., 0] *= -1
    return urutkan(P)


def goyang(P, rng, putar=0.22, derau=0.012):
    """Variasi buatan: sudut kamera sedikit berbeda dan titik yang bergetar."""
    a = rng.normal(0, putar, (len(P), 3))
    c, s = np.cos(a), np.sin(a)
    o, z = np.ones(len(P)), np.zeros(len(P))
    X = np.stack([o, z, z, z, c[:, 0], -s[:, 0], z, s[:, 0], c[:, 0]], 1).reshape(-1, 3, 3)
    Y = np.stack([c[:, 1], z, s[:, 1], z, o, z, -s[:, 1], z, c[:, 1]], 1).reshape(-1, 3, 3)
    Z = np.stack([c[:, 2], -s[:, 2], z, s[:, 2], c[:, 2], z, z, z, o], 1).reshape(-1, 3, 3)
    R = (X @ Y @ Z).astype(np.float32)
    t = np.nanmean(P, (1, 2), keepdims=True)
    Q = np.einsum("nij,nhkj->nhki", R, P - t)
    u = np.nan_to_num(ukuran(Q), nan=0.1)[:, :, None, None]
    return urutkan((Q + rng.normal(0, derau, Q.shape) * u * [1, 1, 1.6]).astype(np.float32))
