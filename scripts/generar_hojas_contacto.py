#!/usr/bin/env python3
"""Genera hojas de contacto numeradas (contacto_01..03.png) en /tmp/sgm-contacto/."""
import json
import math
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

MANIFEST_PATH = Path("respaldos/sets-manifest-original.json")
OUT_DIR = Path("/tmp/sgm-contacto")
WWW_DIR = Path("www")

COLS = 5
ROWS = 5
CELL_W = 320
CELL_H = 260
PAD = 14
HEADER_H = 56
PER_SHEET = COLS * ROWS  # 25 por hoja -> 63 elementos = 3 hojas

BG = (6, 8, 15)
CARD = (17, 27, 46)
GOLD = (212, 164, 55)
CYAN = (46, 168, 229)
CREAM = (239, 229, 196)
MUTED = (160, 170, 190)


def load_font(size):
    for p in (
        "/usr/share/fonts/TTF/DejaVuSansMono.ttf",
        "/usr/share/fonts/TTF/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def main():
    if not MANIFEST_PATH.exists():
        raise SystemExit(f"No existe {MANIFEST_PATH}. Ejecuta primero el respaldo.")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    items = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    font_title = load_font(20)
    font_idx = load_font(16)
    font_sub = load_font(11)

    total_sheets = math.ceil(len(items) / PER_SHEET)
    generated = []

    for s_idx in range(total_sheets):
        chunk = items[s_idx * PER_SHEET : (s_idx + 1) * PER_SHEET]
        rows_needed = math.ceil(len(chunk) / COLS)
        w = COLS * CELL_W + (COLS + 1) * PAD
        h = HEADER_H + rows_needed * CELL_H + (rows_needed + 1) * PAD

        canvas = Image.new("RGB", (w, h), BG)
        draw = ImageDraw.Draw(canvas)

        draw.text(
            (PAD, 16),
            f"GUIA SGM v2.0 - HOJA DE CONTACTO {s_idx + 1:02d}/{total_sheets:02d} ({len(chunk)} items)",
            fill=CREAM,
            font=font_title,
        )

        for i, item in enumerate(chunk):
            r = i // COLS
            c = i % COLS
            x = PAD + c * (CELL_W + PAD)
            y = HEADER_H + PAD + r * (CELL_H + PAD)

            draw.rectangle([x, y, x + CELL_W, y + CELL_H], fill=CARD, outline=GOLD, width=1)

            short_idx = f"{s_idx * PER_SHEET + i + 1:02d}"
            label = f"[{short_idx}] {item['codigo']}"
            draw.text((x + 10, y + 8), label, fill=CYAN, font=font_idx)

            img_path = WWW_DIR / item["ruta_relativa"].lstrip("./")
            thumb_box = (CELL_W - 20, CELL_H - 74)
            if img_path.exists():
                try:
                    with Image.open(img_path) as im:
                        im = ImageOps.exif_transpose(im).convert("RGB")
                        im.thumbnail(thumb_box, Image.Resampling.LANCZOS)
                        tx = x + (CELL_W - im.width) // 2
                        ty = y + 34 + (thumb_box[1] - im.height) // 2
                        canvas.paste(im, (tx, ty))
                except Exception:
                    draw.text((x + 14, y + 90), "Error leyendo imagen", fill=(200, 16, 46), font=font_sub)

            fname = item["nombre_original"]
            if len(fname) > 40:
                fname = fname[:18] + "..." + fname[-18:]
            draw.text((x + 10, y + CELL_H - 28), fname, fill=MUTED, font=font_sub)

        out_file = OUT_DIR / f"contacto_{s_idx + 1:02d}.png"
        canvas.save(out_file, optimize=True)
        generated.append(str(out_file))

    print("Hojas generadas:", generated)


if __name__ == "__main__":
    main()
