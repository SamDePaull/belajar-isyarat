// Pembantu kecil untuk membuat halaman
import { Panggung, Pasangan } from '../peraga.js';
import { Sosok } from '../sosok.js';

export function el(tag, sifat = {}, ...anak) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(sifat)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'kelas') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...anak.flat().filter(a => a != null && a !== false)); return e;
}
// Kotak panggung 3D + tombol ganti sudut pandang. Mengembalikan { kotak, tampil(butir), menuju(butir), buang }
export function panggung(sistem, { cap = '', sudut = true, bawah = null } = {}) {
  const kanvas = el('canvas', { role: 'img', 'aria-label': 'Peragaan tangan 3D' }), kotak = el('div', { kelas: 'panggung', 'data-sistem': sistem }, kanvas, cap && el('span', { kelas: 'cap' }, cap));
  let P = null, sosok = null, balik = false, kini = null;
  if (sudut) kotak.append(el('button', { kelas: 'tombol kecil sisi', type: 'button', onclick: e => { balik = !balik; siap().dari(balik ? Math.PI : 0); e.currentTarget.textContent = balik ? 'Lihat dari depan' : 'Lihat dari sisi saya'; } }, 'Lihat dari sisi saya'));
  if (bawah) kotak.append(bawah);
  const siap = () => { if (!P) { try { P = new Panggung(kanvas, sistem); } catch (e) { console.error(e); kotak.append(el('p', { kelas: 'muat', style: 'padding:3rem 1rem;text-align:center' }, 'Peragaan 3D tidak bisa ditampilkan di browser ini.')); P = { dari() {}, tiap: [], tangan: { tampil() {}, menuju() {}, grup: {}, sorot() {} }, buang() {}, atur() {} }; } } return P; };
  const pasang = (b, halus) => {
    kini = b; const p = siap(); kanvas.setAttribute('aria-label', `Peragaan ${b.teks} dalam ${sistem.toUpperCase()}`);
    if (b.jenis === 'gerak') { p.tangan.grup.visible = false; if (!sosok) { sosok = new Sosok(p.adegan, sistem); p.tiap.push(dt => sosok.maju(dt)); } sosok.mainkan(b.kata); sosok.grup.visible = true; p.jarakPandang(2.15); }
    else { if (sosok) sosok.grup.visible = false; p.tangan.grup.visible = true; p.jarakPandang(0.62); p.tangan[halus ? 'menuju' : 'tampil'](b.acuan, b.kunciAcuan); }
  };
  return { kotak, tampil: b => pasang(b, false), menuju: b => pasang(b, true), get sosok() { return sosok; }, get kini() { return kini; }, buang: () => P?.buang() };
}
export { Pasangan };
