#!/usr/bin/env python3
"""Jalankan Belajar Isyarat di browser.

    python3 jalan.py          # Windows: py jalan.py
    python3 jalan.py 9000     # pilih port sendiri

Berhenti dengan Ctrl+C. Tidak ada yang perlu di-install selain Python 3.7 ke atas.
"""
import functools
import http.server
import os
import sys
import webbrowser

FOLDER = os.path.dirname(os.path.abspath(__file__))
PORT = 8790


class Berkas(http.server.SimpleHTTPRequestHandler):
    # Di sebagian Windows, .js dikenali sebagai teks biasa dan ditolak browser
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".task": "application/octet-stream"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128                  # bawaannya 5: terlalu kecil, sebagian berkas bisa gagal dimuat
    allow_reuse_address = os.name != "nt"     # di Windows, ini membuat dua server bisa memakai port yang sama


def buka_server(port):
    layani = functools.partial(Berkas, directory=FOLDER)
    for p in range(port, port + 10):          # port sudah dipakai? coba nomor berikutnya
        try:
            return Server(("127.0.0.1", p), layani)
        except OSError:
            continue
    sys.exit(f"Port {port} sampai {port + 9} sudah dipakai semua. Coba: python3 jalan.py 9000")


if __name__ == "__main__":
    server = buka_server(int(sys.argv[1]) if len(sys.argv) > 1 else PORT)
    alamat = f"http://localhost:{server.server_port}/"
    print(f"Belajar Isyarat jalan di {alamat}  (berhenti: Ctrl+C)", flush=True)
    webbrowser.open(alamat)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print()
