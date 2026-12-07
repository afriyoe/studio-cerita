// Berjalan di dunia halaman Flow. Hanya aktif saat pekerja memintanya:
// 1) menangkap file yang diunduh Flow (link blob) lalu mengirimnya ke content.js;
// 2) mencegat pemilih file supaya content.js bisa mengisi file tanpa jendela Windows.
(() => {
  let cap = false, file = false;
  window.addEventListener('message', e => {
    if (e.source !== window || !e.data || !e.data.sc) return;
    if (e.data.sc === 'cap') cap = true;
    if (e.data.sc === 'file') file = true;
  });
  const aClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (cap && this.download) {
      cap = false;
      const name = this.download;
      fetch(this.href).then(r => r.arrayBuffer())
        .then(buf => window.postMessage({ sc: 'dl', name, buf }, '*', [buf]))
        .catch(err => window.postMessage({ sc: 'dl', name, err: String(err) }, '*'));
      return;
    }
    return aClick.apply(this, arguments);
  };
  const iClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (file && this.type === 'file') {
      file = false;
      this.setAttribute('data-sc-file', '1');
      window.postMessage({ sc: 'file-ready' }, '*');
      return;
    }
    return iClick.apply(this, arguments);
  };
})();
