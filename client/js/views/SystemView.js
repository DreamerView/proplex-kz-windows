import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';

/** Обновления базы и резервные копии. */
export default {
  name: 'SystemView',
  template: `
    <div class="sys-page">
      <p v-if="error" class="alert alert--error" style="white-space: pre-line">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <details class="card version-history">
        <summary>Интерфейс · Версия 2 <small>Что изменилось</small></summary>
        <div><b>Версия 2</b><span>Название и логотип компании, список сотрудников, оплата в боковом меню администратора.</span></div>
        <div><b>Версия 1</b><span>Первый выпуск для компаний. Вход с временным паролем и управление доступом.</span></div>
      </details>
      <!-- Лицензия копии (подключена к панели копий поставщика): тариф, оплата, места, связь -->
      <div v-if="s && s.licence && s.licence.managed" class="card">
        <div class="card__head"><h2 class="card__title">Лицензия программы<small v-if="s.licence.plan" class="muted"> · {{ s.licence.plan }}</small></h2></div>
        <div v-if="s.licence.mode !== 'free'" class="sys-upd">
          <span>Оплачено до: <b :class="licTone">{{ s.licence.paid_until ? ymd(s.licence.paid_until) : 'без срока' }}</b>
            <small v-if="s.licence.days_left !== null" class="muted"> · {{ s.licence.days_left >= 0 ? 'осталось дней: ' + s.licence.days_left : 'просрочено на ' + (-s.licence.days_left) + ' дн.' }}</small></span>
          <span v-if="s.licence.mode === 'grace'" class="text-danger">С {{ ymd(s.licence.readonly_from) }} программа станет «только для просмотра»</span>
          <span v-if="s.licence.mode === 'readonly'" class="text-danger">Режим «только просмотр»: смотреть и скачивать можно, изменять — нет</span>
          <span v-if="s.licence.mode === 'suspended'" class="text-danger">Доступ приостановлен поставщиком</span>
          <span v-if="s.licence.contact">Поставщик: <b>{{ s.licence.contact }}</b></span>
        </div>
        <p v-else class="muted small">Лицензия ещё не получена — программа работает без ограничений, пока не свяжется с поставщиком.</p>
        <p v-if="s.licence.notice" class="alert alert--info">{{ s.licence.notice }}</p>
        <p class="muted small">Места по ролям — на странице «Сотрудники и роли».
          <template v-if="s.control_link">Связь с поставщиком: <span v-if="s.control_link.ok_at">{{ when(Date.parse(s.control_link.ok_at) / 1000) }}</span><span v-else>ещё не было</span><span v-if="s.control_link.error" class="text-danger"> · ошибка: {{ s.control_link.error }}</span>.</template></p>
      </div>

      <!-- без блока GitHub размер базы и PHP показать одной строкой -->
      <p v-if="s && !s.update" class="statline"><span>база <b>{{ s.db_mb }} МБ</b></span><span>PHP <b>{{ s.php }}</b></span></p>

      <div v-if="s && s.update && !s.update.manual" class="card">
        <div class="card__head"><h2 class="card__title">Обновление программы с GitHub</h2>
          <button class="btn btn--sm" :disabled="busy || !s.update.can_run" @click="updateApp">{{ busy ? 'Проверяю…' : 'Проверить и обновить сейчас' }}</button></div>
        <p class="muted small adm-about">Программа сама проверяет GitHub ({{ s.update.repo }}, ветка {{ s.update.branch }}) раз в {{ s.update.every_min }} мин, пока ею пользуются.
          Появился новый коммит — скачивает его и ставит поверх. Не трогает <code>.env</code> (пароли базы) и <code>storage/</code> (копии, журналы).
          Обновления базы применяются сами, с резервной копией перед этим. Заходить в панель хостинга не нужно.</p>
        <div class="sys-upd">
          <span>Автообновление: <b :class="s.update.auto ? 'text-ok' : 'text-danger'">{{ s.update.auto ? 'включено' : 'выключено' }}</b><small v-if="!s.update.auto" class="muted"> — {{ s.update.off_reason }}</small></span>
          <span>Сборка программы <b v-if="s.update.installed && s.update.installed.version">{{ s.update.installed.version }} </b><a v-if="s.update.sha" :href="'https://github.com/' + s.update.repo + '/commit/' + s.update.sha" target="_blank" rel="noopener"><code>{{ s.update.sha.slice(0, 7) }}</code></a><span v-else class="muted">ещё не обновлялась отсюда</span>
            <small v-if="s.update.deployed_at" class="muted"> · {{ when(s.update.deployed_at) }}</small></span>
          <span v-if="s.update.checked_at">Проверка: <small class="muted">{{ when(s.update.checked_at) }}</small></span>
          <span v-if="s.update.app_bytes" title="По списку установленной версии, без базы данных, резервных копий и загрузок">Программа <b>{{ (s.update.app_bytes / 1048576).toFixed(2) }} МиБ</b> · {{ s.update.file_count }} файлов</span>
          <span v-if="s.backups?.length">Копии БД <b>{{ (s.backups.reduce((sum,b)=>sum+Number(b.size||0),0) / 1048576).toFixed(2) }} МиБ</b></span>
          <span>База: <b>{{ s.db_mb }} МБ</b><small class="muted"> · PHP {{ s.php }}</small></span>
        </div>
        <p v-if="s.update.error" class="alert alert--error">Последняя попытка не удалась: {{ s.update.error }}</p>
      </div>

      <!-- Ручное обновление (UPDATE_AUTO=0): проверить → что нового → обновить с копией; откатить -->
      <div v-if="s && s.update && s.update.manual" class="card">
        <div class="card__head"><h2 class="card__title">Обновление программы</h2>
          <button class="btn btn--sm" :disabled="busy" @click="checkUpd">{{ checking ? 'Проверяю…' : 'Проверить обновления' }}</button></div>
        <p class="muted small adm-about">Программа обновляется только по кнопке «Обновить» (ветка {{ s.update.branch }}). Перед обновлением делается резервная копия базы
          и копия заменяемых файлов; если что-то пойдёт не так — всё вернётся как было. Данные, пароли базы (<code>.env</code>) и копии (<code>storage/</code>) не трогаются.</p>
        <div class="sys-upd">
          <span>Установлена сборка <b>{{ s.update.installed && s.update.installed.version || '—' }}</b><small v-if="s.update.installed && s.update.installed.title" class="muted"> · {{ s.update.installed.title }}</small>
            <small v-if="s.update.deployed_at" class="muted"> · {{ when(s.update.deployed_at) }}</small></span>
          <span v-if="s.update.checked_at">Проверка: <small class="muted">{{ when(s.update.checked_at) }}</small></span>
          <span>База: <b>{{ s.db_mb }} МБ</b><small class="muted"> · PHP {{ s.php }}</small></span>
        </div>
        <p v-if="!s.update.can_run" class="muted small">Обновлять здесь нельзя: {{ s.update.off_reason }}.</p>

        <p v-if="updating" class="alert alert--info">Обновляю{{ stepText ? ': ' + stepText : '' }}… Не закрывайте страницу — займёт 1–3 минуты.</p>
        <template v-else-if="avail">
          <div class="sys-upd" style="margin-top: 8px; border-style: solid">
            <span>Доступна версия <b>{{ avail.version || '—' }}</b><small v-if="avail.title" class="muted"> · {{ avail.title }}</small>
              <small v-if="avail.version && avail.version === installedV" class="muted"> (исправления в этой версии)</small>
              <small v-if="avail.date" class="muted"> · {{ ymd(avail.date) }}</small></span>
            <button v-if="!availReason" class="btn btn--sm" :disabled="busy || !s.update.can_run" @click="doUpdate">Обновить{{ avail.version ? ' до версии ' + avail.version : '' }}</button>
          </div>
          <p v-if="availReason" class="muted small">Обновить нельзя: {{ availReason }}.</p>
          <details v-if="news.length" class="fold" style="margin-top: 6px"><summary>Что нового <small>{{ news.length === 1 ? 'версия ' + news[0].version : 'версии ' + news[news.length - 1].version + '–' + news[0].version }}</small></summary>
            <div style="max-height: 55vh; overflow: auto">
              <div v-for="n in news" :key="n.version" style="margin: 6px 0 10px">
                <b>Версия {{ n.version }}: {{ n.title }}</b>
                <ul class="small" style="margin: 4px 0 0; padding-left: 18px">
                  <li v-for="(l, i) in lines(n.text)" :key="i" :style="l.sub ? 'margin-left: 16px' : ''" v-html="l.html"></li>
                </ul>
              </div>
            </div>
          </details>
        </template>
        <p v-else-if="checkedNone" class="alert alert--ok">Установлена последняя версия.</p>

        <p v-if="!updating && broken" class="alert alert--error">Обновление оборвалось ({{ stepName(s.update.progress.step) }}) — верните прежнюю версию кнопкой «Откатить».</p>
        <p v-if="!updating && s.update.last && s.update.last.message !== error && s.update.last.message !== msg" class="small" :class="s.update.last.ok ? 'text-ok' : 'text-danger'">{{ when(s.update.last.at) }}: {{ s.update.last.message }}</p>
        <div v-if="!updating && s.update.rollback" class="sys-restore" style="margin-top: 8px">
          <span class="small">Последнее обновление: версия {{ s.update.rollback.from || '—' }} → {{ s.update.rollback.to || '—' }}<span v-if="s.update.rollback.at" class="muted"> · {{ when(s.update.rollback.at) }}</span></span>
          <button class="btn btn--sm btn--danger" :disabled="busy || !s.update.can_run" @click="rollbackUpd">{{ rollingBack ? 'Откатываю…' : '↺ Откатить последнее обновление' }}</button>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h2 class="card__title">Обновления базы
            <small v-if="s" class="muted" title="применено из файлов обновлений">{{ s.migrations.applied.length }} из {{ s.migrations.files }} · {{ s.migrations.pending.length ? 'ждут: ' + s.migrations.pending.length : 'всё применено' }}</small></h2>
          <button class="btn btn--sm" :disabled="busy || !s || !s.migrations.pending.length" @click="migrate">Применить обновления</button></div>
        <p class="muted small adm-about">Новые версии программы приносят файлы обновлений (папка <code>database/migrations</code>). Они применяются сами при первом
          обращении после загрузки файлов на хостинг — один раз, в порядке номеров, с резервной копией перед этим. Здесь — журнал и ручной запуск.</p>
        <div v-if="s && s.migrations.pending.length" class="alert alert--info">Ждут применения: {{ s.migrations.pending.join(', ') }}</div>
        <details class="fold"><summary>Журнал <small>{{ s ? s.migrations.applied.length : 0 }}</small></summary>
          <table class="table table--dense"><tbody>
            <tr v-for="m in (s ? [...s.migrations.applied].reverse() : [])" :key="m.name"><td>{{ m.name }}</td><td class="muted small">{{ m.applied_at }}</td><td class="muted small">{{ m.note || '' }}</td></tr>
          </tbody></table>
        </details>
      </div>

      <div class="card">
        <div class="card__head"><h2 class="card__title">Выгрузка и загрузка данных</h2>
          <a class="btn btn--sm" href="/api/system/export" @click="later">⬇ Скачать выгрузку</a></div>
        <p class="muted small adm-about">Выгрузка — все данные программы одним файлом (.sql.gz): заказы, клиенты, справочники, цены, пользователи, настройки.
          Собирается заново при каждом скачивании, поэтому всегда актуальна; таблицы берутся из базы, так что данные будущих версий тоже попадут в файл.
          Файл загружается при установке программы на новом сервере (мастер установки → «Загрузить выгрузку») или здесь.
          Выгрузку из прежней версии можно загрузить в новую — база обновится сама.</p>
        <div class="sys-restore">
          <label class="small">Загрузить из файла <input type="file" accept=".gz,.sql" @change="pick"></label>
          <label class="small sys-restore__ok"><input type="checkbox" v-model="agree"> Понимаю: все текущие данные заменятся данными файла (перед этим будет резервная копия)</label>
          <button class="btn btn--sm btn--danger" :disabled="busy || !file || !agree" @click="restoreFile">Загрузить</button>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><h2 class="card__title">Выгрузка справочника для новой фирмы</h2>
          <a class="btn btn--sm" href="/api/system/export-catalog">⬇ Скачать справочник</a></div>
        <p class="muted small adm-about">Для отдельной копии программы другой фирмы: системы, материалы, цены, фурнитура, правила, настройки и шаблоны — без заказов, клиентов,
          пользователей, сотрудников и склада; реквизиты компании — пустые. Загружается в мастере установки новой копии («Загрузить выгрузку»).</p>
      </div>

      <!-- Архив заказов в PDF: каждый заказ — свой PDF, открывается без программы -->
      <div v-if="s && s.archive && s.archive.ready" class="card">
        <div class="card__head"><h2 class="card__title">Архив заказов в PDF
            <small v-if="s.archive.count" class="muted">{{ s.archive.count }} из {{ s.archive.orders }} · {{ mb(s.archive.bytes) }}</small></h2>
          <span class="btn-row">
            <button v-if="s.archive.enabled" class="btn btn--sm btn--ghost" :disabled="busy" @click="archiveRun">{{ archBusy ? 'Собираю…' : 'Собрать сейчас' }}</button>
            <a v-if="s.archive.count" class="btn btn--sm" href="/api/archive/zip">⬇ Скачать весь архив (ZIP)</a>
          </span></div>
        <p class="muted small adm-about">Каждый заказ сохраняется отдельным PDF: клиент, изделия с чертежами и размерами, суммы, оплаты, этапы и история изменений.
          Заказ изменился — его PDF пересобирается сам (раз в 10 минут, понемногу). PDF открывается любым просмотрщиком без программы — на случай,
          если программа или сервер будут недоступны. Удалённый заказ остаётся в архиве. В ZIP — PDF по месяцам и таблица всех заказов (Excel).</p>
        <label class="sys-arch__on"><input type="checkbox" :checked="s.archive.enabled" :disabled="busy" @change="archiveToggle($event.target.checked)">
          Вести архив заказов в PDF</label>
        <p v-if="s.archive.enabled && s.archive.pending" class="muted small">Ждут сборки: {{ s.archive.pending }} — соберутся сами за несколько минут или кнопкой «Собрать сейчас».</p>
        <p v-if="s.archive.errors" class="text-danger small">Не удалось собрать: {{ s.archive.errors }} — смотрите журнал ошибок PHP.</p>
        <table v-if="s.archive.months && s.archive.months.length" class="table table--dense">
          <thead><tr><th>Месяц</th><th class="c">Заказов</th><th class="c">Размер</th><th></th></tr></thead>
          <tbody><tr v-for="m in s.archive.months" :key="m.month">
            <td>{{ monthName(m.month) }}</td><td class="c">{{ m.count }}</td><td class="c">{{ mb(m.bytes) }}</td>
            <td class="nowrap"><a class="btn btn--ghost btn--xs" :href="'/api/archive/zip?month=' + m.month">⬇ ZIP за месяц</a></td>
          </tr></tbody>
        </table>
      </div>

      <div class="card">
        <div class="card__head"><h2 class="card__title">Резервные копии <small v-if="s" class="muted" title="резервных копий">{{ s.backups.length }}</small></h2>
          <button class="btn btn--sm" :disabled="busy" @click="backup">Создать копию сейчас</button></div>
        <p class="muted small adm-about">Копия — вся база программы (.sql.gz). Ежедневная делается автоматически, хранятся 14 последних. Восстановить: phpMyAdmin → Импорт этого файла.
          Копии лежат на хостинге в <code>storage/backup</code> (закрыта от интернета); скачивайте важные к себе.</p>
        <table class="table table--dense">
          <thead><tr><th>Файл</th><th>Когда</th><th class="r">Размер</th><th></th></tr></thead>
          <tbody><tr v-for="b in (s ? s.backups : [])" :key="b.name">
            <td>{{ b.name }}</td><td>{{ b.time }}</td><td class="r">{{ (b.size / 1048576).toFixed(2) }} МБ</td>
            <td class="nowrap"><a class="btn btn--ghost btn--xs" :href="'/api/system/download?name=' + encodeURIComponent(b.name)">⬇ Скачать</a>
              <button class="btn btn--ghost btn--xs" :disabled="busy" @click="restoreBackup(b)">↺ Восстановить</button></td>
          </tr></tbody>
        </table>
      </div>
    </div>
  `,
  setup() {
    const s = ref(null);
    const error = ref('');
    const msg = ref('');
    const busy = ref(false);
    const load = async () => { try { s.value = await api.system(); } catch (e) { error.value = e.message; } };
    onMounted(load);
    async function run(fn, ok) {
      busy.value = true; error.value = ''; msg.value = '';
      try { const r = await fn(); s.value = r.status; msg.value = ok(r); } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    // Архив заказов в PDF
    const archBusy = ref(false);
    const mb = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ');
    const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
    const monthName = (m) => { const [y, n] = String(m).split('-'); return (MONTHS[+n - 1] || n) + ' ' + y; };
    async function archiveToggle(on) {
      busy.value = true; error.value = ''; msg.value = '';
      try { s.value = { ...s.value, archive: (await api.archiveSettings(on)).data }; msg.value = on ? 'Архив включён — заказы соберутся в PDF за несколько минут' : 'Архив выключен (собранные PDF остаются)'; }
      catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    async function archiveRun() {
      busy.value = true; archBusy.value = true; error.value = ''; msg.value = '';
      try { const r = await api.archiveRun(); s.value = { ...s.value, archive: r.data }; msg.value = r.made ? 'Собрано заказов: ' + r.made : 'Все заказы уже в архиве'; if (r.errors && r.errors.length) error.value = r.errors.join('\n'); }
      catch (e) { error.value = e.message; } finally { busy.value = false; archBusy.value = false; }
    }
    const licTone = computed(() => ({ warn: 'text-warn', grace: 'text-danger', readonly: 'text-danger', suspended: 'text-danger' })[s.value?.licence?.mode] || 'text-ok');
    const migrate = () => run(api.migrate, (r) => (r.applied.length ? 'Применено: ' + r.applied.join(', ') + (r.backup ? ' · копия ' + r.backup : '') : 'Обновлений нет'));
    const backup = () => run(api.backup, (r) => 'Копия создана: ' + r.name);
    // После обновления — перезагрузить страницу, чтобы открылась новая версия
    const updateApp = () => run(api.updateApp, (r) => { if (r.updated) setTimeout(() => location.reload(), 1500); return r.message; });

    // ----- Ручное обновление (UPDATE_AUTO=0): проверить → что нового → обновить; откатить -----
    const checking = ref(false);
    const updating = ref(false);
    const rollingBack = ref(false);
    const chk = ref(null); // ответ «Проверить обновления»; до проверки — что запомнил сервер (state.available)
    const avail = computed(() => (chk.value ? chk.value.available : s.value?.update?.available) || null);
    const news = computed(() => (chk.value ? chk.value.news : avail.value?.news) || []);
    const installedV = computed(() => s.value?.update?.installed?.version ?? null);
    const availReason = computed(() => {
      if (chk.value) return chk.value.reason || '';
      const a = avail.value, v = installedV.value;
      return a && v && a.version && a.version < v ? `на GitHub версия ${a.version} — старее установленной ${v}` : '';
    });
    const checkedNone = computed(() => !!chk.value && !chk.value.available);
    const ymd = (d) => String(d).replace(/^(\d{4})-(\d\d)-(\d\d)/, '$3.$2.$1'); // 2026-12-15 12:29 → 15.12.2026 12:29
    const STEPS = { download: 'скачивание', backup: 'копия базы', snapshot: 'копия файлов', files: 'замена файлов', smoke: 'проверка запуска', migrate: 'обновление базы' };
    const stepName = (k) => STEPS[k] || k || '';
    const stepText = computed(() => {
      const p = s.value?.update?.progress;
      const keys = Object.keys(STEPS);
      return p && STEPS[p.step] ? `шаг ${keys.indexOf(p.step) + 1} из ${keys.length} — ${STEPS[p.step]}` : '';
    });
    // Обновление оборвалось (процесс на сервере убит): отметка шага старше 15 минут и есть что откатить
    const broken = computed(() => { const u = s.value?.update; return !!(u && u.progress && u.rollback && Date.now() / 1000 - u.progress.at > 900); });
    // Пункты «что нового» из README: экранировать, затем **жирный** и `код`
    const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const lines = (text) => String(text || '').split('\n').filter((l) => l.trim()).map((l) => ({
      sub: /^\s{2,}-/.test(l),
      html: esc(l.replace(/^\s*-\s+/, '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>'),
    }));
    async function checkUpd() {
      checking.value = busy.value = true; error.value = ''; msg.value = '';
      try { chk.value = await api.updateCheck(); await load(); } catch (e) { error.value = e.message; } finally { checking.value = busy.value = false; }
    }
    let poll = null;
    const stopPoll = () => { if (poll) { clearInterval(poll); poll = null; } };
    onBeforeUnmount(stopPoll);
    // Связь оборвалась (прокси хостинга не дождался), а сервер продолжает: ждать, пока шаги не закончатся, и показать итог
    async function waitDone() {
      for (let i = 0; i < 300; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        try {
          const r = await api.system();
          s.value = r;
          const p = r.update && r.update.progress;
          if (!p || Date.now() / 1000 - p.at > 900) break;
        } catch (e) { /* сервер занят — следующий раз */ }
      }
      const last = s.value?.update?.last;
      if (last && last.ok) { msg.value = last.message; setTimeout(() => location.reload(), 2000); }
      else error.value = last ? last.message : 'Связь прервалась — обновите страницу, чтобы увидеть результат';
    }
    async function doUpdate() {
      const v = avail.value?.version;
      if (!confirm(`Обновить программу${v ? ' до версии ' + v : ''}?

Перед обновлением делается резервная копия; если что-то пойдёт не так — всё вернётся.
Обновление занимает 1–3 минуты; в это время программа у остальных пользователей недоступна.`)) return;
      busy.value = updating.value = true; error.value = ''; msg.value = '';
      // Шаги — из состояния на сервере (страница «Система» отвечает и во время обновления)
      poll = setInterval(async () => { try { const r = await api.system(); if (updating.value) s.value = r; } catch (e) { /* занят */ } }, 3000);
      try {
        const r = await api.updateApp();
        stopPoll();
        s.value = r.status; chk.value = null; msg.value = r.message;
        if (r.updated) setTimeout(() => location.reload(), 2000);
      } catch (e) {
        stopPoll();
        chk.value = null;
        if (e.status === 0 || e.status >= 502) await waitDone();
        else { error.value = e.message; await load(); }
      } finally { stopPoll(); updating.value = busy.value = false; }
    }
    async function rollbackUpd() {
      const rb = s.value.update.rollback;
      if (!confirm(`Откатить последнее обновление — вернуть версию ${rb.from || 'прежнюю'} (сейчас ${rb.to || 'новая'})?

Вернутся файлы программы и база данных — из копии ${rb.db_backup || ''}, сделанной перед обновлением${rb.at ? ' ' + when(rb.at) : ''}.
Всё, что внесли в программу после обновления (заказы, оплаты, правки справочников), пропадёт: оно останется только в резервной копии, которая будет сделана перед откатом.`)) return;
      busy.value = rollingBack.value = true; error.value = ''; msg.value = '';
      try {
        const r = await api.updateRollback();
        s.value = r.status; chk.value = null; msg.value = r.message;
        setTimeout(() => location.reload(), 2500);
      } catch (e) { error.value = e.message; await load(); } finally { busy.value = rollingBack.value = false; }
    }
    const when = (t) => new Date(t * 1000).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    // Выгрузка формируется на сервере — список копий обновить чуть позже
    const later = () => setTimeout(load, 4000);
    const file = ref(null);
    const agree = ref(false);
    const pick = (e) => { file.value = e.target.files[0] || null; };
    async function restore(fn) {
      busy.value = true; error.value = ''; msg.value = '';
      try {
        const r = (await fn()).report || {};
        msg.value = `Данные загружены: таблиц ${r.tables}` + (r.applied && r.applied.length ? `, база обновлена (${r.applied.length})` : '')
          + (r.backup ? `. Прежние данные — в копии ${r.backup}` : '') + '. Войдите заново…';
        setTimeout(() => { window.location.href = '/login'; }, 2500);
      } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    const restoreFile = () => restore(() => api.restoreFile(file.value));
    const restoreBackup = (b) => {
      if (!confirm(`Вернуть данные из копии ${b.name} (${b.time})?
Все текущие данные заменятся данными копии; перед этим будет сделана резервная копия текущих.`)) return;
      restore(() => api.restoreBackup(b.name));
    };
    return { s, error, msg, busy, migrate, backup, updateApp, when, later, file, agree, pick, restoreFile, restoreBackup, archBusy, mb, monthName, archiveToggle, archiveRun, licTone,
      checking, updating, rollingBack, avail, news, installedV, availReason, checkedNone, ymd, stepName, stepText, broken, lines, checkUpd, doUpdate, rollbackUpd };
  },
};
