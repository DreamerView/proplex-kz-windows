// Бланк «Задание в цех»: строки профиля с армированием и штапик — по контрольным изделиям с бланков цеха.
import assert from 'node:assert/strict';
import { blankRows, rfCode } from '../client/js/jobBlank.js';

const bar = (role, sku, label, len, angle = 45, extra = {}) => ({ role, sku, name: sku, label, len, angle,
  reinf: role.startsWith('reinf_'), bead: role === 'bead', mosq: false, rf: null, dir: null, ...extra });
const rf = (len, sku = 'ARM') => ({ rf: { len, sku } });
const side = (role, sku, label, w, h, rw, rh, arm) => [
  bar(role, sku, label + ' верх', w, 45, rf(rw, arm)), bar(role, sku, label + ' лево', h, 45, rf(rh, arm)),
  bar(role, sku, label + ' низ', w, 45, rf(rw, arm)), bar(role, sku, label + ' право', h, 45, rf(rh, arm)),
  ...[rw, rw, rh, rh].map((l) => bar('reinf_' + role, arm, 'Арм.', l, 90)),
];
const row = (r) => [r.sku, r.len, r.a1, r.a2, r.n, r.o, r.rf ? r.rf.len : null].join(' ');

// Окно 3300×1320, деление 1329 + 642 + 1329, средняя створка
const win = { geometry: {}, bars: [
  ...side('frame', 'PR 1.063', 'Рама', 3306, 1326, 3194, 1214, 'A1'),
  ...side('sash', 'PR 2.077', 'Створка 1', 622, 1256, 482, 1116, 'A1'),
  bar('mullion', 'PR 3.082', 'Импост вертик.', 1239, 90, rf(1207, 'A2')), bar('mullion', 'PR 3.082', 'Импост вертик.', 1239, 90, rf(1207, 'A2')),
  bar('reinf_mullion', 'A2', 'Арм. импоста', 1207, 90), bar('reinf_mullion', 'A2', 'Арм. импоста', 1207, 90),
  ...[502, 502, 1136, 1136, 1234, 1234, 1234, 1234, 1265, 1265, 1265, 1265].map((l) => bar('bead', 'PR_4.014', 'Штапик', l)),
] };
const w = blankRows(win);
// Одинаковые отрезки — одной строкой с количеством, как на бланке цеха: рама 3306 × 2 Гориз, 1326 × 2 Верт
assert.deepEqual(w.prof.map(row), [
  'PR 1.063 3306 45 45 2 Гориз 3194', 'PR 1.063 1326 45 45 2 Верт 1214',
  'PR 2.077 622 45 45 2 Гориз 482', 'PR 2.077 1256 45 45 2 Верт 1116',
  'PR 3.082 1239 90 90 2 Верт 1207',
]);
assert.deepEqual([w.rf, w.radius], [true, false]);
// Две одинаковые створки — их брусья складываются: 4 вертикальных и 4 горизонтальных
const two = blankRows({ geometry: {}, bars: [...side('sash', 'PR 2.077', 'Створка 1', 622, 1256, 482, 1116, 'A1'), ...side('sash', 'PR 2.077', 'Створка 2', 622, 1256, 482, 1116, 'A1')] });
assert.deepEqual(two.prof.map(row), ['PR 2.077 622 45 45 4 Гориз 482', 'PR 2.077 1256 45 45 4 Верт 1116']);
assert.deepEqual(w.bead.map((r) => [r.len, r.n]), [[502, 2], [1136, 2], [1234, 4], [1265, 4]]);

// Дверь 880×1960: импост в створке — горизонтальный, по полю dir
const door = blankRows({ geometry: {}, bars: [
  ...side('frame', 'PR 1.071', 'Рама', 886, 1966, 758, 1838, 'A3'),
  ...side('sash', 'PR 2.116', 'Створка 1', 800, 1880, 582, 1662, 'A3'),
  bar('mullion', 'PR 3.082', 'Импост в створке', 607, 90, { ...rf(575, 'A2'), dir: 'h' }), bar('reinf_mullion', 'A2', 'Арм. импоста', 575, 90),
  ...[590, 590, 602, 602, 602, 602, 1050, 1050].map((l) => bar('bead', 'PR_4.014', 'Штапик', l)),
] });
assert.deepEqual(door.prof.map(row), [
  'PR 1.071 886 45 45 2 Гориз 758', 'PR 1.071 1966 45 45 2 Верт 1838',
  'PR 2.116 800 45 45 2 Гориз 582', 'PR 2.116 1880 45 45 2 Верт 1662',
  'PR 3.082 607 90 90 1 Гориз 575',
]);
assert.deepEqual(door.bead.map((r) => [r.len, r.n]), [[590, 2], [602, 4], [1050, 2]]);

// Порожный уплотнитель двери — строкой после профиля: размер, сторона «Низ», без углов
const seal = blankRows({ geometry: {}, bars: [bar('frame', 'PR 1.071', 'Рама верх', 886)], extra: [{ sku: '782', name: 'Уплотнитель дверной порожный', len: 754, side: 'низ' }] });
assert.deepEqual(seal.prof.map((r) => [r.sku, r.len, r.a1, r.o, r.n]), [['PR 1.071', 886, '45', 'Верх', 1], ['782', 754, '', 'Низ', 1]]);

// Алюминий: армирования нет — колонок «Армирование» и «Радиус» на бланке не будет; добор и порог — по направлению
const alu = blankRows({ geometry: {}, bars: [bar('frame', 'AL-1', 'Рама верх', 1000), bar('frame', 'AL-1', 'Рама низ', 1000), bar('addon', 'D-30', 'Добор снизу', 1000, 90), bar('threshold', 'TH', 'Порог', 800, 90)] });
assert.deepEqual([alu.rf, alu.radius], [false, false]);
assert.deepEqual(alu.prof.map(row), ['AL-1 1000 45 45 2 Гориз ', 'D-30 1000 90 90 1 Гориз ', 'TH 800 90 90 1 Гориз ']);
// Арка: радиус есть — колонка «Радиус» нужна
const arch = blankRows({ geometry: { shape: { frame_sides: [{ arc: true, r: 650 }] } }, bars: [bar('frame', 'F', 'Рама арка', 2042)] });
assert.deepEqual([arch.radius, arch.prof[0].r], [true, 650]);
// Артикул армирования — коротко: код и толщина из наименования; наименования нет — артикул как есть
assert.equal(rfCode({ sku: '81808614', name: '614 · труба 50×40×50×40 · 2,0 мм' }), '614 · 2,0');
assert.equal(rfCode({ sku: '81808614' }), '81808614');
assert.equal(rfCode({ sku: 'X', name: 'П 28×35×28 · 1,2 мм' }), 'X');

// Расчёт, зафиксированный до версии 258: у отрезков нет армирования — оно идёт своими строками, ничего не теряется
const old = blankRows({ geometry: {}, bars: win.bars.map((b) => ({ ...b, rf: null })) });
assert.equal(old.prof.filter((r) => r.only).reduce((n, r) => n + r.n, 0), 10);
assert.deepEqual(old.prof.filter((r) => r.only).map((r) => [r.rf.len, r.n]), [[3194, 2], [1214, 2], [482, 2], [1116, 2], [1207, 2]]);
assert.ok(old.prof.filter((r) => !r.only).every((r) => !r.rf));

// Стойка двери на пороге: верх 45°, низ 90°; импост с вырезом — V
const sq = blankRows({ geometry: {}, bars: [bar('frame', 'F', 'Рама лево', 2000, '45/90'), bar('mullion', 'M', 'Импост гориз.', 700, 'V')] });
assert.deepEqual(sq.prof.map((r) => [r.a1, r.a2, r.o]), [['45', '90', 'Лево'], ['V', 'V', 'Гориз']]);
console.log('Job blank rows OK: merged rows, window, door, door sill seal, aluminium, arch, old snapshot, angles');
