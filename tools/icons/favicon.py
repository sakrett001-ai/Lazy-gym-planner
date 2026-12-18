"""Значок вкладки: голова кота, вырезанная из иконки приложения (4.130, Тимур Н4: целый кот в 32 px не читается).
   python3 tools/icons/favicon.py  →  src/favicon-32.png
   Рамка головы — в пикселях src/icon-512.png; после замены иконки рамку подобрать заново."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
HEAD = (163, 30, 403, 270)  # левый, верхний, правый, нижний край: уши, усы и подбородок
BLUE = (0x23, 0x47, 0xC8)   # фирменный синий (--accent): углы значка — как у остальных иконок

K = 8  # рисуем в 8 раз крупнее и уменьшаем: край круга гладкий
head = Image.open(ROOT / 'src/icon-512.png').convert('RGB').crop(HEAD).resize((32 * K, 32 * K), Image.LANCZOS)
mask = Image.new('L', head.size, 0)
ImageDraw.Draw(mask).ellipse((0, 0, 32 * K - 1, 32 * K - 1), fill=255)   # голова — в круге на синем: под головой у кота туловище
im = Image.composite(head, Image.new('RGB', head.size, BLUE), mask).resize((32, 32), Image.LANCZOS)
im.quantize(64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(ROOT / 'src/favicon-32.png', optimize=True)  # с палитрой, как остальные иконки
print('src/favicon-32.png', im.size)
