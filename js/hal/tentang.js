import { el } from './alat.js';
import { D, hapusKemajuan } from '../materi.js';

const SUMBER = [
  ['Kata BISINDO, ragam Banten', 'WL-BISINDO (Grace Oktaviani Kindy, Glenn Leonali, Henry Lucky, BINUS)', 'https://www.kaggle.com/datasets/glennleonali/wl-bisindo', 'CC BY-NC 4.0'],
  ['Kata BISINDO lain', 'BISINDO 40 Kata (anggiyohanespardede)', 'https://www.kaggle.com/datasets/anggiyohanespardede/bisindo-40-kata-mp4', 'MIT'],
  ['Huruf BISINDO', 'Bahasa Isyarat Indonesia Alphabets (achmadnoer)', 'https://www.kaggle.com/datasets/achmadnoer/alfabet-bisindo', 'CC0'],
  ['Huruf dan angka BISINDO', 'BISINDO Hand Landmarks (suryaadji)', 'https://www.kaggle.com/datasets/suryaadji/bisindo-alphabet-mediapipe-hand-landmarks', 'CC BY 4.0'],
  ['Angka BISINDO', 'Dataset Bahasa Isyarat Statis (muhammadrizkiramadan)', 'https://www.kaggle.com/datasets/muhammadrizkiramadan/dataset-bahasa-isyarat-statis-bisindo', 'MIT'],
  ['Huruf dan angka SIBI', 'Dataset SIBI (anissatrilahitani)', 'https://www.kaggle.com/datasets/anissatrilahitani/dataset-sistem-isyarat-bahasa-indonesia-sibi', 'MIT'],
  ['Huruf SIBI', 'Hand Gesture Dataset (merdinabrori)', 'https://www.kaggle.com/datasets/merdinabrori/hand-gesture-dataset', 'CC0'],
  ['Huruf dan kata SIBI', 'Dataset SIBI (zakiahmadbasyary)', 'https://www.kaggle.com/datasets/zakiahmadbasyary/dataset-sibi', 'CC BY-SA 4.0'],
];
export function tentang(isi) {
  const persen = k => Math.round((D.uji[k] || 0) * 100) + '%', tombol = el('button', { kelas: 'tombol', type: 'button', onclick: () => { if (confirm('Hapus semua kemajuan belajar di browser ini?')) { hapusKemajuan(); tombol.textContent = 'Kemajuan sudah dihapus'; tombol.disabled = true; } } }, 'Hapus kemajuan belajar');
  isi.append(el('div', { kelas: 'teks' }, el('h1', {}, 'Sumber data, privasi, dan batasan'),
    el('h2', {}, 'Belajar dari penuturnya'), el('p', {}, 'Aplikasi ini membantu menghafal bentuk isyarat. Mimik wajah, tata bahasa, dan ragam daerah lebih baik dipelajari langsung dari teman Tuli atau pengajar BISINDO.'), el('p', {}, 'Isi pelajaran ini belum diperiksa oleh penutur Tuli atau pengajar resmi. Kalau contoh di sini berbeda dengan yang diajarkan mereka, ikuti mereka.'),
    el('h2', {}, 'Privasi'), el('p', {}, 'Gambar kamera diolah di perangkatmu dan tidak direkam atau dikirim. Kemajuan belajar disimpan di browser ini saja.'), el('p', {}, tombol),
    el('h2', {}, 'Ketepatan penilaian kamera'), el('p', {}, 'Angka ini diukur pada foto atau video dari orang yang tidak ikut dipakai saat melatih. Di kameramu hasilnya bisa berbeda, tergantung cahaya dan jarak.'),
    el('ul', {}, el('li', {}, `Huruf BISINDO: ${persen('bisindo_huruf / foto')}`), el('li', {}, `Huruf SIBI: ${persen('sibi_huruf / sibi_kata_foto')} sampai ${persen('sibi_huruf / sibi_banding')}, tergantung sumber fotonya`), el('li', {}, `Angka: ${persen('angka / 3 orang baru')}`), D.uji['kata / orang baru'] && el('li', {}, `Kata BISINDO ragam Banten: ${persen('kata / orang baru')}`)),
    el('h2', {}, 'Yang belum ada'), el('ul', {}, el('li', {}, 'Kata SIBI baru berupa pose diam dari foto, tanpa gerakannya.'), el('li', {}, 'Angka 0 SIBI, dan angka 10 ke atas untuk kedua sistem.'), el('li', {}, 'J dan Z dalam SIBI: bentuk awalnya dari foto, gerakannya dijelaskan dengan teks.')),
    el('h2', {}, 'Sumber contoh isyarat'), el('p', {}, 'Tangan 3D digerakkan oleh titik tangan dari pemeraga di dataset berikut. Karena salah satunya berlisensi non-komersial, aplikasi ini tidak boleh dijual.'),
    el('div', { kelas: 'gulung' }, el('table', {}, el('tr', {}, ['Isi', 'Dataset', 'Lisensi'].map(t => el('th', {}, t))), SUMBER.map(([a, b, u, l]) => el('tr', {}, el('td', {}, a), el('td', {}, el('a', { href: u, target: '_blank', rel: 'noopener' }, b)), el('td', {}, l)))))));
}
