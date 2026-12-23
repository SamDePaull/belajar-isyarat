// Panggung 3D: memperagakan isyarat dengan tangan 3D dari titik tangan pemeraga asli.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Tangan3D } from './tangan3d.js';

export const WARNA = { bisindo: 0xe8590c, sibi: 0x1c6fd4 };
// Kedalaman antar tangan tidak terbaca dari foto. Nilai ini (meter) memajukan tangan slot 0 atau 1 yang di foto berada di depan.
const DEPAN = { 'bisindo:M': [0.030, 0], 'bisindo:N': [0.030, 0], 'bisindo:0': [0.030, 0], 'bisindo:X': [0, 0.016], 'bisindo:F': [0.012, 0], 'bisindo:T': [0.010, 0] };
const rata = (H, k) => H.reduce((s, p) => s + p[k], 0) / H.length;
const jarak = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// koordinat MediaPipe (y ke bawah, z menjauh) -> three.js (y ke atas, z ke arah penonton)
export const keTubuh = D => D.map(([x, y, z]) => [x, -y, -z]);

const skala = tangan => tangan.reduce((s, t) => s + 0.092 / ((jarak(t.gambar[0], t.gambar[5]) + jarak(t.gambar[0], t.gambar[9]) + jarak(t.gambar[0], t.gambar[13])) / 3), 0) / tangan.length;
// acuan -> letak tiap tangan dalam meter, dipusatkan di tengah
export function letak(tangan, kunci = '') {
  const k = skala(tangan);
  const c = tangan.map(t => [rata(t.gambar, 0) * k, -rata(t.gambar, 1) * k]);
  const m = [0, 1].map(a => c.reduce((s, v) => s + v[a], 0) / c.length), dz = DEPAN[kunci] || [0, 0];
  return c.map((v, i) => [v[0] - m[0], v[1] - m[1], tangan.length === 2 ? dz[i] : 0]);
}

function lampu(adegan) {
  adegan.add(new THREE.HemisphereLight(0xffffff, 0xc9d6e6, 1.75));
  const u = new THREE.DirectionalLight(0xfff4e6, 2.3); u.position.set(-0.6, 1.1, 1.2); adegan.add(u);
  const b = new THREE.DirectionalLight(0xbfd8ff, 0.9); b.position.set(1, 0.2, -0.8); adegan.add(b);
}

// Sepasang tangan yang bisa menampilkan acuan diam apa pun
export class Pasangan {
  constructor(adegan, sistem) {
    this.grup = new THREE.Group(); adegan.add(this.grup);
    this.t = { kanan: new Tangan3D('kanan', { lengan: WARNA[sistem] }), kiri: new Tangan3D('kiri', { lengan: WARNA[sistem] }) };
    this.grup.add(this.t.kanan.grup, this.t.kiri.grup); this.kini = null;
  }
  warna(sistem) { this.t.kanan.warnaLengan(WARNA[sistem]); this.t.kiri.warnaLengan(WARNA[sistem]); }
  // keadaan = [{ sisi, dunia (tubuh), pos }]; dipakai juga untuk peralihan halus antar isyarat
  _pasang(K) {
    const taut = K.length === 2 && K[0].taut;
    for (const s of ['kanan', 'kiri']) {
      const h = K.find(x => x.sisi === s), T = this.t[s]; T.grup.visible = !!h; if (!h) continue;
      T.atur(h.dunia); const c = [0, 0, 0]; for (const p of T.sendi) { c[0] += p.x / 21; c[1] += p.y / 21; c[2] += p.z / 21; }
      T.grup.position.set(h.pos[0] - c[0], h.pos[1] - c[1], h.pos[2] - c[2]);
    }
    // dua tangan yang bersentuhan: geser supaya titik sentuhnya bertemu seperti di foto
    if (taut) {
      const [A, B] = K.map(h => this.t[h.sisi]), d = [0, 0]; let w = 0;
      for (const [i, j, b, x, y] of taut) { w += b; d[0] += b * (x - (B.sendi[j].x + B.grup.position.x - A.sendi[i].x - A.grup.position.x)); d[1] += b * (y - (B.sendi[j].y + B.grup.position.y - A.sendi[i].y - A.grup.position.y)); }
      for (const [T, a] of [[A, -0.5], [B, 0.5]]) { T.grup.position.x += a * d[0] / w; T.grup.position.y += a * d[1] / w; }
    }
    this.kini = K;
  }
  static keadaan(acuan, kunci) {
    const L = letak(acuan.tangan, kunci), K = acuan.tangan.map((t, i) => ({ sisi: t.sisi, yakin: t.yakin, dunia: keTubuh(t.dunia), pos: L[i] }));
    if (K.length === 2 && K[0].sisi === K[1].sisi) { const r = K[0].yakin <= K[1].yakin ? 0 : 1; K[r].sisi = K[1 - r].sisi === 'kanan' ? 'kiri' : 'kanan'; }
    if (K.length === 2) {                          // pasangan titik yang berdekatan di foto, dengan bobot menurut dekatnya
      const [A, B] = acuan.tangan.map(t => t.gambar), k = skala(acuan.tangan), P = [];
      for (let i = 1; i < 21; i++) for (let j = 1; j < 21; j++) { const x = (B[j][0] - A[i][0]) * k, y = -(B[j][1] - A[i][1]) * k, b = Math.exp(-(x * x + y * y) / (2 * 0.016 ** 2)); if (b > 0.02) P.push([i, j, b, x, y]); }
      if (P.length) K[0].taut = P;
    }
    return K;
  }
  tampil(acuan, kunci) { this.tuju = null; this._pasang(Pasangan.keadaan(acuan, kunci)); }
  menuju(acuan, kunci, lama = 0.28) { const b = Pasangan.keadaan(acuan, kunci); if (!this.kini) return this._pasang(b); this.tuju = { a: this.kini, b, t: 0, lama }; }
  maju(dt) {
    const g = this.tuju; if (!g) return; g.t = Math.min(1, g.t + dt / g.lama); const e = g.t * g.t * (3 - 2 * g.t);
    this._pasang(g.b.map(h => { const a = g.a.find(x => x.sisi === h.sisi); if (!a) return { ...h, pos: [h.pos[0], h.pos[1] - (1 - e) * 0.12, h.pos[2]] };
      return { ...h, dunia: h.dunia.map((p, i) => p.map((v, k) => a.dunia[i][k] + (v - a.dunia[i][k]) * e)), pos: h.pos.map((v, k) => a.pos[k] + (v - a.pos[k]) * e) }; }));
    if (g.t >= 1) { this.kini = g.b; this.tuju = null; }
  }
  sorot(nilai) { for (const s of ['kanan', 'kiri']) this.t[s].sorot(nilai?.[s] || [0, 0, 0, 0, 0]); }
  buang() { this.t.kanan.buang(); this.t.kiri.buang(); this.grup.removeFromParent(); }
}

const TENANG = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Panggung {
  constructor(kanvas, sistem, { putar = true, jauh = 0.62 } = {}) {
    this.kanvas = kanvas; this.R = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, alpha: true });
    this.R.setPixelRatio(Math.min(devicePixelRatio, 2)); this.R.toneMapping = THREE.ACESFilmicToneMapping; this.R.toneMappingExposure = 1.05;
    this.adegan = new THREE.Scene(); lampu(this.adegan); this.kamera = new THREE.PerspectiveCamera(26, 1, 0.01, 20); this.jauh = jauh;
    this.tangan = new Pasangan(this.adegan, sistem); this.tiap = [];
    if (putar) {
      const o = this.orbit = new OrbitControls(this.kamera, kanvas); o.enablePan = false; o.enableZoom = false; o.enableDamping = true; o.rotateSpeed = 0.9; o.minPolarAngle = 0.5; o.maxPolarAngle = 2.5;
      kanvas.style.touchAction = 'pan-y'; kanvas.classList.add('bisa-putar');
    }
    this.dari(0, true);
    this.amati = new ResizeObserver(() => this.ukur()); this.amati.observe(kanvas.parentElement); this.ukur();
    this.jam = performance.now(); this.hidup = true; this._putar();
  }
  // 0 = dilihat lawan bicara, PI = dilihat dari sisi pemeraga sendiri
  dari(sudut, langsung = false) { this.sudutTuju = sudut; if (langsung || TENANG) { this._letakkan(sudut); this.sudutTuju = null; } }
  _letakkan(a) { this.kamera.position.set(Math.sin(a) * this.jauh, 0.03, Math.cos(a) * this.jauh); this.kamera.lookAt(0, 0, 0); this.orbit?.target.set(0, 0, 0); this.orbit?.update(); }
  jarakPandang(j) { if (j === this.jauh) return; const a = Math.atan2(this.kamera.position.x, this.kamera.position.z); this.jauh = j; this._letakkan(a); }
  ukur() { const w = this.kanvas.parentElement.clientWidth, h = this.kanvas.parentElement.clientHeight; if (!w || !h) return; this.R.setSize(w, h, false); this.kamera.aspect = w / h; this.kamera.fov = 26 * Math.max(1, Math.min(1.7, 1.12 / (w / h))); this.kamera.updateProjectionMatrix(); }
  _putar() {
    if (!this.hidup) return; requestAnimationFrame(() => this._putar());
    const t = performance.now(), dt = Math.min(0.05, (t - this.jam) / 1000); this.jam = t; if (!this.kanvas.isConnected) return this.buang();
    if (this.sudutTuju != null) { const kini = Math.atan2(this.kamera.position.x, this.kamera.position.z); let d = this.sudutTuju - kini; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.01) { this._letakkan(this.sudutTuju); this.sudutTuju = null; } else this._letakkan(kini + d * Math.min(1, dt * 7)); }
    this.tangan.maju(dt); for (const f of this.tiap) f(dt, t / 1000); this.orbit?.update(); this.R.render(this.adegan, this.kamera);
  }
  buang() { if (!this.hidup) return; this.hidup = false; this.amati.disconnect(); this.orbit?.dispose(); this.tangan.buang(); this.R.dispose(); this.R.forceContextLoss(); }
}

// Gambar kecil untuk kisi huruf dan pilihan kuis: satu perender dipakai bersama, hasilnya disalin ke kanvas biasa
let foto = null;
export function gambarKecil(acuan, kunci, sistem, lebar = 176) {
  if (!foto) { const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; const A = new THREE.Scene(); lampu(A); foto = { R, A, K: new THREE.PerspectiveCamera(26, 1, 0.01, 20), P: new Pasangan(A, sistem), simpan: new Map() }; }
  const id = kunci + sistem + lebar, ada = foto.simpan.get(id), px = Math.round(lebar * Math.min(devicePixelRatio, 2));
  let k = ada; if (!k) {
    foto.R.setSize(px, px, false); foto.P.warna(sistem); foto.P.tampil(acuan, kunci);
    foto.K.position.set(0, 0.02, acuan.tangan.length === 2 ? 0.68 : 0.54); foto.K.lookAt(0, -0.004, 0); foto.R.render(foto.A, foto.K);
    k = document.createElement('canvas'); k.width = k.height = px; k.getContext('2d').drawImage(foto.R.domElement, 0, 0); foto.simpan.set(id, k);
  }
  const hasil = document.createElement('canvas'); hasil.width = hasil.height = px; hasil.getContext('2d').drawImage(k, 0, 0); hasil.setAttribute('aria-hidden', 'true'); return hasil;
}
