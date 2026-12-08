"""Narasi OmniVoice tanpa Colab (jalan di CPU, dipakai Action narasi.yml).

Semua kalimat dikloning dari SATU suara narator (voice/narator.wav + config.json suara.ref_text, dipilih di
dashboard → Suara), dengan kecepatan yang sama (suara.kecepatan, bawaan 1.2), supaya suara dan gaya bercerita
konsisten dari awal sampai akhir. Waktu per kata dibagi rata menurut panjang kata di tiap kalimat.

    python tools/narasi_omni.py projects/<slug>
"""
import json, os, re, sys, wave

import numpy as np
import torch
from omnivoice import OmniVoice

SR = 24000


def clean(t):
    return " ".join(re.sub(r"\[[^\]]*\]", " ", t or "").split())


def trim(a, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx):
        return a
    return a[max(0, idx[0] - int(0.03 * SR)): idx[-1] + int(0.08 * SR)]


def main(pdir):
    proj = json.load(open(os.path.join(pdir, "project.json"), encoding="utf-8"))
    conf = json.load(open("config.json", encoding="utf-8")) if os.path.exists("config.json") else {}
    su = conf.get("suara", {})
    vcfg = proj.setdefault("voice", {})
    ref_audio = vcfg.get("narator") or su.get("ref") or "voice/narator.wav"
    ref_text = vcfg.get("ref_text") or su.get("ref_text")
    if not os.path.exists(ref_audio) or not ref_text:
        sys.exit("Belum ada suara narator. Pilih dulu di dashboard → Suara.")
    # suara contoh sudah direkam dengan kecepatan tertentu (kandidat: 1.2); kloning meniru tempo itu,
    # jadi kecepatan tambahan = target / kecepatan rekaman contoh
    target = float(vcfg.get("kecepatan") or su.get("kecepatan") or 1.5)
    ref_kec = float(vcfg.get("ref_kecepatan") or su.get("ref_kecepatan") or 1.0)
    speed = target / ref_kec
    out_wav = os.path.join(pdir, vcfg.get("audio", "audio/vo.wav"))
    out_tim = os.path.join(pdir, vcfg.get("timing", "audio/timing.json"))
    os.makedirs(os.path.dirname(out_wav), exist_ok=True)

    torch.set_num_threads(os.cpu_count() or 2)
    global SR
    model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu", dtype=torch.float32)
    SR = int(getattr(model, "sampling_rate", None) or SR)
    prompt = model.create_voice_clone_prompt(ref_audio=ref_audio, ref_text=ref_text)

    # cek kejelasan tiap kalimat dengan Whisper (bila terpasang); ulang maks. 2x bila ucapan tidak cocok naskah
    try:
        import whisper, difflib, tempfile, soundfile as sf
        asr = whisper.load_model("base")
    except Exception:
        asr = None
    norm = lambda t: re.sub(r"[^a-z ]", "", t.lower())

    def jelas(a, text):
        if asr is None:
            return 1.0
        # langsung dari array 16 kHz (tanpa ffmpeg)
        x = np.asarray(a, dtype=np.float32).reshape(-1)
        n16 = int(len(x) * 16000 / SR)
        x16 = np.interp(np.linspace(0, len(x) - 1, n16), np.arange(len(x)), x).astype(np.float32)
        got = asr.transcribe(x16, language="id", fp16=False)["text"]
        return difflib.SequenceMatcher(None, norm(text), norm(got)).ratio()

    # intonasi ala narator TikTok: rentang naik-turun nada diperlebar (OmniVoice cenderung datar)
    into = float(su.get("intonasi", 2.2) if isinstance(su, dict) else 2.2)
    def hidupkan(a, mood):
        k = into + {"tegang": 0.3, "sedih": -0.4}.get(mood, 0.0)
        if k <= 1.01:
            return a
        try:
            import pyworld as pw
            x = np.asarray(a, dtype=np.float64)
            f0, t = pw.harvest(x, SR, f0_floor=70, f0_ceil=500)
            sp, ap = pw.cheaptrick(x, f0, t, SR), pw.d4c(x, f0, t, SR)
            v = f0 > 0
            if v.sum() < 10:
                return a
            med = np.median(f0[v])
            f2 = f0.copy()
            f2[v] = np.clip(med * 1.06 * (f0[v] / med) ** k, 60, 600)
            y = pw.synthesize(f2, sp, ap, SR).astype(np.float32)
            return y / (np.max(np.abs(y)) + 1e-9) * min(0.95, float(np.max(np.abs(a))) + 1e-3)
        except Exception as e:  # noqa: BLE001
            print("intonasi dilewati:", e, flush=True)
            return a

    parts, spans, words, T = [], [], [], 0.0
    for sc in proj["scenes"]:
        text = clean(sc.get("text", ""))
        if not text:
            sys.exit(f"Kalimat {sc['id']} kosong. Isi naskah dulu.")
        best = None
        for coba in range(3):
            a = model.generate(text=text, language="id", voice_clone_prompt=prompt, speed=speed)[0]
            a = trim(np.asarray(a, dtype=np.float32))
            sk = jelas(a, text)
            if best is None or sk > best[0]:
                best = (sk, a)
            if sk >= 0.8:
                break
        sk, a = best
        a = trim(hidupkan(a, sc.get("mood", "tenang")))
        if sk < 0.6:
            print(f"PERINGATAN {sc['id']}: ucapan kurang jelas (skor {sk:.2f})", flush=True)
        dur = len(a) / SR
        st, se = T, T + dur
        parts.append(a)
        # jeda pendek ala narator TikTok (median ±0,3 dtk); kalimat terakhir boleh lebih lama
        pause = min(max(float(sc.get("pause", 0.5)) * 0.5, 0.2), 0.6)
        parts.append(np.zeros(int(pause * SR), dtype=np.float32))
        T = se + pause
        spans.append((round(st, 3), round(se, 3), round(T, 3)))
        ws = text.split()
        bobot = [len(re.sub(r"\W", "", w)) + 1 for w in ws]
        tot, t = sum(bobot), st
        for w, b in zip(ws, bobot):
            d = dur * b / tot
            words.append((w, round(t, 3), round(t + d, 3)))
            t += d
        print(f"{sc['id']}: {dur:.2f} dtk, {len(ws)} kata, jelas {sk:.2f}", flush=True)

    audio = np.concatenate(parts)
    audio = audio / max(1e-6, float(np.max(np.abs(audio)))) * 0.9
    pcm = (audio * 32767).astype("<i2").tobytes()
    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm)
    json.dump({"spans": spans, "words": words, "engine": "omnivoice", "voice": su.get("label", "narator")},
              open(out_tim, "w", encoding="utf-8"), ensure_ascii=False)
    vcfg["engine_last"] = f"omnivoice:{su.get('label', 'narator')}"
    json.dump(proj, open(os.path.join(pdir, "project.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"SELESAI: narasi {T:.1f} detik, {len(words)} kata -> {out_wav}")


if __name__ == "__main__":
    main(sys.argv[1])
