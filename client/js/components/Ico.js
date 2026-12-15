/**
 * Линейные иконки 24×24 для офисных страниц (вместо эмодзи): контур currentColor, .f — залитые детали.
 * <ico n="send"/>. Плюс выпадающие меню на <details class="ov-dd">: закрытие по выбору пункта, щелчку мимо и Esc.
 */
import { computed } from 'vue';

const I = {
  back: '<path d="M19.5 12h-15"/><path d="M10.5 6l-6 6 6 6"/>',
  arrow: '<path d="M4.5 12h15"/><path d="M13.5 6l6 6-6 6"/>',
  more: '<circle class="f" cx="5.5" cy="12" r="1.6"/><circle class="f" cx="12" cy="12" r="1.6"/><circle class="f" cx="18.5" cy="12" r="1.6"/>',
  chev: '<path d="M6 9.5l6 6 6-6"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  // замок заказа: залитый (закрыт) и открытый
  lockf: '<path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><rect class="f" x="4.5" y="10" width="15" height="11" rx="2.6"/><path class="h" d="M12 14.2v2.6"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.6"/>',
  // «зафиксировано» (спецификация с договора) — кнопка-гвоздик, чтобы не путать с замком
  pin: '<path d="M9 3.8h6"/><path d="M10.2 3.8v5.4L7 13.2h10l-3.2-4V3.8"/><path d="M12 13.2v7"/>',
  print: '<path d="M7 9V4.5h10V9"/><path d="M7 17H5.5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H17"/><rect x="7" y="13.5" width="10" height="6.5" rx="1"/>',
  doc: '<path d="M7.2 3.5h6.8l4.5 4.5v11.3a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 19.3V4.7a1.2 1.2 0 0 1 1.2-1.2z"/><path d="M14 3.5V8h4.5"/><path d="M9 12.5h6M9 16h6"/>',
  ext: '<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5L11 13"/><path d="M17.5 13.5v4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h4"/>',
  edit: '<path d="M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.7 18.5z"/><path d="M13.8 7l3.2 3.2"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2"/><path d="M15.5 8.5V6.2A2.2 2.2 0 0 0 13.3 4H6.2A2.2 2.2 0 0 0 4 6.2v7.1a2.2 2.2 0 0 0 2.2 2.2h2.3"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7"/><path d="M6.5 7l.9 11.6c.1 1 .9 1.9 2 1.9h5.2c1.1 0 1.9-.9 2-1.9L17.5 7"/>',
  send: '<path d="M20.5 3.5L10 14"/><path d="M20.5 3.5l-6.5 17-4-6.5-6.5-4z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  warn: '<path d="M10.3 4.2L2.8 17.5a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5V14"/><circle class="f" cx="12" cy="17.2" r="1.1"/>',
};

export default {
  name: 'Ico',
  props: { n: { type: String, required: true } },
  template: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false" v-html="svg"></svg>`,
  setup(props) { return { svg: computed(() => I[props.n] || '') }; },
};

/** Подсказка у замка заказа: «Закрыт замком: Иван, 12.12.2026 14:05». */
export const lockTitle = (o) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(String(o?.locked_at ?? ''));
  return 'Закрыт замком: ' + [o?.locked_by, m ? `${m[3]}.${m[2]}.${m[1]}` + (m[4] ? ' ' + m[4] : '') : ''].filter(Boolean).join(', ');
};

/** Закрыть меню, в котором нажали пункт. */
export const closeDd = (e) => e?.target?.closest?.('details.ov-dd')?.removeAttribute('open');

/** Меню страницы: щелчок мимо и Esc закрывают открытые; открытое одно — остальные закрываются. Возвращает функцию снятия. */
export function dismissDd(onOutside) {
  const down = (e) => {
    for (const d of document.querySelectorAll('details.ov-dd[open]')) if (!d.contains(e.target)) d.removeAttribute('open');
    onOutside?.(e);
  };
  const key = (e) => {
    if (e.key !== 'Escape') return;
    for (const d of document.querySelectorAll('details.ov-dd[open]')) d.removeAttribute('open');
    onOutside?.(e);
  };
  document.addEventListener('pointerdown', down, true);
  document.addEventListener('keydown', key);
  return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key); };
}
