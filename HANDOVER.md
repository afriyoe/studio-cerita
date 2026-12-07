# Handover Studio Cerita — 8 Des 2026

Pemilik: Aji Afriyo (afriyoe). Repo: `afriyoe/studio-cerita` (publik). Dashboard: https://afriyoe.github.io/studio-cerita/

## Status: alur lengkap sudah jalan

Video uji `projects/uji-pekerja/output/video-20261207-1725.mp4` (1080×1920, 8,7 dtk, 3 klip, narasi Ardi, teks per kata) dibuat ujung ke ujung.

| Langkah | Cara | Status |
|---|---|---|
| 1. Ide & naskah | Pekerja ChatGPT di VPS (Tampermonkey `userscript/cerita-chatgpt.user.js` v1.4.0, tab `chatgpt.com/?cerita`) atau tulis di tab Naskah | Pekerja ChatGPT **tidak aktif** sejak ±7 Des |
| 2. Storyboard | Tab Storyboard (prompt gambar + gerak per shot) | OK |
| 3. Klip video | **Google Flow** via flow-mcp di laptop (bawaan) atau OpenArt via connector | Flow OK (dites) |
| 4. Voice over | Tab Narasi → **Buat narasi otomatis** (Action `narasi.yml`, edge-tts `id-ID-ArdiNeural`/`GadisNeural`) atau Colab OmniVoice (kloning) | Otomatis OK (dites) |
| 5. Rakit | Tab Hasil → Rakit (Action `rakit.yml`, `tools/rakit.py`) | OK (dites) |

## Google Flow (pekerja utama)

- Laptop **MSI** (Windows, user `rasym`), Claude desktop versi Microsoft Store. flow-mcp (Pho3niX90/flow-mcp, commit `df7b8f4`, kode sudah diaudit) di `C:\Users\rasym\flow-mcp`.
- Terdaftar sebagai server MCP `flow` di **`C:\Users\rasym\AppData\Local\Claude-Data\claude_pzs8sxrjxfjjc\claude_desktop_config.json`** (lokasi config Claude versi ini; folder ini tidak boleh diubah Claude sendiri, user menjalankan skrip). Muat ulang: menu ☰ → Pengembang → "Muat ulang konfigurasi MCP".
- Di sesi Claude yang tersambung ke laptop, tool-nya `mcp__remote-devices__flow__*` (bila belum muncul: RefreshMcpTools). Tool lain lewat `flow_call` (mis. `flow_new_project`, `flow_accounts`, `flow_agent_images`).
- Akun aktif: `main` = akun **Google AI Plus** (akun gratis sebelumnya mendapat tampilan "agent-only" yang tidak bisa dikendalikan). Proyek Flow "Dec 08 - 00:00" (dibuat untuk Studio Cerita).
- Hasil Flow: `C:\Users\rasym\Downloads\StudioCerita\flow-output\<slug>\scene-NN.mp4`. Folder `Downloads` dan `flow-mcp` sudah diberi akses ke sesi lama (sesi baru mungkin perlu minta lagi).
- Skrip di `Downloads\StudioCerita\`: `1-PASANG-FLOW.cmd`, `2-TAMBAH-AKUN-FLOW.cmd` (tambah akun, login manual, tanpa password tersimpan), `3-PERBAIKI-FLOW.cmd` (daftarkan ulang config), `refs\orna.jpg`.
- Terbukti: video `aspect_ratio 9:16` + `reference_images` foto Orna → konsisten. Omni 1.2 Flash 360p 4 dtk = 4 kredit. Gambar 0 kredit tapi **mode gambar tidak punya pilihan rasio** (hasil 16:9) → gambar kunci diambil dari frame pertama klip.
- Tarif Flow: Omni 1.2 Flash 720p 3 kredit/dtk (≤10 dtk) lalu 6/dtk; 360p sepertiganya; Veo 3.1 Lite 10 (8 dtk).
- Rotasi akun: flow-mcp membagi shot ke semua akun aktif; job gagal karena kredit → `flow_accounts disable` → `flow_retry`. **Belum dites dengan >1 akun.** Status akun ditulis Claude ke `worker/flow.json` (tampil di tab Antrean).
- Syarat jalan: Chrome khusus Flow terbuka, laptop tidak tidur. Rencana: pindah ke VPS Windows nanti.

## Dashboard (index.html, GitHub Pages)

- Per proyek: bar alur 6 langkah, tab Naskah (pilih pekerja Flow/OpenArt, model, resolusi), Storyboard, **Antrean** (salin perintah untuk Claude; Flow: Claude menulis langsung ke repo; OpenArt: tempel JSON hasil), Narasi, Hasil video (rakit, musik latar, proses GitHub).
- Narasi & rakit dipicu file permintaan (`projects/<slug>/audio/narasi.request.json`, `projects/<slug>/rakit.request.json`) → token cukup *Contents: Read and write*.
- Pengaturan → **Cek koneksi** (repo, token, 6 Action, pekerja ChatGPT).
- **User belum mengisi token GitHub** di dashboard (tanpa token hanya baca).

## Action di repo

`rakit.yml`, `narasi.yml`, `simpan-media.yml` (unduh URL OpenArt ke `media/`), `analisis.yml` (video referensi), `tiktok.yml` (referensi TikTok, jadwal 08:17 WIB bila `config.json tiktok.otomatis_harian`). Semua commit sebagai `studio-bot`.

## OpenArt (cadangan)

Connector "Openart MCP" (akun afriyoee@gmail.com, paket Free, **sisa 2 kredit**, hasil bertanda air). Folder OpenArt "Studio Cerita". Shot u01a proyek uji masih klip OpenArt bertanda air (bisa diulang lewat Flow ±4 kredit).

## Sisa pekerjaan / ide berikutnya

1. User isi token GitHub di dashboard → Cek koneksi.
2. Tes rotasi akun Flow setelah user membeli akun tambahan (beli 1 dulu untuk tes).
3. Aktifkan lagi pekerja ChatGPT di VPS, atau tambahkan opsi "naskah + storyboard oleh Claude" di halaman Ide cerita.
4. Ulang u01a lewat Flow agar tanpa watermark.
5. Pindah flow-mcp ke VPS Windows (pakai `1-PASANG-FLOW.cmd` yang sama; cek lokasi config Claude di sana).
6. Repo lama `afriyoe/ornakuy-roblox-story-video` masih ada; penghapusan menunggu user verifikasi email GitHub (Settings → Delete).

## Aturan kerja yang disepakati

- Tanya/sebut biaya kredit sebelum generate berbayar; gambar Flow gratis.
- Jangan simpan password akun Google; login akun Flow selalu manual oleh user.
- Komunikasi dalam Bahasa Indonesia, singkat.
