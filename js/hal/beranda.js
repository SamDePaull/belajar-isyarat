import { el, panggung } from './alat.js';
import { butir, catatan, daftar, KELOMPOK, NAMA, paham, setelan } from '../materi.js';
import { Pengeja } from './eja.js';

export function beranda(isi, { sistem }) {
  const pita = el('div', { kelas: 'pita', 'aria-hidden': 'true' }), P = panggung(sistem, { bawah: pita, sudut: false });
  const isian = el('input', { kelas: 'isian', id: 'nama', maxlength: 24, autocomplete: 'off', placeholder: 'Ketik namamu', value: setelan.baca('nama', '') });
  const ejaan = new Pengeja(P, pita, sistem), mainkan = () => ejaan.mulai(isian.value.trim() || 'HALO', { ulang: true });
  isian.addEventListener('input', () => { setelan.tulis('nama', isian.value); mainkan(); });
  const tiru = () => { location.hash = `#/latihan?eja=${encodeURIComponent((isian.value.trim() || 'HALO').toUpperCase())}`; };
  isi.append(el('div', { kelas: 'sapa' },
    el('div', {}, el('h1', {}, 'Eja namamu dengan tangan'), el('p', { kelas: 'redup' }, `Ketik nama, lihat ejaannya dalam ${NAMA[sistem]}, lalu tirukan di depan kamera.`),
      el('form', { onsubmit: e => { e.preventDefault(); tiru(); } }, el('label', { for: 'nama' }, 'Nama'), isian, el('div', { kelas: 'deret' }, el('button', { kelas: 'tombol utama' }, 'Tirukan dengan kamera')))),
    P.kotak));

  isi.append(el('section', {}, el('h2', {}, `Pelajaran ${NAMA[sistem]}`), el('div', { kelas: 'maju' }, Object.entries(KELOMPOK).map(([k, nama]) => {
    const L = daftar(sistem, k), n = L.filter(paham).length;
    return el('a', { href: `#/kamus/${k}` }, nama, el('div', { kelas: 'batang', 'aria-hidden': 'true' }, el('i', { style: `width:${n / L.length * 100}%` })), el('small', {}, `${n} dari ${L.length} dikuasai`));
  }))));

  const A = panggung('bisindo', { cap: 'BISINDO', sudut: false }), B = panggung('sibi', { cap: 'SIBI', sudut: false }), ca = el('p', { kelas: 'redup' }), cb = el('p', { kelas: 'redup' });
  const abjad = el('div', { kelas: 'abjad', role: 'group', 'aria-label': 'Pilih huruf' }, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(h => el('button', { type: 'button', onclick: () => pilih(h) }, h)));
  const pilih = h => { for (const b of abjad.children) b.setAttribute('aria-pressed', b.textContent === h); const a = butir('bisindo', 'huruf', h), s = butir('sibi', 'huruf', h); A.menuju(a); B.menuju(s); ca.textContent = catatan(a).join(' '); cb.textContent = catatan(s).join(' '); };
  isi.append(el('section', {}, el('h2', {}, 'Dua sistem, bentuk yang berbeda'),
    el('p', { kelas: 'teks redup' }, 'BISINDO tumbuh dari komunitas Tuli dan dipakai sehari-hari. SIBI dibakukan pemerintah dan mengikuti susunan bahasa Indonesia, terutama di sekolah.'),
    abjad, el('div', { kelas: 'beda' }, el('div', {}, A.kotak, ca), el('div', {}, B.kotak, cb))));
  mainkan(); const lihat = new IntersectionObserver(([x]) => { if (x.isIntersecting) { lihat.disconnect(); pilih('B'); } }); lihat.observe(abjad);
  return () => { ejaan.henti(); lihat.disconnect(); P.buang(); A.buang(); B.buang(); };
}
