// Дополнительные размеры чертежа — по двум контрольным изделиям с бланков цеха «Задание в цех».
import assert from 'node:assert/strict';
import { moreDims } from '../client/js/moreDims.js';

const len = (rows) => rows.map((r) => r.map((d) => Math.round(d.b - d.a)));
// Окно 3300 × 1320, деление 1329 + 642 + 1329, средняя створка 616 × 1250
const win = moreDims({ width: 3300, height: 1320, kind: 'window', frames: [{}],
  mullions: [{ dir: 'v', x1: 1329, y1: 63 }, { dir: 'v', x1: 1971, y1: 63 }],
  cells: [{ sash: null }, { sash: { x: 1342, y: 35, w: 616, h: 1250, n: 1 } }, { sash: null }] });
assert.deepEqual(len(win.edgeX), [[1329, 1971], [1971, 1329]]); // от краёв до осей импостов — как на бланке
assert.deepEqual(len(win.sashW), [[616]]);
assert.deepEqual(len(win.sashH), [[1250]]);
assert.deepEqual([win.edgeY, win.partX, win.partY], [[], [], []]);

// Дверь 880 × 1960: створка 794 × 1874, импост в створке на 1210 от верха рамы
const door = moreDims({ width: 880, height: 1960, kind: 'door', frames: [{}], mullions: [],
  cells: [{ sash: { x: 43, y: 43, w: 794, h: 1874, n: 1 }, inner_mullions: [{ dir: 'h', x1: 159, y1: 1210 }] }] });
assert.deepEqual(len(door.partY), [[1167, 707]]); // части створки до оси импоста
assert.deepEqual(len(door.sashW), [[794]]);
assert.deepEqual(len(door.sashH), [[1874]]);
assert.deepEqual(door.edgeX, []);

// Один импост — ряд «от краёв» не нужен: то же показывает обычная цепочка. Больше четырёх — тоже нет
assert.deepEqual(moreDims({ width: 2000, height: 1400, frames: [{}], mullions: [{ dir: 'v', x1: 1000 }], cells: [] }).edgeX, []);
assert.deepEqual(moreDims({ width: 6000, height: 1400, frames: [{}], mullions: [1, 2, 3, 4, 5].map((i) => ({ dir: 'v', x1: i * 1000 })), cells: [] }).edgeX, []);
// Две одинаковые створки рядом — в одном ряду; одна над другой с той же шириной — один размер
const two = moreDims({ width: 2000, height: 1400, frames: [{}], mullions: [{ dir: 'v', x1: 1000 }],
  cells: [{ sash: { x: 35, y: 35, w: 950, h: 1330, n: 1 } }, { sash: { x: 1015, y: 35, w: 950, h: 1330, n: 2 } }] });
assert.deepEqual(len(two.sashW), [[950, 950]]);
assert.deepEqual(len(two.sashH), [[1330]]);
// Фасад, составное изделие и отдельная позиция (сетка) — без рядов «от краёв»
assert.deepEqual(moreDims({ width: 3000, height: 3000, kind: 'facade', frames: [{}], mullions: [{ dir: 'v', x1: 1000 }, { dir: 'v', x1: 2000 }], cells: [] }).edgeX, []);
assert.deepEqual(moreDims({ width: 3000, height: 2000, frames: [{}, {}], mullions: [{ dir: 'v', x1: 1000 }, { dir: 'v', x1: 2000 }], cells: [] }).edgeX, []);
assert.deepEqual(moreDims({ width: 600, height: 1200, item: 'mosquito', cells: [{ sash: { x: 0, y: 0, w: 600, h: 1200 } }] }).sashW, []);
console.log('More dims OK: window 3300x1320, door 880x1960, single mullion, pairs, facade');
