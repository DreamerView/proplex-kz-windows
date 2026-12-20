import { ref, reactive, watch } from 'vue';
import { api } from '../api.js';
import { lookups, loadLookups } from '../lookups.js';
import { parseSchedule } from '../objectTerms.js';

/** Форма настроек одной группы (calc, defaults, company, kp). Каждое поле сохраняется при выходе из него. */
export default {
  name: 'SettingsForm',
  // skip — ключи, которые страница показывает своим переключателем (чтобы одна настройка не была на экране дважды)
  props: { grp: { type: String, required: true }, skip: { type: Array, default: () => [] } },
  template: `
    <div class="settings-form">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <label v-for="s in rows" :key="s.id" class="setting" :class="{ 'is-saved': savedId === s.id, 'setting--wide': AREAS.includes(s.type) }">
        <span class="setting__label">{{ s.skey==='profile_waste'?'Остальные профили без норм ПВХ · учёт отхода':s.skey==='remnant_min'?'Общий минимум полезного остатка, мм (кроме ПВХ с отдельными нормами)':s.label }}</span>
        <!-- Многострочные тексты (и график оплаты объекта — строка на платёж): высота по числу строк. Пока сервер
             не принял правку (ошибка проверки) — в поле набранное, а не прежнее сохранённое -->
        <textarea v-if="AREAS.includes(s.type)" :rows="areaRows(fieldVal(s))" :value="fieldVal(s)" :class="{ 'is-invalid': errs[s.id] }"
                  @input="onInput(s, $event.target.value)" @change="save(s, $event.target.value)"></textarea>
        <!-- Выбор из списка (тип choice): значения и подписи — CHOICES по ключу настройки -->
        <select v-else-if="s.type === 'choice' && CHOICES[s.skey]" :value="String(fieldVal(s))" @change="save(s, $event.target.value)">
          <option v-if="!CHOICES[s.skey].some((o) => o.v === String(fieldVal(s)))" :value="String(fieldVal(s))">{{ fieldVal(s) }}</option>
          <option v-for="o in CHOICES[s.skey]" :key="o.v" :value="o.v">{{ o.t }}</option>
        </select>
        <select v-else-if="SELECTS[s.type]" :value="+s.value" @change="save(s, $event.target.value)">
          <option v-for="o in lookups[SELECTS[s.type]]" :key="o.id" :value="o.id">{{ o.name }}{{ o.formula ? ' — ' + o.formula : '' }}</option>
        </select>
        <input v-else :type="s.type === 'number' || s.type === 'number_opt' ? 'number' : 'text'" step="any" :value="fieldVal(s)" :class="{ 'is-invalid': errs[s.id] }"
               :placeholder="s.type === 'number_opt' ? (OPT_PH[s.skey] || (s.skey.startsWith('sysdef_') ? 'не задано — как раньше' : 'как общая')) : null" @input="onInput(s, $event.target.value)" @change="save(s, $event.target.value)">
        <small v-if="errs[s.id]" class="error setting__err" role="alert">{{ errs[s.id] }}</small>
        <small v-else-if="notes[s.id]" class="muted setting__err">{{ notes[s.id] }}</small>
      </label>
    </div>
  `,
  emits: ['saved'],
  setup(props, { emit }) {
    const rows = ref([]);
    const error = ref('');
    const savedId = ref(null);
    /** Ошибка поля — под самим полем (карточка длинная: общее сообщение сверху не видно); набранное до сохранения — drafts. */
    const errs = reactive({});
    const notes = reactive({});
    const drafts = reactive({});
    const fieldVal = (s) => (s.id in drafts ? drafts[s.id] : s.value);
    function onInput(s, v) {
      drafts[s.id] = v;
      // ошибку графика снимаем, как только график снова верный; у остальных — с первой правкой
      if (errs[s.id] && (s.type !== 'schedule' || !parseSchedule(v).error)) delete errs[s.id];
    }
    const SELECTS = { system: 'systems', glass: 'glass', hardware: 'hardware', color: 'colors' };
    /** Настройки-выбор (тип choice): значение → подпись. Допустимые значения сервер проверяет сам (SpacerCut::CHOICES). */
    const CHOICES = {
      static_wind_zone: [{ v: 'manual', t: 'Вручную — давление из строки выше' }, { v: 'city', t: 'По городу — район из строки «Город» (где он известен)' }, { v: '1', t: 'I район — 20 м/с (0,25 кПа)' }, { v: '2', t: 'II район — 25 м/с (0,39 кПа)' },
        { v: '3', t: 'III район — 30 м/с (0,56 кПа)' }, { v: '4', t: 'IV район — 35 м/с (0,77 кПа)' }, { v: '5', t: 'V район — 40 м/с (1,0 кПа)' }, { v: '6', t: 'VI район — 45 м/с (1,27 кПа)' }],
      static_city: [{ v: '', t: 'не выбран' }, { v: 'astana', t: 'Астана — ветровой район IV' }, { v: 'almaty', t: 'Алматы — ветровой район II' }, { v: 'shymkent', t: 'Шымкент — район не задан' }, { v: 'aktau', t: 'Актау — район не задан' }, { v: 'aktobe', t: 'Актобе — район не задан' }, { v: 'atyrau', t: 'Атырау — район не задан' }, { v: 'uralsk', t: 'Уральск — район не задан' }, { v: 'kostanay', t: 'Костанай — район не задан' }, { v: 'petropavlovsk', t: 'Петропавловск — район не задан' }, { v: 'kokshetau', t: 'Кокшетау — район не задан' }, { v: 'pavlodar', t: 'Павлодар — район не задан' }, { v: 'ekibastuz', t: 'Экибастуз — район не задан' }, { v: 'karaganda', t: 'Караганда — район не задан' }, { v: 'balkash', t: 'Балхаш — район не задан' }, { v: 'zhezkazgan', t: 'Жезказган — район не задан' }, { v: 'semey', t: 'Семей — район не задан' }, { v: 'ust-kamenogorsk', t: 'Усть-Каменогорск — район не задан' }, { v: 'taldykorgan', t: 'Талдыкорган — район не задан' }, { v: 'konaev', t: 'Конаев — район не задан' }, { v: 'taraz', t: 'Тараз — район не задан' }, { v: 'turkestan', t: 'Туркестан — район не задан' }, { v: 'kyzylorda', t: 'Кызылорда — район не задан' }],
      static_terrain: [{ v: '0', t: '0 — берег моря, открытое побережье' }, { v: '1', t: 'I — озёра, ровная местность без препятствий' }, { v: '2', t: 'II — степь, редкие отдельные препятствия' },
        { v: '3', t: 'III — посёлок, пригород, лес' }, { v: '4', t: 'IV — город: плотная застройка выше 15 м' }],
      profile_waste: [{ v: 'pct', t: 'Процентом отхода артикула' }, { v: 'cut', t: 'По раскрою: обрезки — в цену, деловые остатки — на склад' }],
      igu_build_default: [{ v: 'cut', t: 'Резка на 4 отрезка, углы — уголками' }, { v: 'bend', t: 'Гибка из одного отрезка, стык — соединителем' }],
      igu_spacer_pref: [{ v: 'plain', t: 'Без бутила (наносим сами)' }, { v: 'butyl', t: 'С бутилом (уже нанесён)' }],
      igu_cut_mode: [{ v: 'bundle', t: 'Пачками одинаковых хлыстов' }, { v: 'economy', t: 'Меньше отходов' }],
      igu_sieve_sides: [{ v: '4', t: 'Во все 4 стороны рамки' }, { v: '2', t: 'В две длинные стороны' }],
      dealer_install: [{ v: '0', t: 'Нет — только изделия' }, { v: '1', t: 'Да — может добавить монтаж' }],
      igu_purchase: [{ v: '0', t: 'Нет — стеклопакеты покупаем готовыми' }, { v: '1', t: 'Да — добавлять в список закупки' }],
    };
    const AREAS = ['textarea', 'schedule'];
    /** Подсказка пустого «числа или пусто», если «как общая» не подходит по смыслу. */
    const OPT_PH = { obj_markup_pct: 'обычная', obj_discount_pct: 'без скидки' };
    const areaRows = (v) => Math.min(8, Math.max(3, String(v || '').split('\n').length));

    watch(() => props.grp, async (grp) => {
      try {
        rows.value = (await api.adminList(`settings?grp=${grp}`)).data.filter((s) => !props.skip.includes(s.skey));
        if (grp === 'defaults') await loadLookups('systems', 'glass', 'hardware', 'colors');
      } catch (e) {
        error.value = e.message;
      }
    }, { immediate: true });

    async function save(s, value) {
      delete errs[s.id];
      if (s.type === 'number' && value !== '' && isNaN(Number(value))) {
        drafts[s.id] = value;
        errs[s.id] = 'Нужно число';
        return;
      }
      // График оплаты проверяем сразу (как сервер): неверный не отправляем, набранное остаётся в поле
      if (s.type === 'schedule') {
        const p = parseSchedule(value);
        if (p.error) { drafts[s.id] = value; errs[s.id] = p.error; return; }
      }
      try {
        const res = await api.adminUpdate('settings', s.id, { value });
        Object.assign(s, res.data);
        // Курс валюты: сколько сохранённых изделий пересчитано по новому курсу
        const rp = res.repriced;
        if (rp) notes[s.id] = rp.items ? 'Пересчитано изделий: ' + rp.items + (rp.orders ? ' (заказов: ' + rp.orders + ')' : '') + ' — сумма ' + Math.round(rp.was).toLocaleString('ru-RU') + ' → ' + Math.round(rp.now).toLocaleString('ru-RU') + ' ₸' + (rp.skipped ? '; не пересчитано: ' + rp.skipped : '') + '. Заказы с договора и под замком не менялись'
          : 'Сохранённых изделий на этот курс нет — пересчитывать нечего';
        if (drafts[s.id] === value || !(s.id in drafts)) delete drafts[s.id]; // пока сохраняли, могли набрать ещё — это не стираем
        savedId.value = s.id;
        setTimeout(() => (savedId.value = null), 800);
        emit('saved', s);
      } catch (e) {
        // Ошибка проверки (например, сумма графика не 100%) — под полем, набранное не теряется
        drafts[s.id] ??= value;
        errs[s.id] = e.errors?.value || (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);
      }
    }
    return { rows, error, errs, notes, savedId, save, fieldVal, onInput, lookups, SELECTS, CHOICES, AREAS, OPT_PH, areaRows };
  },
};
