<?php
if (!defined('BASE_PATH')) exit;
return <<<'MODULE'
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { api } from '/client/js/api.js';
import { date, money, num, today, verName } from '/client/js/format.js';

/**
 * Панель копий (только у владельца главной программы, .env CONTROL_PANEL=1).
 * Копии программы других фирм: адрес, версия, связь, лицензия (места по группам ролей, модули), оплата и напоминания,
 * команды копии (резервная копия, обновление, новый пароль администратора), создание и удаление сайтов на сервере.
 *
 * Экран: полоса счётчиков-отборов → список фирм → карточка фирмы. На широком экране открытая карточка встаёт справа,
 * а список сжимается до колонки слева (переключать фирмы — одним щелчком); на узком — карточка вместо списка.
 */
const MODE = {
  ok: ['оплачено', 'ok'], warn: ['скоро оплата', 'warn'], grace: ['просрочено', 'danger'],
  readonly: ['только просмотр', 'danger'], suspended: ['приостановлена', 'danger'],
};
const TASK_ST = { queued: 'ждёт', sent: 'отправлена', running: 'выполняется', done: 'готово', error: 'ошибка' };
// Разрешение на обновление: что с ним стало
const OFFER_ST = { offered: 'ждёт фирму', installed: 'установлено', withdrawn: 'отозвано', replaced: 'заменено' };
const blank = () => ({ name: '', code: '', domain: '', channel: 'main', plan: 'Стандарт', fee: '', paid_until: '', grace_days: 0, issue_admin: true, blocked: false, all_systems: false, selected_systems: [],
  seats: { admin: 1, office: 3, install: 2, shop: 3 }, modules: { shop: true }, contact_name: '', contact_phone: '', contact_email: '',
  provision: false, admin_login: 'admin', admin_name: 'Администратор' });
// Счётчики над списком — они же отборы
const isStop = (c) => c.status === 'suspended' || c.pay.mode === 'suspended';
const FILTERS = [
  { v: 'all', t: 'фирм', h: 'Все фирмы', test: () => true },
  { v: 'online', t: 'на связи', tone: 'ok', h: 'Выходили на связь за последние 15 минут', test: (c) => c.online },
  { v: 'soon', t: 'скоро оплата', tone: 'warn', h: 'Срок оплаты подходит', test: (c) => c.pay.mode === 'warn' },
  { v: 'late', t: 'просрочено', tone: 'danger', h: 'Оплата просрочена: льготные дни или только просмотр', test: (c) => ['grace', 'readonly'].includes(c.pay.mode) },
  { v: 'stop', t: 'приостановлено', tone: 'danger', h: 'Доступ закрыт: вручную или истёк срок лицензии', test: isStop },
];

export default {
  name: 'ControlView',
  template: `
    <div class="ctl" :class="{ 'is-split': !!(cur || nf || upd) }">
      <p v-if="error" class="alert alert--error" style="white-space: pre-line">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <dialog ref="keyBox" aria-labelledby="key-title" @cancel.prevent="closeKey" style="box-sizing:border-box;width:min(450px,calc(100vw - 24px));max-height:90dvh;overflow:auto;border:1px solid #cbd5e1;border-radius:16px;padding:20px;margin:auto;color:#17283d;background:white;box-shadow:0 0 0 100vmax #10203477,0 18px 55px #07183242">
        <div v-if="keyData" style="display:grid;gap:12px;overflow-wrap:anywhere">
          <strong id="key-title" style="font-size:19px">{{keyData.password?'Данные для входа':'Выдать временный пароль?'}}</strong>
          <div>{{keyData.company}} · <b>{{keyData.login}}</b></div>
          <template v-if="keyData.password">
            <div style="padding:14px;border-radius:10px;background:#f0f6fc;display:grid;gap:5px;user-select:text">
              <span class="small">Ссылка для входа</span><b>{{keyData.url}}</b>
              <span class="small">Логин</span><code>{{keyData.login}}</code>
              <span class="small">Временный пароль</span><code style="font-size:19px;font-weight:700;user-select:all">{{keyData.password}}</code>
            </div>
            <div role="status" :style="{color:keyData.status==='done'?'#116345':keyData.status==='error'?'#a32222':'#85540a'}">
              {{keyData.status==='done'?'Готово. Можно передать клиенту.':keyData.status==='error'?'Пароль не установлен. Проверьте «Команды».':'Ждём подтверждения сайта. Передайте данные после статуса «Готово» в «Командах».'}}
            </div>
            <button class="btn" v-if="keyData.status!=='error'" @click="copyKey" style="height:auto;white-space:normal;padding:10px">Скопировать всё для клиента</button>
            <span role="status" v-if="keyData.copied">Скопировано. При первом входе клиент сменит пароль.</span>
            <label v-if="keyData.manual">Выделенный текст можно скопировать вручную
              <textarea readonly ref="keyText" aria-label="Текст для клиента" rows="6" style="width:100%" :value="clientText" @click="$event.target.select()" spellcheck="false" autocomplete="off"></textarea>
            </label>
            <span class="small">После закрытия посмотреть этот пароль повторно нельзя.</span>
            <button class="btn btn--ghost" @click="closeKey">Закрыть и скрыть пароль</button>
          </template>
          <template v-else>
            <div>{{keyData.url}}</div>
            <div>После подтверждения сайтом прежний пароль перестанет действовать. При входе потребуется сменить временный пароль.</div>
            <span role="alert" v-if="keyData.error">{{keyData.error}}</span>
            <div class="btn-row"><button class="btn btn--ghost" :disabled="busy" @click="closeKey">Отмена</button>
              <button class="btn" :disabled="busy" @click="issueKey">{{busy?'Отправляем…':'Подтвердить выдачу'}}</button></div>
          </template>
        </div>
      </dialog>

      <template v-if="d">
        <!-- Полоса: счётчики-отборы, поиск, действия -->
        <div class="ctl-bar">
          <div class="ctl-filters">
            <button v-for="f in FILTERS" :key="f.v" type="button" class="dn-chip" :class="[{ 'is-on': flt === f.v }, f.tone && counts[f.v] ? 'dn-chip--' + f.tone : '']" :title="f.h" @click="flt = f.v"><b>{{ counts[f.v] }}</b>{{ f.t }}</button>
          </div>
          <input v-if="d.data.length > 5" class="ctl-find" type="search" v-model.trim="find" placeholder="Фирма или сайт" aria-label="Поиск фирмы">
          <span class="ctl-fee" title="Аренда всех фирм в месяц">{{ money(d.summary.fee) }}<small> / мес</small></span>
          <button class="btn btn--sm btn--ghost" :disabled="busy" title="Обновить список" @click="load">↻</button>
          <button class="btn btn--sm btn--ghost" :class="{ 'is-on': !!upd }" :disabled="busy" title="Разрешить выбранным фирмам обновиться до версии" @click="startUpd()">⬆ Обновления фирм<small v-if="offered" class="ctl-badge" title="Фирм с разрешённым, но ещё не установленным обновлением">{{ offered }}</small></button>
          <button class="btn btn--sm" :disabled="busy" @click="startNew">＋ Новая фирма</button>
        </div>
        <p class="statline ctl-self">
          <span>{{ d.self.name }}: <b>{{ ver(d.release) }}</b> · сборка <b>{{ d.self.stats.version || '—' }}</b> <code v-if="d.self.stats.update && d.self.stats.update.sha">{{ d.self.stats.update.sha }}</code>, ветка <b>{{ d.self.channel }}</b></span>
          <span>GitHub: main <code>{{ head('main') }}</code> · release <code>{{ head('release') }}</code></span>
          <span v-if="d.provision" :class="{ 'is-ok': d.runner.alive }">скрипт сервера: <b>{{ d.runner.alive ? 'работает' : (d.runner.at ? 'был ' + dtm(d.runner.at) : 'не запускался') }}</b></span>
          <button v-for="site in freeSites" :key="site" class="btn btn--xs btn--ghost" title="Подключить подготовленный сайт" @click="pickSite(site)">＋ {{ site }}.proplex.kz</button>
        </p>
        <p class="muted small adm-about">Фирмы сами сообщают о себе каждые 5 минут, пока ими пользуются или пока работает их планировщик.
          Щелчок по строке открывает карточку фирмы; ↗ — сайт фирмы, ⏸ и ▶ — приостановить или открыть доступ.</p>

        <div class="ctl-body">
          <!-- Список фирм: при открытой карточке сжимается до колонки слева -->
          <div class="card ctl-list">
            <div class="ctl-scroll">
              <table class="table table--dense ctl-table">
                <thead><tr><th>Фирма</th><th class="c ctl-x">Версия</th><th class="c ctl-x">Оплачено до</th><th class="c ctl-x">Места</th>
                  <th class="c ctl-x ctl-hide-sm">Заказы</th><th class="c ctl-x ctl-hide-sm">База · копия</th><th class="c">Статус</th><th class="ctl-x"></th></tr></thead>
                <tbody>
                  <tr v-for="c in rows" :key="c.id" :class="{ 'is-on': cur && cur.id === c.id }" @click="open(c.id)">
                    <td><span class="ctl-name"><span class="ctl-dot" :class="{ 'is-on': c.online }" :title="c.last_seen_at ? 'на связи: ' + dtm(c.last_seen_at) : 'ещё не выходила на связь'"></span>
                      <b>{{ c.name }}</b><small>{{ c.domain || c.code }}<template v-if="!c.online"> · {{ c.last_seen_at ? ago(c.last_seen_at) + ' назад' : 'связи не было' }}</template></small></span></td>
                    <td class="c ctl-x"><template v-if="c.last_seen_at">{{ c.label ? ver(c) : 'Версия ' + (c.ui_release || 1) }}</template><span v-else class="muted">—</span>
                      <small v-if="c.offer" class="ctl-sub text-ok" :title="'Разрешено ' + dtm(c.offer.created_at) + ' — фирма ещё не обновилась'">разрешена {{ c.offer.label ? 'V ' + c.offer.label : c.offer.sha }}</small>
                      <small class="ctl-sub"><template v-if="c.version">сборка {{ c.version }} · </template>{{ c.channel }}<span v-if="c.behind" class="text-warn" :title="c.manual ? 'обновляется кнопкой у фирмы или командой отсюда' : 'обновится сама'"> · есть новее</span><span v-if="c.update_error" class="text-danger" :title="c.update_msg || ''"> · ошибка</span></small></td>
                    <td class="c ctl-x"><span :class="tone(c.pay.mode)">{{ c.paid_until ? date(c.paid_until) : 'без срока' }}</span>
                      <small v-if="c.pay.days_left !== null" class="ctl-sub">{{ c.pay.days_left >= 0 ? 'осталось ' + c.pay.days_left + ' дн.' : 'просрочено ' + (-c.pay.days_left) + ' дн.' }}</small></td>
                    <td class="c ctl-x"><span class="ctl-seats"><span v-for="g in d.groups" :key="g.g" :class="seatCls(c, g.g)" :title="g.t + ': занято / лимит'">{{ short(g.g) }} {{ c.used ? c.used[g.g] : '·' }}/{{ c.seats[g.g] ?? '∞' }}</span></span></td>
                    <td class="c ctl-x ctl-hide-sm">{{ c.orders ? num(c.orders.total) : '—' }}<small v-if="c.orders && c.orders.month" class="ctl-sub">+{{ c.orders.month }} за месяц</small></td>
                    <td class="c ctl-x ctl-hide-sm">{{ c.db_bytes ? mb(c.db_bytes) : '—' }}
                      <small v-if="c.backups && c.backups.last" class="ctl-sub" :class="{ 'text-danger': old(c.backups.last) }" title="Последняя резервная копия базы">копия {{ date(c.backups.last) }}</small></td>
                    <td class="c"><span class="pill pill--xs" :class="statusPill(c)">{{ statusText(c) }}</span>
                      <small class="ctl-sub ctl-only-split" :class="tone(c.pay.mode)">{{ c.paid_until ? 'до ' + date(c.paid_until) : 'без срока' }}</small></td>
                    <td class="ctl-x ctl-acts nowrap" @click.stop>
                      <a v-if="c.domain" class="btn btn--ghost btn--xs" :href="'https://' + c.domain" target="_blank" rel="noopener" title="Открыть сайт фирмы">↗</a>
                      <button v-if="c.status === 'suspended'" class="btn btn--ghost btn--xs" :disabled="busy" title="Открыть доступ" @click="setAccess(c, 'active')">▶</button>
                      <button v-else-if="c.status === 'active'" class="btn btn--ghost btn--xs" :disabled="busy" title="Приостановить доступ" @click="setAccess(c, 'suspended')">⏸</button>
                    </td>
                  </tr>
                  <tr v-if="!rows.length" class="ctl-none"><td colspan="8" class="muted c">{{ d.data.length ? 'Таких фирм нет — снимите отбор.' : 'Фирм ещё нет — «＋ Новая фирма».' }}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Новая фирма -->
          <div v-if="nf" class="card card--accent ctl-card">
            <div class="card__head"><h2 class="card__title">Новая фирма</h2><button class="btn btn--sm btn--ghost" title="Закрыть" @click="nf = null">✕</button></div>
            <div class="ctl-grid">
              <label class="field"><span>Фирма</span><input v-model="nf.name" placeholder="ТОО «Окна»"><small v-if="fe.name" class="text-danger">{{ fe.name }}</small></label>
              <label class="field"><span>Поддомен <small class="muted">{{ nf.domain || 'okna.proplex.kz' }}</small></span><input v-model="nf.code" placeholder="okna" maxlength="30" @input="autoDomain" autocapitalize="none"><small v-if="fe.code || fe.domain" class="text-danger">{{ fe.code || fe.domain }}</small></label>
              <label class="field"><span title="По эту дату включительно">Лицензия до (включительно)</span><input v-model="nf.paid_until" type="date" required></label>
              <label class="field"><span>Логин администратора</span><input v-model="nf.admin_login"><small v-if="fe.admin_login" class="text-danger">{{ fe.admin_login }}</small></label>
              <label class="field"><span>Имя администратора</span><input v-model="nf.admin_name"></label>
              <label class="ctl-check ctl-check--wide"><input v-model="nf.blocked" type="checkbox"> Закрыть доступ до готовности</label>
            </div>
            <div class="dn-sect">Профильные системы <small>{{ nf.all_systems ? 'все' : 'выбрано ' + nf.selected_systems.length }}</small>
              <label class="ctl-check ctl-check--in"><input v-model="nf.all_systems" type="checkbox"> Все, включая будущие</label>
              <input v-if="!nf.all_systems" class="ctl-find" type="search" v-model.trim="search" aria-label="Поиск профильных систем" placeholder="Бренд, название или код"></div>
            <div v-if="!nf.all_systems" class="ctl-brands">
              <section v-for="g in availableGroups" :key="g.brand">
                <label class="ctl-brand"><input type="checkbox" :checked="g.on === g.items.length" :indeterminate.prop="g.on > 0 && g.on < g.items.length" @change="toggleBrand(g, $event.target.checked, true)"> <b>{{ g.brand }}</b><small>{{ g.on }} из {{ g.items.length }}</small></label>
                <div class="ctl-checks ctl-checks--flat">
                  <label v-for="p in g.items" :key="p.code"><input type="checkbox" :value="p.code" v-model="nf.selected_systems"> {{ p.name }} <small class="muted">{{ p.code }}</small></label>
                </div>
              </section>
              <span v-if="!availableGroups.length" class="muted small ctl-brands__none">Совпадений нет</span>
            </div>
            <details class="fold"><summary>Тариф, места и контакты <small>{{ nf.plan || 'без тарифа' }} · {{ nf.channel }}</small></summary>
              <div class="ctl-grid">
                <label class="field"><span>Обновления</span><select v-model="nf.channel"><option v-for="(t, k) in d.channels" :key="k" :value="k">{{ t }}</option></select></label>
                <label class="field"><span>Тариф</span><input v-model="nf.plan"></label>
                <label class="field"><span>Аренда в месяц, ₸</span><input v-model="nf.fee" type="number" min="0" step="1000"></label>
              </div>
              <div class="dn-sect">Места по лицензии <small>пусто — без ограничения</small></div>
              <div class="ctl-grid ctl-grid--seats">
                <label v-for="g in d.groups" :key="g.g" class="field"><span>{{ g.t }}</span><input v-model="nf.seats[g.g]" type="number" min="0" placeholder="∞"></label>
                <label class="ctl-check"><input v-model="nf.modules.shop" type="checkbox"> Модуль «Цех»</label>
              </div>
              <div class="ctl-grid">
                <label class="field"><span>Контакт фирмы</span><input v-model="nf.contact_name"></label>
                <label class="field"><span>Телефон</span><input v-model="nf.contact_phone"></label>
                <label class="field"><span>Почта для напоминаний</span><input v-model="nf.contact_email" type="email"><small v-if="fe.contact_email" class="text-danger">{{ fe.contact_email }}</small></label>
              </div>
            </details>
            <div class="btn-row"><button class="btn btn--sm" :disabled="busy" @click="create">Создать фирму и выдать доступ</button>
              <small class="muted ctl-hint">Для подготовленного сайта с отдельной базой. Пароль появится один раз: передайте его после подтверждения от сайта. При первом входе его потребуется сменить.</small></div>
          </div>

          <!-- Обновления фирм: владелец разрешает версию выбранным фирмам, фирма ставит её сама -->
          <div v-if="upd" class="card card--accent ctl-card">
            <div class="card__head"><h2 class="card__title">Обновления фирм <small class="muted">кому разрешить версию</small></h2><button class="btn btn--sm btn--ghost" title="Закрыть" @click="upd = null">✕</button></div>
            <p class="muted small ctl-upd__about">Фирмы сами не обновляются. Отметьте фирмы и разрешите им версию — администратор фирмы увидит её у себя в течение минуты (если сайт фирмы не ответил сразу — до 5 минут) и обновится
              кнопкой, когда ему удобно: «Обновить» или «Позже». Версия закрепляется: фирма получит именно её, даже если WIN уйдёт вперёд.</p>
            <p v-if="!d.release.sha" class="alert alert--error">Версия WIN сейчас не готова к выдаче: идёт установка или база ещё обновляется. Повторите через минуту.</p>
            <div class="ctl-grid">
              <label class="field ctl-upd__ver"><span>Версия</span><select v-model="upd.sha">
                <option v-for="v in updVersions" :key="v.sha" :value="v.sha">{{ ver(v) }}{{ v.build ? ' · сборка ' + v.build : '' }} · {{ v.sha }}{{ v.now ? ' — стоит на WIN' : ' — разрешалась раньше' }}</option></select></label>
              <label class="field ctl-upd__note"><span>Сообщение фирмам <small class="muted">необязательно</small></span><input v-model="upd.note" maxlength="1000" placeholder="Например: обновитесь до пятницы"></label>
            </div>
            <p v-if="updVer && updVer.title" class="small ctl-upd__title">Что в версии: {{ updVer.title }}</p>
            <div class="ctl-scroll ctl-upd__box">
              <table class="table table--dense ctl-upd">
                <thead><tr><th class="c ctl-upd__chk"><input type="checkbox" :checked="updAll" :indeterminate.prop="!updAll && upd.ids.length > 0" aria-label="Все фирмы" @change="updToggleAll($event.target.checked)"></th>
                  <th>Фирма</th><th class="c">Стоит сейчас</th><th class="c">Разрешение</th></tr></thead>
                <tbody>
                  <tr v-for="c in d.data" :key="c.id" :class="{ 'is-dim': !!updWhy(c) && !c.offer }">
                    <td class="c ctl-upd__chk"><input type="checkbox" :value="c.id" v-model="upd.ids" :disabled="!!updWhy(c) && !c.offer" :aria-label="c.name"></td>
                    <td><span class="ctl-name"><span class="ctl-dot" :class="{ 'is-on': c.online }"></span><b>{{ c.name }}</b><small>{{ c.domain || c.code }}</small></span>
                      <small v-if="updWhy(c)" class="ctl-upd__why">{{ updWhy(c) }}</small>
                      <span v-if="updForce(c)" class="ctl-upd__once">
                        <small v-if="updSync(c)" class="text-ok">команда установки отправлена — фирма получит её при следующей связи (до 5 минут)</small>
                        <span v-else-if="syncAsk === c.id" class="ctl-upd__ask" role="alertdialog" :aria-label="'Установить версию на ' + c.name">
                          <b>Установить на {{ c.name }} ({{ c.domain }}) версию {{ ver(d.release) }} без запроса сотрудникам фирмы?</b>
                          <small>Перед заменой делается резервная копия. Программа у фирмы будет недоступна 1–3 минуты.<template v-if="c.protocol < 4"> Это нужно один раз: дальше фирма получает обновления по вашему разрешению.</template></small>
                          <span class="btn-row"><button class="btn btn--xs" :disabled="busy" @click="syncOnce(c)">Да, установить</button>
                            <button class="btn btn--xs btn--ghost" :disabled="busy" @click="syncAsk = 0">Отмена</button></span>
                        </span>
                        <button v-else class="btn btn--xs" :class="{ 'btn--ghost': c.protocol >= 4 }" :disabled="busy || !d.release.sha" @click="syncAsk = c.id">{{ 'Установить ' + (d.release.label ? 'V ' + d.release.label : ver(d.release)) + (c.protocol < 4 ? ' один раз' : ' без согласия фирмы') }}</button>
                      </span></td>
                    <td class="c">{{ c.last_seen_at ? ver(c) : '—' }}<small v-if="c.version" class="ctl-sub">сборка {{ c.version }}<template v-if="c.sha"> · {{ c.sha }}</template></small></td>
                    <td class="c"><template v-if="c.offer"><span class="text-ok">{{ c.offer.label ? 'V ' + c.offer.label : c.offer.sha }}</span><small class="ctl-sub">ждёт фирму с {{ dtm(c.offer.created_at) }}</small></template>
                      <template v-else-if="c.offer_last"><span class="muted">{{ OFFER_ST[c.offer_last.status] || c.offer_last.status }}</span><small class="ctl-sub">{{ c.offer_last.label ? 'V ' + c.offer_last.label : c.offer_last.sha }} · {{ dtm(c.offer_last.closed_at || c.offer_last.created_at) }}</small></template>
                      <span v-else class="muted">—</span></td>
                  </tr>
                  <tr v-if="!d.data.length"><td colspan="4" class="muted c">Фирм ещё нет.</td></tr>
                </tbody>
              </table>
            </div>
            <div v-if="offerAsk" class="ctl-upd__ask ctl-upd__ask--wide" role="alertdialog" :aria-label="offerAsk === 'give' ? 'Разрешить обновление' : 'Отозвать разрешение'">
              <b v-if="offerAsk === 'give'">Разрешить обновление до {{ updVer ? ver(updVer) : '' }}?</b>
              <b v-else>Отозвать разрешение на обновление?</b>
              <small>{{ (offerAsk === 'give' ? updCan : updOff).map((c) => c.name + (c.domain ? ' — ' + c.domain : '')).join(' · ') || 'Фирмы не отмечены' }}</small>
              <small v-if="offerAsk === 'give'">Фирма увидит версию в течение минуты и обновится сама, когда ей удобно.</small>
              <small v-else>Кнопка «Обновить» у фирмы пропадёт при следующей связи (до 5 минут).</small>
              <span class="btn-row">
                <button class="btn btn--xs" :disabled="busy || !(offerAsk === 'give' ? updCan : updOff).length" @click="offerAsk === 'give' ? sendOffer() : dropOffer()">{{ offerAsk === 'give' ? 'Да, разрешить' : 'Да, отозвать' }}</button>
                <button class="btn btn--xs btn--ghost" :disabled="busy" @click="offerAsk = ''">Отмена</button></span>
            </div>
            <div v-else class="btn-row">
              <button class="btn btn--sm" :disabled="busy || !updCan.length || !upd.sha || !d.release.sha && updVer && updVer.now" @click="offerAsk = 'give'">Разрешить обновление · {{ updCan.length }}</button>
              <button class="btn btn--sm btn--ghost" :disabled="busy || !updOff.length" @click="offerAsk = 'drop'">Отозвать разрешение · {{ updOff.length }}</button>
              <small class="muted ctl-hint">Галочка — только тем, кому даёте версию; остальные её не увидят. Кнопка «Установить…» в строке фирмы ставит версию WIN без согласия фирмы (фирме со старой программой — один раз).</small>
            </div>
            <div v-if="upd.skipped.length" class="alert alert--error ctl-upd__skip"><b>Не выдано:</b>
              <span v-for="x in upd.skipped" :key="x.id">{{ x.name }} — {{ x.why }}</span></div>
          </div>

          <!-- Карточка фирмы -->
          <div v-if="cur" class="card ctl-card">
            <div class="card__head"><h2 class="card__title">{{ cur.name }}
                <a v-if="cur.domain" class="ctl-site" :href="'https://' + cur.domain" target="_blank" rel="noopener" title="Открыть сайт фирмы">{{ cur.domain }} ↗</a><small v-else class="muted">{{ cur.code }}</small>
                <span class="pill pill--xs" :class="statusPill(cur)">{{ statusText(cur) }}</span></h2>
              <span class="btn-row btn-row--tight">
                <button class="btn btn--sm btn--ghost" :disabled="busy" title="Обновить данные фирмы" @click="open(cur.id, true)">↻</button>
                <button class="btn btn--sm btn--ghost" title="Закрыть карточку" @click="cur = null">✕</button>
              </span></div>
            <p v-if="lockNote" class="alert alert--error ctl-note"><span>{{ lockNote }}</span>
              <button v-if="cur.status === 'suspended'" class="btn btn--xs" :disabled="busy" @click="setAccess(cur, 'active')">▶ Открыть доступ</button></p>
            <!-- Состояние сайта фирмы: приходит от неё при связи -->
            <div class="dn-kv">
              <div :title="cur.last_seen_at ? dtm(cur.last_seen_at) : ''"><span>Связь</span><b :class="{ 'text-ok': cur.online }">{{ cur.last_seen_at ? (cur.online ? 'на связи' : ago(cur.last_seen_at) + ' назад') : 'ещё не было' }}</b></div>
              <div><span>Версия · сборка</span><b>{{ cur.last_seen_at ? (cur.label ? ver(cur) : 'интерфейс ' + (cur.ui_release || 1)) + ' · ' + (cur.version || '—') : '—' }} <code v-if="cur.sha">{{ cur.sha.slice(0, 7) }}</code></b></div>
              <div :title="cur.protocol ? 'Обновляется по вашему разрешению («Обновления фирм») или по команде отсюда' : 'Обновляется сама, ветка ' + cur.channel"><span>Обновления</span>
                <b v-if="cur.offer" class="text-ok">разрешена {{ cur.offer.label ? 'V ' + cur.offer.label : cur.offer.sha }}<small> · ждёт фирму</small></b>
                <b v-else-if="cur.available || cur.behind" class="text-warn">есть новее<small v-if="cur.available && cur.available.version"> · {{ cur.available.version }}</small></b>
                <b v-else>{{ cur.protocol ? 'по команде' : cur.channel }}</b></div>
              <div><span>Сотрудников</span><b>{{ cur.users ?? '—' }}</b></div>
              <div><span>Последний вход</span><b>{{ cur.last_login ? dtm(cur.last_login) : '—' }}</b></div>
              <div><span>Заказов</span><b>{{ cur.orders ? num(cur.orders.total) : '—' }}<small v-if="cur.orders"> · +{{ cur.orders.month }} за мес.</small></b></div>
              <div><span>Последний заказ</span><b>{{ cur.orders && cur.orders.last ? date(cur.orders.last) : '—' }}</b></div>
              <div><span>База</span><b>{{ cur.db_bytes ? mb(cur.db_bytes) : '—' }}</b></div>
              <div><span>Копий базы</span><b>{{ cur.backups ? cur.backups.count : '—' }}<small v-if="cur.backups"> · {{ mb(cur.backups.bytes) }}</small></b></div>
              <div><span>Последняя копия</span><b :class="{ 'text-danger': cur.backups && old(cur.backups.last) }">{{ cur.backups && cur.backups.last ? dtm(cur.backups.last) : '—' }}</b></div>
              <div><span>Архив PDF</span><b>{{ cur.archive ? (cur.archive.enabled ? num(cur.archive.count) : 'выключен') : '—' }}<small v-if="cur.archive && cur.archive.enabled"> · {{ mb(cur.archive.bytes) }}</small></b></div>
              <div><span>Диск свободно</span><b>{{ cur.disk_free ? mb(cur.disk_free) : '—' }}</b></div>
              <div><span>PHP</span><b>{{ cur.php || '—' }}</b></div>
              <div v-if="cur.docroot || cur.db_name" class="dn-kv__wide"><span>Папка · база данных</span><b>{{ [cur.docroot, cur.db_name].filter(Boolean).join(' · ') }}</b></div>
            </div>
            <p v-if="cur.update_msg" class="alert alert--error">Последнее обновление не удалось: {{ cur.update_msg }}</p>
            <div class="seg seg--sm ctl-tabs">
              <button v-for="t in TABS" :key="t.v" :class="{ 'is-active': tab === t.v }" @click="tab = t.v">{{ t.t }}<small v-if="t.v === 'cmd' && waiting" class="ctl-badge" title="Команды ждут связи">{{ waiting }}</small></button>
            </div>

            <!-- Лицензия, места и оплата -->
            <div v-if="tab === 'lic'" class="ctl-two">
              <div class="ctl-col">
                <div class="ctl-grid">
                  <label class="field"><span>Фирма</span><input v-model="ed.name"></label>
                  <label class="field"><span>Тариф</span><input v-model="ed.plan"></label>
                  <label class="field"><span>Аренда в месяц, ₸</span><input v-model="ed.fee" type="number" min="0" step="1000"></label>
                  <label class="field"><span>Обновления</span><select v-model="ed.channel"><option v-for="(t, k) in d.channels" :key="k" :value="k">{{ t }}</option></select></label>
                  <label class="field"><span>Оплачено до</span><input v-model="ed.paid_until" type="date"></label>
                  <label class="field"><span>Доступ</span><select v-model="ed.status" :disabled="cur.status === 'new'">
                    <option value="active">работает</option><option value="suspended">приостановлен (только скачать данные)</option></select></label>
                  <label class="ctl-check ctl-check--wide" title="На следующий день после срока вход закрывается полностью. Без галочки — льготные дни, затем «только просмотр»"><input type="checkbox" v-model="ed.modules.strict_expiry"> Закрыть вход после срока</label>
                  <label v-if="!ed.modules.strict_expiry" class="field"><span title="Дней после срока до «только просмотр»">Льготных дней</span><input v-model.number="ed.grace_days" type="number" min="0" max="90"></label>
                </div>
                <div class="dn-sect">Места по лицензии <small>занято из лимита · пусто — без ограничения</small></div>
                <div class="ctl-grid ctl-grid--seats">
                  <label v-for="g in d.groups" :key="g.g" class="field"><span>{{ g.t }}</span>
                    <span class="ctl-seat" title="Выключенные сотрудники место не занимают"><b :class="seatCls(cur, g.g)">{{ cur.used ? cur.used[g.g] : '—' }}</b><i>из</i><input v-model="ed.seats[g.g]" type="number" min="0" placeholder="∞"></span></label>
                  <label class="ctl-check"><input v-model="ed.modules.shop" type="checkbox"> Модуль «Цех»</label>
                </div>
                <label class="field"><span>Сообщение администратору фирмы <small class="muted">(видит над страницей)</small></span><input v-model="ed.notice" maxlength="500"></label>
                <div class="ctl-grid">
                  <label class="field"><span>Контакт</span><input v-model="ed.contact_name"></label>
                  <label class="field"><span>Телефон</span><input v-model="ed.contact_phone"></label>
                  <label class="field"><span>Почта для напоминаний</span><input v-model="ed.contact_email" type="email"></label>
                </div>
                <label class="field"><span>Заметка <small class="muted">(видна только здесь)</small></span><textarea v-model="ed.note" rows="2"></textarea></label>
                <div class="btn-row"><button class="btn btn--sm" :disabled="busy" @click="save">Сохранить</button>
                  <small class="muted ctl-hint">Фирма получит лицензию при следующей связи (до 5 минут).</small></div>
              </div>
              <div class="ctl-col">
                <div class="dn-sect">Оплата <small>до <b :class="tone(cur.pay.mode)">{{ cur.paid_until ? date(cur.paid_until) : 'без срока' }}</b><template v-if="cur.pay.days_left !== null"> · {{ cur.pay.days_left >= 0 ? 'осталось ' + cur.pay.days_left + ' дн.' : 'просрочено ' + (-cur.pay.days_left) + ' дн.' }}</template></small></div>
                <div class="ctl-pay">
                  <label class="field"><span>Дата оплаты</span><input v-model="pay.paid_on" type="date"></label>
                  <label class="field"><span>Сумма, ₸</span><input v-model="pay.amount" type="number" min="0" step="1000"></label>
                  <label class="field"><span>Месяцев</span><input v-model.number="pay.months" type="number" min="0" max="36"></label>
                  <label class="field ctl-pay__note"><span>Заметка</span><input v-model="pay.note" placeholder="Kaspi, счёт №…"></label>
                  <button class="btn btn--sm" :disabled="busy" @click="addPay">Записать</button>
                </div>
                <div class="ctl-quick" title="Срок продлится от прежней даты, а если она прошла — от сегодня"><span class="muted">Быстро:</span>
                  <button v-for="n in [1, 3, 6, 12]" :key="n" type="button" class="dn-chip dn-chip--sm" :class="{ 'is-on': pay.months === n }" @click="payMonths(n)">{{ n }} мес</button></div>
                <p class="muted small adm-about">Запись оплаты с числом месяцев продлевает «Оплачено до»: от прежней даты, а если она прошла — от сегодня. 0 месяцев — только запись, срок не меняется.</p>
                <div class="dn-scroll ctl-box">
                  <table class="table table--dense">
                    <thead><tr><th class="c">Дата</th><th class="c">Сумма</th><th class="c">Мес</th><th class="c">До</th><th></th></tr></thead>
                    <tbody>
                      <tr v-for="p in cur.payments" :key="p.id" :title="[p.note, p.created_by].filter(Boolean).join(' · ')"><td class="c nowrap">{{ date(p.paid_on) }}</td><td class="c nowrap">{{ money(p.amount) }}</td><td class="c">{{ p.months || '—' }}</td>
                        <td class="c nowrap">{{ p.period_to ? date(p.period_to) : '—' }}</td>
                        <td class="nowrap r"><button class="btn btn--ghost btn--xs" :disabled="busy" title="Удалить запись об оплате" @click="delPay(p)">✕</button></td></tr>
                      <tr v-if="!cur.payments.length"><td colspan="5" class="muted c">Оплат ещё нет</td></tr>
                    </tbody>
                  </table>
                </div>
                <div class="dn-sect">Напоминания <small>{{ d.mail ? 'письмом на почту фирмы' : 'в программе у администратора фирмы' }}</small>
                  <button class="btn btn--xs btn--ghost" :disabled="busy" @click="remind">Напомнить сейчас</button></div>
                <p class="muted small adm-about">Сами — за 10, 5, 3, 1 день и в день оплаты, после срока — раз в 3 дня.
                  {{ d.mail ? 'Письмо уходит на почту фирмы.' : 'Почта для писем не настроена (CONTROL_MAIL_FROM) — напоминание видит администратор фирмы над страницей программы.' }}</p>
                <div v-if="cur.reminders.length" class="dn-scroll ctl-box ctl-box--sm">
                  <table class="table table--dense">
                    <tbody><tr v-for="(r, i) in cur.reminders" :key="i" :title="r.note"><td class="c nowrap">{{ dtm(r.sent_at) }}</td><td class="nowrap">{{ remindKind(r.kind) }}</td>
                      <td class="nowrap">{{ ({ email: 'письмо', email_fail: 'письмо не ушло', list: 'в программе' })[r.channel] || r.channel }}</td></tr></tbody>
                  </table>
                </div>
              </div>
            </div>

            <!-- Системы и права -->
            <template v-else-if="tab === 'access'">
              <p v-if="!cur.protocol" class="muted small">Подключите сайт: «Команды» → «Подключение». После первого обмена здесь появятся системы фирмы.</p>
              <template v-else>
                <div class="dn-sect">Профильные системы <small>{{ allProfiles ? 'все, включая будущие' : 'разрешено ' + ed.modules.systems.length + ' из ' + (cur.profiles || []).length }}</small>
                  <label class="ctl-check ctl-check--in"><input type="checkbox" v-model="allProfiles"> Все, включая будущие</label>
                  <input v-if="!allProfiles" class="ctl-find" type="search" placeholder="Поиск системы" aria-label="Поиск системы" v-model="search"></div>
                <template v-if="!allProfiles">
                  <div class="ctl-brands">
                    <section v-for="g in shownGroups" :key="g.brand">
                      <label class="ctl-brand" title="Отметить или снять весь бренд"><input type="checkbox" :checked="g.on === g.items.length" :indeterminate.prop="g.on > 0 && g.on < g.items.length" @change="toggleBrand(g, $event.target.checked, false)"> <b>{{ g.brand }}</b><small>{{ g.on }} из {{ g.items.length }}</small></label>
                      <div class="ctl-checks ctl-checks--flat">
                        <label v-for="p in g.items" :key="p.code"><input type="checkbox" v-model="ed.modules.systems" :value="p.code"> {{ p.name }} <small class="muted">{{ p.code }}{{ +p.active ? '' : ' · выключена в базе' }}</small></label>
                      </div>
                    </section>
                    <span v-if="!shownGroups.length" class="muted small ctl-brands__none">Совпадений нет</span>
                  </div>
                  <small class="muted">Снятые системы недоступны также при пересчёте старых изделий.</small>
                </template>
                <div class="dn-sect">Фурнитура <small>{{ allHw ? 'все бренды, включая будущие' : 'разрешено ' + ed.modules.hw_brands.length + ' из ' + hwList.length }}</small>
                  <label class="ctl-check ctl-check--in"><input type="checkbox" v-model="allHw"> Все бренды, включая будущие</label></div>
                <template v-if="!allHw">
                  <div class="ctl-checks">
                    <label v-for="b in hwList" :key="b"><input type="checkbox" v-model="ed.modules.hw_brands" :value="b"> {{ b }}</label>
                    <span v-if="!hwList.length" class="muted small">Брендов фурнитуры в программе нет</span>
                  </div>
                  <small class="muted">Наборы и комплекты снятых брендов пропадут из выбора и из пересчёта изделий. Наборы без бренда (свои наборы фирмы) остаются. Сайт фирмы должен быть обновлён до этой версии.</small>
                </template>
                <div class="dn-sect">Запретить для всей фирмы <small>запретов: {{ ed.modules.deny.length }} · отмеченное отключится и у администратора фирмы, остальное зависит от роли</small></div>
                <div class="ctl-checks ctl-checks--tall">
                  <label v-for="(name, key) in d.permissions" :key="key"><input type="checkbox" v-model="ed.modules.deny" :value="key"> {{ name }}</label>
                </div>
                <div class="btn-row"><button class="btn btn--sm" :disabled="busy || !canCmd" @click="saveAccess">Применить при следующей связи</button>
                  <small class="muted ctl-hint">Начинает действовать при следующей связи с сайтом фирмы — до 5 минут. С этого момента сервер фирмы отклоняет запрещённое сразу; уже открытые у сотрудников страницы покажут изменения после обновления страницы.</small></div>
              </template>
            </template>

            <!-- Сотрудники -->
            <template v-else-if="tab === 'staff'">
              <template v-if="cur.protocol && cur.staff">
                <div class="ctl-add">
                  <input v-model.trim="account.name" maxlength="120" placeholder="Имя сотрудника" aria-label="Имя нового сотрудника">
                  <input v-model.trim="account.login" maxlength="60" placeholder="Логин" aria-label="Логин нового сотрудника" autocomplete="off">
                  <select v-model="account.role" aria-label="Роль нового сотрудника"><option v-for="role in officeRoles" :key="role" :value="role">{{d.roles[role]}}</option></select>
                  <button class="btn btn--sm" :disabled="busy || !canCmd || cur.protocol<2 || !account.name || account.login.length<3" @click="staffCommand()">＋ Добавить</button>
                </div>
                <div class="dn-scroll ctl-box ctl-box--tall">
                  <table class="table table--dense ctl-staff ctl-wide"><thead><tr><th>Сотрудник</th><th>Роль</th><th>Вход</th><th></th></tr></thead>
                    <tbody><tr v-for="u in staff" :key="u.id" :class="{ 'is-off': !u.enabled }">
                      <td><b>{{u.name}}</b> <small class="muted">{{u.login}}</small></td>
                      <td><select v-if="officeRoles.includes(u.role)" v-model="u.role" :aria-label="'Роль '+u.login"><option v-for="role in officeRoles" :key="role" :value="role">{{d.roles[role]}}</option></select><span v-else>{{d.roles[u.role]}}</span></td>
                      <td><label class="ctl-check ctl-check--in"><input type="checkbox" v-model="u.active" :disabled="soleAdmin(u)"> {{soleAdmin(u)?'единственный администратор':u.active?'разрешён':'закрыт'}}</label></td>
                      <td class="nowrap r"><button class="btn btn--xs btn--ghost" :disabled="busy || !canCmd || cur.protocol<3 || !u.enabled || !u.active || u.role!==u.initial"
                          :title="cur.protocol<3?'Обновите сайт и дождитесь обмена с WIN':'Временный пароль для '+u.login" @click="askKey(u)">Выдать пароль</button>
                        <button class="btn btn--xs" :disabled="busy || !canCmd || (u.role===u.initial && u.active===u.enabled)" @click="staffCommand(u)">Применить</button></td>
                    </tr></tbody>
                  </table>
                </div>
                <small class="muted">Список на {{ cur.last_seen_at ? dtm(cur.last_seen_at) : '—' }}. Результат изменений появится в «Командах» после обмена с сайтом.</small>
              </template>
              <p v-else class="muted small">Список появится после подключения обновлённого сайта.</p>
            </template>

            <!-- Команды, подключение, удаление -->
            <template v-else>
              <div class="btn-row">
                <button class="btn btn--sm" :disabled="busy || !canCmd" title="Фирма увидит версию и обновится сама, когда ей удобно" @click="startUpd(cur.id)">⬆ Разрешить обновление…</button>
                <button v-if="cur.offer" class="btn btn--sm btn--ghost" :disabled="busy" @click="dropOffer(cur)">Отозвать разрешение {{ cur.offer.label ? 'V ' + cur.offer.label : cur.offer.sha }}</button>
              </div>
              <details v-if="cur.offers && cur.offers.length" class="fold"><summary>История разрешений <small>{{ cur.offers.length }}</small></summary>
                <table class="table table--dense ctl-wide">
                  <thead><tr><th>Версия</th><th class="c">Состояние</th><th class="c">Разрешено</th><th class="c">Закрыто</th><th class="ctl-hide-sm">Сообщение</th></tr></thead>
                  <tbody><tr v-for="o in cur.offers" :key="o.id">
                    <td>{{ ver(o) }}<small class="ctl-sub">{{ o.build ? 'сборка ' + o.build + ' · ' : '' }}{{ o.sha }}</small></td>
                    <td class="c"><span class="ctl-st" :class="'ctl-st--' + ({ offered: 'sent', installed: 'done', withdrawn: 'error', replaced: 'queued' }[o.status] || 'queued')">{{ OFFER_ST[o.status] || o.status }}</span></td>
                    <td class="c nowrap">{{ dtm(o.created_at) }}<small v-if="o.created_by" class="ctl-sub">{{ o.created_by }}</small></td>
                    <td class="c nowrap">{{ o.closed_at ? dtm(o.closed_at) : '—' }}</td><td class="small ctl-hide-sm">{{ o.note || '' }}</td>
                  </tr></tbody>
                </table>
              </details>
              <div class="btn-row">
                <button class="btn btn--sm btn--ghost" :disabled="busy || !canCmd" @click="cmd('backup')">Сделать резервную копию</button>
                <span v-if="cur.protocol && !d.supports_password_change" class="muted small">Проверьте установку версии WIN и обновление базы для смены временного пароля.</span>
                <button v-else class="btn btn--sm btn--ghost" :disabled="busy || !canCmd" @click="cmd(cur.protocol?'sync_version':'update')">{{cur.protocol?'Установить версию win.proplex.kz · '+(d.self.stats.update?.sha || '—'):'Обновить старую копию'}}</button>
                <small class="muted ctl-hint">Команда уходит при следующей связи (до 5 минут).</small>
              </div>
              <div class="ctl-add">
                <input v-model="ra.login" placeholder="Логин администратора" aria-label="Логин администратора">
                <input v-model="ra.name" placeholder="Имя (если создать нового)" aria-label="Имя нового администратора">
                <button class="btn btn--sm btn--ghost" :disabled="busy || !canCmd || cur.protocol<2 || !ra.login" @click="cmd('reset_admin')">Выдать новый пароль</button>
              </div>
              <p class="muted small adm-about">Для действующего сотрудника откройте «Сотрудники» → «Выдать пароль». Если здесь указать новый логин, будет создан администратор.</p>
              <div class="dn-scroll ctl-box ctl-box--tall">
                <table class="table table--dense ctl-wide">
                  <thead><tr><th>Задача</th><th class="c">Статус</th><th class="c">Создана</th><th>Результат</th><th></th></tr></thead>
                  <tbody><tr v-for="t in cur.tasks" :key="t.id">
                    <td>{{ t.title }}<small class="muted"> {{ t.runner === 'server' ? '· сервер' : '' }}</small></td>
                    <td class="c"><span class="ctl-st" :class="'ctl-st--' + t.status">{{ TASK_ST[t.status] || t.status }}</span></td>
                    <td class="c nowrap" :title="t.created_by || ''">{{ dtm(t.created_at) }}</td>
                    <td class="small"><details v-if="t.result && t.result.includes('\\n')"><summary>{{ t.result.split('\\n').pop() }}</summary><pre class="ctl-log">{{ t.result }}</pre></details><span v-else>{{ t.result || '' }}</span></td>
                    <td class="nowrap r"><button v-if="t.status === 'queued'" class="btn btn--ghost btn--xs" :disabled="busy" @click="cancelTask(t)">Отменить</button></td>
                  </tr>
                  <tr v-if="!cur.tasks.length"><td colspan="5" class="muted c">Команд ещё не было</td></tr></tbody>
                </table>
              </div>
              <details class="fold"><summary>Подключение <small>строки для файла .env сайта фирмы</small></summary>
                <p class="small">Подключают сайт фирмы к этой панели. Ключ секретный: его знают только панель и сайт. Для сайта, созданного кнопкой «Создать сайт», они уже вписаны.</p>
                <pre class="ctl-env">{{ cur.env }}</pre>
              </details>
              <details class="fold ctl-danger"><summary><span class="text-danger">Удалить фирму</span> <small>нужно подтверждение</small></summary>
                <p class="muted small">С сайтом на сервере: сначала полная выгрузка базы фирмы сохраняется у нас (storage/control/final), потом удаляются база и сайт.
                  Без сервера — фирма только уходит из этого списка, её сайт продолжит работать без лицензии.</p>
                <div class="ctl-add">
                  <input v-model="del.confirm" :placeholder="'Для подтверждения введите ' + (cur.domain || cur.code)" aria-label="Подтверждение удаления">
                  <label v-if="d.provision && cur.domain" class="ctl-check ctl-check--in"><input v-model="del.server" type="checkbox"> удалить сайт и базу с сервера</label>
                  <button class="btn btn--sm btn--danger" :disabled="busy || del.confirm !== (cur.domain || cur.code)" @click="remove">Удалить</button>
                </div>
              </details>
            </template>
          </div>
        </div>

        <!-- Задачи всех фирм -->
        <details v-if="d.tasks.length" class="card adm-fold ctl-tasks">
          <summary><b>Последние задачи</b><small class="muted">{{ taskSum }}</small></summary>
          <div class="dn-scroll ctl-box ctl-box--tall">
            <table class="table table--dense ctl-wide">
              <thead><tr><th>Фирма</th><th>Задача</th><th class="c">Статус</th><th class="c">Создана</th><th class="ctl-hide-sm">Результат</th></tr></thead>
              <tbody><tr v-for="t in d.tasks" :key="t.id" :class="{ 'is-link': t.copy_id }" :title="t.copy_id ? 'Открыть команды фирмы' : ''" @click="t.copy_id && openTask(t)">
                <td>{{ t.copy_name || '—' }}</td><td>{{ t.title }}</td><td class="c"><span class="ctl-st" :class="'ctl-st--' + t.status">{{ TASK_ST[t.status] || t.status }}</span></td>
                <td class="c nowrap">{{ dtm(t.created_at) }}</td><td class="small ctl-hide-sm">{{ t.result ? t.result.split('\\n').pop() : '' }}</td>
              </tr></tbody>
            </table>
          </div>
        </details>
      </template>
      <p v-else-if="!error" class="muted">Загружаю…</p>
    </div>
  `,
  setup() {
    const d = ref(null);
    const cur = ref(null);
    const ed = ref(null);
    const nf = ref(null);
    const fe = ref({});
    const tab = ref('lic');
    const error = ref('');
    const msg = ref('');
    const busy = ref(false);
    const keyBox=ref(null),keyData=ref(null),keyText=ref(null);
    const clientText=computed(()=>{
      const k=keyData.value;
      return k?.password ? [k.url,'Логин: '+k.login,'Временный пароль: '+k.password,'При первом входе установите свой пароль.'].join('\n') : '';
    });
    let keyTimer;
    function clearKey(){
      clearTimeout(keyTimer);
      keyData.value=null;
      keyBox.value?.close();
    }
    function closeKey(){
      const k=keyData.value;
      if(!k || (busy.value && !k.password)) return;
      if(k.password && !k.copied && k.status!=='error' && !confirm('Пароль больше не будет виден. Закрыть окно?')) return;
      clearKey();
    }
    function askKey(u){
      const c=cur.value;
      if(busy.value || !canCmd.value || c.protocol<3 || !u.enabled || !u.active || u.role!==u.initial) return;
      keyData.value={site:c.id,company:c.name,url:'https://'+c.domain,login:u.login,id:u.id,before:u.initial};
      keyBox.value.showModal();
      nextTick(()=>keyBox.value?.querySelector("button")?.focus());
    }
    async function issueKey(){
      const k=keyData.value,c=cur.value;
      if(busy.value || !k || k.password || k.site!==c.id) return;
      const body={kind:'user_password',id:k.id,login:k.login,before:k.before};
      const result=await act(()=>api.copyCommand(k.site,body),'Проверьте результат в «Командах».',true,r=>showKey(c,r));
      if(!result && keyData.value===k) k.error=error.value || 'Не удалось выдать пароль';
    }
    function showKey(c,r){
      const a=r.account || r.admin;
      if(!a?.password || !keyBox.value) return;
      keyData.value={company:c.name,url:'https://'+c.domain,login:a.login,password:a.password,status:'queued'};
      if(!keyBox.value.open) keyBox.value.showModal();
      nextTick(()=>keyBox.value?.querySelector("button")?.focus());
      const k=keyData.value, site=c.id || r.id;
      let attempts=0;
      async function check(){
        if(keyData.value!==k || document.hidden) return schedule();
        try {
          const task=(await api.controlCopy(Number(site)+'?task_status='+Number(r.task))).data;
          if(keyData.value!==k) return;
          if(task.status) {
            k.status=task.status;
            for(const list of [cur.value?.tasks,d.value?.tasks]){
              const item=list?.find(t=>String(t.id)===String(r.task));
              if(item) item.status=k.status;
            }
          }
          if(['done','error'].includes(k.status)) return;
        } catch { /* The one-time credential remains available while offline. */ }
        schedule();
      }
      function schedule(){
        if(keyData.value===k && r.task && site && ++attempts<=42) keyTimer=setTimeout(check,attempts===1?2000:10000);
      }
      schedule();
    }
    async function copyKey(){
      const k=keyData.value;
      if(!k?.password || k.status==='error') return;
      k.copied=false;
      try {
        await navigator.clipboard.writeText(clientText.value);
        if(keyData.value===k) { k.copied=true; k.manual=false; }
      } catch {
        if(keyData.value!==k) return;
        k.manual=true;
        await nextTick();
        keyText.value?.focus();
        keyText.value?.select();
      }
    }
    onMounted(()=>window.addEventListener('pagehide',clearKey));
    onBeforeUnmount(()=>{ window.removeEventListener('pagehide',clearKey); clearKey(); });
    const pay = reactive({ paid_on: today(), amount: '', months: 1, note: '' });
    const ra = reactive({ login: '', name: '' });
    const del = reactive({ confirm: '', server: false });
    // «Оплата» и «Состояние» — на первой вкладке и в шапке карточки, «Подключение» — внутри «Команд»
    const TABS = [{ v: 'lic', t: 'Лицензия и оплата' }, { v: 'access', t: 'Системы и права' }, { v: 'staff', t: 'Сотрудники' }, { v: 'cmd', t: 'Команды' }];

    const load = async () => {
      error.value = '';
      try { d.value = await api.control(); } catch (e) { error.value = e.message; }
    };
    let timer = null;
    onMounted(() => { load(); timer = setInterval(() => { if (!busy.value && !document.hidden) load(); }, 60000); });
    onBeforeUnmount(() => clearInterval(timer));

    // Список: отбор по счётчику и поиск по названию или сайту
    const flt = ref('all');
    const find = ref('');
    const counts = computed(() => Object.fromEntries(FILTERS.map((f) => [f.v, (d.value?.data || []).filter(f.test).length])));
    const rows = computed(() => {
      const test = (FILTERS.find((f) => f.v === flt.value) || FILTERS[0]).test;
      const q = find.value.toLowerCase();
      return (d.value?.data || []).filter((c) => test(c) && (!q || (c.name + ' ' + (c.domain || '') + ' ' + c.code).toLowerCase().includes(q)));
    });
    const freeSites = computed(() => (d.value?.sites || []).filter((s) => !d.value.data.some((c) => c.domain === s + '.proplex.kz')));
    function pickSite(site) {
      startNew();
      Object.assign(nf.value, { name: site.split('-')[0].toUpperCase(), code: site, domain: site + '.proplex.kz', provision: false });
    }

    const account=reactive({name:'',login:'',role:'manager'}), staff=ref([]),search=ref('');
    const officeRoles=computed(()=>Object.keys(d.value.roles).filter(k=>!['worker','admin','dealer'].includes(k)));
    const allProfiles=computed({
      get:()=>ed.value.modules.systems===null,
      set:v=>{ed.value.modules.systems=v?null:(cur.value.profiles||[]).map(p=>p.code)}
    });
    const allHw=computed({
      get:()=>!Array.isArray(ed.value.modules.hw_brands),
      set:v=>{ed.value.modules.hw_brands=v?null:[...(d.value.hw_brands||[])]}
    });
    // Бренды этой программы и те, что уже записаны фирме (в том числе удалённые здесь)
    const hwList=computed(()=>[...new Set([...(d.value?.hw_brands||[]),...(ed.value?.modules.hw_brands||[])])]);
    const availableProfiles=computed(()=>(d.value?.profiles||[]).filter(p=>(p.brand+' '+p.name+' '+p.code).toLowerCase().includes(search.value.toLowerCase())));
    const soleAdmin=u=>u.initial==='admin' && u.enabled && staff.value.filter(x=>x.initial==='admin' && x.enabled).length<2;
    const shownProfiles=computed(()=>(cur.value.profiles||[]).filter(p=>(p.name+' '+p.brand+' '+p.code).toLowerCase().includes(search.value.toLowerCase())));
    // Профильные системы — блоками по брендам; галочка бренда отмечает или снимает все его системы
    const groupsOf=(list,sel)=>{
      const by=new Map();
      for(const p of list){ const b=String(p.brand||'').trim()||'Без бренда'; if(!by.has(b)) by.set(b,[]); by.get(b).push(p); }
      return [...by].sort((a,b)=>a[0].localeCompare(b[0],'ru')).map(([brand,items])=>({brand,items,on:items.filter(p=>sel.includes(p.code)).length}));
    };
    const shownGroups=computed(()=>groupsOf(shownProfiles.value,ed.value?.modules.systems||[]));
    const availableGroups=computed(()=>groupsOf(availableProfiles.value,nf.value?.selected_systems||[]));
    function toggleBrand(g,on,isNew){
      const codes=g.items.map(p=>p.code), cur=isNew?nf.value.selected_systems:ed.value.modules.systems;
      const next=cur.filter(c=>!codes.includes(c)).concat(on?codes:[]);
      if(isNew) nf.value.selected_systems=next; else ed.value.modules.systems=next;
    }
    function saveAccess(){
      const c=cur.value,m=ed.value.modules;
      if(confirm('Применить ограничения для '+c.domain+'? Системы: '+(m.systems===null?'все':m.systems.length)+'. Фурнитура: '+(Array.isArray(m.hw_brands)?m.hw_brands.length+' бр.':'все')+'. Запретов: '+m.deny.length+'.'))
        act(()=>api.updateCopy(c.id,{modules:m}),'Сохранено. Ожидаем связи с сайтом.');
    }
    async function staffCommand(u){
      const c=cur.value;
      if(!confirm(c.domain+' · '+(u?u.login+' · '+d.value.roles[u.role]+(u.active?' · Разрешить вход':' · Закрыть вход')+(u.initial!==u.role?' · Права будут заменены правами роли':''):'Добавить '+account.login+' · '+d.value.roles[account.role])+'?')) return;
      const body=u?{kind:'user_edit',id:u.id,login:u.login,active:u.active,role:u.role}:{kind:'user_create',...account};
      await act(()=>api.copyCommand(c.id,body),'В очереди. Дождитесь подтверждения в «Командах».',true,r=>showKey(c,r));
    }
    const fill = (c) => {
      search.value='';Object.assign(account,{name:'',login:'',role:'manager'});
      staff.value=(c.staff||[]).map(u=>({...u,active:!!+u.active,enabled:!!+u.active,initial:u.role}));
      ra.login=''; ra.name='';
      const seats = {};
      for (const g of d.value.groups) seats[g.g] = c.seats[g.g] ?? '';
      ed.value = { name: c.name, domain: c.domain || '', plan: c.plan || '', channel: c.channel, fee: c.fee, paid_until: c.paid_until || '', grace_days: c.grace_days,
        status: c.status === 'suspended' ? 'suspended' : 'active', seats, modules: { shop: c.modules.shop !== false, strict_expiry:!!c.modules.strict_expiry, deny:[...(c.modules.deny||[])], systems: c.modules.systems ? [...c.modules.systems] : null, hw_brands: Array.isArray(c.modules.hw_brands) ? [...c.modules.hw_brands] : null }, notice: c.notice || '',
        contact_name: c.contact_name || '', contact_phone: c.contact_phone || '', contact_email: c.contact_email || '', note: c.note || '' };
      pay.amount = c.fee || ''; pay.months = 1; pay.note = ''; pay.paid_on = today();
      del.confirm = ''; del.server = false;
    };
    async function open(id, keepTab = false) {
      error.value = ''; nf.value = null; upd.value = null;
      if (!keepTab) { tab.value = 'lic'; msg.value = ''; }
      try { cur.value = (await api.controlCopy(id)).data; fill(cur.value); } catch (e) { error.value = e.message; }
    }
    async function act(fn, ok, reopen = true, onResult = null) {
      busy.value = true; error.value = ''; msg.value = ''; fe.value = {};
      try {
        const r = await fn();
        if (onResult) onResult(r);
        msg.value = typeof ok === 'function' ? ok(r) : ok;
        await load();
        if (reopen && cur.value) await open(cur.value.id, true);
        return r;
      } catch (e) { error.value = e.message; fe.value = e.errors || {}; if (e.errors) error.value += '\n' + Object.values(e.errors).join('\n'); }
      finally { busy.value = false; }
    }

    function startNew() { search.value=""; error.value=""; cur.value = null; upd.value = null; fe.value = {}; nf.value = blank(); msg.value = ''; }

    // ----- Обновления фирм: разрешить версию выбранным фирмам, отозвать разрешение -----
    const upd = ref(null);
    /** Версия словами по строке фирмы, разрешения или самой программы: «V 1.0.0.2 от 24.12.2026» или «сборка 247». */
    const ver = (x) => (x ? verName({ label: x.label, date: x.released ?? x.date, version: x.version ?? x.build }) : '—');
    // Что можно разрешить: версия, стоящая на WIN (первой), и те, что разрешали раньше
    const updVersions = computed(() => {
      const r = d.value?.release, out = [];
      if (r && r.sha) out.push({ sha: r.sha.slice(0, 7), build: r.build, label: r.label, date: r.date, title: r.title, now: true });
      for (const v of d.value?.offer_versions || []) if (!out.some((x) => x.sha === v.sha)) out.push(v);
      return out;
    });
    const updVer = computed(() => updVersions.value.find((v) => v.sha === upd.value?.sha) || null);
    /** Почему фирме нельзя разрешить выбранную версию ('' — можно). Сервер проверяет то же самое. */
    const updWhy = (c) => {
      const v = updVer.value;
      if (['deleting', 'deleted'].includes(c.status)) return 'фирма удаляется';
      if (!c.last_seen_at) return 'сайт ещё не выходил на связь';
      if (!c.site_ok) return 'адрес сайта ещё не подтверждён';
      if (c.protocol < 4) return 'старая программа: кнопку «Обновить» она не покажет. Сначала один раз установите ей версию WIN — после этого её можно будет отмечать';
      if (v && c.sha === v.sha) return 'эта версия уже установлена';
      if (v && v.build && +c.version > v.build) return 'у фирмы версия новее';
      return '';
    };
    /**
     * Фирме можно поставить версию WIN командой владельца, без согласия фирмы: сайт на связи, адрес подтверждён, версия не та, что на WIN.
     * Фирме со старой программой (до версии 248) это нужно один раз — разрешение она не поймёт.
     */
    const updForce = (c) => !['deleting', 'deleted'].includes(c.status) && !!c.last_seen_at && c.site_ok && c.protocol > 0
      && c.sha !== String(d.value?.release?.sha || '').slice(0, 7);
    /** Фирма, у которой спрашивается подтверждение установки (подтверждение — в строке, без окна браузера). */
    const syncAsk = ref(0);
    /** Команда установки версии уже ждёт эту фирму. */
    const updSync = (c) => (d.value?.tasks || []).some((t) => t.copy_id === c.id && t.kind === 'sync_version' && ['queued', 'sent', 'running'].includes(t.status));
    /** Поставить фирме версию WIN (та же команда, что в карточке фирмы → «Команды»); вызывается после подтверждения в строке. */
    async function syncOnce(c) {
      const sha = String(d.value.release.sha || '').slice(0, 7);
      if (!sha || syncAsk.value !== c.id) return;
      syncAsk.value = 0;
      await act(() => api.copyCommand(c.id, { kind: 'sync_version', sha }), 'Команда отправлена: «' + c.name + '» установит версию при следующей связи (до 5 минут). Результат — в «Последние задачи»', false);
    }
    const updCan = computed(() => (d.value?.data || []).filter((c) => upd.value?.ids.includes(c.id) && !updWhy(c)));
    const updOff = computed(() => (d.value?.data || []).filter((c) => upd.value?.ids.includes(c.id) && c.offer));
    const updAll = computed(() => { const ok = (d.value?.data || []).filter((c) => !updWhy(c) || c.offer); return ok.length > 0 && ok.every((c) => upd.value.ids.includes(c.id)); });
    const updToggleAll = (on) => { upd.value.ids = on ? d.value.data.filter((c) => !updWhy(c) || c.offer).map((c) => c.id) : []; };
    const offered = computed(() => (d.value?.data || []).filter((c) => c.offer).length);
    function startUpd(id = null) {
      offerAsk.value = '';
      error.value = ''; msg.value = ''; nf.value = null; cur.value = null;
      upd.value = { sha: updVersions.value[0]?.sha || '', note: '', ids: id ? [id] : [], skipped: [] };
    }
    // Подтверждение — на странице (offerAsk: 'give' | 'drop'), а не окном браузера
    const offerAsk = ref('');
    async function sendOffer() {
      const v = updVer.value, list = updCan.value;
      if (!v || !list.length || offerAsk.value !== 'give') return;
      offerAsk.value = '';
      const u = upd.value;
      const r = await act(() => api.offerCopies({ copies: list.map((c) => c.id), sha: v.sha, note: u.note }),
        (x) => {
          if (!x.done.length) return '';
          const late = x.done.filter((c) => !c.now).map((c) => c.name);
          return 'Разрешено: ' + x.done.map((c) => c.name).join(', ') + '. '
            + (late.length ? (late.length < x.done.length ? 'Сразу не ответили: ' + late.join(', ') + ' — получат разрешение при следующей связи (до 5 минут). Остальные уже получили.'
              : 'Фирмы получат разрешение при следующей связи (до 5 минут).')
              : 'Фирмы уже получили разрешение: администратор увидит полосу «Доступно обновление» в течение минуты.');
        }, false);
      if (r && upd.value) { upd.value.skipped = r.skipped || []; upd.value.ids = (r.skipped || []).map((x) => x.id); }
    }
    /** Отозвать разрешение: у отмеченных фирм или у одной (из карточки). */
    async function dropOffer(one = null) {
      const card = !!(one && one.id);
      const list = card ? [one] : updOff.value;
      if (!list.length) return;
      // Из списка фирм подтверждение уже дано на странице; из карточки фирмы — окном
      if (card ? !confirm('Отозвать разрешение на обновление?\n\n' + one.name + '\n\nКнопка «Обновить» у фирмы пропадёт при следующей связи (до 5 минут).') : offerAsk.value !== 'drop') return;
      offerAsk.value = '';
      await act(() => api.withdrawOffers(list.map((c) => c.id)), (x) => 'Отозвано разрешений: ' + x.withdrawn, !!(one && one.id));
      if (upd.value) upd.value.skipped = [];
    }
    function autoDomain() {
      nf.value.code = nf.value.code.toLowerCase().replace(/[^a-z0-9-]/g, '');
      nf.value.domain = nf.value.code ? nf.value.code + '.proplex.kz' : '';
    }
    async function create() {
      const x = nf.value;
      autoDomain();
      if (!x.paid_until || (!x.all_systems && !x.selected_systems.length)) { error.value = 'Укажите срок лицензии и выберите профильные системы'; return; }
      const body = { ...x, modules:{...x.modules,strict_expiry:true,systems:x.all_systems?null:x.selected_systems}, fee: x.fee || 0, seats: Object.fromEntries(Object.entries(x.seats).map(([k, v]) => [k, v === '' ? null : v])) };
      const r = await act(() => api.createCopy(body), x.provision ? 'Фирма добавлена, сайт создаётся на сервере' : 'Компания создана. Ожидаем подключения сайта.', false, r=>showKey(x,r));
      if (!r) return;
      nf.value = null;
      await open(r.id);
      if (!x.provision) tab.value = 'lic';
    }
    const save = () => act(() => api.updateCopy(cur.value.id, { ...ed.value, fee: ed.value.fee || 0 }), 'Сохранено');
    // Приостановить / открыть доступ одной кнопкой — из списка и из карточки (меняется только «Доступ»)
    function setAccess(c, status) {
      const on = status === 'active';
      if (!confirm((on ? 'Открыть доступ для ' : 'Приостановить доступ для ') + c.name + (c.domain ? ' (' + c.domain + ')' : '') + '?'
        + (on ? '' : '\nСотрудники фирмы не смогут работать; администратор сможет только скачать свои данные.'))) return;
      act(() => api.updateCopy(c.id, { status }), on ? 'Доступ открыт — фирма получит лицензию при следующей связи (до 5 минут)' : 'Доступ приостановлен — вступит в силу при следующей связи (до 5 минут)');
    }
    const addPay = () => act(() => api.addCopyPayment(cur.value.id, pay), (r) => 'Оплата записана' + (r.paid_until ? ' · оплачено до ' + date(r.paid_until) : ''));
    /** «Быстро»: число месяцев и сумма по аренде фирмы. */
    function payMonths(n) {
      pay.months = n;
      if (+cur.value.fee > 0) pay.amount = +cur.value.fee * n;
    }
    const delPay = (p) => { if (confirm('Удалить запись об оплате ' + money(p.amount) + ' от ' + date(p.paid_on) + '? «Оплачено до» не изменится.')) act(() => api.deleteCopyPayment(p.id), 'Запись удалена'); };
    const remind = () => act(() => api.copyRemind(cur.value.id), (r) => (r.channel === 'email' ? 'Письмо отправлено' : r.channel === 'email_fail' ? 'Письмо не ушло — проверьте почту сервера' : 'Напоминание записано (почта не настроена)'));
    async function cmd(kind) {
      const c = cur.value;
      if(kind==='sync_version' && !confirm('Установить на '+c.domain+' сборку '+d.value.self.stats.update.sha+' без запроса сотруднику? Перед заменой будет создана резервная копия.')) return;
      if(kind==='reset_admin' && !confirm('Выдать пароль для '+ra.login+' на '+c.domain+'? Если логина нет, будет создан администратор.')) return;
      await act(() => api.copyCommand(c.id, kind === 'reset_admin' ? { kind, login: ra.login, name: ra.name } : kind === 'sync_version' ? {kind, sha:d.value.self.stats.update.sha} : { kind }), 'Команда отправится при следующей связи',true,r=>showKey(c,r));
    }
    const cancelTask = (t) => act(() => api.cancelCtlTask(t.id), 'Задача отменена');
    async function openTask(t) { await open(t.copy_id); if (cur.value) tab.value = 'cmd'; }
    async function remove() {
      const c = cur.value;
      if (!confirm(del.server ? 'Удалить сайт и базу ' + c.domain + ' с сервера? Перед этим выгрузка базы сохранится у нас.' : 'Убрать ' + c.name + ' из списка?')) return;
      const r = await act(() => api.deleteCopy(c.id, { confirm: del.confirm, server: del.server }), del.server ? 'Удаление поставлено в задачи сервера' : 'Копия убрана из списка', false);
      if (r) cur.value = null;
    }

    const head = (b) => (d.value?.heads?.[b] ? String(d.value.heads[b]).slice(0, 7) : '—');
    const tone = (m) => ({ warn: 'text-warn', grace: 'text-danger', readonly: 'text-danger', suspended: 'text-danger' })[m] || '';
    const statusText = (c) => (c.status === 'active' ? (MODE[c.pay.mode] || MODE.ok)[0] : d.value.statuses[c.status] || c.status);
    const statusPill = (c) => {
      if (c.status === 'new' || c.status === 'deleting') return 'pill--amber';
      const t = c.status === 'suspended' ? 'danger' : (MODE[c.pay.mode] || MODE.ok)[1];
      return { ok: 'pill--green', warn: 'pill--amber', danger: 'pill--red' }[t];
    };
    // Почему у фирмы закрыт или ограничен доступ и что сделать — строкой над карточкой
    const lockNote = computed(() => {
      const c = cur.value;
      if (!c || c.status === 'new' || c.status === 'deleting') return '';
      if (c.status === 'suspended') return 'Доступ приостановлен вручную: администратор фирмы может только скачать свои данные.';
      const late = -(c.pay.days_left ?? 0);
      if (c.pay.mode === 'suspended') return 'Вход закрыт: срок лицензии истёк ' + date(c.paid_until) + '. Продлите «Оплачено до» или запишите оплату — доступ вернётся при следующей связи (до 5 минут).';
      if (c.pay.mode === 'readonly') return 'Только просмотр: оплата просрочена на ' + late + ' дн. Запишите оплату или продлите «Оплачено до».';
      if (c.pay.mode === 'grace') return 'Оплата просрочена на ' + late + ' дн. Пока фирма работает, затем останется только просмотр.';
      return '';
    });
    const waiting = computed(() => (cur.value?.tasks || []).filter((t) => ['queued', 'sent', 'running'].includes(t.status)).length);
    const taskSum = computed(() => {
      const t = d.value?.tasks || [];
      const n = (list) => t.filter((x) => list.includes(x.status)).length;
      const wait = n(['queued', 'sent', 'running']), bad = n(['error']);
      return 'всего ' + t.length + (wait ? ' · ждут связи ' + wait : '') + (bad ? ' · с ошибкой ' + bad : '');
    });
    const SHORT = { admin: 'А', office: 'О', install: 'М', shop: 'Ц' };
    const short = (g) => SHORT[g] || g;
    const seatCls = (c, g) => {
      const lim = c.seats[g];
      const u = c.used ? c.used[g] : null;
      if (lim === undefined || lim === null || u === null) return '';
      return u > lim ? 'is-over' : u >= lim ? 'is-full' : '';
    };
    const mb = (b) => (b >= 1073741824 ? num(b / 1073741824, 1) + ' ГБ' : b >= 1048576 ? num(b / 1048576, 1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
    /** Дата и время одной записью: «2026-12-23 22:08:00» → «23.12.2026 22:08». */
    const dtm = (v) => {
      const m = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(String(v || ''));
      return m ? m[3] + '.' + m[2] + '.' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '') : (v ? String(v) : '—');
    };
    const ago = (t) => {
      const m = Math.round((Date.now() - new Date(String(t).replace(' ', 'T')).getTime()) / 60000);
      return m < 60 ? m + ' мин' : m < 1440 ? Math.round(m / 60) + ' ч' : Math.round(m / 1440) + ' дн.';
    };
    const old = (t) => t && Date.now() - new Date(String(t).replace(' ', 'T')).getTime() > 3 * 86400000;
    // d10 — за 10 дней, d0 — в день оплаты, late-3 — через 3 дня после срока, manual:… — кнопкой; после «:» — срок оплаты
    const remindKind = (k) => {
      k = String(k);
      if (k.startsWith('manual:')) return 'вручную';
      k = k.replace(/:\d{4}-\d\d-\d\d$/, '');
      if (k === 'd0') return 'в день оплаты';
      if (k.startsWith('d')) return 'за ' + k.slice(1) + ' дн.';
      if (k.startsWith('late')) return 'просрочено ' + k.slice(5) + ' дн.';
      return k;
    };
    const canCmd = computed(() => cur.value && !['deleting', 'deleted'].includes(cur.value.status));

    return { allHw,hwList,shownGroups,availableGroups,toggleBrand,availableProfiles,soleAdmin,account,staff,officeRoles,allProfiles,shownProfiles,search,saveAccess,staffCommand,d, cur, ed, nf, fe, tab, error, msg, busy, keyBox, keyData, keyText, clientText, askKey, issueKey, closeKey, copyKey, pay, ra, del, TABS, TASK_ST, load, open, startNew, autoDomain, create, save, addPay, delPay, remind, cmd, cancelTask, remove,
      FILTERS, flt, find, counts, rows, freeSites, pickSite, setAccess, payMonths, openTask, lockNote, waiting, taskSum, dtm, num,
      head, tone, statusText, statusPill, short, seatCls, mb, ago, old, remindKind, canCmd, date, money,
      OFFER_ST, upd, ver, updVersions, updVer, updWhy, updForce, updSync, syncAsk, syncOnce, updCan, updOff, updAll, updToggleAll, offered, startUpd, sendOffer, dropOffer, offerAsk };
  },
};

MODULE;
