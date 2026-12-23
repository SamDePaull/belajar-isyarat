# Belajar Isyarat

Aplikasi web untuk belajar abjad, angka, dan kata **BISINDO** dan **SIBI**. Isyarat diperagakan tangan 3D dari gerakan pemeraga asli, lalu ditirukan di depan kamera.

- **Kamus**: huruf, angka, dan kata dalam 3D yang bisa diputar, dengan BISINDO dan SIBI berdampingan.
- **Latihan**: kamera menilai isyaratmu dan menunjukkan jari mana yang belum pas. Tangan kiri atau kanan sama-sama bisa.
- **Eja**: ketik nama atau kata, lihat ejaannya, lalu tirukan huruf demi huruf.
- **Kuis**: sepuluh soal, dan isyarat yang belum dikuasai muncul lebih dulu.

Gambar kamera diolah di perangkat sendiri dan tidak dikirim ke mana pun.

## Menjalankan

```
python3 jalan.py
```

Browser terbuka di http://localhost:8790/. Perlu internet, karena three.js, MediaPipe, dan huruf tulisannya diambil dari CDN.

## Batasan

- Isi pelajaran diambil dari dataset publik dan **belum diperiksa oleh penutur Tuli atau pengajar resmi**.
- Isyarat kata BISINDO berbeda antar daerah. 32 kata berasal dari ragam Banten, dan ragam 16 kata lainnya tidak disebutkan pembuatnya.
- Kata SIBI baru berupa pose diam, karena video kata SIBI yang terbuka belum ada.
- Mimik wajah dan tata bahasa belum diajarkan.

## Ketepatan penilaian

Angka utamanya diukur pada foto atau orang yang **tidak ikut dilatihkan**.

| Isyarat | Diuji pada | Tepat |
|---|---|---|
| Huruf BISINDO | kumpulan foto lain | 95,7% (arah sebaliknya 78,7%) |
| Huruf SIBI, tanpa J dan Z | tiga sumber lain | 77,9% sampai 89,2% |
| Angka | tiga orang baru | 98,2% |
| Kata SIBI (pose diam) | bagian uji dataset yang sama | 99,2% |
| 32 kata BISINDO dari WL-BISINDO | pemeraga baru, bergiliran 5 orang | 89,2% (terendah 76,6%) |

16 kata BISINDO lainnya (Halo, Apa kabar, Baik, Selamat pagi, dan seterusnya) hanya punya satu pemeraga, jadi ketepatannya pada orang lain belum terukur.
Isyaratnya belum diperiksa oleh penutur Tuli atau guru bahasa isyarat.

## Struktur

| Folder | Isi |
|---|---|
| `js/` | aplikasi: `kenal.js` (isyarat diam), `kata.js` (isyarat bergerak), `tangan3d.js`, `sosok.js`, `hal/` (halaman) |
| `data/` | model kecil dan titik tangan acuan, hasil olahan `alat/` |
| `alat/` | skrip Python untuk mengunduh dataset, mengambil titik tangan, dan melatih model |
| `model/` | model MediaPipe untuk tangan dan tubuh |
| `uji/` | uji penilai |

## Melatih ulang

Aplikasinya bisa dipakai tanpa langkah ini. Dataset mentahnya sekitar 5,5 GB dan tidak disimpan di repo.

```
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python mediapipe opencv-python-headless scikit-learn numpy
python3 alat/unduh.py                   # unduh dataset
.venv/bin/python alat/ekstrak.py        # foto dan video menjadi titik tangan, zip foto dihapus
.venv/bin/python alat/latih.py uji      # uji lintas-dataset
.venv/bin/python alat/latih.py          # huruf, angka, kata diam
.venv/bin/python alat/kata.py           # kata bergerak
.venv/bin/python alat/ekspor_uji.py && node uji/penilai.mjs && node uji/kata.mjs
.venv/bin/python alat/kata.py hapus     # hapus zip video (2,9 GB) kalau hasilnya sudah bagus
```

Rumus fitur ditulis dua kali dan harus tetap sama: `alat/fitur.py` dengan `js/kenal.js`, dan `alat/kata.py` dengan `js/kata.js`.

## Sumber data

| Dataset | Dipakai untuk | Lisensi |
|---|---|---|
| [WL-BISINDO](https://www.kaggle.com/datasets/glennleonali/wl-bisindo), Kindy, Leonali, Lucky (BINUS), [makalah](https://doi.org/10.1016/j.procs.2025.08.277) | 32 kata BISINDO | CC BY-NC 4.0 |
| [BISINDO 40 Kata](https://www.kaggle.com/datasets/anggiyohanespardede/bisindo-40-kata-mp4) | 16 kata BISINDO | MIT |
| [BISINDO Alphabets](https://www.kaggle.com/datasets/achmadnoer/alfabet-bisindo) | huruf BISINDO | CC0 |
| [BISINDO Hand Landmarks](https://www.kaggle.com/datasets/suryaadji/bisindo-alphabet-mediapipe-hand-landmarks) | huruf dan angka BISINDO | CC BY 4.0 |
| [Bahasa Isyarat Statis](https://www.kaggle.com/datasets/muhammadrizkiramadan/dataset-bahasa-isyarat-statis-bisindo) | angka BISINDO saja | MIT |
| [Dataset SIBI](https://www.kaggle.com/datasets/anissatrilahitani/dataset-sistem-isyarat-bahasa-indonesia-sibi) | huruf dan angka SIBI | MIT |
| [Hand Gesture Dataset](https://www.kaggle.com/datasets/merdinabrori/hand-gesture-dataset) | huruf SIBI | CC0 |
| [Dataset SIBI](https://www.kaggle.com/datasets/zakiahmadbasyary/dataset-sibi) | huruf dan kata SIBI | CC BY-SA 4.0 |

Data dari foto dan video sudah diubah menjadi titik tangan. **Karena WL-BISINDO berlisensi non-komersial, aplikasi ini tidak boleh dipakai untuk tujuan komersial.**

## Lisensi

- **Kode:** [MIT](LICENSE).
- **Data dan model hasil latihan di `data/`:** mengikuti lisensi datasetnya, lihat [data/LICENSE.md](data/LICENSE.md). `kata.json` hanya untuk pemakaian non-komersial.
- **Model MediaPipe di `model/`:** milik Google, Apache 2.0.

Kodenya boleh dipakai ulang untuk apa saja, tetapi aplikasi utuh beserta datanya tidak boleh dipakai untuk tujuan komersial.
