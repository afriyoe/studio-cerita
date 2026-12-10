# Instalasi VPS Windows Server

Satu pemasang untuk semua alat ORNA STORE / Studio Cerita di VPS Windows Server.

## Cara pasang

1. Di VPS, buka browser dan unduh file ini:
   https://raw.githubusercontent.com/afriyoe/studio-cerita/main/vps/PASANG-SEMUA.cmd
   (simpan ke Desktop, nama file tetap `PASANG-SEMUA.cmd`).
2. Klik kanan `PASANG-SEMUA.cmd` lalu pilih **Run as administrator**.
3. Tunggu sampai selesai (sekitar 10–20 menit). Kalau muncul pertanyaan "Login Flow sekarang?", ketik `y`, lalu login akun Google kamu sendiri di jendela Chrome yang terbuka, buka Google Flow / FlowByPak, buat satu proyek, lalu tutup jendelanya.
4. Buka **Claude desktop**, login, lalu Quit dan buka lagi.
5. Di Claude desktop: tombol **+** lalu **Add folder**, pilih `C:\StudioCerita` dan folder `Downloads`.
6. Klik dua kali `4-PEKERJA-PRODUKSI.cmd` di Desktop. Pertama kali akan minta token GitHub (disimpan di VPS saja).
7. Kembali ke chat Claude dan bilang "VPS sudah terpasang".

Kalau gagal, kirim screenshot pesan GAGAL. Log lengkap ada di `C:\StudioCerita\pasang-semua.log`. Pemasang aman dijalankan ulang.

## Yang terpasang

| Bagian | Lokasi | Kegunaan |
| --- | --- | --- |
| Node.js, Git, Chrome, Python 3.12, FFmpeg | Program Files, `C:\ffmpeg` | Program dasar (lewat winget, atau unduh langsung kalau winget tidak ada) |
| Font Anton + Montserrat | Windows Fonts | Caption dan kartu video |
| Repo studio-cerita | `C:\StudioCerita\studio-cerita` | Script video info, aset (SFX, emoji, backsound, klip Orna), template kartu |
| Paket Python + model whisper | Python | `tools/video_info.py`, `tools/video_info_fx.py`, `tools/kartu.py` |
| flow-mcp (commit df7b8f4) | `%USERPROFILE%\flow-mcp` | Gambar/klip Google Flow & FlowByPak, terdaftar di Claude desktop sebagai server `flow` |
| Hasil Flow | `%USERPROFILE%\Downloads\StudioCerita\flow-output` | Sama seperti di laptop MSI |
| Shortcut Desktop | `4-PEKERJA-PRODUKSI.cmd`, `UPDATE-STUDIO.cmd`, `TAMBAH-AKUN-FLOW.cmd` | Pekerja dashboard, update repo, tambah akun Flow |

## Catatan

- Jangan pasang Tampermonkey di jendela Chrome milik flow-mcp (Flow tidak mau terbuka kalau Tampermonkey aktif). Chrome flow-mcp memakai profilnya sendiri, jadi Tampermonkey di Chrome biasa tetap aman.
- Password dan token tidak pernah disimpan di repo. Login Google dilakukan sendiri di jendela Chrome.
- Setelah ada update script, klik `UPDATE-STUDIO.cmd`.
