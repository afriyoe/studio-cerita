const $ = s => document.querySelector(s);
$('#v').textContent = 'v' + chrome.runtime.getManifest().version;
function render() {
  chrome.storage.local.get(['cfg', 'jalan', 'status'], v => {
    const c = v.cfg || {}; $('#repo').value = c.repo || 'afriyoe/studio-cerita';
    const s = v.status || {};
    const umur = s.t ? Math.round((Date.now() - s.t) / 1000) + ' dtk lalu' : '';
    $('#st').textContent = (v.jalan ? '● jalan' : '○ berhenti') + ' — ' + (s.pesan || 'siap') + (s.saatIni ? ' [' + s.saatIni + ']' : '') + (umur ? ' (' + umur + ')' : '') + (c.token ? '' : ' — token belum diisi');
    $('#jalan').textContent = v.jalan ? 'Berhenti' : 'Jalan';
  });
}
$('#jalan').onclick = () => chrome.storage.local.get(['jalan', 'cfg'], v => {
  if (!v.cfg || !v.cfg.token) { $('#st').textContent = 'Isi token dulu, lalu Simpan.'; return; }
  chrome.storage.local.set({ jalan: !v.jalan }, render);
});
$('#simpan').onclick = () => chrome.storage.local.get('cfg', v => {
  const c = { branch: 'main', ...(v.cfg || {}), repo: $('#repo').value.trim() };
  if ($('#token').value.trim()) c.token = $('#token').value.trim();
  chrome.storage.local.set({ cfg: c }, () => { $('#token').value = ''; render(); });
});
$('#perbarui').onclick = () => chrome.runtime.sendMessage({ sc: 'reload' });
render(); setInterval(render, 3000);
