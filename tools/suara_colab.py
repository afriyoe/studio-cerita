"""Buat kandidat suara narator (OmniVoice voice design) lalu unggah ke repo untuk dipilih di dashboard → Suara.

Jalankan di Google Colab (Runtime > GPU T4):
    !wget -q -O suara_colab.py https://raw.githubusercontent.com/afriyoe/studio-cerita/main/tools/suara_colab.py
    %run suara_colab.py

Setiap kandidat membaca kalimat cerita yang sama, supaya mudah dibandingkan. Suara yang kamu pilih di dashboard
disimpan sebagai voice/narator.wav, lalu dipakai sebagai referensi (voice cloning) untuk SEMUA kalimat di SEMUA video,
sehingga suara & gaya bercerita tetap sama dari awal sampai akhir.
"""
import base64, getpass, glob, json, os, subprocess, sys, urllib.request

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "omnivoice", "soundfile"], check=True)
import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

REPO = input("Repo GitHub (pemilik/nama) [afriyoe/studio-cerita]: ").strip() or "afriyoe/studio-cerita"
BRANCH = input("Branch [main]: ").strip() or "main"
TOKEN = getpass.getpass("Token GitHub: ").strip()
API = f"https://api.github.com/repos/{REPO}/contents"

# Kalimat referensi: gaya bercerita, tenang lalu sedikit menegang, ±9 detik
REF_TEXT = ("Dulu, di sebuah kota kecil, ada seorang anak yang selalu menatap langit setiap malam. "
            "Semua orang bilang dia aneh. Tapi suatu malam... langit itu menjawab.")

# Atribut resmi OmniVoice: gender, age (child/teenager/young adult/...), pitch (low..very high pitch)
KANDIDAT = [
    ("cewek-remaja-tinggi", "female, teenager, high pitch"),
    ("cewek-remaja-sangat-tinggi", "female, teenager, very high pitch"),
    ("cewek-muda-tinggi", "female, young adult, high pitch"),
    ("cewek-anak-tinggi", "female, child, high pitch"),
    ("cewek-remaja-sedang", "female, teenager, moderate pitch"),
]
TAKES = 2  # tiap gaya dibuat 2 versi (hasil voice design selalu sedikit berbeda)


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


def put(path, data, msg):
    old = api(path)
    body = {"message": msg, "content": base64.b64encode(data).decode(), "branch": BRANCH}
    if old:
        body["sha"] = old["sha"]
    api(path, "PUT", body)


rows = []
with open("kandidat.jsonl", "w") as f:
    for name, ins in KANDIDAT:
        for t in range(1, TAKES + 1):
            rid = f"{name}-{t}"
            rows.append((rid, ins))
            f.write(json.dumps({"id": rid, "text": REF_TEXT, "language_id": "id", "instruct": ins, "speed": 0.95}) + "\n")
subprocess.run(["omnivoice-infer-batch", "--model", "k2-fsa/OmniVoice", "--test_list", "kandidat.jsonl", "--res_dir", "kandidat"], check=True)

daftar = []
from IPython.display import Audio, display, Markdown  # noqa: E402
for rid, ins in rows:
    wav = sorted(glob.glob(f"kandidat/**/{rid}*.wav", recursive=True))[0]
    a, sr = sf.read(wav, dtype="float32")
    if a.ndim > 1:
        a = a.mean(axis=1)
    a = a / max(1e-6, float(np.abs(a).max())) * 0.9
    sf.write(f"{rid}.wav", a, sr)
    put(f"voice/kandidat/{rid}.wav", open(f"{rid}.wav", "rb").read(), f"Kandidat suara {rid}")
    daftar.append({"id": rid, "file": f"voice/kandidat/{rid}.wav", "instruct": ins})
    display(Markdown(f"**{rid}** · `{ins}`")); display(Audio(f"{rid}.wav"))
put("voice/kandidat.json", json.dumps({"ref_text": REF_TEXT, "kandidat": daftar}, ensure_ascii=False, indent=1).encode(), "Daftar kandidat suara")
print(f"SELESAI: {len(daftar)} kandidat diunggah. Pilih satu di dashboard → Suara.")
