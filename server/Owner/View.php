<?php
if (!defined('BASE_PATH')) exit;
return <<<'MODULE'
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { api } from '/client/js/api.js';
import { date, money, today } from '/client/js/format.js';

/**
 * Панель копий (только у владельца главной программы, .env CONTROL_PANEL=1).
 * Копии программы других фирм: адрес, версия, связь, лицензия (места по группам ролей, модули), оплата и напоминания,
 * команды копии (резервная копия, обновление, новый пароль администратора), создание и удаление сайтов на сервере.
 */
const MODE = {
  ok: ['оплачено', 'ok'], warn: ['скоро оплата', 'warn'], grace: ['просрочено', 'danger'],
  readonly: ['только просмотр', 'danger'], suspended: ['приостановлена', 'danger'],
};
const TASK_ST = { queued: 'ждёт', sent: 'отправлена', running: 'выполняется', done: 'готово', error: 'ошибка' };
const blank = () => ({ name: '', code: '', domain: '', channel: 'main', plan: 'Стандарт', fee: '', paid_until: '', grace_days: 0, issue_admin: true, blocked: false, all_systems: false, selected_systems: [],
  seats: { admin: 1, office: 3, install: 2, shop: 3 }, modules: { shop: true }, contact_name: '', contact_phone: '', contact_email: '',
  provision: false, admin_login: 'admin', admin_name: 'Администратор' });

export default {
  name: 'ControlView',
  template: `
    <div class="ctl">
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
        <div class="ctl-tiles">
          <div class="ctl-tile"><b>{{ d.summary.copies }}</b><span>копий фирм</span></div>
          <div class="ctl-tile ctl-tile--ok"><b>{{ d.summary.online }}</b><span>на связи (15 мин)</span></div>
          <div class="ctl-tile" :class="{ 'ctl-tile--warn': d.summary.soon }"><b>{{ d.summary.soon }}</b><span>скоро оплата</span></div>
          <div class="ctl-tile" :class="{ 'ctl-tile--danger': d.summary.late }"><b>{{ d.summary.late }}</b><span>просрочено</span></div>
          <div class="ctl-tile" :class="{ 'ctl-tile--danger': d.summary.suspended }"><b>{{ d.summary.suspended }}</b><span>приостановлено</span></div>
          <div class="ctl-tile"><b>{{ money(d.summary.fee) }}</b><span>аренда в месяц</span></div>
        </div>

        <div class="card">
          <div class="card__head"><h2 class="card__title">Базы и лицензии</h2>
            <span class="btn-row">
              <button class="btn btn--sm btn--ghost" :disabled="busy" @click="load">↻ Обновить</button>
              <button class="btn btn--sm" :disabled="busy" @click="startNew">＋ Новая фирма</button>
            </span></div>
          <div class="btn-row" v-if="!nf && !cur">
            <button v-for="site in d.sites.filter(s=>!d.data.some(c=>c.domain===s+'.proplex.kz'))" :key="site" class="btn btn--sm btn--ghost" @click="startNew(); Object.assign(nf,{name:site.split('-')[0].toUpperCase(),code:site,domain:site+'.proplex.kz',provision:false})">＋ {{site}}.proplex.kz</button>
          </div>
          <p class="muted small">Главная программа — <b>{{ d.self.name }}</b>, версия {{ d.self.stats.version || '—' }} (ветка {{ d.self.channel }}).
            Копии сами сообщают о себе каждые 5 минут, пока ими пользуются или пока работает их планировщик.
            Свежие версии на GitHub: main <code>{{ head('main') }}</code>, release <code>{{ head('release') }}</code>.</p>
          <div style="overflow-x: auto">
            <table class="table table--dense ctl-table">
              <thead><tr><th>Фирма</th><th class="c">Связь</th><th class="c">Версия</th><th class="c">Оплачено до</th><th class="c">Места</th>
                <th class="c ctl-hide-sm">Заказы</th><th class="c ctl-hide-sm">База</th><th class="c ctl-hide-sm">Копия базы</th><th class="c">Статус</th></tr></thead>
              <tbody>
                <tr v-for="c in d.data" :key="c.id" :class="{ 'is-on': cur && cur.id === c.id }" @click="open(c.id)">
                  <td><span class="ctl-name"><b>{{ c.name }}</b><small>{{ c.domain || c.code }}</small></span></td>
                  <td class="c"><span class="ctl-dot" :class="{ 'is-on': c.online }" :title="c.last_seen_at ? 'последний раз: ' + c.last_seen_at : 'ещё не выходила на связь'"></span>
                    <small v-if="!c.online" class="muted ctl-sub">{{ c.last_seen_at ? ago(c.last_seen_at) + ' назад' : 'не было' }}</small></td>
                  <td class="c"><b v-if="c.last_seen_at" :title="'Сборка '+(c.version || '—')">Версия {{ c.ui_release || 1 }}</b><span v-else class="muted">—</span>
                    <small class="muted ctl-sub">{{ c.channel }}</small>
                    <span v-if="c.behind" class="pill pill--amber pill--xs" :title="c.manual ? 'обновляется кнопкой у фирмы или командой отсюда' : 'обновится сама'">есть новее</span>
                    <span v-if="c.update_error" class="pill pill--red pill--xs" :title="c.update_msg || ''">ошибка обновления</span></td>
                  <td class="c"><span :class="tone(c.pay.mode)">{{ c.paid_until ? date(c.paid_until) : 'без срока' }}</span>
                    <small v-if="c.pay.days_left !== null" class="muted ctl-sub">{{ c.pay.days_left >= 0 ? c.pay.days_left + ' дн.' : 'просрочено ' + (-c.pay.days_left) + ' дн.' }}</small></td>
                  <td class="c"><span class="ctl-seats"><span v-for="g in d.groups" :key="g.g" :class="seatCls(c, g.g)" :title="g.t">{{ short(g.g) }} {{ c.used ? c.used[g.g] : '·' }}/{{ c.seats[g.g] ?? '∞' }}</span></span></td>
                  <td class="c ctl-hide-sm">{{ c.orders ? c.orders.total : '—' }}<small v-if="c.orders && c.orders.month" class="muted ctl-sub">+{{ c.orders.month }} за месяц</small></td>
                  <td class="c ctl-hide-sm">{{ c.db_bytes ? mb(c.db_bytes) : '—' }}</td>
                  <td class="c ctl-hide-sm"><span v-if="c.backups && c.backups.last" :class="{ 'text-danger': old(c.backups.last) }">{{ date(c.backups.last) }}</span><span v-else class="muted">—</span></td>
                  <td class="c"><span class="pill pill--xs" :class="statusPill(c)">{{ statusText(c) }}</span></td>
                </tr>
                <tr v-if="!d.data.length"><td colspan="9" class="muted c">Копий ещё нет — «＋ Новая фирма».</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
      <p v-else-if="!error" class="muted">Загружаю…</p>

      <!-- Новая фирма -->
      <div v-if="nf" class="card card--accent ctl-card">
        <div class="card__head"><h2 class="card__title">Новая фирма</h2><button class="btn btn--sm btn--ghost" @click="nf = null">Закрыть</button></div>
        <div class="ctl-grid">
          <label class="field"><span>Фирма</span><input v-model="nf.name" placeholder="ТОО «Окна»"><small v-if="fe.name" class="text-danger">{{ fe.name }}</small></label>
          <label class="field"><span>Поддомен</span><input v-model="nf.code" placeholder="okna" maxlength="30" @input="autoDomain" autocapitalize="none"><small>{{nf.domain || 'okna.proplex.kz'}}</small><small v-if="fe.code || fe.domain" class="text-danger">{{fe.code || fe.domain}}</small></label>
          <label class="field"><span>Лицензия по дату включительно</span><input v-model="nf.paid_until" type="date" required></label>
          <label class="field"><span>Логин администратора фирмы</span><input v-model="nf.admin_login"><small v-if="fe.admin_login" class="text-danger">{{ fe.admin_login }}</small></label>
          <label class="field"><span>Его имя</span><input v-model="nf.admin_name"></label>
        </div>
        <label class="ctl-check"><input v-model="nf.blocked" type="checkbox"> Заблокировать доступ до готовности</label>
        <div class="btn-row"><b>Профильные системы · {{nf.all_systems?'все':nf.selected_systems.length}}</b>
          <label class="ctl-check"><input v-model="nf.all_systems" type="checkbox"> Все, включая будущие</label>
        </div>
        <template v-if="!nf.all_systems">
          <input type="search" v-model.trim="search" aria-label="Поиск профильных систем" placeholder="Бренд, название или код" style="width:100%">
          <div style="max-height:224px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:4px">
            <label v-for="p in availableProfiles" :key="p.code" class="ctl-check" style="padding:5px;border-bottom:1px solid #899bb42b">
              <input type="checkbox" :value="p.code" v-model="nf.selected_systems"> {{p.brand}} · {{p.name}} ({{p.code}})
            </label>
            <span v-if="!availableProfiles.length">Совпадений нет</span>
          </div>
        </template>
        <details><summary>Тариф, места и контакты</summary>
        <div class="ctl-grid">
          <label class="field"><span>Обновления</span><select v-model="nf.channel"><option v-for="(t, k) in d.channels" :key="k" :value="k">{{ t }}</option></select></label>
          <label class="field"><span>Тариф</span><input v-model="nf.plan"></label>
          <label class="field"><span>Аренда в месяц, ₸</span><input v-model="nf.fee" type="number" min="0" step="1000" style="text-align: center"></label>
        </div>
        <b class="small">Места по лицензии <small class="muted">(пусто — без ограничения)</small></b>
        <div class="ctl-grid ctl-grid--seats">
          <label v-for="g in d.groups" :key="g.g" class="field"><span>{{ g.t }}</span><input v-model="nf.seats[g.g]" type="number" min="0"></label>
          <div class="field"><span>Модули</span><label class="ctl-check"><input v-model="nf.modules.shop" type="checkbox"> Цех (планшеты, задания)</label></div>
        </div>
        <div class="ctl-grid">
          <label class="field"><span>Контакт фирмы</span><input v-model="nf.contact_name"></label>
          <label class="field"><span>Телефон</span><input v-model="nf.contact_phone"></label>
          <label class="field"><span>Почта для напоминаний</span><input v-model="nf.contact_email" type="email"><small v-if="fe.contact_email" class="text-danger">{{ fe.contact_email }}</small></label>
        </div>
        </details>
        <p class="muted small">Для подготовленного сайта с отдельной базой. Пароль появится один раз. Дождитесь подтверждения от сайта перед отправкой клиенту. При первом входе потребуется сменить пароль.</p>
        <div class="btn-row"><button class="btn" :disabled="busy" @click="create">Создать фирму и выдать доступ</button></div>
        <p v-if="error" role="alert" class="text-danger">{{error}}</p>
      </div>

      <!-- Карточка копии -->
      <div v-if="cur" class="card ctl-card">
        <div class="card__head"><h2 class="card__title">{{ cur.name }} <small class="muted">{{ cur.domain || cur.code }}</small>
            <span class="pill pill--xs" :class="statusPill(cur)" style="margin-left: 6px">{{ statusText(cur) }}</span></h2>
          <span class="btn-row">
            <a v-if="cur.domain" class="btn btn--sm btn--ghost" :href="'https://' + cur.domain" target="_blank" rel="noopener">Открыть сайт ↗</a>
            <button class="btn btn--sm btn--ghost" @click="cur = null">Закрыть</button>
          </span></div>
        <div class="seg seg--sm">
          <button v-for="t in TABS" :key="t.v" :class="{ 'is-active': tab === t.v }" @click="tab = t.v">{{ t.t }}</button>
        </div>

        <!-- Лицензия -->
        <template v-if="tab === 'lic'">
          <div class="ctl-grid">
            <label class="field"><span>Фирма</span><input v-model="ed.name"></label>
            <label class="field"><span>Адрес сайта</span><input v-model="ed.domain" readonly></label>
            <label class="field"><span>Тариф</span><input v-model="ed.plan"></label>
            <label class="field"><span>Обновления</span><select v-model="ed.channel"><option v-for="(t, k) in d.channels" :key="k" :value="k">{{ t }}</option></select></label>
            <label class="field"><span>Аренда в месяц</span><input v-model="ed.fee" type="number" min="0" step="1000" style="text-align: center"></label>
            <label class="field"><span>Оплачено до</span><input v-model="ed.paid_until" type="date"></label>
            <label class="ctl-check"><input type="checkbox" v-model="ed.modules.strict_expiry"> Закрыть вход после окончания лицензии</label>
            <label v-if="!ed.modules.strict_expiry" class="field"><span>Дней после срока до «только просмотр»</span><input v-model.number="ed.grace_days" type="number" min="0" max="90" style="text-align: center"></label>
            <label class="field"><span>Доступ</span><select v-model="ed.status" :disabled="cur.status === 'new'">
              <option value="active">работает</option><option value="suspended">приостановлен (только скачать данные)</option></select></label>
          </div>
          <b class="small">Места по лицензии <small class="muted">(занято / лимит; пусто — без ограничения; выключенные сотрудники место не занимают)</small></b>
          <div class="ctl-grid ctl-grid--seats">
            <label v-for="g in d.groups" :key="g.g" class="field"><span>{{ g.t }}<small class="muted ctl-sub">занято {{ cur.used ? cur.used[g.g] : '—' }}</small></span>
              <input v-model="ed.seats[g.g]" type="number" min="0"></label>
            <div class="field"><span>Модули</span><label class="ctl-check"><input v-model="ed.modules.shop" type="checkbox"> Цех (планшеты, задания)</label></div>
          </div>
          <label class="field"><span>Сообщение администратору фирмы <small class="muted">(показывается у них над страницей)</small></span><input v-model="ed.notice" maxlength="500"></label>
          <div class="ctl-grid">
            <label class="field"><span>Контакт</span><input v-model="ed.contact_name"></label>
            <label class="field"><span>Телефон</span><input v-model="ed.contact_phone"></label>
            <label class="field"><span>Почта для напоминаний</span><input v-model="ed.contact_email" type="email"></label>
          </div>
          <label class="field"><span>Заметка (видна только здесь)</span><textarea v-model="ed.note" rows="2"></textarea></label>
          <div class="btn-row"><button class="btn btn--sm" :disabled="busy" @click="save">Сохранить</button>
            <small class="muted">Копия получит новую лицензию при следующей связи (до 5 минут).</small></div>
        </template>

        <!-- Оплата -->
        <template v-else-if="tab === 'access'">
          <p v-if="!cur.protocol" class="muted">Подключите сайт на вкладке «Подключение». После первого обмена здесь появятся системы фирмы.</p>
          <template v-else>
            <div class="ctl-grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));align-items:start">
              <div>
                <b>Профильные системы</b>
                <label class="ctl-check"><input type="checkbox" v-model="allProfiles"> Все системы, включая будущие</label>
                <template v-if="!allProfiles">
                  <input type="search" placeholder="Поиск профиля" v-model="search" style="width:100%">
                  <p class="muted small">Разрешено {{ed.modules.systems.length}}. Снятые системы недоступны также при пересчёте старых изделий.</p>
                  <div style="max-height:42vh;overflow:auto">
                    <label v-for="p in shownProfiles" :key="p.code" class="ctl-check" style="padding:4px;border-bottom:1px solid #899bb42b">
                      <input type="checkbox" v-model="ed.modules.systems" :value="p.code"> {{p.name}} · {{p.code}} {{+p.active?'':'(выключена в базе)'}}
                    </label>
                  </div>
                </template>
              </div>
              <div><b>Запретить для всей фирмы</b>
                <p class="muted small">Отмеченные права отключатся и у администратора фирмы. Остальные права зависят от роли.</p>
                <div style="max-height:42vh;overflow:auto">
                  <label v-for="(name,key) in d.permissions" :key="key" class="ctl-check" style="padding:4px;border-bottom:1px solid #899bb42b">
                    <input type="checkbox" v-model="ed.modules.deny" :value="key"> {{name}}
                  </label>
                </div>
              </div>
            </div>
            <div class="btn-row"><button class="btn btn--sm" :disabled="busy || !canCmd" @click="saveAccess">Применить при следующей связи</button></div>
          </template>
        </template>
        <template v-else-if="tab === 'staff'">
          <div class="btn-row"><b>{{cur.name}}</b><button :disabled="busy" class="btn btn--sm btn--ghost" @click="open(cur.id,true)">Обновить список</button></div>
          <p class="muted small">Данные на {{cur.last_seen_at || '—'}}. Результат изменений появится в «Командах» после обмена с сайтом.</p>
          <template v-if="cur.protocol && cur.staff">
            <div class="btn-row">
              <input v-model.trim="account.name" maxlength="120" placeholder="Имя сотрудника">
              <input v-model.trim="account.login" maxlength="60" placeholder="Логин" autocomplete="off">
              <select v-model="account.role" aria-label="Роль нового сотрудника"><option v-for="role in officeRoles" :key="role" :value="role">{{d.roles[role]}}</option></select>
              <button class="btn btn--sm" :disabled="busy || !canCmd || cur.protocol<2 || !account.name || account.login.length<3" @click="staffCommand()">Добавить</button>
            </div>
            <div style="overflow:auto"><table class="table"><thead><tr><th>Сотрудник</th><th>Роль</th><th>Доступ</th><th></th></tr></thead>
              <tbody><tr v-for="u in staff" :key="u.id">
                <td>{{u.name}} · {{u.login}}
                  <div><button class="btn btn--sm btn--ghost" :disabled="busy || !canCmd || cur.protocol<3 || !u.enabled || !u.active || u.role!==u.initial"
                    :title="cur.protocol<3?'Обновите сайт и дождитесь обмена с WIN':'Временный пароль для '+u.login" @click="askKey(u)">Выдать пароль</button></div>
                </td>
                <td><select v-if="officeRoles.includes(u.role)" v-model="u.role" :aria-label="'Роль '+u.login"><option v-for="role in officeRoles" :key="role" :value="role">{{d.roles[role]}}</option></select><span v-else>{{d.roles[u.role]}}</span></td>
                <td><label class="ctl-check"><input type="checkbox" v-model="u.active" :disabled="soleAdmin(u)"> {{soleAdmin(u)?'Единственный администратор':u.active?'Разрешён':'Закрыт'}}</label></td>
                <td><button class="btn btn--sm" :disabled="busy || !canCmd || (u.role===u.initial && u.active===u.enabled)" @click="staffCommand(u)">Применить</button></td>
              </tr></tbody>
            </table></div>
          </template>
          <p v-else class="muted">Список появится после подключения обновлённого сайта.</p>
        </template>
        <template v-else-if="tab === 'pay'">
          <p class="small">Оплачено до <b :class="tone(cur.pay.mode)">{{ cur.paid_until ? date(cur.paid_until) : 'без срока' }}</b>
            <span v-if="cur.pay.days_left !== null" class="muted"> · {{ cur.pay.days_left >= 0 ? 'осталось ' + cur.pay.days_left + ' дн.' : 'просрочено на ' + (-cur.pay.days_left) + ' дн.' }}</span>
            <span class="muted"> · аренда {{ money(cur.fee) }} в месяц</span></p>
          <div class="ctl-pay">
            <label class="field"><span>Дата оплаты</span><input v-model="pay.paid_on" type="date"></label>
            <label class="field"><span>Сумма, ₸</span><input v-model="pay.amount" type="number" min="0" step="1000"></label>
            <label class="field"><span>Месяцев</span><input v-model.number="pay.months" type="number" min="0" max="36"></label>
            <label class="field"><span>Заметка</span><input v-model="pay.note" placeholder="Kaspi, счёт №…"></label>
            <button class="btn btn--sm" :disabled="busy" @click="addPay">Записать оплату</button>
          </div>
          <p class="muted small">«Оплачено до» продлится на указанные месяцы от прежней даты (если она уже прошла — от сегодня).</p>
          <table class="table table--dense">
            <thead><tr><th>Дата</th><th class="c">Сумма</th><th class="c">Месяцев</th><th class="c">Оплачено до</th><th>Заметка</th><th></th></tr></thead>
            <tbody>
              <tr v-for="p in cur.payments" :key="p.id"><td>{{ date(p.paid_on) }}</td><td class="c">{{ money(p.amount) }}</td><td class="c">{{ p.months || '—' }}</td>
                <td class="c">{{ p.period_to ? date(p.period_to) : '—' }}</td><td class="small">{{ p.note || '' }}<small class="muted"> {{ p.created_by || '' }}</small></td>
                <td class="nowrap"><button class="btn btn--ghost btn--xs" :disabled="busy" @click="delPay(p)">✕</button></td></tr>
              <tr v-if="!cur.payments.length"><td colspan="6" class="muted c">Оплат ещё нет</td></tr>
            </tbody>
          </table>
          <div class="card__head"><b class="small">Напоминания</b>
            <button class="btn btn--sm btn--ghost" :disabled="busy" @click="remind">Напомнить сейчас</button></div>
          <p class="muted small">Сами — за 10, 5, 3, 1 день и в день оплаты, после срока — раз в 3 дня.
            {{ d.mail ? 'Письмо уходит на почту фирмы.' : 'Почта для писем не настроена (CONTROL_MAIL_FROM) — напоминание видит администратор фирмы над страницей программы.' }}</p>
          <table v-if="cur.reminders.length" class="table table--dense">
            <tbody><tr v-for="(r, i) in cur.reminders" :key="i"><td class="nowrap">{{ r.sent_at }}</td><td class="nowrap">{{ remindKind(r.kind) }}</td>
              <td class="nowrap">{{ ({ email: 'письмо', email_fail: 'письмо не ушло', list: 'в программе' })[r.channel] || r.channel }}</td><td class="small muted">{{ r.note }}</td></tr></tbody>
          </table>
        </template>

        <!-- Состояние -->
        <template v-else-if="tab === 'state'">
          <div class="ctl-facts">
            <div><span>Связь</span><b>{{ cur.last_seen_at ? cur.last_seen_at : 'ещё не было' }}</b></div>
            <div><span>Интерфейс</span><b>{{cur.last_seen_at?'Версия '+(cur.ui_release || 1):'—'}}</b></div>
            <div><span>Сборка</span><b>{{ cur.version || '—' }} <code v-if="cur.sha">{{ cur.sha.slice(0, 7) }}</code></b></div>
            <div><span>Обновления</span><b>{{ cur.protocol ? 'По команде владельца' : cur.channel }}</b></div>
            <div v-if="cur.available"><span>Доступна</span><b>{{ cur.available }}</b></div>
            <div><span>Пользователей</span><b>{{ cur.users ?? '—' }}</b></div>
            <div><span>Последний вход</span><b>{{ cur.last_login || '—' }}</b></div>
            <div><span>Заказов</span><b>{{ cur.orders ? cur.orders.total + ' (за месяц ' + cur.orders.month + ')' : '—' }}</b></div>
            <div><span>Последний заказ</span><b>{{ cur.orders && cur.orders.last ? date(cur.orders.last) : '—' }}</b></div>
            <div><span>База</span><b>{{ cur.db_bytes ? mb(cur.db_bytes) : '—' }}</b></div>
            <div><span>Копий базы</span><b>{{ cur.backups ? cur.backups.count + ' · ' + mb(cur.backups.bytes) : '—' }}</b></div>
            <div><span>Последняя копия</span><b :class="{ 'text-danger': cur.backups && old(cur.backups.last) }">{{ cur.backups && cur.backups.last ? cur.backups.last : '—' }}</b></div>
            <div><span>Архив PDF</span><b>{{ cur.archive ? (cur.archive.enabled ? cur.archive.count + ' заказов · ' + mb(cur.archive.bytes) : 'выключен') : '—' }}</b></div>
            <div><span>Свободно на диске</span><b>{{ cur.disk_free ? mb(cur.disk_free) : '—' }}</b></div>
            <div><span>PHP</span><b>{{ cur.php || '—' }}</b></div>
            <div><span>Папка</span><b class="small">{{ cur.docroot || '—' }}</b></div>
            <div><span>База данных</span><b>{{ cur.db_name || '—' }}</b></div>
          </div>
          <p v-if="cur.update_msg" class="alert alert--error small">Последнее обновление не удалось: {{ cur.update_msg }}</p>
          <p class="muted small">Резервные копии и вся база остаются у фирмы, на её сайте. Сюда приходят только цифры.</p>
        </template>

        <!-- Команды -->
        <template v-else-if="tab === 'cmd'">
          <p class="muted small">Команда уходит копии при следующей связи (до 5 минут), результат появится в списке ниже.</p>
          <div class="btn-row">
            <button class="btn btn--sm btn--ghost" :disabled="busy || !canCmd" @click="cmd('backup')">Сделать резервную копию</button>
            <span v-if="cur.protocol && !d.supports_password_change" class="muted small">Проверьте установку версии WIN и обновление базы для смены временного пароля.</span>
            <button v-else class="btn btn--sm btn--ghost" :disabled="busy || !canCmd" @click="cmd(cur.protocol?'sync_version':'update')">{{cur.protocol?'Установить версию win.proplex.kz · '+(d.self.stats.update?.sha || '—'):'Обновить старую копию'}}</button>
          </div>
          <div class="ctl-grid" style="align-items: end">
            <label class="field"><span>Логин администратора</span><input v-model="ra.login"></label>
            <label class="field"><span>Имя (если создать нового)</span><input v-model="ra.name"></label>
            <button class="btn btn--sm btn--ghost" style="justify-self: start" :disabled="busy || !canCmd || cur.protocol<2 || !ra.login" @click="cmd('reset_admin')">Выдать новый пароль</button>
          </div>
          <p class="muted small">Для действующего сотрудника откройте «Сотрудники» → «Выдать пароль». Если здесь указать новый логин, будет создан администратор.</p>
          <table class="table table--dense">
            <thead><tr><th>Задача</th><th class="c">Статус</th><th>Создана</th><th>Результат</th><th></th></tr></thead>
            <tbody><tr v-for="t in cur.tasks" :key="t.id">
              <td>{{ t.title }}<small class="muted"> {{ t.runner === 'server' ? '· сервер' : '' }}</small></td>
              <td class="c"><span class="ctl-st" :class="'ctl-st--' + t.status">{{ TASK_ST[t.status] || t.status }}</span></td>
              <td class="nowrap small">{{ t.created_at }}<br><span class="muted">{{ t.created_by || '' }}</span></td>
              <td class="small"><details v-if="t.result && t.result.includes('\\n')"><summary>{{ t.result.split('\\n').pop() }}</summary><pre class="ctl-log">{{ t.result }}</pre></details><span v-else>{{ t.result || '' }}</span></td>
              <td class="nowrap"><button v-if="t.status === 'queued'" class="btn btn--ghost btn--xs" :disabled="busy" @click="cancelTask(t)">Отменить</button></td>
            </tr>
            <tr v-if="!cur.tasks.length"><td colspan="5" class="muted c">Команд ещё не было</td></tr></tbody>
          </table>
        </template>

        <!-- Подключение и удаление -->
        <template v-else>
          <p class="small">Строки для файла <code>.env</code> копии — подключить её к панели. Ключ секретный: его знают только эта панель и копия.
            Для копии, созданной кнопкой «Создать сайт», они уже вписаны.</p>
          <pre class="ctl-env">{{ cur.env }}</pre>
          <div class="card ctl-danger">
            <b class="text-danger">Удалить копию</b>
            <p class="muted small">С сайтом на сервере: сначала полная выгрузка базы фирмы сохраняется у нас (storage/control/final), потом удаляются база и сайт.
              Без сервера — копия только уходит из этого списка, сайт фирмы продолжит работать без лицензии.</p>
            <div class="ctl-grid" style="align-items: end">
              <label class="field"><span>Для подтверждения введите {{ cur.domain || cur.code }}</span><input v-model="del.confirm"></label>
              <label v-if="d.provision && cur.domain" class="small"><input v-model="del.server" type="checkbox"> удалить сайт и базу с сервера</label>
              <button class="btn btn--sm btn--danger" style="justify-self: start" :disabled="busy || del.confirm !== (cur.domain || cur.code)" @click="remove">Удалить</button>
            </div>
          </div>
        </template>
      </div>

      <!-- Задачи сервера -->
      <div v-if="d && d.tasks.length" class="card">
        <div class="card__head"><h2 class="card__title">Последние задачи</h2>
          <small v-if="d.provision" :class="d.runner.alive ? 'text-ok' : 'muted'">Скрипт сервера: {{ d.runner.alive ? 'работает' : (d.runner.at ? 'последний раз ' + d.runner.at : 'не запускался') }}</small></div>
        <table class="table table--dense">
          <thead><tr><th>Фирма</th><th>Задача</th><th class="c">Статус</th><th>Создана</th><th class="ctl-hide-sm">Результат</th></tr></thead>
          <tbody><tr v-for="t in d.tasks.slice(0, 12)" :key="t.id">
            <td>{{ t.copy_name || '—' }}</td><td>{{ t.title }}</td><td class="c"><span class="ctl-st" :class="'ctl-st--' + t.status">{{ TASK_ST[t.status] || t.status }}</span></td>
            <td class="nowrap small">{{ t.created_at }}</td><td class="small ctl-hide-sm">{{ t.result ? t.result.split('\\n').pop() : '' }}</td>
          </tr></tbody>
        </table>
      </div>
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
    const TABS = [{ v: 'lic', t: 'Лицензия и места' }, { v: 'access', t: 'Системы и права' }, { v: 'staff', t: 'Сотрудники' }, { v: 'pay', t: 'Оплата' }, { v: 'state', t: 'Состояние' }, { v: 'cmd', t: 'Команды' }, { v: 'link', t: 'Подключение' }];

    const load = async () => {
      error.value = '';
      try { d.value = await api.control(); } catch (e) { error.value = e.message; }
    };
    let timer = null;
    onMounted(() => { load(); timer = setInterval(() => { if (!busy.value && !document.hidden) load(); }, 60000); });
    onBeforeUnmount(() => clearInterval(timer));

    const account=reactive({name:'',login:'',role:'manager'}), staff=ref([]),search=ref('');
    const officeRoles=computed(()=>Object.keys(d.value.roles).filter(k=>!['worker','admin','dealer'].includes(k)));
    const allProfiles=computed({
      get:()=>ed.value.modules.systems===null,
      set:v=>{ed.value.modules.systems=v?null:(cur.value.profiles||[]).map(p=>p.code)}
    });
    const availableProfiles=computed(()=>(d.value?.profiles||[]).filter(p=>(p.brand+' '+p.name+' '+p.code).toLowerCase().includes(search.value.toLowerCase())));
    const soleAdmin=u=>u.initial==='admin' && u.enabled && staff.value.filter(x=>x.initial==='admin' && x.enabled).length<2;
    const shownProfiles=computed(()=>(cur.value.profiles||[]).filter(p=>(p.name+' '+p.brand+' '+p.code).toLowerCase().includes(search.value.toLowerCase())));
    function saveAccess(){
      const c=cur.value,m=ed.value.modules;
      if(confirm('Применить ограничения для '+c.domain+'? Системы: '+(m.systems===null?'все':m.systems.length)+'. Запретов: '+m.deny.length+'.'))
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
        status: c.status === 'suspended' ? 'suspended' : 'active', seats, modules: { shop: c.modules.shop !== false, strict_expiry:!!c.modules.strict_expiry, deny:[...(c.modules.deny||[])], systems: c.modules.systems ? [...c.modules.systems] : null }, notice: c.notice || '',
        contact_name: c.contact_name || '', contact_phone: c.contact_phone || '', contact_email: c.contact_email || '', note: c.note || '' };
      pay.amount = c.fee || ''; pay.months = 1; pay.note = ''; pay.paid_on = today();
      del.confirm = ''; del.server = false;
    };
    async function open(id, keepTab = false) {
      error.value = ''; nf.value = null;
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

    function startNew() { search.value=""; error.value=""; cur.value = null; fe.value = {}; nf.value = blank(); msg.value = ''; }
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
    const addPay = () => act(() => api.addCopyPayment(cur.value.id, pay), (r) => 'Оплата записана' + (r.paid_until ? ' · оплачено до ' + date(r.paid_until) : ''));
    const delPay = (p) => { if (confirm('Удалить запись об оплате ' + money(p.amount) + ' от ' + date(p.paid_on) + '? «Оплачено до» не изменится.')) act(() => api.deleteCopyPayment(p.id), 'Запись удалена'); };
    const remind = () => act(() => api.copyRemind(cur.value.id), (r) => (r.channel === 'email' ? 'Письмо отправлено' : r.channel === 'email_fail' ? 'Письмо не ушло — проверьте почту сервера' : 'Напоминание записано (почта не настроена)'));
    async function cmd(kind) {
      const c = cur.value;
      if(kind==='sync_version' && !confirm('Установить на '+c.domain+' сборку '+d.value.self.stats.update.sha+' без запроса сотруднику? Перед заменой будет создана резервная копия.')) return;
      if(kind==='reset_admin' && !confirm('Выдать пароль для '+ra.login+' на '+c.domain+'? Если логина нет, будет создан администратор.')) return;
      await act(() => api.copyCommand(c.id, kind === 'reset_admin' ? { kind, login: ra.login, name: ra.name } : kind === 'sync_version' ? {kind, sha:d.value.self.stats.update.sha} : { kind }), 'Команда отправится при следующей связи',true,r=>showKey(c,r));
    }
    const cancelTask = (t) => act(() => api.cancelCtlTask(t.id), 'Задача отменена');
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
    const SHORT = { admin: 'А', office: 'О', install: 'М', shop: 'Ц' };
    const short = (g) => SHORT[g] || g;
    const seatCls = (c, g) => {
      const lim = c.seats[g];
      const u = c.used ? c.used[g] : null;
      if (lim === undefined || lim === null || u === null) return '';
      return u > lim ? 'is-over' : u >= lim ? 'is-full' : '';
    };
    const mb = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' ГБ' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
    const ago = (t) => {
      const m = Math.round((Date.now() - new Date(String(t).replace(' ', 'T')).getTime()) / 60000);
      return m < 60 ? m + ' мин' : m < 1440 ? Math.round(m / 60) + ' ч' : Math.round(m / 1440) + ' дн.';
    };
    const old = (t) => t && Date.now() - new Date(String(t).replace(' ', 'T')).getTime() > 3 * 86400000;
    // d10 — за 10 дней, d0 — в день оплаты, late-3 — через 3 дня после срока, manual:… — кнопкой
    const remindKind = (k) => {
      k = String(k);
      if (k.startsWith('manual:')) return 'вручную';
      if (k === 'd0') return 'в день оплаты';
      if (k.startsWith('d')) return 'за ' + k.slice(1) + ' дн.';
      if (k.startsWith('late')) return 'просрочено ' + k.slice(5) + ' дн.';
      return k;
    };
    const canCmd = computed(() => cur.value && !['deleting', 'deleted'].includes(cur.value.status));

    return { availableProfiles,soleAdmin,account,staff,officeRoles,allProfiles,shownProfiles,search,saveAccess,staffCommand,d, cur, ed, nf, fe, tab, error, msg, busy, keyBox, keyData, keyText, clientText, askKey, issueKey, closeKey, copyKey, pay, ra, del, TABS, TASK_ST, load, open, startNew, autoDomain, create, save, addPay, delPay, remind, cmd, cancelTask, remove,
      head, tone, statusText, statusPill, short, seatCls, mb, ago, old, remindKind, canCmd, date, money };
  },
};

MODULE;
