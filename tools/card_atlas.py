"""Havola kartasi rasmi (lib/card.js) uchun dona va harf shakllari -> lib/card-atlas.js

    python tools/card_atlas.py        (pip install pymupdf pillow numpy)
Donalar: web/pieces.css (cburnett). Harflar: Droid Sans Fallback (Apache 2.0), PyMuPDF ichida keladi.
"""
import base64, gzip, io, json, pathlib, re
import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
TILE = 60                       # doska katagi, piksel
PIECES = "PNBRQKpnbrqk"
LETTERS = "".join(map(chr, range(32, 127))) + "½–…·" + "".join(map(chr, range(0x410, 0x450))) + "ЁёЎў"
FONTS = [(29, .6, LETTERS), (22, .3, LETTERS), (55, 1.4, "0123456789.-–½")]   # o'lcham, qalinlik, belgilar

data, index = bytearray(), {}


def put(codes):
    at = len(data)
    data.extend(np.asarray(codes, dtype=np.uint8).tobytes())
    return at


# Dona pikseli: 0..15 = fon ustidagi qora (0 — shaffof), 16..31 = kulrang (16 — qora, 31 — oq). Ikkala katak rangida eng yaqini olinadi.
css = (ROOT / "web/pieces.css").read_text(encoding="utf-8")
svg = dict(re.findall(r"\.pc\.(\w\w)\{background-image:url\('data:image/svg\+xml;base64,([^']+)'", css))
bgs = np.array([[233, 237, 204], [119, 153, 84]], float).mean(axis=1)
k = np.arange(16) / 15
cand = np.concatenate([bgs[:, None] * (1 - k), np.repeat(k[None] * 255, 2, axis=0)], axis=1)    # [fon, kod] -> yorqinlik
index["pieces"] = {}
for p in PIECES:
    page = pymupdf.open("svg", base64.b64decode(svg[("w" if p.isupper() else "b") + p.upper()]))[0]
    z = TILE * 4 / page.rect.width
    px = page.get_pixmap(matrix=pymupdf.Matrix(z, z), alpha=True)       # premultiplied RGBA
    a = np.frombuffer(px.samples, np.uint8).reshape(px.height, px.width, 4).astype(float)
    a = a[:TILE * 4, :TILE * 4].reshape(TILE, 4, TILE, 4, 4).mean(axis=(1, 3))
    gray, alpha = a[..., :3].mean(axis=2), a[..., 3] / 255
    want = gray[None] + bgs[:, None, None] * (1 - alpha)[None]
    err = ((want[..., None] - cand[:, None, None, :]) ** 2).sum(axis=0)
    index["pieces"][p] = put(err.argmin(axis=2))

# Harf pikseli: 0..15 qoplash. Belgi: [joyi, eni, bo'yi, x, y (asos chizig'idan), siljish]
font_file = pymupdf.Font("cjk").buffer
index["fonts"] = []
for size, bold, chars in FONTS:
    ft, glyphs = ImageFont.truetype(io.BytesIO(font_file), size), {}
    for c in chars:
        im = Image.new("L", (size * 2, size * 2))
        ImageDraw.Draw(im).text((size // 2, size * 3 // 2), c, font=ft, fill=255, anchor="ls", stroke_width=bold)
        box, adv = im.getbbox(), round(ft.getlength(c) + bold)
        if not box:
            glyphs[c] = [0, 0, 0, 0, 0, adv]
            continue
        g = np.asarray(im.crop(box), float)
        glyphs[c] = [put(np.rint(g / 17)), box[2] - box[0], box[3] - box[1], box[0] - size // 2, box[1] - size * 3 // 2, adv]
    index["fonts"].append(glyphs)

raw = bytes(data)
b64 = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()
out = ROOT / "lib/card-atlas.js"
out.write_text("// tools/card_atlas.py yaratadi, qo'lda tahrirlanmaydi. Donalar: cburnett (CC BY-SA 3.0), harflar: Droid Sans Fallback (Apache 2.0).\n"
               f"export const TILE = {TILE};\nexport const INDEX = {json.dumps(index, ensure_ascii=False, separators=(',', ':'))};\n"
               f'export const DATA = "{b64}";\n', encoding="utf-8", newline="\n")
print("xom", len(raw), "gzip+base64", len(b64), "fayl", out.stat().st_size)
