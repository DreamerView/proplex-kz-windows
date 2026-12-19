// Только выбор системы. Дерево, размеры и индивидуальные заполнения остаются у конструктора.
export function materialTarget(systems, current, root, alu, remembered, thickness) {
  if (!current || current.kind === 'facade' || root?.join) return null;
  const directions = new Set();
  let slide = /раздвиж/i.test(current.name);
  let mixed = false;
  function visit(node) {
    if (!node) return;
    if (node.system_id || node.join) mixed = true;
    if (/^door_(in|out)/.test(node.sash)) directions.add(node.sash.startsWith('door_out') ? 'T' : 'Z');
    if (/^slide/.test(node.sash)) slide = true;
    (node.children || []).forEach(visit);
  }
  visit(root);
  if (mixed) return null;
  const door = directions.size > 0 || current.kind === 'door';
  const eligible = systems.filter(s => (s.material === 'alu') === alu && s.kind !== 'facade'
    && (s.kind === 'door') === door && /раздвиж/i.test(s.name) === slide
    && (!/^DORO-AWD65-[TZ]$/.test(s.code) || !directions.size || (directions.size === 1 && directions.has(s.code.slice(-1)))));
  const score = s => {
    if (+s.id === +remembered) return -1;
    const fits = !thickness || (s.glass_spans?.length
      ? s.glass_spans.some(([lo,hi]) => thickness >= +lo && thickness <= +hi)
      : thickness >= +s.glass_min && thickness <= +s.glass_max);
    return (fits ? 0 : 1000) + Math.abs((+s.depth_mm || 0) - (+current.depth_mm || 0));
  };
  return eligible.sort((a,b) => score(a) - score(b))[0] || null;
}
