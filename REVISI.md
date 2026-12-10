# Catatan revisi dari Aji (wajib diikuti untuk semua video)

## 8 Des 2026: dari video uji "Desa yang Tidak Punya Bayangan" (360p)

Yang sudah bagus dan harus dipertahankan:
- Animasi dan gaya: **animasi 3D bersih berbentuk blocky** (bukan tampilan game). Disukai.
- Karakter **Orna konsisten** di semua klip berkat `reference_images` (refs/orna.jpg) di setiap shot.

Aturan visual (wajib):
1. Karakter harus **konsisten, tidak boleh beda** antar-klip. Setiap tokoh tetap butuh foto referensi (Orna sudah ada; Nara dan Kakek Sora belum).
2. **Tidak ada nama di atas kepala**, username, nickname, atau tulisan apa pun di dalam gambar.
3. **Tidak ada tampilan game/HP**: tombol exit, bar pemain, menu, HUD, joystick, bingkai layar.
4. Bukan gaya Minecraft, voxel, atau pixel.
5. Prompt jangan memakai kata "Roblox" (memancing tampilan game). Pakai "clean blocky 3D animated film look".

Revisi yang harus diperbaiki:
6. **Klip tidak boleh mengulang dari detik awal** bila narasi lebih panjang dari klip. Jangan batasi jumlah scene. Kalau perlu, **tambah scene baru** atau buat klip lebih panjang.
   - Diperbaiki di `tools/rakit.py`: tidak ada lagi `stream_loop` untuk klip. Durasi dibagi sesuai panjang klip, klip diperlambat maks. ±25%, sisanya ditahan di frame terakhir, dan laporan rakit menandai shot yang kurang.
   - Alur baru: **narasi dibuat dulu**, lalu durasi tiap klip Flow disesuaikan dengan panjang kalimatnya (Omni 1.2 Flash bisa 3–15 dtk) dan scene ditambah bila perlu.
7. **Suara narasi harus benar-benar terdengar dan jelas.** Setiap kandidat suara dan setiap narasi dicek otomatis dengan Whisper sebelum dipakai. Kandidat yang ucapannya tidak jelas tidak dimasukkan ke dashboard.

Suara:
8. Suara harus **konsisten**, satu suara untuk semua kalimat, kecepatan 1,2.
9. Intonasi **tidak boleh seperti AI**: gaya bercerita ala narator TikTok atau film.
10. Kandidat yang disukai: `cewek-dewasa-rendah`, `imut-muda-sedang-1`, `imut-muda-sedang-2`. Yang lain dihapus.
11. Untuk sementara pakai **suara cowok remaja** yang mirip dengan yang disukai, sampai suara final dipilih.

Proses:
12. Video uji pakai **360p** dulu (hemat kredit), 720p setelah disetujui.
13. Sebut biaya kredit sebelum generate berbayar.

## Setelan baku (disetujui 8 Des 2026)
Pakai **Google Flow asli** lewat flow-mcp: Omni 1.2 Flash, 9:16, referensi Orna di tiap shot, gaya "clean blocky 3D animated film", 360p untuk uji dan 720p untuk final. Setelan lengkap ada di `config.json` bagian `flow`.
14. **Klip tanpa dialog.** Veo/Omni bisa menambahkan ucapan bahasa Inggris sendiri (ditemukan di tes PakFlow). Setiap prompt klip wajib memuat: *"No dialogue: nobody speaks, every character keeps the mouth closed, no voices; only quiet ambient sound."* Suara klip tetap dibuang saat rakit, dan yang dipakai hanya narasi bahasa Indonesia.

## Produksi otomatis (1 klik), 8 Des 2026
- Dashboard → proyek → kartu **🚀 Produksi otomatis** → pilih pekerja (Flow asli 360p/720p atau PakFlow 720p) → **Mulai produksi**.
- Pekerja di laptop (`Downloads\StudioCerita\4-PEKERJA-PRODUKSI.cmd`, kode `tools/pekerja_produksi.mjs`) menjalankan: narasi → jumlah & durasi shot disesuaikan dengan panjang kalimat (kalimat panjang = scene tambahan, kalimat pendek = shot lebih sedikit) → klip Flow + referensi tokoh + tanpa dialog → unggah klip & gambar kunci → rakit → selesai.
- Storyboard **tidak lagi selalu 2 shot per kalimat**. Jumlahnya mengikuti narasi (±8 dtk per shot).

- 8 Des: klip Flow dibuat **bersamaan** dengan narasi. Durasi awal diperkirakan dari teks (±0,056 dtk/huruf @1.2); setelah narasi jadi, kalimat yang kurang cukup **ditambah shot di akhir**. Action narasi tidak lagi menyimpan project.json (hindari bentrok).

## Revisi 8 Des (setelah video "Foto keluarga")
15. **Karakter identik:** semua orang yang tampil (termasuk di dalam foto/bingkai/layar) wajib jadi karakter bernama di `characters`. Sebelum klip, pekerja membuat **gambar referensi tiap karakter** (gambar Flow, gratis) → `media/refs/<id>.jpg`, lalu dipakai sebagai reference_images di setiap shot yang menyebut namanya (maks 3, Orna duluan).
16. **Shot maksimal 4 detik**, sebanyak mungkin potongan/transisi (storyboard 3–4 shot per kalimat, 45–60 shot). Semua shot storyboard dipakai; kalimat panjang ditambah shot dengan sudut kamera berbeda. Klip PakFlow 8 dtk dipotong 4 dtk.
17. **Kecepatan narasi 1.3×.**
18. Kredit tidak masalah (PakFlow ±60/klip, ±2.700–3.600 per video).

## Revisi 8 Des (2): variasi shot & riset TikTok
19. Shot tidak selalu tokoh utama: campur suasana/dunia, tokoh pendukung, POV, detail, utama (±40–50% utama). Storyboard memberi `jenis` per shot.
20. Riset gaya akun TikTok terdaftar: Action **Riset gaya TikTok** (`riset.yml`) → `riset/<akun>/<id>/` (potongan.jpg, transkrip, durasi potongan). Ringkasan pelajaran di **`riset/panduan.md`**, otomatis dimasukkan ke prompt ide, naskah, dan storyboard ChatGPT. Perbarui panduan ini bila akun referensi bertambah.

## 21. Aturan nomor 1 video info ORNA STORE (10 Des 2026)
Setiap membahas item, map, game, atau apa pun yang ada aslinya di Roblox (contoh: Fragmented Robloxian, Korblox Deathwalker, RIVALS), ambil dulu gambar resminya (thumbnail katalog / ikon & thumbnail game dari API Roblox) dan jadikan bahan utama video, baik sebagai latar/B-roll maupun overlay kartu. Gambar AI hanya pelengkap.
