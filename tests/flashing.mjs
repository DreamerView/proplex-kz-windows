// Отливы и нащельники по размерам: расчёт на сервере и в окне совпадает, неверные данные не считаются. node tests/flashing.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { blank, boxOf, flat, pieces, points, ready, sketch, SHAPES } from '../client/js/flashing.js';

const drip = { ...blank('drip', null, 100), sides: [{ l: 20, a: 100, d: -1 }, { l: 150, a: 100, d: 1 }, { l: 25, a: 90, d: 1 }] };
const g = { width: 1300, height: 1400, outer: { w: 1340, h: 1430 }, frames: [{ path: '0', w: 700, h: 2100 }, { path: '1', w: 1300, h: 1400 }],
  addons: [{ unit: '1', side: 'bottom', size: 30 }, { side: 'left', size: 40 }] };
const cases = [];
const put = (f, box) => cases.push({ f, w: box.w, h: box.h });
assert.equal(flat(drip), 195);
assert.deepEqual(pieces(drip, boxOf(g)), [{ where: ['bottom'], len: 1440, qty: 1 }]);
put(drip, boxOf(g));
assert.deepEqual(boxOf(g, '1'), { w: 1300, h: 1430 });
assert.equal(boxOf(g, '9'), null);
const zed = { ...blank('zed'), sides: [{ l: 15.5, a: 90, d: -1 }, { l: 60, a: 90, d: 1 }, { l: 10, a: 90, d: 1 }], qty: 2 };
assert.deepEqual(pieces(zed, boxOf(g)).map((p) => [p.len, p.qty]), [[1340, 2], [1430, 4]]);
put(zed, boxOf(g));
put({ ...zed, len: 2500, where: [] }, boxOf(g));
put({ ...zed, add: -5.5, where: ['bottom', 'top'] }, boxOf(g, '1'));
for (const s of SHAPES) {
  const f = { ...blank(s.k), sides: blank(s.k).sides.map((x, i) => ({ ...x, l: 10 + i * 7, a: 95 })) };
  assert.ok(ready(f), s.k); assert.ok(!ready(blank(s.k)), 'пустые размеры: ' + s.k);
  assert.equal(points(f).length, f.sides.length + 1);
  assert.ok(!/NaN|undefined|Infinity/.test(sketch(f)) && !/NaN|undefined|Infinity/.test(sketch(blank(s.k))), 'рисунок: ' + s.k);
  put(f, boxOf(g));
}
// Отлив: A вниз, B наружу с уклоном, C вниз
const [p0, p1, p2, p3] = points(drip);
assert.ok(p1[1] > p0[1] && p2[0] > p1[0] && p2[1] > p1[1] && p3[1] > p2[1]);
assert.ok(!/<script/.test(sketch({ ...drip, sides: [{ l: '<script>', a: 90, d: 1 }] })));
const bad = [null, 5, {}, { sides: [] }, { ...drip, sides: [{ l: 0 }] }, { ...drip, sides: [{ l: -5 }] }, { ...drip, sides: [{ l: 5000 }] }, { ...drip, sides: [{ l: 20, a: 200 }] },
  { ...drip, sides: [{ l: 'x' }] }, { ...drip, where: [], len: 0 }, { ...drip, sides: Array(9).fill({ l: 10 }) }];
const php = `require 'server/Calc/Flashing.php'; use App\\Calc\\Flashing as F; $d=json_decode(stream_get_contents(STDIN),true);
echo json_encode(['ok'=>array_map(function($c){$f=F::read($c['f']);return ['flat'=>$f['flat'],'pieces'=>F::pieces($f,(float)$c['w'],(float)$c['h'])];},$d['cases']),'bad'=>array_map(fn($x)=>F::read($x),$d['bad'])]);`;
const r = JSON.parse(execFileSync(process.env.PHP || 'php', ['-r', php], { input: JSON.stringify({ cases, bad }), cwd: new URL('..', import.meta.url) }));
cases.forEach((c, i) => {
  assert.equal(r.ok[i].flat, flat(c.f));
  assert.deepEqual(r.ok[i].pieces, pieces(c.f, c));
});
assert.ok(r.bad.every((x) => x === null));
assert.ok(bad.slice(2).every((x) => !ready(x)));
console.log(`OK: ${cases.length} деталей совпали на сервере и в окне, ${bad.length} неверных отклонены`);
