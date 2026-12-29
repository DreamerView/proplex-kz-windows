// Keys are shared by the links, the system wizard and unsaved-change markers.
const layout = [
  ['design', 'Конструкция', ['params', 'joints', 'facade']],
  ['materials', 'Материалы', ['profiles', 'reinf', 'addons', 'glass']],
  ['choices', 'В конструкторе', ['openings', 'hardware', 'colors']]
];

export function assemblySections(tabs, dirty) {
  return layout.map(([id, title, keys]) => {
    const available = keys.filter(k => Object.hasOwn(tabs, k));
    return { id, title, keys:available, pending:available.filter(k => dirty[k]) };
  }).filter(g => g.keys.length);
}

export function sectionTarget(group, last) {
  return group.keys.includes(last) ? last : group.keys[0];
}

export function matchesMaterial(row, material) {
  return !material || row.material === material;
}
