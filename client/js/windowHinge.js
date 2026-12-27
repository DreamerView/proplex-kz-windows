// Видимая накладная петля поворотно-откидного окна. Размеры рисунка в мм.
// Положение относительно наружной кромки створки, не координаты сверления.
export function isTiltTurnHinge(cell, hinge) {
  return !!hinge && hinge.o !== 'h' && !hinge.k && /^tilt_turn_[lr]$/.test(cell?.type)
    && !cell.no_hw && !cell.awning && !(cell.hw_codes || []).includes('hidden_hinge');
}

export function windowHingeShape(s, hinge) {
  const dir = hinge.x < s.x + s.w / 2 ? 1 : -1;
  const edge = dir > 0 ? s.x : s.x + s.w;
  const top = hinge.y < s.y + s.h / 2;
  const scale = Math.min(1, s.h / 220);
  const h = (top ? 96 : 82) * scale;
  const y = top ? s.y + 20 * scale : s.y + s.h - h;
  const r = top ? 9 : 9.5, ax = edge - dir * 8;
  const rect = (a, b, v, len) => ({
    x: Math.min(ax + dir * a, ax + dir * b), y: y + v * scale, w: b - a, h: len * scale
  });
  const plate = top ? rect(-16, 6, 0, 96) : rect(-13, 5, 55, 27);
  const tab = top ? rect(0, 15, 19, 54) : rect(0, 14, 5, 50);
  const lengths = top ? [[0, 18], [19, 55], [75, 21]] : [[0, 56], [57, 25]];
  const sections = lengths.map(([a, len], i) => ({ ...rect(-r, r, a, len), moving: !top && i === 0 }));
  return { top, ax, dir, r, y, h, plate, tab, sections };
}

// SVG применяется на чертеже, в миниатюрах и при печати. Цвет задаёт сама створка.
export function windowHingeSvg(shape, color, gradient) {
  const { top, plate, tab, sections, dir, ax, r } = shape;
  const fill = /^#[0-9a-f]{3,8}$/i.test(color || '') ? color : '#f4f5f7';
  const rect = (p, radius, style) => '<rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'" rx="'+radius+'" '+style+'/>';
  const paint = 'fill="'+fill+'" stroke="#35404a" stroke-opacity=".68" stroke-width="1.2"';
  const glaze = gradient ? 'fill="url(#'+gradient+')"':'fill="#000" opacity=".07"';
  let svg = rect(plate, 3, paint) + rect(plate, 3, 'fill="#000" opacity=".10"') + rect(tab, 2, paint);
  for (const p of sections) {
    svg += rect(p, 2.4, paint) + rect(p, 2.4, glaze);
    if (gradient) svg += '<path d="M'+(ax-dir*(r-3))+' '+(p.y+2)+'v'+Math.max(0,p.h-4)+'" stroke="#fff" opacity=".42" stroke-width="1.1"/>';
  }
  if (!top && gradient) {
    const foot=sections[1];
    svg += '<circle cx="'+ax+'" cy="'+(foot.y+foot.h*.55)+'" r="2.6" fill="#37414b" opacity=".48"/>';
  }
  return svg;
}
