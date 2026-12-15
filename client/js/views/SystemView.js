import { ref, onMounted } from 'vue';
import { api } from '../api.js';

/** Обновления базы и резервные копии. */
export default {
  name: 'SystemView',
  template: `
    <div class="sys-page">
      <p v-if="error" class="alert alert--error" style="white-space: pre-line">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <!-- без блока GitHub размер базы и PHP показать одной строкой -->
      <p v-if="s && !s.update" class="statline"><span>база <b>{{ s.db_mb }} МБ</b></span><span>PHP <b>{{ s.php }}</b></span></p>

      <div v-if="s && s.update" class="card">
        <div class="card__head"><h2 class="card__title">Обновление программы с GitHub</h2>
          <button class="btn btn--sm" :disabled="busy || !s.update.can_run" @click="updateApp">{{ busy ? 'Проверяю…' : 'Проверить и обновить сейчас' }}</button></div>
        <p class="muted small">Программа сама проверяет GitHub ({{ s.update.repo }}, ветка {{ s.update.branch }}) раз в {{ s.update.every_min }} мин, пока ею пользуются.
          Появился новый коммит — скачивает его и ставит поверх. Не трогает <code>.env</code> (пароли базы) и <code>storage/</code> (копии, журналы).
          Обновления базы применяются сами, с резервной копией перед этим. Заходить в панель хостинга не нужно.</p>
        <div class="sys-upd">
          <span>Автообновление: <b :class="s.update.auto ? 'text-ok' : 'text-danger'">{{ s.update.auto ? 'включено' : 'выключено' }}</b><small v-if="!s.update.auto" class="muted"> — {{ s.update.off_reason }}</small></span>
          <span>Версия: <a v-if="s.update.sha" :href="'https://github.com/' + s.update.repo + '/commit/' + s.update.sha" target="_blank" rel="noopener"><code>{{ s.update.sha.slice(0, 7) }}</code></a><span v-else class="muted">ещё не обновлялась отсюда</span>
            <small v-if="s.update.deployed_at" class="muted"> · {{ when(s.update.deployed_at) }}</small></span>
          <span v-if="s.update.checked_at">Проверка: <small class="muted">{{ when(s.update.checked_at) }}</small></span>
          <span>База: <b>{{ s.db_mb }} МБ</b><small class="muted"> · PHP {{ s.php }}</small></span>
        </div>
        <p v-if="s.update.error" class="alert alert--error">Последняя попытка не удалась: {{ s.update.error }}</p>
      </div>

      <div class="card">
        <div class="card__head"><h2 class="card__title">Обновления базы
            <small v-if="s" class="muted" title="применено из файлов обновлений">{{ s.migrations.applied.length }} из {{ s.migrations.files }} · {{ s.migrations.pending.length ? 'ждут: ' + s.migrations.pending.length : 'всё применено' }}</small></h2>
          <button class="btn btn--sm" :disabled="busy || !s || !s.migrations.pending.length" @click="migrate">Применить обновления</button></div>
        <p class="muted small">Новые версии программы приносят файлы обновлений (папка <code>database/migrations</code>). Они применяются сами при первом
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
        <p class="muted small">Выгрузка — все данные программы одним файлом (.sql.gz): заказы, клиенты, справочники, цены, пользователи, настройки.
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
        <div class="card__head"><h2 class="card__title">Резервные копии <small v-if="s" class="muted" title="резервных копий">{{ s.backups.length }}</small></h2>
          <button class="btn btn--sm" :disabled="busy" @click="backup">Создать копию сейчас</button></div>
        <p class="muted small">Копия — вся база программы (.sql.gz). Ежедневная делается автоматически, хранятся 14 последних. Восстановить: phpMyAdmin → Импорт этого файла.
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
    const migrate = () => run(api.migrate, (r) => (r.applied.length ? 'Применено: ' + r.applied.join(', ') + (r.backup ? ' · копия ' + r.backup : '') : 'Обновлений нет'));
    const backup = () => run(api.backup, (r) => 'Копия создана: ' + r.name);
    // После обновления — перезагрузить страницу, чтобы открылась новая версия
    const updateApp = () => run(api.updateApp, (r) => { if (r.updated) setTimeout(() => location.reload(), 1500); return r.message; });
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
    return { s, error, msg, busy, migrate, backup, updateApp, when, later, file, agree, pick, restoreFile, restoreBackup };
  },
};
