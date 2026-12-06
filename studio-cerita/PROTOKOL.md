# Protokol worker Flow (VPS)

Dokumen ini menjelaskan cara worker di VPS Windows (browser + Google Flow, nanti lewat Tampermonkey) berkomunikasi dengan repo ini. Dashboard dan worker hanya berbagi **file di repo**. Tidak ada server lain.

## Akses

Worker memakai GitHub REST API dengan fine-grained token khusus worker. Izin yang dibutuhkan hanya repo ini, **Contents: Read and write**. Jangan pakai token yang sama dengan dashboard.

## Mencari tugas

1. Baca `projects/index.json` untuk mendapat daftar `slug`.
2. Untuk tiap proyek, baca `projects/<slug>/project.json` lewat API (simpan `sha`-nya).
3. Ambil shot pertama, berurutan per kalimat, yang statusnya:
   - `menunggu`: belum ada gambar kunci. Buat gambar dulu.
   - `gambar_siap`: gambar sudah ada. Buat klip.

   Shot berstatus `klip_siap`, `dikerjakan`, `gagal`, atau `dilewati` dilewati.

## Mengerjakan satu shot

1. **Klaim:** ubah `status` jadi `dikerjakan`, lalu tulis `project.json` dengan `sha` lama. Kalau API membalas **409** (file sudah berubah), baca ulang dan coba lagi.
2. **Gambar kunci** (bila `menunggu`): buat dengan Nano Banana di Flow.
   - Prompt: `style_prefix` + deskripsi karakter yang namanya disebut + `image_prompt`. Rasio sesuai `aspect` (9:16).
   - Unggah hasilnya ke `projects/<slug>/media/keyframes/<shot_id>.jpg`, lalu isi `keyframe` dengan path relatif itu.
3. **Klip:** di Flow, pakai *Frames to Video* dengan gambar kunci sebagai frame awal dan `motion_prompt` sebagai prompt.
   - Model sesuai field `model`: `veo-lite` = Veo 3.1 Lite, `omni` = Omni Flash 1.2.
   - Durasi sesuai `seconds`. Veo Lite hanya mendukung 4, 6, atau 8 detik, jadi pakai nilai terdekat di atasnya.
   - **Jumlah hasil per perintah = 1**, supaya kredit tidak terpotong dua kali.
4. Unggah MP4 ke `projects/<slug>/media/clips/<shot_id>.mp4`. Isi `clip`, lalu set `status` ke `klip_siap`.
5. **Gagal** (ditolak filter, kredit habis, error): set `status` ke `gagal` dan tulis alasannya di `note`. Lanjut ke shot berikutnya.

Selalu ubah **hanya** field `status`, `keyframe`, `clip`, dan `note` milik shot yang dikerjakan. Field lain milik dashboard.

## Detak jantung

Setiap ±1 menit, tulis `worker/status.json`:

```json
{"last_seen": "2026-12-06T12:00:00Z", "current": "anak-tanpa-cahaya/s07a", "message": "membuat klip", "credits_left": 1234}
```

Dashboard menganggap worker **tidak aktif** kalau `last_seen` lebih dari 10 menit lalu.

## Batas wajar

- Jeda minimal 30–60 detik antar-generate, dan berhenti saat kredit habis.
- Otomatisasi Flow mungkin melanggar ketentuan layanan Google. Gunakan dengan risiko sendiri dan dengan kecepatan wajar.
