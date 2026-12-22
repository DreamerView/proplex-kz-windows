/**
 * Карта раскроя стекла текущего расчёта — свёрнутым блоком внизу вкладки «Заполнения».
 * Стёкла — из стеклопакетов изделия (каждое стекло формулы «4-10-4-10-4» — своим видом), на все штуки изделия.
 * Формат листа: «авто» — шаблоны справочника (для этого стекла, иначе общие), один из шаблонов или свой Ш×В.
 * Параметры (кромка, зазор, деловой остаток, вычет) — из настроек раскроя стекла. Считается только открытым.
 */
import { ref, reactive, computed, watch } from 'vue';
import { api } from '../api.js';
import { cutGlass, groupSheets } from '../glassCut.js';
import GlassSheet from './GlassSheet.js';
import { markColors, groupShown } from '../markColors.js';

const LS = 'ctor.gcut.fmt';
/** Стёкла формулы, как на сервере (GlassSpec::panes): чётные части — стекла, нечётные — рамки. */
export function panes(formula) {
  return String(formula || '').trim().split('-').filter((t, i) => i % 2 === 0).map((t0) => {
    const t = t0.trim().replace(/^[МMмm]1\s*(?=\d)/u, '').trim();
    const code = t.replace(/\s+/g, '').replace(/,/g, '.').toLowerCase();
    if (!code) return null;
    const m = code.match(/(\d+(?:\.\d+)*)/);
    const nums = (m ? m[1] : '0').split('.').map(Number);
    const triplex = nums.length === 3;
    return { code, label: t, mm: triplex ? nums[0] + nums[1] : +(m ? m[1] : 0), triplex,
      pattern: /узор|рифл|кризет|шинш|флора|дельт|маруш/.test(code), tempered: code.includes('зак') };
  }).filter(Boolean);
}
/**
 * Закалка по опциям стеклопакета — как в раскрое заказов (GlassCutController::temper): 'all' — все стёкла пакета,
 * 'one' — одно, null — нет. Опция приходит кодом (tempered / tempered2) или названием.
 */
export function temperOf(opts) {
  let one = false;
  for (const x of opts || []) {
    const o = String(x).trim().toLowerCase();
    if (o === 'tempered2' || (/закал|калён|кален/u.test(o) && /всех|оба|обоих|двух/u.test(o))) return 'all';
    if (o.startsWith('tempered') || /закал|калён|кален/u.test(o)) one = true;
  }
  return one ? 'one' : null;
}
const normCode = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
const keep = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* приватный режим */ } };
const loadSaved = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null') || {}; } catch { return {}; } };

export default {
  name: 'GlassCutMini',
  components: { GlassSheet },
  props: {
    cells: { type: Array, default: () => [] },
    /** Сколько изделий — стёкла умножаются. */
    qty: { type: Number, default: 1 },
  },
  template: `
    <details class="fold gcm" :open="open" @toggle="open = $event.target.open">
      <summary><span>Карта раскроя стекла</span><small class="muted">{{ summary }}</small></summary>
      <p v-if="open && loading" role="status" class="qc-progress">Загружаем форматы и параметры раскроя…</p>
      <div v-else-if="open" class="gcm__body">
        <div class="gcm__bar">
          <label class="gcm__f"><span>Формат листа</span>
            <select v-model="fmt.key">
              <option value="auto">авто — по справочнику форматов</option>
              <option v-for="f in templates" :key="f.key" :value="f.key">{{ f.w }}×{{ f.h }} · {{ f.name }}{{ f.glass ? ' (' + f.glass + ')' : '' }}</option>
              <option value="own">свой формат…</option>
            </select></label>
          <span v-if="fmt.key === 'own'" class="ig gcm__own"><input type="number" min="300" step="10" v-model.number="fmt.w" placeholder="ширина"><i>×</i><input type="number" min="300" step="10" v-model.number="fmt.h" placeholder="высота"><i>мм</i></span>
          <label class="check check--sm" title="Поворачивать стёкла на листе (у узорчатого — нельзя: узор в одну сторону)"><input type="checkbox" v-model="fmt.rotate"> поворачивать</label>
          <small class="muted">кромка {{ o.trim }} · зазор {{ o.gap }} · деловой от {{ o.remnant_min }} мм{{ o.deduct ? ' · стекло меньше пакета на ' + o.deduct : '' }}</small>
        </div>
        <p v-if="!groups.length" class="muted small">Стеклопакетов в изделии нет (сэндвич-панели не раскраиваются).</p>
        <p v-else-if="!formatsOk" class="muted small">Нет форматов листа — выберите «свой формат» и впишите размер.</p>
        <section v-for="g in cut" :key="g.code" class="gcm__g">
          <h5 class="gcm__h"><b>Стекло {{ g.label }}</b>
            <small>{{ g.n }} шт · {{ g.res.totals.sheets }} {{ g.res.totals.sheets === 1 ? 'лист' : 'лист.' }}
              <template v-for="f in g.res.totals.byFormat" :key="f.w + 'x' + f.h"> · {{ f.w }}×{{ f.h }}{{ g.res.totals.byFormat.length > 1 ? ' ×' + f.count : '' }}</template>
              · в дело {{ g.res.totals.usedPct }}% · деловой {{ g.res.totals.usefulPct }}% · отход {{ g.res.totals.wastePct }}%</small></h5>
          <p v-if="g.res.oversize.length" class="gcm__warn">Не помещаются на лист: {{ g.res.oversize.map((p) => p.w + '×' + p.h).join(', ') }}</p>
          <p v-if="g.pattern || g.zak" class="muted small">{{ g.pattern ? 'Узорчатое — без поворота. ' : '' }}<template v-if="g.zak">Закалка{{ g.tempered ? '' : ' (' + g.zak + ' шт)' }}: на карте — красная рамка и «ЗАК»; режется до закалки, после закалки не режется.<template v-if="g.zakOne"> «Закалка одного стекла» — {{ o.temper_one || 'внутреннее' }} стекло пакета.</template></template></p>
          <div class="gcm__maps"> 
            <figure v-for="(s, k) in g.grouped" :key="k" class="gcm__map">
              <div class="qc-zoom" role="group" :aria-label="'Масштаб листа '+s.nums.join(', ')">
                <button type="button" aria-label="Уменьшить" :disabled="scale(g,k)<=1" @click="magnify(g,k,-1)">−</button>
                <output>{{Math.round(scale(g,k)*100)}}%</output>
                <button type="button" aria-label="Увеличить" :disabled="scale(g,k)>=4" @click="magnify(g,k,1)">+</button>
                <button type="button" @click="magnify(g,k,0)">Вписать</button>
              </div>
              <div class="qc-sheet" tabindex="0" :aria-label="'Карта листа '+s.nums.join(', ')" @wheel.ctrl.prevent="magnify(g,k,$event.deltaY<0?1:-1)">
                <div :style="{width:scale(g,k)*100+'%',height:scale(g,k)*100+'%'}">
                  <glass-sheet :sheet="s.sheet" :color="color" :shown="groupShown(s.marks)"/>
                </div>
              </div>
              <figcaption>Лист {{ s.nums.join(', ') }}{{ s.count > 1 ? ' (×' + s.count + ')' : '' }} · {{ s.sheet.w }}×{{ s.sheet.h }} · {{ s.sheet.placed.length }} ст.</figcaption>
            </figure>
          </div>
        </section>
        <p v-if="err" class="muted small">{{ err }}</p>
      </div>
    </details>`,
  setup(props) {
    const open = ref(true),loading=ref(true),zoom=ref({});
    const scale=(g,k)=>zoom.value[g.code+':'+k]||1;
    function magnify(g,k,dir){
      zoom.value[g.code+':'+k]=dir ? Math.min(4,Math.max(1,scale(g,k)+dir*0.25)) : 1;
    }
    watch(()=>[fmt.key,fmt.w,fmt.h,fmt.rotate,props.cells,props.qty],()=>{zoom.value={};});
    const saved = loadSaved();
    const fmt = reactive({ key: saved.key || 'auto', w: saved.w || null, h: saved.h || null, rotate: saved.rotate !== false });
    watch(fmt, (v) => keep({ ...v }), { deep: true });
    const templates = ref([]);
    const o = reactive({ trim: 10, gap: 0, remnant_min: 300, deduct: 0, temper_one: 'внутреннее' });
    const err = ref('');
    async function loadFormats(){
      const [formats,options]=await Promise.allSettled([api.adminList('glass_sheets'),api.glassCutOptions()]);
      try {
        templates.value=formats.value.data.filter(t=>+t.active && +t.w>0 && +t.h>0)
          .map(t=>({key:'t'+t.id,name:t.name,w:+t.w,h:+t.h,glass:t.glass||''}));
      } catch { err.value='Справочник недоступен. Введите свой формат.'; }
      if(options.status==='fulfilled')Object.assign(o,options.value?.data?.options||{});
      else err.value+=' Параметры не загружены. Применены стандартные значения.';
      loading.value=false;
    }
    loadFormats();
    // стёкла изделия по видам стекла
    const groups = computed(() => {
      const by = new Map();
      for (const cell of props.cells || []) {
        const where = cell.sash ? (String(cell.type || '').startsWith('door') ? 'Д' : 'С') + cell.sash.n : 'глух.';
        (cell.parts || []).forEach((part, pi) => {
          const g = part.glass;
          if (!g || g.kind === 'panel') return;
          const list = panes(g.formula);
          const w = Math.round(+g.w - 2 * (+o.deduct || 0)), h = Math.round(+g.h - 2 * (+o.deduct || 0));
          if (!(w > 0 && h > 0)) return;
          // Закалка опцией стеклопакета: всех стёкол или одного (наружного / внутреннего — по настройке раскроя стекла);
          // если в формуле уже есть закалённое стекло — «одно» и есть оно
          const temper = temperOf(g.opts), n = list.length;
          const oneAt = temper === 'one' && !list.some((p) => p.tempered) ? (/^нар|^out/i.test(String(o.temper_one || '')) ? 0 : n - 1) : -1;
          list.forEach((p, k) => {
            if (!by.has(p.code)) by.set(p.code, { ...p, pieces: [], zak: 0, zakOne: false });
            const pos = n === 1 ? '' : k === 0 ? ' · наружное' : k === n - 1 ? ' · внутреннее' : ' · среднее';
            const t = p.tempered || temper === 'all' ? 'all' : k === oneAt ? 'one' : null;
            const grp = by.get(p.code);
            for (let q = 1; q <= Math.max(1, props.qty); q++) {
              grp.pieces.push({ w, h, mark: where, label: where + ((cell.parts || []).length > 1 ? '.' + (pi + 1) : '') + ' · ' + g.formula + pos, temper: t });
              if (t) grp.zak++;
            }
            if (t === 'one') grp.zakOne = true;
          });
        });
      }
      return [...by.values()].sort((a, b) => a.mm - b.mm || a.code.localeCompare(b.code));
    });
    const toks = (t) => String(t.glass || '').split(/[,;]+/).map(normCode).filter(Boolean);
    const tplFor = (t, g) => toks(t).some((x) => x === g.code || (!g.triplex && /^\d+(\.\d+)?$/.test(x) && +x === +g.mm));
    const formatsOf = (g) => {
      if (fmt.key === 'own') return +fmt.w >= 300 && +fmt.h >= 300 ? [{ name: 'свой', w: +fmt.w, h: +fmt.h }] : [];
      if (fmt.key !== 'auto') return templates.value.filter((t) => t.key === fmt.key);
      const fit = templates.value.filter((t) => tplFor(t, g));
      return fit.length ? fit : templates.value.filter((t) => !toks(t).length);
    };
    const formatsOk = computed(() => groups.value.some((g) => formatsOf(g).length));
    const cut = computed(() => {
      if (!open.value || loading.value) return [];
      return groups.value.map((g) => {
        const fms = formatsOf(g);
        if (!fms.length) return null;
        const res = cutGlass(g.pieces, fms, { trim: +o.trim, gap: +o.gap, remnantMin: +o.remnant_min, rotate: fmt.rotate && !g.pattern, effort: 1 });
        return { ...g, n: g.pieces.length, res, grouped: groupSheets(res.sheets) };
      }).filter(Boolean);
    });
    const color = computed(() => markColors((props.cells || []).map((c) => (c.sash ? (String(c.type || '').startsWith('door') ? 'Д' : 'С') + c.sash.n : 'глух.'))));
    const summary = computed(() => {
      const n = groups.value.reduce((a, g) => a + g.pieces.length, 0);
      if (!n) return '';
      if (!open.value) return n + ' стёкол · нажмите, чтобы показать';
      if(loading.value)return 'Загрузка…';
      if(!formatsOk.value)return n+' стёкол · выберите формат';
      const sheets = cut.value.reduce((a, g) => a + g.res.totals.sheets, 0);
      const zak = groups.value.reduce((a, g) => a + g.zak, 0);
      return n + ' стёкол · ' + sheets + ' лист.' + (zak ? ' · закалка ' + zak + ' шт' : '');
    });
    return { open, loading,scale,magnify,fmt, templates, o, err, groups, cut, formatsOk, color: (m) => color.value(m), summary, groupShown };
  },
};
