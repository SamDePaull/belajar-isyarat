// Pengenal isyarat diam (huruf, angka, kata diam). Rumus fitur sama persis dengan alat/fitur.py; ubah keduanya bersamaan.
// Titik gambar: [x, y, z] dalam satuan tinggi gambar kamera, belum dicermin. Slot 0 = pergelangan paling kiri di gambar.
const KUNCI = [0, 4, 8, 12, 16, 20];
export const JARI = ['Jempol', 'Telunjuk', 'Jari tengah', 'Jari manis', 'Kelingking'];
const RUAS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

const rata = (H, k) => H.reduce((s, p) => s + p[k], 0) / H.length;
export function ukuran(H) {
  const c = [0, 1, 2].map(k => rata(H, k));
  return Math.sqrt(H.reduce((s, p) => s + (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2, 0) / H.length) + 1e-6;
}

// tangan: [{ gambar, dunia, sisi }] hasil pelacak -> urut dari kiri gambar, paling banyak dua
export const urutkan = tangan => [...tangan].sort((a, b) => a.gambar[0][0] - b.gambar[0][0]).slice(0, 2);
const balikX = H => H.map(([x, y, z]) => [-x, y, z]);
export const cerminkan = tangan => tangan.map(t => ({ ...t, sisi: t.sisi === 'kanan' ? 'kiri' : 'kanan', gambar: balikX(t.gambar), dunia: balikX(t.dunia) })).reverse();

export function fitur(tangan) {
  const F = new Float32Array(145), s = tangan.map(t => ukuran(t.gambar));
  tangan.forEach(({ gambar: H }, i) => { for (let p = 1; p < 21; p++) for (let k = 0; k < 3; k++) F[i * 60 + (p - 1) * 3 + k] = (H[p][k] - H[0][k]) / s[i]; });
  if (tangan.length === 2) {
    const [A, B] = tangan.map(t => t.gambar), c = [0, 1].map(k => (rata(A, k) + rata(B, k)) / 2), sr = (s[0] + s[1]) / 2;
    [A, B].forEach((H, i) => KUNCI.forEach((p, j) => { for (let k = 0; k < 2; k++) F[120 + i * 12 + j * 2 + k] = (H[p][k] - c[k]) / sr; }));
    F[144] = 1;
  }
  return F;
}

export const angka = teks => { const b = atob(teks), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); };
export class Jaringan {
  constructor(m) { this.kelas = m.kelas; this.lapis = m.lapis.map(l => ({ n: l.n, w: angka(l.w), b: angka(l.b) })); }
  hitung(x) {                                      // keluaran: Map kelas -> peluang
    this.lapis.forEach((l, i) => {
      const y = new Float32Array(l.b.length);
      for (let o = 0; o < y.length; o++) { let s = l.b[o]; const a = o * l.n; for (let k = 0; k < l.n; k++) s += l.w[a + k] * x[k]; y[o] = i < this.lapis.length - 1 ? Math.max(0, s) : s; }
      x = y;
    });
    const m = Math.max(...x), e = Array.from(x, v => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0);
    return new Map(this.kelas.map((k, i) => [k, e[i] / t]));
  }
}

// ---- Pembanding jari: bentuk tangan pemain dibandingkan dengan acuan dalam kerangka telapak masing-masing ----
const V = { kurang: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], titik: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  silang: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], satuan: a => { const n = Math.hypot(...a) || 1; return a.map(v => v / n); } };
function telapak(D) {
  const tengah = [0, 1, 2].map(k => (D[5][k] + D[9][k] + D[13][k] + D[17][k]) / 4), Y = V.satuan(V.kurang(tengah, D[0]));
  let X = V.kurang(D[17], D[5]); const d = V.titik(X, Y); X = V.satuan(X.map((v, k) => v - d * Y[k]));
  return { X, Y, Z: V.silang(X, Y), s: Math.hypot(...V.kurang(D[9], D[0])) };
}
function bentuk(D) {
  const T = telapak(D), lokal = (p, o) => { const d = V.kurang(D[p], D[o]); return [V.titik(d, T.X) / T.s, V.titik(d, T.Y) / T.s, V.titik(d, T.Z) / T.s]; };
  return { T, jari: RUAS.map(r => {
    const L = [0, 1, 2].reduce((s, k) => s + Math.hypot(...V.kurang(D[r[k + 1]], D[r[k]])), 0);
    return { ujung: lokal(r[3], r[0]), lurus: Math.hypot(...V.kurang(D[r[3]], D[r[0]])) / (L || 1) };
  }) };
}
const halus = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function bandingTangan(D, R) {
  const a = bentuk(D), r = bentuk(R);
  const jari = a.jari.map((j, i) => {
    const jarak = Math.hypot(...V.kurang(j.ujung, r.jari[i].ujung)), beda = j.lurus - r.jari[i].lurus;
    return { cocok: 1 - halus(i ? 0.30 : 0.34, i ? 0.85 : 0.95, jarak), beda, geser: j.ujung[0] - r.jari[i].ujung[0] };
  });
  // selisih arah telapak (derajat) dari dua sumbu tangan
  const sudut = (u, v) => Math.acos(Math.max(-1, Math.min(1, V.titik(u, v)))) * 180 / Math.PI;
  const arah = Math.max(sudut(a.T.Y, r.T.Y), sudut(a.T.Z, r.T.Z));
  return { jari, arah, nilai: jari.reduce((s, j) => s + j.cocok, 0) / 5 };
}

// tangan (terurut) dan acuan -> hasil per tangan + satu saran paling penting. Pengguna kidal: acuan dicermin.
export function banding(tangan, acuan) {
  const perlu = acuan.length;
  if (tangan.length < perlu) return { kurang: true, perlu, ada: tangan.length, nilai: 0, saran: tangan.length ? 'Isyarat ini memakai dua tangan. Tunjukkan keduanya.' : perlu === 2 ? 'Angkat kedua tangan ke depan kamera.' : 'Angkat satu tangan ke depan kamera.' };
  const coba = (T, R, cermin) => {
    const h = R.map((r, i) => ({ ...bandingTangan(T[i].dunia, r.dunia), id: T[i].id, sisi: T[i].sisi }));
    return { tangan: h, cermin, nilai: h.reduce((s, x) => s + x.nilai, 0) / h.length, arah: Math.max(...h.map(x => x.arah)) };
  };
  const pilihan = [];
  const kandidat = perlu === 1 ? tangan.map(t => [t]) : [tangan];
  for (const T of kandidat) { pilihan.push(coba(T, acuan, false), coba(T, cerminkan(acuan), true)); }
  const h = pilihan.sort((a, b) => (b.nilai - b.arah / 400) - (a.nilai - a.arah / 400))[0];
  h.saran = saran(h, perlu);
  return h;
}
function saran(h, perlu) {
  let buruk = null;
  h.tangan.forEach((t, i) => t.jari.forEach((j, k) => { if (!buruk || j.cocok < buruk.cocok) buruk = { ...j, k, t: i }; }));
  const mana = perlu === 2 ? ` tangan ${h.tangan[buruk.t].sisi}` : '';
  if (buruk.cocok < 0.55) {
    const n = JARI[buruk.k] + mana;
    if (buruk.beda < -0.12) return `${n} belum cukup lurus.`;
    if (buruk.beda > 0.12) return `${n} perlu lebih ditekuk.`;
    return buruk.k === 0 ? `${n} belum di tempatnya. Lihat posisinya di contoh.` : `${n} belum searah dengan contoh.`;
  }
  if (h.arah > 55) return perlu === 2 ? 'Bentuk jarinya sudah pas. Putar tangan sampai arahnya sama dengan contoh.' : 'Bentuk jarinya sudah pas. Putar telapak sampai arahnya sama dengan contoh.';
  return perlu === 2 ? 'Hampir. Dekatkan kedua tangan seperti di contoh.' : 'Hampir. Tahan sebentar.';
}

// Benar bila model mengenalinya dan bentuk jarinya memang mirip acuan (supaya bentuk asal-asalan tidak ikut lolos)
export function putuskan(peluang, h, { longgar = false } = {}) {
  if (h.kurang) return false;
  return (peluang >= (longgar ? 0.35 : 0.5) && h.nilai >= 0.45) || (peluang >= 0.2 && h.nilai >= 0.86 && h.arah < 40);
}

// ---- Huruf SIBI yang bergerak ----
// J: kelingking menggambar kait (turun lalu menyamping). Z: telunjuk menggambar Z (menyamping, miring, menyamping).
export class JejakHuruf {
  constructor(huruf) { this.huruf = huruf; this.ujung = huruf === 'J' ? 20 : 8; this.titik = []; }
  tambah(t, tangan, bentukCocok) {
    if (!bentukCocok || !tangan) { if (this.titik.length && t - this.titik.at(-1).t > 0.45) this.titik = []; return false; }
    const p = tangan.gambar[this.ujung], s = this.s = this.s ? this.s * 0.9 + ukuran(tangan.gambar) * 0.1 : ukuran(tangan.gambar);
    this.titik.push({ t, x: p[0] / s, y: p[1] / s }); while (this.titik.length && t - this.titik[0].t > 2.6) this.titik.shift();
    return this.huruf === 'J' ? this._kait() : this._zigzag();
  }
  _belok(sumbu, ambang) {                          // rangkaian gerak satu arah yang cukup panjang, sebagai daftar +1/-1
    const g = []; let awal = this.titik[0]?.[sumbu] ?? 0, puncak = awal, arah = 0;
    for (const p of this.titik) { const v = p[sumbu];
      if (arah === 0) { if (Math.abs(v - awal) > ambang) { arah = Math.sign(v - awal); puncak = v; g.push(arah); } }
      else if ((v - puncak) * arah > 0) puncak = v;
      else if (Math.abs(v - puncak) > ambang) { arah = -arah; puncak = v; g.push(arah); } }
    return g;
  }
  _zigzag() { const g = this._belok('x', 0.55), y = this.titik.map(p => p.y); return g.length >= 3 && Math.max(...y) - Math.min(...y) > 0.5; }
  _kait() {
    if (this.titik.length < 5) return false;
    const y = this.titik.map(p => p.y), atas = y.indexOf(Math.min(...y)), sesudah = this.titik.slice(atas), bawah = Math.max(...sesudah.map(p => p.y));
    const x = sesudah.map(p => p.x); return bawah - y[atas] > 0.8 && Math.max(...x) - Math.min(...x) > 0.5;
  }
}
