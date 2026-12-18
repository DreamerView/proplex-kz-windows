"""Вырезает сечения профилей из PDF-каталога AL HAUSE в client/img/profile/alu/<артикул>.png и пишет index.json.
Запуск: python crop_sections.py <каталог.pdf> <папка рисунков>   (нужны pypdfium2 и Pillow)"""
import sys, os, re, json
import pypdfium2 as pdfium
from PIL import Image, ImageChops
pdf = pdfium.PdfDocument(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
cat = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'al_hause_catalog.json'), encoding='utf-8'))
S = 3.0
done = {}
for ser, rows in cat.items():
    for rec in rows:
        pno = rec['page'] - 1; page = pdf[pno]; W, H = page.get_size(); tp = page.get_textpage()
        def rects(s):
            res = []; se = tp.search(s, match_case=True)
            m = se.get_next()
            while m:
                idx, cnt = m
                xs = []; 
                for i in range(idx, idx + cnt):
                    l, b, r, t = tp.get_charbox(i); xs.append((l, b, r, t))
                res.append((min(x[0] for x in xs), min(x[1] for x in xs), max(x[2] for x in xs), max(x[3] for x in xs), idx, cnt))
                m = se.get_next()
            return res
        # heading: occurrence of sku followed by non-alnum char (exact), biggest font
        hs = []
        for l, b, r, t, idx, cnt in rects(rec['sku']):
            nxt = tp.get_text_range(idx + cnt, 1) if idx + cnt < tp.count_chars() else ' '
            if re.match(r'[A-Za-z0-9\-\.]', nxt or ' '): continue
            hs.append((t - b, l, b, r, t))
        if not hs: print('no heading', ser, rec['sku']); continue
        hs.sort(reverse=True); _, hl, hb, hr, ht = hs[0]
        labs = [x for x in rects('Стенка, мм') if x[3] < hb and abs(x[0] - hl) < 30]
        if not labs: print('no label', ser, rec['sku']); continue
        lab = max(labs, key=lambda x: x[3])           # nearest below heading
        heads = sorted({round(x[0]) for x in rects('Стенка, мм')})
        right = min([x for x in heads if x > hl + 60] + [W - 30]) - 27
        top_pt = H - hb + 50; bot_pt = H - lab[3] - 14
        img = page.render(scale=S).to_pil().convert('L')
        box = (int((hl - 8) * S), int(top_pt * S), int(right * S), int(bot_pt * S))
        c = img.crop(box)
        c = c.point(lambda v: 255 if v > 150 else v)   # светло-серая рамка карточки — не чертёж
        bb = ImageChops.invert(c.point(lambda v: 255 if v > 235 else 0)).getbbox()
        if not bb: print('empty', ser, rec['sku']); continue
        c = c.crop((max(0, bb[0] - 12), max(0, bb[1] - 12), min(c.width, bb[2] + 12), min(c.height, bb[3] + 12)))
        if c.width > 640: c = c.resize((640, round(c.height * 640 / c.width)), Image.LANCZOS)
        name = rec['sku']
        if name in done and done[name] != ser:
            if ser != 'ZJYF-45X' and done[name] == 'ZJYF-45X' and name in ('ZJYF-4505', 'ZJYF-4506'): pass
            else: continue
        if ser == 'ZJYF-45X' and name in ('ZJYF-4505', 'ZJYF-4506'): name = 'ZJYF-45X_' + name[5:]
        done.setdefault(rec['sku'], ser)
        c.quantize(8).save(os.path.join(out, name + '.png'), optimize=True)
print(len(os.listdir(out)), 'files', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, 'KB')
for f in os.listdir(out):
    if f.startswith('ZJYF-45X_'): os.remove(os.path.join(out, f))   # общие штапики 4505/4506 — рисунок из серии ZJYF-45
json.dump(sorted(f[:-4] for f in os.listdir(out) if f.endswith('.png')), open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False)
