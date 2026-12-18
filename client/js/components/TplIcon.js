/**
 * Образец шаблона — как маленькое настоящее окно: белый профиль с объёмом, стекло с бликом,
 * створки с ручкой и знаком открывания, панель — матовая. Рисуется по дереву конструкции в пропорциях изделия.
 * Градиенты — один раз на страницу (невидимый SVG в body).
 */
(function defsOnce() {
  if (typeof document === 'undefined' || document.getElementById('ti-defs')) return;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.id = 'ti-defs';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  el.innerHTML = '<defs>'
    + '<linearGradient id="tiPvc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f4f3ef"/><stop offset="1" stop-color="#dedbd3"/></linearGradient>'
    + '<linearGradient id="tiGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9ecf8"/><stop offset=".5" stop-color="#a9d0ec"/><stop offset="1" stop-color="#7fb2da"/></linearGradient>'
    + '<linearGradient id="tiPanel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f6f2"/><stop offset="1" stop-color="#e4e1da"/></linearGradient>'
    + '<linearGradient id="tiGlass2" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#eaf6ff"/><stop offset=".3" stop-color="#b5dcf7"/><stop offset=".7" stop-color="#6fb1e4"/><stop offset="1" stop-color="#4a8fc9"/></linearGradient>'
    + '<linearGradient id="tiPvc2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f1f3f5"/><stop offset="1" stop-color="#cfd5db"/></linearGradient>'
    + '<linearGradient id="tiAlu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c858f"/><stop offset=".35" stop-color="#4c545d"/><stop offset=".7" stop-color="#363c44"/><stop offset="1" stop-color="#565f69"/></linearGradient>'
    + '</defs>';
  (document.body || document.documentElement).appendChild(el);
})();

function cellSvg(node, x, y, w, h, panelId) {
  const out = [];
  const t = node.sash || 'fixed';
  const pad = t === 'fixed' ? 0.5 : 2.2;
  const g = { x: x + pad, y: y + pad, w: w - 2 * pad, h: h - 2 * pad };
  // Створка — свой белый профиль поверх рамы
  if (t !== 'fixed') out.push(`<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx=".4" class="ti-sash"/>`);
  // Заполнение: стекло с бликом; панель — матовая с рёбрами
  const fill = (r, glassId) => {
    if (glassId && glassId === panelId) {
      return `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="ti-panel"/>`
        + `<path d="M${r.x + r.w * 0.12} ${r.y + r.h * 0.35}h${r.w * 0.76}M${r.x + r.w * 0.12} ${r.y + r.h * 0.65}h${r.w * 0.76}" class="ti-rib"/>`;
    }
    const k = Math.min(r.w, r.h);
    return `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="ti-glass"/>`
      + `<path d="M${r.x + r.w * 0.18} ${r.y}l${-k * 0.18} ${k * 0.18}v${k * 0.28}l${k * 0.46} ${-k * 0.46}z" class="ti-refl"/>`
      + `<path d="M${r.x + r.w * 0.5} ${r.y}l${-k * 0.12} ${k * 0.12}v${k * 0.1}l${k * 0.22} ${-k * 0.22}z" class="ti-refl ti-refl--2"/>`;
  };
  if (node.inner?.split === 'h') {
    const bottomShare = 0.38;
    const top = { ...g, h: g.h * (1 - bottomShare) - 0.5 };
    const bot = { ...g, y: g.y + g.h * (1 - bottomShare) + 0.5, h: g.h * bottomShare - 0.5 };
    out.push(fill(top, node.inner.children[0]?.glass_id), fill(bot, node.inner.children[1]?.glass_id));
  } else {
    out.push(fill(g, node.glass_id));
  }
  const L = g.x, R = g.x + g.w, T = g.y, B = g.y + g.h, cx = L + g.w / 2, cy = T + g.h / 2;
  const lines = [];
  // Острие — к ручке, широкая сторона — к петлям
  if (t.endsWith('_l')) lines.push([L, T, R, cy], [L, B, R, cy]);
  if (t.endsWith('_r')) lines.push([R, T, L, cy], [R, B, L, cy]);
  if (t === 'tilt' || t.startsWith('tilt_turn')) lines.push([L, B, cx, T], [R, B, cx, T]);
  for (const l of lines) out.push(`<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" class="ti-open"/>`);
  // Ручка: со стороны острия знака (у поворотных), у фрамуги — сверху посередине
  if (t !== 'fixed') {
    const hw = Math.max(0.9, Math.min(1.4, w * 0.06)), hh = Math.max(3, Math.min(6, h * 0.16));
    if (t.endsWith('_l') || t.endsWith('_r')) {
      const hx = t.endsWith('_l') ? x + w - 1.6 - hw / 2 : x + 1.6 - hw / 2;
      out.push(`<rect x="${hx}" y="${y + h / 2 - 1}" width="${hw}" height="${hh}" rx="${hw / 2}" class="ti-handle"/>`
        + `<rect x="${hx - 0.35}" y="${y + h / 2 - 1.8}" width="${hw + 0.7}" height="2.2" rx=".6" class="ti-handle"/>`);
    } else if (t === 'tilt') {
      out.push(`<rect x="${x + w / 2 - hh / 2}" y="${y + 1.6 - hw / 2}" width="${hh}" height="${hw}" rx="${hw / 2}" class="ti-handle"/>`);
    }
  }
  return out.join('');
}

function nodeSvg(node, x, y, w, h, panelId) {
  if (!node.split) return cellSvg(node, x, y, w, h, panelId);
  const v = node.split === 'v';
  const n = node.children.length;
  const span = v ? w : h;
  const sizes = node.sizes?.length === n && node.sizes.every((s) => s > 0) ? node.sizes : null;
  const total = sizes ? sizes.reduce((a, b) => a + b, 0) : n;
  let pos = 0;
  return node.children.map((ch, i) => {
    const part = ((sizes ? sizes[i] : 1) / total) * span;
    const s = v ? nodeSvg(ch, x + pos, y, part, h, panelId) : nodeSvg(ch, x, y + pos, w, part, panelId);
    pos += part;
    return s;
  }).join('');
}

export default {
  name: 'TplIcon',
  props: { tpl: { type: Object, required: true }, catalog: { type: Object, required: true } },
  template: `<svg class="tpl-icon" :viewBox="'0 0 ' + box.w + ' ' + box.h" v-html="svg"></svg>`,
  computed: {
    box() {
      const k = 40 / Math.max(this.tpl.w, this.tpl.h);
      return { w: Math.max(14, this.tpl.w * k), h: Math.max(14, this.tpl.h * k) };
    },
    svg() {
      const { w, h } = this.box;
      const f = 2.6;
      const root = this.tpl.root(this.catalog);
      return `<rect x="0.9" y="1.4" width="${w - 1}" height="${h - 1}" rx=".8" class="ti-shadow"/>`
        + `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx=".8" class="ti-frame"/>`
        + `<rect x="${f - 0.4}" y="${f - 0.4}" width="${w - 2 * f + 0.8}" height="${h - 2 * f + 0.8}" class="ti-bevel"/>`
        + nodeSvg(root, f, f, w - 2 * f, h - 2 * f, this.catalog.settings.default_panel_id)
        + (this.tpl.kind === 'door' ? `<rect x="${f}" y="${h - 1.8}" width="${w - 2 * f}" height="1.5" class="ti-thr"/>` : '');
    },
  },
};
