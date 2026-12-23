import { el, panggung } from './alat.js';
import { butir, catatan, daftar, KELOMPOK, NAMA, paham } from '../materi.js';
import { gambarKecil } from '../peraga.js';

export function kamus(isi, { sistem, jalur }) {
  const kelompok = KELOMPOK[jalur[0]] ? jalur[0] : 'huruf', L = daftar(sistem, kelompok), lain = sistem === 'sibi' ? 'bisindo' : 'sibi';
  let kini = L.find(b => b.id === jalur[1]) || L[0], bandingkan = false, S = [];
  const tempat = el('div'), judul = el('h2'), info = el('ul'), latih = el('a', { kelas: 'tombol utama' }, 'Latih dengan kamera');
  const tb = el('button', { kelas: 'tombol', type: 'button', 'aria-pressed': 'false', onclick: () => { bandingkan = !bandingkan; tb.setAttribute('aria-pressed', bandingkan); susun(); tunjuk(kini); } });
  const pasangan = b => kelompok === 'kata' ? null : butir(lain, kelompok, b.id);
  const susun = () => { S.forEach(p => p.buang()); S = bandingkan ? [panggung(sistem, { cap: NAMA[sistem], sudut: false }), panggung(lain, { cap: NAMA[lain], sudut: false })] : [panggung(sistem)]; tempat.className = bandingkan ? 'banding' : ''; tempat.replaceChildren(...S.map(p => p.kotak)); tb.textContent = bandingkan ? `Hanya ${NAMA[sistem]}` : `Bandingkan dengan ${NAMA[lain]}`; };
  const ubin = L.map(b => el('button', { kelas: 'ubin', type: 'button', onclick: () => { tunjuk(b); history.replaceState(null, '', `#/kamus/${kelompok}/${encodeURIComponent(b.id)}`); if (innerWidth <= 860) tempat.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, b.teks, paham(b) && el('span', { kelas: 'tanda', role: 'img', 'aria-label': 'dikuasai' })));
  const tunjuk = b => {
    kini = b; ubin.forEach((u, i) => u.setAttribute('aria-pressed', L[i] === b)); judul.textContent = b.teks; const p = pasangan(b); tb.hidden = !p && !bandingkan;
    S[0].menuju(b); if (S[1] && p) S[1].menuju(p); if (S[1]) S[1].kotak.style.visibility = p ? '' : 'hidden';
    info.replaceChildren(...catatan(b).map(t => el('li', {}, t))); latih.href = `#/latihan/${kelompok}/${encodeURIComponent(b.id)}`;
  };
  isi.append(el('div', { kelas: 'judul' }, el('h1', {}, `Kamus ${NAMA[sistem]}`), el('div', { kelas: 'tab', role: 'group', 'aria-label': 'Jenis isyarat' }, Object.entries(KELOMPOK).map(([k, n]) => el('button', { type: 'button', 'aria-pressed': String(k === kelompok), onclick: () => { location.hash = '#/kamus/' + k; } }, n)))),
    el('div', { kelas: 'kamus' }, el('div', { kelas: 'kisi' + (L[0].jenis === 'gerak' ? ' kata' : '') }, ubin), el('div', { kelas: 'rinci' }, tempat, el('div', { kelas: 'kepala' }, judul), info, el('div', { kelas: 'deret' }, latih, tb))));
  susun(); tunjuk(kini);
  // gambar kecil dibuat bertahap supaya halaman langsung bisa dipakai
  let i = 0, hidup = true; const isiUbin = () => { if (!hidup) return; for (let n = 0; n < 3 && i < L.length; n++, i++) if (L[i].acuan) ubin[i].prepend(gambarKecil(L[i].acuan, L[i].kunciAcuan, sistem)); if (i < L.length) requestAnimationFrame(isiUbin); }; if (L[0].acuan) isiUbin();
  return () => { hidup = false; S.forEach(p => p.buang()); };
}
