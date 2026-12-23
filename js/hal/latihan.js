import { el, panggung } from './alat.js';
import { banding, fitur, JejakHuruf, putuskan, urutkan } from '../kenal.js';
import { butir, catat, daftar, KELOMPOK, NAMA, urutLatihan } from '../materi.js';
import { Perekam } from '../kata.js';
import { Pelacak } from '../pelacak.js';

const TAHAN = 0.7, SAMBUNG = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
const GAGAL = {
  ditolak: ['Izin kamera belum diberikan', 'Buka pengaturan situs di browser, izinkan kamera, lalu coba lagi.'],
  'tidak-ada': ['Kamera tidak ditemukan', 'Sambungkan kamera, atau buka halaman ini di HP yang punya kamera depan.'],
  dipakai: ['Kamera tidak bisa dibuka', 'Tutup aplikasi lain yang sedang memakai kamera, lalu coba lagi.'],
  model: ['Pengenal tangan gagal dimuat', 'Periksa koneksi internet, lalu coba lagi.'],
};
export const pelacak = new Pelacak();              // satu untuk seluruh aplikasi, jadi modelnya cukup dimuat sekali

export function latihan(isi, { sistem, jalur, tanya }) {
  const ejaan = tanya.get('eja');
  let kelompok = KELOMPOK[jalur[0]] ? jalur[0] : 'huruf', L, pertamaId = jalur[1];
  if (ejaan) L = [...ejaan].map(c => butir(sistem, /[0-9]/.test(c) ? 'angka' : 'huruf', c)).filter(Boolean);
  else if (tanya.get('daftar')) L = tanya.get('daftar').split(',').map(i => butir(sistem, kelompok, i)).filter(Boolean);
  else { L = urutLatihan(daftar(sistem, kelompok)); const p = L.findIndex(b => b.id === pertamaId); if (p > 0) L.unshift(...L.splice(p, 1)); L = L.slice(0, 10); }
  if (!L.length) L = daftar(sistem, 'huruf').slice(0, 10);
  let i = 0, kini, hidup = true, nyala = false, tahan = 0, tLalu = 0, jejak = null, jeda = 0, meleset = false, rekam = null;

  const video = el('video', { playsinline: true, muted: true }), lapis = el('canvas', { 'aria-hidden': 'true' }), pesan = el('div', { kelas: 'pesan' }), hitung = el('div', { kelas: 'hitung', 'aria-live': 'assertive' });
  const kamera = el('div', { kelas: 'kamera' }, video, lapis, hitung, pesan), P = panggung(sistem, { cap: 'Contoh' });
  const target = el('p', { kelas: 'target' }), ket = el('p', { kelas: 'redup' }), umpan = el('div', { kelas: 'umpan' }), kata = el('p', { 'aria-live': 'polite' }), jari = el('div', { kelas: 'jari', role: 'img' }); umpan.append(kata, jari);
  const urut = el('div', { kelas: 'urut', 'aria-label': 'Urutan latihan' }, L.map(b => el('span', {}, b.teks)));
  const lewati = el('button', { kelas: 'tombol', type: 'button', onclick: () => { catat(kini, false); maju(); } }, 'Lewati'), ulangi = el('button', { kelas: 'tombol utama', type: 'button', hidden: true, onclick: () => mulaiRekam() }, 'Rekam isyarat');
  const tab = ejaan ? null : el('div', { kelas: 'tab', role: 'group', 'aria-label': 'Jenis isyarat' }, Object.entries(KELOMPOK).map(([k, n]) => el('button', { type: 'button', 'aria-pressed': String(k === kelompok), onclick: () => { location.hash = '#/latihan/' + k; } }, n)));
  isi.append(el('div', { kelas: 'judul' }, el('h1', {}, ejaan ? `Eja ${ejaan} dalam ${NAMA[sistem]}` : `Latihan ${NAMA[sistem]}`), tab),
    el('div', { kelas: 'latih' }, el('div', {}, kamera, umpan), el('div', { kelas: 'samping' }, P.kotak, el('div', {}, target, ket, el('div', { kelas: 'deret', style: 'margin-top:.9rem' }, ulangi, lewati)))), urut);

  const ucap = (t, benar = false) => { if (kata.textContent !== t) kata.textContent = t; umpan.classList.toggle('benar', benar); };
  const gambarJari = h => {
    jari.replaceChildren(...(h?.tangan || []).map(t => el('div', {}, t.jari.map(j => el('i', { kelas: j.cocok > 0.55 ? 'ya' : 'tidak' }))))); if (h?.tangan?.length === 2 && h.cermin === false) { /* urutan gambar = urutan di layar cermin */ jari.prepend(jari.lastChild); }
    jari.setAttribute('aria-label', h?.tangan ? `${h.tangan.flatMap(t => t.jari).filter(j => j.cocok > 0.55).length} jari sudah pas` : 'Belum ada tangan');
  };
  function pasang() {
    kini = L[i]; tahan = 0; meleset = false; jejak = kini.jenis === 'jejak' ? new JejakHuruf(kini.id) : null; target.textContent = kini.teks; P.menuju(kini);
    ket.textContent = kini.jenis === 'gerak' ? 'Tekan Rekam, lalu peragakan setelah hitungan.' : kini.jenis === 'jejak' ? (kini.id === 'J' ? 'Bentuk ini, lalu gambar kait J dengan kelingking.' : 'Bentuk ini, lalu gambar Z dengan telunjuk.') : kini.acuan.tangan.length === 2 ? 'Dua tangan. Tahan sampai lingkaran penuh.' : 'Satu tangan, kiri atau kanan. Tahan sampai lingkaran penuh.';
    ulangi.hidden = kini.jenis !== 'gerak'; ulangi.disabled = !nyala; jari.hidden = kini.jenis === 'gerak'; pelacak.mintaTubuh = kini.jenis === 'gerak'; rekam = null;
    [...urut.children].forEach((s, k) => { s.className = k === i ? 'kini' : k < i ? 'sudah' : ''; }); gambarJari(null); ucap(nyala ? '' : 'Nyalakan kamera untuk mulai.');
    if (nyala && kini.jenis === 'gerak') siapkanKata();
  }
  function maju() { i++; if (i >= L.length) return selesai(); pasang(); }
  function selesai() {
    henti(); isi.replaceChildren(el('div', { kelas: 'akhir' }, el('h1', {}, ejaan ? `${ejaan} selesai dieja` : 'Latihan selesai'), el('p', {}, `${L.length} isyarat sudah dilatih. Yang masih sulit akan muncul lebih dulu di latihan berikutnya.`),
      el('div', { kelas: 'deret' }, el('button', { kelas: 'tombol utama', type: 'button', onclick: () => { isi.replaceChildren(); buangLagi = latihan(isi, { sistem, jalur: [kelompok], tanya: ejaan ? tanya : new URLSearchParams() }); } }, ejaan ? 'Eja lagi' : 'Latihan lagi'), el('a', { kelas: 'tombol', href: '#/kuis' }, 'Coba kuis'))));
  }
  function berhasil() { catat(kini, !meleset); ucap('Benar.', true); jeda = performance.now() + 1100; setTimeout(() => { if (hidup) maju(); }, 1100); }

  // ---- kamera ----
  async function nyalakan() {
    const batang = el('i', { style: 'width:0%' }), teks = el('p', {}, 'Menunggu izin kamera'); pesan.replaceChildren(teks, el('div', { kelas: 'batang' }, batang));
    try { await pelacak.nyalakan(video, (t, k) => { teks.textContent = t; batang.style.width = k * 100 + '%'; }); }
    catch (e) { console.warn(e); if (!hidup) return; pelacak.matikan(); const [j, s] = GAGAL[e.sebab] || GAGAL.dipakai; return pesan.replaceChildren(el('h2', {}, j), el('p', {}, s), el('button', { kelas: 'tombol', type: 'button', onclick: nyalakan }, 'Coba lagi')); }
    if (!hidup) return pelacak.matikan(); siap();
  }
  function siap() { nyala = true; pesan.hidden = true; pelacak.pendengar = terima; ulangi.disabled = false; ucap(''); if (kini.jenis === 'gerak') siapkanKata(); }
  async function siapkanKata() { ulangi.disabled = true; ucap('Menyiapkan pengenal gerakan.'); try { await pelacak.siapkanTubuh(); if (!hidup) return; ulangi.disabled = false; ucap('Mundur sampai kepala dan kedua bahu terlihat, lalu tekan Rekam.'); } catch { ucap('Pengenal gerakan gagal dimuat. Periksa koneksi internet.'); } }

  function terima({ t, aspek, tangan, tubuh }) {
    if (!hidup) return; const dt = Math.min(0.2, Math.max(0, t - tLalu)); tLalu = t; let h = null;
    if (kini.jenis === 'gerak') { if (rekam) { rekam.tambah(t, tangan, tubuh); if (rekam.penuh) nilaiKata(); } }
    else if (performance.now() > jeda) {
      const T = urutkan(tangan); h = banding(T, kini.acuan.tangan); const pakai = kini.acuan.tangan.length === 1 && T.length === 2 ? T.filter(x => x.id === h.tangan?.[0].id) : T;
      const peluang = h.kurang || !kini.jaring.kelas.includes(kini.id) ? 0 : kini.jaring.hitung(fitur(pakai)).get(kini.id), cocok = jejak ? !h.kurang && h.nilai > 0.5 : putuskan(peluang, h);
      gambarJari(h);
      if (jejak) { if (jejak.tambah(t, pakai[0], cocok)) berhasil(); else ucap(h.kurang ? h.saran : cocok ? (kini.id === 'J' ? 'Bentuknya pas. Sekarang gambar kaitnya.' : 'Bentuknya pas. Sekarang gambar Z.') : h.saran); }
      else { tahan = Math.max(0, Math.min(TAHAN, tahan + (cocok ? dt : -dt * 1.6))); if (tahan >= TAHAN) { tahan = 0; berhasil(); } else ucap(cocok ? 'Pas. Tahan sebentar.' : h.saran); }
    }
    lukis(tangan, aspek, h);
  }
  function lukis(tangan, aspek, h) {
    const w = kamera.clientWidth, H = kamera.clientHeight, r = Math.min(devicePixelRatio, 2); if (lapis.width !== Math.round(w * r)) { lapis.width = Math.round(w * r); lapis.height = Math.round(H * r); }
    const c = lapis.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, H);
    const s = Math.max(w / aspek, H), ox = (w - s * aspek) / 2, oy = (H - s) / 2, X = p => w - (ox + p[0] * s), Y = p => oy + p[1] * s; c.lineCap = c.lineJoin = 'round';
    for (const t of tangan) {
      const j = h?.tangan?.find(x => x.id === t.id)?.jari;
      for (const [lebar, tebal] of [[9, '#0f1f33aa'], [5, null]]) SAMBUNG.forEach((a, k) => { c.beginPath(); a.forEach((p, n) => c[n ? 'lineTo' : 'moveTo'](X(t.gambar[p]), Y(t.gambar[p]))); c.lineWidth = lebar; c.strokeStyle = tebal || (j && k < 5 ? (j[k].cocok > 0.55 ? '#4fd68f' : '#ffc400') : '#ffffff'); c.stroke(); });
    }
    if (tahan > 0 && tangan.length) { const x = tangan.reduce((q, t) => q + X(t.gambar[9]), 0) / tangan.length, y = tangan.reduce((q, t) => q + Y(t.gambar[9]), 0) / tangan.length; c.beginPath(); c.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + tahan / TAHAN * Math.PI * 2); c.lineWidth = 12; c.strokeStyle = '#0f1f33'; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#4fd68f'; c.stroke(); }
  }

  // ---- kata bergerak: hitung mundur, rekam, nilai ----
  async function mulaiRekam() {
    const b = kini; ulangi.disabled = lewati.disabled = true; ucap('Bersiap.'); for (const n of ['3', '2', '1']) { hitung.textContent = n; await new Promise(o => setTimeout(o, 650)); if (!hidup || kini !== b) { hitung.textContent = ''; return; } }
    hitung.textContent = ''; ucap('Peragakan sekarang.'); rekam = new Perekam(Math.max(2.2, Math.min(4, b.kata.lama + 0.8)));
  }
  function nilaiKata() {
    const r = rekam.nilai(kini.kata); rekam = null; ulangi.disabled = lewati.disabled = false; ulangi.textContent = 'Rekam lagi';
    if (r.benar) return berhasil(); meleset = true; ucap(r.saran);
  }

  function henti() { hidup = false; pelacak.pendengar = null; pelacak.mintaTubuh = false; pelacak.matikan(); P.buang(); }
  let buangLagi = null;
  pesan.append(el('p', {}, 'Gambar kamera diolah di perangkat ini dan tidak dikirim ke mana pun.'), el('button', { kelas: 'tombol', type: 'button', onclick: nyalakan }, 'Nyalakan kamera'));
  pasang();
  if (tanya.get('uji') === '1') window.UJI = { siap, terima, get kini() { return kini; }, get i() { return i; }, get rekam() { return rekam; }, mulaiRekam };
  else navigator.permissions?.query({ name: 'camera' }).then(s => { if (s.state === 'granted' && hidup) nyalakan(); }, () => {});
  return () => { henti(); buangLagi?.(); };
}
