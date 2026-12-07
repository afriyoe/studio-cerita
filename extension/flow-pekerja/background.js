// Tombol "perbarui" di popup: muat ulang tab Flow lalu ekstensi, supaya file terbaru dipakai.
chrome.runtime.onMessage.addListener(m => {
  if (!m || m.sc !== 'reload') return;
  chrome.tabs.query({ url: 'https://flow.google.com/*' }, tabs => {
    setTimeout(() => chrome.runtime.reload(), 300);
    for (const t of tabs) chrome.tabs.reload(t.id);
  });
});
