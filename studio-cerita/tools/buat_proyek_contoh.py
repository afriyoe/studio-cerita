# Membuat projects/anak-tanpa-cahaya/project.json (proyek contoh, 15 kalimat, 34 shot)
import json, os

STYLE = ("Roblox-style 3D game render, blocky avatar characters with simple flat faces, smooth plastic "
         "materials, soft global illumination and gentle shadows, glowing bloom effects, vivid saturated "
         "colors, cinematic depth of field, vertical 9:16 composition, no text, no logos.")

CHARS = [
    {"id": "raka", "name": "Raka", "ref": "",
     "desc": "12-year-old blocky boy avatar, messy black hair, yellow hoodie, dark blue jeans, white sneakers, simple round face"},
    {"id": "ayah", "name": "Ayah", "ref": "",
     "desc": "blocky adult man avatar, short gray mustache, navy railway guard uniform with orange safety vest, navy cap"},
]

# (id, mood, speed, pause, teks, [ (gambar, gerak, model, detik) ... ])
S = [
 ("s01", "tenang", 0.95, 0.5, "Di kota ini, setiap anak menerima cahayanya di ulang tahun kedua belas. Ada yang bisa terbang. Ada yang bisa memanggil petir.", [
   ("Wide establishing shot of a sunny blocky town park with tall buildings, many blocky kids playing", "Slow aerial drone push-in over the park", "veo-lite", 8),
   ("A blocky kid floating in the air surrounded by a pink glowing aura, other kids looking up amazed", "The kid rises higher, aura pulses softly, sparkles drift", "veo-lite", 8),
   ("A blocky kid holding crackling blue lightning in his open hand, close-up, park background", "Lightning arcs between his fingers, he grins, camera slowly circles", "omni", 4),
 ]),
 ("s02", "tenang", 0.95, 0.7, "Aku sudah menunggu hari itu seumur hidupku. Lilin kutiup... dan tidak terjadi apa-apa.", [
   ("Raka at a birthday party in a garage with balloons and bunting, white cake with twelve lit candles, family around", "Raka leans in and blows out the candles, smoke curls up", "veo-lite", 8),
   ("Close-up of Raka staring at his open hands after blowing the candles, hopeful", "He waits, nothing happens, his smile slowly fades", "veo-lite", 6),
 ]),
 ("s03", "sedih", 0.95, 0.5, "Besoknya, satu sekolah tahu. Mereka memanggilku, Anak Tanpa Cahaya.", [
   ("School playground, classmates pointing and laughing at Raka, one classmate floating with a pink aura", "Slow orbit, classmates laugh and point", "veo-lite", 6),
   ("Raka walking away alone down a school hallway, head down, back view", "Slow dolly following Raka from behind", "veo-lite", 4),
 ]),
 ("s04", "sedih", 0.88, 0.5, "[sigh] Malam itu aku duduk di dekat rel kereta. Tempat Ayah bekerja sebagai penjaga palang.", [
   ("Night, quiet railway crossing near small houses, crossing barrier and small guard booth with warm light", "Slow sideways dolly, fireflies drift", "veo-lite", 6),
   ("Raka sitting alone on a bench beside the tracks at night, side view, city lights far away", "Gentle breeze moves the grass, Raka sighs", "veo-lite", 6),
 ]),
 ("s05", "sedih", 0.88, 0.6, "Ayah bilang, ada cahaya yang datang terlambat, Raka. Bukan berarti tidak datang.", [
   ("Ayah sitting next to Raka on the bench, his hand on Raka's shoulder, warm lantern light", "Ayah turns to Raka with a gentle smile", "veo-lite", 6),
   ("Close-up of Raka looking up at his father, lantern light on his face", "Raka slowly looks up, eyes hopeful", "veo-lite", 4),
 ]),
 ("s06", "sedih", 0.92, 0.8, "Aku ingin percaya. Tapi setiap malam aku menatap langit, dan langit tidak pernah menjawab.", [
   ("Top-down view of Raka lying on a grassy hill at night", "Camera slowly rises away from Raka", "veo-lite", 6),
   ("Night sky full of stars over small blocky houses, seen from the hill", "Stars twinkle gently, slow tilt up", "veo-lite", 4),
 ]),
 ("s07", "tegang", 0.9, 0.8, "Sampai malam badai itu datang.", [
   ("Huge dark storm clouds rolling over the blocky city skyline, moon half covered, purple lightning inside the clouds", "Time-lapse of clouds swallowing the moon", "omni", 3),
 ]),
 ("s08", "tegang", 1.05, 0.4, "Awan hitam menelan bulan. Seluruh kota padam. Dan anehnya, cahaya semua orang ikut hilang.", [
   ("High view of the blocky city at night during a storm, windows lit", "Lights switch off in a wave across the city", "veo-lite", 6),
   ("Close-up of a blocky kid's glowing hands as the glow flickers out in the rain", "The glow fades to nothing", "veo-lite", 4),
 ]),
 ("s09", "tegang", 1.05, 0.4, "Yang bisa terbang jatuh ke atap. Yang bisa memanggil petir hanya bisa menatap tangannya sendiri.", [
   ("Rainy rooftop at night, a blocky kid with a fading pink aura drifting down onto the roof", "Slow-motion landing on the wet roof", "omni", 4),
   ("A blocky kid on the rooftop staring at his hands as small blue sparks die out, rain", "Sparks fizzle out, he looks shocked", "omni", 4),
 ]),
 ("s10", "tegang", 1.08, 0.6, "Lalu aku mendengarnya. Kereta malam terakhir. Remnya mati. Dan jembatan di depannya runtuh diterjang banjir.", [
   ("Raka in the dark rain turning his head toward a distant sound", "Raka turns his head sharply, rain falls", "veo-lite", 4),
   ("Night passenger train with bright headlights speeding on rails in heavy rain", "Train rushes toward the camera, sparks from the wheels", "omni", 4),
   ("Bridge over a flooding river at night, its middle section collapsing", "Bridge section crumbles into rushing water", "omni", 4),
 ]),
 ("s11", "tenang", 0.9, 0.6, "Semua orang punya cahaya, dan semua orang kehilangannya. Tapi aku... tidak pernah punya apa-apa untuk hilang.", [
   ("Blocky kids huddled on dark rooftops in the rain, no glow anywhere", "Slow pan across the dark city", "veo-lite", 6),
   ("Close-up of Raka in the dark rain, determined face, wet hair", "Slow push-in on his face", "veo-lite", 6),
   ("Raka's hands clenching into fists in the rain, close-up", "Fists clench tight", "veo-lite", 4),
 ]),
 ("s12", "tegang", 1.12, 0.3, "Aku berlari menembus gelap. Aku tidak butuh cahaya untuk tahu jalan ini. Setiap malam aku duduk di sini.", [
   ("Raka starting to run on a dirt path beside the tracks in the dark rain, low angle", "Raka sprints toward the camera, puddles splash", "omni", 4),
   ("Raka's sneakers splashing through puddles beside the rails, close-up", "Fast tracking shot of running feet", "veo-lite", 4),
   ("Raka running past the empty bench by the railway at night", "Camera pans as he runs past the bench", "veo-lite", 4),
 ]),
 ("s13", "tegang", 1.1, 0.9, "Tuas pengalih jalur itu berat sekali. Kutarik dengan seluruh tenagaku, dan kereta itu berbelok, tepat sebelum jembatan.", [
   ("Raka gripping a big railway switch lever beside the tracks with both hands, rain", "Raka strains and pulls the lever down", "omni", 4),
   ("Close-up of railway rails shifting at a switch junction at night", "The rails slide into the new position", "veo-lite", 4),
   ("The night train veering onto the side track just before the broken bridge", "Train turns onto the side track and rushes past", "omni", 4),
 ]),
 ("s14", "tenang", 0.88, 0.7, "[surprise-oh] Saat kereta berhenti, aku melihat tanganku. Bercahaya. Redup, biru, seperti bintang pertama setelah hujan.", [
   ("The stopped train releasing steam on the side track at night, rain easing", "Steam drifts, the train settles", "veo-lite", 4),
   ("Close-up of Raka looking down at his hands glowing soft blue", "The blue glow slowly grows, tiny particles rise", "omni", 6),
   ("Raka's face lit blue in wonder", "Slow push-in, glow reflects in his eyes", "veo-lite", 4),
 ]),
 ("s15", "tenang", 0.85, 1.5, "Ternyata cahayaku tidak terlambat. Ia hanya menunggu gelap.", [
   ("Raka standing on a grassy hill at night after the rain, faint blue glow, seen from behind", "Slow pull-back", "veo-lite", 6),
   ("Wide view of the city lights coming back on, one bright star in the clearing sky", "City lights return one area at a time", "veo-lite", 6),
 ]),
]

# gambar kunci lama (15 adegan) dipakai untuk shot pertama tiap kalimat
OLD_KEY = {"s01": "a", "s02": "a", "s03": "a", "s04": "b", "s05": "a", "s06": "a", "s07": "a",
           "s08": "a", "s09": "a", "s10": "b", "s11": "b", "s12": "a", "s13": "a", "s14": "b", "s15": "a"}

scenes = []
for sid, mood, speed, pause, text, shots in S:
    sh = []
    for k, (img, mot, model, sec) in enumerate(shots):
        shid = f"{sid}{'abc'[k]}"
        key = f"media/keyframes/{sid}.jpg" if OLD_KEY.get(sid) == "abc"[k] else ""
        sh.append({"id": shid, "image_prompt": img, "motion_prompt": mot, "model": model,
                   "seconds": sec, "start": 0, "weight": 1,
                   "keyframe": key, "clip": "",
                   "status": "gambar_siap" if key else "menunggu", "note": ""})
    scenes.append({"id": sid, "mood": mood, "speed": speed, "pause": pause, "text": text, "shots": sh})

proj = {
    "slug": "anak-tanpa-cahaya",
    "title": "Anak Tanpa Cahaya",
    "aspect": "9:16",
    "language": "id",
    "style_prefix": STYLE,
    "characters": CHARS,
    "voice": {"engine": "omnivoice", "instruct": "male, young adult, low pitch",
              "audio": "audio/vo.wav", "timing": "audio/timing.json"},
    "scenes": scenes,
    "outputs": [{"file": "output/draf-1.mp4", "label": "Draf 1 (gambar diam + zoom)", "date": "2026-12-06"}],
}

out = os.path.join(os.path.dirname(__file__), "..", "projects", "anak-tanpa-cahaya", "project.json")
os.makedirs(os.path.dirname(out), exist_ok=True)
json.dump(proj, open(out, "w"), ensure_ascii=False, indent=1)
print("shot:", sum(len(s["shots"]) for s in scenes))
