// Раскрой стекла в фоновом потоке: страница не «замирает», пока перебираются раскладки.
// Создаётся из glassCut.js (glassCutter): { id, args: [pieces, formats, opt] } → { id, ok, r | m }.
import { cutGlass } from './glassCut.js';

self.onmessage = (e) => {
  const { id, args } = e.data || {};
  try {
    self.postMessage({ id, ok: true, r: cutGlass(...(args || [])) });
  } catch (err) {
    self.postMessage({ id, ok: false, m: String((err && err.message) || err) });
  }
};
