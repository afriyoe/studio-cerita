// Studio Cerita – pekerja Flow. Aturan main: PROTOKOL.md di repo.
// Tekan "Jalan" di panel kuning saat membuka satu proyek Flow. Setelah reload, lanjut otomatis di halaman proyek.
(() => {
  if (window.top !== window) return;
  const W = ms => new Promise(r => setTimeout(r, ms));
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const vis = e => e && e.getClientRects().length > 0;
  const MODEL = { 'veo-lite': 'Veo 3.1 - Lite', omni: 'Omni 1.2 Flash' };
  const IMG_MODEL = 'Nano Banana 2.1';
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
  const radio = t => $$('[role=radio]').filter(vis).find(e => e.innerText.trim().endsWith(t));
  async function bukaSetelan() { if (!radio('Video')) { document.querySelector('button[aria-label="Settings trigger"]')?.click(); await W(800); } if (!radio('Video')) throw new Error('panel setelan tidak terbuka'); }
  async function tutupMenu() { if (radio('Video')) { document.querySelector('button[aria-label="Settings trigger"]')?.click(); await W(500); } }
  const nama = e => e.innerText.split('\n')[0].replace(/arrow_drop_down/g, '').replace(/^[^\w]+/, '').trim();
  const cocok = (e, t) => { const n = nama(e); return n === t || (n.startsWith(t + ' ') && !n.includes('[')); };
  // label tombol Flow kadang basi, jadi item selalu diklik ulang
  async function pilihMenu(tombol, teks) {
    if (!tombol) throw new Error(`menu untuk "${teks}" tidak ada`);
    tombol.click(); await W(700);
    const lama = new Set($$('[role=menuitem],[role=option],[role=menuitemradio]').filter(vis));
    const it = [...lama].find(e => cocok(e, teks));
    if (!it) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); throw new Error(`pilihan "${teks}" tidak ada`); }
    it.click(); await W(700);
    const sub = $$('[role=menuitem],[role=option],[role=menuitemradio]').filter(e => vis(e) && !lama.has(e));
    if (sub.length) { (sub.find(e => !/lower priority/i.test(e.innerText)) || sub[0]).click(); await W(600); }
  }
  async function klik(t) { const r = radio(t); if (!r) throw new Error(`tombol "${t}" tidak ada`); if (r.getAttribute('aria-checked') !== 'true') { r.click(); await W(400); } }
  async function isiPrompt(teks) {
    const box = document.querySelector('[contenteditable=true][aria-label="What do you want to create?"]') || $$('[contenteditable=true]').filter(vis).pop();
    if (!box) throw new Error('kotak prompt tidak ada');
    box.focus(); await W(200);
    document.execCommand('selectAll'); document.execCommand('insertText', false, teks); await W(400);
    if (!box.innerText.trim()) throw new Error('prompt gagal diisi');
    box.dispatchEvent(new InputEvent('input', { bubbles: true })); await W(600);
    return box;
  }
  async function kirim(box) {
    const tb = $$('button[aria-label="Start generation"]').pop();
    if (tb && tb.getAttribute('data-hide-submit') === 'true') throw new Error('tombol generate disembunyikan PakFlow');
    if (tb && !tb.disabled) tb.click();
    await W(3000);
    if (box.innerText.trim()) {
      box.focus();
      for (const t of ['keydown', 'keypress', 'keyup']) box.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      await W(3000);
    }
    if (box.innerText.trim()) throw new Error('prompt tidak terkirim (tombol generate tidak merespons)');
  }
  const mediaSrc = () => new Set($$('img[alt^="Tile"], video').map(e => e.currentSrc || e.src).filter(Boolean));
  const persen = () => /(^|\s)\d{1,3}%(\s|$)/.test(document.querySelector('main')?.innerText || document.body.innerText);
  // hasil baru hanya diterima bila panel detailnya memuat potongan prompt kita (proyek bisa dipakai orang lain)
  async function tungguHasil(sebelum, jenis, batasMs, potongan) {
    const t0 = Date.now(), dicek = new Set(sebelum);
    const cari = () => $$(jenis === 'video' ? 'video' : 'img[alt^="Tile"]').filter(e => { const s = e.currentSrc || e.src; return s && !dicek.has(s); });
    while (Date.now() - t0 < batasMs) {
      await W(5000);
      if (persen()) continue;
      for (const el of cari()) {
        const src = el.currentSrc || el.src; dicek.add(src);
        el.scrollIntoView({ block: 'center' }); el.click(); await W(1500);
        if (document.body.innerText.toLowerCase().includes(potongan)) return el;
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await W(500);
      }
      const teks = document.body.innerText;
      if (Date.now() - t0 > 20000 && /couldn.t generate|generation failed|violat|not enough credits/i.test(teks.slice(-4000))) throw new Error('Flow menolak/gagal: ' + (teks.match(/[^\n]*(couldn.t generate|failed|violat|credits)[^\n]*/i) || [''])[0].slice(0, 120));
    }
    throw new Error('waktu habis menunggu hasil');
  }
  const potong = t => t.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40);
  function tungguUnduhan(batasMs = 90000) {
    return new Promise((ok, gagal) => {
      const to = setTimeout(() => { window.removeEventListener('message', h); gagal(new Error('unduhan tidak tertangkap')); }, batasMs);
      function h(e) { if (e.source === window && e.data?.sc === 'dl') { clearTimeout(to); window.removeEventListener('message', h); e.data.err ? gagal(new Error(e.data.err)) : ok(e.data.buf); } }
      window.addEventListener('message', h);
    });
  }
  async function unduh(el) {
    const tunggu = tungguUnduhan();
    window.postMessage({ sc: 'cap' }, '*');
    const tb = $$('button[aria-label="Download"]').filter(vis).pop();
    if (!tb) throw new Error('tombol Download tidak ada');
    tb.click(); await W(1200);
    const opsi = $$('[role=menuitem],[role=option]').filter(vis);
    if (opsi.length) (opsi.find(o => /720|original|asli/i.test(o.innerText)) || opsi[0]).click();
    return tunggu;
  }
  async function unggahKeFlow(blob, nama) {
    const tunggu = new Promise(r => { const h = e => { if (e.source === window && e.data?.sc === 'file-ready') { window.removeEventListener('message', h); r(); } }; window.addEventListener('message', h); setTimeout(r, 8000); });
    window.postMessage({ sc: 'file' }, '*');
    const tb = $$('button,[role=button]').filter(vis).find(b => /upload media/i.test(b.innerText));
    if (!tb) throw new Error('tombol Upload media tidak ada');
    tb.click(); await tunggu;
    const inp = document.querySelector('input[data-sc-file]') || $$('input[type=file]').pop();
    if (!inp) throw new Error('input file tidak ditemukan');
    inp.removeAttribute('data-sc-file');
    const dt = new DataTransfer(); dt.items.add(new File([blob], nama, { type: blob.type || 'image/jpeg' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    await W(8000);
  }

  // ---------- satu shot ----------
  async function buatGambar(proj, shot) {
    const tokoh = proj.characters.filter(c => new RegExp(`\\b${c.name}\\b`, 'i').test(shot.image_prompt)).map(c => `${c.name}: ${c.desc}`).join('. ');
    const prompt = [proj.style_prefix, tokoh, shot.image_prompt].filter(Boolean).join(' ');
    await bukaSetelan(); await klik('Image');
    const rasio = $$('button').filter(vis).find(b => /^\d+:\d+\s*arrow_drop_down/.test(b.innerText.trim()));
    if (rasio) await pilihMenu(rasio, proj.aspect || '9:16');
    const model = $$('button').filter(vis).find(b => /Nano Banana/.test(b.innerText) && /arrow_drop_down/.test(b.innerText)); if (model) await pilihMenu(model, IMG_MODEL);
    await klik('x1'); await tutupMenu();
    const sebelum = mediaSrc();
    await kirim(await isiPrompt(prompt));
    const el = await tungguHasil(sebelum, 'gambar', 4 * 60000, potong(prompt));
    const buf = await unduh(el);
    const path = `media/keyframes/${shot.id}.jpg`;
    await ghPut(`projects/${proj.slug}/${path}`, bufToB64(buf), undefined, `Gambar kunci ${shot.id}`);
    return { path, blob: new Blob([buf], { type: 'image/jpeg' }) };
  }
  async function buatKlip(proj, shot, blob) {
    await bukaSetelan(); await klik('Video'); await klik('Frames'); await klik(proj.aspect === '16:9' ? '16:9' : '9:16');
    await pilihMenu($$('button[aria-label="Select model family"]').filter(vis).pop(), MODEL[shot.model] || MODEL['veo-lite']);
    const det = [4, 6, 8].find(d => d >= (shot.seconds || 4)) || 8;
    await klik(det + 's'); await klik('x1'); await tutupMenu();
    // frame awal: selalu unggah gambar kunci sendiri dengan nama unik, lalu cari namanya
    const namaFile = `sc_${proj.slug.slice(0, 12)}_${shot.id}_${Date.now() % 100000}`;
    if (!blob) blob = await ghRaw(`projects/${proj.slug}/${shot.keyframe}`);
    $$('button').filter(vis).find(b => b.innerText.trim() === 'Start')?.click(); await W(1500);
    let dlg = $$('[role=dialog]').find(d => /frame image/i.test(d.innerText));
    if (!dlg) throw new Error('pemilih frame tidak terbuka');
    await unggahKeFlow(blob, namaFile + '.jpg');
    dlg = $$('[role=dialog]').find(d => /frame image/i.test(d.innerText)) || dlg;
    $$('button,[role=tab],[role=button]', dlg).find(b => /^uploads$/i.test(b.innerText.trim()))?.click(); await W(1000);
    const cariBox = $$('input', dlg).find(i => /search/i.test(i.placeholder || i.getAttribute('aria-label') || ''));
    if (cariBox) { cariBox.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, namaFile); cariBox.dispatchEvent(new Event('input', { bubbles: true })); await W(2500); }
    const item = $$('button,[role=option],[role=button],[role=listitem]', dlg).filter(vis).find(b => b.querySelector('img') && (!cariBox || b.innerText.includes(namaFile.slice(0, 20))))
      || (cariBox ? null : $$('button,[role=option],[role=button]', dlg).filter(vis).find(b => b.querySelector('img')));
    if (!item) throw new Error('gambar kunci yang diunggah tidak ditemukan di pemilih');
    item.click(); await W(800);
    const tambah = $$('button', dlg).find(b => /add to prompt/i.test(b.innerText)); if (!tambah) throw new Error('tombol Add to prompt tidak ada');
    tambah.click(); await W(1200);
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
      const clip = await buatKlip(proj, shot, blob);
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

  // ---------- panel ----------
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:12px;bottom:60px;z-index:2147483647;background:#111;color:#eee;border:1px solid #f5c542;border-radius:10px;padding:8px 10px;font:12px system-ui;max-width:320px';
  const judul = document.createElement('b'); judul.textContent = 'Pekerja Flow v' + VERSI + ' '; judul.style.color = '#f5c542';
  const st = document.createElement('div'); st.style.margin = '4px 0';
  const bJ = document.createElement('button'), bA = document.createElement('button'), bP = document.createElement('button');
  for (const b of [bJ, bA, bP]) b.style.cssText = 'background:#333;color:#fff;border:1px solid #666;border-radius:6px;padding:3px 8px;margin-right:6px;cursor:pointer';
  bA.textContent = 'atur'; bP.textContent = 'perbarui'; bP.title = 'Muat ulang ekstensi setelah file diperbarui';
  box.append(judul, st, bJ, bA, bP);
  function tampil(m) { if (m) pesan = m; st.textContent = (jalan ? '● jalan' : '○ berhenti') + ' — ' + pesan; bJ.textContent = jalan ? 'Berhenti' : 'Jalan'; }
  bP.onclick = () => { try { chrome.runtime.sendMessage({ sc: 'reload' }); } catch (e) {} setTimeout(() => location.reload(), 1500); };
  bJ.onclick = () => { if (!cfg.token) return bA.onclick(); jalan = !jalan; chrome.storage.local.set({ jalan }); tampil(); if (jalan) { detak(); putaran(); } };
  bA.onclick = () => {
    const repo = prompt('Repo (pemilik/nama):', cfg.repo); if (repo === null) return;
    const token = prompt('Token pekerja (fine-grained, repo ini saja, Contents: Read and write):', cfg.token ? '(tetap)' : ''); if (token === null) return;
    cfg.repo = repo.trim(); if (token && token !== '(tetap)') cfg.token = token.trim();
    chrome.storage.local.set({ cfg }); tampil('tersimpan');
  };
  chrome.storage.local.get(['cfg', 'jalan'], v => {
    if (v.cfg) cfg = { ...cfg, ...v.cfg };
    jalan = !!v.jalan && location.pathname.startsWith('/project/');
    document.documentElement.appendChild(box); tampil();
    if (jalan) { detak(); putaran(); }
  });
  setInterval(() => { if (!box.isConnected) document.documentElement.appendChild(box); }, 3000);
  setInterval(putaran, 60000);
  setInterval(() => { if (jalan) detak(); }, 60000);
})();
