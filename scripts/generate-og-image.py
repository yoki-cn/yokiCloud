"""Generate the social preview for the public home page."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
image = Image.new("RGB", (1200, 630), "#071019")
draw = ImageDraw.Draw(image)
for y in range(630):
    t = y / 629
    draw.line((0, y, 1200, y), fill=(int(7 + t * 9), int(16 + t * 13), int(25 + t * 15)))

draw.rounded_rectangle((62, 62, 1138, 568), radius=26, outline="#426273", width=2)
draw.rectangle((62, 62, 78, 220), fill="#67d4ff")

font_path = Path(r"C:\Windows\Fonts\msyh.ttc")
latin_path = Path(r"C:\Windows\Fonts\segoeui.ttf")
draw.text((112, 112), "夜霧 yoki", font=ImageFont.truetype(str(font_path), 62), fill="#eaf5f7")
draw.text((112, 245), "算法板库与个人网站", font=ImageFont.truetype(str(font_path), 70), fill="#67d4ff")
draw.text((114, 395), "算法模板 · 数据结构 · 计算几何 · 图优化", font=ImageFont.truetype(str(font_path), 29), fill="#b7c7ce")
draw.line((112, 484, 1088, 484), fill="#426273", width=2)
draw.text((114, 504), "YOKI CLOUD / ALGORITHM ARCHIVE", font=ImageFont.truetype(str(latin_path), 24), fill="#9caeb9")
image.save(ROOT / "public" / "og-home.png", optimize=True)
