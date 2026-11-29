import { ref, onMounted } from 'vue';
import { api } from '../api.js';

/** Обновления базы и резервные копии. */
export default {
  name: 'SystemView',
  template: `
    <div class="sys-page">
      <p v-if="error" class="alert alert--error" style="white-space: pre-line">{{ error }}</p>
      <p v-if="msg" class="alert alert--ok">{{ msg }}</p>
      <div v-if="s" class="kpis">
        <div class="kpi"><span>Обновления базы</span><b>{{ s.migrations.applied.length }} из {{ s.migrations.files }}</b><small>{{ s.migrations.pending.length ? 'ждут: ' + s.migrations.pending.length : 'всё применено' }}</small></div>
        <div class="kpi"><span>Резервных копий</span><b>{{ s.backups.length }}</b><small>ежедневная — автоматически, хранятся 14 последних</small></div>
        <div class="kpi"><span>Размер базы</span><b>{{ s.db_mb }} МБ</b><small>PHP {{ s.php }}</small></div>
      </div>

      <div class="card">
        <div class="card__head"><h2 class="card__title">Обновления базы</h2>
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
        <div class="card__head"><h2 class="card__title">Резервные копии</h2>
          <button class="btn btn--sm" :disabled="busy" @click="backup">Создать копию сейчас</button></div>
        <p class="muted small">Копия — вся база программы (.sql.gz). Восстановить: phpMyAdmin → Импорт этого файла. Копии лежат на хостинге в <code>storage/backup</code> (закрыта от интернета);
          скачивайте важные к себе.</p>
        <table class="table table--dense">
          <thead><tr><th>Файл</th><th>Когда</th><th class="r">Размер</th><th></th></tr></thead>
          <tbody><tr v-for="b in (s ? s.backups : [])" :key="b.name">
            <td>{{ b.name }}</td><td>{{ b.time }}</td><td class="r">{{ (b.size / 1048576).toFixed(2) }} МБ</td>
            <td><a class="btn btn--ghost btn--xs" :href="'/api/system/download?name=' + encodeURIComponent(b.name)">⬇ Скачать</a></td>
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
    return { s, error, msg, busy, migrate, backup };
  },
};
