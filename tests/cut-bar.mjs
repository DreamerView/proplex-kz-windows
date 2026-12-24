// Хлыст на карте раскроя: на низком хлысте (экран и печать раскроя в задании) длина видна у каждого отрезка —
// в самом отрезке (вдоль, мельче или поперёк) либо строкой «короткие по порядку» под хлыстом.
import assert from 'node:assert/strict';
import CutBar from '../client/js/components/CutBar.js';

/** Вычисляемые поля компонента без Vue: каждое считается от уже посчитанных. */
function bar(props) {
  const ctx = { compact: false, print: false, big: true, hideAngle: false, markText: null, trimEnd: null, kerf: 4, trim: 10, ...props, ...CutBar.methods };
  for (const k of ['tEnd', 'low', 'layout', 'bigFs', 'bigLabels', 'tiny']) Object.defineProperty(ctx, k, { get: () => CutBar.computed[k].call(ctx), configurable: true });
  return ctx;
}
const pieces = [3306, 620, 180, 96, 60, 45, 45].map((len, i) => ({ len, angle: 45, mark: '0004/' + (i + 1), label: 'Рама верх' }));
const whip = 6500, scale = 1029 / whip;

// Низкий хлыст 26 px: одна строка
const low = bar({ height: 26, scale, whip, bar: { pieces, free: 2000, remnant: true } });
assert.equal(low.low, true);
assert.equal(low.bigFs.lines, 0);
const L = low.bigLabels.filter((l) => !l.free);
assert.equal(L[0].mode, 'full');
assert.match(L[0].lines[0].t, /0004\/1/);                     // длина и изделие — в одну строку
assert.ok(L[0].fs <= 14);                                      // подпись мельче, чем на высоком хлысте
// Каждый отрезок: длина в отрезке или в строке под хлыстом — ни одна не пропала
const shown = L.filter((l) => l.mode !== 'none').map((l) => l.text);
assert.deepEqual([...shown, ...low.tiny].sort(), pieces.map((p) => String(p.len)).sort());
assert.ok(low.tiny.includes('45'));                            // 45 мм — 7 px на экране: только строкой
assert.deepEqual(low.tiny, L.filter((l) => l.mode === 'none').map((l) => l.text)); // по порядку слева направо
// Число не шире своего отрезка (вдоль) и не выше хлыста (поперёк)
for (const l of L) {
  const w = l.text.length * l.fs * 0.62;
  if (l.mode === 'full' || l.mode === 'num') assert.ok(w <= l.px, `${l.text}: ${w} > ${l.px}`);
  if (l.mode === 'vert') assert.ok(w <= 26 && l.fs * 1.2 <= l.px, `${l.text} поперёк`);
}
// Высокий хлыст (планшет цеха, 56 px) — как раньше: две строки под длиной, строки «короткие» нет
const high = bar({ height: 56, scale, whip, bar: { pieces, free: 2000, remnant: true } });
assert.equal(high.low, false);
assert.deepEqual(high.tiny, []);
assert.equal(high.bigLabels[0].lines.length, 2);
console.log('Cut bar OK: low bar one-line labels, every length shown, tall bar unchanged');
