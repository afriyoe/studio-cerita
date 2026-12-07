// Studio Cerita – pekerja Flow. Aturan main: PROTOKOL.md di repo.
// Klik ikon ekstensi → Jalan saat membuka satu proyek Flow. Setelah reload, lanjut otomatis di halaman proyek.
(() => {
  if (window.top !== window) return;
  const W = ms => new Promise(r => setTimeout(r, ms));
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const vis = e => e && e.getClientRects().length > 0;
  const MODEL = { 'veo-lite': 'Veo 3.1 - Lite', omni: 'Omni 1.2 Flash' };
  const IMG_MODEL = 'Nano Banana Pro';
  const GAYA = 'Rendered like a frame from a high-end 3D animated feature film with soft cinematic lighting, NOT a video game screenshot and NOT a phone screen: no game UI, no HUD, no on-screen buttons, no exit button, no joystick, no menus, no health bars, no chat, no phone frame or screen border, no watermark. Absolutely no name tags, usernames or nicknames floating above any character, and no text anywhere. Characters are classic blocky toy-like avatars (Roblox-like body proportions, smooth plastic surfaces), never Minecraft, never voxel or pixel style. Keep Orna exactly the same in every image.';
  const JEDA = 45000; // jeda antar-generate (ms)
  const VERSI = chrome.runtime.getManifest().version;
  let cfg = { repo: 'afriyoe/studio-cerita', branch: 'main', token: '' }, jalan = false, sibuk = false, pesan = 'siap', saatIni = '';

  // ---------- GitHub ----------
  const API = p => `https://api.github.com/repos/${cfg.repo}/contents/${p}`;
  const H = extra => ({ Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', ...extra });
  const b64e = s => btoa(unescape(encodeURIComponent(s)));
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
  function bufToB64(buf) { let s = '', b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  async function ghJson(p) {
    const r = await fetch(API(p) + `?ref=${cfg.branch}&t=${Date.now()}`, { headers: H() });
    if (r.status === 404) return { data: null, sha: null };
    if (!r.ok) throw new Error(`GitHub ${r.status} ${p}`);
    const j = await r.json();
    return { data: JSON.parse(b64d(j.content)), sha: j.sha };
  }
  async function ghRaw(p) {
    const r = await fetch(API(p) + `?ref=${cfg.branch}`, { headers: H({ Accept: 'application/vnd.github.raw' }) });
    if (!r.ok) throw new Error(`GitHub ${r.status} ${p}`);
    return r.blob();
  }
  async function ghPut(p, b64, sha, msg) {
    if (sha === undefined) { const r = await fetch(API(p) + `?ref=${cfg.branch}`, { headers: H() }); sha = r.ok ? (await r.json()).sha : null; }
    const body = { message: msg, content: b64, branch: cfg.branch }; if (sha) body.sha = sha;
    const r = await fetch(API(p), { method: 'PUT', headers: H({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
    if (r.status === 409 || r.status === 422) return false;
    if (!r.ok) throw new Error(`GitHub ${r.status} tulis ${p}`);
    return true;
  }
  // ubah satu shot dengan aman (baca ulang bila bentrok)
  async function ubahShot(slug, id, fn) {
    for (let i = 0; i < 5; i++) {
      const { data, sha } = await ghJson(`projects/${slug}/project.json`);
      const shot = data.scenes.flatMap(s => s.shots).find(s => s.id === id);
      if (fn(shot) === false) return null;
      if (await ghPut(`projects/${slug}/project.json`, b64e(JSON.stringify(data, null, 1)), sha, `Pekerja Flow: ${id} → ${shot.status}`)) return { data, shot };
      await W(1500);
    }
    throw new Error('gagal menulis project.json (bentrok terus)');
  }
  async function detak() {
    try { await ghPut('worker/status.json', b64e(JSON.stringify({ last_seen: new Date().toISOString(), current: saatIni, message: pesan, agent: 'ekstensi-flow' })), undefined, 'Detak pekerja Flow'); } catch (e) { tampil('detak gagal: ' + e.message); }
  }

  // ---------- halaman Flow ----------
  // label Flow dalam bahasa Inggris dan Indonesia
  const L = (...a) => a.map(x => `[aria-label="${x}"]`).join(',');
  const SEL = { setelan: L('Settings trigger', 'Pemicu setelan'), model: L('Select model family', 'Pilih rangkaian model'), kirim: L('Start generation', 'Mulai pembuatan'),
    plus: L('Add ingredients to the prompt box', 'Tambahkan bahan ke kotak perintah'), prompt: L('What do you want to create?', 'Apa yang ingin Anda buat?') };
  const RADIO = { Image: ['Image', 'Gambar'], Video: ['Video'], Frames: ['Frames', 'Frame'] };
  const radio = t => $$('[role=radio]').filter(vis).find(e => (RADIO[t] || [t]).some(x => e.innerText.trim().endsWith(x)));
  async function bukaSetelan() {
    for (let i = 0; i < 3 && !radio('Video'); i++) { const t = $$('button').filter(b => b.matches(SEL.setelan) && vis(b)).pop(); if (t) await klikAsli(t); await W(700); }
    if (!radio('Video')) throw new Error('panel setelan tidak terbuka');
  }
  async function tutupMenu() { if (radio('Video')) { const t = $$('button').filter(b => b.matches(SEL.setelan) && vis(b)).pop(); if (t) await klikAsli(t); await W(400); } }
  const nama = e => e.innerText.split('\n')[0].replace(/arrow_drop_down/g, '').replace(/^[^\w]+/, '').trim();
  const cocok = (e, t) => { const n = nama(e); return n === t || (n.startsWith(t + ' ') && !n.includes('[')); };
  // label tombol Flow kadang basi, jadi item selalu diklik ulang
  async function pilihMenu(tombol, teks) {
    if (!tombol) throw new Error(`menu untuk "${teks}" tidak ada`);
    await klikAsli(tombol); await W(500);
    const lama = new Set($$('[role=menuitem],[role=option],[role=menuitemradio]').filter(vis));
    const it = [...lama].find(e => cocok(e, teks));
    if (!it) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); throw new Error(`pilihan "${teks}" tidak ada`); }
    await klikAsli(it); await W(500);
    const sub = $$('[role=menuitem],[role=option],[role=menuitemradio]').filter(e => vis(e) && !lama.has(e));
    if (sub.length) { await klikAsli(sub.find(e => !/lower priority/i.test(e.innerText)) || sub[0]); }
  }
  async function klik(t) { const r = radio(t); if (!r) throw new Error(`tombol "${t}" tidak ada`); if (r.getAttribute('aria-checked') !== 'true') { await klikAsli(r); } }
  async function isiPrompt(teks) {
    const box = document.querySelector('[contenteditable=true]:is(' + SEL.prompt + ')') || $$('[contenteditable=true]').filter(vis).pop();
    if (!box) throw new Error('kotak prompt tidak ada');
    box.focus(); await W(200);
    document.execCommand('selectAll'); document.execCommand('insertText', false, teks); await W(400);
    if (!box.innerText.trim()) throw new Error('prompt gagal diisi');
    box.dispatchEvent(new InputEvent('input', { bubbles: true })); await W(600);
    return box;
  }
  async function klikAsli(el) {
    el.scrollIntoView({ block: 'center' }); await W(300);
    const r = el.getBoundingClientRect();
    const h = await chrome.runtime.sendMessage({ sc: 'klik', x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
    if (h && !h.ok) throw new Error('klik asli gagal: ' + h.err);
    await W(800);
  }
  // PakFlow menyembunyikan tombol kirim (data-hide-submit) selama ia menyetel model atau ada >=2 generate berjalan
  async function kirim(box) {
    const t0 = Date.now(); let tb;
    while (Date.now() - t0 < 120000) {
      tb = $$('button').filter(b => b.matches(SEL.kirim)).pop();
      if (tb && tb.getAttribute('data-hide-submit') !== 'true' && !tb.disabled) break;
      tampil('menunggu tombol kirim dari PakFlow'); await W(2000); tb = null;
    }
    if (!tb) throw new Error('tombol kirim disembunyikan PakFlow > 2 menit (ada generate lain berjalan?)');
    // klik mouse asli (lewat chrome.debugger) di tengah tombol kirim
    tb.scrollIntoView({ block: 'center' }); await W(300);
    const r = tb.getBoundingClientRect();
    const h = await chrome.runtime.sendMessage({ sc: 'klik', x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
    if (h && !h.ok) throw new Error('klik asli gagal: ' + h.err);
    await W(3000);
    if (box.innerText.trim()) { box.focus(); await chrome.runtime.sendMessage({ sc: 'enter' }); await W(3000); }
    if (box.innerText.trim()) throw new Error('prompt tidak terkirim');
  }
  const TILE = 'img[src*="/asb/"]';
  const mediaSrc = () => new Set($$(TILE + ', video').map(e => e.currentSrc || e.src).filter(Boolean));
  const persen = () => /(^|\s)\d{1,3}%(\s|$)/.test(document.querySelector('main')?.innerText || document.body.innerText);
  // hasil baru: tile baru yang sudah selesai (tanpa "%" di tile itu sendiri).
  // Bila ada >1 kandidat (proyek bersama), pilih yang panel detailnya memuat potongan prompt kita.
  async function tungguHasil(sebelum, jenis, batasMs, potongan) {
    const t0 = Date.now(), sel = jenis === 'video' ? 'video' : TILE;
    const tileDari = el => { let t = el; for (let i = 0; i < 6 && t.parentElement; i++) { t = t.parentElement; if (t.getBoundingClientRect().height > 120) break; } return t; };
    while (Date.now() - t0 < batasMs) {
      await W(5000);
      const baru = $$(sel).filter(e => { const s = e.currentSrc || e.src; return s && !sebelum.has(s) && !/\b\d{1,3}%/.test(tileDari(e).innerText || ''); });
      tampil(`menunggu hasil (${Math.round((Date.now() - t0) / 1000)} dtk, ${baru.length} baru)`);
      if (baru.length === 1) return baru[0];
      for (const el of baru) {
        await klikAsli(el); await W(1000);
        if (document.body.innerText.toLowerCase().replace(/\s+/g, ' ').includes(potongan)) return el;
      }
      const teks = document.body.innerText.slice(-4000);
      if (Date.now() - t0 > 20000 && /couldn.t generate|generation failed|violat|not enough credits/i.test(teks)) throw new Error('Flow menolak/gagal: ' + (teks.match(/[^\n]*(couldn.t generate|failed|violat|credits)[^\n]*/i) || [''])[0].slice(0, 120));
    }
    throw new Error('waktu habis menunggu hasil');
  }
  const potong = t => t.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40);
  async function unduh(el) {
    let src = el.currentSrc || el.src || el.querySelector?.('source')?.src || '';
    if (el.tagName === 'IMG') { const besar = $$('img').filter(i => vis(i) && i.naturalWidth > el.naturalWidth && i.src.includes('/asb/')).sort((x, y) => y.naturalWidth - x.naturalWidth)[0]; if (besar) src = besar.src; }
    if (!src || src.startsWith('blob:') && el.tagName !== 'VIDEO') throw new Error('alamat file hasil tidak ditemukan');
    const r = await fetch(src, { credentials: 'include' });
    if (!r.ok) throw new Error('unduh hasil gagal ' + r.status);
    return r.arrayBuffer();
  }
  const adaPakFlow = () => !!document.getElementById('pf-core-module-style');
  // unggah file repo lewat tombol "Upload media" di dialog yang sedang terbuka
  async function unggahLewat(dlg, repoPath, nama) {
    const tb = $$('button,[role=button]', dlg).filter(vis).find(b => /upload media/i.test(b.innerText));
    if (!tb) throw new Error('tombol Upload media tidak ada');
    const f = await chrome.runtime.sendMessage({ sc: 'siapkanFile', repo: cfg.repo, branch: cfg.branch, token: cfg.token, path: repoPath, nama });
    if (!f || !f.ok) throw new Error('siapkan file: ' + (f && f.err));
    tb.scrollIntoView({ block: 'center' }); await W(300);
    const r = tb.getBoundingClientRect();
    const h = await chrome.runtime.sendMessage({ sc: 'unggahFile', path: f.path, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
    if (!h || !h.ok) throw new Error('unggah: ' + (h && h.err));
    await W(9000);
  }
  async function pilihDiDialog(dlg, nama) {
    const up = $$('button,[role=tab],[role=button],[role=menuitem]', dlg).find(b => /uploads$|file yang diupload/i.test(b.innerText.trim())); if (up) await klikAsli(up);
    const cariBox = $$('input', dlg).find(i => /search|telusuri/i.test(i.placeholder || i.getAttribute('aria-label') || ''));
    if (cariBox) { cariBox.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, nama); cariBox.dispatchEvent(new Event('input', { bubbles: true })); await W(2500); }
    const item = $$('button,[role=option],[role=button],[role=listitem],[role=menuitem]', dlg).filter(vis).find(b => b.querySelector('img') && (!cariBox || b.innerText.toLowerCase().includes(nama.toLowerCase().slice(0, 18))));
    if (!item) throw new Error('gambar "' + nama + '" tidak ditemukan di pemilih');
    await klikAsli(item);
    const tambah = $$('button', dlg).filter(vis).find(b => /add to prompt|tambahkan ke|^add$|^tambahkan$|done|selesai|select|pilih$/i.test(b.innerText.trim()));
    if (!tambah) throw new Error('tombol Add to prompt tidak ada');
    await klikAsli(tambah); await W(800);
  }

  // referensi Orna (refs/orna.jpg di repo) ditempel lewat tombol + (Add ingredients) supaya karakternya konsisten
  async function tempelRef() {
    const plus = $$('button').filter(b => b.matches(SEL.plus) && vis(b)).pop();
    if (!plus) throw new Error('tombol + tidak ada');
    await klikAsli(plus); await W(1200);
    const dlg = $$('.add-menu-popover-container,[role=dialog],[role=menu]').filter(vis).pop();
    if (!dlg) throw new Error('pemilih bahan tidak terbuka');
    if (!sessionStorage.getItem('sc_ref_' + location.pathname)) { await unggahLewat(dlg, 'refs/orna.jpg', 'orna_ref.jpg'); sessionStorage.setItem('sc_ref_' + location.pathname, '1'); }
    await pilihDiDialog(dlg, 'orna_ref');
  }

  // ---------- satu shot ----------
  async function buatGambar(proj, shot) {
    // prompt di storyboard biasanya sudah lengkap (gaya + tokoh); tambahkan hanya bila belum ada
    const lengkap = /roblox-style|blocky/i.test(shot.image_prompt) && shot.image_prompt.length > 250;
    const tokoh = lengkap ? '' : proj.characters.filter(c => new RegExp(`\\b${c.name}\\b`, 'i').test(shot.image_prompt)).map(c => `${c.name}: ${c.desc}`).join('. ');
    const dasar = lengkap ? shot.image_prompt : [proj.style_prefix, tokoh, shot.image_prompt].filter(Boolean).join(' ');
    // kata "Roblox" memancing tampilan game (nama di atas kepala, tombol); ganti dengan deskripsi netral
    const prompt = dasar.replace(/Roblox-style 3D game render/gi, 'stylized 3D animated film still').replace(/Roblox[- ]style/gi, 'blocky toy-style').replace(/\bRoblox\b/gi, 'blocky toy') + ' ' + GAYA;
    const box = await isiPrompt(prompt);
    if (/\borna\b/i.test(prompt)) {
      try { await tempelRef(); } catch (e) { tampil('referensi Orna gagal ditempel: ' + e.message); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await W(500); }
      if (!box.innerText.trim()) { box.focus(); document.execCommand('insertText', false, prompt); await W(400); }
    }
    // menu setelan dibiarkan TERBUKA: PakFlow hanya memunculkan tombol kirim di mode Image selama menu ini terlihat
    await bukaSetelan(); await klik('Image');
    const rasio = $$('button').filter(vis).find(b => /^\d+:\d+\s*arrow_drop_down/.test(b.innerText.trim()));
    if (rasio) await pilihMenu(rasio, proj.aspect || '9:16');
    const model = $$('button').filter(vis).find(b => /Nano Banana/.test(b.innerText) && /arrow_drop_down/.test(b.innerText)); if (model) await pilihMenu(model, IMG_MODEL);
    await klik('x1');
    if (!radio('Image')) { await bukaSetelan(); await klik('Image'); }
    const sebelum = mediaSrc();
    await kirim(box);
    const el = await tungguHasil(sebelum, 'gambar', 4 * 60000, potong(prompt));
    const buf = await unduh(el);
    const path = `media/keyframes/${shot.id}.jpg`;
    await ghPut(`projects/${proj.slug}/${path}`, bufToB64(buf), undefined, `Gambar kunci ${shot.id}`);
    return { path, blob: new Blob([buf], { type: 'image/jpeg' }) };
  }
  async function buatKlip(proj, shot) {
    await bukaSetelan(); await klik('Video'); await klik('Frames'); await klik(proj.aspect === '16:9' ? '16:9' : '9:16');
    // dengan PakFlow model video TIDAK diubah (PakFlow memaksa Veo 3.1 - Lite [Lower Priority]); tanpa PakFlow pakai model shot
    if (!adaPakFlow()) await pilihMenu($$('button').filter(b => b.matches(SEL.model) && vis(b)).pop(), MODEL[shot.model] || MODEL['veo-lite']);
    const det = [4, 6, 8].find(d => d >= (shot.seconds || 4)) || 8;
    if (radio(det + 's')) await klik(det + 's');
    const slider = $$('input[type=range]').filter(vis).find(i => /durasi|duration/i.test(i.getAttribute('aria-label') || ''));
    if (slider) { // Omni: nilai slider = detik - 3
      const target = Math.max(+slider.min, Math.min(+slider.max, (shot.seconds || 4) - 3));
      slider.focus(); const beda = target - +slider.value;
      for (let i = 0; i < Math.abs(beda); i++) await chrome.runtime.sendMessage({ sc: 'tombol', key: beda > 0 ? 'ArrowRight' : 'ArrowLeft' });
    }
    await klik('x1'); await tutupMenu();
    // frame awal: unggah gambar kunci dari repo dengan nama unik, lalu pilih lewat pencarian
    const namaFile = `sc_${shot.id}_${Date.now() % 100000}`;
    const tStart = $$('button').filter(vis).find(b => /^(start|awal)$/i.test(b.innerText.trim()));
    if (!tStart) throw new Error('kotak Start tidak ada (mode Frames belum aktif?)');
    await klikAsli(tStart); await W(1200);
    const dlg = $$('.add-menu-popover-container,[role=dialog]').filter(vis).find(d => /frame image|gambar bingkai/i.test(d.innerText));
    if (!dlg) throw new Error('pemilih frame tidak terbuka');
    await unggahLewat(dlg, `projects/${proj.slug}/${shot.keyframe}`, namaFile + '.jpg');
    await pilihDiDialog(dlg, namaFile);
    const sebelum = mediaSrc();
    await kirim(await isiPrompt(shot.motion_prompt));
    const el = await tungguHasil(sebelum, 'video', 10 * 60000, potong(shot.motion_prompt));
    const buf = await unduh(el);
    const path = `media/clips/${shot.id}.mp4`;
    await ghPut(`projects/${proj.slug}/${path}`, bufToB64(buf), undefined, `Klip ${shot.id}`);
    return path;
  }
  async function cariTugas() {
    const { data: idx } = await ghJson('projects/index.json');
    for (const slug of idx?.projects || []) {
      const { data } = await ghJson(`projects/${slug}/project.json`);
      for (const sc of data?.scenes || []) for (const sh of sc.shots) if (sh.status === 'menunggu' || sh.status === 'gambar_siap') return { slug, id: sh.id };
    }
    return null;
  }
  async function kerjakanSatu() {
    const t = await cariTugas(); if (!t) { pesan = 'antrean kosong'; return false; }
    let awal;
    const klaim = await ubahShot(t.slug, t.id, s => { if (!['menunggu', 'gambar_siap'].includes(s.status)) return false; awal = s.status; s.status = 'dikerjakan'; s.note = ''; });
    if (!klaim) return true;
    const { data: proj, shot } = klaim; saatIni = `${t.slug}/${t.id}`;
    try {
      let blob = null;
      if (!shot.keyframe || awal === 'menunggu') {
        pesan = 'membuat gambar kunci'; tampil(); await detak();
        const kf = await buatGambar(proj, shot);
        await ubahShot(t.slug, t.id, s => { s.keyframe = kf.path; }); shot.keyframe = kf.path; blob = kf.blob;
        await W(JEDA);
      }
      pesan = 'membuat klip'; tampil(); await detak();
      const clip = await buatKlip(proj, shot);
      await ubahShot(t.slug, t.id, s => { s.clip = clip; s.status = 'klip_siap'; s.note = ''; });
      pesan = `selesai ${t.id}`;
    } catch (e) {
      pesan = `gagal ${t.id}: ${e.message}`;
      await ubahShot(t.slug, t.id, s => { s.status = 'gagal'; s.note = e.message.slice(0, 200); }).catch(() => {});
    }
    saatIni = ''; tampil(); await detak();
    return true;
  }
  async function putaran() {
    if (!jalan || sibuk) return; sibuk = true;
    try { if (await kerjakanSatu()) await W(JEDA); } catch (e) { pesan = 'error: ' + e.message; }
    sibuk = false; tampil();
  }

  // ---------- kendali lewat popup ekstensi (tidak ada apa pun yang ditambahkan ke halaman Flow) ----------
  function tampil(m) { if (m) pesan = m; try { chrome.storage.local.set({ status: { pesan, jalan, saatIni, url: location.pathname, t: Date.now() } }); } catch (e) {} }
  const diProyek = () => location.pathname.startsWith('/project/');
  chrome.storage.local.get(['cfg', 'jalan'], v => {
    if (v.cfg) cfg = { ...cfg, ...v.cfg };
    jalan = !!v.jalan && diProyek(); if (diProyek()) tampil();
    if (jalan) { detak(); putaran(); }
  });
  chrome.storage.onChanged.addListener(ch => {
    if (ch.cfg) cfg = { ...cfg, ...ch.cfg.newValue };
    if (ch.jalan && diProyek()) { jalan = !!ch.jalan.newValue; tampil(jalan ? 'mulai' : 'berhenti'); if (jalan) { detak(); putaran(); } }
  });
  setInterval(putaran, 60000);
  setInterval(() => { if (jalan) detak(); }, 60000);
})();
