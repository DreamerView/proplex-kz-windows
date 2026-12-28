import { num } from '../format.js';
import { letter, mm, sketch, whereText } from '../flashing.js';

/** Эскизы отливов и нащельников для бланка цеха и чертежа клиенту (client — без пометки цеху): сечение, стороны, развёртка, длины на всё количество изделий. */
export default {
  name: 'FlashingSheet',
  props: { items: { type: Array, default: () => [] }, qty: { type: Number, default: 1 }, client: Boolean },
  template: `
    <section v-if="items.length" class="fl-sheet">
      <b class="fl-sheet__t">Отливы и нащельники</b>
      <div class="fl-sheet__row">
        <figure v-for="(f, i) in items" :key="i" class="fl-card">
          <figcaption><b>{{ i + 1 }}. {{ f.name }}</b><template v-if="f.label"> · {{ f.label }}</template></figcaption>
          <div v-html="sketch(f, { w: 260, h: 150 })"></div>
          <div>{{ f.sides.map((s, k) => letter(k) + ' ' + mm(s.l)).join(' · ') }} мм</div>
          <div>Развёртка <b>{{ mm(f.flat) }}</b> мм</div>
          <div v-for="p in f.pieces" :key="p.len">L <b>{{ mm(p.len) }}</b> мм — <b>{{ p.qty * qty }}</b> шт<template v-if="p.where.length"> · {{ whereText(p.where) }}</template></div>
          <small>{{ [f.sku, f.material].filter(Boolean).join(' ') }}<template v-if="f.color"> · {{ f.color }}</template> · {{ num(f.m2 * qty, 2) }} м²</small>
          <div v-if="f.note && !client"><b>{{ f.note }}</b></div>
        </figure>
      </div>
      <small>Сечения не в масштабе. Пунктир — окрашенная сторона. Развёртка — сумма сторон, без поправки на гиб.</small>
    </section>`,
  setup: () => ({ num, letter, mm, sketch, whereText }),
};
