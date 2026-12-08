"""Riset gaya konten akun TikTok terdaftar (config.json tiktok.akun): ambil video paling banyak ditonton,
analisis potongan/tempo/transkrip + lembar frame, simpan di riset/<akun>/<id>/ (tanpa videonya).

Pemakaian: python tools/riset_tiktok.py [jumlah_per_akun=5] [dicek=30]
"""
import json, os, re, shutil, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import analisis  # noqa: E402
import tiktok_ref as tt  # noqa: E402


def lembar_potongan(v, d, maks=48):
    """Satu frame di tengah tiap potongan (shot), supaya jenis shot bisa dipelajari."""
    dur = analisis.duration(v)
    err = analisis.sh("ffmpeg", "-i", v, "-vf", "select='gt(scene,0.25)',showinfo", "-an", "-f", "null", "-").stderr
    t = [float(x) for x in re.findall(r"pts_time:([0-9.]+)", err)]
    t = [x for i, x in enumerate(t) if i == 0 or x - t[i - 1] > 0.3]
    batas = [0] + t + [dur]
    mid = [(a + b) / 2 for a, b in zip(batas, batas[1:])][:maks]
    frames = []
    for i, m in enumerate(mid):
        f = os.path.join(d, f"_p{i:02d}.jpg")
        analisis.sh("ffmpeg", "-y", "-v", "error", "-ss", f"{m:.2f}", "-i", v, "-frames:v", "1", "-vf", "scale=200:-2", f)
        if os.path.exists(f):
            frames.append(f)
    if frames:
        lst = os.path.join(d, "_list.txt")
        open(lst, "w").writelines(f"file '{os.path.basename(x)}'\n" for x in frames)
        rows = (len(frames) + 7) // 8
        analisis.sh("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst,
                    "-vf", f"tile=8x{rows}:padding=4:color=black", "-frames:v", "1", "-q:v", "4", os.path.join(d, "potongan.jpg"))
        for x in frames + [lst]:
            os.remove(x)
    return [round(b - a, 2) for a, b in zip(batas, batas[1:])]


def main():
    top = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    dicek = int(sys.argv[2]) if len(sys.argv) > 2 else 30
    cfg = json.load(open("config.json", encoding="utf-8"))
    ringkas = []
    for user in [tt.norm_user(a) for a in cfg.get("tiktok", {}).get("akun", []) if tt.norm_user(a)]:
        try:
            vids = tt.list_videos(user, dicek)
        except Exception as e:  # noqa: BLE001
            print(f"@{user} gagal dibaca: {e}"); continue
        for v in sorted(vids, key=lambda v: v["views"] or 0, reverse=True)[:top]:
            d = os.path.join("riset", re.sub(r"[^a-z0-9]+", "-", user.lower()), v["id"])
            if os.path.exists(os.path.join(d, "analisis.json")):
                a = json.load(open(os.path.join(d, "analisis.json")))
            else:
                try:
                    info = tt.download(v["url"], d)
                    a = analisis.analyse(d + "/") or {}
                    vid = [f for f in os.listdir(d) if f.startswith("video.")][0]
                    a["durasi_potongan"] = lembar_potongan(os.path.join(d, vid), d)
                except Exception as e:  # noqa: BLE001
                    print(f"{v['url']} gagal: {e}"); shutil.rmtree(d, ignore_errors=True); continue
                for f in os.listdir(d):
                    if f.startswith("video."):
                        os.remove(os.path.join(d, f))
                a.update(akun=user, url=v["url"], views=info.get("view_count") or v["views"], likes=info.get("like_count"),
                         deskripsi=(info.get("description") or v["title"] or "")[:600])
                json.dump(a, open(os.path.join(d, "analisis.json"), "w"), ensure_ascii=False, indent=1)
            ringkas.append({k: a.get(k) for k in ("akun", "url", "views", "duration", "cuts", "median_shot", "deskripsi")} | {"dir": d})
            print(f"@{user} {v['id']}: {a.get('views')} tayangan, {a.get('duration')} dtk, {a.get('cuts')} potongan, {a.get('median_shot')} dtk/shot")
    os.makedirs("riset", exist_ok=True)
    json.dump(ringkas, open("riset/ringkasan.json", "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
