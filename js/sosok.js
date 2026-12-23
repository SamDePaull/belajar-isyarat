// Sosok sederhana untuk memperagakan kata bergerak: kepala, badan, lengan, dan dua tangan 3D.
// Posisi dibaca dari video pemeraga: x, y dalam satuan lebar bahu dari tengah bahu; tangan = titik dunia (milimeter).
import * as THREE from 'three';
import { Tangan3D } from './tangan3d.js';
import { WARNA } from './peraga.js';

const BAHU = 0.36, ATAS = 0.27, BAWAH = 0.25, NAIK = -0.02, JARAK = 2.15, TENGAH = 0.02, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TEGAK = V(0, 1, 0);
const campur = (a, b, k) => a + (b - a) * k;

export class Sosok {
  constructor(adegan, sistem) {
    this.grup = new THREE.Group(); adegan.add(this.grup); this.grup.position.y = NAIK;
    const baju = new THREE.MeshStandardMaterial({ color: WARNA[sistem], roughness: 0.95 }), kulit = new THREE.MeshStandardMaterial({ color: 0xb9785a, roughness: 0.75 }), rambut = new THREE.MeshStandardMaterial({ color: 0x2a211f, roughness: 0.9 }), gelap = new THREE.MeshStandardMaterial({ color: 0x2a211f, roughness: 0.5 });
    const pasang = (g, m, x, y, z, s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y > 0.09 ? y - 0.03 : y, z); if (s) o.scale.set(...s); this.grup.add(o); return o; };
    // badan: penampang lonjong yang melebar di bahu
    const profil = [[0.001, -0.62], [0.150, -0.62], [0.146, -0.40], [0.158, -0.20], [0.176, -0.07], [0.160, -0.005], [0.105, 0.030], [0.052, 0.046], [0.001, 0.046]].map(p => new THREE.Vector2(...p));
    const badan = new THREE.SplineCurve(profil).getPoints(40); pasang(new THREE.LatheGeometry(badan.map(p => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), 48), baju, 0, 0, -0.02, [1, 1, 0.58]);
    pasang(new THREE.CylinderGeometry(0.046, 0.052, 0.11, 24), kulit, 0, 0.075, -0.02);
    pasang(new THREE.SphereGeometry(0.098, 40, 28), kulit, 0, 0.215, 0, [0.86, 1.14, 0.95]);
    pasang(new THREE.SphereGeometry(0.103, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.52), rambut, 0, 0.232, -0.014, [0.90, 1.12, 0.98]);
    for (const s of [-1, 1]) { pasang(new THREE.SphereGeometry(0.0085, 16, 12), gelap, s * 0.031, 0.222, 0.086, [1, 1.25, 0.5]); pasang(new THREE.SphereGeometry(0.020, 16, 12), kulit, s * 0.084, 0.212, -0.004, [0.45, 1, 0.8]); pasang(new THREE.CapsuleGeometry(0.0026, 0.017, 4, 8), rambut, s * 0.031, 0.246, 0.084).rotation.z = Math.PI / 2; }
    pasang(new THREE.SphereGeometry(0.011, 16, 12), kulit, 0, 0.198, 0.094, [0.9, 1.2, 1]); pasang(new THREE.CapsuleGeometry(0.0030, 0.026, 4, 8), new THREE.MeshStandardMaterial({ color: 0x8a4a3c, roughness: 0.7 }), 0, 0.168, 0.083).rotation.z = Math.PI / 2;
    this.lengan = {}; for (const s of ['kanan', 'kiri']) {
      const T = new Tangan3D(s, { lengan: WARNA[sistem], terang: 0.2, potong: 0.022 }); T.lengan.visible = false; this.grup.add(T.grup);
      const b = (r1, r2, L, bahan = baju) => { const g = new THREE.CylinderGeometry(r2, r1, L, 24); const m = new THREE.Mesh(g, bahan); this.grup.add(m); return m; }, bola = (r, bahan = baju) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), bahan); this.grup.add(m); return m; };
      this.lengan[s] = { T, atas: b(0.052, 0.044, 1), bawah: b(0.043, 0.034, 1), siku: bola(0.0445), hasta: b(0.0255, 0.0225, 1, kulit), sendi: bola(0.0235, kulit), pundak: bola(0.054), z: null };
    }
  }
  mainkan(kata) { this.kata = kata; this.t = 0; this.jeda = 0; for (const s of ['kanan', 'kiri']) this.lengan[s].z = null; this._pasang(0); }
  maju(dt) {
    if (!this.kata || !this.grup.visible) return; const akhir = this.kata.lama;
    if (this.jeda > 0) { this.jeda -= dt; if (this.jeda <= 0) { this.t = 0; for (const s of ['kanan', 'kiri']) this.lengan[s].z = null; } else return; }
    else this.t += dt * 0.85; if (this.t >= akhir) { this.t = akhir; this.jeda = 0.8; } this._pasang(this.t / akhir);
  }
  _pasang(k) {
    const F = this.kata.kunci, f = k * (F.length - 1), i = Math.min(F.length - 2, Math.floor(f)), e = f - i;
    for (const s of ['kanan', 'kiri']) {
      const L = this.lengan[s], m = s === 'kanan' ? -1 : 1, a = F[i][s], b = F[i + 1][s];
      // tangan yang tidak dipakai menggantung di sisi badan
      const bahu = V(m * BAHU / 2 * 0.94, -0.022, -0.02); let siku, tangan, titik = null;
      const h = a && b ? (n, j) => campur(a[n][j], b[n][j], e) : (a || b) ? (n, j) => (a || b)[n][j] : null;
      if (h) {
        titik = Array.from({ length: 21 }, (_, p) => [h('d', p * 3) / 1000, -h('d', p * 3 + 1) / 1000, -h('d', p * 3 + 2) / 1000]);
        const w = [h('p', 0) * BAHU, -h('p', 1) * BAHU], q = [h('s', 0) * BAHU, -h('s', 1) * BAHU]; siku = V(q[0], q[1], 0); const d1 = Math.hypot(siku.x - bahu.x, siku.y - bahu.y); siku.z = bahu.z + Math.sqrt(Math.max(0, ATAS * ATAS - d1 * d1)) * 0.55;
        const d2 = Math.hypot(w[0] - siku.x, w[1] - siku.y); let z = siku.z + Math.sqrt(Math.max(0.0025, BAWAH * BAWAH - d2 * d2)); z = Math.max(z, w[1] > 0.06 ? 0.135 : 0.115); L.z = L.z == null ? z : campur(L.z, z, 0.25); 
        // letak di video adalah letak di bidang gambar; tangan yang lebih dekat ke kamera digeser supaya tampak di tempat yang sama
        const dekat = 1 - L.z / JARAK; tangan = V(w[0] * dekat, TENGAH + (w[1] - TENGAH) * dekat, L.z);
      } else { siku = V(m * 0.215, -0.29, -0.02); tangan = V(m * 0.225, -0.53, 0.03); }
      L.T.grup.visible = true; const arah = siku.clone().sub(tangan).normalize();
      if (!titik) { titik = L.T.santai ||= [...Array(21)].map((_, p) => [L.T.sendi[p].x, L.T.sendi[p].y, L.T.sendi[p].z]); const D = titik.map(([x, y, z]) => [x * 0.6, -y, z]); L.T.atur(D); } else L.T.atur(titik);
      L.T.grup.position.copy(tangan).sub(L.T.sendi[0]);
      const batang = (o, p, r) => { const d = r.clone().sub(p), n = d.length(); o.position.copy(p).addScaledVector(d, 0.5); o.scale.set(1, n, 1); o.quaternion.setFromUnitVectors(TEGAK, d.normalize()); };
      batang(L.atas, bahu, siku); batang(L.bawah, siku, tangan.clone().addScaledVector(arah, 0.055)); batang(L.hasta, siku, tangan); L.sendi.position.copy(tangan); L.siku.position.copy(siku); L.pundak.position.copy(bahu);
    }
  }
}
