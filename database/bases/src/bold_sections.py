"""Утолщает линии сечений для мелкого показа на чертеже: рисунки каталога — тонкой линией и при уменьшении бледнеют.
Читает client/img/profile/alu/<артикул>.png, пишет client/img/profile/alu-b/<артикул>.png (линии толще на 1 пиксель с каждой
стороны). Крупно (по щелчку) показывается исходный рисунок. С флагом --inplace утолщает рисунки в самой папке (для alu-t).
Запуск: python bold_sections.py <папка alu> <папка alu-b>   |   python bold_sections.py --inplace <папка>   (нужен Pillow)"""
import sys, os
from PIL import Image, ImageFilter

if sys.argv[1] == '--inplace': SRC = OUT = sys.argv[2]
else: SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
n = 0
for fn in sorted(os.listdir(SRC)):
    if not fn.endswith('.png'): continue
    im = Image.open(os.path.join(SRC, fn)).convert('RGB').filter(ImageFilter.MinFilter(3))
    im.quantize(8).save(os.path.join(OUT, fn), optimize=True); n += 1
print('утолщено:', n)
