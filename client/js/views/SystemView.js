import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { num, verName } from '../format.js';
import { auth } from '../auth.js';

/**
 * Обновления программы, лицензия и данные — на первой вкладке; резервные копии, архив заказов в PDF и журнал — отдельными вкладками.
 * Откуда берутся обновления (хранилище, ветка, коммит), видит только владелец программы (u.tech): фирмам это не показывается.
 * Даты — одной записью «23.12.2026 22:08», размеры — «28,5 МБ».
 */
// Вид резервной копии по имени файла: [начало имени, группа (цвет метки и отбор), название, что показать мелко]
const BK_KINDS = [
  [/^daily_/, 'day', 'Ежедневная'],
  [/^manual_/, 'man', 'Вручную'],
  [/^panel_/, 'man', 'По команде поставщика'],
  [/^export_/, 'man', 'Выгрузка данных'],
  [/^before_restore_/, 'pre', 'Перед загрузкой данных'],
  [/^before_update_v(\d+)_/, 'pre', 'Перед обновлением', (m) => (+m[1] ? 'была сборка ' + m[1] : '')],
  [/^before_update_/, 'pre', 'Перед обновлением'],
  [/^before_(\d{3})_(.+?)_\d{8}_\d{6}\./, 'pre', 'Перед обновлением', (m) => 'база ' + m[1] + ' ' + m[2]],
  [/^_+(.+?)_\d{8}_\d{6}\./, 'pre', 'Перед загрузкой базы', (m) => m[1].replace(/_/g, ' ')],
];
const BK_GROUPS = [['all', 'все'], ['day', 'ежедневные'], ['pre', 'перед изменениями'], ['man', 'вручную'], ['oth', 'прочие']];
const bkKind = (name) => {
  for (const [re, g, t, x] of BK_KINDS) {
    const m = re.exec(name);
    if (m) return { g, t, x: x ? x(m) : '' };
  }
  return { g: 'oth', t: name.replace(/\.sql(\.gz)?$/, ''), x: '' };
};

export default {
  name: 'SystemView',
  template: `
    <div class="sys-page">
      <p v-if="error" class="alert alert--error" style="white-space: pre-line">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <p v-if="!s && !error" class="muted">Загружаю…</p>

      <template v-if="s">
        <!-- Главное — программа, лицензия и данные; копии, архив и журнал — отдельными вкладками -->
        <div class="tabs sys-tabs" role="tablist">
          <button v-for="t in tabs" :key="t.k" type="button" role="tab" :aria-selected="tab === t.k" :class="{ 'is-active': tab === t.k }" @click="tab = t.k">{{ t.n }}<small v-if="t.c">{{ t.c }}</small></button>
        </div>

        <div v-show="tab === 'main'" class="sys-cols">
          <div class="sys-col">
            <!-- Программа: версия и обновление -->
            <div class="card">
              <div class="card__head"><h2 class="card__title">Программа</h2>
                <button v-if="u && !u.manual && !s.managed" class="btn btn--sm" :disabled="busy || !u.can_run" @click="updateApp">{{ appBusy ? 'Проверяю…' : 'Проверить и обновить' }}</button>
                <button v-else-if="u && !s.managed" class="btn btn--sm" :disabled="busy" @click="checkUpd">{{ checking ? 'Проверяю…' : 'Проверить обновления' }}</button></div>
              <div class="sys-ver">
                <b class="sys-ver__n" data-no-tr>{{ u && u.installed && u.installed.label ? 'V ' + u.installed.label : 'сборка ' + (installedV ?? '—') }}</b>
                <span v-if="u && u.installed && u.installed.label" class="muted">{{ u.installed.date ? 'от ' + dt(u.installed.date) + ' · ' : '' }}сборка {{ installedV ?? '—' }}</span>
                <span v-if="u && u.deployed_at" class="muted">установлена {{ dt(u.deployed_at) }}</span>
                <a v-if="u && u.tech && u.link" :href="u.link" target="_blank" rel="noopener" title="Коммит в хранилище программы"><code>{{ u.sha.slice(0, 7) }}</code></a>
              </div>

              <!-- Копия фирмы: версию разрешает поставщик программы, ставит администратор фирмы — сейчас или позже -->
              <template v-if="u && s.managed">
                <p v-if="updating" class="alert alert--info">Обновляю{{ stepText ? ': ' + stepText : '' }}… Не закрывайте страницу — займёт 1–3 минуты.</p>
                <div v-else-if="s.offer" class="sys-upd sys-upd--new">
                  <div class="sys-upd__head">
                    <span class="sys-upd__ico" aria-hidden="true">⬆</span>
                    <div class="sys-upd__t"><b>Доступно обновление: <span data-no-tr>{{ verName(s.offer) }}</span></b>
                      <small><template v-if="s.offer.build">сборка {{ s.offer.build }}</template><template v-if="s.offer.build && s.offer.title"> · </template>{{ s.offer.title }}</small></div>
                    <button v-if="!ask" class="btn" :disabled="busy || !u.can_run" @click="ask = true">{{ 'Обновить' + (s.offer.label ? ' до V ' + s.offer.label : '') }}</button>
                  </div>
                  <div v-if="ask" class="sys-upd__ask" role="alertdialog" aria-label="Обновить программу">
                    <b>Обновить программу до <span data-no-tr>{{ verName(s.offer) }}</span> сейчас?</b>
                    <small>Сохраните открытые заказы и предупредите сотрудников: 1–3 минуты программа будет недоступна всем.
                      Сначала делается резервная копия базы и файлов; если что-то пойдёт не так — всё вернётся как было.</small>
                    <span class="btn-row">
                      <button class="btn btn--sm" :disabled="busy || !u.can_run" @click="doOffered">Да, обновить</button>
                      <button class="btn btn--sm btn--ghost" :disabled="busy" @click="ask = false">Позже</button>
                    </span>
                  </div>
                  <p v-if="s.offer.note" class="small sys-note"><b>Сообщение поставщика программы:</b> {{ s.offer.note }}</p>
                  <p v-if="!u.can_run" class="muted small">Обновлять здесь нельзя: {{ u.off_reason }}.</p>
                  <details v-if="offerNews.length" class="fold" open><summary>Что нового <small>{{ offerNews.length === 1 ? 'сборка ' + offerNews[0].version : 'сборки ' + offerNews[offerNews.length - 1].version + '–' + offerNews[0].version }}</small></summary>
                    <div class="sys-news">
                      <div v-for="n in offerNews" :key="n.version">
                        <b class="small">Версия {{ n.version }}: {{ n.title }}</b>
                        <ul><li v-for="(l, i) in lines(n.text)" :key="i" :style="l.sub ? 'margin-left: 16px' : ''" v-html="l.html"></li></ul>
                      </div>
                    </div>
                  </details>
                  <p v-if="!ask" class="muted small">Можно обновиться позже: разрешение остаётся, кнопка будет здесь.</p>
                </div>
                <div v-else class="sys-upd">
                  <div class="sys-upd__head">
                    <span class="sys-upd__ico sys-upd__ico--ok" aria-hidden="true">✓</span>
                    <div class="sys-upd__t"><b>Новых обновлений нет</b>
                      <small>У вас последняя разрешённая версия<template v-if="s.control_link && s.control_link.ok_at"> · проверено {{ dt(s.control_link.ok_at) }}</template></small></div>
                    <button class="btn btn--sm btn--ghost" :disabled="busy" @click="askNow">{{ asking ? 'Проверяю…' : 'Проверить сейчас' }}</button>
                  </div>
                  <ol class="sys-steps" aria-label="Как обновляется программа">
                    <li>Поставщик программы разрешает вам новую версию</li>
                    <li>Здесь и вверху страницы появляется кнопка «Обновить»</li>
                    <li>Вы нажимаете её, когда удобно, — через 1–3 минуты программа обновлена</li>
                  </ol>
                </div>
                <p v-if="!updating && broken" class="alert alert--error">Обновление оборвалось ({{ stepName(u.progress.step) }}) — сообщите поставщику программы.</p>
                <p v-else-if="!updating && u.last && !u.last.ok && u.last.message !== error" class="small text-danger">{{ dt(u.last.at) }}: {{ u.last.message }}</p>
              </template>

              <template v-if="u && !u.manual && !s.managed">
                <p v-if="!u.auto" class="small text-danger">Автообновление выключено: {{ u.off_reason }}.</p>
                <p v-if="u.error" class="alert alert--error">Последняя попытка не удалась: {{ u.error }}</p>
                <p v-if="u.tech" class="muted small adm-about">Программа сама проверяет хранилище ({{ u.repo }}, ветка {{ u.branch }}) раз в {{ u.every_min }} мин, пока ею пользуются.
                  Появился новый коммит — скачивает его и ставит поверх. Не трогает <code>.env</code> (пароли базы) и <code>storage/</code> (копии, журналы).
                  Обновления базы применяются сами, с резервной копией перед этим. Заходить в панель хостинга не нужно.</p>
                <p v-else class="muted small adm-about">Программа сама проверяет обновления раз в {{ u.every_min }} мин, пока ею пользуются, и ставит новую версию поверх.
                  Данные, настройки и резервные копии не трогаются. Обновления базы применяются сами, с резервной копией перед этим.</p>
              </template>
              <!-- Ручное обновление (UPDATE_AUTO=0): проверить → что нового → обновить с копией; откатить -->
              <template v-if="u && u.manual && !s.managed">
                <p class="muted small adm-about">Программа обновляется только по кнопке «Обновить»<template v-if="u.tech"> (ветка {{ u.branch }})</template>. Перед обновлением делается резервная копия базы
                  и копия заменяемых файлов; если что-то пойдёт не так — всё вернётся как было. Данные, настройки и резервные копии не трогаются.</p>
                <p v-if="!u.can_run" class="muted small">Обновлять здесь нельзя: {{ u.off_reason }}.</p>
                <p v-if="updating" class="alert alert--info">Обновляю{{ stepText ? ': ' + stepText : '' }}… Не закрывайте страницу — займёт 1–3 минуты.</p>
                <template v-else-if="avail">
                  <div class="sys-avail">
                    <span>Доступна версия <b>{{ avail.label ? 'V ' + avail.label + ' · сборка ' + (avail.version || '—') : avail.version || '—' }}</b><small v-if="avail.title" class="muted"> · {{ avail.title }}</small>
                      <small v-if="avail.version && avail.version === installedV" class="muted"> (исправления в этой версии)</small>
                      <small v-if="avail.date" class="muted"> · {{ dt(avail.date) }}</small></span>
                    <button v-if="!availReason" class="btn btn--sm" :disabled="busy || !u.can_run" @click="doUpdate">Обновить{{ avail.version ? ' до версии ' + avail.version : '' }}</button>
                  </div>
                  <p v-if="availReason" class="muted small">Обновить нельзя: {{ availReason }}.</p>
                  <details v-if="news.length" class="fold"><summary>Что нового <small>{{ news.length === 1 ? 'версия ' + news[0].version : 'версии ' + news[news.length - 1].version + '–' + news[0].version }}</small></summary>
                    <div class="sys-news">
                      <div v-for="n in news" :key="n.version">
                        <b class="small">Версия {{ n.version }}: {{ n.title }}</b>
                        <ul><li v-for="(l, i) in lines(n.text)" :key="i" :style="l.sub ? 'margin-left: 16px' : ''" v-html="l.html"></li></ul>
                      </div>
                    </div>
                  </details>
                </template>
                <p v-else-if="checkedNone" class="small text-ok">✓ Установлена последняя версия.</p>
                <p v-if="!updating && broken" class="alert alert--error">Обновление оборвалось ({{ stepName(u.progress.step) }}) — верните прежнюю версию кнопкой «Откатить».</p>
                <div v-if="!updating && u.rollback" class="sys-line">
                  <span>Последнее обновление: версия {{ u.rollback.from || '—' }} → {{ u.rollback.to || '—' }}<span v-if="u.rollback.at" class="muted"> · {{ dt(u.rollback.at) }}</span></span>
                  <button class="btn btn--xs btn--danger" :disabled="busy || !u.can_run" @click="rollbackUpd">{{ rollingBack ? 'Откатываю…' : '↺ Откатить' }}</button>
                </div>
              </template>

              <div v-if="s.migrations.pending.length" class="sys-avail">
                <span>База данных ждёт обновления: {{ s.migrations.pending.length }}<template v-if="s.managed"> — применится само</template></span>
                <button v-if="!s.managed" class="btn btn--sm" :disabled="busy" @click="migrate">Применить</button>
              </div>
              <div class="dn-kv">
                <template v-if="u && !s.managed">
                  <div><span>Проверка</span><b>{{ u.checked_at ? dt(u.checked_at) : '—' }}</b></div>
                  <div><span>Обновление</span><b :class="u.manual ? '' : u.auto ? 'text-ok' : 'text-danger'">{{ u.manual ? 'по кнопке' : u.auto ? 'само, раз в ' + u.every_min + ' мин' : 'выключено' }}</b></div>
                  <div v-if="u.tech"><span>Ветка</span><b>{{ u.branch }}</b></div>
                </template>
                <div><span>База данных</span><b>{{ num(s.db_mb, 1) }} МБ<small v-if="!s.migrations.pending.length"> · актуальна</small></b></div>
                <div><span>Резервные копии</span><b><a href="#" @click.prevent="tab = 'bk'">{{ s.backups.length }} · {{ mb(bkBytes) }}</a></b></div>
                <div v-if="bkLast"><span>Последняя копия</span><b>{{ dt(bkLast) }}</b></div>
                <template v-if="u && u.tech">
                  <div v-if="u.app_bytes" title="По списку установленной версии, без базы данных, резервных копий и загрузок"><span>Программа</span><b>{{ mb(u.app_bytes) }}<small> · {{ u.file_count }} файлов</small></b></div>
                  <div><span>PHP</span><b>{{ s.php }}</b></div>
                </template>
              </div>
            </div>
          </div>

          <div class="sys-col">
            <!-- Лицензия копии (подключена к панели копий поставщика): оплата, связь -->
            <div v-if="s.licence && s.licence.managed" class="card">
              <div class="card__head"><h2 class="card__title">Лицензия <small v-if="s.licence.plan" class="muted">{{ s.licence.plan }}</small></h2>
                <span v-if="licPill" class="pill pill--xs" :class="licPill[1]">{{ licPill[0] }}</span></div>
              <div class="dn-kv">
                <template v-if="s.licence.mode !== 'free'">
                  <div><span>Оплачено до</span><b :class="licTone">{{ s.licence.paid_until ? dt(s.licence.paid_until) : 'без срока' }}</b></div>
                  <div v-if="s.licence.days_left !== null"><span>{{ s.licence.days_left >= 0 ? 'Осталось' : 'Просрочено' }}</span><b :class="licTone">{{ Math.abs(s.licence.days_left) }} дн.</b></div>
                </template>
                <div v-if="s.control_link"><span>Связь с поставщиком</span><b>{{ s.control_link.ok_at ? dt(s.control_link.ok_at) : 'ещё не было' }}</b></div>
                <div v-if="s.licence.contact" class="dn-kv__wide"><span>Поставщик</span><b>{{ s.licence.contact }}</b></div>
              </div>
              <p v-if="s.licence.mode === 'free'" class="muted small">Лицензия ещё не получена — программа работает без ограничений, пока не свяжется с поставщиком.</p>
              <p v-if="s.licence.mode === 'grace'" class="small text-danger">С {{ dt(s.licence.readonly_from) }} программа станет «только для просмотра».</p>
              <p v-if="s.licence.mode === 'readonly'" class="small text-danger">Режим «только просмотр»: смотреть и скачивать можно, изменять — нет.</p>
              <p v-if="s.licence.mode === 'suspended'" class="small text-danger">Доступ приостановлен поставщиком.</p>
              <p v-if="s.control_link && s.control_link.error" class="small text-danger">Нет связи с поставщиком программы — лицензия действует сохранённая.</p>
              <p v-if="s.licence.notice" class="alert alert--info">{{ s.licence.notice }}</p>
              <p class="muted small adm-about">Места по ролям — на странице «Сотрудники и роли».</p>
            </div>

            <!-- Данные: полная выгрузка, справочник для новой фирмы, загрузка из файла -->
            <div class="card">
              <div class="card__head"><h2 class="card__title">Данные <small class="muted">выгрузка и загрузка</small></h2></div>
              <div>
                <div class="sys-row"><span class="sys-row__t"><b>Полная выгрузка</b><small>все данные одним файлом — для переноса и про запас</small></span>
                  <a class="btn btn--sm" href="/api/system/export" @click="later">⬇ Скачать</a></div>
                <div v-if="!s.managed" class="sys-row"><span class="sys-row__t"><b>Справочник для новой фирмы</b><small>системы, материалы, цены, правила — без заказов, клиентов и сотрудников</small></span>
                  <a class="btn btn--sm btn--ghost" href="/api/system/export-catalog">⬇ Скачать</a></div>
                <div v-if="!s.managed" class="sys-row"><details class="fold sys-load"><summary>Загрузить данные из файла <small>заменит все текущие данные</small></summary>
                  <div class="sys-load__in">
                    <input type="file" accept=".gz,.sql" aria-label="Файл выгрузки" @change="pick">
                    <label class="sys-ok"><input type="checkbox" v-model="agree"> Понимаю: данные заменятся (перед этим будет резервная копия)</label>
                    <button class="btn btn--sm btn--danger" :disabled="busy || !file || !agree" @click="restoreFile">Загрузить</button>
                  </div>
                </details></div>
              </div>
              <p class="muted small adm-about">Выгрузка — все данные программы одним файлом: заказы, клиенты, справочники, цены, пользователи, настройки.
                Собирается заново при каждом скачивании, поэтому всегда актуальна. Файл загружается при установке программы на новом сервере или здесь.
                Выгрузку из прежней версии можно загрузить в новую — база обновится сама.</p>
            </div>
          </div>
        </div>

        <!-- Резервные копии: вид копии словами, отбор по виду, список со своей прокруткой -->
        <div v-show="tab === 'bk'" class="card">
          <div class="card__head"><h2 class="card__title">Резервные копии <small class="muted">{{ s.backups.length }} · {{ mb(bkBytes) }}</small></h2>
            <button class="btn btn--sm" :disabled="busy" @click="backup">Создать копию</button></div>
          <p class="muted small">Копия — вся база программы. Ежедневная делается сама, хранятся 14 последних; важные скачивайте к себе.<template v-if="s.managed">
            Вернуть данные из копии может поставщик программы — обратитесь к нему.</template></p>
          <div v-if="bkGroups.length > 2" class="sys-filters">
            <button v-for="g in bkGroups" :key="g.v" type="button" class="dn-chip dn-chip--sm" :class="{ 'is-on': bkFlt === g.v }" @click="bkFlt = g.v"><b>{{ g.n }}</b>{{ g.t }}</button>
          </div>
          <div class="dn-scroll sys-bk-box">
            <table class="table table--dense sys-bk" :class="{ 'sys-bk--one': s.managed }">
              <thead><tr><th>Копия</th><th class="c sys-bk__w">Когда</th><th class="c sys-bk__w">Размер</th><th></th></tr></thead>
              <tbody>
                <tr v-for="b in bkShown" :key="b.name" :title="b.name">
                  <td><i class="sys-bk__k" :class="'sys-bk__k--' + b.g"></i>{{ b.t }}<small v-if="b.x">{{ b.x }}</small>
                    <span class="sys-bk__sub">{{ dt(b.time) }} · {{ mb(b.size) }}</span></td>
                  <td class="c nowrap sys-bk__w">{{ dt(b.time) }}</td>
                  <td class="c nowrap sys-bk__w">{{ mb(b.size) }}</td>
                  <td class="nowrap sys-bk__act">
                    <a class="btn btn--ghost btn--xs" :href="'/api/system/download?name=' + encodeURIComponent(b.name)" title="Скачать файл копии">⬇<span> Скачать</span></a>
                    <button v-if="!s.managed" class="btn btn--ghost btn--xs" :disabled="busy" title="Вернуть данные из этой копии" @click="restoreBackup(b)">↺<span> Восстановить</span></button>
                  </td>
                </tr>
                <tr v-if="!bkShown.length"><td colspan="4" class="muted c">Копий ещё нет</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Архив заказов в PDF: каждый заказ — свой PDF, открывается без программы -->
        <div v-if="s.archive && s.archive.ready" v-show="tab === 'arch'" class="card">
          <div class="card__head"><h2 class="card__title">Архив заказов в PDF
              <small v-if="s.archive.count" class="muted">{{ num(s.archive.count) }} из {{ num(s.archive.orders) }} · {{ mb(s.archive.bytes) }}</small></h2>
            <label class="sys-arch__on"><input type="checkbox" :checked="s.archive.enabled" :disabled="busy" @change="archiveToggle($event.target.checked)"> Вести архив</label></div>
          <p class="muted small">Каждый заказ сохраняется отдельным PDF и открывается без программы — на случай, если она будет недоступна.
            Заказ изменился — PDF пересобирается сам. В ZIP — PDF по месяцам и таблица всех заказов (Excel).</p>
          <div v-if="s.archive.enabled || s.archive.count" class="btn-row">
            <a v-if="s.archive.count" class="btn btn--sm" href="/api/archive/zip">⬇ Весь архив (ZIP)</a>
            <button v-if="s.archive.enabled" class="btn btn--sm btn--ghost" :disabled="busy" @click="archiveRun">{{ archBusy ? 'Собираю…' : 'Собрать сейчас' }}</button>
            <small v-if="s.archive.enabled && s.archive.pending" class="muted" title="Соберутся сами за несколько минут или кнопкой «Собрать сейчас»">ждут сборки: {{ s.archive.pending }}</small>
          </div>
          <p v-if="s.archive.errors" class="text-danger small">Не удалось собрать: {{ s.archive.errors }} — {{ s.managed ? 'сообщите поставщику программы' : 'смотрите журнал ошибок PHP' }}.</p>
          <div v-if="s.archive.months && s.archive.months.length" class="dn-scroll sys-bk-box">
            <table class="table table--dense">
              <thead><tr><th>Месяц</th><th class="c">Заказов</th><th class="c">Размер</th><th></th></tr></thead>
              <tbody><tr v-for="m in s.archive.months" :key="m.month">
                <td>{{ monthName(m.month) }}</td><td class="c">{{ m.count }}</td><td class="c nowrap">{{ mb(m.bytes) }}</td>
                <td class="nowrap r"><a class="btn btn--ghost btn--xs" :href="'/api/archive/zip?month=' + m.month" title="Скачать заказы этого месяца">⬇ ZIP</a></td>
              </tr></tbody>
            </table>
          </div>
        </div>

        <!-- Журнал: что и когда обновлялось -->
        <div v-show="tab === 'log'" class="sys-cols">
          <div class="sys-col">
            <div class="card">
              <div class="card__head"><h2 class="card__title">Обновления базы
                  <small :class="s.migrations.pending.length ? 'text-warn' : 'muted'" title="применено из файлов обновлений">{{ s.migrations.applied.length }} из {{ s.migrations.files }} · {{ s.migrations.pending.length ? 'ждут: ' + s.migrations.pending.length : 'всё применено' }}</small></h2>
                <button v-if="s.migrations.pending.length && !s.managed" class="btn btn--sm" :disabled="busy" @click="migrate">Применить</button></div>
              <p class="muted small adm-about">Новые версии программы приносят обновления базы. Они применяются сами — один раз, по порядку, с резервной копией перед этим.</p>
              <div v-if="s.migrations.pending.length" class="alert alert--info">Ждут применения: {{ s.migrations.pending.join(', ') }}</div>
              <div class="dn-scroll sys-bk-box">
                <table class="table table--dense sys-log"><tbody>
                  <tr v-for="m in migLog" :key="m.name" :title="m.note || ''"><td>{{ m.name.replace(/\\.sql$/, '') }}</td><td class="c nowrap muted">{{ dt(m.applied_at) }}</td></tr>
                  <tr v-if="!migLog.length"><td class="muted c">Записей ещё нет</td></tr>
                </tbody></table>
              </div>
            </div>
          </div>
          <div class="sys-col">
            <div class="card">
              <div class="card__head"><h2 class="card__title">Обновления программы</h2></div>
              <p v-if="u && u.last" class="small" :class="u.last.ok ? 'text-ok' : 'text-danger'"><b>{{ dt(u.last.at) }}</b> · {{ u.last.message }}</p>
              <p v-else class="muted small">Здесь появится запись о последнем обновлении программы.</p>
              <div class="sys-vh"><b>Интерфейс 2</b><span>Название и логотип компании, список сотрудников, оплата в боковом меню администратора.</span></div>
              <div class="sys-vh"><b>Интерфейс 1</b><span>Первый выпуск для компаний. Вход с временным паролем и управление доступом.</span></div>
            </div>
          </div>
        </div>
      </template>
    </div>
  `,
  setup() {
    const s = ref(null);
    const error = ref('');
    const msg = ref('');
    const busy = ref(false);
    const u = computed(() => s.value?.update || null);
    // Вкладки: главное (программа, лицензия, данные), копии, архив, журнал; ?tab=bk открывает нужную сразу
    const tab = ref(['bk', 'arch', 'log'].find((k) => k === new URLSearchParams(location.search).get('tab')) || 'main');
    const tabs = computed(() => [
      { k: 'main', n: 'Программа и данные' },
      { k: 'bk', n: 'Резервные копии', c: s.value?.backups.length || '' },
      ...(s.value?.archive?.ready ? [{ k: 'arch', n: 'Архив заказов' }] : []),
      { k: 'log', n: 'Журнал' },
    ]);
    // Копия фирмы: что нового в версии, которую разрешил владелец программы (описание — отдельным запросом)
    const offerNews = ref([]);
    let newsFor = '';
    const loadNews = async () => {
      const sha = s.value?.offer?.sha || '';
      if (sha === newsFor) return;
      newsFor = sha;
      offerNews.value = [];
      if (!sha) return;
      try { const r = await api.updateOffer(); if (newsFor === sha) offerNews.value = r.news || []; } catch (e) { /* без описания обновить тоже можно */ }
    };
    const load = async () => { try { s.value = await api.system(); loadNews(); } catch (e) { error.value = e.message; } };
    onMounted(load);
    async function run(fn, ok) {
      busy.value = true; error.value = ''; msg.value = '';
      try { const r = await fn(); s.value = r.status; msg.value = ok(r); } catch (e) { error.value = e.message; } finally { busy.value = false; }
    }
    // Единый вид: размер — «28,5 МБ», дата и время — «23.12.2026 22:08»
    const mb = (b) => { b = Number(b) || 0; return b >= 1073741824 ? num(b / 1073741824, 1) + ' ГБ' : b >= 1048576 ? num(b / 1048576, 1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ'; };
    const p2 = (n) => String(n).padStart(2, '0');
    /** Секунды Unix, «2026-12-23 22:08:00» (время сервера — как есть) или запись с часовым поясом → «23.12.2026 22:08»; только дата — «23.12.2026». */
    const dt = (v) => {
      if (v === null || v === undefined || v === '') return '—';
      const m = typeof v === 'string' && !/(Z|[+-]\d\d:?\d\d)$/.test(v) && /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(v);
      if (m) return `${m[3]}.${m[2]}.${m[1]}` + (m[4] ? ` ${m[4]}:${m[5]}` : '');
      const d = new Date(typeof v === 'number' ? v * 1000 : v);
      return isNaN(d) ? String(v) : `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
    };
    // Резервные копии: вид по имени файла, отбор по виду
    const bkFlt = ref('all');
    const backups = computed(() => (s.value?.backups || []).map((b) => ({ ...b, ...bkKind(b.name) })));
    const bkBytes = computed(() => backups.value.reduce((sum, b) => sum + Number(b.size || 0), 0));
    const bkLast = computed(() => backups.value.map((b) => b.time).filter(Boolean).sort().pop() || null);
    const bkGroups = computed(() => BK_GROUPS.map(([v, t]) => ({ v, t, n: v === 'all' ? backups.value.length : backups.value.filter((b) => b.g === v).length })).filter((g) => g.n));
    const bkShown = computed(() => (bkFlt.value === 'all' || !bkGroups.value.some((g) => g.v === bkFlt.value) ? backups.value : backups.value.filter((b) => b.g === bkFlt.value)));
    const migLog = computed(() => [...(s.value?.migrations.applied || [])].reverse());
    // Архив заказов в PDF
    const archBusy = ref(false);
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
    const licPill = computed(() => ({ ok: ['оплачено', 'pill--green'], warn: ['скоро оплата', 'pill--amber'], grace: ['просрочено', 'pill--red'],
      readonly: ['только просмотр', 'pill--red'], suspended: ['приостановлена', 'pill--red'] })[s.value?.licence?.mode] || null);
    const migrate = () => run(api.migrate, (r) => (r.applied.length ? 'Применено: ' + r.applied.join(', ') + (r.backup ? ' · копия ' + r.backup : '') : 'Обновлений нет'));
    const backup = () => run(api.backup, (r) => 'Копия создана: ' + r.name);
    // После обновления — перезагрузить страницу, чтобы открылась новая версия
    const appBusy = ref(false);
    const updateApp = async () => {
      appBusy.value = true;
      try { await run(api.updateApp, (r) => { if (r.updated) setTimeout(() => location.reload(), 1500); return r.message; }); } finally { appBusy.value = false; }
    };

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
      return a && v && a.version && a.version < v ? `доступная версия ${a.version} — старее установленной ${v}` : '';
    });
    const checkedNone = computed(() => !!chk.value && !chk.value.available);
    const STEPS = { download: 'скачивание', backup: 'копия базы', snapshot: 'копия файлов', files: 'замена файлов', smoke: 'проверка запуска', migrate: 'обновление базы' };
    const stepName = (k) => STEPS[k] || k || '';
    const stepText = computed(() => {
      const p = s.value?.update?.progress;
      const keys = Object.keys(STEPS);
      return p && STEPS[p.step] ? `шаг ${keys.indexOf(p.step) + 1} из ${keys.length} — ${STEPS[p.step]}` : '';
    });
    // Обновление оборвалось (процесс на сервере убит): отметка шага старше 15 минут и есть что откатить
    const broken = computed(() => { const up = s.value?.update; return !!(up && up.progress && up.rollback && Date.now() / 1000 - up.progress.at > 900); });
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
    const doUpdate = () => {
      const v = avail.value?.version;
      return runUpdate(v ? ' до версии ' + v : '', api.updateApp);
    };
    /** Копия фирмы: поставить версию, которую разрешил владелец программы (именно ту, что показана). Подтверждение — на странице (ask). */
    const ask = ref(false);
    const doOffered = () => {
      const o = s.value.offer;
      ask.value = false;
      return runUpdate(' до ' + verName(o), () => api.updateOffered(o.sha), () => { auth.updateOffer = null; }, true);
    };
    /** Копия фирмы: «Проверить сейчас» — сразу спросить поставщика, не разрешил ли он новую версию (сама программа спрашивает раз в 5 минут). */
    const asking = ref(false);
    async function askNow() {
      asking.value = busy.value = true; error.value = ''; msg.value = '';
      try {
        const r = await api.updateOfferRefresh();
        s.value = r.status;
        loadNews();
        const o = r.status.offer;
        auth.updateOffer = o ? { sha: o.sha, build: o.build, label: o.label, date: o.date } : null;
        if (!r.ok) error.value = 'Нет связи с поставщиком программы — попробуйте через минуту';
        else msg.value = o ? 'Есть новая версия: ' + verName(o) : 'Проверено: новых обновлений нет';
      } catch (e) { error.value = e.message; } finally { asking.value = busy.value = false; }
    }
    async function runUpdate(what, call, done = null, sure = false) {
      if (!sure && !confirm(`Обновить программу${what}?

Перед обновлением делается резервная копия; если что-то пойдёт не так — всё вернётся.
Обновление занимает 1–3 минуты; в это время программа у остальных пользователей недоступна.`)) return;
      busy.value = updating.value = true; error.value = ''; msg.value = '';
      // Шаги — из состояния на сервере (страница «Система» отвечает и во время обновления)
      poll = setInterval(async () => { try { const r = await api.system(); if (updating.value) s.value = r; } catch (e) { /* занят */ } }, 3000);
      try {
        const r = await call();
        stopPoll();
        s.value = r.status; chk.value = null; msg.value = r.message;
        if (r.updated && done) done();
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

Вернутся файлы программы и база данных — из копии ${rb.db_backup || ''}, сделанной перед обновлением${rb.at ? ' ' + dt(rb.at) : ''}.
Всё, что внесли в программу после обновления (заказы, оплаты, правки справочников), пропадёт: оно останется только в резервной копии, которая будет сделана перед откатом.`)) return;
      busy.value = rollingBack.value = true; error.value = ''; msg.value = '';
      try {
        const r = await api.updateRollback();
        s.value = r.status; chk.value = null; msg.value = r.message;
        setTimeout(() => location.reload(), 2500);
      } catch (e) { error.value = e.message; await load(); } finally { busy.value = rollingBack.value = false; }
    }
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
      if (!confirm(`Вернуть данные из копии «${b.t}${b.x ? ' ' + b.x : ''}» от ${dt(b.time)}?
Файл: ${b.name}
Все текущие данные заменятся данными копии; перед этим будет сделана резервная копия текущих.`)) return;
      restore(() => api.restoreBackup(b.name));
    };
    return { s, u, error, msg, busy, migrate, backup, updateApp, appBusy, later, file, agree, pick, restoreFile, restoreBackup, archBusy, mb, dt, num, monthName, archiveToggle, archiveRun, licTone, licPill,
      bkFlt, bkGroups, bkShown, bkBytes, migLog,
      checking, updating, rollingBack, avail, news, installedV, availReason, checkedNone, stepName, stepText, broken, lines, checkUpd, doUpdate, rollbackUpd,
      verName, offerNews, doOffered, tab, tabs, bkLast, ask, asking, askNow };
  },
};
