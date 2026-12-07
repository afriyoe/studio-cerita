"""Narasi OmniVoice + waktu per kata, langsung dari/ke repo GitHub.

Jalankan di Google Colab (Runtime > GPU T4) dengan satu sel:

    !wget -q https://raw.githubusercontent.com/PEMILIK/REPO/main/tools/narasi_colab.py
    %run narasi_colab.py

Skrip akan menanyakan repo, slug proyek, dan token GitHub (Contents: Read and write),
membaca naskah dari project.json, membuat audio/vo.wav + audio/timing.json, lalu mengunggahnya ke repo.
Suara: kalau ada file projects/<slug>/audio/ref_<mood>.wav (rekaman suaramu, 5-10 detik),
OmniVoice meniru suara & gaya bicaranya per mood; kalau tidak ada, pakai voice.instruct.
"""
import subprocess, sys, os, glob, json, base64, getpass, urllib.request

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "omnivoice", "openai-whisper", "soundfile"], check=True)
import numpy as np
import soundfile as sf

# Bisa diisi lewat %env (snippet dari dashboard → tab Narasi) supaya tidak perlu mengetik.
REPO = os.environ.get("SC_REPO") or input("Repo GitHub (pemilik/nama): ").strip()
SLUG = os.environ.get("SC_SLUG") or input("Slug proyek: ").strip()
BRANCH = os.environ.get("SC_BRANCH") or (input("Branch [main]: ").strip() or "main")
TOKEN = os.environ.get("SC_TOKEN") or getpass.getpass("Token GitHub: ").strip()
API = f"https://api.github.com/repos/{REPO}/contents"


def api(path, method="GET", body=None):
    req = urllib.request.Request(f"{API}/{path}" + (f"?ref={BRANCH}" if method == "GET" else ""), method=method,
                                 data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": f"Bearer {TOKEN}", "Accept": "application/vnd.github+json"})
    try:
        return json.load(urllib.request.urlopen(req))
    except urllib.error.HTTPError as e:
        if e.code == 404 and method == "GET":
            return None
        raise


def get_bytes(path):
    j = api(path)
    if j is None:
        return None
    if j.get("content"):
        return base64.b64decode(j["content"])
    return urllib.request.urlopen(j["download_url"]).read()


def put_bytes(path, data, msg):
    old = api(path)
    body = {"message": msg, "content": base64.b64encode(data).decode(), "branch": BRANCH}
    if old:
        body["sha"] = old["sha"]
    api(path, "PUT", body)


P = f"projects/{SLUG}"
proj = json.loads(get_bytes(f"{P}/project.json"))
voice = proj.get("voice", {})
os.makedirs("ref", exist_ok=True)
refs, ref_text, any_ref = {}, None, None
# 1) suara narator global (dipilih di dashboard → Suara): dipakai untuk SEMUA kalimat agar konsisten
conf = json.loads(get_bytes("config.json") or b"{}")
su = conf.get("suara", {})
if su.get("ref"):
    b = get_bytes(su["ref"])
    if b:
        open("ref/narator.wav", "wb").write(b)
        any_ref = os.path.abspath("ref/narator.wav")
        ref_text = su.get("ref_text") or None
        print("Suara narator:", su.get("label") or su["ref"])
# 2) kalau belum ada, rekaman per mood di proyek (ref_<mood>.wav)
if any_ref is None:
    for mood in {sc["mood"] for sc in proj["scenes"]}:
        b = get_bytes(f"{P}/audio/ref_{mood}.wav")
        if b:
            open(f"ref/{mood}.wav", "wb").write(b)
            refs[mood] = os.path.abspath(f"ref/{mood}.wav")
    any_ref = next(iter(refs.values()), None)
    print("Rekaman referensi:", refs or "tidak ada, pakai suara rancangan:", voice.get("instruct"))


def clean(t):
    out, d = "", 0
    for c in t:
        if c == "[":
            d = 1
        elif c == "]":
            d = 0
        elif not d:
            out += c
    return " ".join(out.split())


with open("vo.jsonl", "w") as f:
    for sc in proj["scenes"]:
        # kecepatan dibatasi supaya gaya bercerita tetap sama dari awal sampai akhir
        # kecepatan = kecepatan dasar (config suara.kecepatan, default 1.12) x variasi kecil per kalimat
        base = float(su.get("kecepatan") or 1.12)
        row = {"id": sc["id"], "text": sc["text"], "language_id": proj.get("language", "id"),
               "speed": round(min(base * 1.06, max(base * 0.95, base * sc.get("speed", 1))), 3)}
        ref = refs.get(sc["mood"]) or any_ref
        if ref:
            row["ref_audio"] = ref
            if ref_text and not refs:
                row["ref_text"] = ref_text
        else:
            row["instruct"] = voice.get("instruct", "male, young adult, low pitch")
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
subprocess.run(["omnivoice-infer-batch", "--model", "k2-fsa/OmniVoice", "--test_list", "vo.jsonl", "--res_dir", "parts"], check=True)

SR = 24000
part = lambda i: sorted(glob.glob(f"parts/**/{i}*.wav", recursive=True))[0]
chunks, spans, T = [], [], 0.0
for sc in proj["scenes"]:
    a, sr = sf.read(part(sc["id"]), dtype="float32")
    if a.ndim > 1:
        a = a.mean(axis=1)
    if sr != SR:
        x = np.linspace(0, len(a) - 1, int(len(a) * SR / sr))
        a = np.interp(x, np.arange(len(a)), a).astype("float32")
    a = a / max(1e-6, float(np.abs(a).max())) * 0.9
    st = T; chunks.append(a); T += len(a) / SR; se = T
    chunks.append(np.zeros(int(sc.get("pause", 0.5) * SR), dtype="float32")); T += sc.get("pause", 0.5)
    spans.append((st, se, T))
sf.write("vo.wav", np.concatenate(chunks), SR)

import whisper
m = whisper.load_model("medium")
words = []
for sc, (a, b, c) in zip(proj["scenes"], spans):
    ws = clean(sc["text"]).split()
    r = m.transcribe(part(sc["id"]), language=proj.get("language", "id"), word_timestamps=True, initial_prompt=clean(sc["text"]))
    got = [w for s in r["segments"] for w in s.get("words", [])]
    if len(got) == len(ws):
        words += [(w, a + g["start"], a + g["end"]) for w, g in zip(ws, got)]
    else:
        L = np.array([len(w) + 2 for w in ws], float)
        e = a + np.concatenate([[0], np.cumsum(L)]) / L.sum() * (b - a)
        words += [(w, float(e[k]), float(e[k + 1])) for k, w in enumerate(ws)]
timing = {"spans": spans, "words": [(w, float(x), float(y)) for w, x, y in words]}

put_bytes(f"{P}/{voice.get('audio', 'audio/vo.wav')}", open("vo.wav", "rb").read(), f"Narasi baru {SLUG}")
put_bytes(f"{P}/{voice.get('timing', 'audio/timing.json')}", json.dumps(timing, ensure_ascii=False).encode(), f"Timing narasi {SLUG}")
print(f"SELESAI: narasi {T:.1f} detik diunggah ke {REPO}/{P}/audio")
from IPython.display import Audio, display
display(Audio("vo.wav"))
