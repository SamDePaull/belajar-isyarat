// Kamera + pelacak tangan (MediaPipe). Pustaka dan model baru diunduh saat latihan kamera pertama kali dibuka.
const ASET = {
  wasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm',
  pustaka: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs',
  tangan: new URL('../model/hand_landmarker.task', import.meta.url).href,
  tubuh: new URL('../model/pose_landmarker_lite.task', import.meta.url).href,
};

class SatuEuro {                                   // One Euro filter: halus saat diam, sigap saat bergerak
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  a(cut, dt) { const r = 2 * Math.PI * cut * dt; return r / (r + 1); }
  f(x, dt) {
    if (this.x === null) return (this.x = x);
    this.dx += this.a(1, dt) * ((x - this.x) / dt - this.dx);
    this.x += this.a(this.min + this.beta * Math.abs(this.dx), dt) * (x - this.x);
    return this.x;
  }
}

export class Pelacak {
  constructor() { this.tangan = []; this.saring = {}; this.idBaru = 1; this.tLalu = 0; this.mintaTubuh = false; this.tubuh = null; this.pendengar = null; }

  async nyalakan(video, pesan) {
    this.video = video;
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('tanpa-kamera'), { sebab: 'tidak-ada' });
    try {
      this.aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
    } catch (e) { throw Object.assign(e, { sebab: e.name === 'NotAllowedError' ? 'ditolak' : e.name === 'NotFoundError' ? 'tidak-ada' : 'dipakai' }); }
    video.srcObject = this.aliran; await video.play();
    await this.siapkan(pesan);
    this.hidup = true; this._putar();
  }
  matikan() { this.hidup = false; this.aliran?.getTracks().forEach(t => t.stop()); this.aliran = null; if (this.video) this.video.srcObject = null; this.tangan = []; this.saring = {}; }

  siapkan(pesan = () => {}) {
    return this.janji ||= new Promise((ok, gagal) => {
      const W = this.kerja = new Worker(new URL('./pelacak_pekerja.js', import.meta.url), { type: 'module' });
      const batal = e => { this.janji = null; W.terminate(); gagal(Object.assign(e, { sebab: 'model' })); };
      let jam = setTimeout(() => batal(new Error('terlalu lama')), 60000);
      W.onerror = e => { clearTimeout(jam); batal(new Error(e.message || 'pekerja gagal dimuat')); };
      W.onmessage = ({ data: d }) => {
        if (d.jenis === 'maju') { clearTimeout(jam); jam = setTimeout(() => batal(new Error('terlalu lama')), 60000); pesan(d.teks, d.k); }
        else if (d.jenis === 'siap') { clearTimeout(jam); ok(); }
        else if (d.jenis === 'gagal') { clearTimeout(jam); batal(new Error(d.pesan)); }
        else if (d.jenis === 'tubuhSiap') { clearTimeout(jam); this._okTubuh?.(); }
        else if (d.jenis === 'tubuhGagal') { clearTimeout(jam); this._gagalTubuh?.(new Error(d.pesan)); }
        else if (d.jenis === 'galat') console.warn('Pelacak:', d.pesan);
        else if (d.jenis === 'hasil') { this.sibuk = false; this.ms = (this.ms || d.lama) * 0.9 + d.lama * 0.1; if (d.r) this._terjemah(d); }
      };
      W.postMessage({ jenis: 'siapkan', aset: ASET });
    });
  }
  async siapkanTubuh() {                           // hanya untuk latihan kata: posisi tangan dibaca terhadap bahu
    await this.siapkan();
    return this.janjiTubuh ||= new Promise((ok, gagal) => { this._okTubuh = ok; this._gagalTubuh = e => { this.janjiTubuh = null; gagal(e); }; this.kerja.postMessage({ jenis: 'tubuh' }); });
  }

  _putar() {
    if (!this.hidup) return;
    requestAnimationFrame(() => this._putar());
    const v = this.video, t = performance.now();
    if (v.readyState < 2 || (this.sibuk && t - this.tKirim < 3000) || v.currentTime === this.vLalu) return;
    this.vLalu = v.currentTime; this.sibuk = true; this.tKirim = t; this.no = (this.no || 0) + 1;
    createImageBitmap(v).then(bmp => this.kerja.postMessage({ jenis: 'bingkai', bmp, t, tubuh: this.mintaTubuh && this.no % 4 === 1 }, [bmp])).catch(() => { this.sibuk = false; });
  }
  _terjemah({ r, t, aspek, tubuh }) {
    if (tubuh) this.tubuh = tubuh.slice(0, 25).map(p => [p.x * aspek, p.y]);
    const sisi = r.handedness || [];
    this.terima((r.landmarks || []).map((lm, i) => ({
      gambar: lm.map(p => [p.x * aspek, p.y, p.z * aspek]), dunia: (r.worldLandmarks?.[i] || lm).map(p => [p.x, p.y, p.z]),
      sisi: sisi[i]?.[0]?.categoryName === 'Right' ? 'kanan' : 'kiri', yakin: sisi[i]?.[0]?.score ?? 0.5 })), t / 1000, aspek);
  }

  // Dipakai kamera dan pengujian: cocokkan id, haluskan, jaga sisi kiri/kanan tetap stabil
  terima(mentah, t, aspek = 4 / 3) {
    const dt = Math.min(0.1, Math.max(1 / 120, t - (this.tLalu || t - 1 / 30))); this.tLalu = t; this.aspek = aspek;
    const lalu = this.tangan, pakai = new Set(), hasil = [];
    for (const h of mentah) {
      let baik = null, jarak = 0.35;
      for (const p of lalu) { if (pakai.has(p.id)) continue; const d = Math.hypot(h.gambar[9][0] - p.asli[0], h.gambar[9][1] - p.asli[1]); if (d < jarak) { jarak = d; baik = p; } }
      const id = baik ? baik.id : this.idBaru++; pakai.add(id);
      const S = this.saring[id] ||= { g: h.gambar.map(() => [new SatuEuro(1.8, 7), new SatuEuro(1.8, 7), new SatuEuro(1.4, 5)]), d: h.dunia.map(() => [new SatuEuro(2.2, 14), new SatuEuro(2.2, 14), new SatuEuro(1.6, 10)]), kanan: 0 };
      S.kanan = Math.max(-1.5, Math.min(1.5, S.kanan + (h.sisi === 'kanan' ? 1 : -1) * (h.yakin ?? 1) * (baik ? 0.12 : 1)));
      hasil.push({ id, asli: h.gambar[9], sisi: S.kanan >= 0 ? 'kanan' : 'kiri',
        gambar: h.gambar.map((p, k) => p.map((v, a) => S.g[k][a].f(v, dt))), dunia: h.dunia.map((p, k) => p.map((v, a) => S.d[k][a].f(v, dt))) });
    }
    for (const k of Object.keys(this.saring)) if (!pakai.has(+k)) delete this.saring[k];
    this.tangan = hasil; this.pendengar?.({ t, aspek, tangan: hasil, mentah, tubuh: this.tubuh });
  }
}
