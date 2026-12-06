// ==UserScript==
// @name         Studio Cerita – pekerja ChatGPT
// @namespace    studio-cerita
// @version      1.3.1
// @updateURL    https://raw.githubusercontent.com/afriyoe/studio-cerita/main/userscript/cerita-chatgpt.user.js
// @downloadURL  https://raw.githubusercontent.com/afriyoe/studio-cerita/main/userscript/cerita-chatgpt.user.js
// @description  Mengambil tugas dari repo Studio Cerita (5 ide cerita, naskah + storyboard), mengerjakannya di ChatGPT, lalu menyimpan hasilnya ke repo. Hanya aktif di https://chatgpt.com/?cerita
// @match        https://chatgpt.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      api.github.com
// @connect      raw.githubusercontent.com
// @connect      objects.githubusercontent.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  /* ================= bagian murni (bisa diuji tanpa browser) ================= */
  const STYLE_DEFAULT = 'Roblox-style 3D game render, blocky avatar characters with simple flat faces, smooth plastic materials, soft global illumination and gentle shadows, glowing bloom effects, vivid saturated colors, cinematic depth of field, vertical 9:16 composition, no text, no logos.';

  function tokohText(tokoh) {
    const t = tokoh || { nama: 'Orna' };
    return `TOKOH UTAMA SELALU bernama "${t.nama}" dan dialah narator ("aku") di setiap cerita` +
      (t.visual_en ? ` (penampilan avatar ${t.nama}: ${t.visual_en})` : '') + `. Tokoh lain boleh ditambahkan dengan nama orisinal.`;
  }

  function promptIde(job, ref, tokoh, meta) {
    let p = `Kamu penulis cerita video pendek TikTok berbahasa Indonesia dengan gaya animasi 3D karakter avatar blok (seperti avatar game blok). Buat 5 ide cerita BARU yang orisinal`;
    if (job.tema) p += ` dengan tema/arah: "${job.tema}"`;
    p += '.\n' + tokohText(tokoh) + '\n\n';
    if (ref) {
      if (meta && meta.sumber === 'tiktok') p += `Referensi berasal dari video TikTok @${meta.akun} (${meta.views || '?'} tayangan). Keterangan videonya: "${String(meta.deskripsi || '').slice(0, 400)}".\n`;
      p += `Sebagai REFERENSI GAYA, ini analisis sebuah video (gambar terlampir berisi cuplikan frame berurutan dari kiri-atas ke kanan-bawah):\n` +
        `- Durasi: ${ref.duration} detik, ${ref.cuts} potongan gambar, rata-rata ${ref.median_shot} detik per shot.\n` +
        (ref.transcript ? `- Transkrip narasi: """${ref.transcript.slice(0, 3500)}"""\n` : '') +
        `Pelajari gaya bercerita, hook pembuka, struktur emosi, tempo, dan jenis twist-nya. JANGAN menyalin alur, nama, kalimat, atau dunia ceritanya; buat cerita yang benar-benar baru.\n\n`;
    }
    p += `Syarat: narasi orang pertama, durasi ±90 detik, kalimat pertama berupa hook kuat, konflik jelas, twist emosional di akhir, cocok untuk semua umur, tanpa karakter/merek berhak cipta, tanpa kekerasan grafis. Kelima ide harus berbeda jauh satu sama lain (genre, setting, emosi).\n\n` +
      `Balas HANYA satu blok \`\`\`json tanpa teks lain, dengan format:\n` +
      `{"ideas":[{"judul":"","logline":"2 kalimat","twist":"","nada":"mis. haru / misteri / lucu","setting":"","karakter":[{"nama":"","peran":"","visual_en":"English visual description of the blocky avatar"}]}]}`;
    return p;
  }

  function promptNaskah(idea, tokoh) {
    return `Tulis naskah lengkap untuk ide cerita ini:\n${JSON.stringify(idea, null, 1)}\n\n` +
      `Aturan:\n- ${tokohText(tokoh)}\n- 14–16 kalimat narasi orang pertama dalam bahasa Indonesia lisan yang emosional, total ±220 kata (±90 detik dibacakan).\n` +
      `- Kalimat pertama adalah hook. Akhiri dengan twist/kalimat penutup yang membekas.\n` +
      `- Tiap kalimat punya "mood": "tenang" | "sedih" | "tegang"; "speed" 0.85–1.12 (lebih cepat saat tegang); "pause" 0.3–1.5 detik (jeda sesudah kalimat).\n` +
      `- Boleh memakai tag suara di awal kalimat seperlunya (maksimal 3): [sigh], [laughter], [surprise-oh], [surprise-ah].\n` +
      `- "characters": semua tokoh yang tampil, dengan "desc" berupa deskripsi visual avatar blok dalam bahasa Inggris (rambut, pakaian, warna) yang konsisten.\n\n` +
      'Balas HANYA satu blok ```json tanpa teks lain:\n' +
      `{"title":"","slug":"huruf-kecil-pakai-tanda-minus","characters":[{"id":"","name":"","desc":""}],"scenes":[{"id":"s01","mood":"tenang","speed":0.95,"pause":0.5,"text":""}]}`;
  }

  function promptStoryboard(style, tokoh) {
    const t = tokoh || { nama: 'Orna' };
    return `Sekarang buat storyboard untuk naskah tadi. Untuk SETIAP kalimat buat 2–3 shot (total 30–36 shot; tiap shot tampil ±2,5–3 detik).\n` +
      `Gaya visual seluruh video: ${style}\n` +
      `Tokoh utama bernama ${t.nama}` + (t.visual_en ? `, penampilannya selalu: ${t.visual_en}` : '') + `. Tulis namanya ("${t.nama}") di image_prompt setiap shot tempat ia tampil.\n` +
      `Tiap shot berisi:\n- "image_prompt": bahasa Inggris, deskripsi SATU frame vertikal 9:16 (subjek, latar, cahaya, sudut kamera). Sebut nama tokoh persis seperti di "characters" bila tampil.\n` +
      `- "motion_prompt": bahasa Inggris, gerakan subjek + gerakan kamera selama klip.\n` +
      `- "model": "omni" untuk aksi atau efek besar (maksimal 8 shot), selain itu "veo-lite".\n` +
      `- "seconds": 4, 6, atau 8 untuk veo-lite; 3–8 untuk omni.\n` +
      `Variasikan sudut kamera (wide, medium, close-up, low angle, over-the-shoulder, top-down) agar tidak monoton.\n\n` +
      'Balas HANYA satu blok ```json tanpa teks lain:\n' +
      `{"storyboard":[{"scene":"s01","shots":[{"image_prompt":"","motion_prompt":"","model":"veo-lite","seconds":8}]}]}`;
  }

  function extractJSON(text) {
    const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]);
    const cands = blocks.length ? blocks : [text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)];
    for (const c of cands.reverse()) {
      try { return JSON.parse(c.trim()); } catch (e) {
        try { return JSON.parse(c.trim().replace(/,\s*([}\]])/g, '$1')); } catch (e2) { /* coba berikutnya */ }
      }
    }
    throw new Error('Balasan ChatGPT bukan JSON yang valid');
  }

  const slugify = s => String(s || 'cerita').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'cerita';

  function buildProject(naskah, sb, existingSlugs, ideaSource, tokoh) {
    let slug = slugify(naskah.slug || naskah.title), n = 2;
    while (existingSlugs.includes(slug)) slug = slugify(naskah.slug || naskah.title) + '-' + n++;
    const byScene = {};
    for (const x of (sb.storyboard || [])) byScene[x.scene] = x.shots || [];
    const MOODS = ['tenang', 'sedih', 'tegang'];
    const scenes = (naskah.scenes || []).map((sc, i) => {
      const id = 's' + String(i + 1).padStart(2, '0');
      const raw = byScene[sc.id] || byScene[id] || [];
      const shots = (raw.length ? raw : [{ image_prompt: sc.text, motion_prompt: 'slow camera push-in', model: 'veo-lite', seconds: 8 }])
        .slice(0, 4).map((s, k) => {
          const model = s.model === 'omni' ? 'omni' : 'veo-lite';
          let sec = Number(s.seconds) || 8;
          sec = model === 'omni' ? Math.min(8, Math.max(3, Math.round(sec))) : [4, 6, 8].find(v => v >= sec) || 8;
          return { id: id + 'abcd'[k], image_prompt: String(s.image_prompt || ''), motion_prompt: String(s.motion_prompt || ''), model, seconds: sec, start: 0, weight: 1, keyframe: '', clip: '', status: 'menunggu', note: '' };
        });
      return { id, mood: MOODS.includes(sc.mood) ? sc.mood : 'tenang', speed: Math.min(1.2, Math.max(0.8, Number(sc.speed) || 1)),
        pause: Math.min(2, Math.max(0.2, Number(sc.pause) || 0.5)), text: String(sc.text || ''), shots };
    });
    if (!scenes.length) throw new Error('Naskah tidak berisi kalimat');
    return {
      slug, title: String(naskah.title || slug), aspect: '9:16', language: 'id', style_prefix: STYLE_DEFAULT,
      characters: (() => {
        const t = tokoh || { nama: 'Orna' };
        const list = (naskah.characters || []).map((c, i) => ({ id: slugify(c.id || c.name || 'tokoh' + i), name: String(c.name || c.id || 'Tokoh'), desc: String(c.desc || ''), ref: '' }));
        let main = list.find(c => c.name.toLowerCase() === String(t.nama).toLowerCase());
        if (!main) { main = { id: slugify(t.nama), name: t.nama, desc: '', ref: '' }; list.unshift(main); }
        if (t.visual_en) main.desc = t.visual_en; // penampilan tokoh utama selalu dari pengaturan
        return [main, ...list.filter(c => c !== main)];
      })(),
      voice: { engine: 'omnivoice', instruct: 'male, young adult, low pitch', audio: 'audio/vo.wav', timing: 'audio/timing.json' },
      source: ideaSource || null, scenes, outputs: []
    };
  }

  if (typeof module !== 'undefined') { module.exports = { promptIde, promptNaskah, promptStoryboard, extractJSON, buildProject, slugify }; return; }

  /* ================= bagian browser ================= */
  // tab khusus: dibuka lewat chatgpt.com/?cerita; tetap dikenali walau ChatGPT mengganti alamat jadi /c/...
  if (new URLSearchParams(location.search).has('cerita')) sessionStorage.setItem('orna_tab', 'cerita');
  if (sessionStorage.getItem('orna_tab') !== 'cerita') return;

  // ChatGPT memblokir fetch langsung ke GitHub (CSP) -> semua permintaan lewat GM_xmlhttpRequest Tampermonkey
  const fetch = (url, opt = {}) => new Promise((res, rej) => GM_xmlhttpRequest({
    method: opt.method || 'GET', url, headers: opt.headers || {}, data: opt.body, responseType: 'blob', timeout: 120000,
    onload: r => res({ ok: r.status >= 200 && r.status < 300, status: r.status,
      blob: async () => r.response, text: async () => await r.response.text(), json: async () => JSON.parse(await r.response.text()) }),
    onerror: () => rej(new Error('jaringan (cek @connect / koneksi)')), ontimeout: () => rej(new Error('timeout')) }));
  const HOME = 'https://chatgpt.com/?cerita';
  const POLL_MS = 30000, HEARTBEAT_MS = 15 * 60000, ANSWER_TIMEOUT_MS = 6 * 60000;
  const cfg = { repo: GM_getValue('repo', ''), branch: GM_getValue('branch', 'main'), token: GM_getValue('token', '') };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---- panel status ---- */
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99999;background:#111;color:#eee;border:1px solid #f5c542;border-radius:10px;padding:10px 12px;font:12px/1.4 system-ui;max-width:320px;box-shadow:0 4px 20px #0008';
  panel.innerHTML = '<b style="color:#f5c542">Studio Cerita · pekerja</b> <a href="#" id="sc-set" style="color:#9cc7ff;float:right">atur</a><div id="sc-log" style="margin-top:6px;white-space:pre-wrap;max-height:160px;overflow:auto"></div>';
  document.body.appendChild(panel);
  const logEl = panel.querySelector('#sc-log');
  const log = t => { const line = new Date().toLocaleTimeString() + ' ' + t; console.log('[studio]', line); logEl.textContent = (line + '\n' + logEl.textContent).slice(0, 3000); };
  panel.querySelector('#sc-set').onclick = e => {
    e.preventDefault();
    const repo = prompt('Repo GitHub (pemilik/nama):', cfg.repo); if (repo === null) return;
    const branch = prompt('Branch:', cfg.branch) || 'main';
    const token = prompt('Token GitHub khusus pekerja (Contents: Read and write). Kosongkan untuk memakai yang lama:', '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) { alert('Repo harus berbentuk pemilik/nama, contoh: afriyoe/studio-cerita'); return; }
    cfg.repo = repo.trim(); cfg.branch = branch.trim(); if (token) cfg.token = token.trim();
    GM_setValue('repo', cfg.repo); GM_setValue('branch', cfg.branch); GM_setValue('token', cfg.token); location.reload();
  };

  /* ---- GitHub ---- */
  const b64e = s => btoa(unescape(encodeURIComponent(s)));
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
  async function gh(path, opt = {}) {
    const r = await fetch('https://api.github.com/repos/' + cfg.repo + path, { ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, ...(opt.headers || {}) } });
    if (r.status === 404 && (!opt.method || opt.method === 'GET')) return null;
    if (!r.ok) { const e = new Error(r.status + ' ' + (await r.text()).slice(0, 160)); e.status = r.status; throw e; }
    return r.json();
  }
  async function readJSON(path) {
    const j = await gh(`/contents/${path}?ref=${cfg.branch}&t=${Date.now()}`);
    return j ? { data: JSON.parse(b64d(j.content)), sha: j.sha } : { data: null, sha: null };
  }
  async function writeJSON(path, data, sha, msg) {
    const j = await gh(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: msg, content: b64e(JSON.stringify(data, null, 1)), branch: cfg.branch, ...(sha ? { sha } : {}) }) });
    return j.content.sha;
  }
  /* ubah file JSON dengan aman (baca → ubah → tulis, ulang kalau bentrok) */
  async function update(path, fn, msg) {
    for (let i = 0; i < 5; i++) {
      const { data, sha } = await readJSON(path);
      const next = fn(data);
      if (next === undefined) return data;
      try { await writeJSON(path, next, sha, msg); return next; }
      catch (e) { if (e.status !== 409 && e.status !== 422) throw e; await sleep(1500 + Math.random() * 2000); }
    }
    throw new Error('Gagal menulis ' + path + ' (bentrok terus)');
  }
  async function rawBlob(path) {
    const j = await gh(`/contents/${path}?ref=${cfg.branch}`);
    if (!j) throw new Error('Tidak ada ' + path);
    const r = await fetch(j.download_url); return r.blob();
  }

  /* ---- ChatGPT ---- */
  const visible = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const q = sels => { for (const s of sels) { const e = [...document.querySelectorAll(s)].find(visible); if (e) return e; } return null; };
  const composer = () => q(['#prompt-textarea', 'div[contenteditable="true"][role="textbox"]', 'textarea#mobile-composer-prompt', 'form textarea', 'textarea[placeholder]', 'form div[contenteditable="true"]', 'div.ProseMirror[contenteditable="true"]'])
    || [...document.querySelectorAll('div[contenteditable="true"]')].filter(e => visible(e) && !e.closest('[data-dil-response],[data-message-author-role],[data-message-role]')).pop() || null;
  // tombol kirim: cari yang terlihat dan paling dekat dengan kolom pesan (ChatGPT kadang punya beberapa kolom tersembunyi)
  const isSend = x => visible(x) && (x.getAttribute('data-testid') === 'send-button' || x.id === 'composer-submit-button' || /^(kirim|send)/i.test(x.getAttribute('aria-label') || ''));
  const sendBtn = () => { let r = composer(); for (let i = 0; i < 8 && r; i++) { r = r.parentElement; const b = r && [...r.querySelectorAll('button')].find(isSend); if (b) return b; } return [...document.querySelectorAll('button')].find(isSend) || null; };
  // tombol stop: tombol kirim ChatGPT berubah label jadi "Berhenti membuat" (data-stop-label) saat jawaban sedang ditulis
  const stopBtn = () => [...document.querySelectorAll('[data-testid="stop-button"], button[aria-label]')].find(b => visible(b) &&
    (b.getAttribute('data-testid') === 'stop-button' || (b.hasAttribute('data-stop-label') && b.getAttribute('aria-label') === b.getAttribute('data-stop-label')) ||
     /^(stop (streaming|generating)|hentikan (streaming|membuat|menghasilkan|pembuatan)|berhenti membuat)/i.test(b.getAttribute('aria-label') || ''))) || null;
  // jawaban ChatGPT: tampilan baru = li[data-message-role=assistant]; tampilan lama = [data-message-author-role=assistant]
  // tampilan login terbaru (Des 2026) = div[data-dil-response]
  const outer = list => list.filter(e => !list.some(o => o !== e && o.contains(e)));
  const answers = () => {
    for (const sel of ['[data-dil-response]', 'li[data-message-role="assistant"]', '[data-message-author-role="assistant"]', 'article[data-turn="assistant"]']) { const a = outer([...document.querySelectorAll(sel)]); if (a.length) return a; }
    return [];
  };
  // teks jawaban: kalau ada blok kode JSON, ambil isinya apa adanya (innerText ikut membawa label "json"/"Salin")
  const answerText = a => {
    if (!a) return '';
    const attr = [...a.querySelectorAll('[data-chatgpt-copy-code]')].map(c => (c.getAttribute('data-chatgpt-copy-code') || '').trim()).filter(t => t.startsWith('{') || t.startsWith('['));
    if (attr.length) return '```json\n' + attr[attr.length - 1] + '\n```';
    const codes = [...a.querySelectorAll('code')].map(c => c.textContent.trim()).filter(t => t.startsWith('{') || t.startsWith('['));
    return codes.length ? '```json\n' + codes[codes.length - 1] + '\n```' : a.innerText;
  };
  const isComplete = a => !!a && a.hasAttribute('data-message-complete');

  async function waitFor(fn, ms, what) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(500); }
    throw new Error('Waktu habis menunggu ' + what);
  }
  async function attach(files) {
    const input = [...document.querySelectorAll('input[type=file]')].find(i => !i.accept || i.accept.includes('image')) || document.querySelector('input[type=file]');
    if (!input) throw new Error('Tidak menemukan tombol lampiran (login ChatGPT?)');
    const dt = new DataTransfer(); files.forEach(f => dt.items.add(f));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(4000 + 2500 * files.length); // tunggu unggahan selesai
  }
  /* ---- progres tugas disimpan di tab (sessionStorage), supaya tetap lanjut walau halaman dimuat ulang ---- */
  const PKEY = 'sc_job';
  const prog = { get: () => { try { return JSON.parse(sessionStorage.getItem(PKEY) || 'null'); } catch (e) { return null; } },
    set: v => sessionStorage.setItem(PKEY, JSON.stringify(v)), clear: () => sessionStorage.removeItem(PKEY) };
  const freshChat = () => location.pathname === '/' && !document.querySelector('[data-message-author-role], [data-message-role], [data-dil-message-id], [data-dil-response]');
  const jsonOk = t => { try { extractJSON(t); return true; } catch (e) { return false; } };
  // sisa prompt lama yang dipulihkan ChatGPT di kolom pesan -> kosongkan
  function clearLeftover() {
    const box = composer(); if (!box) return;
    const t = (box.value || box.innerText || '').trim();
    if (!t || !/Kamu penulis cerita|Balasanmu belum sesuai format|storyboard|```json/i.test(t)) return;
    box.focus(); document.execCommand('selectAll', false, null); document.execCommand('delete', false, null);
    if ((box.value || box.innerText || '').trim()) { if (box.tagName === 'TEXTAREA') { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, ''); box.dispatchEvent(new Event('input', { bubbles: true })); } else box.innerHTML = '<p><br></p>'; }
    log('Kolom pesan dibersihkan dari sisa prompt lama.');
  }
  // catatan struktur halaman bila gagal, disimpan ke repo (worker/diagnosa.json) supaya bisa diperiksa
  function diag() {
    const A = e => e ? e.tagName + ' ' + [...e.attributes].filter(a => a.name !== 'class' && a.name !== 'style' && !a.name.startsWith('d')).map(a => a.name + '=' + String(a.value).slice(0, 40)).join(' ') : '-';
    const A2 = e => e ? e.tagName + ' ' + [...e.attributes].filter(a => a.name !== 'class' && a.name !== 'style').map(a => a.name + '=' + String(a.value).slice(0, 40)).join(' ') : '-';
    let r = composer(); for (let i = 0; i < 8 && r && r.parentElement; i++) r = r.parentElement;
    const lastDil = [...document.querySelectorAll('[data-dil-message-id],[data-message-author-role],[data-message-role]')].slice(-6).map(A2);
    return { url: location.href, waktu: new Date().toISOString(), composer: A2(composer()), tombol: r ? [...r.querySelectorAll('button')].map(A2).slice(0, 25) : [], pesan: lastDil, jawaban_terbaca: answers().length, stop: A2(stopBtn()), kirim: A2(sendBtn()) };
  }

  async function typeAndSend(text) {
    const box = await waitFor(composer, 30000, 'kolom pesan');
    box.focus();
    if (box.tagName === 'TEXTAREA' && box.select) box.select();
    document.execCommand('selectAll', false, null);
    const okIns = document.execCommand('insertText', false, text);
    if (!okIns || !(box.value || box.innerText || '').includes(text.slice(0, 20))) {
      if (box.tagName === 'TEXTAREA') { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text); box.dispatchEvent(new Event('input', { bubbles: true })); }
      else box.innerText = text;
    }
    const before = answers().length, path0 = location.pathname;
    await sleep(800);
    const btn = await waitFor(() => { const b = sendBtn(); return b && !b.disabled ? b : null; }, 5000, 'tombol kirim').catch(() => null);
    if (btn) btn.click();
    await sleep(2000);
    const sent = () => answers().length > before || stopBtn() || !(box.value || box.innerText || '').trim() || location.pathname !== path0;
    if (!sent()) {
      log('Tombol kirim tidak bereaksi, mencoba Enter…');
      box.focus(); box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      await sleep(2000);
      if (!sent()) { const f = box.closest('form'); if (f && f.requestSubmit) f.requestSubmit(); await sleep(2000); }
      if (!sent()) throw new Error('Prompt sudah diketik tapi gagal terkirim (tombol kirim/Enter tidak bereaksi)');
    }
    return before;
  }
  // tunggu balasan ke-(before+1) selesai: tombol stop hilang & teks berhenti berubah 5 detik
  async function waitAnswer(before) {
    await waitFor(() => answers().length > before || stopBtn(), 180000, 'balasan dimulai');
    // selesai bila: ditandai complete & diam 2 dtk; atau JSON utuh, tanpa tombol stop & diam 4 dtk; atau diam 25 dtk
    let last = '', stable = 0; const t0 = Date.now();
    while (Date.now() - t0 < ANSWER_TIMEOUT_MS) {
      await sleep(1000);
      const a = answers().at(-1); const t = answers().length > before ? answerText(a) : '';
      if (t && t === last) stable++; else stable = 0;
      if ((isComplete(a) && stable >= 2) || (stable >= 4 && !stopBtn() && jsonOk(t)) || stable >= 25) return t;
      last = t;
    }
    const a = answers().at(-1);
    throw new Error(`Waktu habis menunggu balasan (jawaban terbaca: ${answers().length}, sebelum: ${before}, tombol stop: ${stopBtn() ? (stopBtn().getAttribute('aria-label') || 'ya') : 'tidak'}, panjang teks: ${answerText(a).length})`);
  }
  /* satu langkah tanya-jawab yang bisa dilanjutkan: kirim sekali, simpan hasilnya di progres */
  async function step(p, key, text, check, beforeSend) {
    if (p.done[key]) return p.done[key];
    let reply;
    if (p.sent[key] !== undefined) { log('Melanjutkan: menunggu balasan "' + key + '"…'); reply = await waitAnswer(p.sent[key]); }
    else {
      if (beforeSend) await beforeSend();
      p.sent[key] = answers().length; prog.set(p);
      await typeAndSend(text); log('Terkirim: ' + key + ', menunggu balasan…');
      reply = await waitAnswer(p.sent[key]);
    }
    for (let i = 0; ; i++) {
      try { const j = extractJSON(reply); check(j); p.done[key] = j; prog.set(p); return j; }
      catch (e) {
        if (i >= 2) throw e;
        log('Balasan belum valid (' + e.message + '), minta ulang…');
        const b = answers().length; p.sent[key] = b; prog.set(p);
        await typeAndSend('Balasanmu belum sesuai format (' + e.message + '). Kirim ulang HANYA blok ```json yang valid sesuai format yang diminta.');
        reply = await waitAnswer(b);
      }
    }
  }

  /* ---- tugas ---- */
  async function tokohUtama() {
    try { const c = (await readJSON('config.json')).data; return (c && c.tokoh_utama && c.tokoh_utama.nama) ? c.tokoh_utama : { nama: 'Orna' }; }
    catch (e) { return { nama: 'Orna' }; }
  }
  async function doIde(p) {
    const job = p.job; let ref = null, meta = null;
    const tokoh = await tokohUtama();
    if (job.ref) {
      meta = (await readJSON(`refs/${job.ref}/meta.json`)).data;
      ref = (await readJSON(`refs/${job.ref}/analisis.json`)).data;
      if (!ref) throw new Error('Analisis referensi belum ada');
    }
    const res = await step(p, 'ide', promptIde(job, ref, tokoh, meta), j => { if (!Array.isArray(j.ideas) || j.ideas.length < 3) throw new Error('ideas kurang dari 3'); },
      async () => {
        if (!ref) return;
        const files = [];
        for (const s of ref.sheets || []) { const b = await rawBlob(`refs/${job.ref}/${s}`); files.push(new File([b], s, { type: 'image/jpeg' })); }
        if (files.length) { log('Melampirkan ' + files.length + ' lembar frame referensi…'); await attach(files); }
      });
    const out = { id: job.id, tema: job.tema || '', ref: job.ref || '', sumber: meta && meta.sumber === 'tiktok' ? '@' + meta.akun : (job.ref ? 'video unggahan' : ''), created: new Date().toISOString(), ideas: res.ideas.slice(0, 5) };
    const ex = await readJSON(`ideas/${job.id}.json`);
    await writeJSON(`ideas/${job.id}.json`, out, ex.sha, `Ide cerita ${job.id}`);
    return `ideas/${job.id}.json`;
  }
  async function doNaskah(p) {
    const job = p.job;
    const batch = (await readJSON(`ideas/${job.idea_file}`)).data;
    const idea = batch && batch.ideas[job.idea_index];
    if (!idea) throw new Error('Ide yang dipilih tidak ditemukan');
    log('Menulis naskah: ' + idea.judul);
    const tokoh = await tokohUtama();
    const naskah = await step(p, 'naskah', promptNaskah(idea, tokoh), j => { if (!Array.isArray(j.scenes) || j.scenes.length < 6) throw new Error('kalimat terlalu sedikit'); });
    log(naskah.scenes.length + ' kalimat. Membuat storyboard…');
    const sb = await step(p, 'storyboard', promptStoryboard(STYLE_DEFAULT, tokoh), j => { if (!Array.isArray(j.storyboard) || !j.storyboard.length) throw new Error('storyboard kosong'); });
    const idx = await readJSON('projects/index.json');
    const proj = buildProject(naskah, sb, idx.data ? idx.data.projects : [], { idea_file: job.idea_file, idea_index: job.idea_index, judul: idea.judul }, tokoh);
    await writeJSON(`projects/${proj.slug}/project.json`, proj, null, `Proyek baru dari ChatGPT: ${proj.title}`);
    await update('projects/index.json', d => { d = d || { projects: [] }; if (!d.projects.includes(proj.slug)) d.projects.unshift(proj.slug); return d; }, `Daftarkan ${proj.slug}`);
    return `projects/${proj.slug}`;
  }

  async function heartbeat(msg, current) {
    try { await update('worker/chatgpt.json', () => ({ last_seen: new Date().toISOString(), message: msg, current: current || '' }), 'Detak pekerja ChatGPT'); } catch (e) { log('Detak gagal: ' + e.message); }
  }

  async function finish(p, status, result, note) {
    await update('jobs/chatgpt.json', d => { const j = d && d.jobs.find(x => x.id === p.job.id); if (!j) return undefined; Object.assign(j, { status, result, note, finished: new Date().toISOString() }); return d; }, `Tugas ${p.job.id} ${status}`);
    prog.clear();
  }

  async function runJob(p) {
    log('Tugas ' + p.job.id + ' (' + p.job.type + ')');
    await heartbeat('mengerjakan', p.job.id);
    try {
      const result = p.job.type === 'naskah' ? await doNaskah(p) : await doIde(p);
      log('Selesai: ' + result); await finish(p, 'selesai', result, '');
    } catch (e) {
      log('GAGAL: ' + e.message);
      try { const d = diag(); const ex = await readJSON('worker/diagnosa.json'); await writeJSON('worker/diagnosa.json', d, ex.sha, 'Diagnosa pekerja ChatGPT'); } catch (e2) { log('Diagnosa gagal disimpan: ' + e2.message); }
      await finish(p, 'gagal', '', e.message);
    }
    await sleep(15000);
    location.href = HOME; // tugas berikutnya selalu di obrolan baru
  }

  async function loop() {
    if (!cfg.repo || !cfg.token) { log('Klik "atur" untuk mengisi repo dan token.'); return; }
    // 1) ada tugas yang sedang berjalan di tab ini (halaman sempat dimuat ulang / pindah ke obrolan baru)? lanjutkan
    const cur = prog.get();
    if (cur && cur.job) {
      if (!cur.started && !freshChat()) { location.href = HOME; return; }
      cur.started = true; prog.set(cur);
      if (!Object.keys(cur.sent || {}).length) clearLeftover();
      return runJob(cur);
    }
    log('Aktif. Memantau tugas di ' + cfg.repo);
    clearLeftover();
    let lastBeat = 0;
    for (;;) {
      try {
        if (Date.now() - lastBeat > HEARTBEAT_MS) { await heartbeat('menunggu tugas'); lastBeat = Date.now(); }
        let job = null;
        await update('jobs/chatgpt.json', d => {
          d = d || { jobs: [] };
          // tugas "dikerjakan" > 20 menit = macet -> kembalikan ke antrean, maks 2x
          for (const j of d.jobs) if (j.status === 'dikerjakan' && Date.now() - Date.parse(j.started || 0) > 20 * 60000) {
            j.tries = (j.tries || 0) + 1; j.status = j.tries > 2 ? 'gagal' : 'menunggu'; j.note = 'macet, diulang otomatis';
          }
          job = d.jobs.find(j => j.status === 'menunggu');
          if (!job) return undefined;
          job.status = 'dikerjakan'; job.started = new Date().toISOString(); return d;
        }, 'Pekerja ChatGPT mengambil tugas');
        if (job) {
          const p = { job, sent: {}, done: {}, started: false };
          prog.set(p);
          if (!freshChat()) { log('Membuka obrolan baru untuk ' + job.id + '…'); location.href = HOME; return; }
          p.started = true; prog.set(p);
          clearLeftover();
          return runJob(p);
        }
      } catch (e) { log('Galat: ' + e.message); }
      await sleep(POLL_MS);
    }
  }
  setTimeout(loop, 4000);
})();
// ==UserScript==
// @name         Studio Cerita – pekerja ChatGPT
// @namespace    studio-cerita
// @version      1.3.0
// @updateURL    https://raw.githubusercontent.com/afriyoe/studio-cerita/main/userscript/cerita-chatgpt.user.js
// @downloadURL  https://raw.githubusercontent.com/afriyoe/studio-cerita/main/userscript/cerita-chatgpt.user.js
// @description  Mengambil tugas dari repo Studio Cerita (5 ide cerita, naskah + storyboard), mengerjakannya di ChatGPT, lalu menyimpan hasilnya ke repo. Hanya aktif di https://chatgpt.com/?cerita
// @match        https://chatgpt.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      api.github.com
// @connect      raw.githubusercontent.com
// @connect      objects.githubusercontent.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  /* ================= bagian murni (bisa diuji tanpa browser) ================= */
  const STYLE_DEFAULT = 'Roblox-style 3D game render, blocky avatar characters with simple flat faces, smooth plastic materials, soft global illumination and gentle shadows, glowing bloom effects, vivid saturated colors, cinematic depth of field, vertical 9:16 composition, no text, no logos.';

  function tokohText(tokoh) {
    const t = tokoh || { nama: 'Orna' };
    return `TOKOH UTAMA SELALU bernama "${t.nama}" dan dialah narator ("aku") di setiap cerita` +
      (t.visual_en ? ` (penampilan avatar ${t.nama}: ${t.visual_en})` : '') + `. Tokoh lain boleh ditambahkan dengan nama orisinal.`;
  }

  function promptIde(job, ref, tokoh, meta) {
    let p = `Kamu penulis cerita video pendek TikTok berbahasa Indonesia dengan gaya animasi 3D karakter avatar blok (seperti avatar game blok). Buat 5 ide cerita BARU yang orisinal`;
    if (job.tema) p += ` dengan tema/arah: "${job.tema}"`;
    p += '.\n' + tokohText(tokoh) + '\n\n';
    if (ref) {
      if (meta && meta.sumber === 'tiktok') p += `Referensi berasal dari video TikTok @${meta.akun} (${meta.views || '?'} tayangan). Keterangan videonya: "${String(meta.deskripsi || '').slice(0, 400)}".\n`;
      p += `Sebagai REFERENSI GAYA, ini analisis sebuah video (gambar terlampir berisi cuplikan frame berurutan dari kiri-atas ke kanan-bawah):\n` +
        `- Durasi: ${ref.duration} detik, ${ref.cuts} potongan gambar, rata-rata ${ref.median_shot} detik per shot.\n` +
        (ref.transcript ? `- Transkrip narasi: """${ref.transcript.slice(0, 3500)}"""\n` : '') +
        `Pelajari gaya bercerita, hook pembuka, struktur emosi, tempo, dan jenis twist-nya. JANGAN menyalin alur, nama, kalimat, atau dunia ceritanya; buat cerita yang benar-benar baru.\n\n`;
    }
    p += `Syarat: narasi orang pertama, durasi ±90 detik, kalimat pertama berupa hook kuat, konflik jelas, twist emosional di akhir, cocok untuk semua umur, tanpa karakter/merek berhak cipta, tanpa kekerasan grafis. Kelima ide harus berbeda jauh satu sama lain (genre, setting, emosi).\n\n` +
      `Balas HANYA satu blok \`\`\`json tanpa teks lain, dengan format:\n` +
      `{"ideas":[{"judul":"","logline":"2 kalimat","twist":"","nada":"mis. haru / misteri / lucu","setting":"","karakter":[{"nama":"","peran":"","visual_en":"English visual description of the blocky avatar"}]}]}`;
    return p;
  }

  function promptNaskah(idea, tokoh) {
    return `Tulis naskah lengkap untuk ide cerita ini:\n${JSON.stringify(idea, null, 1)}\n\n` +
      `Aturan:\n- ${tokohText(tokoh)}\n- 14–16 kalimat narasi orang pertama dalam bahasa Indonesia lisan yang emosional, total ±220 kata (±90 detik dibacakan).\n` +
      `- Kalimat pertama adalah hook. Akhiri dengan twist/kalimat penutup yang membekas.\n` +
      `- Tiap kalimat punya "mood": "tenang" | "sedih" | "tegang"; "speed" 0.85–1.12 (lebih cepat saat tegang); "pause" 0.3–1.5 detik (jeda sesudah kalimat).\n` +
      `- Boleh memakai tag suara di awal kalimat seperlunya (maksimal 3): [sigh], [laughter], [surprise-oh], [surprise-ah].\n` +
      `- "characters": semua tokoh yang tampil, dengan "desc" berupa deskripsi visual avatar blok dalam bahasa Inggris (rambut, pakaian, warna) yang konsisten.\n\n` +
      'Balas HANYA satu blok ```json tanpa teks lain:\n' +
      `{"title":"","slug":"huruf-kecil-pakai-tanda-minus","characters":[{"id":"","name":"","desc":""}],"scenes":[{"id":"s01","mood":"tenang","speed":0.95,"pause":0.5,"text":""}]}`;
  }

  function promptStoryboard(style, tokoh) {
    const t = tokoh || { nama: 'Orna' };
    return `Sekarang buat storyboard untuk naskah tadi. Untuk SETIAP kalimat buat 2–3 shot (total 30–36 shot; tiap shot tampil ±2,5–3 detik).\n` +
      `Gaya visual seluruh video: ${style}\n` +
      `Tokoh utama bernama ${t.nama}` + (t.visual_en ? `, penampilannya selalu: ${t.visual_en}` : '') + `. Tulis namanya ("${t.nama}") di image_prompt setiap shot tempat ia tampil.\n` +
      `Tiap shot berisi:\n- "image_prompt": bahasa Inggris, deskripsi SATU frame vertikal 9:16 (subjek, latar, cahaya, sudut kamera). Sebut nama tokoh persis seperti di "characters" bila tampil.\n` +
      `- "motion_prompt": bahasa Inggris, gerakan subjek + gerakan kamera selama klip.\n` +
      `- "model": "omni" untuk aksi atau efek besar (maksimal 8 shot), selain itu "veo-lite".\n` +
      `- "seconds": 4, 6, atau 8 untuk veo-lite; 3–8 untuk omni.\n` +
      `Variasikan sudut kamera (wide, medium, close-up, low angle, over-the-shoulder, top-down) agar tidak monoton.\n\n` +
      'Balas HANYA satu blok ```json tanpa teks lain:\n' +
      `{"storyboard":[{"scene":"s01","shots":[{"image_prompt":"","motion_prompt":"","model":"veo-lite","seconds":8}]}]}`;
  }

  function extractJSON(text) {
    const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]);
    const cands = blocks.length ? blocks : [text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)];
    for (const c of cands.reverse()) {
      try { return JSON.parse(c.trim()); } catch (e) {
        try { return JSON.parse(c.trim().replace(/,\s*([}\]])/g, '$1')); } catch (e2) { /* coba berikutnya */ }
      }
    }
    throw new Error('Balasan ChatGPT bukan JSON yang valid');
  }

  const slugify = s => String(s || 'cerita').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'cerita';

  function buildProject(naskah, sb, existingSlugs, ideaSource, tokoh) {
    let slug = slugify(naskah.slug || naskah.title), n = 2;
    while (existingSlugs.includes(slug)) slug = slugify(naskah.slug || naskah.title) + '-' + n++;
    const byScene = {};
    for (const x of (sb.storyboard || [])) byScene[x.scene] = x.shots || [];
    const MOODS = ['tenang', 'sedih', 'tegang'];
    const scenes = (naskah.scenes || []).map((sc, i) => {
      const id = 's' + String(i + 1).padStart(2, '0');
      const raw = byScene[sc.id] || byScene[id] || [];
      const shots = (raw.length ? raw : [{ image_prompt: sc.text, motion_prompt: 'slow camera push-in', model: 'veo-lite', seconds: 8 }])
        .slice(0, 4).map((s, k) => {
          const model = s.model === 'omni' ? 'omni' : 'veo-lite';
          let sec = Number(s.seconds) || 8;
          sec = model === 'omni' ? Math.min(8, Math.max(3, Math.round(sec))) : [4, 6, 8].find(v => v >= sec) || 8;
          return { id: id + 'abcd'[k], image_prompt: String(s.image_prompt || ''), motion_prompt: String(s.motion_prompt || ''), model, seconds: sec, start: 0, weight: 1, keyframe: '', clip: '', status: 'menunggu', note: '' };
        });
      return { id, mood: MOODS.includes(sc.mood) ? sc.mood : 'tenang', speed: Math.min(1.2, Math.max(0.8, Number(sc.speed) || 1)),
        pause: Math.min(2, Math.max(0.2, Number(sc.pause) || 0.5)), text: String(sc.text || ''), shots };
    });
    if (!scenes.length) throw new Error('Naskah tidak berisi kalimat');
    return {
      slug, title: String(naskah.title || slug), aspect: '9:16', language: 'id', style_prefix: STYLE_DEFAULT,
      characters: (() => {
        const t = tokoh || { nama: 'Orna' };
        const list = (naskah.characters || []).map((c, i) => ({ id: slugify(c.id || c.name || 'tokoh' + i), name: String(c.name || c.id || 'Tokoh'), desc: String(c.desc || ''), ref: '' }));
        let main = list.find(c => c.name.toLowerCase() === String(t.nama).toLowerCase());
        if (!main) { main = { id: slugify(t.nama), name: t.nama, desc: '', ref: '' }; list.unshift(main); }
        if (t.visual_en) main.desc = t.visual_en; // penampilan tokoh utama selalu dari pengaturan
        return [main, ...list.filter(c => c !== main)];
      })(),
      voice: { engine: 'omnivoice', instruct: 'male, young adult, low pitch', audio: 'audio/vo.wav', timing: 'audio/timing.json' },
      source: ideaSource || null, scenes, outputs: []
    };
  }

  if (typeof module !== 'undefined') { module.exports = { promptIde, promptNaskah, promptStoryboard, extractJSON, buildProject, slugify }; return; }

  /* ================= bagian browser ================= */
  // tab khusus: dibuka lewat chatgpt.com/?cerita; tetap dikenali walau ChatGPT mengganti alamat jadi /c/...
  if (new URLSearchParams(location.search).has('cerita')) sessionStorage.setItem('orna_tab', 'cerita');
  if (sessionStorage.getItem('orna_tab') !== 'cerita') return;

  // ChatGPT memblokir fetch langsung ke GitHub (CSP) -> semua permintaan lewat GM_xmlhttpRequest Tampermonkey
  const fetch = (url, opt = {}) => new Promise((res, rej) => GM_xmlhttpRequest({
    method: opt.method || 'GET', url, headers: opt.headers || {}, data: opt.body, responseType: 'blob', timeout: 120000,
    onload: r => res({ ok: r.status >= 200 && r.status < 300, status: r.status,
      blob: async () => r.response, text: async () => await r.response.text(), json: async () => JSON.parse(await r.response.text()) }),
    onerror: () => rej(new Error('jaringan (cek @connect / koneksi)')), ontimeout: () => rej(new Error('timeout')) }));
  const HOME = 'https://chatgpt.com/?cerita';
  const POLL_MS = 30000, HEARTBEAT_MS = 15 * 60000, ANSWER_TIMEOUT_MS = 6 * 60000;
  const cfg = { repo: GM_getValue('repo', ''), branch: GM_getValue('branch', 'main'), token: GM_getValue('token', '') };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---- panel status ---- */
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99999;background:#111;color:#eee;border:1px solid #f5c542;border-radius:10px;padding:10px 12px;font:12px/1.4 system-ui;max-width:320px;box-shadow:0 4px 20px #0008';
  panel.innerHTML = '<b style="color:#f5c542">Studio Cerita · pekerja</b> <a href="#" id="sc-set" style="color:#9cc7ff;float:right">atur</a><div id="sc-log" style="margin-top:6px;white-space:pre-wrap;max-height:160px;overflow:auto"></div>';
  document.body.appendChild(panel);
  const logEl = panel.querySelector('#sc-log');
  const log = t => { const line = new Date().toLocaleTimeString() + ' ' + t; console.log('[studio]', line); logEl.textContent = (line + '\n' + logEl.textContent).slice(0, 3000); };
  panel.querySelector('#sc-set').onclick = e => {
    e.preventDefault();
    const repo = prompt('Repo GitHub (pemilik/nama):', cfg.repo); if (repo === null) return;
    const branch = prompt('Branch:', cfg.branch) || 'main';
    const token = prompt('Token GitHub khusus pekerja (Contents: Read and write). Kosongkan untuk memakai yang lama:', '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) { alert('Repo harus berbentuk pemilik/nama, contoh: afriyoe/studio-cerita'); return; }
    cfg.repo = repo.trim(); cfg.branch = branch.trim(); if (token) cfg.token = token.trim();
    GM_setValue('repo', cfg.repo); GM_setValue('branch', cfg.branch); GM_setValue('token', cfg.token); location.reload();
  };

  /* ---- GitHub ---- */
  const b64e = s => btoa(unescape(encodeURIComponent(s)));
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
  async function gh(path, opt = {}) {
    const r = await fetch('https://api.github.com/repos/' + cfg.repo + path, { ...opt, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, ...(opt.headers || {}) } });
    if (r.status === 404 && (!opt.method || opt.method === 'GET')) return null;
    if (!r.ok) { const e = new Error(r.status + ' ' + (await r.text()).slice(0, 160)); e.status = r.status; throw e; }
    return r.json();
  }
  async function readJSON(path) {
    const j = await gh(`/contents/${path}?ref=${cfg.branch}&t=${Date.now()}`);
    return j ? { data: JSON.parse(b64d(j.content)), sha: j.sha } : { data: null, sha: null };
  }
  async function writeJSON(path, data, sha, msg) {
    const j = await gh(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: msg, content: b64e(JSON.stringify(data, null, 1)), branch: cfg.branch, ...(sha ? { sha } : {}) }) });
    return j.content.sha;
  }
  /* ubah file JSON dengan aman (baca → ubah → tulis, ulang kalau bentrok) */
  async function update(path, fn, msg) {
    for (let i = 0; i < 5; i++) {
      const { data, sha } = await readJSON(path);
      const next = fn(data);
      if (next === undefined) return data;
      try { await writeJSON(path, next, sha, msg); return next; }
      catch (e) { if (e.status !== 409 && e.status !== 422) throw e; await sleep(1500 + Math.random() * 2000); }
    }
    throw new Error('Gagal menulis ' + path + ' (bentrok terus)');
  }
  async function rawBlob(path) {
    const j = await gh(`/contents/${path}?ref=${cfg.branch}`);
    if (!j) throw new Error('Tidak ada ' + path);
    const r = await fetch(j.download_url); return r.blob();
  }

  /* ---- ChatGPT ---- */
  const visible = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const q = sels => { for (const s of sels) { const e = [...document.querySelectorAll(s)].find(visible); if (e) return e; } return null; };
  const composer = () => q(['#prompt-textarea', 'div[contenteditable="true"][role="textbox"]', 'textarea#mobile-composer-prompt', 'form textarea', 'textarea[placeholder]']);
  // tombol kirim: cari yang terlihat dan paling dekat dengan kolom pesan (ChatGPT kadang punya beberapa kolom tersembunyi)
  const isSend = x => visible(x) && (x.getAttribute('data-testid') === 'send-button' || x.id === 'composer-submit-button' || /^(kirim|send)/i.test(x.getAttribute('aria-label') || ''));
  const sendBtn = () => { let r = composer(); for (let i = 0; i < 8 && r; i++) { r = r.parentElement; const b = r && [...r.querySelectorAll('button')].find(isSend); if (b) return b; } return [...document.querySelectorAll('button')].find(isSend) || null; };
  // tombol stop: tombol kirim ChatGPT berubah label jadi "Berhenti membuat" (data-stop-label) saat jawaban sedang ditulis
  const stopBtn = () => [...document.querySelectorAll('[data-testid="stop-button"], button[aria-label]')].find(b => visible(b) &&
    (b.getAttribute('data-testid') === 'stop-button' || (b.hasAttribute('data-stop-label') && b.getAttribute('aria-label') === b.getAttribute('data-stop-label')) ||
     /^(stop (streaming|generating)|hentikan (streaming|membuat|menghasilkan|pembuatan)|berhenti membuat)/i.test(b.getAttribute('aria-label') || ''))) || null;
  // jawaban ChatGPT: tampilan baru = li[data-message-role=assistant]; tampilan lama = [data-message-author-role=assistant]
  const answers = () => {
    for (const sel of ['li[data-message-role="assistant"]', '[data-message-author-role="assistant"]', 'article[data-turn="assistant"]']) { const a = [...document.querySelectorAll(sel)]; if (a.length) return a; }
    return [];
  };
  // teks jawaban: kalau ada blok kode JSON, ambil isinya apa adanya (innerText ikut membawa label "json"/"Salin")
  const answerText = a => {
    if (!a) return '';
    const codes = [...a.querySelectorAll('code')].map(c => c.textContent.trim()).filter(t => t.startsWith('{') || t.startsWith('['));
    return codes.length ? '```json\n' + codes[codes.length - 1] + '\n```' : a.innerText;
  };
  const isComplete = a => !!a && a.hasAttribute('data-message-complete');

  async function waitFor(fn, ms, what) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(500); }
    throw new Error('Waktu habis menunggu ' + what);
  }
  async function attach(files) {
    const input = [...document.querySelectorAll('input[type=file]')].find(i => !i.accept || i.accept.includes('image')) || document.querySelector('input[type=file]');
    if (!input) throw new Error('Tidak menemukan tombol lampiran (login ChatGPT?)');
    const dt = new DataTransfer(); files.forEach(f => dt.items.add(f));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(4000 + 2500 * files.length); // tunggu unggahan selesai
  }
  /* ---- progres tugas disimpan di tab (sessionStorage), supaya tetap lanjut walau halaman dimuat ulang ---- */
  const PKEY = 'sc_job';
  const prog = { get: () => { try { return JSON.parse(sessionStorage.getItem(PKEY) || 'null'); } catch (e) { return null; } },
    set: v => sessionStorage.setItem(PKEY, JSON.stringify(v)), clear: () => sessionStorage.removeItem(PKEY) };
  const freshChat = () => location.pathname === '/' && !document.querySelector('[data-message-author-role], [data-message-role]');

  async function typeAndSend(text) {
    const box = await waitFor(composer, 30000, 'kolom pesan');
    box.focus();
    if (box.tagName === 'TEXTAREA' && box.select) box.select();
    document.execCommand('selectAll', false, null);
    const okIns = document.execCommand('insertText', false, text);
    if (!okIns || !(box.value || box.innerText || '').includes(text.slice(0, 20))) {
      if (box.tagName === 'TEXTAREA') { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, text); box.dispatchEvent(new Event('input', { bubbles: true })); }
      else box.innerText = text;
    }
    const before = answers().length;
    await sleep(800);
    const btn = await waitFor(() => { const b = sendBtn(); return b && !b.disabled ? b : null; }, 20000, 'tombol kirim').catch(() => null);
    if (btn) btn.click();
    await sleep(2000);
    const sent = () => answers().length > before || stopBtn() || !(box.value || box.innerText || '').trim() || location.pathname !== '/';
    if (!sent()) {
      log('Tombol kirim tidak bereaksi, mencoba Enter…');
      box.focus(); box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      await sleep(2000);
      if (!sent()) { const f = box.closest('form'); if (f && f.requestSubmit) f.requestSubmit(); }
    }
    return before;
  }
  // tunggu balasan ke-(before+1) selesai: tombol stop hilang & teks berhenti berubah 5 detik
  async function waitAnswer(before) {
    await waitFor(() => answers().length > before || stopBtn(), 90000, 'balasan dimulai');
    // selesai bila ChatGPT menandai jawabannya complete & teks diam 2 dtk, atau diam 5 dtk tanpa tombol stop, atau diam 20 dtk
    let last = '', stable = 0; const t0 = Date.now();
    while (Date.now() - t0 < ANSWER_TIMEOUT_MS) {
      await sleep(1000);
      const a = answers().at(-1); const t = answers().length > before ? answerText(a) : '';
      if (t && t === last) stable++; else stable = 0;
      if ((isComplete(a) && stable >= 2) || (stable >= 5 && !stopBtn()) || stable >= 20) return t;
      last = t;
    }
    const a = answers().at(-1);
    throw new Error(`Waktu habis menunggu balasan (jawaban terbaca: ${answers().length}, sebelum: ${before}, tombol stop: ${stopBtn() ? (stopBtn().getAttribute('aria-label') || 'ya') : 'tidak'}, panjang teks: ${answerText(a).length})`);
  }
  /* satu langkah tanya-jawab yang bisa dilanjutkan: kirim sekali, simpan hasilnya di progres */
  async function step(p, key, text, check, beforeSend) {
    if (p.done[key]) return p.done[key];
    let reply;
    if (p.sent[key] !== undefined) { log('Melanjutkan: menunggu balasan "' + key + '"…'); reply = await waitAnswer(p.sent[key]); }
    else {
      if (beforeSend) await beforeSend();
      p.sent[key] = answers().length; prog.set(p);
      await typeAndSend(text); log('Terkirim: ' + key + ', menunggu balasan…');
      reply = await waitAnswer(p.sent[key]);
    }
    for (let i = 0; ; i++) {
      try { const j = extractJSON(reply); check(j); p.done[key] = j; prog.set(p); return j; }
      catch (e) {
        if (i >= 2) throw e;
        log('Balasan belum valid (' + e.message + '), minta ulang…');
        const b = answers().length; p.sent[key] = b; prog.set(p);
        await typeAndSend('Balasanmu belum sesuai format (' + e.message + '). Kirim ulang HANYA blok ```json yang valid sesuai format yang diminta.');
        reply = await waitAnswer(b);
      }
    }
  }

  /* ---- tugas ---- */
  async function tokohUtama() {
    try { const c = (await readJSON('config.json')).data; return (c && c.tokoh_utama && c.tokoh_utama.nama) ? c.tokoh_utama : { nama: 'Orna' }; }
    catch (e) { return { nama: 'Orna' }; }
  }
  async function doIde(p) {
    const job = p.job; let ref = null, meta = null;
    const tokoh = await tokohUtama();
    if (job.ref) {
      meta = (await readJSON(`refs/${job.ref}/meta.json`)).data;
      ref = (await readJSON(`refs/${job.ref}/analisis.json`)).data;
      if (!ref) throw new Error('Analisis referensi belum ada');
    }
    const res = await step(p, 'ide', promptIde(job, ref, tokoh, meta), j => { if (!Array.isArray(j.ideas) || j.ideas.length < 3) throw new Error('ideas kurang dari 3'); },
      async () => {
        if (!ref) return;
        const files = [];
        for (const s of ref.sheets || []) { const b = await rawBlob(`refs/${job.ref}/${s}`); files.push(new File([b], s, { type: 'image/jpeg' })); }
        if (files.length) { log('Melampirkan ' + files.length + ' lembar frame referensi…'); await attach(files); }
      });
    const out = { id: job.id, tema: job.tema || '', ref: job.ref || '', sumber: meta && meta.sumber === 'tiktok' ? '@' + meta.akun : (job.ref ? 'video unggahan' : ''), created: new Date().toISOString(), ideas: res.ideas.slice(0, 5) };
    const ex = await readJSON(`ideas/${job.id}.json`);
    await writeJSON(`ideas/${job.id}.json`, out, ex.sha, `Ide cerita ${job.id}`);
    return `ideas/${job.id}.json`;
  }
  async function doNaskah(p) {
    const job = p.job;
    const batch = (await readJSON(`ideas/${job.idea_file}`)).data;
    const idea = batch && batch.ideas[job.idea_index];
    if (!idea) throw new Error('Ide yang dipilih tidak ditemukan');
    log('Menulis naskah: ' + idea.judul);
    const tokoh = await tokohUtama();
    const naskah = await step(p, 'naskah', promptNaskah(idea, tokoh), j => { if (!Array.isArray(j.scenes) || j.scenes.length < 6) throw new Error('kalimat terlalu sedikit'); });
    log(naskah.scenes.length + ' kalimat. Membuat storyboard…');
    const sb = await step(p, 'storyboard', promptStoryboard(STYLE_DEFAULT, tokoh), j => { if (!Array.isArray(j.storyboard) || !j.storyboard.length) throw new Error('storyboard kosong'); });
    const idx = await readJSON('projects/index.json');
    const proj = buildProject(naskah, sb, idx.data ? idx.data.projects : [], { idea_file: job.idea_file, idea_index: job.idea_index, judul: idea.judul }, tokoh);
    await writeJSON(`projects/${proj.slug}/project.json`, proj, null, `Proyek baru dari ChatGPT: ${proj.title}`);
    await update('projects/index.json', d => { d = d || { projects: [] }; if (!d.projects.includes(proj.slug)) d.projects.unshift(proj.slug); return d; }, `Daftarkan ${proj.slug}`);
    return `projects/${proj.slug}`;
  }

  async function heartbeat(msg, current) {
    try { await update('worker/chatgpt.json', () => ({ last_seen: new Date().toISOString(), message: msg, current: current || '' }), 'Detak pekerja ChatGPT'); } catch (e) { log('Detak gagal: ' + e.message); }
  }

  async function finish(p, status, result, note) {
    await update('jobs/chatgpt.json', d => { const j = d && d.jobs.find(x => x.id === p.job.id); if (!j) return undefined; Object.assign(j, { status, result, note, finished: new Date().toISOString() }); return d; }, `Tugas ${p.job.id} ${status}`);
    prog.clear();
  }

  async function runJob(p) {
    log('Tugas ' + p.job.id + ' (' + p.job.type + ')');
    await heartbeat('mengerjakan', p.job.id);
    try {
      const result = p.job.type === 'naskah' ? await doNaskah(p) : await doIde(p);
      log('Selesai: ' + result); await finish(p, 'selesai', result, '');
    } catch (e) {
      log('GAGAL: ' + e.message); await finish(p, 'gagal', '', e.message);
    }
    await sleep(15000);
    location.href = HOME; // tugas berikutnya selalu di obrolan baru
  }

  async function loop() {
    if (!cfg.repo || !cfg.token) { log('Klik "atur" untuk mengisi repo dan token.'); return; }
    // 1) ada tugas yang sedang berjalan di tab ini (halaman sempat dimuat ulang / pindah ke obrolan baru)? lanjutkan
    const cur = prog.get();
    if (cur && cur.job) {
      if (!cur.started && !freshChat()) { location.href = HOME; return; }
      cur.started = true; prog.set(cur);
      return runJob(cur);
    }
    log('Aktif. Memantau tugas di ' + cfg.repo);
    let lastBeat = 0;
    for (;;) {
      try {
        if (Date.now() - lastBeat > HEARTBEAT_MS) { await heartbeat('menunggu tugas'); lastBeat = Date.now(); }
        let job = null;
        await update('jobs/chatgpt.json', d => {
          d = d || { jobs: [] };
          // tugas "dikerjakan" > 20 menit = macet -> kembalikan ke antrean, maks 2x
          for (const j of d.jobs) if (j.status === 'dikerjakan' && Date.now() - Date.parse(j.started || 0) > 20 * 60000) {
            j.tries = (j.tries || 0) + 1; j.status = j.tries > 2 ? 'gagal' : 'menunggu'; j.note = 'macet, diulang otomatis';
          }
          job = d.jobs.find(j => j.status === 'menunggu');
          if (!job) return undefined;
          job.status = 'dikerjakan'; job.started = new Date().toISOString(); return d;
        }, 'Pekerja ChatGPT mengambil tugas');
        if (job) {
          const p = { job, sent: {}, done: {}, started: false };
          prog.set(p);
          if (!freshChat()) { log('Membuka obrolan baru untuk ' + job.id + '…'); location.href = HOME; return; }
          p.started = true; prog.set(p);
          return runJob(p);
        }
      } catch (e) { log('Galat: ' + e.message); }
      await sleep(POLL_MS);
    }
  }
  setTimeout(loop, 4000);
})();
