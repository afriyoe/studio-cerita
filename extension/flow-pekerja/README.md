# Ekstensi Pekerja Flow (Studio Cerita)

Pengganti Tampermonkey, yang bentrok dengan ekstensi Flow by Pak. Ekstensi ini mengerjakan antrean shot sesuai `PROTOKOL.md`.

## Pasang (sekali)
1. Unduh repo: **Code → Download ZIP**, lalu ekstrak. Folder yang dipakai: `extension/flow-pekerja`.
2. Buka `chrome://extensions`, nyalakan **Developer mode**, klik **Load unpacked**, lalu pilih folder `flow-pekerja`.
3. Buka Flow lewat Flow by Pak, lalu buat atau buka **satu proyek khusus pekerja** (misalnya "Studio Cerita").
4. Klik ikon ekstensi **Pekerja Flow** di toolbar Chrome, isi token pekerja (fine-grained, repo ini saja, *Contents: Read and write*), lalu **Simpan**. Ekstensi tidak menambahkan apa pun ke halaman Flow (PakFlow menyembunyikan tombol generate bila halaman diubah).
5. Klik **Jalan**. Biarkan tab itu terbuka.

## Cara kerja per shot
- `menunggu`: membuat gambar kunci (Nano Banana 2.1, sesuai rasio proyek), mengunggahnya ke `media/keyframes/`, lalu lanjut ke klip.
- `gambar_siap`: gambar kunci dari repo diunggah ke Flow lewat **Upload media**.
- Klip: Video → Frames → frame awal = gambar kunci, model `veo-lite` = Veo 3.1 - Lite dan `omni` = Omni 1.2 Flash, durasi 4/6/8 detik, x1. Hasil MP4 diunggah ke `media/clips/`, lalu status jadi `klip_siap`.
- Kalau gagal, status jadi `gagal` dan alasannya ditulis di `note`. Jeda 45 detik antar-generate. Detak ditulis ke `worker/status.json` tiap menit.

Versi 0.1 belum diuji dengan generate video sungguhan. Pantau shot pertama, dan kalau ada `gagal`, kirim isi `note`-nya ke Claude.

## Aturan PakFlow (dari kode ekstensinya)
- Mode Video: PakFlow selalu memakai **Veo 3.1 - Lite [Lower Priority]** dan menyamarkan labelnya. Pekerja tidak mengganti model video; field `model` di shot diabaikan.
- Tombol kirim disembunyikan selama PakFlow menyetel model atau saat ada 2+ generate berjalan di halaman. Pakai **proyek baru khusus pekerja** supaya generate orang lain tidak ikut menahan.
- Mode Image tidak diatur PakFlow.
