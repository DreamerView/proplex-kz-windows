import { can } from '../auth.js';

export const RulesTABS = {
  geometry: { title: 'Геометрия', icon: '📐' },
  joints: { title: 'Стыковки', icon: '🔗' },
  glass: { title: 'Стеклопакеты', icon: '▦' },
  opening: { title: 'Проём', icon: '⬚' },
  limits: { title: 'Размеры створок', icon: '⛶' },
  beads: { title: 'Штапики и прилегания', icon: '▭' },
  glazing: { title: 'Прилегания', icon: '🧩' },
  kit: { title: 'Комплектация', icon: '📦' },
  fasteners: { title: 'Крепёж (саморезы)', icon: '🔩' },
  labor: { title: 'Работы и монтаж', icon: '🛠' },
  stages: { title: 'Этапы производства', icon: '⚒' },
  calc: { title: 'Параметры расчёта', icon: '∑' },
  defaults: { title: 'По умолчанию', icon: '★' },
};

export const RulesTAB_GROUPS = [
  { t: 'Размеры и проёмы', k: ['geometry', 'opening', 'limits'] },
  { t: 'Остекление', k: ['glass', 'beads'] },
  { t: 'Сборка и производство', k: ['joints', 'kit', 'fasteners', 'stages'] },
  { t: 'Расчёт и заказ', k: ['calc', 'labor', 'defaults'] },
];

export const CatalogTABS = {
  prices: { title: 'Единый прайс', lead: 'Цены закупки в валюте справочника. Выберите папку или найдите товар сразу во всех разделах.' },
  systems: { title: 'Профильные системы', lead: 'Бренды и системы профиля: глубина, камеры, размеры профилей, теплозащита. Начните отсюда.' },
  articles: { title: 'Номенклатура и цены', lead: 'Профиль, штапики, уплотнители, комплектующие — цена за единицу, отход, кратность.' },
  reinf: { title: 'Армирование', lead: 'Стальные вкладыши: какое сечение к какому профилю подходит и что стоит в системе.' },
  addons: { title: 'Доборы и соединители', lead: 'Подставочные, расширители, пилястры, соединители блоков — по видам, с сечением.' },
  colors: { title: 'Цвета и ламинация', lead: 'Плёнки и профиль в массе: палитра, цена ламинации одной стороны за метр.' },
  coatings: { title: 'Покрытия алюминия', lead: 'Окраска по RAL, муар, анодирование, декор: как считается покраска и цена.' },
  acc_colors: { title: 'Цвета комплектующих', lead: 'Ручки, накладки, уплотнитель, подоконник, отлив, сетка — базовый цвет и доплаты.' },
  glass: { title: 'Заполнения', lead: 'Стеклопакеты, стекло и панели: группа → вид → толщины. Опции стекла — ниже.' },
  hw_kits: { title: 'Фурнитура алюминия', lead: 'Комплекты на створку по виду открывания и дверные позиции: петли, ручки, замки, цилиндры, доводчики.' },
  hardware: { title: 'Фурнитура', lead: 'Каталоги товаров, наборы, опции створки и состав из Excel.' },
  sills: { title: 'Подоконники, отливы, откосы', lead: 'Что ставится вокруг окна при монтаже — с разрезом узла и ценой за м² или метр.' },
  mosquito: { title: 'Москитные сетки', lead: 'Системы рамок, полотна и комплектующие сетки.' },
  mount: { title: 'Монтаж', lead: 'Тип стены, монтажный шов, крепёж и услуги: доставка, кран, манипулятор, демонтаж.' },
  suppliers: { title: 'Поставщики', lead: 'Кому уходят заказы на материалы.' },
};
export const CatalogTAB_GROUPS = [
  { t: 'Прайс', k: ['prices'] },
  { t: 'Профиль', k: ['systems', 'articles', 'reinf', 'addons'] },
  { t: 'Цвет', k: ['colors', 'acc_colors', 'coatings'] },
  { t: 'Стекло и фурнитура', k: ['glass', 'hardware', 'hw_kits'] },
  { t: 'Монтаж и прочее', k: ['mount', 'sills', 'mosquito', 'suppliers'] },
];

const sections = {
  catalog: { label: 'Материалы и цены', groups: CatalogTAB_GROUPS, tabs: CatalogTABS },
  rules: { label: 'Правила конструктора', groups: RulesTAB_GROUPS, tabs: RulesTABS },
};
const hints = {
  articles: 'артикул прайс стоимость цена за кг хлыст профиль',
  reinf: 'сталь металл усилитель пвх', addons: 'соединитель расширитель',
  coatings: 'ral рал покраска алюминий', hw_kits: 'алюминий петли замки доводчики',
  limits: 'габариты минимум максимум ширина высота ограничения штульп',
  calc: 'наценка себестоимость процент цены курс пропил раскрой',
  joints: 'угол стык соединение импост', geometry: 'зазоры вычеты размеры',
};
const norm = (s) => s.toLowerCase().replaceAll('ё', 'е');

export default {
  props: ['root', 'current', 'tabs', 'groups', 'icons'],
  data: () => ({ open: false, search: '' }),
  computed: {
    matches() {
      const words = norm(this.search.trim()).split(/\s+/);
      const result = [];
      for (const root of [this.root, this.root === 'rules' ? 'catalog' : 'rules']) {
        if (root !== this.root && (!this.search.trim() || !can(root))) continue;
        const { label, groups, tabs } = sections[root];
        for (const g of groups) {
          const keys = g.k.filter(k => {
            const tab = tabs[k];
            const line = norm([g.t, tab.title, tab.lead, hints[k]].join(' '));
            return words.every(w => line.includes(w));
          });
          if (keys.length) result.push({ root, title: this.search.trim() ? label + ' · ' + g.t : g.t, keys, tabs });
        }
      }
      return result;
    },
  },
  methods: {
    reset() { this.open = false; this.search = ''; },
    escape() { if (this.search) this.search = ''; else this.reset(); },
  },
  watch: { current: 'reset' },
  template: `
    <nav class="card rules-nav settings-nav" :class="{'ab-rules':root==='rules'}" aria-label="Навигация по настройкам" @keydown.esc.stop="escape">
      <button class="settings-toggle" type="button" @click="open = !open" :aria-expanded="open">
        {{ tabs[current].title }} <span>{{ open ? 'Свернуть ↑' : 'Разделы ↓' }}</span>
      </button>
      <div class="settings-menu" :class="{ 'is-open': open }">
        <input type="search" v-model="search" placeholder="Найти настройку" aria-label="Поиск по разделам настроек">
        <span v-if="!matches.length" role="status">Раздел не найден. <button class="link-btn" @click="search = ''" type="button">Сбросить</button></span>
        <div v-for="g in matches" :key="g.root + g.title" class="rules-nav__grp">
          <span class="rules-nav__t">{{ g.title }}</span>
          <router-link v-for="key in g.keys" :key="key" :to="'/' + g.root + '/' + key" @click="reset"
            class="rules-nav__a" :class="{ 'is-active': g.root === root && key === current }">
            <span v-if="icons && g.root === root" class="rules-nav__i cat-ico" v-html="icons[key]"></span>
            <span v-else-if="root!=='rules'" class="rules-nav__i">{{ g.tabs[key].icon || '›' }}</span>{{ g.tabs[key].title }}
          </router-link>
        </div>
      </div>
    </nav>`,
};
