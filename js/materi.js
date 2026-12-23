// Isi pelajaran dan catatan kemajuan
import { angka, Jaringan } from './kenal.js';

export const NAMA = { bisindo: 'BISINDO', sibi: 'SIBI' };
export const KELOMPOK = { huruf: 'Huruf', angka: 'Angka', kata: 'Kata' };
const HURUF = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const KATA_SIBI = { SAYA: 'Saya', KAMU: 'Kamu', NAMA: 'Nama', RUMAH: 'Rumah', MAKAN: 'Makan', TIDUR: 'Tidur', TOLONG: 'Tolong', TERIMA: 'Terima', KASIH: 'Kasih' };

export const D = { acuan: {}, kata: [], uji: {}, jaring: {} };
export async function muat() {
  const ambil = async n => { const r = await fetch(new URL('../data/' + n, import.meta.url)); if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); };
  const [model, acuan, kata] = await Promise.all([ambil('model.json'), ambil('acuan.json'), ambil('kata.json')]);
  D.acuan = acuan; D.uji = { ...model.uji, ...kata.uji }; for (const [n, m] of Object.entries(model.model)) D.jaring[n] = new Jaringan(m);
  D.kata = kata.daftar.map(k => ({ ...k, rata: angka(k.rata) })); D.jaring.kata = new Jaringan(kata.model); D.kataById = Object.fromEntries(D.kata.map(k => [k.id, k]));
}

// butir pelajaran: { kunci, sistem, kelompok, id, teks, acuan, jenis: 'diam' | 'jejak' | 'gerak' }
export function butir(sistem, kelompok, id) {
  const kunci = `${sistem}:${kelompok}:${id}`, dasar = { kunci, sistem, kelompok, id, teks: id };
  if (kelompok === 'kata' && sistem === 'bisindo') { const k = D.kataById[id]; return k && { ...dasar, teks: k.teks, jenis: 'gerak', kata: k }; }
  const acuan = D.acuan[`${sistem}:${id}`]; if (!acuan) return null;
  const jejak = sistem === 'sibi' && (id === 'J' || id === 'Z');
  return { ...dasar, teks: KATA_SIBI[id] || id, acuan, kunciAcuan: `${sistem}:${id}`, jenis: jejak ? 'jejak' : 'diam', jaring: kelompok === 'angka' ? D.jaring.angka : kelompok === 'kata' ? D.jaring.sibi_kata : D.jaring[sistem + '_huruf'] };
}
export function daftar(sistem, kelompok) {
  const id = kelompok === 'huruf' ? HURUF : kelompok === 'angka' ? [...(sistem === 'bisindo' ? '0123456789' : '123456789')] : sistem === 'sibi' ? Object.keys(KATA_SIBI) : D.kata.map(k => k.id);
  return id.map(i => butir(sistem, kelompok, i)).filter(Boolean);
}

export function catatan(b) {
  const c = [];
  if (b.jenis === 'gerak') { c.push(b.kata.dua ? 'Memakai dua tangan, dengan gerakan.' : 'Memakai satu tangan, dengan gerakan.'); c.push(b.kata.sumber === 'wl' ? 'Ragam Banten. Di daerah lain isyaratnya bisa berbeda.' : 'Isyarat kata BISINDO bisa berbeda antar daerah.'); return c; }
  c.push(b.acuan.tangan.length === 2 ? 'Memakai dua tangan.' : 'Memakai satu tangan.');
  if (b.kunciAcuan === 'sibi:J') c.push('J bergerak: mulai dari bentuk ini, lalu gambar kait huruf J di udara dengan kelingking.');
  if (b.kunciAcuan === 'sibi:Z') c.push('Z bergerak: mulai dari bentuk ini, lalu gambar huruf Z di udara dengan telunjuk.');
  if (b.sistem === 'sibi' && b.kelompok === 'kata') c.push('Baru posenya. Contoh ini berasal dari foto, jadi gerakannya belum ada.');
  if (b.kelompok === 'angka' && b.id !== '0') c.push('Bentuk angka 1 sampai 9 sama di BISINDO dan SIBI.');
  return c;
}

// ---- kemajuan (disimpan di browser ini saja) ----
const KUNCI = 'belajar-isyarat:1';
let simpanan = (() => { try { return JSON.parse(localStorage.getItem(KUNCI)) || {}; } catch { return {}; } })();
simpanan.butir ||= {};
const tulis = () => { try { localStorage.setItem(KUNCI, JSON.stringify(simpanan)); } catch { /* mode privat: kemajuan hanya selama halaman terbuka */ } };
export const setelan = { baca: (k, b) => simpanan[k] ?? b, tulis: (k, v) => { simpanan[k] = v; tulis(); } };
export function catat(b, benar) {                  // kotak 0..4: naik kalau benar, turun dua kalau salah
  const s = simpanan.butir[b.kunci] ||= { k: 0, n: 0 }; s.n++; s.k = benar ? Math.min(4, s.k + 1) : Math.max(0, s.k - 2); s.t = Date.now(); tulis();
}
export const kotak = b => simpanan.butir[b.kunci]?.k || 0;
export const paham = b => kotak(b) >= 2;
export function hapusKemajuan() { simpanan = { butir: {}, sistem: simpanan.sistem }; tulis(); }
// yang belum dikuasai didahulukan, lalu yang paling lama tidak dilatih
export function urutLatihan(L) { return L.map((b, i) => ({ b, i, k: kotak(b), t: simpanan.butir[b.kunci]?.t || 0 })).sort((a, b) => a.k - b.k || a.t - b.t || a.i - b.i).map(x => x.b); }
export const acak = L => { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
