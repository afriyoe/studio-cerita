"""Salin media OpenArt (URL https di project.json) ke dalam repo.

Pemakaian:
    python tools/ambil_media.py                 # semua proyek di projects/
    python tools/ambil_media.py projects/<slug> # satu proyek

Untuk tiap shot, field `keyframe` / `clip` yang berupa URL https diunduh ke
media/keyframes/<id>.<ext> atau media/clips/<id>.<ext>, lalu field-nya diganti path relatif.
Field proyek `music_url` (opsional, mis. hasil OpenArt text-to-music) diunduh ke audio/musik.mp3.
URL yang gagal diunduh dibiarkan apa adanya dan dicatat di `note` shot.
"""
import glob
import json
import mimetypes
import os
import sys
import urllib.parse
import urllib.request

EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "video/mp4": ".mp4",
       "video/quicktime": ".mov", "video/webm": ".webm", "audio/mpeg": ".mp3"}
MAX_BYTES = 90 * 1024 * 1024  # batas aman di bawah 100 MB per file GitHub


def is_url(v):
    return isinstance(v, str) and v.startswith(("http://", "https://"))


def download(url, dest_noext, default_ext):
    req = urllib.request.Request(url, headers={"User-Agent": "studio-cerita/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        ctype = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        ext = EXT.get(ctype) or os.path.splitext(urllib.parse.urlparse(url).path)[1].lower() \
            or mimetypes.guess_extension(ctype) or default_ext
        if ext in (".jpeg", ".jpe"):
            ext = ".jpg"
        data = r.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("file lebih dari 90 MB")
    if len(data) < 1000:
        raise ValueError("file terlalu kecil, kemungkinan bukan media")
    path = dest_noext + ext
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    return path


def process(pdir):
    pj = os.path.join(pdir, "project.json")
    if not os.path.exists(pj):
        return 0
    proj = json.load(open(pj, encoding="utf-8"))
    changed = 0
    for sc in proj.get("scenes", []):
        for s in sc.get("shots", []):
            for key, sub, dext in (("keyframe", "keyframes", ".jpg"), ("clip", "clips", ".mp4")):
                url = s.get(key)
                if not is_url(url):
                    continue
                try:
                    path = download(url, os.path.join(pdir, "media", sub, s["id"]), dext)
                    s[key] = os.path.relpath(path, pdir).replace(os.sep, "/")
                    print(f"{proj.get('slug')}/{s['id']} {key} -> {s[key]}")
                except Exception as e:  # noqa: BLE001 - catat lalu lanjut
                    s["note"] = f"gagal salin {key} dari OpenArt: {e}"[:300]
                    s[key] = ""  # URL rusak/kedaluwarsa: kosongkan supaya shot dibuat ulang
                    s["status"] = "menunggu" if key == "keyframe" else ("gambar_siap" if s.get("keyframe") else "menunggu")
                    print(f"! {proj.get('slug')}/{s['id']} {key}: {e}")
                changed += 1
    if is_url(proj.get("music_url")):
        try:
            path = download(proj["music_url"], os.path.join(pdir, "audio", "musik"), ".mp3")
            if not path.endswith(".mp3"):
                os.replace(path, os.path.join(pdir, "audio", "musik.mp3"))
            proj["music"] = "audio/musik.mp3"
            proj.pop("music_url")
            print(f"{proj.get('slug')} musik -> audio/musik.mp3")
        except Exception as e:  # noqa: BLE001
            print(f"! musik: {e}")
        changed += 1
    if changed:
        with open(pj, "w", encoding="utf-8") as f:
            json.dump(proj, f, ensure_ascii=False, indent=1)
    return changed


def main(args):
    dirs = args or sorted(os.path.dirname(p) for p in glob.glob("projects/*/project.json"))
    total = sum(process(d) for d in dirs)
    print(f"selesai, {total} media diproses")


if __name__ == "__main__":
    main(sys.argv[1:])
