/**
 * Двойное касание на телефоне и планшете = двойной щелчок.
 * Сенсорные браузеры часто не присылают dblclick (iPad на второе касание приближает страницу), поэтому
 * два быстрых касания в одном месте превращаются в dblclick по элементу под пальцем. Если браузер всё же
 * пришлёт свой dblclick — он гасится, чтобы действие (открыть створку, правка размера) не сработало дважды.
 */
const GAP = 380, NEAR = 30, STILL = 12;
let last = null, synthAt = -1e9;
const downs = new Map();

document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') downs.set(e.pointerId, [e.clientX, e.clientY]);
}, true);
document.addEventListener('pointercancel', (e) => { downs.delete(e.pointerId); last = null; }, true);
document.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') return;
  const d = downs.get(e.pointerId);
  downs.delete(e.pointerId);
  // не касание, а протяжка (сдвиг импоста, прокрутка) или второй палец — не считается
  if (!e.isPrimary || downs.size || (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > STILL)) { last = null; return; }
  const t = e.timeStamp;
  if (last && t - last.t < GAP && Math.hypot(e.clientX - last.x, e.clientY - last.y) < NEAR) {
    last = null;
    const el = document.elementFromPoint(e.clientX, e.clientY) || e.target;
    synthAt = performance.now();
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, composed: true, view: window, detail: 2,
      clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY }));
    return;
  }
  last = { t, x: e.clientX, y: e.clientY };
}, true);
// свой dblclick браузера сразу после нашего — дубль
document.addEventListener('dblclick', (e) => {
  if (e.isTrusted && performance.now() - synthAt < 700) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
