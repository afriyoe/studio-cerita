// ==UserScript==
// @name         Studio Cerita – perekam halaman Flow
// @namespace    studio-cerita
// @version      1.0.1
// @description  Merekam struktur halaman Google Flow (tanpa isi pribadi) supaya pekerja Flow bisa dibuat. Klik "Rekam" di setiap tahap, lalu "Unduh".
// @match        https://labs.google/*
// @match        https://*.labs.google/*
// @match        https://flow.google.com/*
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window) return;
  const KEY = 'sc_flow_rekaman';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const save = v => localStorage.setItem(KEY, JSON.stringify(v));

  const KEEP = /^(id|role|type|name|placeholder|aria-[\w-]+|data-[\w-]+|contenteditable|disabled|href|src|accept|for|tabindex|title|value)$/;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'PATH', 'DEFS', 'G', 'CIRCLE', 'RECT', 'LINE', 'POLYGON', 'POLYLINE', 'ELLIPSE', 'USE', 'CLIPPATH', 'LINEARGRADIENT', 'STOP', 'MASK']);
  const visible = e => { const r = e.getClientRects(); return r.length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

  // kerangka DOM ringkas: tag + atribut penting + teks pendek, tanpa svg/script
  function outline(el, depth) {
    if (!el || depth > 60 || SKIP.has(el.tagName.toUpperCase())) return null;
    const node = { t: el.tagName.toLowerCase() };
    const attrs = {};
    for (const a of el.attributes) if (KEEP.test(a.name)) attrs[a.name] = a.name === 'src' || a.name === 'href' ? cut(a.value, 80) : cut(a.value, 60);
    if (typeof el.className === 'string' && el.className) attrs.class = cut(el.className, 60);
    if (Object.keys(attrs).length) node.a = attrs;
    if (!visible(el)) node.h = 1;
    if (el.shadowRoot) node.shadow = 1;
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ');
    if (own.trim()) node.x = cut(own, 50);
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') node.v = cut(el.value, 40);
    if (el.tagName === 'VIDEO') node.vid = { src: cut(el.currentSrc || el.src, 80), dur: el.duration || 0 };
    const kids = [];
    for (const c of el.children) { const k = outline(c, depth + 1); if (k) kids.push(k); }
    if (el.shadowRoot) for (const c of el.shadowRoot.children) { const k = outline(c, depth + 1); if (k) kids.push(k); }
    if (kids.length) node.c = kids;
    return node;
  }
  function interaktif() {
    const desc = e => ({ tag: e.tagName.toLowerCase(), teks: cut(e.innerText || e.value || '', 50), aria: e.getAttribute('aria-label') || '', role: e.getAttribute('role') || '',
      id: e.id || '', data: [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + cut(a.value, 30)).join(' '), terlihat: visible(e), mati: !!e.disabled || e.getAttribute('aria-disabled') === 'true' });
    return {
      tombol: [...document.querySelectorAll('button,[role=button],[role=tab],[role=menuitem],[role=option],[role=combobox],a[href]')].filter(visible).slice(0, 200).map(desc),
      isian: [...document.querySelectorAll('textarea,input,[contenteditable=true],[contenteditable=""],[role=textbox]')].slice(0, 30).map(desc),
      video: [...document.querySelectorAll('video')].map(v => ({ src: cut(v.currentSrc || v.src, 100), dur: v.duration || 0, w: v.videoWidth, h: v.videoHeight })),
      gambar: [...document.querySelectorAll('img')].filter(visible).slice(0, 40).map(i => ({ src: cut(i.src, 100), alt: cut(i.alt, 40), w: i.naturalWidth, h: i.naturalHeight })),
      file_input: [...document.querySelectorAll('input[type=file]')].map(i => ({ accept: i.accept, multiple: i.multiple }))
    };
  }
  function rekam() {
    const label = prompt('Nama tahap ini? (contoh: beranda, proyek-baru, menu-model, sedang-membuat, klip-jadi)', 'tahap-' + (load().length + 1));
    if (label === null) return;
    const r = load();
    r.push({ tahap: label, url: location.href, waktu: new Date().toISOString(), layar: [innerWidth, innerHeight], interaktif: interaktif(), dom: outline(document.body, 0) });
    try { save(r); } catch (e) { alert('Penyimpanan penuh, klik Unduh dulu lalu Hapus.'); return; }
    upd(); alert('Tahap "' + label + '" terekam (' + r.length + ' tahap).');
  }
  function unduh() {
    const blob = new Blob([JSON.stringify(load())], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rekaman-flow.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147483647;background:#111;color:#eee;border:1px solid #f5c542;border-radius:10px;padding:8px 10px;font:12px system-ui;display:flex;gap:6px;align-items:center';
  box.innerHTML = '<b style="color:#f5c542">Perekam</b><span id="sc-n"></span><button id="sc-r">Rekam</button><button id="sc-u">Unduh</button><button id="sc-h">Hapus</button>';
  for (const b of box.querySelectorAll('button')) b.style.cssText = 'background:#333;color:#fff;border:1px solid #666;border-radius:6px;padding:3px 8px;cursor:pointer';
  const upd = () => { box.querySelector('#sc-n').textContent = load().length + ' tahap'; };
  box.querySelector('#sc-r').onclick = rekam;
  box.querySelector('#sc-u').onclick = unduh;
  box.querySelector('#sc-h').onclick = () => { if (confirm('Hapus semua rekaman?')) { save([]); upd(); } };
  document.documentElement.appendChild(box); upd();
  // halaman Flow bisa mengganti isi halaman -> pasang ulang kotak bila hilang
  setInterval(() => { if (!box.isConnected) document.documentElement.appendChild(box); }, 2000);
  // cadangan: menu di ikon Tampermonkey
  try { GM_registerMenuCommand('Rekam tahap ini', rekam); GM_registerMenuCommand('Unduh rekaman', unduh); } catch (e) {}
})();
// ==UserScript==
// @name         Studio Cerita – perekam halaman Flow
// @namespace    studio-cerita
// @version      1.0.0
// @description  Merekam struktur halaman Google Flow (tanpa isi pribadi) supaya pekerja Flow bisa dibuat. Klik "Rekam" di setiap tahap, lalu "Unduh".
// @match        https://labs.google/*
// @match        https://*.labs.google/*
// @match        https://flow.google.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window) return;
  const KEY = 'sc_flow_rekaman';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const save = v => localStorage.setItem(KEY, JSON.stringify(v));

  const KEEP = /^(id|role|type|name|placeholder|aria-[\w-]+|data-[\w-]+|contenteditable|disabled|href|src|accept|for|tabindex|title|value)$/;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'PATH', 'DEFS', 'G', 'CIRCLE', 'RECT', 'LINE', 'POLYGON', 'POLYLINE', 'ELLIPSE', 'USE', 'CLIPPATH', 'LINEARGRADIENT', 'STOP', 'MASK']);
  const visible = e => { const r = e.getClientRects(); return r.length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

  // kerangka DOM ringkas: tag + atribut penting + teks pendek, tanpa svg/script
  function outline(el, depth) {
    if (!el || depth > 60 || SKIP.has(el.tagName.toUpperCase())) return null;
    const node = { t: el.tagName.toLowerCase() };
    const attrs = {};
    for (const a of el.attributes) if (KEEP.test(a.name)) attrs[a.name] = a.name === 'src' || a.name === 'href' ? cut(a.value, 80) : cut(a.value, 60);
    if (typeof el.className === 'string' && el.className) attrs.class = cut(el.className, 60);
    if (Object.keys(attrs).length) node.a = attrs;
    if (!visible(el)) node.h = 1;
    if (el.shadowRoot) node.shadow = 1;
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ');
    if (own.trim()) node.x = cut(own, 50);
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') node.v = cut(el.value, 40);
    if (el.tagName === 'VIDEO') node.vid = { src: cut(el.currentSrc || el.src, 80), dur: el.duration || 0 };
    const kids = [];
    for (const c of el.children) { const k = outline(c, depth + 1); if (k) kids.push(k); }
    if (el.shadowRoot) for (const c of el.shadowRoot.children) { const k = outline(c, depth + 1); if (k) kids.push(k); }
    if (kids.length) node.c = kids;
    return node;
  }
  function interaktif() {
    const desc = e => ({ tag: e.tagName.toLowerCase(), teks: cut(e.innerText || e.value || '', 50), aria: e.getAttribute('aria-label') || '', role: e.getAttribute('role') || '',
      id: e.id || '', data: [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + cut(a.value, 30)).join(' '), terlihat: visible(e), mati: !!e.disabled || e.getAttribute('aria-disabled') === 'true' });
    return {
      tombol: [...document.querySelectorAll('button,[role=button],[role=tab],[role=menuitem],[role=option],[role=combobox],a[href]')].filter(visible).slice(0, 200).map(desc),
      isian: [...document.querySelectorAll('textarea,input,[contenteditable=true],[contenteditable=""],[role=textbox]')].slice(0, 30).map(desc),
      video: [...document.querySelectorAll('video')].map(v => ({ src: cut(v.currentSrc || v.src, 100), dur: v.duration || 0, w: v.videoWidth, h: v.videoHeight })),
      gambar: [...document.querySelectorAll('img')].filter(visible).slice(0, 40).map(i => ({ src: cut(i.src, 100), alt: cut(i.alt, 40), w: i.naturalWidth, h: i.naturalHeight })),
      file_input: [...document.querySelectorAll('input[type=file]')].map(i => ({ accept: i.accept, multiple: i.multiple }))
    };
  }
  function rekam() {
    const label = prompt('Nama tahap ini? (contoh: beranda, proyek-baru, menu-model, sedang-membuat, klip-jadi)', 'tahap-' + (load().length + 1));
    if (label === null) return;
    const r = load();
    r.push({ tahap: label, url: location.href, waktu: new Date().toISOString(), layar: [innerWidth, innerHeight], interaktif: interaktif(), dom: outline(document.body, 0) });
    try { save(r); } catch (e) { alert('Penyimpanan penuh, klik Unduh dulu lalu Hapus.'); return; }
    upd(); alert('Tahap "' + label + '" terekam (' + r.length + ' tahap).');
  }
  function unduh() {
    const blob = new Blob([JSON.stringify(load())], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rekaman-flow.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647;background:#111;color:#eee;border:1px solid #f5c542;border-radius:10px;padding:8px 10px;font:12px system-ui;display:flex;gap:6px;align-items:center';
  box.innerHTML = '<b style="color:#f5c542">Perekam</b><span id="sc-n"></span><button id="sc-r">Rekam</button><button id="sc-u">Unduh</button><button id="sc-h">Hapus</button>';
  for (const b of box.querySelectorAll('button')) b.style.cssText = 'background:#333;color:#fff;border:1px solid #666;border-radius:6px;padding:3px 8px;cursor:pointer';
  const upd = () => { box.querySelector('#sc-n').textContent = load().length + ' tahap'; };
  box.querySelector('#sc-r').onclick = rekam;
  box.querySelector('#sc-u').onclick = unduh;
  box.querySelector('#sc-h').onclick = () => { if (confirm('Hapus semua rekaman?')) { save([]); upd(); } };
  document.body.appendChild(box); upd();
})();
