"""Render kartu info (HTML) jadi PNG transparan yang sudah dipotong rapi.

Pakai:  python tools/kartu.py <file.html atau folder> [folder_keluaran]
Contoh: python tools/kartu.py aset/kartu hasil_kartu

Template kartu ada di aset/kartu (base.css + contoh *.html).
Butuh Google Chrome (Windows/Linux) dan Pillow.
"""
import glob, os, shutil, subprocess, sys, tempfile

from PIL import Image


def cari_chrome():
    if os.environ.get("CHROME"):
        return os.environ["CHROME"]
    calon = [
        os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    ]
    for c in calon:
        if os.path.exists(c):
            return c
    for n in ("google-chrome", "chromium", "chromium-browser", "chrome"):
        p = shutil.which(n)
        if p:
            return p
    sys.exit("Google Chrome tidak ditemukan. Pasang Chrome atau isi variabel CHROME.")


def render(chrome, html, out_png, w=800, h=900):
    tmp = os.path.join(tempfile.gettempdir(), "kartu_raw.png")
    url = "file:///" + os.path.abspath(html).replace("\\", "/").lstrip("/")
    subprocess.run([chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
                    "--default-background-color=00000000", f"--window-size={w},{h}",
                    f"--screenshot={tmp}", url], check=True, capture_output=True)
    im = Image.open(tmp).convert("RGBA")
    kotak = im.getchannel("A").getbbox()
    if kotak:
        im = im.crop(kotak)
    im.save(out_png)
    return im.size


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    files = sorted(glob.glob(os.path.join(src, "*.html"))) if os.path.isdir(src) else [src]
    out = sys.argv[2] if len(sys.argv) > 2 else (src if os.path.isdir(src) else os.path.dirname(src) or ".")
    os.makedirs(out, exist_ok=True)
    chrome = cari_chrome()
    for f in files:
        png = os.path.join(out, os.path.splitext(os.path.basename(f))[0] + ".png")
        print(png, render(chrome, f, png))


if __name__ == "__main__":
    main()
