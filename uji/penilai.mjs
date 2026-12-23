// Uji penilai isyarat diam di Node: node uji/penilai.mjs  (contohnya dibuat oleh alat/ekspor_uji.py)
import fs from 'node:fs';
import { banding, cerminkan, fitur, Jaringan, JejakHuruf, putuskan, urutkan } from '../js/kenal.js';
const baca = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url)));
const M = baca('data/model.json').model, A = baca('data/acuan.json'), U = baca('data-mentah/olah/uji_diam.json'), J = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Jaringan(m)]));
let beda = 0; for (const u of U) { const F = fitur(urutkan(u.tangan)); F.forEach((v, i) => { beda = Math.max(beda, Math.abs(v - u.f[i])); }); } console.log('selisih fitur JS dan Python:', beda.toFixed(4));
const sistem = u => u.model === 'angka' ? u.sumber : u.model.split('_')[0], H = {}, tolak = {}, lolos = {};
const nilai = (u, T, y) => { const h = banding(T, A[`${sistem(u)}:${y}`].tangan); return putuskan(J[u.model].hitung(fitur(T)).get(y) ?? 0, h); };
for (const u of U) {
  const h = H[u.model] ||= { n: 0, terima: 0, cermin: 0, coba: 0, salah: 0 }, T = urutkan(u.tangan); h.n++;
  if (nilai(u, T, u.y)) h.terima++; else tolak[`${u.model} ${u.y}`] = (tolak[`${u.model} ${u.y}`] || 0) + 1;
  if (nilai(u, cerminkan(T), u.y)) h.cermin++;
  for (const y of J[u.model].kelas) if (y !== u.y && A[`${sistem(u)}:${y}`]) { h.coba++; if (nilai(u, T, y)) { h.salah++; const k = `${u.model} ${u.y} diterima sebagai ${y}`; lolos[k] = (lolos[k] || 0) + 1; } }
}
for (const [k, h] of Object.entries(H)) console.log(k.padEnd(15), `${h.n} contoh | benar diterima ${(h.terima / h.n * 100).toFixed(1)}% | tangan dicermin ${(h.cermin / h.n * 100).toFixed(1)}% | salah lolos ${(h.salah / h.coba * 100).toFixed(2)}%`);
const atas = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} (${n})`).join(', '); console.log('sering ditolak:', atas(tolak)); console.log('salah lolos:', atas(lolos));

// J dan Z: gerak tiruan pada bentuk acuan
const gerak = (huruf, jalur, n = 30) => { const j = new JejakHuruf(huruf), t0 = A['sibi:' + huruf].tangan[0]; for (let i = 0; i < n; i++) { const f = i / (n - 1) * (jalur.length - 1), a = Math.min(jalur.length - 2, Math.floor(f)), e = f - a, d = [0, 1].map(k => (jalur[a][k] + (jalur[a + 1][k] - jalur[a][k]) * e) * 0.1); if (j.tambah(i / 15, { gambar: t0.gambar.map(p => [p[0] + d[0], p[1] + d[1], p[2]]) }, true)) return true; } return false; };
const cek = (n, a, b) => { console.log(a === b ? 'ok   ' : 'GAGAL', n); if (a !== b) process.exitCode = 1; }, s = 3;
cek('Z digambar Z', gerak('Z', [[0, 0], [s, 0], [0, s], [s, s]]), true); cek('Z diam saja', gerak('Z', [[0, 0], [0.1, 0], [0, 0.1]]), false); cek('Z hanya ke samping', gerak('Z', [[0, 0], [s, 0]]), false);
cek('J digambar kait', gerak('J', [[0, 0], [0, s], [-s * 0.7, s * 1.1]]), true); cek('J diam saja', gerak('J', [[0, 0], [0.1, 0.1]]), false);
if (beda > 0.01) process.exitCode = 1;
