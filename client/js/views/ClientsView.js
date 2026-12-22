import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api.js';
import { money, date } from '../format.js';
import ClientForm from '../components/ClientForm.js';

export default {
  name: 'ClientsView',
  components: { ClientForm },
  template: `
<div class="desk-bar">

<dialog ref="listFilter" class="desk-modal" aria-label="Тип клиента" @click.self="$refs.listFilter.close()">
 <div><header><b>Тип клиента</b><button type="button" aria-label="Закрыть" @click="$refs.listFilter.close()">×</button></header>
         <button v-for="k in KINDS" :key="k.k" type="button" class="desk-choice" :aria-pressed="kind === k.k" :class="{ 'is-active': kind === k.k }"
                @click="kind = k.k; $refs.listFilter.close()">{{ k.t }} <small>{{ kindCount(k.k) }}</small></button>
 </div>
</dialog>
      <button class="btn" @click="creating = !creating">+ Новый клиент</button>
<div class="desk-find">
  <input type="search" class="desk-q" v-model.trim="q" placeholder="Поиск" aria-label="Поиск клиентов">
  <button type="button" class="desk-filter" :class="{'is-on':!!(kind)}" :aria-pressed="!!(kind)" title="Фильтр" aria-label="Фильтр" aria-haspopup="dialog" @click="$refs.listFilter.showModal()">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 3H18L12 10V16L8 18V10Z"/></svg>
  </button>
  <button type="button" class="desk-clear" v-show="kind" aria-label="Сбросить фильтр" title="Сбросить фильтр" @click="kind=''">×</button>
</div>
</div>
    <section v-if="creating" class="card card--accent">
      <h2 class="card__title">Новый клиент</h2>
      <client-form @saved="(c) => $router.push('/clients/' + c.id)" @cancel="creating = false"/>
    </section>
    <section class="card desk-list">
      <p v-if="error" class="alert alert--error">{{ error }}</p>
      <p v-else-if="!list.length" class="muted empty">{{ !loaded ? 'Загрузка…' : q ? 'Никого не нашли.' : kind === 'company' ? 'Юрлиц пока нет.' : kind === 'person' ? 'Физлиц пока нет.' : 'Клиентов пока нет.' }}</p>
      <div v-else class="table-wrap">
        <!-- Клиент, реквизиты (БИН/ИИН), контактное лицо и адрес — отдельными колонками; № — порядковый в списке -->
        <table class="spec-t ord-t cl-t">
          <thead><tr><th class="c cl-t__n">№</th><th>Клиент</th><th class="c">БИН / ИИН</th><th>Контактное лицо</th><th>Адрес</th>
            <th class="c">Заказов</th><th class="c">Сумма</th><th class="c">Долг</th><th class="c">Последний заказ</th></tr></thead>
          <tbody>
            <tr v-for="(c, i) in list" :key="c.id" @click="$router.push('/clients/' + c.id)">
              <td class="c cl-t__n">{{ i + 1 }}</td>
              <td class="ord-t__cl"><b>{{ c.name }} <span v-if="c.type === 'company'" class="pill pill--xs pill--gray">юрлицо</span></b>
                <small v-if="c.email || c.source">{{ [c.email, c.source].filter(Boolean).join(' · ') }}</small></td>
              <td class="c nowrap cl-t__bin">{{ c.bin_iin || '—' }}</td>
              <!-- Контактное лицо и его телефоны (у физлица обычно только телефон) -->
              <td class="ord-t__cl cl-t__who"><b v-if="c.contact_person">{{ c.contact_person }}</b>
                <span v-if="c.phone || c.phone2" class="nowrap">{{ [c.phone, c.phone2].filter(Boolean).join(', ') }}</span><span v-if="!c.contact_person && !c.phone && !c.phone2" class="ord-none">—</span></td>
              <td class="ord-t__obj"><span :title="c.address || ''">{{ c.address || '—' }}</span></td>
              <td class="c">{{ c.orders_count }}</td>
              <td class="c ord-t__sum nowrap">{{ money(c.total) }}</td>
              <td class="c nowrap"><span v-if="c.debt > 0" class="ord-debt">{{ money(c.debt) }}</span><span v-else class="ord-none">—</span></td>
              <td class="c ord-t__date">{{ c.last_order_at ? date(c.last_order_at) : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  setup() {
    const clients = ref([]);
    const q = ref('');
    const error = ref('');
    const creating = ref(false);
    const loaded = ref(false);
    // Ответ на старую строку поиска (пришёл позже нового) не показываем — сверяем номер запроса
    let seq = 0;
    const load = async () => {
      const my = ++seq;
      try {
        const list = (await api.clients({ q: q.value })).data;
        if (my !== seq) return;
        clients.value = list;
        error.value = '';
      } catch (e) {
        if (my === seq) error.value = e.message;
      } finally {
        if (my === seq) loaded.value = true;
      }
    };
    let t = null;
    watch(q, () => { clearTimeout(t); t = setTimeout(load, 250); });
    onMounted(load);
    onUnmounted(() => { clearTimeout(t); seq++; });
    /** Все / физлица / юрлица — выбор помнится в браузере. */
    const KINDS = [{ k: '', t: 'Все' }, { k: 'person', t: 'Физлица' }, { k: 'company', t: 'Юрлица' }];
    const kind = ref(KINDS.some((k) => k.k === localStorage.getItem('cl.kind')) ? localStorage.getItem('cl.kind') : '');
    watch(kind, (v) => localStorage.setItem('cl.kind', v));
    const isCompany = (c) => c.type === 'company';
    const kindCount = (k) => (k ? clients.value.filter((c) => isCompany(c) === (k === 'company')).length : clients.value.length);
    const list = computed(() => (kind.value ? clients.value.filter((c) => isCompany(c) === (kind.value === 'company')) : clients.value));
    return { clients, list, KINDS, kind, kindCount, q, error, creating, loaded, money, date };
  },
};
