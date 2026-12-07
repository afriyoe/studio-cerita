# Studio Cerita

Dashboard untuk membuat video cerita vertikal (gaya animasi 3D blok): naskah, storyboard per shot, antrean Google Flow, dan hasil video, semuanya tersimpan di repo ini.

```
Dashboard (GitHub Pages)  ──baca/tulis──►  repo (project.json, gambar, klip, video)
                                               ▲                 │
Worker VPS Windows (Flow + Tampermonkey) ──────┘                 ▼
                                       GitHub Action "Rakit video" → output/*.mp4
Colab (OmniVoice) ── narasi → audio/vo.wav + audio/timing.json
```

## Isi repo

| Path | Isi |
|---|---|
| `index.html` | Dashboard (dibuka lewat GitHub Pages) |
| `projects/index.json` | Daftar proyek |
| `projects/<slug>/project.json` | Naskah, gaya, karakter, kalimat → shot (prompt, model, status) |
| `projects/<slug>/media/keyframes/` | Gambar kunci per shot |
| `projects/<slug>/media/clips/` | Klip dari Flow per shot |
| `projects/<slug>/audio/` | `vo.wav`, `timing.json`, opsional `ref_<mood>.wav` dan `musik.mp3` |
| `projects/<slug>/output/` | Video jadi |
| `tools/rakit.py` | Merakit klip + narasi + teks per kata jadi MP4 9:16 |
| `tools/narasi_colab.py` | Membuat narasi OmniVoice di Colab, langsung dari/ke repo |
| `.github/workflows/rakit.yml` | Action "Rakit video" (dipicu dari dashboard) |
| `PROTOKOL.md` | Aturan main untuk worker Flow di VPS |
| `userscript/cerita-chatgpt.user.js` | Pekerja ChatGPT (Tampermonkey): 5 ide, naskah, storyboard |
| `jobs/chatgpt.json` | Antrean tugas untuk pekerja ChatGPT |
| `ideas/` | Hasil 5 ide per permintaan |
| `refs/<id>/` | Video referensi + hasil analisis (`analisis.json`, `sheet1-3.jpg`) |
| `tools/analisis.py`, `.github/workflows/analisis.yml` | Analisis video referensi |

## Pemasangan (sekali)

1. **GitHub Pages:** Settings → Pages → *Deploy from a branch* → `main` / `(root)`. Dashboard akan ada di `https://<pemilik>.github.io/<repo>/`.
2. **Token dashboard:** buat fine-grained token (Settings → Developer settings → Fine-grained tokens), hanya untuk repo ini, dengan izin *Contents: Read and write* dan *Actions: Read and write*. Masukkan di dashboard → **Pengaturan**. Token hanya disimpan di browsermu.
3. **Actions:** Settings → Actions → General → *Workflow permissions* → **Read and write**.

## Ide cerita otomatis (pekerja ChatGPT)

1. Di VPS, pasang Tampermonkey, lalu buka
   `https://raw.githubusercontent.com/<pemilik>/<repo>/main/userscript/cerita-chatgpt.user.js` → **Install**.
2. Login ChatGPT, lalu buka **`https://chatgpt.com/?cerita`**. Panel kuning muncul di kanan bawah. Klik **atur** untuk mengisi repo dan token pekerja (fine-grained, repo ini saja, *Contents: Read and write*).
   Biarkan tab ini terbuka 24 jam. ChatGPT biasa (tanpa `?cerita`) tidak terpengaruh.
3. Di dashboard → **Ide cerita**, isi tema (opsional), lalu:
   - **tanpa video**: tugas "5 ide" langsung masuk antrean;
   - **dengan video referensi** (maks 45 MB): Action *Analisis referensi* membuat 3 lembar frame, statistik potongan, dan transkrip. Setelah itu tugas 5 ide masuk antrean otomatis, dan ChatGPT menerima lembar frame dan transkripnya sebagai referensi gaya.
   - **dari akun TikTok**: daftarkan username atau link profil di kartu *Akun TikTok referensi*. Action *Referensi TikTok* (yt-dlp) mengambil video paling banyak ditonton di antara 15 video terbaru yang belum pernah dipakai, menganalisisnya, lalu membuat tugas 5 ide. Bisa dijalankan manual, atau otomatis tiap hari (centang *Otomatis tiap hari*). Video TikTok-nya tidak disimpan di repo; yang disimpan hanya lembar frame dan analisis.
   - Tokoh utama semua cerita baru adalah **Orna** (bisa diganti di *Pengaturan cerita*). Isi juga penampilan avatarnya supaya gambarnya selalu konsisten.
4. Pilih salah satu dari 5 kartu → **Pilih & buat naskah**. ChatGPT menulis 14–16 kalimat narasi dan storyboard 30-an shot, lalu proyek baru muncul di halaman Proyek.

## Alur kerja satu video

1. **Naskah:** tab *Naskah*, isi kalimat narasi, mood, speed, dan jeda.
2. **Narasi:** di Colab (GPU T4), jalankan:
   ```
   !wget -q https://raw.githubusercontent.com/<pemilik>/<repo>/main/tools/narasi_colab.py
   %run narasi_colab.py
   ```
3. **Storyboard:** tab *Storyboard*. Pecah tiap kalimat jadi 2–3 shot (sekitar 2,5–3 detik per shot), lalu isi prompt gambar dan prompt gerak.
4. **Klip:** worker di VPS mengambil antrean dan mengisi gambar kunci dan klip. Pantau di tab *Antrean Flow*.
5. **Rakit:** tab *Hasil video* → **Rakit video sekarang**. Shot yang belum punya klip memakai gambar kunci dengan zoom pelan.

## Catatan

- Satu klip Veo 3.1 Lite (4/6/8 detik) = 10 kredit. Omni Flash 1.2 = 3 kredit/detik di 720p. Perkiraan sisa kredit tampil di tab antrean.
- Field `start` per shot = ambil klip mulai detik ke-X, dan `weight` = porsi durasi shot dalam kalimatnya.
- Repo bisa membesar karena video. Kalau mendekati 1 GB, pindahkan `output/` lama ke GitHub Releases.

## Pekerja Google Flow (Flow by Pak, tanpa Tampermonkey)

Tampermonkey bentrok dengan ekstensi Flow by Pak (Flow tidak mau terbuka), jadi pekerja Flow berjalan sebagai script Python yang mengendalikan Chrome lewat port debug. Tidak ada ekstensi tambahan di halaman Flow.

1. Di VPS: pasang Python, lalu `pip install playwright requests`.
2. Jalankan `tools\buka_chrome_flow.bat`. Di jendela Chrome itu (profil khusus `C:\FlowWorker\chrome`), pasang ekstensi Flow by Pak sekali, login, lalu klik **Launch Google Flow**. Jangan pasang Tampermonkey di profil ini.
3. Buat `tools\flow_pekerja.ini`:
   ```ini
   [pekerja]
   repo = afriyoe/studio-cerita
   token = github_pat_xxx   ; fine-grained, repo ini saja, Contents: Read and write
   ```
4. `python tools\flow_pekerja.py cek` → harus muncul *Repo OK* dan daftar tab.
5. `python tools\flow_pekerja.py rekam` → buka tiap tahap di Flow, ketik nama tahapnya. Struktur halaman + tangkapan layar diunggah ke `worker/rekaman/` (email disamarkan). Dari rekaman ini mode `kerja` (antrean otomatis) dibuat.
