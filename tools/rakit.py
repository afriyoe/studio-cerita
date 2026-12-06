"""Rakit video akhir dari sebuah proyek.

Pemakaian:
    python tools/rakit.py projects/anak-tanpa-cahaya [nama-output.mp4]

Butuh: ffmpeg (dengan libass), python3, numpy.
Bahan dari project.json:
  - audio/vo.wav + audio/timing.json  (narasi & waktu per kata, dari Colab OmniVoice)
  - tiap shot: clip (mp4 dari Flow) -> dipakai; kalau belum ada, keyframe (gambar) -> zoom pelan;
    kalau belum ada juga -> layar hitam.
Durasi tiap kalimat dibagi ke shot-shotnya sesuai "weight". "start" = mulai dari detik ke-X di klip.
"""
import json, os, sys, shutil, subprocess, datetime

W, H, FPS = 1080, 1920, 30


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


def ts(x):
    h, x = divmod(max(0.0, x), 3600)
    m, x = divmod(x, 60)
    return f"{int(h)}:{int(m):02d}:{x:05.2f}"


def write_ass(words, path, font="Liberation Sans"):
    head = (f"[Script Info]\nScriptType: v4.00+\nPlayResX: {W}\nPlayResY: {H}\n\n[V4+ Styles]\n"
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
            "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
            "MarginR, MarginV, Encoding\n"
            f"Style: Kata,{font},96,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,7,3,5,40,40,0,1\n\n"
            "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    out = []
    for i, (w, a, b) in enumerate(words):
        w = w.strip(" ,.!?;:\"'")
        if not w:
            continue
        nxt = words[i + 1][1] if i + 1 < len(words) else b + 0.4
        end = min(max(b, a + 0.18), nxt if nxt - b < 0.5 else b + 0.3)
        pop = r"{\an5\pos(%d,%d)\fscx80\fscy80\t(0,90,\fscx100\fscy100)}" % (W // 2, int(H * 0.62))
        out.append(f"Dialogue: 0,{ts(a)},{ts(end)},Kata,,0,0,0,,{pop}{w}")
    open(path, "w", encoding="utf-8").write(head + "\n".join(out) + "\n")


def render_shot(src, dur, start, out, k):
    n = max(1, int(round(dur * FPS)))
    if src is None:
        ff("-f", "lavfi", "-i", f"color=c=black:s={W}x{H}:r={FPS}", "-frames:v", str(n),
           "-c:v", "libx264", "-pix_fmt", "yuv420p", out)
    elif src.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
        z = f"1+0.10*on/{n}" if k % 2 == 0 else f"1.10-0.10*on/{n}"
        ff("-loop", "1", "-framerate", str(FPS), "-i", src, "-frames:v", str(n), "-vf",
           f"scale={W*2}:{H*2}:force_original_aspect_ratio=increase,crop={W*2}:{H*2},"
           f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS},format=yuv420p",
           "-c:v", "libx264", "-preset", "veryfast", out)
    else:
        ff("-ss", f"{start:.3f}", "-stream_loop", "-1", "-i", src, "-frames:v", str(n), "-an", "-vf",
           f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},format=yuv420p",
           "-c:v", "libx264", "-preset", "veryfast", out)


def main(pdir, out_name=None):
    proj = json.load(open(os.path.join(pdir, "project.json"), encoding="utf-8"))
    timing = json.load(open(os.path.join(pdir, proj["voice"]["timing"]), encoding="utf-8"))
    spans = timing["spans"]
    words = [tuple(x) for x in timing["words"]]
    if len(spans) != len(proj["scenes"]):
        sys.exit(f"Jumlah kalimat di timing ({len(spans)}) beda dengan naskah ({len(proj['scenes'])}). Buat ulang narasi.")

    tmp = os.path.join(pdir, "_tmp"); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    parts, k, report = [], 0, []
    for sc, (a, _, c) in zip(proj["scenes"], spans):
        shots = sc["shots"]
        wsum = sum(s.get("weight", 1) for s in shots)
        t = a
        for j, s in enumerate(shots):
            dur = (c - a) * s.get("weight", 1) / wsum
            if j == len(shots) - 1:
                dur = c - t
            src = None
            for key in ("clip", "keyframe"):
                if s.get(key) and os.path.exists(os.path.join(pdir, s[key])):
                    src = os.path.join(pdir, s[key]); break
            p = os.path.join(tmp, f"{k:03d}.mp4")
            render_shot(src, dur, float(s.get("start", 0)), p, k)
            report.append(f"{s['id']}: {dur:.1f}s <- {os.path.relpath(src, pdir) if src else 'HITAM'}")
            parts.append(p); t += dur; k += 1

    with open(os.path.join(tmp, "list.txt"), "w") as f:
        f.writelines(f"file '{os.path.basename(p)}'\n" for p in parts)
    vis = os.path.join(tmp, "visual.mp4")
    ff("-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"), "-c", "copy", vis)
    ass = os.path.join(tmp, "caption.ass"); write_ass(words, ass)

    os.makedirs(os.path.join(pdir, "output"), exist_ok=True)
    out_name = out_name or f"video-{datetime.datetime.now():%Y%m%d-%H%M}.mp4"
    out = os.path.join(pdir, "output", out_name)
    vo = os.path.join(pdir, proj["voice"]["audio"])
    music = os.path.join(pdir, "audio", "musik.mp3")
    if os.path.exists(music):
        ff("-i", vis, "-i", vo, "-stream_loop", "-1", "-i", music, "-filter_complex",
           "[2:a]volume=0.12[m];[1:a][m]amix=inputs=2:duration=first[a]", "-map", "0:v", "-map", "[a]",
           "-vf", f"ass={ass}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21",
           "-c:a", "aac", "-b:a", "192k", "-shortest", out)
    else:
        ff("-i", vis, "-i", vo, "-map", "0:v", "-map", "1:a", "-vf", f"ass={ass}", "-c:v", "libx264",
           "-preset", "veryfast", "-crf", "21", "-c:a", "aac", "-b:a", "192k", "-shortest", out)
    shutil.rmtree(tmp, ignore_errors=True)

    # catat ke project.json
    rel = os.path.relpath(out, pdir)
    n_clip = sum(1 for sc in proj["scenes"] for s in sc["shots"] if s.get("clip"))
    n_all = sum(len(sc["shots"]) for sc in proj["scenes"])
    proj.setdefault("outputs", []).insert(0, {"file": rel, "label": f"Rakitan otomatis ({n_clip}/{n_all} shot berupa klip)",
                                              "date": f"{datetime.date.today()}"})
    json.dump(proj, open(os.path.join(pdir, "project.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("\n".join(report)); print("Selesai:", out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
