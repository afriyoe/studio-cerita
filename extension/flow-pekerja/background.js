// Tombol "perbarui" di panel: muat ulang ekstensi supaya file terbaru dipakai.
chrome.runtime.onMessage.addListener(m => { if (m && m.sc === 'reload') chrome.runtime.reload(); });
