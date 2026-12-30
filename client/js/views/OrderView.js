import Raskon67 from '../components/Raskon67.js';
import { auth as draftAuth } from '../auth.js';
import { draftScope } from '../draftScope.js';
import { ref, reactive, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api.js';
import {issueSettings} from '../issueSettings.js';
import { can } from '../auth.js';
import { money, num, date, today, shortNo, STATUS_TONE, matTag } from '../format.js';
import WindowDrawing from '../components/WindowDrawing.js';
import ClientPicker from '../components/ClientPicker.js';
import OrderDocuments from '../components/OrderDocuments.js';
import OrderCosts from '../components/OrderCosts.js';
import ObjectProgress from '../components/ObjectProgress.js';
import StageBar from '../components/StageBar.js';
import KitPicker, { qtyText } from '../components/KitPicker.js';
import Ico, { closeDd, dismissDd, lockTitle } from '../components/Ico.js';
import { parseSchedule, scheduleAmounts, pctText } from '../objectTerms.js';
import { val } from '../val.js';

/** Задание в цех: «Ц-2026-0003» → «Ц-0003»; состояние — для подсказки. */
const jobNo = (j) => String(j.number || '№ ' + j.id).replace(/^(\D+)-\d{4}-/, '$1-');
const JOB_ST = { new: 'новое', in_work: 'в работе', done: 'выполнено' };

/**
 * Страница заказа — «лист заказа»: каждый факт показан один раз.
 * Шапка: номер, переходы, следующий шаг; шкала этапов со статусом; паспорт (клиент, связь, адрес, замер, монтаж, ответственный, заметка).
 * Слева — изделия, ход объекта (свёрнут), доп. расходы, история; справа — деньги и документы.
 */
export default {
  name: 'OrderView',
  directives: { val },
  components: { Raskon67, WindowDrawing, ClientPicker, OrderDocuments, OrderCosts, ObjectProgress, StageBar, Ico, KitPicker },
  template: `
    <p v-if="error && !o" class="alert alert--error">{{ error }}</p>
    <div v-if="!o" class="muted">{{ error ? '' : 'Загрузка…' }}</div>
    <div v-else class="ov">
      <header class="ov-head ov-sheet">
        <div class="ov-top">
          <router-link :to="isWork ? '/orders' : '/orders?tab=drafts'" class="ov-ib ov-back" title="К списку заказов"><ico n="back"/></router-link>
          <h2 class="ov-title" :title="o.number">{{ String(o.number).startsWith('Ч-') ? 'Черновик · ' + o.number.slice(-4).toUpperCase() : 'Заказ ' + shortNo(o.number) }}</h2>
          <span class="ov-faint">от {{ date(o.created_at) }}</span>
          <!-- Замок заказа: закрыт — состав и цены не меняются (сервер не даст), снять может тот, кто ведёт заказы -->
          <button v-if="canLock" type="button" class="olock-btn" :class="{ 'is-on': locked }" aria-label="Замок заказа" :aria-pressed="locked ? 'true' : 'false'" :disabled="locking"
                  :title="locked ? lockTitle(o) + ' — нажмите, чтобы снять замок' : 'Закрыть замком: состав, цены и скидка не будут меняться'" @click="toggleLock">
            <ico :n="locked ? 'lockf' : 'unlock'"/><span v-if="locked">замок</span></button>
          <span v-else-if="locked" class="olock-btn is-on is-static" role="img" :title="lockTitle(o)" :aria-label="lockTitle(o)"><ico n="lockf"/><span>замок</span></span>
          <span v-if="+o.is_object" class="ov-tag" title="Объектовый заказ: учёт изготовления, отгрузок, монтажа и приёмки по каждому изделию">объект</span>
          <label v-if="!orderStages.length" class="ov-status" title="Сменить статус">
            <i class="dot" :class="'dot--' + tone[o.status]"></i><span>{{ statuses[o.status] || o.status }}</span><ico n="chev"/>
            <select :value="o.status" :disabled="!canEdit" @change="setStatus">
              <option v-for="(label, key) in statuses" :key="key" :value="key">{{ label }}</option></select></label>
          <!-- Черновик → действующий заказ: получает номер и переходит в «Рабочие» -->
          <button v-if="canEdit && !isWork && o.status !== 'lost'" type="button" class="btn btn--ghost btn--sm ov-towork"
                  title="Перевести в рабочие: заказ получит номер и перейдёт из черновиков в список рабочих заказов" @click="patch({ to_work: true })">В рабочие →</button>
          <span class="ov-sp"></span>
          <nav v-if="o.items.length" class="ov-tools" aria-label="Работа с заказом">
            <router-link :to="'/orders/' + o.id + '/kp'" title="Коммерческое предложение">КП</router-link>
            <a v-if="dwgItems.length" href="#" title="Чертёж изделий заказа на печать — без цен: размеры, деления, масса" @click.prevent="openDrawing()">Чертёж</a>
            <router-link :to="'/orders/' + o.id + '/materials'" target="_blank" title="Спецификация материалов заказа на печать: профиль целыми хлыстами по раскрою, масса, цены — к оплате и получению со склада">Спецификация</router-link>
            <!-- Заказ уже в цехе: раскрой, стекло и документы — в задании -->
            <router-link v-for="j in o.jobs || []" :key="'j' + j.id" :to="'/jobs/' + j.id"
                         :title="'Задание в цех ' + j.number + (JOB_ST[j.status] ? ' — ' + JOB_ST[j.status] : '') + ': состав, раскрой, стекло, документы и доска этапов'">Задание {{ jobNo(j) }}</router-link>
            <template v-if="!o.jobs?.length">
              <router-link :to="'/jobs?new=1&orders=' + o.id" title="Задание в цех: состав, раскрой профиля и стекла, документы">В цех</router-link>
            </template>
            <router-link :to="'/purchase?orders=' + o.id" title="Заказ материалов поставщикам">Поставщикам</router-link>
          </nav>
          <button v-if="next" type="button" class="btn btn--sm ov-next" :title="next.hint" @click="next.go()">{{ next.label }}<ico n="arrow"/></button>
          <details class="ov-dd ov-dd--end">
            <summary class="ov-ib" title="Ещё"><ico n="more"/></summary>
            <div class="ov-menu">
              <label class="ov-menu__check"><input type="checkbox" :checked="+o.is_object" :disabled="!canEdit" @change="closeDd($event); setObject($event.target.checked)">
                <span>Объектовый заказ<small>свои условия в КП (этапы, график оплаты, гарантии, риски); наценка объектов — новым изделиям, скидка объектов — пока нет договора и оплат; учёт изготовления, отгрузок, монтажа и приёмки</small></span></label>
              <template v-if="canEdit"><hr>
              <button type="button" :disabled="copying" @click="closeDd($event); copyOrder()"><ico n="copy"/>Создать копию<small>новый номер, те же изделия и цены; оплаты и документы не копируются</small></button></template>
              <template v-if="mayDelete"><hr>
              <button type="button" class="is-danger" :disabled="locked" @click="closeDd($event); removeOrder()"><ico n="trash"/>Удалить заказ<small v-if="locked">сначала снимите замок</small></button></template>
            </div>
          </details>
        </div>

        <!-- Этапы: где заказ сейчас; на текущем шаге — статус (выбор); щелчок по другому шагу — перевести на него -->
        <stage-bar v-if="orderStages.length" class="ov-rail" :stages="orderStages" :status="o.status" :label="statuses[o.status]" :editable="canEdit"
                   @pick="(st) => st !== o.status && confirm('Перевести заказ на этап «' + (statuses[st] || st) + '»?') && patch({ status: st })">
          <template #cur>
            <label class="ov-status" title="Сменить статус">
              <i class="dot" :class="'dot--' + tone[o.status]"></i><span>{{ statuses[o.status] || o.status }}</span><ico n="chev"/>
              <select :value="o.status" :disabled="!canEdit" @change="setStatus">
                <optgroup v-for="g in orderStages" :key="g.k" :label="g.t">
                  <option v-for="s in g.statuses" :key="s" :value="s">{{ statuses[s] || s }}</option></optgroup>
              </select></label>
          </template>
        </stage-bar>

        <!-- Паспорт: что видно — то и правится -->
        <div class="ov-pass ov-pass--compact">
          <div class="ov-cell ov-cell--client" :class="{ 'is-needed': !o.client }">
            <span class="ov-k">Клиент</span>
            <div v-if="o.client" class="ov-v ov-client">
              
              <router-link :to="'/clients/' + o.client.id" class="ov-ellip" :title="o.client.name">{{ o.client.name }}</router-link>
              <button v-if="canTerms" type="button" class="ov-ib ov-ib--xs" :class="{ 'is-on': pickClient }" title="Сменить клиента" @click="pickClient = !pickClient"><ico n="chev"/></button>
            </div>
            <button v-else type="button" class="ov-v ov-set" :disabled="!canTerms" @click="pickClient = !pickClient">выбрать клиента</button>
            <small v-if="clientSub" class="ov-sub ov-ellip" :title="clientSub">{{ clientSub }}</small>
            <div v-if="pickClient" class="ov-pop"><client-picker @pick="setClient" @cancel="pickClient = false"/></div>
          </div>
          <div class="ov-cell">
            <span class="ov-k">Связь</span>
            <template v-if="o.client?.phone || o.client?.email">
              <a v-if="o.client.phone" class="ov-v" :href="'tel:' + o.client.phone">{{ o.client.phone }}</a>
              <a v-else class="ov-v ov-ellip" :href="'mailto:' + o.client.email" :title="o.client.email">{{ o.client.email }}</a>
              <small class="ov-sub ov-links">
                <a v-if="o.client.phone" :href="'https://wa.me/' + digits(o.client.phone)" target="_blank" rel="noopener">WhatsApp</a>
                <a v-if="o.client.phone && o.client.email" :href="'mailto:' + o.client.email" :title="o.client.email">e-mail</a>
              </small>
            </template>
            <span v-else class="ov-v ov-none">нет <router-link v-if="o.client" :to="'/clients/' + o.client.id">дополнить</router-link></span>
          </div>
          <label class="ov-cell ov-cell--addr"><span class="ov-k">Адрес объекта</span>
            <input class="ov-in" v-val="o.object_address" placeholder="указать адрес" :title="o.object_address || ''" :disabled="!canTerms" @change="patch({ object_address: $event.target.value })"></label>
          <div v-for="d in DATES" :key="d.k" class="ov-cell ov-cell--date" :class="{ 'is-needed': d.k === 'install_date' && o.status === 'ready' && !o.install_date }">
            <span class="ov-k">{{ d.t }}</span>
            <input v-if="o[d.k] || dateEdit === d.k" :ref="(el) => (dateEls[d.k] = el)" class="ov-in" type="date" :value="o[d.k]" :disabled="!canEdit"
                   @change="patch({ [d.k]: $event.target.value })" @focus="dateEdit = d.k" @blur="!$event.target.value && (dateEdit = null)">
            <button v-else type="button" class="ov-v ov-set" :disabled="!canEdit" @click="openDate(d.k)">{{ canEdit ? 'назначить' : '—' }}</button>
            <small v-if="o[d.k]" class="ov-sub" :class="{ 'is-soon': soon(o[d.k]), 'is-past': days(o[d.k]) < 0 }">{{ when(o[d.k]) }}</small>
          </div>
          <label class="ov-cell"><span class="ov-k">Ответственный</span>
            <select v-if="team.length" class="ov-in" :value="o.manager_id || ''" :disabled="!canEdit" @change="patch({ manager_id: +$event.target.value || null })">
              <option value="">—</option><option v-for="u in team" :key="u.id" :value="u.id">{{ u.name }}</option></select>
            <input v-else class="ov-in" v-val="o.manager" placeholder="указать" :disabled="!canEdit" @change="patch({ manager: $event.target.value })"></label>
          <div class="ov-cell ov-cell--note">
            <span class="ov-k">Заметка</span>
            <button type="button" class="ov-v ov-note" :class="{ 'ov-set': !o.notes, 'is-on': noteOpen }" :title="o.notes || 'подъезд, домофон, особенности проёмов…'"
                    @click="toggleNote">{{ o.notes || 'добавить' }}</button>
          </div>
        </div>
        <textarea v-if="noteOpen" ref="noteEl" class="ov-notes" rows="2" :value="o.notes" :readonly="!canEdit" placeholder="подъезд, домофон, особенности проёмов…"
                  @change="patch({ notes: $event.target.value })"></textarea>
        <!-- Заказ дилера: кто и когда отправил, когда заберёт и как заплатит (менеджер уточняет), его клиент, номер и заметка -->
        <div v-if="o.dealer" class="ov-pass ov-dealer">
          <div class="ov-cell">
            <span class="ov-k">Дилер</span>
            <router-link v-if="canDealers" :to="{ path: '/dealers', query: { id: o.dealer.id } }" class="ov-v ov-ellip" :title="o.dealer.name">{{ o.dealer.name }}</router-link>
            <span v-else class="ov-v ov-ellip" :title="o.dealer.name">{{ o.dealer.name }}</span>
            <small class="ov-sub"><a v-if="o.dealer.phone" :href="'tel:' + o.dealer.phone">{{ o.dealer.phone }}</a><template v-if="!o.dealer.active"> · выключен</template></small>
          </div>
          <div class="ov-cell">
            <span class="ov-k">Отправлен</span>
            <span class="ov-v">{{ o.dealer.sent_at ? date(o.dealer.sent_at) : 'черновик дилера' }}</span>
            <small v-if="o.dealer.dealer_ref" class="ov-sub">№ у дилера: {{ o.dealer.dealer_ref }}</small>
          </div>
          <div class="ov-cell ov-dealer__pick">
            <span class="ov-k">Заберёт</span>
            <span class="ov-dealer__dt">
              <input class="ov-in" type="date" :value="o.dealer.pickup_date || ''" :disabled="!canEdit" title="Дата самовывоза" @change="patch({ pickup_date: $event.target.value })">
              <input class="ov-in" type="time" step="900" :value="o.dealer.pickup_time || ''" :disabled="!canEdit" title="Время самовывоза" @change="patch({ pickup_time: $event.target.value })">
            </span>
            <small v-if="o.dealer.pickup_date" class="ov-sub" :class="{ 'is-soon': soon(o.dealer.pickup_date), 'is-past': days(o.dealer.pickup_date) < 0 }">{{ when(o.dealer.pickup_date) }}</small>
          </div>
          <label class="ov-cell">
            <span class="ov-k">Как заплатит</span>
            <span class="ov-v">{{ o.dealer.pay_intent_label || 'не указал' }}</span>
            <input class="ov-in" v-val="o.dealer.pay_note || ''" maxlength="160" placeholder="примечание к оплате" :disabled="!canEdit" @change="patch({ pay_note: $event.target.value })">
          </label>
          <div class="ov-cell">
            <span class="ov-k">Клиент дилера</span>
            <span class="ov-v ov-ellip" :title="o.dealer.end_client || ''">{{ o.dealer.end_client || '—' }}</span>
            <small v-if="o.dealer.end_phone || o.dealer.end_address" class="ov-sub ov-ellip" :title="[o.dealer.end_phone, o.dealer.end_address].filter(Boolean).join(' · ')">{{ [o.dealer.end_phone, o.dealer.end_address].filter(Boolean).join(' · ') }}</small>
          </div>
          <!-- Ориентир выдачи: ставится при отправке (сегодня + срок изготовления), менеджер поправляет — дилер видит -->
          <div class="ov-cell">
            <span class="ov-k" title="Ориентировочная выдача дилеру: при отправке — дата отправки + срок изготовления. Поправьте — дилер увидит новую дату">Выдача дилеру ≈</span>
            <input class="ov-in" type="date" :value="o.dealer.ready_estimate || ''" :disabled="!canEdit" title="Ориентировочная выдача дилеру" @change="patch({ ready_estimate: $event.target.value })">
            <small v-if="o.dealer.ready_estimate" class="ov-sub" :class="{ 'is-soon': soon(o.dealer.ready_estimate), 'is-past': days(o.dealer.ready_estimate) < 0 }">{{ when(o.dealer.ready_estimate) }}</small>
          </div>
          <!-- Упаковка перед отгрузкой (весь заказ): растахозить — стеклопакеты в створках, запакетить — в глухих частях -->
          <div class="ov-cell ov-dealer__pack">
            <span class="ov-k">Упаковка</span>
            <select class="ov-in" :value="glazeVal(o.dealer.glaze_sash)" :disabled="!canEdit" title="Растахозить — стеклопакеты сразу в створках" @change="patch({ glaze_sash: glazeIn($event.target.value) })">
              <option value="">растахозить: не указано</option><option value="1">Растахозить</option><option value="0">Не растахозивать</option></select>
            <select class="ov-in" :value="glazeVal(o.dealer.glaze_fixed)" :disabled="!canEdit" title="Запакетить — стеклопакеты сразу в глухих частях" @change="patch({ glaze_fixed: glazeIn($event.target.value) })">
              <option value="">запакетить: не указано</option><option value="1">Запакетить</option><option value="0">Не запакетить</option></select>
          </div>
          <div v-if="o.dealer.dealer_note" class="ov-cell ov-dealer__note">
            <span class="ov-k">Заметка дилера</span>
            <span class="ov-v pre">{{ o.dealer.dealer_note }}</span>
          </div>
        </div>
        <!-- Изменение заказа дилера: его просьба, ответ завода; вернуть на правку (в цеху — администратор, можно с доплатой) -->
        <div v-if="o.dealer && dchgShow" class="ov-dchg" :class="'is-' + (o.dealer.change_state || 'none')">
          <div class="ov-dchg__head">
            <b>{{ dchgTitle }}</b>
            <small v-if="o.dealer.in_shop && o.dealer.shop_text" class="ov-dchg__shop" :title="'Заказ в цеху: ' + o.dealer.shop_text">в цеху: {{ o.dealer.shop_text }}</small>
            <span class="ov-sp"></span>
            <button v-if="canEdit && dOpen && !dchgOpen && o.dealer.change_state !== 'requested'" type="button" class="ov-add ov-add--quiet" @click="dchgOpen = true"><ico n="edit"/>Вернуть дилеру на правку…</button>
          </div>
          <p v-if="o.dealer.change_req && ['requested', 'offered', 'declined'].includes(o.dealer.change_state)" class="ov-dchg__req pre"><small>Дилер{{ o.dealer.change_req_at ? ', ' + dtm(o.dealer.change_req_at) : '' }}:</small> {{ o.dealer.change_req }}</p>
          <p v-if="o.dealer.change_note && o.dealer.change_state !== 'requested'" class="ov-dchg__note pre">Комментарий завода: {{ o.dealer.change_note }}</p>
          <form v-if="canEdit && dOpen && (dchgOpen || o.dealer.change_state === 'requested')" class="ov-dchg__form" @submit.prevent>
            <textarea v-model="dchg.note" class="ov-dchg__ta" rows="2" maxlength="2000" placeholder="Комментарий дилеру — увидит в заказе (что исправить, почему нельзя)"></textarea>
            <label v-if="o.dealer.in_shop && o.dealer.is_admin" class="ov-dchg__fee"><span>Доплата, ₸</span>
              <input v-model="dchg.fee" type="number" min="0" step="100" inputmode="decimal" placeholder="0"><small>0 — без доплаты, вернуть сразу; больше 0 — сначала спросить дилера</small></label>
            <div class="ov-dchg__btns">
              <button v-if="!o.dealer.in_shop" type="button" class="btn btn--sm" :disabled="dBusy" @click="dealerReturn">Вернуть дилеру на правку</button>
              <button v-else-if="o.dealer.is_admin" type="button" class="btn btn--sm" :disabled="dBusy" @click="dealerReturn">{{ +dchg.fee > 0 ? 'Предложить правку с доплатой' : 'Снять с производства и вернуть' }}</button>
              <button v-else type="button" class="btn btn--sm" disabled title="Заказ уже в цеху — вернуть может администратор">Снять с производства и вернуть</button>
              <button v-if="['requested', 'offered'].includes(o.dealer.change_state)" type="button" class="btn btn--ghost btn--sm" :disabled="dBusy" @click="dealerDecline">{{ o.dealer.change_state === 'offered' ? 'Отозвать предложение' : 'Отклонить' }}</button>
              <button v-if="dchgOpen && o.dealer.change_state !== 'requested'" type="button" class="btn btn--ghost btn--sm" @click="dchgOpen = false">Отмена</button>
            </div>
            <p v-if="o.dealer.return_needs_admin" class="ov-faint">Заказ уже в цеху — вернуть может администратор: он снимет заказ с производства (можно с доплатой).</p>
          </form>
        </div>
      </header>

      <raskon67 :editable="canCalc && !o.frozen" @updated="load" v-if="o.raskon" :key="o.id" :order="o"/>
      <div class="ov-grid">
        <div class="ov-main ov-sheet">
          <!-- Изделия -->
          <section class="ov-sec">
            <div class="ov-sec__head">
              <h3 class="ov-h">Изделия <span v-if="o.items.length" class="ov-count" title="Всего изделий в заказе">{{ num(o.items_qty, 0) }} шт</span>
                <small v-if="o.items.length">{{ o.items.length }} {{ plural(o.items.length, 'позиция', 'позиции', 'позиций') }}<template v-if="area > 0"> · {{ num(area, 2) }} м²</template></small></h3>
              <details v-if="o.frozen" class="ov-dd">
                <summary class="ov-lock" title="Спецификация зафиксирована"><ico n="pin"/>зафиксировано {{ o.frozen_at ? date(o.frozen_at) : '' }}</summary>
                <div class="ov-menu ov-menu--text">
                  <p>С договора цех, раскрой и закупка считаются по зафиксированной спецификации — новые цены и правила справочников на заказ не влияют.</p>
                  <p v-if="locked">Заказ закрыт замком — обновить спецификацию можно после снятия замка.</p>
                  <button v-else-if="canEdit" type="button" class="btn btn--ghost btn--sm" :disabled="refreshing" @click="closeDd($event); refreshSpec()">Обновить по текущим справочникам</button>
                </div>
              </details>
              <span class="ov-sp"></span>
              <router-link v-if="canCalc" :to="'/orders/' + o.id + '/items/new'" class="ov-add"><ico n="plus"/>Изделие</router-link>
            </div>
            <p v-if="refreshMsg" class="ov-note-line"><ico n="check"/><span>{{ refreshMsg }}</span>
              <button type="button" class="ov-ib ov-ib--xs" title="Скрыть" @click="refreshMsg = ''"><ico n="x"/></button></p>
            <p v-if="locked" class="olock-note" :title="lockTitle(o)"><ico n="lockf"/><span>Заказ закрыт замком — состав и цены не меняются.</span>
              <button v-if="canLock" type="button" class="ov-link" :disabled="locking" @click="toggleLock">Снять замок</button></p>
            <p v-if="!o.items.length" class="ov-empty">Изделий пока нет<template v-if="canCalc"> — «+ Изделие» откроет конструктор</template>.</p>
            <article v-for="(it, i) in o.items" :key="it.id" class="ov-item">
              <router-link :to="'/orders/' + o.id + '/items/' + it.id" class="ov-item__pic" :title="'Открыть «' + it.name + '» в конструкторе'">
                <window-drawing v-if="it.snapshot" :geometry="it.snapshot.geometry" compact/>
              </router-link>
              <div class="ov-item__body">
                <div class="ov-item__title">
                  <router-link :to="'/orders/' + o.id + '/items/' + it.id">{{ i + 1 }}. {{ it.name }}</router-link>
                  <span class="ov-size-qty"><b>{{ itemSize(it) || '—' }}</b><span class="ov-qty" title="Количество">{{ num(+it.quantity || 1, 0) }} шт</span><span v-if="itemArea(it) !== null" class="ov-area" :title="+it.quantity > 1 ? 'Площадь всех единиц позиции' : 'Площадь изделия'">{{ num(itemArea(it), 2) }} м²</span></span>
                  <button v-if="it.snapshot?.warnings?.length" type="button" class="ov-warn" :aria-expanded="!!warnOpen[it.id]"
                          @click="warnOpen[it.id] = !warnOpen[it.id]"><ico n="warn"/>{{ it.snapshot.warnings.length }} {{ plural(it.snapshot.warnings.length, 'замечание', 'замечания', 'замечаний') }}</button>
                </div>
                <dl v-if="it.snapshot" class="ov-spec ov-spec--compact">
                  <div v-if="it.snapshot.description?.system || it.snapshot.system?.name || it.snapshot.description?.color"><dt>Профиль</dt><dd><b>{{ it.snapshot.system?.name || it.snapshot.description?.system }}</b><template v-if="it.snapshot.description?.color"> · {{ it.snapshot.description.color }}</template></dd></div>
                  <div v-if="it.snapshot.description?.glass"><dt>Стеклопакет</dt><dd>{{ it.snapshot.description.glass }}</dd></div>
                  <div v-if="it.snapshot.description?.hardware"><dt>Фурнитура</dt><dd>{{ itemHardware(it).short }}<span v-if="itemHardware(it).more"> · ещё {{ itemHardware(it).more }}</span></dd></div>
                  <div><dt>Деление</dt><dd>{{ itemDivision(it) }}</dd></div>
                </dl>
                <details v-if="itemDetails(it).length" class="ov-item-detail"><summary>Подробнее</summary><dl class="ov-spec ov-spec--compact"><div v-for="x in itemDetails(it)" :key="x.label"><dt>{{ x.label }}</dt><dd>{{ x.value }}</dd></div></dl></details>
                <ul v-if="warnOpen[it.id]" class="ov-warns"><li v-for="(w, j) in it.snapshot.warnings" :key="j">{{ w }} <a v-for="link in settingsFor(w,it)" :key="link.href" :href="link.href" class="issue-setting" target="_blank" rel="noopener" @click.stop>{{link.label}} ↗</a></li></ul>
              </div>
              <div class="ov-item__price">
                <b class="ov-num">{{ money(it.total_price) }}</b>
                <small v-if="+it.quantity > 1">{{ money(it.total_price / it.quantity) }} за шт</small>
                <small v-if="canCost">себест. {{ money(it.total_cost) }}</small>
                <div v-if="canCalc" class="ov-acts">
                  <router-link :to="'/orders/' + o.id + '/items/' + it.id" class="ov-ib ov-ib--xs" title="Изменить"><ico n="edit"/></router-link>
                  <button type="button" class="ov-ib ov-ib--xs" title="Копия" @click="duplicate(it)"><ico n="copy"/></button>
                  <button type="button" class="ov-ib ov-ib--xs ov-ib--danger" title="Удалить" @click="removeItem(it)"><ico n="trash"/></button>
                </div>
              </div>
            </article>
          </section>

          <object-progress v-if="+o.is_object && o.items.length" :order="o" :stages="stages" :readonly="!canEdit" @update="apply"/>
          <!-- Условия объекта: свой график оплаты, гарантия и риски (пусто — из настроек «Объекты»); всё это — в КП объекта -->
          <details v-if="+o.is_object" class="ov-sec ov-fold ov-oterms" :open="termsOpen" @toggle="termsOpen = $event.target.open">
            <summary><ico n="chev"/><span class="ov-h">Условия объекта</span><small>{{ termsSum }}</small></summary>
            <div class="ov-oterms__body">
              <!-- Поле правится в своём черновике: ошибка (график не на 100%, замок) не стирает набранное; пусто — текст из настроек -->
              <div v-for="f in TERM_FIELDS" :key="f.k" class="ov-oterms__f" :class="{ 'ov-oterms__f--wide': f.wide }">
                <div class="ov-oterms__kr">
                  <label class="ov-oterms__k" :for="'ov-t-' + f.k">{{ f.t }} <small v-if="f.hint">{{ f.hint }}</small></label>
                  <button v-if="canTerms && !termVal(f.k) && objTexts[TERM_SRC[f.k]]" type="button" class="link-btn ov-oterms__take"
                          title="Вставить текст из настроек «Объекты» в поле — поправить его для этого заказа" @click="takeTerm(f.k)">взять из настроек</button>
                </div>
                <textarea :id="'ov-t-' + f.k" :ref="(el) => (termEls[f.k] = el)" class="ov-oterms__ta" :class="{ 'is-invalid': termErr[f.k] }" :rows="f.rows"
                          :value="termVal(f.k)" :placeholder="objTexts[TERM_SRC[f.k]] || ''" :disabled="!canTerms"
                          @input="termInput(f.k, $event.target.value)" @change="saveTerm(f.k, $event.target.value)" @blur="termBlur(f.k)"></textarea>
                <p v-if="termErr[f.k]" class="error ov-oterms__err" role="alert">{{ termErr[f.k] }}</p>
                <table v-else-if="f.k === 'pay_schedule' && sched.rows.length" class="ov-oterms__sched" :title="sched.own ? 'Свой график заказа' : 'График из настроек «Объекты»'">
                  <tr v-for="(x, i) in sched.rows" :key="i"><td>{{ x.t }}</td><td class="c">{{ pctText(x.pct) }}%</td><td class="c">{{ money(x.sum) }}</td></tr>
                </table>
              </div>
              <p v-if="o.items.length && !hasInstall" class="ov-oterms__warn">В заказе нет монтажа — в КП объекта не будет этапа «Монтаж», во вступлении — «изготовить и поставить». Гарантию и риски про монтаж поправьте выше.</p>
              <div class="ov-oterms__foot">
                <span class="ov-faint">Пусто — текст из настроек «Компания и КП → Объекты»; этапы работ и исключения — оттуда же.</span>
                <button v-if="canTerms && riskDefault > 0 && !o.costs.some((x) => x.kind === 'risk')" type="button" class="ov-add" :title="'Строка «Резерв на риски» в доп. расходах: ' + num(riskDefault, 1) + '% от суммы заказа, в цене клиенту — видна в КП'"
                        @click="addRiskReserve"><ico n="plus"/>Резерв на риски {{ num(riskDefault, riskDefault % 1 ? 1 : 0) }}% в цене</button>
                <router-link :to="'/orders/' + o.id + '/kp'" class="ov-link">КП объекта</router-link>
              </div>
            </div>
          </details>
          <order-costs :order="o" :kinds="costKinds" :risk-pct="riskDefault || 3" :readonly="!canEdit" @update="apply"/>

          <!-- Комплектация (пена, ленты, анкеры, ручки, откосы): в цене клиенту, без скидки; склад отмечает собранное -->
          <section v-if="o.dealer || o.kit?.length" class="ov-sec ov-kit">
            <div class="ov-sec__head">
              <h3 class="ov-h">Комплектация
                <small v-if="o.kit?.length">{{ o.kit.length }} поз. · {{ money(o.kit_summary.sum) }} · собрано {{ o.kit_summary.picked }} из {{ o.kit_summary.count }}</small><small v-else>нет</small></h3>
              <span class="ov-sp"></span>
              <router-link v-if="o.kit?.length" :to="'/orders/' + o.id + '/kit-invoice'" target="_blank" class="ov-add ov-add--quiet" title="Накладная на комплектацию с ценами"><ico n="print"/>Накладная</router-link>
              <router-link v-if="o.kit?.length" :to="'/orders/' + o.id + '/kit-invoice?check=1'" target="_blank" class="ov-add ov-add--quiet" title="Чек-лист склада: что собрать к приезду"><ico n="check"/>Чек-лист</router-link>
              <button v-if="kitEdit" type="button" class="ov-add" @click="openKitPick"><ico n="plus"/>Товар</button>
              <button v-if="kitEdit" type="button" class="ov-add ov-add--quiet" title="Строка текстом — своё наименование и цена" @click="kitFree.open = !kitFree.open"><ico n="plus"/>Строка</button>
            </div>
            <fieldset v-if="o.kit?.length" class="ov-kitlist" :disabled="!kitEdit && !canPick">
              <div v-for="l in o.kit" :key="l.id" class="ov-kitl" :class="{ 'is-picked': l.picked }">
                <button type="button" class="ov-kitl__tick" role="checkbox" :aria-checked="l.picked ? 'true' : 'false'" :disabled="!canPick || kitBusy[l.id]"
                        :title="l.picked ? 'Собрано на складе' + (l.picked_by_name ? ': ' + l.picked_by_name : '') + (l.picked_at ? ', ' + dtm(l.picked_at) : '') + ' — нажмите, чтобы снять' : 'Отметить: собрано на складе'"
                        @click="pickKit(l)">{{ l.picked ? '✓' : '' }}</button>
                <input class="ov-in ov-kitl__name" v-val="l.name" :title="(l.sku ? l.sku + ' · ' : '') + l.name" :disabled="!kitEdit" @change="saveKit(l, { name: $event.target.value })">
                <span class="ov-kitl__calc">
                  <input class="ov-in ov-in--num" type="number" step="any" min="0" v-val="l.qty" title="Количество" :disabled="!kitEdit" @change="saveKit(l, { qty: $event.target.value })">
                  <input class="ov-in ov-kitl__unit" v-val="l.unit" maxlength="20" title="Единица" :disabled="!kitEdit" @change="saveKit(l, { unit: $event.target.value })"><span>×</span>
                  <input class="ov-in ov-in--num" type="number" step="any" min="0" v-val="l.price" title="Цена за единицу" :disabled="!kitEdit" @change="saveKit(l, { price: $event.target.value })">
                </span>
                <b class="ov-num">{{ money(l.sum) }}</b>
                <button v-if="kitEdit" type="button" class="ov-ib ov-ib--xs ov-ib--danger" title="Удалить" @click="removeKit(l)"><ico n="x"/></button>
              </div>
            </fieldset>
            <p v-else class="ov-empty">Пена, ленты, анкеры, ручки, откосы — что клиент заберёт с окнами. Дилер добавляет сам в черновике; здесь — «+ Товар» или «+ Строка».</p>
            <kit-picker v-if="kitPick.open" :catalog="kitPick.list || []" :lines="o.kit || []" :loading="!kitPick.list" :busy="kitPick.busy" @add="addKitArt" @close="kitPick.open = false"/>
            <form v-if="kitFree.open && kitEdit" class="ov-kitfree" @submit.prevent="addKitFree">
              <input v-model.trim="kitFree.name" class="ov-in" maxlength="160" placeholder="Наименование" required>
              <input v-model="kitFree.qty" class="ov-in ov-in--num" type="number" step="any" min="0" placeholder="Кол-во" required>
              <input v-model.trim="kitFree.unit" class="ov-in ov-kitl__unit" maxlength="20" placeholder="шт">
              <input v-model="kitFree.price" class="ov-in ov-in--num" type="number" step="any" min="0" placeholder="Цена" required>
              <button type="submit" class="btn btn--sm">Добавить</button>
            </form>
            <p v-if="locked && o.kit?.length" class="ov-faint">Заказ под замком — комплектация не меняется (отметки склада — можно).</p>
          </section>

          <!-- История: статусы, оплаты, документы, позиции, фиксация — кто и когда (загружается при открытии) -->
          <details class="ov-sec ov-fold" @toggle="$event.target.open && loadHistory()">
            <summary><ico n="chev"/><span class="ov-h">История изменений</span><small>{{ history ? history.length : '' }}</small></summary>
            <ul class="ov-hist">
              <li v-for="e in history || []" :key="e.id"><small>{{ e.created_at.slice(0, 16) }} · {{ e.user_name || 'программа' }}</small><span>{{ e.summary }}</span></li>
              <li v-if="history && !history.length" class="ov-faint">Пока пусто.</li>
            </ul>
          </details>
        </div>

        <aside class="ov-side ov-sheet">
          <!-- Деньги: одна большая цифра — сумма; под ней оплаты и долг -->
          <section class="ov-sec ov-money">
            <span class="ov-k">Сумма заказа</span>
            <div class="ov-total">{{ num(Math.round(o.total), 0) }}<small>₸</small></div>
            <button type="button" class="ov-mods" :aria-expanded="calcOpen" @click="calcOpen = !calcOpen">
              <span>{{ calcOpen ? 'скрыть расчёт' : mods }}</span><ico n="chev" :class="{ 'is-up': calcOpen }"/></button>
            <div v-if="calcOpen" class="ov-calc">
              <div class="ov-row"><span>Изделия</span><b>{{ money(o.items_sum) }}</b></div>
              <div v-for="(label, key) in SECTIONS" :key="key" v-show="sections[key] > 0 && (sections.install > 0 || sections.glass > 0)" class="ov-row ov-row--sub">
                <span>в т.ч. {{ label }}</span><span>{{ money(sections[key]) }}</span></div>
              <label class="ov-row"><span>Скидка, %</span>
                <input class="ov-in ov-in--num" type="number" min="0" max="100" step="0.5" v-val="+o.discount_pct" :disabled="!canTerms" @change="patch({ discount_pct: $event.target.value })"></label>
              <div v-if="o.discount > 0" class="ov-row ov-row--sub"><span>скидка</span><span>− {{ money(o.discount) }}</span></div>
              <label class="ov-row"><span>Доп. услуги, ₸</span>
                <input class="ov-in ov-in--num" type="number" min="0" step="100" v-val="+o.extra_price" :disabled="!canTerms" @change="patch({ extra_price: $event.target.value })"></label>
              <input v-if="+o.extra_price > 0" class="ov-in ov-in--line" v-val="o.extra_note" placeholder="что входит: доставка, демонтаж…" :disabled="!canTerms" @change="patch({ extra_note: $event.target.value })">
              <div v-if="kitSum > 0" class="ov-row"><span>Комплектация</span><span>+ {{ money(kitSum) }}</span></div>
              <div v-if="o.costs_bill - kitSum > 0.004" class="ov-row"><span>Доп. расходы в цене</span><span>+ {{ money(o.costs_bill - kitSum) }}</span></div>
              <div v-if="o.rounding" class="ov-row" title="До ближайших 100 ₸ после скидки и доплат"><span>Округление</span><span>{{ o.rounding > 0 ? '+' : '−' }} {{ num(Math.abs(o.rounding), 2) }} ₸</span></div>
            </div>
            <div class="ov-bar" :title="'Оплачено ' + num(paidPct, 0) + '%'"><i :style="{ width: paidPct + '%' }"></i></div>
            <div class="ov-paid">
              <span class="is-ok">Оплачено {{ money(o.paid) }} <small>· {{ num(paidPct, 0) }}%</small></span>
              <b v-if="o.debt > 0" class="is-debt">Долг {{ money(o.debt) }}</b>
              <b v-else-if="o.debt < 0" class="is-ok">Переплата {{ money(-o.debt) }}</b>
              <b v-else-if="o.total > 0" class="is-ok">Оплачен</b>
            </div>
            <ul v-if="o.payments.length" class="ov-pays">
              <li v-for="p in o.payments" :key="p.id">
                <span>{{ date(p.paid_at) }} · {{ payMethods[p.method] || p.method }}<small v-if="p.note"> · {{ p.note }}</small></span>
                <b>{{ money(p.amount) }}</b>
                <button v-if="canPay" type="button" class="ov-ib ov-ib--xs ov-ib--danger" title="Удалить оплату" @click="removePayment(p)"><ico n="x"/></button>
              </li>
            </ul>
            <form v-if="payOpen && canPay" class="ov-form ov-payform" @submit.prevent="addPayment">
              <div v-if="o.debt > 0" class="ov-quick">
                <button type="button" v-if="o.paid < o.total * prepayPct / 100" @click="pay.amount = Math.round(o.total * prepayPct / 100 - o.paid)">до {{ num(prepayPct, 0) }}%</button>
                <button type="button" @click="pay.amount = Math.round(o.debt)">весь остаток</button>
              </div>
              <input ref="payAmount" type="number" step="any" v-model.number="pay.amount" placeholder="Сумма, ₸" class="ov-payform__sum">
              <select v-model="pay.method" title="Способ оплаты"><option v-for="(l, k) in payMethods" :key="k" :value="k">{{ l }}</option></select>
              <input type="date" v-model="pay.paid_at" title="Дата оплаты">
              <input v-model.trim="pay.note" placeholder="комментарий" class="ov-payform__note">
              <div class="ov-payform__go"><button class="btn btn--sm" :disabled="payBusy || !pay.amount">Внести оплату</button>
                <button type="button" class="ov-link" @click="payOpen = false">отмена</button></div>
            </form>
            <button v-else-if="canPay" type="button" class="ov-add" @click="openPay()"><ico n="plus"/>Оплата</button>
            <template v-if="canCost">
              <button type="button" class="ov-profit" :aria-expanded="econOpen" @click="econOpen = !econOpen">
                <span>Прибыль</span><b :class="o.profit < 0 ? 'is-debt' : 'is-ok'">{{ money(o.profit) }} <small>· {{ num(profitPct, 1) }}%</small></b>
                <ico n="chev" :class="{ 'is-up': econOpen }"/></button>
              <div v-if="econOpen" class="ov-calc">
                <div class="ov-row"><span>Себестоимость изделий</span><span>− {{ money(o.items_cost) }}</span></div>
                <div v-if="o.kit_cost > 0" class="ov-row"><span>Себестоимость комплектации</span><span>− {{ money(o.kit_cost) }}</span></div>
                <div v-if="(o.costs_pass ?? o.costs_bill) > 0" class="ov-row"><span>Доп. расходы (в цене)</span><span>− {{ money(o.costs_pass ?? o.costs_bill) }}</span></div>
                <div v-if="o.costs_own > 0" class="ov-row"><span>Наши доп. расходы, риски</span><span>− {{ money(o.costs_own) }}</span></div>
                <label class="ov-row"><span>Налог, %
                  <input class="ov-in ov-in--num ov-in--tax" type="number" step="0.5" min="0" max="50" :value="o.tax_pct ?? ''" :placeholder="taxDefault" :disabled="!canTerms"
                         title="Налог с выручки, %. Пусто — по умолчанию из «Компания и КП»" @change="patch({ tax_pct: $event.target.value })"></span>
                  <span>− {{ money(o.tax) }}</span></label>
              </div>
            </template>
          </section>
          <order-documents ref="docsRef" :order="o" @changed="load"/>
        </aside>
      </div>
    </div>
    <p v-if="saved" class="toast">Сохранено</p>
    <div v-if="error && o" class="toast ov-errtoast" role="alert"><span>{{ error }}</span>
      <button type="button" class="ov-ib ov-ib--xs" title="Закрыть" @click="error = ''"><ico n="x"/></button></div>
  `,
  setup() {
    const route = useRoute();
    const router = useRouter();
    const o = ref(null);
    const statuses = ref({});
    const orderStages = ref([]);
    const payMethods = ref({});
    const show = reactive({ weight: false, thermal: false });
    const costKinds = ref({});
    const stages = ref({});
    const taxDefault = ref(0);
    const riskDefault = ref(0);
    /** Тексты «Объектов» из настроек — подсказкой в пустых полях «Условий объекта». */
    const objTexts = ref({});
    /** Скидка объектов, если отметить заказ объектом сейчас (сервер: только пока нет договора, счетов и оплат); null — не будет. */
    const objDiscAuto = ref(null);
    const error = ref('');
    const saved = ref(false);
    const pickClient = ref(false);
    const payOpen = ref(false);
    const pay = reactive({ paid_at: today(), method: 'cash', amount: null, note: '' });
    const id = route.params.id;

    const paidPct = computed(() => (o.value?.total > 0 ? Math.min(100, Math.max(0, (o.value.paid / o.value.total) * 100)) : 0));
    /** Сумма по разделам (изделие, стеклопакеты, сборка, монтаж) — из сохранённых расчётов позиций, по цене. */
    const sections = computed(() => {
      const out = { product: 0, glass: 0, assembly: 0, install: 0 };
      for (const it of o.value?.items || []) {
        for (const [k, v] of Object.entries(it.snapshot?.totals?.breakdown || {})) if (k in out) out[k] += +v.price_total || 0;
      }
      return out;
    });
    /** Площадь изделий заказа, м². */
    const area = computed(() => (o.value?.items || []).reduce((t, it) => t + (+it.snapshot?.totals?.area_m2 || 0) * (+it.quantity || 1), 0));
    const initials = (n) => String(n || '').replace(/^(ТОО|ИП|АО|ООО|ТДО)\s+/i, '').replace(/[«»"]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
    const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7');
    /** Через сколько дней дата (или сколько прошло). */
    const days = (d) => (d ? Math.round((new Date(d + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000) : null);
    const when = (d) => {
      const n = days(d);
      if (n === null) return 'не назначен';
      if (n === 0) return 'сегодня';
      if (n === 1) return 'завтра';
      if (n === -1) return 'вчера';
      return n > 0 ? 'через ' + n + ' дн.' : Math.abs(n) + ' дн. назад';
    };
    const soon = (d) => { const n = days(d); return n !== null && n >= 0 && n <= 3; };
    const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
    const profitPct = computed(() => (o.value?.total > 0 ? (o.value.profit / o.value.total) * 100 : 0));
    /** Клиент: контактное лицо и БИН/ИИН — строкой под именем. */
    const clientSub = computed(() => {
      const c = o.value?.client;
      return c ? [c.contact_person, c.bin_iin ? 'БИН/ИИН ' + c.bin_iin : ''].filter(Boolean).join(' · ') : '';
    });
    /** Из чего сумма — одной строкой: только ненулевые поправки. */
    const mods = computed(() => {
      const x = o.value;
      if (!x) return '';
      const out = [];
      if (+x.discount_pct > 0) out.push('скидка ' + num(+x.discount_pct, +x.discount_pct % 1 ? 1 : 0) + '%');
      if (+x.extra_price > 0) out.push('доп. услуги +' + money(x.extra_price));
      const kit = +x.kit_summary?.sum || 0;
      if (kit > 0) out.push('комплектация +' + money(kit));
      if (x.costs_bill - kit > 0.004) out.push('расходы в цене +' + money(x.costs_bill - kit));
      return out.length ? out.join(' · ') : 'без скидки и доп. услуг';
    });

    const apply = (r) => {
      o.value = r.data;
      statuses.value = r.statuses;
      orderStages.value = r.order_stages || [];
      payMethods.value = r.pay_methods;
      show.weight = !!r.show_weight;
      show.thermal = !!r.show_thermal;
      costKinds.value = r.cost_kinds || {};
      stages.value = r.stages || {};
      taxDefault.value = r.tax_default ?? 0;
      riskDefault.value = r.risk_default ?? 0;
      objTexts.value = r.object_texts || {};
      objDiscAuto.value = r.obj_discount_auto ?? null;
    };
    let savedT = null;
    const run = async (fn, flash = true) => {
      error.value = '';
      try {
        apply(await fn());
        if (flash) {
          saved.value = true;
          clearTimeout(savedT);
          savedT = setTimeout(() => (saved.value = false), 1200);
        }
      } catch (e) {
        // errors у ApiError всегда объект (часто пустой) — тогда текст ошибки (например, отказ из-за замка)
        error.value = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message;
      }
    };

    const load = () => run(() => api.order(id), false);
    const patch = (data) => run(() => api.updateOrder(id, data));
    // Статус сменился на другой этап — выбор переезжает на новый шаг шкалы; фокус клавиатуры — следом
    async function setStatus(e) {
      const sel = e.target;
      await patch({ status: sel.value });
      await nextTick();
      // только если прежний выбор исчез вместе с шагом и фокус упал на страницу — пользователь мог уже уйти в другое поле
      const a = document.activeElement;
      if (!sel.isConnected && (!a || a === document.body)) document.querySelector('.ov-status select')?.focus({ preventScroll: true });
    }
    const setClient = (c) => { pickClient.value = false; patch({ client_id: c.id, ...(o.value.object_address ? {} : { object_address: c.address || '' }) }); };

    const payBusy = ref(false); // двойное нажатие не должно записать оплату дважды
    async function addPayment() {
      if (payBusy.value) return;
      payBusy.value = true;
      try { await run(() => api.addPayment(id, pay)); } finally { payBusy.value = false; }
      if (!error.value) { Object.assign(pay, { amount: null, note: '' }); payOpen.value = false; }
    }
    const removePayment = (p) => confirm(`Удалить оплату ${money(p.amount)}?`) && run(() => api.deletePayment(p.id));
    let itemCopying = false;
    async function duplicate(it) {
      if (itemCopying) return; // двойное нажатие — одна копия
      itemCopying = true;
      try { await api.duplicateCalculation(it.id); await load(); } catch (e) { error.value = e.message; } finally { itemCopying = false; }
    }
    async function removeItem(it) {
      if (!confirm(`Удалить изделие «${it.name}»?`)) return;
      try { await api.deleteCalculation(it.id); } catch (e) { error.value = e.message; return; }
      load();
    }
    async function removeOrder() {
      if (!canDelete.value) return;
      if (!confirm(`Удалить заказ № ${o.value.number} вместе с изделиями и оплатами?`)) return;
      try { await api.deleteOrder(id); router.push('/orders'); } catch (e) { error.value = e.message; }
    }

    // ----- Паспорт: даты, заметка; деньги: оплата, расчёт, экономика -----
    const DATES = [{ k: 'measure_date', t: 'Замер' }, { k: 'install_date', t: 'Монтаж' }];
    const dateEdit = ref(null);
    const dateEls = {};
    async function openDate(k) {
      dateEdit.value = k;
      await nextTick();
      const el = dateEls[k];
      if (!el) return;
      el.focus();
      try { el.showPicker?.(); } catch (e) { /* старый Safari — просто фокус */ }
    }
    const noteOpen = ref(false);
    const noteEl = ref(null);
    async function toggleNote() {
      noteOpen.value = !noteOpen.value;
      if (noteOpen.value) { await nextTick(); noteEl.value?.focus(); }
    }
    const warnOpen = reactive({});
    // Раскрытые «расчёт суммы» и «прибыль» запоминаются в браузере
    const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem('ov.' + k) === '1'; localStorage.setItem('ov.' + k, v ? '1' : '0'); } catch (e) { return false; } };
    const calcOpen = ref(mem('calc'));
    const econOpen = ref(mem('econ'));
    const termsOpen = ref(mem('oterms'));
    watch(calcOpen, (v) => mem('calc', v));
    watch(econOpen, (v) => mem('econ', v));
    watch(termsOpen, (v) => mem('oterms', v));
    // ----- Объект: отметка, условия (свой график оплаты, гарантия, риски), резерв на риски -----
    /** Отметить объектом. Заказ получит скидку объектов (своей нет, сделка не началась) — спросить; «Отмена» — без скидки. */
    function setObject(on) {
      const d = +objDiscAuto.value || 0;
      if (!on || !(d > 0)) return patch({ is_object: on });
      const ok = confirm(`Заказ станет объектовым. Применить скидку объектов ${pctText(d)}%? Своей скидки у заказа нет.\n\nОК — со скидкой ${pctText(d)}%, Отмена — без скидки.`);
      return patch(ok ? { is_object: true } : { is_object: true, discount_pct: 0 });
    }
    const TERM_FIELDS = [
      { k: 'pay_schedule', t: 'График оплаты', hint: 'строка — платёж «Аванс — 50%», всего 100%', rows: 3 },
      { k: 'obj_warranty', t: 'Гарантия', hint: '', rows: 4 },
      { k: 'obj_risks', t: 'Риски и условия', hint: 'строка — пункт', rows: 4, wide: true },
    ];
    /** Поле заказа → его текст в настройках «Объекты». */
    const TERM_SRC = { pay_schedule: 'obj_pay_schedule', obj_warranty: 'obj_warranty', obj_risks: 'obj_risks' };
    /** Набранное, но ещё не принятое сервером (null — показываем сохранённое); ошибки — под полем. */
    const termDraft = reactive({ pay_schedule: null, obj_warranty: null, obj_risks: null });
    const termErr = reactive({ pay_schedule: '', obj_warranty: '', obj_risks: '' });
    const termEls = {};
    const termVal = (k) => termDraft[k] ?? (o.value?.[k] || '');
    function termInput(k, v) {
      termDraft[k] = v;
      if (termErr[k] && (k !== 'pay_schedule' || !parseSchedule(v).error)) termErr[k] = '';
    }
    /** «Взять из настроек»: текст настроек — в поле, курсор в конец; поправить и выйти из поля — сохранится как свой. */
    async function takeTerm(k) {
      termDraft[k] = objTexts.value[TERM_SRC[k]] || '';
      termErr[k] = '';
      await nextTick();
      const el = termEls[k];
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      el.scrollTop = el.scrollHeight;
    }
    /** Взяли текст из настроек и не поменяли — не сохраняем: пустое поле и так значит «из настроек». */
    function termBlur(k) {
      const v = termDraft[k];
      if (v === null || termErr[k] || o.value?.[k]) return;
      if (v.trim() === '' || v.trim() === String(objTexts.value[TERM_SRC[k]] || '').trim()) termDraft[k] = null;
    }
    async function saveTerm(k, v) {
      termErr[k] = '';
      if (k === 'pay_schedule') {
        const p = parseSchedule(v);
        if (p.error) { termErr[k] = p.error; return; } // на сервер не шлём: набранное остаётся в поле
      }
      if (v === (o.value?.[k] || '')) { termDraft[k] = null; return; }
      try {
        apply(await api.updateOrder(id, { [k]: v }));
        if (termDraft[k] === v) termDraft[k] = null; // пока сохраняли, могли набрать ещё — это не стираем
        saved.value = true;
        clearTimeout(savedT);
        savedT = setTimeout(() => (saved.value = false), 1200);
      } catch (e) {
        termErr[k] = e.errors?.[k] || (e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message);
      }
    }
    /** График с суммами от суммы заказа: набранный (если он верный), иначе свой сохранённый, иначе из настроек. */
    const sched = computed(() => {
      const ok = (t) => { const p = parseSchedule(t); return p.rows.length && !p.error ? p : null; };
      const own = ok(termVal('pay_schedule')) || ok(o.value?.pay_schedule);
      const p = own || parseSchedule(objTexts.value.obj_pay_schedule);
      return { rows: p.error ? [] : scheduleAmounts(p.rows, +o.value?.total || 0), own: !!own };
    });
    /** Монтаж есть хотя бы у одного изделия — как в КП. */
    const hasInstall = computed(() => (o.value?.items || []).some((it) => it.snapshot?.description?.extras?.includes('монтаж')));
    const termsSum = computed(() => {
      const x = o.value;
      if (!x) return '';
      const pay = sched.value.rows.length ? 'оплата ' + sched.value.rows.map((r) => pctText(r.pct)).join(' / ') + '%' : 'без графика оплаты';
      const own = [x.pay_schedule && 'график', x.obj_warranty && 'гарантия', x.obj_risks && 'риски'].filter(Boolean);
      return pay + ' · ' + (own.length ? 'свои: ' + own.join(', ') : 'по настройкам');
    });
    let riskBusy = false; // двойное нажатие не добавляет резерв дважды
    const addRiskReserve = async () => {
      if (riskBusy) return;
      riskBusy = true;
      try { await run(() => api.addCost(id, { kind: 'risk', name: 'Резерв на риски', qty: 1, price: 0, pct: riskDefault.value, billable: 1 })); } finally { riskBusy = false; }
    };
    const payAmount = ref(null);
    async function openPay(prefill = false) {
      payOpen.value = true;
      if (prefill && !pay.amount && o.value) pay.amount = Math.max(0, Math.round(o.value.total * prepayPct.value / 100 - o.value.paid)) || null;
      await nextTick();
      payAmount.value?.focus();
    }
    const docsRef = ref(null);
    const prepayPct = computed(() => +docsRef.value?.prepayPct || 70);

    onMounted(load);
    // Меню на странице: щелчок мимо и Esc закрывают; заодно — окно выбора клиента
    let undismiss = null;
    onMounted(() => {
      undismiss = dismissDd((e) => {
        if (e.type === 'keydown' || !e.target.closest?.('.ov-cell--client')) pickClient.value = false;
      });
    });
    onUnmounted(() => { undismiss?.(); clearTimeout(savedT); });

    // ----- Команда, история, фиксация, следующий шаг -----
    const team = ref([]);
    api.team().then((r) => (team.value = r.data)).catch(() => {});
    const history = ref(null);
    const loadHistory = async () => { try { history.value = (await api.audit({ order_id: route.params.id, limit: 200 })).data; } catch { history.value = []; } };
    const canEdit = computed(() => can('orders'));
    // ----- Замок: состав, цены, скидка, клиент и адрес не меняются; статус, даты, оплаты, документы — можно -----
    const locked = computed(() => !!o.value?.locked_at);
    /** В «Рабочих»: с этапа «В производстве» или переведён вручную. */
    const isWork = computed(() => ['production', 'ready', 'installing', 'done'].includes(o.value?.status) || !!o.value?.accepted_at);
    const canLock = computed(() => can('orders'));
    /** Условия сделки (клиент, адрес, скидка, доп. услуги, налог) — правит тот, кто ведёт заказы, пока заказ не под замком. */
    const canTerms = computed(() => canEdit.value && !locked.value);
    const locking = ref(false);
    async function toggleLock() {
      if (locking.value || !o.value) return;
      const on = !locked.value;
      if (!on && !confirm('Снять замок? Состав, цены и скидку заказа снова можно будет менять; до договора спецификация опять считается по текущим справочникам.')) return;
      locking.value = true;
      pickClient.value = false;
      await run(() => (on ? api.lockOrder(id) : api.unlockOrder(id)));
      locking.value = false;
      if (history.value) loadHistory();
    }
    const copying = ref(false);
    async function copyOrder() {
      if (copying.value) return;
      copying.value = true;
      error.value = '';
      try {
        const r = await api.copyOrder(id);
        router.push('/orders/' + (r.data?.id ?? r.id));
      } catch (e) { error.value = e.message; } finally { copying.value = false; }
    }
    const refreshing = ref(false);
    const refreshMsg = ref('');
    async function refreshSpec() {
      if (!confirm('Пересчитать зафиксированную спецификацию по текущим ценам, правилам и составу фурнитуры? Цены позиций для клиента не меняются — меняется то, что идёт в цех, раскрой и закупку.')) return;
      refreshing.value = true;
      try {
        const r = await api.refreshSpec(o.value.id);
        o.value = r.data;
        const ch = r.refresh?.changed || [];
        refreshMsg.value = ch.length ? 'Обновлено. Изменилось позиций: ' + ch.length + ' — ' + ch.map((c) => c.name).join(', ') : 'Обновлено — состав и себестоимость не изменились.';
        if (history.value) loadHistory();
      } catch (e) { error.value = e.message; } finally { refreshing.value = false; }
    }
    const scrollTo = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    /** Следующий шаг по статусу: что сделать дальше. */
    const next = computed(() => {
      const x = o.value;
      if (!x) return null;
      const id = x.id;
      const go = (path) => () => router.push(path);
      // Под замком: шаги, которым нужен состав или клиент, — только после снятия замка; остальное (КП, договор, оплата, цех, монтаж) идёт как обычно
      const unlock = can('orders') ? { label: 'Снять замок', hint: 'Заказ закрыт замком — чтобы менять состав и клиента, снимите замок', go: toggleLock } : null;
      // Изделия добавляет тот, у кого «расчёт изделий» (сервер проверяет calc)
      if (!x.items.length) return locked.value ? (can('calc') ? unlock : null) : can('calc') ? { label: 'Добавить изделие', hint: 'Рассчитать первое изделие заказа', go: go('/orders/' + id + '/items/new') } : null;
      if (!can('orders')) return null;
      if (x.status === 'draft' && locked.value) return unlock;
      switch (x.status) {
        case 'draft':
          return { label: 'Указать клиента', hint: 'Черновик станет заявкой, когда у заказа появится клиент', go: () => { pickClient.value = true; scrollTo('.ov-pass'); } };
        case 'new': case 'measure': case 'measured':
          return { label: 'Сделать КП', hint: 'Коммерческое предложение клиенту', go: go('/orders/' + id + '/kp') };
        case 'offer':
          return { label: 'Выдать договор', hint: 'Договор в «Документах» — заказ станет «Договор подписан», спецификация зафиксируется', go: () => { scrollTo('.ov-docs'); docsRef.value?.openMenu?.(); } };
        case 'contract':
          return can('payments') ? { label: 'Внести предоплату', hint: 'Оплата переведёт заказ в «Предоплата получена»', go: () => { scrollTo('.ov-money'); openPay(true); } } : null;
        case 'prepaid':
          // Уже в задании (статус не сменили при создании) — к заданию, второй раз в цех не передаём
          if (x.jobs?.length) return { label: 'Задание в цехе', hint: 'Заказ уже в задании в цех', go: go('/jobs/' + x.jobs.at(-1).id) };
          return can('jobs') ? { label: 'Передать в цех', hint: 'Задание в цех — заказ станет «В производстве»', go: go('/jobs?new=1&orders=' + id) } : null;
        case 'production': {
          // Заданий у заказа может быть несколько (сервер отдаёт старые сначала) — к последнему невыполненному, иначе к последнему
          const j = [...(x.jobs || [])].reverse().find((y) => y.status !== 'done') || (x.jobs || []).at(-1);
          return { label: 'Задание в цехе', hint: 'Когда цех отметит все этапы, заказ сам станет «Готов к монтажу»',
            go: go(j ? '/jobs/' + j.id + '?step=shop' : '/jobs') };
        }
        case 'ready':
          return x.install_date
            ? { label: 'Начать монтаж', hint: 'Статус «Монтаж»', go: () => patch({ status: 'installing' }) }
            : { label: 'Назначить монтаж', hint: 'Укажите дату монтажа', go: () => { scrollTo('.ov-pass'); openDate('install_date'); } };
        case 'installing':
          return { label: 'Завершить заказ', hint: 'Монтаж выполнен — статус «Завершён»', go: () => { if (confirm('Заказ выполнен полностью?')) patch({ status: 'done' }); } };
        default:
          return null;
      }
    });
    const itemSize = (it) => it.snapshot?.description?.size || (it.snapshot?.geometry?.width && it.snapshot?.geometry?.height ? it.snapshot.geometry.width + ' × ' + it.snapshot.geometry.height + ' мм' : '');
    const itemArea = (it) => { const g = it.snapshot?.geometry; const n = +(it.snapshot?.totals?.area_m2 ?? 0) || (+g?.width * +g?.height / 1e6); return n > 0 ? n * (+it.quantity || 1) : null; };
    // Для старых сохранённых расчётов, где description.splits ещё не было, читаем оси как на чертеже.
    // Это только представление: размеры и расчёт заказа не изменяются.
    const itemDivision = (it) => {
      const snap = it.snapshot || {}, g = snap.geometry || {};
      if (snap.description?.splits) return snap.description.splits;
      if (g.item || !(+g.width > 0 && +g.height > 0)) return '—';
      const frames = Array.isArray(g.frames) ? g.frames : [];
      const mullions = Array.isArray(g.mullions) ? g.mullions : [];
      const joins = Array.isArray(g.joins) ? g.joins : [];
      const chain = (dir, axis, pos, len, total) => {
        const axes = [...mullions, ...(dir === 'v' ? joins : [])].filter(m => m.dir === dir).map(m => +m[axis]);
        if (frames.length > 1) frames.forEach(f => axes.push(+f[pos], +f[pos] + +f[len]));
        const pts = [...new Set(axes.filter(v => Number.isFinite(v) && v > 1 && v < total - 1).map(v => Math.round(v * 10) / 10))].sort((a,b)=>a-b);
        if (!pts.length) return '';
        return [...pts,total].map((v,i)=>(Math.round((v-(pts[i-1] || 0))*10)/10).toString().replace('.',',')).join(' + ');
      };
      const w = chain('v','x1','x','w',+g.width), h = chain('h','y1','y','h',+g.height);
      return [w && 'по ширине ' + w, h && 'по высоте ' + h + ' (сверху вниз)'].filter(Boolean).join('; ') || '—';
    };
    const itemHardware = (it) => { const parts = String(it.snapshot?.description?.hardware || '').split(';').map(s => s.trim()).filter(Boolean); return {short: parts.slice(0, 2).join('; '), more: Math.max(0, parts.length - 2)}; };
    const itemDetails = (it) => { const d = it.snapshot?.description || {}; return [itemHardware(it).more && {label:'Фурнитура',value:d.hardware}, ...['lam','extras','weight','thermal'].filter(k => d[k] && (k !== 'weight' || show.weight) && (k !== 'thermal' || show.thermal)).map(k=>({label:DESC[k],value:d[k]}))].filter(Boolean); };
    const canCost = computed(() => can('cost'));
    // Удалить заказ и менять изделия под замком нельзя; оплаты — можно
    const mayDelete = computed(() => can('orders.delete'));
    const canDelete = computed(() => mayDelete.value && !locked.value);
    const canCalc = computed(() => can('calc') && !locked.value);
    /** Чертёж изделий заказа (страница /calc/drawing): по снимкам расчёта — без цен. */
    const dwgItems = computed(() => (can('calc') ? (o.value?.items || []).filter((it) => it.snapshot?.geometry && !it.snapshot.geometry.item) : []));
    function openDrawing(here = false) {
      const items = dwgItems.value.map((it) => {
        const sn = it.snapshot, glassKg = (sn.geometry.cells || []).reduce((a, ce) => a + (ce.parts || []).reduce((b, p) => b + (+p.kg || 0), 0), 0);
        return { calcId:it.id, name: it.name || 'Изделие', quantity: +it.quantity || 1, geometry: sn.geometry, description: sn.description || {}, hardware: [], profiles: [],
          weight: +sn.totals?.weight_kg || 0, glass_kg: Math.round(glassKg * 10) / 10, area: +sn.totals?.area_m2 || 0 };
      });
      try {
        localStorage.setItem(draftScope(draftAuth.user)('drawing.draft'), JSON.stringify({ orderId:o.value.id, ts: new Date().toISOString(), manager: '', client: o.value.client?.name || '', address: o.value.object_address || '', items }));
      } catch { return; }
      if (here === true) router.replace('/calc/drawing'); else window.open(router.resolve('/calc/drawing').href, '_blank');
    }
    // Открыли заказ со ссылкой «Чертёж» (список заказов, карточка клиента: ?drawing=1) — сразу показать чертёж в этой вкладке
    if (route.query.drawing) { const stopDw = watch(() => o.value?.items, (items) => { if (!items) return; stopDw(); if (dwgItems.value.length) openDrawing(true); }, { immediate: true }); }
    const canPay = computed(() => can('payments'));

    // ----- Заказ дилера: упаковка, изменение (вернуть на правку, отказать) -----
    const glazeVal = (v) => (v === 1 || v === '1' ? '1' : v === 0 || v === '0' ? '0' : '');
    const glazeIn = (v) => (v === '' ? null : +v);
    const dtm = (v) => (v ? date(v) + (String(v).length > 10 ? ' ' + String(v).slice(11, 16) : '') : '');
    /** Отправлен и не закрыт — можно вернуть на правку или ответить на просьбу. */
    const dOpen = computed(() => !!o.value?.dealer && !o.value.dealer.draft && !['done', 'lost'].includes(o.value.status));
    const dchgShow = computed(() => dOpen.value || ['requested', 'offered', 'returned', 'declined'].includes(o.value?.dealer?.change_state));
    const dchgOpen = ref(false);
    const dchg = reactive({ note: '', fee: '' });
    const dBusy = ref(false);
    const dchgTitle = computed(() => {
      const d = o.value?.dealer;
      if (!d) return '';
      switch (d.change_state) {
        case 'requested': return 'Дилер просит изменить заказ';
        case 'offered': return 'Дилеру предложено вернуть заказ на правку с доплатой ' + money(d.change_fee) + ' — ждём ответа';
        case 'returned': return 'Возвращён дилеру на правку' + (d.change_at ? ' ' + dtm(d.change_at) : '') + (d.change_fee > 0 ? ' · доплата ' + money(d.change_fee) : '') + (d.draft ? ' — дилер исправит и отправит снова' : '');
        case 'declined': return 'Изменение заказа не делаем' + (d.change_at ? ' (' + dtm(d.change_at) + ')' : '');
        default: return d.in_shop ? 'Заказ дилера в цеху' : 'Заказ дилера — ещё не в цеху';
      }
    });
    async function dealerReturn() {
      const d = o.value.dealer;
      const fee = d.in_shop && d.is_admin ? Math.max(0, +String(dchg.fee).replace(',', '.') || 0) : 0;
      const text = !d.in_shop ? 'Вернуть заказ дилеру на правку? Заказ станет его черновиком — дилер исправит и отправит снова.'
        : fee > 0 ? `Предложить дилеру вернуть заказ на правку с доплатой ${money(fee)}?\n\nСогласится — заказ снимется с производства (${d.shop_text || 'в цеху'}), доплата встанет строкой заказа. Откажется — заказ останется как есть.`
          : `Снять заказ с производства (${d.shop_text || 'в цеху'}) и вернуть дилеру на правку без доплаты?\n\nЗаказ уберётся из задания в цех, отметки этапов по его изделиям в задании удалятся.`;
      // Списание материалов задания не откатывается — иначе в новом задании материалы заказа спишутся второй раз
      const stock = d.in_shop && String(d.shop_text || '').includes('материалы списаны')
        ? '\n\nМатериалы задания уже списаны со склада — верните остатки этого заказа на склад вручную.' : '';
      if (!confirm(text + stock)) return;
      dBusy.value = true;
      await run(() => api.returnDealerOrder(id, { fee, note: dchg.note.trim() || null }));
      dBusy.value = false;
      if (!error.value) { dchg.note = ''; dchg.fee = ''; dchgOpen.value = false; }
    }
    async function dealerDecline() {
      const offered = o.value.dealer.change_state === 'offered';
      if (!confirm(offered ? 'Отозвать предложение? Заказ останется как есть.' : 'Отказать дилеру в изменении? Заказ останется как есть — дилер увидит ваш комментарий.')) return;
      dBusy.value = true;
      await run(() => api.declineDealerChange(id, dchg.note.trim() || null));
      dBusy.value = false;
      if (!error.value) { dchg.note = ''; dchgOpen.value = false; }
    }
    // ----- Комплектация: товары из номенклатуры (цена продажи) или строки текстом; отметка склада «собрано» -----
    const kitSum = computed(() => +o.value?.kit_summary?.sum || 0);
    const kitEdit = computed(() => canEdit.value && !locked.value);
    const canPick = computed(() => can('purchase', 'jobs', 'orders'));
    const kitPick = reactive({ open: false, list: null, busy: false });
    const kitFree = reactive({ open: false, name: '', qty: 1, unit: 'шт', price: '' });
    const kitBusy = ref({});
    async function openKitPick() {
      kitPick.open = !kitPick.open;
      if (!kitPick.open || kitPick.list) return;
      try { kitPick.list = (await api.kitArticles()).data || []; } catch (e) { error.value = e.message; kitPick.open = false; }
    }
    async function addKitArt(x) {
      kitPick.busy = true;
      await run(() => api.addOrderKit(id, x));
      kitPick.busy = false;
    }
    async function addKitFree() {
      if (kitFree.busy) return;
      kitFree.busy = true;
      try {
        await run(() => api.addOrderKit(id, { name: kitFree.name, qty: kitFree.qty, unit: kitFree.unit || 'шт', price: kitFree.price }));
        if (!error.value) Object.assign(kitFree, { open: false, name: '', qty: 1, unit: 'шт', price: '' });
      } finally { kitFree.busy = false; }
    }
    function saveKit(l, data) {
      const [k, v] = Object.entries(data)[0];
      if (String(l[k] ?? '') === String(v ?? '')) return;
      run(() => api.updateOrderKit(l.id, data));
    }
    const removeKit = (l) => confirm(`Убрать «${l.name}» из комплектации?`) && run(() => api.deleteOrderKit(l.id));
    async function pickKit(l) {
      if (kitBusy.value[l.id]) return;
      kitBusy.value = { ...kitBusy.value, [l.id]: true };
      error.value = '';
      try {
        const r = await api.pickOrderKit(l.id, !l.picked);
        if (r.data) Object.assign(l, r.data);
        if (r.summary) o.value.kit_summary = { ...o.value.kit_summary, ...r.summary };
      } catch (e) {
        error.value = e.message;
      } finally {
        kitBusy.value = { ...kitBusy.value, [l.id]: false };
      }
    }

    return { itemSize, itemArea, itemDivision, itemHardware, itemDetails, matTag, dwgItems, openDrawing, glazeVal, glazeIn, dtm, dOpen, dchgShow, dchgOpen, dchg, dBusy, dchgTitle, dealerReturn, dealerDecline,
      kitSum, kitEdit, canPick, kitPick, kitFree, kitBusy, openKitPick, addKitArt, addKitFree, saveKit, removeKit, pickKit, qtyText,
      canDelete, mayDelete, canCalc, canPay, locked, isWork, canLock, canTerms, locking, toggleLock, copying, copyOrder, lockTitle, prepayPct, setStatus, area, initials, digits, days, when, soon, plural, scrollTo, clientSub, mods,
      team, history, loadHistory, canEdit, refreshing, refreshMsg, refreshSpec, next, canCost, canDealers: computed(() => can('users')),
      o, show, statuses, orderStages, confirm: (m) => window.confirm(m), payMethods, costKinds, stages, taxDefault, riskDefault, profitPct, apply, error, saved, pickClient, payOpen, pay, payBusy, paidPct, sections, SECTIONS,
      objTexts, termsOpen, sched, termsSum, addRiskReserve, pctText, setObject, TERM_FIELDS, TERM_SRC, termErr, termEls, termVal, termInput, takeTerm, termBlur, saveTerm, hasInstall,
      DATES, dateEdit, dateEls, openDate, noteOpen, noteEl, toggleNote, settingsFor:(w,it)=>can('catalog')?issueSettings(w,it.snapshot,it.snapshot?.system_id,it.snapshot?.hardware_id):[], warnOpen, calcOpen, econOpen, payAmount, openPay, docsRef, closeDd,
      load, patch, setClient, addPayment, removePayment, duplicate, removeItem, removeOrder,
      money, num, date, shortNo, tone: STATUS_TONE, DESC, jobNo, JOB_ST,
    };
  },
};

export const SECTIONS = { product: 'изделия', glass: 'стеклопакеты и остекление', assembly: 'сборка', install: 'монтаж' };

export const DESC = {
  size: 'Размер', splits: 'Деления, мм', system: 'Профиль', glass: 'Стеклопакет', hardware: 'Фурнитура',
  color: 'Цвет', lam: 'Ламинация', opening: 'Открывание', extras: 'Дополнительно', thermal: 'Теплозащита', weight: 'Масса',
};
