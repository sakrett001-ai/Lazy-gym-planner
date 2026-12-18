"""Значок вкладки: голова кота, вырезанная из иконки приложения (4.130, Тимур Н4: целый кот в 32 px не читается).
   python3 tools/icons/favicon.py  →  src/favicon-32.png
   Рамка головы — в пикселях src/icon-512.png; после замены иконки рамку подобрать заново."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HEAD = (166, 38, 394, 266)  # левый, верхний, правый, нижний край: уши, усы и подбородок с полем синего

im = Image.open(ROOT / 'src/icon-512.png').convert('RGB').crop(HEAD).resize((32, 32), Image.LANCZOS)
im.save(ROOT / 'src/favicon-32.png', optimize=True)
print('src/favicon-32.png', im.size)
