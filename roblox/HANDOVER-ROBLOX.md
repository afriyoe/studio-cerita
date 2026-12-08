# Serah terima: produksi video cerita lewat Roblox Studio (9 Des 2026)

## Kenapa Roblox Studio
Karakter Roblox 100% identik (avatar asli), tanpa kredit/antre Flow. Cara kreator "In This Town": Claude membangun dunia + karakter + script kamera di Studio lewat MCP, lalu Play + rekam layar (lihat riset/panduan.md).

## Status
- Laptop: Roblox Studio, "Aktifkan Studio sebagai server MCP" ON, "MCP Ready". Config Claude desktop (versi Store) sudah berisi `Roblox_Studio` (cmd.exe /c "cd /d C:\Users\rasym\AppData\Local\Roblox && mcp.bat").
- Di sesi 8–9 Des tool MCP Roblox TIDAK muncul (kemungkinan daftar server lokal hanya dibaca saat sesi dibuat). **Sesi baru seharusnya mendapat tool `Roblox_Studio` (run_code, insert_model, dll.).** Kalau tetap tidak ada: jalur cadangan = computer use mengetik di bilah perintah Studio (lambat).
- Loader di bilah perintah (sekali per sesi Studio): `_G.jalan("<nama>")` memuat `roblox/<nama>.lua` dari repo via GitHub API (lihat pemasangan di chat; HttpEnabled=true).

## File di repo (folder roblox/)
- `dunia_tak_terlihat.lua` — dunia dari part (sekolah, lorong, WC+cermin, kelas, kantin, perpus+lorong rahasia, atap, taman lama). Terlihat polos → ganti aset Creator Store.
- `aset.lua` — `_G.cari(q)` (InsertService:GetFreeModels), `_G.pasang(id, cf, parent, nama)` (GetObjects + HAPUS semua script/sound demi keamanan), `_G.lihat(dari, ke)`.
- `uji.lua`, `info.lua`, `cari_bagian.lua`, `cari_banyak.lua` — pasang kandidat, ringkas isi, cari bagian bernama.
- `sutradara.lua` — LocalScript: kamera Scriptable diputar 90° (rekaman diputar jadi 9:16), daftar shot dari ModuleScript, aktor (clone avatar) + animasi + transparansi (efek menghilang), layar hitam 5 dtk di awal.
- `shot/uji_tak_terlihat.lua` — 9 shot uji (kalimat 1–3).
- `pasang_adegan.lua` — buat ReplicatedStorage.CERITA (Aktor dari username: ORNA = **afriyeo**; nama tampil tetap ORNA), ShotList, LocalScript Sutradara; CharacterAutoLoads=false. Wajib `workspace.StreamingEnabled=false`.

## Kandidat aset (sudah diuji pasang, folder workspace.UJI di place)
- Sekolah lengkap 129039861? (lihat bawah) — **116698578200650** "High School Classroom Hallway Locker Vibe RP" (365×42×444, ada kelas, papan, wastafel + cermin di ±(2820..2834, 18, -29) saat dipasang di x=2800).
- WC 129039861 (39×12×51). Kelas 14200694863 kecil, 17101196944 ST LOUIS CLASSROOM (92×45×95).
- Perpus 115760138859379 (kit kecil). Kantin 5807328057. Taman 3699248235 (ayunan, perosotan).
- **NPC pack 14135704605** "Canterbury School students" (420 humanoid) → figuran agar dunia hidup.

## Masalah yang harus dibereskan
1. Animasi aktor tidak jalan di LocalScript → pindahkan aktor ke Script server (Animator server) + RemoteEvent mulai.
2. Interior terlalu terang/polos → pakai aset di atas, atur Lighting per adegan (Future, exposure, warna).
3. Dunia "mati" → figuran berjalan, partikel (debu, daun), kamera handheld halus, perubahan suasana (pagi → sore keemasan di taman).
4. Tombol menu Roblox di pojok saat Play → dipotong dari rekaman.

## Rencana video "Aku bisa menjadi tak terlihat" (15 kalimat, narasi OmniVoice 1.5× di projects/.../audio)
Shot 1–3 dtk, campuran suasana/pendukung/POV/detail/utama (riset/panduan.md). Sera & Bram: tanya username avatar ke pengguna (atau pakai NPC pack). Setelah Play direkam (Xbox Game Bar Win+Alt+R), rekaman diputar 90°, dipotong, disinkron dengan vo.wav (tools/rakit.py atau ffmpeg).
