// Penilai kata bergerak. Rumus fitur sama persis dengan alat/kata.py; ubah keduanya bersamaan.
import { D } from './materi.js';

export const LANGKAH = 16, PER = 18, UJUNG = [4, 8, 12, 16, 20], PANGKAL = [1, 5, 9, 13, 17], BATAS_BAWAH = 1.3, DEKAT = 0.7;
const jarak = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// satu tangan pada satu saat -> 18 angka, atau null kalau tangan sedang tidak dipakai (turun di bawah dada)
export function fiturTangan(gambar, dunia, bahu) {
  const cx = (bahu[0][0] + bahu[1][0]) / 2, cy = (bahu[0][1] + bahu[1][1]) / 2, w = Math.hypot(bahu[0][0] - bahu[1][0], bahu[0][1] - bahu[1][1]) || 1e-3;
  const p = [(gambar[0][0] - cx) / w, (gambar[0][1] - cy) / w]; if (p[1] > BATAS_BAWAH) return null;
  const F = [1, p[0], p[1]]; for (const u of UJUNG) F.push((gambar[u][0] - gambar[0][0]) / w, (gambar[u][1] - gambar[0][1]) / w);
  UJUNG.forEach((u, i) => { const a = PANGKAL[i], L = jarak(dunia[a], dunia[a + 1]) + jarak(dunia[a + 1], dunia[a + 2]) + jarak(dunia[a + 2], dunia[u]) + 1e-6; F.push(jarak(dunia[a], dunia[u]) / L); });
  return F;
}
// Kalau dua tangan hampir tidak pernah terlihat bersamaan, itu satu tangan yang label sisinya berganti-ganti.
export function satukan(B) {
  const ka = B.filter(b => b.kanan && !b.kiri).length, ki = B.filter(b => b.kiri && !b.kanan).length, dua = B.filter(b => b.kanan && b.kiri).length;
  if (dua >= Math.max(3, 0.15 * (ka + ki))) return B; const u = ka >= ki ? 'kanan' : 'kiri', v = ka >= ki ? 'kiri' : 'kanan';
  return B.map(b => ({ t: b.t, [u]: b[u] || b[v], [v]: null }));
}
// Telapak yang menempel sering terbaca sebagai satu tangan. Kalau dua tangan terakhir terlihat berdekatan lalu satu hilang,
// tangan itu dianggap masih menempel: bentuk terakhirnya mengikuti tangan yang masih terlihat.
export function tumpuk(B) {
  let akhir = null, n = 0; return B.map(b => {
    if (b.kanan && b.kiri) { n++; akhir = n >= 3 && Math.hypot(b.kanan[1] - b.kiri[1], b.kanan[2] - b.kiri[2]) < DEKAT ? b : null; return b; }
    if (!akhir || !(b.kanan || b.kiri)) return b;
    const ada = b.kanan ? 'kanan' : 'kiri', hilang = b.kanan ? 'kiri' : 'kanan', g = [...akhir[hilang]];
    g[1] += b[ada][1] - akhir[ada][1]; g[2] += b[ada][2] - akhir[ada][2]; return { ...b, [hilang]: g };
  });
}
// bingkai: [{ t, kanan, kiri }] -> 16 langkah x 2 tangan x 18 angka
export function rangkai(B) {
  B = tumpuk(satukan(B));
  const ada = B.map(b => !!(b.kanan || b.kiri)), a = ada.indexOf(true), z = ada.lastIndexOf(true); if (a < 0 || z - a < 3) return null;
  const S = B.slice(a, z + 1), t0 = S[0].t, T = S.at(-1).t - t0 || 1, X = new Float32Array(LANGKAH * PER * 2), porsi = {};
  ['kanan', 'kiri'].forEach((s, h) => {
    const K = S.filter(b => b[s]); porsi[s] = K.length / S.length; if (K.length < 2 || porsi[s] < 0.2) { porsi[s] = 0; return; }
    for (let n = 0; n < LANGKAH; n++) {
      const t = t0 + T * n / (LANGKAH - 1); let j = K.findIndex(b => b.t >= t); const o = (n * 2 + h) * PER;
      let u, v, e; if (j < 0) { u = v = K.at(-1); e = 0; } else if (j === 0) { u = v = K[0]; e = 0; } else { u = K[j - 1]; v = K[j]; e = (t - u.t) / (v.t - u.t || 1); }
      for (let k = 0; k < PER; k++) X[o + k] = u[s][k] + (v[s][k] - u[s][k]) * e;
    }
  });
  return { X, porsi, lama: T };
}
// kidal: x dibalik dan kedua tangan ditukar
export function cermin(X) {
  const Y = new Float32Array(X.length); for (let n = 0; n < LANGKAH; n++) for (let h = 0; h < 2; h++) for (let k = 0; k < PER; k++) { const v = X[(n * 2 + h) * PER + k]; Y[(n * 2 + 1 - h) * PER + k] = k === 1 || (k >= 3 && k < 13 && k % 2 === 1) ? -v : v; } return Y;
}
// satu tangan kadang terbaca dua kali di tempat yang sama, dengan sisi yang sama
const kembar = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / 21 < 0.6 * Math.hypot(a[9][0] - a[0][0], a[9][1] - a[0][1]);
export function pisah(tangan) {                     // tangan pemain -> { kanan, kiri }
  if (tangan.length === 2 && tangan[0].sisi === tangan[1].sisi && kembar(tangan[0].gambar, tangan[1].gambar)) tangan = tangan.slice(0, 1);
  if (tangan.length === 2 && tangan[0].sisi === tangan[1].sisi) { const [a, b] = [...tangan].sort((p, q) => p.gambar[0][0] - q.gambar[0][0]); return { kanan: a, kiri: b }; }
  return { kanan: tangan.find(t => t.sisi === 'kanan'), kiri: tangan.find(t => t.sisi === 'kiri') };
}
export const jauh = (X, Y) => Math.sqrt(X.reduce((s, v, i) => s + (v - Y[i]) ** 2, 0) / X.length);

export class Perekam {
  constructor(lama) { this.lama = lama; this.B = []; this.penuh = false; this.tubuh = null; this.lihat = 0; this.n = 0; }
  tambah(t, tangan, tubuh) {
    this.t0 ??= t; this.n++; if (tangan.length) this.lihat++; if (tubuh) this.tubuh = tubuh; const p = pisah(tangan), b = this.tubuh && [this.tubuh[11], this.tubuh[12]];
    const f = h => h && b ? fiturTangan(h.gambar, h.dunia, b) : null; this.B.push({ t: t - this.t0, kanan: f(p.kanan), kiri: f(p.kiri) }); this.penuh = t - this.t0 >= this.lama;
  }
  nilai(kata) {
    if (!this.lihat) return { benar: false, saran: 'Tangan tidak terlihat kamera. Coba angkat lebih tinggi.' };
    if (!this.tubuh) return { benar: false, saran: 'Bahu tidak terlihat. Mundur sedikit supaya badan masuk ke gambar.' };
    const r = rangkai(this.B); if (!r) return { benar: false, saran: 'Gerakannya terlalu singkat atau tangan terlalu rendah. Coba lagi.' };
    return nilaiRangkai(r, kata);
  }
}
export function nilaiRangkai(r, kata) {
  const J = D.jaring.kata, { kanan, kiri } = r.porsi;
  // isyarat satu tangan selalu dinilai sebagai tangan kanan, karena begitu model dilatih; yang dua tangan memakai arah yang paling diyakini model
  const coba = [r.X, cermin(r.X)].map((X, i) => { const m = J.hitung(X); return { X, m, p: m.get(kata.id), d: jauh(X, kata.rata), balik: !!i }; }).filter(c => Math.min(kanan, kiri) >= 0.2 || c.balik === kiri > kanan).sort((a, b) => Math.max(...b.m.values()) - Math.max(...a.m.values()) || a.d - b.d)[0];
  const teratas = [...coba.m].sort((a, b) => b[1] - a[1])[0], benar = (coba.p >= 0.35 || teratas[0] === kata.id) && coba.d <= kata.batas;
  if (benar) return { benar, p: coba.p, d: coba.d };
  const dua = r.porsi.kanan > 0.3 && r.porsi.kiri > 0.3; let saran;
  if (kata.dua && !dua) saran = 'Isyarat ini memakai dua tangan. Pastikan keduanya terlihat.';
  else if (!kata.dua && dua) saran = 'Isyarat ini cukup satu tangan. Turunkan tangan yang lain.';
  else {
    const h = coba.balik ? (r.porsi.kiri >= r.porsi.kanan ? 0 : 1) : (r.porsi.kanan >= r.porsi.kiri ? 0 : 1); let dy = 0, dg = 0; for (let n = 0; n < LANGKAH; n++) { const o = (n * 2 + h) * PER; dy += (coba.X[o + 2] - kata.rata[o + 2]) / LANGKAH; for (let k = 13; k < 18; k++) dg += (coba.X[o + k] - kata.rata[o + k]) / LANGKAH / 5; }
    saran = dy > 0.35 ? 'Angkat tangan lebih tinggi, seperti di contoh.' : dy < -0.35 ? 'Turunkan tangan sedikit, seperti di contoh.' : dg > 0.14 ? 'Jari terlalu lurus. Perhatikan jari mana yang ditekuk di contoh.' : dg < -0.14 ? 'Jari terlalu menekuk. Perhatikan jari mana yang lurus di contoh.' : teratas[0] !== kata.id && teratas[1] > 0.6 ? `Terbaca seperti "${D.kataById[teratas[0]]?.teks}". Perhatikan arah geraknya di contoh.` : 'Belum cocok. Ikuti arah dan tempo gerak di contoh.';
  }
  return { benar: false, p: coba.p, d: coba.d, teratas: teratas[0], saran };
}
