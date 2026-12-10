"""Lapisan efek untuk video info (dipakai setelah tools/video_info.py membuat latar.mp4 + caption.ass).

python tools/video_info_fx.py fx.json
fx.json: {
  "latar": ".../latar.mp4", "vo": ".../vo.wav", "ass": ".../caption.ass", "out": "hasil.mp4",
  "vo_gain": 7, "loudness": -11, "musik": {"file": "aset/info/beat_trap_gelap.wav", "vol": 0.22},
  "orna": ["klipA.mp4", ...],      # sumber PiP saat B-roll
  "events": [
    {"tipe":"broll","img":"a.png","t0":8.5,"t1":10.3,"pip":[0,6.0]},   # gambar layar penuh + Orna kecil di pojok
    {"tipe":"phone","site":"site.png","frame":"phone.png","t0":3.4,"t1":6.3},
    {"tipe":"full","img":"no1.png","t0":7.7,"t1":8.4},                    # kartu layar penuh (mis. #1)
    {"tipe":"card","img":"rivals.png","t0":10.3,"t1":12.4},
    {"tipe":"emoji","img":"em.png","t":0.1,"dur":0.9,"x":760,"y":420},
    {"tipe":"flash","t":6.3}, {"tipe":"punch","t":0.0}, {"tipe":"snow","t0":8,"t1":28},
    {"tipe":"sfx","file":"ding.wav","t":4.9,"vol":1.0}
  ]
}
"""
import json, os, subprocess, sys
ASET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "aset")
INFO = os.path.join(ASET, "info")
FONTS = os.path.join(ASET, "fonts")


def ffp(p):
    """Path untuk filter ffmpeg (aman di Windows: C:\\x -> C\\:/x)."""
    return os.path.abspath(p).replace("\\", "/").replace(":", "\\:")


W, H = 1080, 1920


def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode:
        print(r.stderr[-3000:])
        raise SystemExit(1)


def main():
    c = json.load(open(sys.argv[1]))
    T = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", c["latar"]],
                             capture_output=True, text=True).stdout)
    ev = c["events"]
    ins = ["-i", c["latar"], "-i", c["vo"]]
    n = 2
    fc = []

    # punch zoom + getar pada latar
    pun = [e["t"] for e in ev if e["tipe"] == "punch"]
    if pun:
        z = "+".join(f"0.14*exp(-((t-{p:.2f})*7))*gte(t,{p:.2f})" for p in pun)
        sx = "+".join(f"14*sin(t*90)*exp(-((t-{p:.2f})*9))*gte(t,{p:.2f})" for p in pun)
        fc.append(f"[0:v]scale=w='2*trunc({W}*(1+{z})/2)':h='2*trunc({H}*(1+{z})/2)':eval=frame,"
                  f"crop={W}:{H}:x='(iw-{W})/2+({sx})':y='(ih-{H})/2',setsar=1[v0]")
    else:
        fc.append("[0:v]null[v0]")
    cur = "[v0]"

    def lapis(src, enable, x="0", y="0"):
        nonlocal cur
        out = f"[L{len(fc)}]"
        fc.append(f"{cur}{src}overlay=x={x}:y={y}:enable='{enable}':eof_action=pass{out}")
        cur = out

    for e in ev:
        t = e["tipe"]
        if t == "snow":
            ins += ["-stream_loop", "-1", "-t", f"{T:.2f}", "-i", c.get("snow", os.path.join(INFO, "snow.mov"))]
            fc.append(f"[{n}:v]scale={W}:{H},format=rgba,colorchannelmixer=aa=0.85[s{n}]")
            lapis(f"[s{n}]", f"between(t,{e['t0']},{e['t1']})")
            n += 1
        elif t in ("broll", "full"):
            d = e["t1"] - e["t0"]
            ins += ["-framerate", "30", "-loop", "1", "-t", f"{T:.2f}", "-i", e["img"]]
            if t == "broll":
                zz = f"1.0+0.10*max(0,min(1,(on/30-{e['t0']})/{d:.2f}))"
                fc.append(f"[{n}:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},"
                          f"zoompan=z='{zz}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps=30,format=rgba[b{n}]")
            else:
                fc.append(f"[{n}:v]scale={W}:{H},format=rgba[b{n}]")
            lapis(f"[b{n}]", f"between(t,{e['t0']},{e['t1']})")
            n += 1
            if e.get("pip") is not None:
                ki, ss = e["pip"]
                ins += ["-ss", f"{ss:.2f}", "-t", f"{d + 0.1:.2f}", "-i", c["orna"][ki], "-i", c.get("mask", os.path.join(INFO, "pipmask.png"))]
                fc.append(f"[{n}:v]scale=380:676,setsar=1,format=rgba[pv{n}];[pv{n}][{n + 1}:v]alphamerge,"
                          f"setpts=PTS-STARTPTS+{e['t0']:.2f}/TB[p{n}]")
                lapis(f"[p{n}]", f"between(t,{e['t0']},{e['t1']})", x="660", y="1200")
                n += 2
        elif t == "phone":
            d = e["t1"] - e["t0"]
            ins += ["-f", "lavfi", "-t", f"{T:.2f}", "-i", f"color=c=black@0.55:s={W}x{H}:r=30,format=rgba"]
            lapis(f"[{n}:v]", f"between(t,{e['t0']},{e['t1']})")
            n += 1
            ins += ["-framerate", "30", "-loop", "1", "-t", f"{T:.2f}", "-i", e["site"], "-i", c.get("screenmask", os.path.join(INFO, "screenmask.png"))]
            sp = e.get("scroll", 320)
            fc.append(f"[{n}:v]crop=648:1368:0:'min(ih-1368,max(0,(t-{e['t0'] + 0.4:.2f})*{sp}))',format=rgba[sc{n}];"
                      f"[sc{n}][{n + 1}:v]alphamerge[sm{n}]")
            px, py = (W - 700) // 2, 230
            lapis(f"[sm{n}]", f"between(t,{e['t0']},{e['t1']})", x=str(px + 26), y=str(py + 26))
            n += 2
            ins += ["-loop", "1", "-t", f"{T:.2f}", "-i", e["frame"]]
            lapis(f"[{n}:v]", f"between(t,{e['t0']},{e['t1']})", x=str(px), y=str(py))
            n += 1
        elif t == "card":
            ins += ["-loop", "1", "-t", f"{T:.2f}", "-i", e["img"]]
            fc.append(f"[{n}:v]scale=760:-1,format=rgba,fade=t=in:st={e['t0']:.2f}:d=0.15:alpha=1,"
                      f"fade=t=out:st={e['t1'] - 0.15:.2f}:d=0.15:alpha=1[c{n}]")
            lapis(f"[c{n}]", f"between(t,{e['t0']},{e['t1']})", x="(W-w)/2", y=str(e.get("y", 140)))
            n += 1
        elif t == "emoji":
            ins += ["-loop", "1", "-t", f"{T:.2f}", "-i", e["img"]]
            t0, dur = e["t"], e.get("dur", 0.9)
            sz = e.get("size", 230)
            fc.append(f"[{n}:v]format=rgba,scale={sz}:-1,"
                      f"rotate='0.3*sin((t-{t0:.2f})*14)*exp(-max(0,t-{t0:.2f})*3)':c=none:ow='hypot(iw,ih)':oh=ow,"
                      f"fade=t=in:st={t0:.2f}:d=0.08:alpha=1[e{n}]")
            lapis(f"[e{n}]", f"between(t,{t0},{t0 + dur})", x=f"{e.get('x', 760)}-w/2", y=f"{e.get('y', 420)}-h/2")
            n += 1
        elif t == "flash":
            ins += ["-f", "lavfi", "-t", f"{T:.2f}", "-i", f"color=c=white:s={W}x{H}:r=30,format=rgba"]
            a = e["t"]
            fc.append(f"[{n}:v]fade=t=out:st={a:.2f}:d=0.18:alpha=1[f{n}]")
            lapis(f"[f{n}]", f"between(t,{a},{a + 0.18})")
            n += 1
    fc.append(f"{cur}ass=filename='{ffp(c['ass'])}':fontsdir='{ffp(c.get('fontsdir', FONTS))}'[vout]")

    # audio: narasi + efek suara
    sf = [e for e in ev if e["tipe"] == "sfx"]
    # narasi dikeraskan (vo_gain dB) + kompresor biar rata dan jelas
    fc.append(f"[1:a]aformat=channel_layouts=stereo,volume={c.get('vo_gain', 7)}dB,"
              f"acompressor=threshold=0.1:ratio=3:attack=5:release=120:makeup=1.5,asplit=2[vo][vokey]")
    amix = ["[vo]"]
    if c.get("musik"):
        m = c["musik"]
        ins += ["-stream_loop", "-1", "-i", m["file"]]
        # backsound otomatis mengecil saat narasi bicara (ducking)
        fc.append(f"[{n}:a]aformat=channel_layouts=stereo,volume={m.get('vol', 0.25)},"
                  f"afade=t=out:st={T - 1.2:.2f}:d=1.2[mus]")
        fc.append("[mus][vokey]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=300[musd]")
        amix.append("[musd]")
        n += 1
    else:
        fc.append("[vokey]anullsink")
    for k, e in enumerate(sf):
        ins += ["-i", e["file"]]
        fc.append(f"[{n}:a]volume={e.get('vol', 1.0)},adelay={int(e['t'] * 1000)}:all=1[a{k}]")
        amix.append(f"[a{k}]")
        n += 1
    fc.append("".join(amix) + f"amix=inputs={len(amix)}:normalize=0,"
              f"loudnorm=I={c.get('loudness', -11)}:TP=-1:LRA=9,aresample=48000,alimiter=limit=0.85:level=0[aout]")
    run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
         "-t", f"{T:.2f}", "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", c["out"]])
    print("selesai", c["out"])


if __name__ == "__main__":
    main()
