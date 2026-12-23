import { el, panggung } from './alat.js';
import { butir, NAMA, setelan } from '../materi.js';

// Memutar ejaan huruf demi huruf di panggung, sambil menandai hurufnya di pita
export class Pengeja {
  constructor(P, pita, sistem) { this.P = P; this.pita = pita; this.sistem = sistem; this.tempo = 1.1; }
  mulai(teks, { ulang = false, selesai = null } = {}) {
    this.henti(); this.L = [...teks.toUpperCase()].map(c => ({ c, b: /[A-Z]/.test(c) ? butir(this.sistem, 'huruf', c) : /[0-9]/.test(c) ? butir(this.sistem, 'angka', c) : null }));
    this.pita.replaceChildren(...this.L.map(x => el('span', { kelas: x.c === ' ' ? 'spasi' : '' }, x.c === ' ' ? '\u00a0' : x.c))); this.i = -1; this.ulang = ulang; this.selesai = selesai;
    if (this.L.some(x => x.b)) this._lanjut();
  }
  _lanjut() {
    this.i++; if (this.i >= this.L.length) { if (!this.ulang) { this.selesai?.(); return; } this.i = 0; }
    [...this.pita.children].forEach((s, i) => s.classList.toggle('kini', i === this.i && !!this.L[i].b));
    const { b } = this.L[this.i]; if (b) this.P.menuju(b);
    this.jam = setTimeout(() => this._lanjut(), (b ? 1000 : 450) * this.tempo + (this.i === this.L.length - 1 ? 700 : 0));
  }
  ke(i) { clearTimeout(this.jam); this.i = Math.max(0, Math.min(this.L.length - 1, i)) - 1; this._lanjut(); clearTimeout(this.jam); }
  henti() { clearTimeout(this.jam); }
}

export function eja(isi, { sistem, tanya }) {
  const pita = el('div', { kelas: 'pita' }), P = panggung(sistem, { bawah: pita }), G = new Pengeja(P, pita, sistem);
  P.kotak.querySelector('.sisi').style.cssText = 'top:.7rem;bottom:auto';
  const isian = el('input', { kelas: 'isian', id: 'teks', maxlength: 40, autocomplete: 'off', value: tanya.get('teks') || setelan.baca('nama', '') || 'TERIMA KASIH' });
  const putar = el('button', { kelas: 'tombol', type: 'button', onclick: () => jalan(!main) }), kabar = el('p', { kelas: 'redup', 'aria-live': 'polite' }); let main = false;
  const jalan = v => { main = v; putar.textContent = v ? 'Jeda' : 'Putar'; if (v) G.mulai(isian.value, { ulang: true }); else G.henti(); };
  const langkah = d => { if (main) { main = false; putar.textContent = 'Putar'; } G.ke(G.i + d); };
  const periksa = () => { const t = isian.value.toUpperCase(), lewat = [...new Set([...t].filter(c => c !== ' ' && !butir(sistem, /[0-9]/.test(c) ? 'angka' : 'huruf', c)))]; kabar.textContent = lewat.length ? `Dilewati, karena belum ada isyaratnya di sini: ${lewat.join(' ')}` : ''; };
  isian.addEventListener('input', () => { periksa(); jalan(true); });
  const tempo = el('input', { type: 'range', min: 0.5, max: 2, step: 0.1, value: 1.4, oninput: () => { G.tempo = 2.5 - tempo.value; } }); G.tempo = 1.1;
  isi.append(el('div', { kelas: 'eja' }, el('div', { kelas: 'judul' }, el('h1', {}, `Eja kata dalam ${NAMA[sistem]}`)),
    el('form', { style: 'margin:0', onsubmit: e => { e.preventDefault(); location.hash = `#/latihan?eja=${encodeURIComponent(isian.value.toUpperCase())}`; } }, el('label', { for: 'teks' }, 'Kata atau nama'), isian,
      P.kotak, el('div', { kelas: 'deret' }, putar, el('button', { kelas: 'tombol', type: 'button', onclick: () => langkah(-1) }, 'Sebelumnya'), el('button', { kelas: 'tombol', type: 'button', onclick: () => langkah(1) }, 'Berikutnya'), el('label', { kelas: 'geser', style: 'margin:0' }, 'Kecepatan', tempo), el('button', { kelas: 'tombol utama' }, 'Tirukan dengan kamera')), kabar)));
  periksa(); jalan(true); return () => { G.henti(); P.buang(); };
}
