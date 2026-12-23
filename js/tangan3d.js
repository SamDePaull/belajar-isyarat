// Tangan 3D: satu permukaan mulus yang dibentuk dari medan jarak (SDF), lalu ditekuk mengikuti 21 titik tangan
// hasil pelacakan foto atau video asli. Diadaptasi dari mesin Tangan Kosmik.
import * as THREE from 'three';

const PANGKAL = [[-0.026, 0.092, 0], [-0.003, 0.096, 0.002], [0.019, 0.089, 0], [0.038, 0.077, -0.004]];
const RUAS = [[0.043, 0.027, 0.023], [0.047, 0.031, 0.025], [0.043, 0.029, 0.024], [0.034, 0.022, 0.021]];

// kerangka dasar: tangan kanan terbuka dilihat dari punggung tangan
function titikIstirahat() {
  const P = [[0, 0, 0], [-0.022, 0.020, -0.006], [-0.047, 0.045, -0.012], [-0.066, 0.071, -0.015], [-0.081, 0.094, -0.016]], rad = Math.PI / 180;
  [-13, -3, 7, 18].forEach((renggang, i) => {
    let [x, y, z] = PANGKAL[i], a = 0; const s = Math.sin(renggang * rad), c = Math.cos(renggang * rad); P.push([x, y, z]);
    for (const L of RUAS[i]) { a += 3 * rad; x += s * Math.cos(a) * L; y += c * Math.cos(a) * L; z -= Math.sin(a) * L; P.push([x, y, z]); }
  });
  return P;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAD = [[0.0118, 0.0098, 0.0088, 0.0076], [0.0122, 0.0101, 0.0090, 0.0078], [0.0117, 0.0096, 0.0086, 0.0074], [0.0104, 0.0084, 0.0075, 0.0066]];
const RAD_J = [0.0165, 0.0128, 0.0112, 0.0092];
const TULANG = 16;                                   // 0 = telapak, 1..3 jempol, 4..15 jari

// pose istirahat untuk membentuk permukaan: jari direnggangkan supaya tidak menyatu
const ISTIRAHAT = titikIstirahat().map(p => V(...p));
const RANTAI = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

function kapsul(p, a, b, ra, rb, gepeng = 1) {       // jarak ke kapsul mengerucut
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const px = p.x - a.x, py = p.y - a.y, pz = p.z - a.z;
  const t = Math.max(0, Math.min(1, (px * abx + py * aby + pz * abz) / (abx * abx + aby * aby + abz * abz)));
  const dx = px - abx * t, dy = py - aby * t, dz = (pz - abz * t) * gepeng;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

function jarakJari(p, f) {
  const c = RANTAI[f], r = f === 0 ? RAD_J : RAD[f - 1];
  let d = kapsul(p, ISTIRAHAT[c[0]], ISTIRAHAT[c[1]], r[0], r[1]);
  d = smin(d, kapsul(p, ISTIRAHAT[c[1]], ISTIRAHAT[c[2]], r[1], r[2]), 0.004);
  return smin(d, kapsul(p, ISTIRAHAT[c[2]], ISTIRAHAT[c[3]], r[2], r[3]), 0.004);
}
const LENGAN = [V(0, -0.012, 0), V(0.002, -0.17, 0.004)];
function jarakTelapak(p) {
  const w = ISTIRAHAT[0], o = V();
  let d = 1;
  for (const [i, r] of [[5, 0.0150], [9, 0.0158], [13, 0.0150], [17, 0.0136]]) {
    o.lerpVectors(w, ISTIRAHAT[i], 0.16);
    d = smin(d, kapsul(p, o, ISTIRAHAT[i], 0.0172, r, 1.05), 0.012);
  }
  d = smin(d, kapsul(p, ISTIRAHAT[1], ISTIRAHAT[2], 0.0185, 0.0128), 0.016);        // pangkal jempol
  d = smin(d, kapsul(p, LENGAN[0], LENGAN[1], 0.0205, 0.0300, 1.22), 0.016);
  return d;
}
function jarak(p) {
  let j = 1;
  for (let f = 0; f < 5; f++) j = Math.min(j, jarakJari(p, f));
  return smin(jarakTelapak(p), j, 0.010);
}

const halus = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let BENTUK = null;
function bentukTangan(sel = 0.0026) {               // surface nets: isi grid jarak, sambungkan jadi permukaan
  if (BENTUK) return BENTUK;
  const lo = V(-0.128, -0.150, -0.040), hi = V(0.098, 0.216, 0.036);
  const nx = Math.ceil((hi.x - lo.x) / sel), ny = Math.ceil((hi.y - lo.y) / sel), nz = Math.ceil((hi.z - lo.z) / sel);
  const G = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z), p = V();
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++)
    G[id(x, y, z)] = jarak(p.set(lo.x + x * sel, lo.y + y * sel, lo.z + z * sel));
  const titik = [], idx = [], peta = new Int32Array(nx * ny * nz).fill(-1);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let ax = 0, ay = 0, az = 0, n = 0;
    const s = []; let topeng = 0;
    for (let k = 0; k < 8; k++) { const v = G[id(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; s.push(v); if (v < 0) topeng |= 1 << k; }
    if (topeng === 0 || topeng === 255) continue;
    for (let a = 0; a < 8; a++) for (const sb of [1, 2, 4]) {
      const b = a | sb; if (b === a || (s[a] < 0) === (s[b] < 0)) continue;
      const t = s[a] / (s[a] - s[b]);
      ax += (a & 1) + (sb === 1 ? t : 0); ay += (a >> 1 & 1) + (sb === 2 ? t : 0); az += (a >> 2) + (sb === 4 ? t : 0); n++;
    }
    peta[id(x, y, z)] = titik.length;
    titik.push(V(lo.x + (x + ax / n) * sel, lo.y + (y + ay / n) * sel, lo.z + (z + az / n) * sel));
  }
  const segi = (a, b, c, d, balik) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (balik) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const v = G[id(x, y, z)] < 0;
    if (v !== (G[id(x + 1, y, z)] < 0)) segi(peta[id(x, y - 1, z - 1)], peta[id(x, y, z - 1)], peta[id(x, y, z)], peta[id(x, y - 1, z)], !v);
    if (v !== (G[id(x, y + 1, z)] < 0)) segi(peta[id(x - 1, y, z - 1)], peta[id(x - 1, y, z)], peta[id(x, y, z)], peta[id(x, y, z - 1)], !v);
    if (v !== (G[id(x, y, z + 1)] < 0)) segi(peta[id(x - 1, y - 1, z)], peta[id(x, y - 1, z)], peta[id(x, y, z)], peta[id(x - 1, y, z)], !v);
  }
  const N = titik.length, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), aI = new Float32Array(N * 4), aW = new Float32Array(N * 4), aJ = new Float32Array(N * 4);
  const e = 0.0008, q = V(), d1 = V(), d2 = V();
  titik.forEach((t, i) => {
    t.toArray(pos, i * 3);
    const g = V(jarak(q.copy(t).setX(t.x + e)) - jarak(q.copy(t).setX(t.x - e)), jarak(q.copy(t).setY(t.y + e)) - jarak(q.copy(t).setY(t.y - e)), jarak(q.copy(t).setZ(t.z + e)) - jarak(q.copy(t).setZ(t.z - e))).normalize();
    g.toArray(nor, i * 3);
    let f = 0, df = 1;
    for (let k = 0; k < 5; k++) { const d = jarakJari(t, k); if (d < df) { df = d; f = k; } }
    const c = RANTAI[f].map(k => ISTIRAHAT[k]), tl = 1 + f * 3;
    d1.subVectors(c[1], c[0]).normalize(); d2.subVectors(c[2], c[1]).normalize();
    const d3 = V().subVectors(c[3], c[2]).normalize();
    const dekat = 1 - halus(0.001, 0.012, df);
    const w0 = f === 0 ? 0.020 : 0.009;
    const s0 = halus(-w0, w0, q.subVectors(t, c[0]).dot(d1)) * dekat;
    const s1 = halus(-0.0065, 0.0065, q.subVectors(t, c[1]).dot(V().addVectors(d1, d2).normalize()));
    const s2 = halus(-0.0055, 0.0055, q.subVectors(t, c[2]).dot(V().addVectors(d2, d3).normalize()));
    aI.set([0, tl, tl + 1, tl + 2], i * 4);
    aW.set([1 - s0, s0 * (1 - s1), s0 * s1 * (1 - s2), s0 * s1 * s2], i * 4);
    // data gambar: jari ke-, jarak sepanjang jari 0..1, geser samping dari sumbu jari (m), kedekatan ke jari
    const L = [c[0].distanceTo(c[1]), c[1].distanceTo(c[2]), c[2].distanceTo(c[3])], LT = L[0] + L[1] + L[2];
    let best = 9, along = 0, sisi = 0, o = 0;
    for (let k = 0; k < 3; k++) {
      const ab = V().subVectors(c[k + 1], c[k]), h = q.subVectors(t, c[k]).dot(ab) / ab.lengthSq(), hh = Math.max(k ? 0 : -1, Math.min(k === 2 ? 1.6 : 1, h));
      const dd = V().copy(c[k]).addScaledVector(ab, hh).distanceTo(t);
      if (dd < best) { best = dd; along = (o + hh * L[k]) / LT; sisi = (t.x - c[k].x - ab.x * hh) * (ab.y / ab.length()) - (t.y - c[k].y - ab.y * hh) * (ab.x / ab.length()); }
      o += L[k];
    }
    aJ.set([f, along, sisi, s0], i * 4);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aTulang', new THREE.BufferAttribute(aI, 4));
  geo.setAttribute('aBobot', new THREE.BufferAttribute(aW, 4));
  geo.setAttribute('aJari', new THREE.BufferAttribute(aJ, 4));
  geo.setIndex(idx);
  // pastikan segitiga menghadap keluar
  const A = titik[idx[0]], B = titik[idx[1]], C = titik[idx[2]];
  const n = V().subVectors(B, A).cross(V().subVectors(C, A));
  if (n.dot(V(nor[idx[0] * 3], nor[idx[0] * 3 + 1], nor[idx[0] * 3 + 2])) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; geo.setIndex(idx); }
  geo.boundingSphere = new THREE.Sphere(V(0, 0.04, 0), 0.4);
  return (BENTUK = geo);
}

const VERT_KEPALA = /* glsl */`
  attribute vec4 aTulang, aBobot, aJari;
  uniform mat4 uTulang[${TULANG}];
  varying vec3 vRest, vNRest; varying vec4 vJari;
  mat4 tulang() { return uTulang[int(aTulang.x)] * aBobot.x + uTulang[int(aTulang.y)] * aBobot.y + uTulang[int(aTulang.z)] * aBobot.z + uTulang[int(aTulang.w)] * aBobot.w; }
`;
const FRAG_KEPALA = /* glsl */`
  varying vec3 vRest, vNRest; varying vec4 vJari;
  uniform vec3 uKulit, uSorot; uniform float uJari[5], uTerang, uPotong;
`;

export class Tangan3D {
  constructor(sisi, { kulit = 0xb9785a, lengan = 0x2f6fd0, terang = 0.46, potong = 0.075 } = {}) {
    this.sisi = sisi;
    this.grup = new THREE.Group();
    this.kulit = new THREE.Group();                 // dicermin untuk tangan kiri
    if (sisi === 'kiri') this.kulit.scale.x = -1;
    this.grup.add(this.kulit);
    this.u = { uTulang: { value: Array.from({ length: TULANG }, () => new THREE.Matrix4()) }, uKulit: { value: new THREE.Color(kulit) },
      uSorot: { value: new THREE.Color(0xffc400) }, uTerang: { value: terang }, uPotong: { value: potong }, uJari: { value: [0, 0, 0, 0, 0] } };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_KEPALA)
        .replace('#include <beginnormal_vertex>', 'mat4 mT = tulang(); vRest = position; vNRest = normal; vJari = aJari; vec3 objectNormal = normalize(mat3(mT) * normal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = (mT * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_KEPALA)
        .replace('#include <color_fragment>', `
          if (vRest.y < -uPotong) discard;                    // sisanya tertutup lengan baju
          float punggung = smoothstep(.05, .45, vNRest.z), jariA = step(.5, vJari.w), al = vJari.y;
          // telapak lebih terang daripada punggung tangan, supaya arah tangan mudah dibaca
          vec3 warna = mix(mix(uKulit, vec3(1., .60, .40), uTerang), uKulit, smoothstep(-.35, .35, vNRest.z));
          float kuku = jariA * punggung * smoothstep(.86, .885, al) * (1. - smoothstep(1.0, 1.02, al)) * (1. - smoothstep(.0045, .0056, abs(vJari.z)));
          warna = mix(warna, mix(uKulit, vec3(1., .90, .84), .72), kuku);
          float lipat = jariA * (1. - punggung) * (1. - smoothstep(.004, .012, min(abs(al - .46), abs(al - .74))));
          warna *= 1. - lipat * .16;
          int j = int(vJari.x + .5); float sorot = 0.; for (int i = 0; i < 5; i++) if (i == j) sorot = uJari[i];
          warna = mix(warna, uSorot, sorot * jariA * smoothstep(.0, .12, al) * .82);
          diffuseColor.rgb = warna;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .32, kuku);');
    };
    mat.customProgramCacheKey = () => 'tangan-isyarat';
    this.mesh = new THREE.Mesh(bentukTangan(), mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    this.kulit.add(this.mesh);
    this._lengan(lengan);
    this.balik = this._rangka(ISTIRAHAT).map(m => m.clone().invert());
    this.sendi = Array.from({ length: 21 }, () => V());
    this.atur(titikIstirahat());
  }

  _lengan(warna) {                                  // lengan baju berwarna sistem isyaratnya
    const g = new THREE.CylinderGeometry(0.0375, 0.050, 0.20, 32, 1, true); g.translate(0, -0.160, 0); g.scale(1, 1, 0.86);
    this.lengan = new THREE.Group();
    this.bahanLengan = new THREE.MeshStandardMaterial({ color: warna, roughness: 0.9, side: THREE.DoubleSide });
    const manset = new THREE.TorusGeometry(0.0378, 0.0050, 12, 40); manset.rotateX(Math.PI / 2); manset.scale(1, 1, 0.86); manset.translate(0, -0.061, 0);
    for (const x of [g, manset]) { const m = new THREE.Mesh(x, this.bahanLengan); m.frustumCulled = false; this.lengan.add(m); }
    this.kulit.add(this.lengan);
  }
  warnaLengan(w) { this.bahanLengan.color.set(w); }
  sorot(nilai) { nilai.forEach((v, i) => { this.u.uJari.value[i] = v; }); }
  buang() { this.mesh.material.dispose(); this.bahanLengan.dispose(); this.lengan.children.forEach(m => m.geometry.dispose()); }

  // kerangka tiap tulang (posisi pangkal + arah) dari 21 titik; panjang ruas selalu tetap supaya bentuk tangan rapi
  _rangka(P) {
    const X = V().subVectors(P[17], P[5]), Y = V().add(P[5]).add(P[9]).add(P[13]).add(P[17]).multiplyScalar(0.25).sub(P[0]).normalize();
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    const Z = V().crossVectors(X, Y);
    const M = [new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(P[0])];
    for (const c of RANTAI) for (let k = 0; k < 3; k++) {
      const y = V().subVectors(P[c[k + 1]], P[c[k]]).normalize();
      const acuan = c === RANTAI[0] ? V().copy(X).addScaledVector(Z, 0.6) : X;
      const x = V().copy(acuan).addScaledVector(y, -acuan.dot(y));
      if (x.lengthSq() < 1e-5) x.copy(Z).cross(y); x.normalize();
      M.push(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)).setPosition(P[c[k]]));
    }
    return M;
  }

  // titik: 21 titik koordinat "tubuh" apa adanya (tangan kiri dicermin di sini)
  // siku: arah dari pergelangan ke siku (boleh kosong)
  atur(titik, siku = null) {
    const m = this.sisi === 'kiri' ? -1 : 1;
    const S = titik.map(p => V(p[0] * m, p[1], p[2]));
    // telapak kaku: ambil arah dari titik, posisi pangkal jari dari bentuk dasar
    const X = V().subVectors(S[17], S[5]), Y = V().add(S[5]).add(S[9]).add(S[13]).add(S[17]).multiplyScalar(0.25).sub(S[0]).normalize();
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    const T = new THREE.Matrix4().makeBasis(X, Y, V().crossVectors(X, Y));
    const T0 = this._rangka(ISTIRAHAT)[0].clone().setPosition(0, 0, 0).invert();
    T.multiply(T0);
    const P = [V()];
    RANTAI.forEach((c, f) => {
      const a = f === 0 ? V(-0.022, 0.020, -0.008) : V(...PANGKAL[f - 1]);
      P[c[0]] = a.applyMatrix4(T);
      const L = f === 0 ? [1, 2, 3].map(k => ISTIRAHAT[c[k]].distanceTo(ISTIRAHAT[c[k - 1]])) : RUAS[f - 1];
      for (let k = 0; k < 3; k++) P[c[k + 1]] = V().subVectors(S[c[k + 1]], S[c[k]]).normalize().multiplyScalar(L[k]).add(P[c[k]]);
    });
    this._rangka(P).forEach((M, i) => this.u.uTulang.value[i].multiplyMatrices(M, this.balik[i]));
    for (let i = 0; i < 21; i++) this.sendi[i].copy(P[i]).setX(P[i].x * m);
    // lengan baju mengikuti arah telapak, atau arah siku kalau diketahui
    const arah = siku ? V(-siku[0] * m, -siku[1], -siku[2]).normalize() : Y.clone();
    this.lengan.quaternion.setFromUnitVectors(V(0, 1, 0), arah);
  }
}
