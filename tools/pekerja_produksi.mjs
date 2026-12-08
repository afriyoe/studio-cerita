// Pekerja produksi Studio Cerita (jalan di laptop yang punya flow-mcp).
// Dashboard → tombol "Produksi otomatis" menulis projects/<slug>/produksi.request.json.
// Pekerja ini lalu: narasi (Action) → atur jumlah/durasi shot sesuai narasi → klip Google Flow (flow-mcp)
// → unggah klip + gambar kunci → rakit (Action) → selesai. Status ditulis ke projects/<slug>/produksi.json.
// Jalankan: node pekerja_produksi.mjs   (atau 4-PEKERJA-PRODUKSI.cmd)
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import readline from "node:readline/promises";

// koneksi internet/GitHub/flow-mcp kadang putus sesaat ("fetch failed"): coba ulang, jangan langsung gagal
const _fetch = globalThis.fetch;
globalThis.fetch = async (url, opt) => {
  for (let i = 0; ; i++) {
    try { return await _fetch(url, opt); }
    catch (e) { if (i >= 5) throw e; console.log(`koneksi gagal (${e.message}), coba lagi ${i + 1}/5`); await new Promise((r) => setTimeout(r, 5000 * (i + 1))); }
  }
};

const HOME = join(homedir(), ".studio-cerita");
mkdirSync(join(HOME, "refs"), { recursive: true });
const CFG_FILE = join(HOME, "config.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const log = (...a) => console.log(new Date().toLocaleTimeString("id-ID"), ...a);

// ---------- setelan (token disimpan di komputer ini saja) ----------
let cfg = existsSync(CFG_FILE) ? JSON.parse(readFileSync(CFG_FILE, "utf8")) : {};
if (!cfg.token) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  cfg.repo = (await rl.question("Repo GitHub [afriyoe/studio-cerita]: ")).trim() || "afriyoe/studio-cerita";
  cfg.token = (await rl.question("Token GitHub (fine-grained, Contents: Read and write): ")).trim();
  cfg.branch = "main"; rl.close();
  writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 1));
}
const { repo, token, branch = "main" } = cfg;

// ---------- GitHub ----------
const API = `https://api.github.com/repos/${repo}/contents/`;
const H = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "studio-cerita-pekerja" };
async function ghGet(path) {
  const r = await fetch(API + path + `?ref=${branch}&t=${Date.now()}`, { headers: H });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub ${r.status} ${path}`);
  return r.json();
}
async function ghJson(path) {
  const j = await ghGet(path); if (!j) return { data: null, sha: null };
  const txt = j.content ? Buffer.from(j.content, "base64").toString("utf8")
    : await (await fetch(j.download_url)).text();
  return { data: JSON.parse(txt), sha: j.sha };
}
async function ghPut(path, buf, msg, sha) {
  if (sha === undefined) sha = (await ghGet(path))?.sha;
  const body = { message: msg, content: Buffer.from(buf).toString("base64"), branch, ...(sha ? { sha } : {}) };
  const r = await fetch(API + path, { method: "PUT", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 409 || r.status === 422) return false;
  if (!r.ok) throw new Error(`GitHub ${r.status} tulis ${path}: ${(await r.text()).slice(0, 200)}`);
  return true;
}
async function ghDel(path, msg) {
  const j = await ghGet(path); if (!j) return;
  await fetch(API + path, { method: "DELETE", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ message: msg, sha: j.sha, branch }) });
}
async function ghRaw(path) {
  const r = await fetch(API + path + `?ref=${branch}`, { headers: { ...H, Accept: "application/vnd.github.raw" } });
  if (!r.ok) throw new Error(`GitHub ${r.status} ${path}`);
  return Buffer.from(await r.arrayBuffer());
}
// ubah project.json dengan aman (baca ulang bila bentrok)
async function ubahProyek(slug, fn, msg) {
  for (let i = 0; i < 6; i++) {
    const { data, sha } = await ghJson(`projects/${slug}/project.json`);
    fn(data);
    if (await ghPut(`projects/${slug}/project.json`, JSON.stringify(data, null, 1), msg, sha)) return data;
    await sleep(2000);
  }
  throw new Error("gagal menulis project.json");
}
const status = async (slug, tahap, pesan, extra = {}) => {
  log(`[${slug}] ${tahap}: ${pesan}`);
  try { await ghPut(`projects/${slug}/produksi.json`, JSON.stringify({ tahap, pesan, updated: now(), ...extra }, null, 1), `Produksi ${slug}: ${tahap}`); } catch (e) { log("status gagal:", e.message); }
};
let detakTerakhir = 0, detakPesan = "";
// detak paling sering tiap 10 menit (pesan sama) / 3 menit (pesan baru): setiap commit membuat build GitHub Pages diulang
const detak = (pesan) => {
  const t = Date.now();
  if (t - detakTerakhir < (pesan === detakPesan ? 10 : 3) * 60e3) return Promise.resolve();
  detakTerakhir = t; detakPesan = pesan;
  return ghPut("worker/produksi.json", JSON.stringify({ last_seen: now(), pesan }, null, 1), "Detak pekerja produksi").catch(() => {});
};

// ---------- flow-mcp (API lokal Flow Studio) ----------
const FLOW_HOME = process.env.FLOW_MCP_HOME || join(homedir(), ".flow-mcp");
function flowPort() {
  try { return JSON.parse(readFileSync(join(FLOW_HOME, "studio.json"), "utf8")).port; } catch { return null; }
}
async function flow(method, args = {}) {
  const port = flowPort();
  if (!port) throw new Error("Flow Studio belum jalan (buka Claude desktop, atau jalankan 'npm run flow-studio start' di folder flow-mcp)");
  const tok = readFileSync(join(FLOW_HOME, "token"), "utf8").trim();
  const r = await fetch(`http://127.0.0.1:${port}/api/${method}`, { method: "POST", headers: { "Content-Type": "application/json", "x-flow-token": tok }, body: JSON.stringify(args) });
  const j = await r.json();
  if (!r.ok) throw new Error(`flow ${method}: ${j.error || r.status}`);
  return j;
}

// ---------- prompt ----------
const GAYA = "Clean blocky 3D animated film look, smooth plastic surfaces, soft cinematic light; only characters and place in the picture. Every person anywhere in the shot, including people shown inside photographs, picture frames, paintings, mirrors and phone screens, is a blocky toy-like character in this same style; never realistic humans.";
let masalahAkun = "";
// Flow wajib punya proyek terbuka; kalau tidak (mis. habis login ulang), buat proyek baru dulu
async function siapProyek(slug) {
  try {
    const st = await flow("status", { detailed: false });
    if (st.flow && st.flow.signedIn && !st.flow.inProject) {
      log("Flow belum membuka proyek, membuat proyek baru");
      await flow("new_project", { name: `studio-cerita ${slug}`.slice(0, 60) });
    }
  } catch (e) { log("cek proyek Flow:", e.message); }
}
const SUDUT = ["atmospheric establishing shot of the place with no characters in it", "point-of-view shot of what the main character is looking at, main character not visible", "extreme close-up on the face reaction", "wide establishing shot of the whole place", "over-the-shoulder shot", "low angle shot looking up", "detail insert shot of the hands and the object", "high angle shot from above", "side profile tracking shot", "slow dolly-in medium shot"];
const TANPA_DIALOG = "No dialogue: nobody speaks, every character keeps the mouth closed, no voices; only quiet ambient sound.";
function bersih(t) {
  t = t.replace(/^Vertical 9:16[^.]*\.\s*/i, "").replace(/Roblox-style 3D game render\.?/gi, "")
    .replace(/Roblox[- ]style/gi, "blocky").replace(/\bRoblox\b/gi, "blocky").replace(/\bavatar\b/gi, "character");
  return t.replace(/\s+/g, " ").trim();
}
async function refLokal(repoPath, sub = "") {
  mkdirSync(join(HOME, "refs", sub), { recursive: true });
  const f = join(HOME, "refs", sub, repoPath.split("/").pop());
  if (!existsSync(f)) writeFileSync(f, await ghRaw(repoPath));
  return f;
}

// ---------- satu produksi ----------
async function produksi(slug, req) {
  const conf = (await ghJson("config.json")).data || {};
  const pek = req.pekerja || "flow-360";            // flow-360 | flow-720 | pakflow
  const pakflow = pek === "pakflow";
  const maxLen = 4;                                  // tiap shot tampil maks 4 detik (banyak potongan = tidak monoton); klip PakFlow 8 dtk dipotong
  let { data: p } = await ghJson(`projects/${slug}/project.json`);

  // 1. narasi (jalan di GitHub Action) — klip TIDAK menunggu narasi, dibuat bersamaan
  const tim = (await ghJson(`projects/${slug}/audio/timing.json`)).data;
  const narasiOk = tim && tim.spans && tim.spans.length === p.scenes.length && !req.ulang_narasi;
  let lamaSha = null;
  if (!narasiOk) {
    lamaSha = (await ghGet(`projects/${slug}/audio/timing.json`))?.sha || "";
    const ada = (await ghJson(`projects/${slug}/audio/narasi.request.json`)).data;
    if (!(ada && ada.requested && ada.requested >= req.requested))   // jangan minta dua kali (pekerja dijalankan ulang)
      await ghPut(`projects/${slug}/audio/narasi.request.json`, JSON.stringify({ voice: req.suara || "omnivoice", requested: now() }), `Minta narasi ${slug} (produksi)`);
  }
  // perkiraan durasi dari panjang teks (±0,056 dtk/huruf di kecepatan 1.2) bila narasi belum ada
  const kira = () => p.scenes.map((sc) => { const d = sc.text.length * 0.056 * 1.2 / (Number(p.voice?.kecepatan) || Number(conf.suara?.kecepatan) || 1.5) + Math.min(Math.max((sc.pause ?? 0.5) * 0.5, 0.2), 0.6); return [0, d, d]; });

  // 2. atur shot: jumlah & durasi mengikuti panjang kalimat (klip tidak boleh diulang)
  //    tambahSaja=true: hanya menambah shot di akhir kalimat yang kurang, shot lain tidak diubah
  const aturShot = (spans, tambahSaja, pesan) => ubahProyek(slug, (d) => {
    d.scenes.forEach((sc, i) => {
      const [a, , c] = spans[i]; const span = c - a;
      const aktif0 = sc.shots.filter((s) => s.status !== "dilewati").length;
      const n = Math.max(1, Math.ceil(span / maxLen), aktif0);   // semua shot storyboard dipakai; tambah bila ada shot > 4 dtk
      const aktif = sc.shots.filter((s) => s.status !== "dilewati");
      while (aktif.length < n) {           // tambah scene baru di akhir dengan sudut kamera lain
        const last = aktif[aktif.length - 1] || sc.shots[0];
        const sudut = SUDUT[(sc.shots.length + i) % SUDUT.length];
        const ns = { ...last, id: `${sc.id}${String.fromCharCode(97 + sc.shots.length)}`, clip: "", keyframe: "", status: "menunggu", note: "scene tambahan",
          seconds: pakflow ? 8 : (last.seconds || 4),
          motion_prompt: last.motion_prompt.replace(/ (Continue the moment|Same moment)[^.]*\./g, "") + ` Same moment, new shot: ${sudut}.` };
        sc.shots.push(ns); aktif.push(ns);
      }
      if (tambahSaja) return;
      aktif.slice(n).forEach((s) => { if (!s.clip) { s.status = "dilewati"; s.note = "tidak perlu (kalimat pendek)"; } });
      const dur = Math.min(15, Math.max(3, Math.ceil(span / n + 1)));
      aktif.slice(0, n).forEach((s) => { s.seconds = pakflow ? 8 : dur; if (req.ulang_klip) { s.clip = ""; s.status = "menunggu"; } });
    });
  }, pesan);

  // 3. klip Google Flow
  const ref = conf.flow?.referensi_tokoh || { Orna: "refs/orna.jpg" };
  const refFiles = {};
  for (const [nama, path] of Object.entries(ref)) refFiles[nama] = await refLokal(String(path).split(" ")[0]);
  // 0. gambar referensi tiap karakter dibuat dulu (gratis di Flow) supaya wajah/baju selalu sama di semua shot
  const butuh = (p.characters || []).filter((c) => c.name && !refFiles[c.name] && !c.ref);
  for (const c of p.characters || []) if (c.ref && !refFiles[c.name]) {
    try { refFiles[c.name] = await refLokal(c.ref.startsWith("refs/") ? c.ref : `projects/${slug}/${c.ref}`, slug); } catch (e) { log(`ref ${c.name}:`, e.message); }
  }
  if (butuh.length) {
    await status(slug, "tokoh", `membuat gambar referensi ${butuh.length} karakter (gratis)`);
    const gaya = Object.values(refFiles)[0];
    await siapProyek(slug);
    const g = await flow("generate", { project: `${slug}-tokoh`, parallel_images: true, ...(req.akun ? { account: req.akun } : {}),
      scenes: butuh.map((c) => ({ type: "image", aspect_ratio: "3:4", max_credits: 0,
        prompt: `Character reference sheet of ${c.name}: ${bersih(c.desc || "")}. Full body, front view, neutral standing pose, arms relaxed, plain light grey studio background, nothing else in the picture. ${GAYA}` +
          (gaya ? " Same blocky 3D art style, proportions and render quality as the reference image, but this is a different character with their own face, hair and clothes." : ""),
        ...(gaya ? { reference_images: [gaya] } : {}) })) });
    const w = await flow("wait", { job_ids: g.jobs.map((j) => j.id), timeout_seconds: 900 });
    for (const [i, j] of g.jobs.entries()) {
      const r = w.jobs.find((x) => x.id === j.id); const c = butuh[i];
      const file = r?.status === "done" && (r.files || []).find((x) => /\.(jpe?g|png|webp)$/i.test(x));
      if (!file) { log(`gambar referensi ${c.name} gagal: ${r?.error || r?.status}`); continue; }
      const ext = file.split(".").pop().toLowerCase(), rel = `media/refs/${c.id || c.name.toLowerCase().replace(/\W+/g, "-")}.${ext}`;
      await ghPut(`projects/${slug}/${rel}`, readFileSync(file), `Referensi karakter ${c.name}`);
      refFiles[c.name] = file;
      p = await ubahProyek(slug, (d) => { const x = d.characters.find((y) => y.name === c.name); if (x) x.ref = rel; }, `Produksi ${slug}: referensi ${c.name}`);
    }
  }
  const buatKlip = async (p, ket) => {
  const todo = p.scenes.flatMap((sc) => sc.shots).filter((s) => s.status !== "dilewati" && !s.clip);
  if (todo.length) {
    const per = pakflow ? 60 : (pek === "flow-720" ? 3 : 1);
    const kredit = todo.reduce((t, s) => t + (pakflow ? 60 : per * (s.seconds || 4)), 0);
    await status(slug, "klip", `${todo.length} klip${ket} di Google Flow (±${kredit} kredit)`, { total: todo.length, selesai: 0 });
    const scenes = todo.map((s) => {
      const teks = `${s.motion_prompt} ${bersih(s.image_prompt)}`;
      const tokoh = Object.keys(refFiles).filter((n) => new RegExp(`\\b(${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${n.includes(" ") ? "|" + n.split(" ").pop() : ""})\\b`, "i").test(teks));
      const sc = { prompt: `${teks} ${GAYA} ${TANPA_DIALOG}` + (tokoh.length ? ` ${tokoh.join(" and ")} match the reference image exactly.` : ""),
        aspect_ratio: p.aspect === "16:9" ? "16:9" : "9:16", max_credits: pakflow ? 60 : 20 };
      if (!pakflow) Object.assign(sc, { model: "Omni 1.2 Flash", resolution: pek === "flow-720" ? "720p" : "360p", duration: s.seconds || 4 });
      if (tokoh.length) sc.reference_images = tokoh.slice(0, 3).map((n) => refFiles[n]);
      return sc;
    });
    // job proyek ini yang masih antre/jalan (mis. pekerja sempat dijalankan ulang): pakai, jangan dibuat dua kali
    const jobs = [];
    try {
      const st = await flow("status", { detailed: false });
      const baru = (j) => (j.files || []).some((x) => { try { return existsSync(x) && Date.now() - statSync(x).mtimeMs < 12 * 3600e3; } catch { return false; } });
      // job yang masih antre/jalan, atau sudah jadi tapi belum sempat diunggah (pekerja sempat mati)
      const aktif = (st.jobs || []).filter((j) => String(j.project || "").endsWith(slug) &&
        (j.status === "done" ? baru(j) : !["failed", "cancelled", "canceled"].includes(j.status)));
      for (const j of aktif) {
        const i = todo.findIndex((s, k) => scenes[k] && j.prompt && j.prompt.includes(s.motion_prompt.slice(0, 80)));
        if (i >= 0) { jobs.push({ id: j.id, shot: todo[i].id, done: false }); log(`pakai job yang sudah antre: ${todo[i].id}`); todo.splice(i, 1); scenes.splice(i, 1); }
      }
    } catch (e) { log("cek antrean flow:", e.message); }
    if (scenes.length) {
      await siapProyek(slug);
      const g = await flow("generate", { project: slug, scenes, ...(req.akun ? { account: req.akun } : {}) });
      g.jobs.forEach((j, i) => jobs.push({ id: j.id, shot: todo[i].id, done: false }));
    }
    let selesai = 0, gagal = [];
    while (jobs.some((j) => !j.done)) {
      const w = await flow("wait", { job_ids: jobs.filter((j) => !j.done).map((j) => j.id), timeout_seconds: 40 });
      for (const r of w.jobs) {
        const j = jobs.find((x) => x.id === r.id); if (!j || j.done) continue;
        if (r.status === "done" && r.files?.length) {
          const f = r.files.find((x) => x.endsWith(".mp4")) || r.files[0];
          await ghPut(`projects/${slug}/media/clips/${j.shot}.mp4`, readFileSync(f), `Klip Flow ${j.shot}`);
          let kf = "";
          try {
            const jpg = f.replace(/\.mp4$/, ".jpg");
            execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", "0.3", "-i", f, "-frames:v", "1", "-q:v", "3", jpg]);
            await ghPut(`projects/${slug}/media/keyframes/${j.shot}.jpg`, readFileSync(jpg), `Gambar kunci ${j.shot}`); kf = `media/keyframes/${j.shot}.jpg`;
          } catch { /* ffmpeg tidak ada: tanpa gambar kunci */ }
          await ubahProyek(slug, (d) => { const s = d.scenes.flatMap((x) => x.shots).find((x) => x.id === j.shot);
            Object.assign(s, { clip: `media/clips/${j.shot}.mp4`, status: "klip_siap", note: `Flow ${pakflow ? "PakFlow" : pek}` }); if (kf) s.keyframe = kf; }, `Produksi ${slug}: ${j.shot} klip_siap`);
          j.done = true; selesai++;
          await status(slug, "klip", `${selesai}/${jobs.length} klip${ket} selesai`, { total: jobs.length, selesai, gagal });
        } else if (["failed", "cancelled", "canceled"].includes(r.status)) {
          j.done = true; gagal.push(j.shot);
          if (/unusual activity|no project is open|sign in|signed out|log ?in|captcha|verify/i.test(String(r.error || ""))) masalahAkun = String(r.error).slice(0, 160);
          await ubahProyek(slug, (d) => { const s = d.scenes.flatMap((x) => x.shots).find((x) => x.id === j.shot); s.status = "gagal"; s.note = String(r.error || "").slice(0, 200); }, `Produksi ${slug}: ${j.shot} gagal`);
        }
      }
      await detak(`klip ${slug}: ${selesai}/${jobs.length}`);
    }
    if (gagal.length) log(`klip gagal: ${gagal.join(", ")} (dirakit dengan shot lain di kalimat yang sama)`);
  }
  };

  if (narasiOk) {
    p = await aturShot(tim.spans, false, `Produksi ${slug}: atur shot sesuai narasi`);
    await buatKlip(p, "");
  } else {
    await status(slug, "klip", "narasi dibuat di GitHub Action, klip dibuat bersamaan (perkiraan durasi dari teks)");
    p = await aturShot(kira(), false, `Produksi ${slug}: atur shot (perkiraan)`);
    await buatKlip(p, " (narasi menyusul)");
    const t0 = Date.now();
    while (true) {
      const sh = (await ghGet(`projects/${slug}/audio/timing.json`))?.sha;
      if (sh && sh !== lamaSha) break;
      await status(slug, "narasi", "klip selesai, menunggu narasi GitHub Action");
      await sleep(60000); await detak(`menunggu narasi ${slug}`);
      if (Date.now() - t0 > 4 * 3600e3) throw new Error("narasi tidak selesai dalam 4 jam");
    }
    const timing = (await ghJson(`projects/${slug}/audio/timing.json`)).data;
    p = await aturShot(timing.spans, true, `Produksi ${slug}: tambah scene yang kurang`);
    await buatKlip(p, " tambahan");
  }

  // 4. rakit — jangan rakit kalau banyak klip gagal (mis. Flow minta login/verifikasi ulang)
  {
    const d = (await ghJson(`projects/${slug}/project.json`)).data;
    const sh = d.scenes.flatMap((x) => x.shots).filter((x) => x.status !== "dilewati");
    const kosong = sh.filter((x) => !x.clip).length;
    if (masalahAkun || kosong > sh.length * 0.15) {
      const akun = masalahAkun; masalahAkun = "";
      throw new Error(`${kosong}/${sh.length} klip belum jadi${akun ? ` (Flow: ${akun})` : ""}. Kemungkinan Flow minta login/verifikasi ulang: selesaikan di jendela Chrome Flow, lalu klik "Mulai produksi" lagi (klip yang sudah jadi tidak dibuat ulang).`);
    }
  }
  await status(slug, "rakit", "merakit video (GitHub Action)");
  const sebelum = JSON.stringify((await ghJson(`projects/${slug}/project.json`)).data.outputs || []);
  await ghPut(`projects/${slug}/rakit.request.json`, JSON.stringify({ requested: now() }), `Minta rakit ${slug} (produksi)`);
  const t0 = Date.now();
  while (true) {
    await sleep(45000); await detak(`menunggu rakit ${slug}`);
    const o = (await ghJson(`projects/${slug}/project.json`)).data.outputs || [];
    if (JSON.stringify(o) !== sebelum) { await status(slug, "selesai", "video jadi", { video: o[0] }); break; }
    if (Date.now() - t0 > 3600e3) throw new Error("rakit tidak selesai dalam 1 jam");
  }
}

// ---------- putaran utama ----------
log(`Pekerja produksi jalan. Repo ${repo}. Biarkan jendela ini terbuka.`);
while (true) {
  try {
    await detak("siap");
    const idx = (await ghJson("projects/index.json")).data;
    for (const slug of idx?.projects || []) {
      const { data: req } = await ghJson(`projects/${slug}/produksi.request.json`);
      if (!req) continue;
      try { await produksi(slug, req); }
      catch (e) { await status(slug, "gagal", e.message); }
      await ghDel(`projects/${slug}/produksi.request.json`, `Produksi ${slug} selesai`);
    }
  } catch (e) { log("error:", e.message); }
  await sleep(30000);
}
