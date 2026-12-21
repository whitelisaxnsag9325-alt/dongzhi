"""Generate a 1200x630 Open Graph share card (public/og-cover.jpg) with calligraphy title."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "raw_assets" / "qa_composite.jpg"
OUT = ROOT / "public" / "og-cover.jpg"
FONT_PATH = Path(r"C:\Windows\Fonts\STXINGKA.TTF")

img = Image.open(SRC).convert("RGBA")
# Center-crop to 1200x630 aspect
target_w, target_h = 1200, 630
scale = max(target_w / img.width, target_h / img.height)
nw, nh = int(round(img.width * scale)), int(round(img.height * scale))
img = img.resize((nw, nh), Image.Resampling.LANCZOS)
left = (nw - target_w) // 2
top = (nh - target_h) // 2
img = img.crop((left, top, left + target_w, top + target_h))

# Add warm calligraphy title in the upper-left open sky
glow_layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
gd = ImageDraw.Draw(glow_layer)
font_main = ImageFont.truetype(str(FONT_PATH), 92)
font_sub = ImageFont.truetype(str(FONT_PATH), 38)

title = "冬至大如年"
sub = "人间小团圆 · 岁岁常欢愉"

gd.text((135, 58), title, font=font_main, fill=(255, 214, 128, 220))
gd.text((146, 168), sub, font=font_sub, fill=(140, 200, 255, 200))
glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(14))
img = Image.alpha_composite(img, glow_layer)

txt_layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
td = ImageDraw.Draw(txt_layer)
td.text((135, 58), title, font=font_main, fill=(255, 246, 218, 255))
td.text((146, 168), sub, font=font_sub, fill=(238, 246, 255, 245))
img = Image.alpha_composite(img, txt_layer)

img.convert("RGB").save(OUT, format="JPEG", quality=88, optimize=True)
print(f"[OK] Saved OG cover: {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")
