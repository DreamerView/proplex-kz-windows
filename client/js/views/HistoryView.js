import { ref, computed, onMounted, watch } from 'vue';
import { api } from '../api.js';
import { can } from '../auth.js';

const ACTIONS = { create: 'добавлено', update: 'изменено', delete: 'удалено', undo: 'отмена', status: 'статус', auto: 'автоматически', freeze: 'фиксация',
  unfreeze: 'фиксация снята', refreeze: 'спецификация обновлена', lock: 'замок', unlock: 'замок снят', login: 'вход', migrate: 'обновление базы', backup: 'копия', import: 'загрузка прайса', send: 'отправлено клиенту', dealer_send: 'отправлено дилером', print: 'печать' };
const UNDOABLE = ['create', 'update', 'delete', 'import'];
const FIELDS = {"price":"цена","name":"наименование","sku":"артикул","unit":"ед.","lam_price":"ламинация ₸/м","price_per_m":"цена плёнки","lam_pct":"надбавка плёнки","mass":"в массе","mass_pct":"доплата за массу","active":"вкл","conn_kind":"вид","addon_size":"добавка к габариту","role":"роль","value":"значение","qty":"кол-во","screws":"саморезы","screw_id":"саморез","locks":"цапфы","grp":"группа","slot":"узел","dims":"размеры","whip_len":"хлыст","waste_pct":"отход","supplier_id":"поставщик","system_id":"система","price_m2":"цена м²","thickness":"толщина","formula":"формула","fit_ok":"подтверждение металла","fit_profiles":"профили","is_default":"по умолчанию","sort":"порядок","note":"примечание","code":"код","hex":"цвет","category":"категория","pack_qty":"упаковка","article_id":"товар","w_from":"шир. от","w_to":"шир. до","h_from":"выс. от","h_to":"выс. до","place":"где ставится","per":"считать","currency":"валюта","brand":"бренд","kind":"вид","status":"статус","discount_pct":"скидка","spacer_w":"ширина рамки","spacer_kind":"вид рамки","spacer_butyl":"с бутилом","spacer_build":"сборка рамки","igu_own":"своя сборка"};
const CATALOG_SKIP = ['orders', 'payments', 'documents', 'calculations', 'jobs', 'users', 'clients', 'order_costs', 'system',
  'staff', 'attendance', 'purchase_orders', 'stock', 'remnants', 'shop_terminals', 'ctl_copies'];

/** История изменений: кто, когда, что; отмена правки справочника. */
export default {
  name: 'HistoryView',
  template: `
    <div class="card hist-page">
      <div class="card__head"><h2 class="card__title">История изменений</h2>
        <div class="seg seg--xs">
          <button type="button" :class="{ 'is-active': mode === 'catalog' }" @click="mode = 'catalog'">Справочники и цены</button>
          <button type="button" :class="{ 'is-active': mode === 'all' }" @click="mode = 'all'">Всё</button>
        </div></div>
      <p class="muted small">Каждая правка материалов, цен, фурнитуры, настроек; статусы, оплаты, документы, вход сотрудников. Правку справочника можно отменить — вернутся прежние значения.</p>
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <table class="table table--dense hist-table">
        <thead><tr><th>Когда</th><th>Кто</th><th>Что</th><th>Подробно</th><th></th></tr></thead>
        <tbody>
          <tr v-for="e in rows" :key="e.id" :class="{ 'is-off': e.undone == 1 }">
            <td class="small nowrap">{{ e.created_at.slice(0, 16).replace('T', ' ') }}</td>
            <td class="small">{{ e.user_name || 'программа' }}</td>
            <td><span class="pill" :class="'pill--' + tone(e.action)">{{ ACTIONS[e.action] || e.action }}</span> {{ e.summary }}
              <router-link v-if="e.order_id && e.entity !== 'orders' || (e.entity === 'orders' && e.action !== 'delete' && e.order_id)" :to="'/orders/' + e.order_id" class="small">заказ →</router-link></td>
            <td class="small muted">{{ details(e) }}</td>
            <td><button v-if="canUndo(e)" class="btn btn--ghost btn--xs" @click="undo(e)" title="Вернуть как было">↶ Отменить</button>
              <span v-else-if="e.undone == 1" class="muted small">отменено</span></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="muted">Пока пусто.</p>
    </div>
  `,
  setup() {
    const mode = ref('catalog');
    const rows = ref([]);
    const error = ref('');
    const msg = ref('');
    const load = async () => {
      error.value = '';
      try { rows.value = (await api.audit(mode.value === 'catalog' ? { catalog: 1, limit: 300 } : { limit: 300 })).data; } catch (e) { error.value = e.message; }
    };
    onMounted(load);
    watch(mode, load);
    const tone = (a) => ({ create: 'green', update: 'blue', delete: 'red', undo: 'amber', status: 'blue', auto: 'blue', freeze: 'amber', lock: 'amber' }[a] || 'gray');
    const fmt = (v) => (v === null || v === undefined || v === '' ? '—' : String(v).length > 40 ? String(v).slice(0, 40) + '…' : String(v));
    const details = (e) => {
      if (!e.changes || e.action === 'delete' || e.action === 'refreeze') return '';
      if (e.action === 'import') return Object.values(e.changes).reduce((n, t) => n + Object.keys(t).length, 0) + ' поз.';
      return Object.entries(e.changes).map(([k, v]) => (Array.isArray(v) ? `${FIELDS[k] || k}: ${fmt(v[0])} → ${fmt(v[1])}` : '')).filter(Boolean).join('; ');
    };
    const canUndo = (e) => e.undone != 1 && UNDOABLE.includes(e.action) && !CATALOG_SKIP.includes(e.entity) && can('catalog', 'rules', 'company');
    async function undo(e) {
      if (!confirm(`Отменить: ${e.summary}?`)) return;
      msg.value = '';
      try { await api.undo(e.id); msg.value = 'Отменено: ' + e.summary; await load(); } catch (x) { error.value = x.message; }
    }
    return { mode, rows, error, msg, ACTIONS, tone, details, canUndo, undo };
  },
};
