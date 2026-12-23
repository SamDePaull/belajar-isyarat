// Pekerja latar: MediaPipe berjalan di sini supaya halaman tidak tersendat. Gambar kamera tidak pernah keluar dari perangkat.
let tangan = null, tubuh = null, siapkanTubuh = null;
const lapor = (teks, k) => postMessage({ jenis: 'maju', teks, k });

async function unduh(url, kira, dari, sampai, teks) {
  const r = await fetch(url); if (!r.ok) throw new Error('Model tidak bisa dimuat (' + r.status + ')');
  if (!r.body?.getReader) return new Uint8Array(await r.arrayBuffer());
  const baca = r.body.getReader(), bagian = []; let n = 0;
  for (;;) { const { done, value } = await baca.read(); if (done) break; bagian.push(value); n += value.length; lapor(teks, dari + (sampai - dari) * Math.min(1, n / kira)); }
  const semua = new Uint8Array(n); let o = 0; for (const b of bagian) { semua.set(b, o); o += b.length; } return semua;
}

onmessage = async e => {
  const d = e.data;
  if (d.jenis === 'siapkan') {
    try {
      const { FilesetResolver, HandLandmarker, PoseLandmarker } = await import(d.aset.pustaka);
      const set = await FilesetResolver.forVisionTasks(d.aset.wasm, true);
      // Pemuat wasm hanya mendaftarkan diri saat pertama kali diimpor; alamatnya dibuat berbeda supaya tiap model (dan percobaan ulang) memuatnya lagi.
      let ke = 0; const pemuat = () => ({ ...set, wasmLoaderPath: set.wasmLoaderPath + (ke++ ? '?ke=' + ke : '') });
      const buat = async (K, model, opsi) => {
        const satu = delegate => K.createFromOptions(pemuat(), { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', ...opsi });
        try { return await satu('CPU'); } catch { return satu('GPU'); }
      };
      const m = await unduh(d.aset.tangan, 7.82e6, 0.2, 0.85, 'Memuat pengenal tangan'); lapor('Menyiapkan kamera', 0.9);
      tangan = await buat(HandLandmarker, m, { numHands: 2, minHandDetectionConfidence: 0.45, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
      siapkanTubuh = async () => { tubuh = await buat(PoseLandmarker, await unduh(d.aset.tubuh, 5.78e6, 0.2, 0.9, 'Memuat pengenal tubuh'), {}); };
      postMessage({ jenis: 'siap' });
    } catch (x) { postMessage({ jenis: 'gagal', pesan: String(x?.message || x) }); }
  } else if (d.jenis === 'tubuh') {
    try { if (!tubuh) await siapkanTubuh(); postMessage({ jenis: 'tubuhSiap' }); } catch (x) { postMessage({ jenis: 'tubuhGagal', pesan: String(x?.message || x) }); }
  } else if (d.jenis === 'bingkai') {
    let r = null, b = null; const a = performance.now();
    try { r = tangan.detectForVideo(d.bmp, d.t); if (d.tubuh && tubuh) b = tubuh.detectForVideo(d.bmp, d.t).landmarks?.[0] || null; } catch (x) { postMessage({ jenis: 'galat', pesan: String(x?.message || x) }); }
    const aspek = d.bmp.width / d.bmp.height; d.bmp.close();
    postMessage({ jenis: 'hasil', t: d.t, aspek, lama: performance.now() - a, tubuh: b, r: r && { landmarks: r.landmarks, worldLandmarks: r.worldLandmarks, handedness: r.handedness || r.handednesses } });
  }
};
