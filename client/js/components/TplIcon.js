/**
 * Значок-схема шаблона: рама, импосты, створки со знаком открывания, панель — штриховкой.
 * Рисуется по дереву конструкции в пропорциях изделия.
 */
function cellSvg(node, x, y, w, h, panelId) {
  const out = [];
  const t = node.sash || 'fixed';
  const pad = t === 'fixed' ? 0 : 1.6;
  const g = { x: x + pad, y: y + pad, w: w - 2 * pad, h: h - 2 * pad };
  if (pad) out.push(`<rect x="${x + 0.6}" y="${y + 0.6}" width="${w - 1.2}" height="${h - 1.2}" class="ti-sash"/>`);
  // Заполнение: при импосте в створке — части; панель — штриховкой
  const fill = (r, glassId) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="${glassId && glassId === panelId ? 'ti-panel' : 'ti-glass'}"/>`;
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
      const f = 2.2;
      const root = this.tpl.root(this.catalog);
      return `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" class="ti-frame"/>`
        + nodeSvg(root, f, f, w - 2 * f, h - 2 * f, this.catalog.settings.default_panel_id)
        + (this.tpl.kind === 'door' ? `<rect x="${f}" y="${h - 1.6}" width="${w - 2 * f}" height="1.4" class="ti-thr"/>` : '');
    },
  },
};
