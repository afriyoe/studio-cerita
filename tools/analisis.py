"""Analisis video referensi: refs/<id>/video.* -> lembar frame, statistik potongan, transkrip,
lalu menambahkan tugas "5 ide" ke jobs/chatgpt.json.

Pemakaian: python tools/analisis.py            (semua referensi yang belum dianalisis)
           python tools/analisis.py <ref_id>   (paksa satu referensi)
Butuh: ffmpeg; opsional faster-whisper (untuk transkrip).
"""
import glob, json, os, re, statistics, subprocess, sys, datetime


def sh(*a):
    return subprocess.run(a, capture_output=True, text=True)


def duration(v):
    return float(sh("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v).stdout.strip() or 0)


def cuts(v, dur):
    err = sh("ffmpeg", "-i", v, "-vf", "select='gt(scene,0.25)',showinfo", "-an", "-f", "null", "-").stderr
    t = [float(x) for x in re.findall(r"pts_time:([0-9.]+)", err)]
    t = [x for i, x in enumerate(t) if i == 0 or x - t[i - 1] > 0.3]
    d = [b - a for a, b in zip([0] + t, t + [dur])]
    return len(t), round(statistics.median(d), 2) if d else dur


def sheets(v, dur, outdir, n_sheets=3, cols=4, rows=3):
    per = cols * rows
    total = n_sheets * per
    names = []
    for s in range(n_sheets):
        frames = []
        for k in range(per):
            i = s * per + k
            t = dur * (i + 0.5) / total
            f = os.path.join(outdir, f"_f{i:02d}.jpg")
            sh("ffmpeg", "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", v, "-frames:v", "1", "-vf", "scale=240:-2", f)
            if os.path.exists(f):
                frames.append(f)
        if not frames:
            continue
        name = f"sheet{s + 1}.jpg"
        lst = os.path.join(outdir, "_list.txt")
        with open(lst, "w") as fh:
            fh.writelines(f"file '{os.path.basename(x)}'\n" for x in frames)
        sh("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst,
           "-vf", f"tile={cols}x{rows}:padding=4:color=black", "-frames:v", "1", "-q:v", "4", os.path.join(outdir, name))
        for x in frames + [lst]:
            os.remove(x)
        names.append(name)
    return names


def transcript(v):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return "", ""
    import numpy as np
    # audio diurai sendiri dengan ffmpeg (PyAV di faster-whisper sering tidak cocok versinya)
    try:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", v, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                             capture_output=True, check=True).stdout
    except Exception:
        return "", ""
    audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    if not len(audio):
        return "", ""
    try:
        m = WhisperModel("small", device="cpu", compute_type="int8")
        segs, info = m.transcribe(audio, vad_filter=True)
        return " ".join(s.text.strip() for s in segs), info.language
    except Exception as e:
        print("transkrip gagal:", e)
        return "", ""


def analyse(ref_dir):
    vids = [p for p in glob.glob(os.path.join(ref_dir, "video.*"))]
    if not vids:
        return None
    v = vids[0]
    dur = duration(v)
    n_cut, med = cuts(v, dur)
    sh_names = sheets(v, dur, ref_dir)
    text, lang = transcript(v)
    a = {"duration": round(dur, 1), "cuts": n_cut, "median_shot": med, "sheets": sh_names,
         "transcript": text, "language": lang, "analysed": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
    json.dump(a, open(os.path.join(ref_dir, "analisis.json"), "w"), ensure_ascii=False, indent=1)
    return a


def add_job(ref_id, tema, meta=None):
    path = "jobs/chatgpt.json"
    d = json.load(open(path)) if os.path.exists(path) else {"jobs": []}
    jid = "ide-" + ref_id
    meta = meta or {}
    if meta.get("sumber") == "tiktok":
        sumber, url = f"TikTok @{meta.get('akun', '')}", meta.get("url", "")
    else:
        sumber, url = "video unggahan" + (f": {meta['nama']}" if meta.get("nama") else ""), ""
    if not any(j["id"] == jid for j in d["jobs"]):
        d["jobs"].append({"id": jid, "type": "ide", "ref": ref_id, "tema": tema, "sumber": sumber, "url": url,
                          "status": "menunggu",
                          "created": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")})
    os.makedirs("jobs", exist_ok=True)
    json.dump(d, open(path, "w"), ensure_ascii=False, indent=1)


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    for ref_dir in sorted(glob.glob("refs/*/")):
        rid = os.path.basename(ref_dir.rstrip("/"))
        if only and rid != only:
            continue
        if not only and os.path.exists(os.path.join(ref_dir, "analisis.json")):
            continue
        a = analyse(ref_dir)
        if not a:
            continue
        meta_p = os.path.join(ref_dir, "meta.json")
        meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}
        add_job(rid, meta.get("tema", ""), meta)
        print(f"{rid}: {a['duration']} dtk, {a['cuts']} potongan, median {a['median_shot']} dtk, transkrip {len(a['transcript'])} huruf")


if __name__ == "__main__":
    main()
