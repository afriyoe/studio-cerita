"""Narasi otomatis (tanpa GPU) dengan suara neural Microsoft Edge, langsung di GitHub Action.

Pemakaian:
    python tools/narasi_edge.py projects/<slug> [suara]

Suara: project.json voice.edge_voice > config.json suara.edge_voice > id-ID-GadisNeural (wanita). Pilihan lain: id-ID-ArdiNeural (pria).
Kecepatan: voice.kecepatan / config suara.kecepatan (bawaan 1.2), sama untuk semua kalimat kecuali kecepatan_tetap=false.
Hasil sama dengan narasi_colab.py: audio/vo.wav (24 kHz mono) + audio/timing.json
  {"spans": [[mulai, akhir_suara, akhir_jeda], ...], "words": [[kata, mulai, akhir], ...]}
Waktu per kata diambil dari WordBoundary milik layanan TTS, jadi tidak perlu Whisper.
Butuh: pip install edge-tts, ffmpeg.
"""
import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile
import wave

SR = 24000


def clean(t):
    """Buang tag suara seperti [sigh] yang dipakai OmniVoice."""
    return " ".join(re.sub(r"\[[^\]]*\]", " ", t or "").split())


def rate_str(base, speed):
    v = base if speed == 1.0 else min(base * 1.06, max(base * 0.95, base * speed))
    pct = round((v - 1) * 100)
    return f"{pct:+d}%"


async def synth(text, voice, rate, mp3):
    import edge_tts
    words = []
    com = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    with open(mp3, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                a = ch["offset"] / 1e7
                words.append((ch["text"], a, a + ch["duration"] / 1e7))
    return words


def to_pcm(mp3):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                         check=True, capture_output=True).stdout
    return out


def lead_silence(pcm, thr=300):
    """Detik hening di awal (layanan TTS menaruh sedikit jeda sebelum kata pertama)."""
    import array
    a = array.array("h", pcm)
    for i, v in enumerate(a):
        if abs(v) > thr:
            return i / SR
    return 0.0


def main(pdir, voice=None):
    proj = json.load(open(os.path.join(pdir, "project.json"), encoding="utf-8"))
    conf = json.load(open("config.json", encoding="utf-8")) if os.path.exists("config.json") else {}
    su = conf.get("suara", {})
    vcfg = proj.setdefault("voice", {})
    # urutan: argumen > setelan proyek (voice.edge_voice / voice.kecepatan) > config.json suara > bawaan
    voice = voice or vcfg.get("edge_voice") or su.get("edge_voice") or "id-ID-GadisNeural"
    base = float(vcfg.get("kecepatan") or su.get("kecepatan") or 1.3)
    tetap = vcfg.get("kecepatan_tetap", su.get("kecepatan_tetap", True))  # True: semua kalimat sama cepat
    out_wav = os.path.join(pdir, vcfg.get("audio", "audio/vo.wav"))
    out_tim = os.path.join(pdir, vcfg.get("timing", "audio/timing.json"))
    os.makedirs(os.path.dirname(out_wav), exist_ok=True)

    pcm_all, spans, words, T = bytearray(), [], [], 0.0
    with tempfile.TemporaryDirectory() as tmp:
        for sc in proj["scenes"]:
            text = clean(sc.get("text", ""))
            if not text:
                sys.exit(f"Kalimat {sc['id']} kosong. Isi naskah dulu.")
            mp3 = os.path.join(tmp, sc["id"] + ".mp3")
            ws = asyncio.run(synth(text, voice, rate_str(base, 1.0 if tetap else float(sc.get("speed", 1))), mp3))
            pcm = to_pcm(mp3)
            # potong hening awal supaya jeda antar-kalimat sesuai field pause
            cut = max(0.0, lead_silence(pcm) - 0.05)
            pcm = pcm[int(cut * SR) * 2:]
            dur = len(pcm) / 2 / SR
            st = T
            pcm_all += pcm
            T += dur
            se = T
            pause = float(sc.get("pause", 0.5))
            pcm_all += b"\x00\x00" * int(pause * SR)
            T += pause
            spans.append((round(st, 3), round(se, 3), round(T, 3)))
            for w, a, b in ws:
                words.append((w, round(st + max(0.0, a - cut), 3), round(st + max(0.0, b - cut), 3)))
            print(f"{sc['id']}: {dur:.2f} dtk, {len(ws)} kata")

    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(pcm_all))
    json.dump({"spans": spans, "words": words, "engine": "edge-tts", "voice": voice},
              open(out_tim, "w", encoding="utf-8"), ensure_ascii=False)
    vcfg["engine_last"] = f"edge-tts:{voice}"
    json.dump(proj, open(os.path.join(pdir, "project.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"SELESAI: narasi {T:.1f} detik, {len(words)} kata -> {out_wav}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
