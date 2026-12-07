# Protokol pekerja

Ada dua pekerja. Pilih per proyek di tab *Naskah* → **Pembuat gambar & video**.

## Google Flow (bawaan) — lewat flow-mcp di laptop

- Laptop menjalankan [flow-mcp](https://github.com/Pho3niX90/flow-mcp) (commit df7b8f4) di `%USERPROFILE%\flow-mcp`, terdaftar di Claude desktop sebagai server `flow`. Pemasangan: `Downloads\StudioCerita\1-PASANG-FLOW.cmd`; tambah akun: `2-TAMBAH-AKUN-FLOW.cmd` (tiap akun profil Chrome sendiri, login manual sekali, tidak ada password tersimpan).
- Dashboard → tab *Antrean OpenArt/Flow* → **Salin perintah untuk Claude** → tempel di chat Claude yang tersambung ke laptop dan punya akses tulis repo.
- Claude: `flow_status` + `flow_accounts`, sebut biaya, tunggu "lanjut", lalu SATU `flow_generate` (video, 9:16, `reference_images` = foto karakter dari repo yang disalin ke `Downloads\StudioCerita\refs`). flow-mcp membagi shot ke semua akun aktif. Job gagal karena kredit habis → `flow_accounts disable` akun itu → `flow_retry`.
- Hasil di `Downloads\StudioCerita\flow-output\<slug>\scene-NN.mp4` → Claude menyalin ke `media/clips/<id>.mp4`, membuat `media/keyframes/<id>.jpg` dari frame pertama, mengubah `clip`/`keyframe`/`status`/`note`, menulis `worker/flow.json` (daftar akun + status), commit & push.
- Tarif Flow (Des 2026): gambar 0; Omni 1.2 Flash 720p 3 kredit/detik (≤10 dtk) lalu 6/detik, 360p sepertiganya; Veo 3.1 Lite 10 (8 dtk).
- Akun Google gratis mendapat tampilan Flow "agent-only" yang belum bisa dikendalikan flow-mcp; akun Google AI Plus/Pro berfungsi (dites 8 Des 2026). Di mode gambar, Flow saat ini tidak menawarkan pilihan rasio (hasil 16:9); video 9:16 berfungsi.

---

# Pekerja OpenArt

Gambar kunci dan klip dibuat oleh **Claude dengan connector OpenArt** (MCP `https://mcp.openart.ai/mcp`). Dashboard dan pekerja hanya berbagi **file di repo**. Tidak ada server lain.

Pekerja Google Flow (ekstensi `extension/flow-pekerja`, `tools/flow_pekerja.py`) sudah **tidak dipakai**. File-nya dibiarkan untuk arsip.

## Cara A — dari chat Claude mana saja (salin/tempel)

1. Dashboard → proyek → tab **Antrean OpenArt** → atur jumlah shot → **Salin perintah untuk Claude**.
2. Buka chat Claude baru, nyalakan connector **OpenArt**, tempel perintahnya.
3. Claude menyebut saldo dan perkiraan kredit, lalu menunggu kamu bilang **lanjut**.
4. Claude membalas dengan blok JSON `{"hasil":[...]}`. Tempel di kotak **Tempel hasil dari Claude** → **Terapkan & simpan**.
5. Action **Simpan media OpenArt** mengunduh URL hasil ke `media/keyframes/` dan `media/clips/`, lalu mengganti URL di `project.json` dengan path file.

## Cara B — sesi Claude yang punya akses tulis ke repo ini

Claude boleh langsung mengedit `projects/<slug>/project.json` dengan aturan yang sama di bawah, lalu commit dan push. URL OpenArt boleh langsung ditulis ke `keyframe` / `clip`: Action yang menyalin file-nya.

## Mengerjakan satu shot

Urutan: per kalimat, shot berstatus `menunggu` (belum ada gambar), `gambar_siap` (tinggal klip), atau `gagal` (ulang).

1. **Gambar kunci** (kalau `keyframe` kosong)
   - Model: `image_model` proyek (bawaan `byte-plus-seedream-5-5`).
   - Mode `image2image` dengan foto referensi karakter yang namanya disebut (`characters[].ref`, atau `config.json → tokoh_utama.ref` untuk tokoh utama) sebagai `visualReferences`, lewat URL `https://raw.githubusercontent.com/<repo>/main/<path>`. Tanpa referensi: `text2image`.
   - Prompt: `style_prefix` + deskripsi karakter yang disebut + `image_prompt`. `aspectRatio` = `aspect` proyek (9:16), 1 gambar.
2. **Klip**
   - Model: field `model` shot (id model OpenArt). Nilai lama `veo-lite` / `omni` → pakai `default_model` proyek (bawaan `vivix-w1`).
   - Mode `image2video`, `startFrame` = handle `resource:<id>` gambar kunci (atau URL-nya), prompt = `motion_prompt`, `duration` = `seconds` (2–15), 1 video, tanpa audio.
3. Tulis hasil: `keyframe` dan `clip` = URL https file hasil, `status` = `klip_siap` (atau `gambar_siap` kalau hanya gambar yang jadi).
4. **Gagal** (ditolak filter, kredit habis, error): `status` = `gagal`, alasan di `note`. Lanjut ke shot berikutnya.

Hasil disimpan di folder OpenArt **Studio Cerita** (project bawaan). Status generate: `openart_creation_get` sampai `COMPLETED`, URL file di `resources[0].url`. Di paket Free, hasil OpenArt bertanda air (watermark).

Selalu ubah **hanya** `status`, `keyframe`, `clip`, dan `note` milik shot yang dikerjakan. Field lain milik dashboard.

## Kredit

Perkiraan di dashboard memakai harga default OpenArt per klip 5 detik (mis. Vivix W1 25, MiniMax H3 Swift 40, Wan 2.7 125) ditambah gambar kunci (Seedream 5.5 13). Klip lebih panjang dihitung sebanding. Saldo sebenarnya: `openart_account_get`. Jangan generate kalau saldo tidak cukup.

## Suara dan musik

- **Narasi (voice over):** tetap OmniVoice di Colab (`tools/narasi_colab.py`). OpenArt belum punya text-to-speech.
- **Musik latar (opsional):** minta Claude membuat musik dengan OpenArt `text-to-music`, lalu isi `music_url` di `project.json` dengan URL hasilnya. Action menyalinnya ke `audio/musik.mp3`, dan `tools/rakit.py` mencampurnya pelan di bawah narasi.
