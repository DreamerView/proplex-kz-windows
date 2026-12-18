/**
 * Разбор формулы стеклопакета «снаружи внутрь»: 6зак-14Ar-4-14-4.4.1 → стёкла, рамки, толщина, камеры, масса.
 * Те же правила, что у сервера (GlassSpec): стёкла и рамки чередуются через дефис; 3.3.1 / 4.4.1 — триплекс
 * (два стекла и плёнка: в толщину идут стёкла). Масса — 2,5 кг на м² на каждый мм стекла.
 */
export function parseFormula(formula) {
  const f = String(formula || '').trim().replace(/[–—]/g, '-').replace(/,/g, '.');
  if (!f) return null;
  const parts = f.split(/\s*-\s*/);
  const panes = [], frames = [], errors = [];
  parts.forEach((raw, i) => {
    const t = raw.trim();
    if (i % 2 === 1) {
      const m = t.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
      if (!m) { errors.push(`«${t}» — не рамка: нужна ширина, например 16 или 14Ar`); return; }
      const gas = /^(ar|аргон)/i.test(m[2]) ? 'аргон' : /^(kr|криптон)/i.test(m[2]) ? 'криптон' : '';
      frames.push({ mm: +m[1], gas, text: t });
      return;
    }
    const m = t.replace(/^[МMмm]1\s*(?=\d)/, '').match(/(\d+(?:\.\d+)*)(.*)$/);
    if (!m) { errors.push(`«${t}» — не стекло: нужна толщина, например 4, 6зак или 4.4.1`); return; }
    const nums = m[1].split('.').map(Number);
    const triplex = nums.length === 3;
    const kind = m[2].trim().toLowerCase();
    panes.push({ mm: triplex ? nums[0] + nums[1] : +m[1], triplex, tempered: kind.includes('зак'), kind, text: t,
      label: (triplex ? `триплекс ${m[1]}` : `стекло ${m[1]} мм`) + (kind ? ' ' + kind : '') });
  });
  if (parts.length % 2 === 0) errors.push('Формула должна заканчиваться стеклом');
  const glassMm = panes.reduce((s, p) => s + p.mm, 0);
  const thickness = Math.round(glassMm + frames.reduce((s, x) => s + x.mm, 0));
  return { formula: parts.map((x) => x.trim()).join('-'), panes, frames, errors, chambers: frames.length, thickness,
    weight: Math.round(glassMm * 2.5 * 10) / 10, triplex: panes.some((p) => p.triplex), tempered: panes.some((p) => p.tempered) };
}
/** Название заполнения по разбору: «Двухкамерный 46 мм, триплекс». */
export function formulaName(r) {
  const base = r.chambers === 0 ? (r.triplex ? 'Триплекс' : r.tempered ? 'Закалённое стекло' : 'Стекло') : r.chambers === 1 ? 'Однокамерный' : r.chambers === 2 ? 'Двухкамерный' : r.chambers + '-камерный';
  const extra = r.chambers ? [r.triplex ? 'триплекс' : '', r.tempered ? 'закалённое' : '', r.frames.some((x) => x.gas) ? 'аргон' : ''].filter(Boolean).join(', ') : '';
  return `${base} ${r.thickness} мм${extra ? ', ' + extra : ''}`;
}
