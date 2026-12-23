// Uji penilai kata bergerak di Node: node uji/kata.mjs  (contohnya dibuat oleh alat/kata.py)
import fs from 'node:fs';
import { angka, Jaringan } from '../js/kenal.js';
import { D } from '../js/materi.js';
import { cermin, LANGKAH, nilaiRangkai, PER } from '../js/kata.js';
const baca = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url))), K = baca('data/kata.json'), U = baca('data-mentah/olah/uji_kata.json');
D.kata = K.daftar.map(k => ({ ...k, rata: angka(k.rata) })); D.kataById = Object.fromEntries(D.kata.map(k => [k.id, k])); D.jaring.kata = new Jaringan(K.model);
const porsi = X => { const p = [0, 1].map(h => { let n = 0; for (let i = 0; i < LANGKAH; i++) n += X[(i * 2 + h) * PER] > 0.5; return n / LANGKAH; }); return { kanan: p[0], kiri: p[1] }; };
const uji = (nama, U) => {
let terima = 0, balik = 0, coba = 0, salah = 0, n = 0; const tolak = {}, lolos = {};
U.X.forEach((x, i) => { const X = angka(x), y = U.y[i], k = D.kataById[y]; if (!k) return; n++; const r = { X, porsi: porsi(X) }; const h = nilaiRangkai(r, k); if (h.benar) terima++; else tolak[y] = (tolak[y] || 0) + 1;
  const C = cermin(X); if (nilaiRangkai({ X: C, porsi: porsi(C) }, k).benar) balik++;
  for (const l of D.kata) if (l !== k) { coba++; if (nilaiRangkai(r, l).benar) { salah++; const s = `${y} sebagai ${l.id}`; lolos[s] = (lolos[s] || 0) + 1; } } });
const atas = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} (${v})`).join(', ');
console.log(`${nama}: ${D.kata.length} kata, ${n} contoh | benar diterima ${(terima / n * 100).toFixed(1)}% | kidal ${(balik / n * 100).toFixed(1)}% | salah lolos ${(salah / coba * 100).toFixed(2)}%`); console.log('sering ditolak:', atas(tolak)); console.log('salah lolos:', atas(lolos));
if (terima / n < 0.85 || balik !== terima) process.exitCode = 1;
};
uji('rekaman foto per bingkai', U); uji('pelacakan langsung seperti di aplikasi', U.langsung);
