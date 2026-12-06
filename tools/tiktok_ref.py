"""Ambil video referensi dari akun TikTok yang terdaftar di config.json, analisis, lalu buat tugas 5 ide.

Pemakaian:
    python tools/tiktok_ref.py [akun|acak] [tema] [--jadwal]
      akun   : username (tanpa @), link profil, atau "acak" (default)
      --jadwal: dipanggil dari jadwal harian; hanya jalan kalau config tiktok.otomatis_harian = true

Video yang dipilih: yang paling banyak ditonton di antara N video terbaru akun itu (config tiktok.jumlah_dicek),
dan belum pernah dipakai (refs/tiktok_used.json).
Butuh: yt-dlp, ffmpeg; opsional faster-whisper.
"""
import datetime, json, os, random, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import analisis  # noqa: E402

CONFIG = "config.json"
USED = "refs/tiktok_used.json"
STATUS = "refs/tiktok_status.json"


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def norm_user(s):
    s = (s or "").strip()
    m = re.search(r"tiktok\.com/@([\w.\-]+)", s)
    if m:
        return m.group(1)
    return s.lstrip("@").split("/")[0].split("?")[0]


def status(ok, msg, **kw):
    os.makedirs("refs", exist_ok=True)
    json.dump({"waktu": now(), "ok": ok, "pesan": msg, **kw}, open(STATUS, "w"), ensure_ascii=False, indent=1)
    print(("OK: " if ok else "GAGAL: ") + msg)


def list_videos(user, n):
    import yt_dlp
    opts = {"quiet": True, "skip_download": True, "extract_flat": True, "playlistend": n, "ignoreerrors": True}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(f"https://www.tiktok.com/@{user}", download=False)
    vids = []
    for e in (info or {}).get("entries") or []:
        if not e:
            continue
        vid = str(e.get("id") or "")
        url = e.get("url") or e.get("webpage_url") or f"https://www.tiktok.com/@{user}/video/{vid}"
        if vid:
            vids.append({"id": vid, "url": url, "views": e.get("view_count"), "title": e.get("title") or e.get("description") or ""})
    # mode cepat kadang tidak membawa jumlah tonton: lengkapi satu per satu
    if vids and all(v["views"] is None for v in vids):
        with yt_dlp.YoutubeDL({"quiet": True, "skip_download": True, "ignoreerrors": True}) as ydl:
            for v in vids:
                d = ydl.extract_info(v["url"], download=False) or {}
                v["views"] = d.get("view_count") or 0
                v["title"] = d.get("description") or d.get("title") or v["title"]
    return vids


def download(url, out_dir):
    import yt_dlp
    os.makedirs(out_dir, exist_ok=True)
    opts = {"quiet": True, "outtmpl": os.path.join(out_dir, "video.%(ext)s"), "format": "mp4/best",
            "merge_output_format": "mp4", "max_filesize": 60 * 1024 * 1024}
    with yt_dlp.YoutubeDL(opts) as ydl:
        d = ydl.extract_info(url, download=True)
    return d or {}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    scheduled = "--jadwal" in sys.argv
    cfg = json.load(open(CONFIG, encoding="utf-8")) if os.path.exists(CONFIG) else {}
    tt = cfg.get("tiktok", {})
    if scheduled and not tt.get("otomatis_harian"):
        print("Jadwal harian dimatikan di config.json, selesai.")
        return
    accounts = [norm_user(a) for a in tt.get("akun", []) if norm_user(a)]
    want = norm_user(args[0]) if args and args[0] not in ("", "acak") else ""
    tema = args[1] if len(args) > 1 else ""
    if want:
        user = want
    elif accounts:
        user = random.choice(accounts)
    else:
        status(False, "Belum ada akun TikTok terdaftar. Tambahkan di dashboard → Ide cerita.")
        return

    used = json.load(open(USED)) if os.path.exists(USED) else {"ids": []}
    try:
        vids = list_videos(user, int(tt.get("jumlah_dicek", 15)))
    except Exception as e:  # noqa: BLE001
        status(False, f"Gagal membaca akun @{user}: {e}", akun=user)
        return
    fresh = [v for v in vids if v["id"] not in used["ids"]]
    if not fresh:
        status(False, f"Tidak ada video baru di @{user} ({len(vids)} video dicek, semua sudah pernah dipakai atau akun tidak terbaca).", akun=user)
        return
    pick = max(fresh, key=lambda v: v["views"] or 0)

    rid = f"tt-{re.sub(r'[^a-z0-9]+', '-', user.lower())}-{pick['id']}"
    rdir = os.path.join("refs", rid)
    try:
        d = download(pick["url"], rdir)
    except Exception as e:  # noqa: BLE001
        status(False, f"Gagal mengunduh {pick['url']}: {e}", akun=user)
        return
    meta = {"tema": tema, "sumber": "tiktok", "akun": user, "url": pick["url"],
            "deskripsi": (d.get("description") or pick["title"] or "")[:600],
            "views": d.get("view_count") or pick["views"], "likes": d.get("like_count"), "created": now()}
    json.dump(meta, open(os.path.join(rdir, "meta.json"), "w"), ensure_ascii=False, indent=1)
    a = analisis.analyse(rdir + "/")
    # video milik orang lain tidak disimpan di repo (repo publik): cukup lembar frame + analisis
    for f in os.listdir(rdir):
        if f.startswith("video."):
            os.remove(os.path.join(rdir, f))
    analisis.add_job(rid, tema, meta)
    used["ids"].append(pick["id"])
    json.dump(used, open(USED, "w"), indent=1)
    status(True, f"Referensi dari @{user}: video {pick['id']} ({meta['views'] or '?'} tayangan, {a['duration'] if a else '?'} dtk). Tugas 5 ide dibuat.",
           akun=user, ref=rid)


if __name__ == "__main__":
    main()
