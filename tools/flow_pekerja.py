"""Pekerja Google Flow untuk Studio Cerita (tanpa Tampermonkey).

Mengendalikan Chrome biasa (yang sudah terpasang ekstensi Flow by Pak) lewat
port debug Chrome (CDP), jadi tidak ada ekstensi tambahan di halaman Flow.

Pemakaian di VPS Windows:
  1. Jalankan tools\\buka_chrome_flow.bat, login Flow by Pak, klik "Launch Google Flow".
  2. pip install playwright requests
  3. Isi tools\\flow_pekerja.ini (lihat contoh di README), lalu:
       python tools\\flow_pekerja.py rekam   -> rekam struktur halaman per tahap, diunggah ke worker/rekaman/
       python tools\\flow_pekerja.py cek     -> cek koneksi ke Chrome dan repo
"""
import base64, configparser, datetime, json, os, re, sys

import requests
from playwright.sync_api import sync_playwright

DIR = os.path.dirname(os.path.abspath(__file__))
ini = configparser.ConfigParser()
ini.read(os.path.join(DIR, 'flow_pekerja.ini'), encoding='utf-8')
CFG = ini['pekerja'] if 'pekerja' in ini else {}
REPO = os.environ.get('SC_REPO') or CFG.get('repo', 'afriyoe/studio-cerita')
TOKEN = os.environ.get('SC_TOKEN') or CFG.get('token', '')
BRANCH = CFG.get('branch', 'main')
CDP = CFG.get('cdp', 'http://127.0.0.1:9222')
API = f'https://api.github.com/repos/{REPO}/contents/'
HDR = {'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/vnd.github+json'}
EMAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')


def gh_put(path, data: bytes, msg):
    r = requests.get(API + path, headers=HDR, params={'ref': BRANCH})
    body = {'message': msg, 'content': base64.b64encode(data).decode(), 'branch': BRANCH}
    if r.status_code == 200:
        body['sha'] = r.json()['sha']
    r = requests.put(API + path, headers=HDR, json=body)
    r.raise_for_status()


# kerangka halaman: tombol, isian, video, gambar, input file + DOM ringkas (tanpa svg/script)
JS_REKAM = r"""() => {
  const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  const vis = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const KEEP = /^(id|role|type|name|placeholder|aria-[\w-]+|data-[\w-]+|contenteditable|disabled|accept|for|title)$/;
  const SKIP = new Set(['SCRIPT','STYLE','NOSCRIPT','LINK','META','svg','SVG','PATH']);
  function outline(el, d) {
    if (!el || d > 50 || SKIP.has(el.tagName)) return null;
    const n = { t: el.tagName.toLowerCase() }, a = {};
    for (const x of el.attributes) if (KEEP.test(x.name)) a[x.name] = cut(x.value, 50);
    if (Object.keys(a).length) n.a = a;
    if (!vis(el)) n.h = 1;
    const own = [...el.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join(' ');
    if (own.trim()) n.x = cut(own, 50);
    const kids = [];
    for (const c of el.children) { const k = outline(c, d + 1); if (k) kids.push(k); }
    if (el.shadowRoot) for (const c of el.shadowRoot.children) { const k = outline(c, d + 1); if (k) kids.push(k); }
    if (kids.length) n.c = kids;
    return n;
  }
  const desc = e => ({ tag: e.tagName.toLowerCase(), teks: cut(e.innerText || e.value || '', 50), aria: e.getAttribute('aria-label') || '',
    role: e.getAttribute('role') || '', id: e.id || '', mati: !!e.disabled || e.getAttribute('aria-disabled') === 'true',
    kotak: (r => [r.x, r.y, r.width, r.height].map(Math.round))(e.getBoundingClientRect()) });
  return {
    url: location.href, layar: [innerWidth, innerHeight],
    tombol: [...document.querySelectorAll('button,[role=button],[role=tab],[role=menuitem],[role=option],[role=combobox]')].filter(vis).slice(0, 200).map(desc),
    isian: [...document.querySelectorAll('textarea,input,[contenteditable=true],[role=textbox]')].slice(0, 30).map(desc),
    video: [...document.querySelectorAll('video')].map(v => ({ src: cut(v.currentSrc || v.src, 100), dur: v.duration || 0 })),
    gambar: [...document.querySelectorAll('img')].filter(vis).slice(0, 40).map(i => ({ src: cut(i.src, 100), alt: cut(i.alt, 40) })),
    file_input: [...document.querySelectorAll('input[type=file]')].map(i => ({ accept: i.accept, multiple: i.multiple })),
    dom: outline(document.body, 0)
  };
}"""


def cari_tab(browser):
    pages = [p for c in browser.contexts for p in c.pages]
    flow = [p for p in pages if 'labs.google' in p.url or 'flow' in p.url.lower()]
    if flow:
        return flow[-1]
    for i, p in enumerate(pages):
        print(f'  [{i}] {p.url}')
    return pages[int(input('Tab Flow tidak dikenali. Pilih nomor tab: '))]


def rekam():
    sesi = datetime.datetime.now().strftime('%Y%m%d-%H%M')
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(CDP)
        page = cari_tab(browser)
        print(f'Tab: {page.url}\nBuka tiap tahap di Flow, lalu ketik nama tahapnya di sini (kosong = selesai).')
        print('Saran tahap: beranda, proyek-baru, menu-model, buat-gambar, frames-to-video, sedang-membuat, klip-jadi, menu-unduh')
        n = 0
        while True:
            label = input(f'Tahap #{n + 1}: ').strip()
            if not label:
                break
            page = cari_tab(browser)
            n += 1
            nama = f'worker/rekaman/{sesi}/{n:02d}-{re.sub(r"[^a-z0-9-]", "-", label.lower())}'
            data = json.dumps(page.evaluate(JS_REKAM), ensure_ascii=False)
            data = EMAIL.sub('[email]', data)  # repo publik: jangan simpan email akun
            gh_put(nama + '.json', data.encode(), f'Rekaman Flow: {label}')
            gh_put(nama + '.jpg', page.screenshot(type='jpeg', quality=55), f'Tangkapan Flow: {label}')
            print(f'  terunggah: {nama}.json + .jpg')
        print(f'Selesai, {n} tahap di worker/rekaman/{sesi}/. Kabari Claude.')


def cek():
    r = requests.get(f'https://api.github.com/repos/{REPO}', headers=HDR)
    print('Repo:', REPO, '->', 'OK' if r.ok else f'GAGAL {r.status_code}')
    with sync_playwright() as pw:
        b = pw.chromium.connect_over_cdp(CDP)
        print('Chrome: OK. Tab terbuka:')
        for c in b.contexts:
            for p in c.pages:
                print('  ', p.url)


if __name__ == '__main__':
    {'rekam': rekam, 'cek': cek}.get(sys.argv[1] if len(sys.argv) > 1 else 'cek', cek)()
