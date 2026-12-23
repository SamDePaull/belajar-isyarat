// Penentu halaman: alamat #/kamus, #/latihan, #/eja, #/kuis, #/tentang
import { muat, setelan } from './materi.js';
import { beranda } from './hal/beranda.js';
import { kamus } from './hal/kamus.js';
import { latihan } from './hal/latihan.js';
import { eja } from './hal/eja.js';
import { kuis } from './hal/kuis.js';
import { tentang } from './hal/tentang.js';

const HAL = { '': beranda, kamus, latihan, eja, kuis, tentang }, isi = document.getElementById('isi');
const JUDUL = { '': 'Belajar Isyarat', kamus: 'Kamus', latihan: 'Latihan kamera', eja: 'Eja kata', kuis: 'Kuis', tentang: 'Sumber dan privasi' };
let bersih = null, pertama = true;

export const sistem = () => document.body.dataset.sistem;
function aturSistem(s) {
  document.body.dataset.sistem = s; setelan.tulis('sistem', s);
  for (const b of document.querySelectorAll('.sakelar button')) b.setAttribute('aria-pressed', b.dataset.sistem === s);
}
function buka() {
  const [jalur, tanya] = location.hash.replace(/^#\/?/, '').split('?'), [nama, ...sisa] = jalur.split('/').map(decodeURIComponent);
  const kunci = HAL[nama] ? nama : ''; bersih?.(); bersih = null; isi.replaceChildren();
  for (const a of document.querySelectorAll('nav a')) a.getAttribute('href') === '#/' + kunci ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.title = kunci ? JUDUL[kunci] + ' | Belajar Isyarat' : JUDUL[''];
  bersih = HAL[kunci](isi, { sistem: sistem(), jalur: sisa, tanya: new URLSearchParams(tanya) }) || null;
  if (!pertama) { scrollTo(0, 0); isi.focus({ preventScroll: true }); } pertama = false;
}

aturSistem(setelan.baca('sistem', 'bisindo') === 'sibi' ? 'sibi' : 'bisindo');
document.querySelector('.sakelar').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.sistem !== sistem()) { aturSistem(b.dataset.sistem); buka(); } });
document.querySelector('.lompat').addEventListener('click', e => { e.preventDefault(); isi.focus(); });
muat().then(() => { addEventListener('hashchange', buka); buka(); document.body.dataset.siap = '1'; }, e => {
  console.error(e); isi.innerHTML = '<div class="akhir"><h1>Pelajaran gagal dimuat</h1><p>Periksa koneksi internet, lalu coba lagi.</p><button class="tombol utama">Muat ulang</button></div>';
  isi.querySelector('button').onclick = () => location.reload();
});
