// 1) "perbarui": muat ulang tab Flow lalu ekstensi.
// 2) Klik/Enter ASLI lewat chrome.debugger: tombol kirim Flow mengabaikan klik tiruan dari script.
const terpasang = new Set();
async function pasang(tabId) {
  if (terpasang.has(tabId)) return;
  await chrome.debugger.attach({ tabId }, '1.3');
  terpasang.add(tabId);
}
chrome.debugger.onDetach.addListener(src => terpasang.delete(src.tabId));
const kirimCdp = (tabId, m, p) => chrome.debugger.sendCommand({ tabId }, m, p);
// simpan file dari repo ke Downloads/studio-cerita-cache/ supaya bisa dipilih lewat "Upload media"
async function siapkanFile(m) {
  const r = await fetch(`https://api.github.com/repos/${m.repo}/contents/${m.path}?ref=${m.branch || 'main'}`, { headers: { Authorization: `Bearer ${m.token}`, Accept: 'application/vnd.github.raw' } });
  if (!r.ok) throw new Error('ambil file repo ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer()); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  const id = await chrome.downloads.download({ url: 'data:image/jpeg;base64,' + btoa(s), filename: 'studio-cerita-cache/' + m.nama, conflictAction: 'overwrite', saveAs: false });
  for (let i = 0; i < 60; i++) {
    const [d] = await chrome.downloads.search({ id });
    if (d && d.state === 'complete') return d.filename;
    if (d && d.state === 'interrupted') throw new Error('simpan file gagal: ' + d.error);
    await new Promise(z => setTimeout(z, 500));
  }
  throw new Error('simpan file terlalu lama');
}
// klik asli tombol Upload media, cegat jendela pilih file, isi dengan file tadi
async function unggahFile(tabId, m) {
  await kirimCdp(tabId, 'Page.enable', {}); await kirimCdp(tabId, 'DOM.enable', {});
  await kirimCdp(tabId, 'Page.setInterceptFileChooserDialog', { enabled: true });
  try {
    const dibuka = new Promise((ok, gagal) => {
      const to = setTimeout(() => { chrome.debugger.onEvent.removeListener(h); gagal(new Error('jendela pilih file tidak muncul')); }, 10000);
      function h(src, method, params) { if (src.tabId === tabId && method === 'Page.fileChooserOpened') { clearTimeout(to); chrome.debugger.onEvent.removeListener(h); ok(params); } }
      chrome.debugger.onEvent.addListener(h);
    });
    const b = { x: m.x, y: m.y, button: 'left', clickCount: 1 };
    await kirimCdp(tabId, 'Input.dispatchMouseEvent', { type: 'mousePressed', ...b });
    await kirimCdp(tabId, 'Input.dispatchMouseEvent', { type: 'mouseReleased', ...b });
    const p = await dibuka;
    await kirimCdp(tabId, 'DOM.setFileInputFiles', { files: [m.path], backendNodeId: p.backendNodeId });
  } finally { await kirimCdp(tabId, 'Page.setInterceptFileChooserDialog', { enabled: false }).catch(() => {}); }
}
chrome.runtime.onMessage.addListener((m, sender, balas) => {
  if (!m) return;
  if (m.sc === 'reload') {
    chrome.tabs.query({ url: 'https://flow.google.com/*' }, tabs => { setTimeout(() => chrome.runtime.reload(), 300); for (const t of tabs) chrome.tabs.reload(t.id); });
    return;
  }
  const tabId = sender.tab && sender.tab.id; if (!tabId) return;
  (async () => {
    try {
      await pasang(tabId);
      if (m.sc === 'klik') {
        const b = { x: m.x, y: m.y, button: 'left', clickCount: 1 };
        await kirimCdp(tabId, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x, y: m.y });
        await kirimCdp(tabId, 'Input.dispatchMouseEvent', { type: 'mousePressed', ...b });
        await kirimCdp(tabId, 'Input.dispatchMouseEvent', { type: 'mouseReleased', ...b });
      } else if (m.sc === 'siapkanFile') {
        balas({ ok: true, path: await siapkanFile(m) }); return;
      } else if (m.sc === 'unggahFile') {
        await unggahFile(tabId, m);
      } else if (m.sc === 'tombol') {
        const k = { ArrowRight: 39, ArrowLeft: 37 }[m.key] || 0;
        await kirimCdp(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', key: m.key, code: m.key, windowsVirtualKeyCode: k });
        await kirimCdp(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', key: m.key, code: m.key, windowsVirtualKeyCode: k });
      } else if (m.sc === 'enter') {
        const k = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
        await kirimCdp(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...k });
        await kirimCdp(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', ...k });
      }
      balas({ ok: true });
    } catch (e) { balas({ ok: false, err: String(e && e.message || e) }); }
  })();
  return true;
});
