// Berjalan di dunia halaman Flow. TIDAK mengubah apa pun saat halaman dimuat:
// fungsi bawaan hanya dipinjam beberapa detik saat pekerja memintanya, lalu langsung dikembalikan
// (ekstensi PakFlow menyembunyikan tombol generate bila halaman terlihat diubah).
(() => {
  const A = HTMLAnchorElement.prototype, I = HTMLInputElement.prototype;
  const aClick = A.click, iClick = I.click;
  let tA = 0, tI = 0;
  const pulihA = () => { A.click = aClick; clearTimeout(tA); };
  const pulihI = () => { I.click = iClick; clearTimeout(tI); };
  window.addEventListener('message', e => {
    if (e.source !== window || !e.data || !e.data.sc) return;
    if (e.data.sc === 'cap') {
      A.click = function () {
        if (!this.download) return aClick.apply(this, arguments);
        pulihA();
        const name = this.download;
        fetch(this.href).then(r => r.arrayBuffer())
          .then(buf => window.postMessage({ sc: 'dl', name, buf }, '*', [buf]))
          .catch(err => window.postMessage({ sc: 'dl', name, err: String(err) }, '*'));
      };
      tA = setTimeout(pulihA, 15000);
    }
    if (e.data.sc === 'file') {
      I.click = function () {
        if (this.type !== 'file') return iClick.apply(this, arguments);
        pulihI();
        this.setAttribute('data-sc-file', '1');
        window.postMessage({ sc: 'file-ready' }, '*');
      };
      tI = setTimeout(pulihI, 15000);
    }
  });
})();
