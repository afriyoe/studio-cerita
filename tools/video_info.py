"""Video info Roblox gaya TikTok: avatar bergerak + caption kata-per-kata + kartu info + narasi.

python tools/video_info.py config.json
config: {
  "vo": "vo.wav", "out": "hasil.mp4",
  "klip": ["a.mp4", ...],            # footage avatar (9:16), dipotong otomatis jadi potongan pendek
  "potong": 2.0,                     # rata-rata panjang potongan (dtk)
  "kalimat": ["...", ...],           # teks narasi per kalimat (untuk mencocokkan kartu)
  "kartu": {"0": "judul.png", ...},  # indeks kalimat -> PNG transparan, tampil selama kalimat itu
  "sorot": ["ORNA", "STORE", "ROBUX"] # kata yang diwarnai kuning
}
Butuh: ffmpeg, faster-whisper (timing kata dari vo.wav).
"""
import json, os, random, subprocess, sys, tempfile
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "aset", "fonts")


def ffp(p):
    """Path untuk filter ffmpeg (aman di Windows: C:\\x -> C\\:/x)."""
    return os.path.abspath(p).replace("\\", "/").replace(":", "\\:")


W, H = 1080, 1920


def sh(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True)


def durasi(f):
    return float(sh("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f).stdout)


def kata_vo(vo):
    from faster_whisper import WhisperModel
    import soundfile as sf
    a, sr = sf.read(vo, dtype="float32")
    if a.ndim > 1:
        a = a.mean(1)
    if sr != 16000:
        import numpy as np
        a = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 16000 / sr)), np.arange(len(a)), a).astype("float32")
    m = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = m.transcribe(a, language="id", word_timestamps=True)
    return [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]


def selaraskan(kalimat, kata):
    """Pakai kata dari naskah (ejaan benar: ORNA STORE, Robux) dengan waktu dari Whisper."""
    import difflib, re
    norm = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
    naskah = [w for k in kalimat for w in k.split()]
    a = [norm(w) for w in naskah]
    b = [norm(w[2]) for w in kata]
    out = [None] * len(naskah)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                out[i1 + k] = (kata[j1 + k][0], kata[j1 + k][1], naskah[i1 + k])
        elif i2 > i1:
            t0 = kata[j1][0] if j1 < len(kata) else (kata[-1][1] if kata else 0)
            t1 = kata[j2 - 1][1] if j2 > j1 else t0 + 0.3 * (i2 - i1)
            step = (t1 - t0) / (i2 - i1)
            for k in range(i2 - i1):
                out[i1 + k] = (t0 + k * step, t0 + (k + 1) * step, naskah[i1 + k])
    return out


def ass_waktu(t):
    h, r = divmod(t, 3600)
    m, s = divmod(r, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def buat_ass(kata, sorot, out):
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: K,Anton,170,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,2,0,1,11,5,2,40,40,520,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    rows = []
    for i, (a, b, w) in enumerate(kata):
        t = w.strip(" ,.!?").upper()
        if not t:
            continue
        akhir = kata[i + 1][0] if i + 1 < len(kata) else b + 0.4
        akhir = max(akhir, a + 0.12)
        warna = "\\c&H004DD8FF&" if any(s in t for s in sorot) else ""
        pop = "{\\fscx70\\fscy70\\t(0,90,\\fscx108\\fscy108)\\t(90,160,\\fscx100\\fscy100)" + warna + "}"
        rows.append(f"Dialogue: 0,{ass_waktu(a)},{ass_waktu(akhir)},K,,0,0,0,,{pop}{t}")
    open(out, "w").write(head + "\n".join(rows) + "\n")


def main():
    cfg = json.load(open(sys.argv[1]))
    tmp = cfg.get("tmp", os.path.join(tempfile.gettempdir(), "video_info"))
    os.makedirs(tmp, exist_ok=True)
    vo = cfg["vo"]
    T = durasi(vo) + 0.6
    random.seed(cfg.get("seed", 7))

    # 1) timing kata & kalimat
    kata = selaraskan(cfg["kalimat"], kata_vo(vo))
    json.dump(kata, open(f"{tmp}/kata.json", "w"), ensure_ascii=False)
    ass = f"{tmp}/caption.ass"
    buat_ass(kata, [s.upper() for s in cfg.get("sorot", [])], ass)
    batas, idx = [], 0
    for k in cfg["kalimat"]:
        n = len(k.split())
        a = kata[min(idx, len(kata) - 1)][0]
        b = kata[max(min(idx + n, len(kata)) - 1, 0)][1]
        batas.append((a, b))
        idx += n

    # 2) latar: potongan pendek dari klip avatar; tiap kalimat boleh memilih rentang klip ("pilih": {i: [klip, mulai, akhir]})
    klip = [(f, durasi(f)) for f in cfg["klip"]]
    pilih = {int(k): v for k, v in cfg.get("pilih", {}).items()}
    tepi = [0.0] + [batas[i + 1][0] for i in range(len(batas) - 1)] + [T]
    pot, i = [], 0
    for si in range(len(tepi) - 1):
        t, t_end = tepi[si], tepi[si + 1]
        while t < t_end - 0.05:
            d = min(t_end - t, random.uniform(cfg.get("potong", 2.0) * 0.7, cfg.get("potong", 2.0) * 1.3))
            if t_end - t - d < 0.6:
                d = t_end - t
            if si in pilih:
                ki, ra, rb = pilih[si]
                f, L = klip[ki]
            else:
                f, L = klip[i % len(klip)]
                ra, rb = 0, L
            mulai = random.uniform(ra, max(ra, min(rb, L) - min(d, rb - ra) - 0.05))
            dd = min(d, L - mulai - 0.05)
            z1, z2 = (1.0, 1.12) if i % 2 == 0 else (1.15, 1.02)
            flip = ",hflip" if (i % 5 == 3) else ""
            o = f"{tmp}/p{i:03d}.mp4"
            n = max(1, int(d * 30))
            zexpr = f"{z1}+({z2}-{z1})*on/{n}"
            # klip lebih pendek dari slot: perlambat sedikit
            lambat = max(1.0, d / max(dd, 0.1))
            sh("ffmpeg", "-y", "-v", "error", "-ss", f"{mulai:.2f}", "-t", f"{dd:.2f}", "-i", f,
               "-vf", f"setpts={lambat:.3f}*PTS,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps=30{flip},"
                      f"zoompan=z='{zexpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps=30,setsar=1",
               "-t", f"{d:.2f}", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", o)
            pot.append(o)
            t += d
            i += 1
    lst = f"{tmp}/list.txt"
    garis = [os.path.abspath(p).replace("\\", "/") for p in pot]
    open(lst, "w").write("".join(f"file '{g}'\n" for g in garis))
    latar = f"{tmp}/latar.mp4"
    sh("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", latar)

    # efek whoosh untuk kartu
    whoosh = f"{tmp}/whoosh.wav"
    sh("ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anoisesrc=d=0.35:c=pink:a=0.5",
       "-af", "highpass=f=600,lowpass=f=6000,afade=t=in:d=0.12,afade=t=out:st=0.15:d=0.2,volume=0.5", whoosh)

    # 3) gabung: latar + kartu (pop-in) + caption + narasi
    ins = ["-i", latar, "-i", vo]
    fc, last, j = [], "[0:v]", 2
    def rentang(k):
        a1, _, b1 = str(k).partition("-")
        return batas[int(a1)][0], batas[int(b1 or a1)][1]
    for si, png in cfg.get("kartu", {}).items():
        a, b = rentang(si)
        b = min(b, a + cfg.get("kartu_maks", 3.2))
        ins += ["-loop", "1", "-t", f"{T:.2f}", "-i", png]
        fc.append(f"[{j}:v]scale=760:-1,format=rgba,fade=t=in:st={a:.2f}:d=0.18:alpha=1,fade=t=out:st={b - 0.15:.2f}:d=0.15:alpha=1[c{j}]")
        fc.append(f"{last}[c{j}]overlay=(W-w)/2:140:enable='between(t,{a:.2f},{b:.2f})'[v{j}]")
        last = f"[v{j}]"
        j += 1
    fc.append(f"{last}ass=filename='{ffp(ass)}':fontsdir='{ffp(cfg.get('fontsdir', FONTS))}'[vout]")
    ins += ["-i", whoosh]
    wi = j
    ks = [rentang(si)[0] for si in cfg.get("kartu", {})]
    if ks:
        fc.append(f"[{wi}:a]asplit={len(ks)}" + "".join(f"[w{k}]" for k in range(len(ks))))
        for k, a in enumerate(ks):
            fc.append(f"[w{k}]adelay={int(max(0, a - 0.1) * 1000)}:all=1[wd{k}]")
        fc.append("[1:a]" + "".join(f"[wd{k}]" for k in range(len(ks))) + f"amix=inputs={len(ks) + 1}:normalize=0[aout]")
    else:
        fc.append("[1:a]anull[aout]")
    sh("ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
       "-t", f"{T:.2f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", cfg["out"])
    print("selesai", cfg["out"], round(T, 1), "dtk")


if __name__ == "__main__":
    main()
