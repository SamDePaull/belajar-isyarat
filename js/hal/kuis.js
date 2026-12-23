import { el, panggung } from './alat.js';
import { acak, catat, daftar, KELOMPOK, NAMA, urutLatihan } from '../materi.js';
import { gambarKecil } from '../peraga.js';

const BANYAK = 10;
export function kuis(isi, { sistem, jalur }) {
  let P = null; const buang = () => { P?.buang(); P = null; };
  const mulai = kelompok => {
    const semua = daftar(sistem, kelompok), soal = acak(urutLatihan(semua).slice(0, Math.max(BANYAK, Math.ceil(semua.length * 0.6)))).slice(0, BANYAK), salah = []; let i = 0, benar = 0;
    const tanya = () => {
      buang(); if (i >= soal.length) return akhir();
      const b = soal[i], balik = b.jenis !== 'gerak' && i % 3 === 2;            // sesekali dibalik: huruf ditunjukkan, pilih isyaratnya
      const opsi = acak([b, ...acak(semua.filter(x => x !== b)).slice(0, 3)]), hasil = el('div', { kelas: 'hasil', 'aria-live': 'polite' });
      const T = opsi.map(o => el('button', { type: 'button', kelas: b.kelompok === 'kata' ? 'kata' : '', 'aria-label': balik ? `Pilihan ${opsi.indexOf(o) + 1}` : null, onclick: () => jawab(o) }, balik ? gambarKecil(o.acuan, o.kunciAcuan, sistem) : o.teks));
      const jawab = o => {
        const ok = o === b; if (ok) benar++; else salah.push(b); catat(b, ok); T.forEach((t, k) => { t.disabled = true; if (opsi[k] === b) t.classList.add('benar'); else if (opsi[k] === o) t.classList.add('salah'); });
        const lanjut = el('button', { kelas: 'tombol utama', type: 'button', style: 'margin-top:.7rem', onclick: () => { i++; tanya(); } }, i + 1 < soal.length ? 'Soal berikutnya' : 'Lihat hasil');
        hasil.append(el('p', {}, ok ? 'Benar.' : balik ? `Belum tepat. Isyarat ${b.teks} ditandai hijau.` : `Belum tepat. Ini ${b.teks}.`), lanjut); lanjut.focus();
      };
      let kiri; if (balik) kiri = el('div', { kelas: 'besar' + (b.teks.length > 2 ? ' panjang' : '') }, b.teks); else { P = panggung(sistem); kiri = P.kotak; }
      isi.replaceChildren(el('div', { kelas: 'judul' }, el('h1', {}, balik ? `Mana isyarat ${b.teks}?` : 'Isyarat apa ini?'), el('span', { kelas: 'redup' }, `Soal ${i + 1} dari ${soal.length}`)), el('div', { kelas: 'soal' }, kiri, el('div', {}, el('div', { kelas: 'pilih' }, T), hasil)));
      P?.tampil(b);
      if (P) P.kotak.querySelector('canvas').setAttribute('aria-label', 'Peragaan isyarat yang ditanyakan');
    };
    const akhir = () => isi.replaceChildren(el('div', { kelas: 'akhir' }, el('h1', {}, `${benar} dari ${soal.length} benar`),
      el('p', {}, salah.length ? `Yang perlu diulang: ${[...new Set(salah.map(b => b.teks))].join(', ')}. Isyarat ini akan lebih sering muncul.` : 'Semua benar. Coba tirukan isyaratnya di depan kamera.'),
      el('div', { kelas: 'deret' }, salah.length ? el('a', { kelas: 'tombol utama', href: `#/latihan/${kelompok}?daftar=${encodeURIComponent([...new Set(salah.map(b => b.id))].join(','))}` }, 'Latih yang salah') : el('a', { kelas: 'tombol utama', href: `#/latihan/${kelompok}` }, 'Latihan kamera'), el('button', { kelas: 'tombol', type: 'button', onclick: () => mulai(kelompok) }, 'Kuis lagi'), el('a', { kelas: 'tombol', href: '#/kuis' , onclick: () => pilihJenis() }, 'Ganti jenis'))));
    tanya();
  };
  const pilihJenis = () => { buang(); isi.replaceChildren(el('div', { kelas: 'akhir' }, el('h1', {}, `Kuis ${NAMA[sistem]}`), el('p', { kelas: 'redup' }, 'Sepuluh soal. Isyarat yang belum dikuasai muncul lebih dulu.'), el('div', { kelas: 'deret' }, Object.entries(KELOMPOK).map(([k, n]) => el('button', { kelas: 'tombol utama', type: 'button', onclick: () => mulai(k) }, n))))); };
  KELOMPOK[jalur[0]] ? mulai(jalur[0]) : pilihJenis(); return buang;
}
