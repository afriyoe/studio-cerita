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
