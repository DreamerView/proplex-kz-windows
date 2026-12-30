import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { auth } from '../auth.js';
import { api } from '../api.js';
import SettingsForm from '../components/SettingsForm.js';
import { PLACEHOLDERS, renderTemplate, contractValues, sampleDoc } from '../docs.js';

const TABS = { requisites: 'Реквизиты и КП', templates: 'Договоры и счета' };
const CLIENT_TYPES = { person: 'физлицо', company: 'юрлицо / ИП', object: 'объект', any: 'любой' };

export default {
  name: 'CompanyView',
  components: { SettingsForm },
  template: `
    <div class="tabs">
      <button v-for="(label, key) in TABS" :key="key" class="tab" :class="{ 'is-active': tab === key }" @click="setTab(key)">{{ label }}</button>
    </div>

    <div v-if="tab === 'requisites'" class="adm-folds">
      <details v-if="auth.user?.role==='admin' && auth.user.id" class="card adm-fold brand-fold">
        <summary><b>Название и логотип</b><small class="muted">Логотип на экране входа, в меню и в КП</small></summary>
        <form class="identity-editor" @submit.prevent="saveIdentity">
          <div class="identity-preview"><img v-if="picture" :src="picture" alt="Логотип компании"><b v-else>{{(shortName || auth.brand.fallback || 'P').slice(0,1)}}</b></div>
          <div class="identity-controls">
            <label>Короткое название<input v-model.trim="shortName" maxlength="60" :placeholder="auth.brand.fallback" @input="brandMsg=''"></label>
            <div class="btn-row">
              <button type="button" class="btn btn--ghost btn--sm" @click="$refs.uploadLogo.click()" :disabled="brandBusy">{{picture?'Заменить логотип':'Загрузить логотип'}}</button>
              <input ref="uploadLogo" type="file" hidden accept="image/png,image/jpeg,image/webp" @change="selectLogo">
              <button v-if="picture" type="button" class="link-btn" @click="picture='';brandMsg=''" :disabled="brandBusy">Убрать</button>
              <button class="btn btn--sm" :disabled="brandBusy">Сохранить</button>
            </div>
            <span class="small muted">PNG, JPG или WebP до 5 МБ. После сохранения логотип появится и в КП по ссылке. Название в КП берётся из реквизитов.</span>
            <span role="status" v-if="brandMsg">{{brandMsg}}</span>
          </div>
        </form>
      </details>
      <details class="card adm-fold" :open="fold.company" @toggle="setFold('company', $event.target.open)">
        <summary><b>Реквизиты компании</b><small class="muted">название, БИН, руководитель, банк — для КП, договора и счёта</small></summary>
        <p class="muted small adm-about">В КП печатаются название, БИН / ИИН, ИНН при наличии, адрес, контакты и ссылка на сайт. Для счёта нужны ИИК, БИК и Кбе.</p>
        <settings-form grp="company"/>
      </details>
      <details class="card adm-fold" :open="fold.kp" @toggle="setFold('kp', $event.target.open)">
        <summary><b>Коммерческое предложение</b><small class="muted">срок действия, оплата, гарантия, текст внизу КП</small></summary>
        <p class="muted small adm-about">В КП отдельно включаются изготовление, оплата и гарантия. Эти галочки не меняют договор.</p>
        <settings-form grp="kp"/>
      </details>
      <details class="card adm-fold" :open="fold.orders" @toggle="setFold('orders', $event.target.open)">
        <summary><b>Налоги и риски</b><small class="muted">налог с выручки и процент на риски</small></summary>
        <p class="muted small adm-about">Подставляются в экономику каждого заказа: налог — с выручки (в заказе можно поставить свой процент), риски — процент для строки «Риски, резерв» в доп. расходах.</p>
        <settings-form grp="orders"/>
      </details>
      <details class="card adm-fold" :open="fold.object" @toggle="setFold('object', $event.target.open)">
        <summary><b>Объекты</b><small class="muted">наценка, скидка и условия для объектовых заказов</small></summary>
        <p class="muted small adm-about">Для объектовых заказов (стройка, офис, школа): своя наценка и скидка, резерв на риски, а в КП — этапы работ, график оплаты с суммами,
          гарантии, риски и обязанности заказчика. График, гарантию и риски можно поменять в самом заказе («Условия объекта»).</p>
        <settings-form grp="object"/>
      </details>
      <details class="card adm-fold" :open="fold.dealer" @toggle="setFold('dealer', $event.target.open)">
        <summary><b>Дилеры</b><small class="muted">общая скидка дилерам, монтаж, срок изготовления</small></summary>
        <p class="muted small adm-about">Общая скидка дилерам от обычной цены и можно ли им заказывать монтаж. Свою скидку, менеджера, реквизиты для их КП и входы —
          в «Администрирование → <router-link to="/dealers">Дилеры</router-link>».</p>
        <settings-form grp="dealer"/>
      </details>
    </div>

    <template v-else>
      <div class="grid-2 grid-2--wide-left">
        <section class="card">
          <div class="card__head"><h2 class="card__title">Шаблоны договоров</h2>
            <button class="btn btn--sm btn--ghost" @click="copyTpl" :disabled="!cur">Копия выбранного</button></div>
          <p class="muted small">Выданный договор хранит текст шаблона на момент выдачи — правка шаблона его не меняет.
            Образцы текста перед использованием согласуйте с юристом.</p>
          <div class="tpl-list">
            <button v-for="t in templates" :key="t.id" class="tpl-pick" :class="{ 'is-active': cur?.id === t.id, 'is-off': !+t.active }" @click="select(t)">
              {{ t.name }} <small class="muted">· {{ CLIENT_TYPES[t.client_type] }}{{ +t.is_default ? ' · по умолчанию' : '' }}{{ +t.active ? '' : ' · отключён' }}</small>
            </button>
          </div>
          <form v-if="cur" class="tpl-form" @submit.prevent="saveTpl">
            <label>Название <input v-model.trim="cur.name" required maxlength="160"></label>
            <div class="tpl-row">
              <label>Для клиента <select v-model="cur.client_type"><option v-for="(l, k) in CLIENT_TYPES" :key="k" :value="k">{{ l }}</option></select></label>
              <label class="check"><input type="checkbox" v-model="cur.is_default" :true-value="1" :false-value="0"> по умолчанию</label>
              <label class="check"><input type="checkbox" v-model="cur.active" :true-value="1" :false-value="0"> активен</label>
            </div>
            <label>Текст договора
              <textarea ref="area" v-model="cur.body" rows="22" class="mono tpl-body" spellcheck="false"></textarea></label>
            <p class="muted small"><code># </code> заголовок, <code>## </code> подзаголовок, <code>**жирный**</code>, пустая строка — новый абзац,
              <code>левое | правое</code> — по краям строки. Подстановки — щёлкните справа, чтобы вставить.</p>
            <div class="btn-row">
              <button class="btn" :disabled="busy">Сохранить шаблон</button>
              <button type="button" class="btn btn--ghost" @click="preview = !preview">{{ preview ? 'Скрыть' : 'Показать' }} пример</button>
              <button type="button" class="icon-btn icon-btn--danger" title="Удалить шаблон" @click="removeTpl">🗑</button>
              <span v-if="saved" class="toast">Сохранено</span>
            </div>
            <p v-if="error" class="alert alert--error">{{ error }}</p>
          </form>
        </section>

        <div class="stack">
          <section class="card">
            <h2 class="card__title">Подстановки</h2>
            <div class="ph-list">
              <button v-for="(label, key) in PLACEHOLDERS" :key="key" type="button" class="ph" @click="insert(key)" :title="label">
                <code>{{ '{' + key + '}' }}</code><small>{{ label }}</small></button>
            </div>
          </section>
          <section class="card">
            <h2 class="card__title">Счета и договоры</h2>
            <p class="muted small">НДС: 0 — если компания не плательщик НДС (порог постановки на учёт — 10 000 МРП в год). С 2026 года базовая ставка — 16%.</p>
            <settings-form grp="docs"/>
          </section>
        </div>
      </div>
      <article v-if="preview && cur" class="kp doc doc--contract doc--preview" v-html="previewHtml"></article>
    </template>
  `,
  setup() {
    const route = useRoute(), router = useRouter();
    const tab = ref(TABS[route.query.tab] ? route.query.tab : 'requisites');
    const templates = ref([]), cur = ref(null), company = ref({}), area = ref(null);
    const busy = ref(false), saved = ref(false), error = ref(''), preview = ref(true);

    const setTab = (k) => { tab.value = k; router.replace({ query: k === 'requisites' ? {} : { tab: k } }); };
    const select = (t) => { cur.value = { ...t }; error.value = ''; };

    async function loadTemplates(keepId) {
      templates.value = (await api.adminList('doc_templates')).data;
      const t = templates.value.find((x) => x.id === keepId) || templates.value[0];
      if (t) select(t);
    }
    async function loadCompany() {
      const out = {};
      for (const g of ['company', 'kp', 'docs', 'object']) for (const r of (await api.adminList(`settings?grp=${g}`)).data) out[r.skey] = r.value;
      company.value = out;
    }
    watch(tab, (t) => { if (t === 'templates') { loadTemplates(cur.value?.id); loadCompany(); } }, { immediate: true });

    const previewHtml = computed(() => {
      if (!cur.value) return '';
      const doc = sampleDoc(company.value, ['company', 'object'].includes(cur.value.client_type) ? cur.value.client_type : 'person');
      return renderTemplate(cur.value.body, contractValues(doc));
    });

    function insert(key) {
      if (!cur.value) return;
      const el = area.value, token = `{${key}}`;
      const pos = el ? el.selectionStart : cur.value.body.length;
      cur.value.body = cur.value.body.slice(0, pos) + token + cur.value.body.slice(el ? el.selectionEnd : pos);
      requestAnimationFrame(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = pos + token.length; } });
    }

    const fields = (t) => ({ type: 'contract', name: t.name, client_type: t.client_type, body: t.body, is_default: +t.is_default, active: +t.active });
    async function saveTpl() {
      busy.value = true; error.value = '';
      try {
        const t = cur.value;
        // «По умолчанию» — один шаблон на тип клиента
        if (+t.is_default) {
          for (const o of templates.value.filter((x) => x.id !== t.id && +x.is_default && x.client_type === t.client_type)) {
            await api.adminUpdate('doc_templates', o.id, { ...fields(o), is_default: 0 });
          }
        }
        await api.adminUpdate('doc_templates', t.id, fields(t));
        await loadTemplates(t.id);
        saved.value = true; setTimeout(() => (saved.value = false), 1200);
      } catch (e) { error.value = e.errors && Object.keys(e.errors).length ? Object.values(e.errors).join('; ') : e.message; }
      finally { busy.value = false; }
    }
    async function copyTpl() {
      try {
        const r = await api.adminCreate('doc_templates', { ...fields(cur.value), name: `${cur.value.name} (копия)`.slice(0, 160), is_default: 0 });
        await loadTemplates(r.data?.id);
      } catch (e) { error.value = e.message; }
    }
    async function removeTpl() {
      if (!confirm(`Удалить шаблон «${cur.value.name}»? Уже выданные договоры не изменятся.`)) return;
      try { await api.adminDelete('doc_templates', cur.value.id); cur.value = null; await loadTemplates(); }
      catch (e) { error.value = e.message; }
    }

    const shortName=ref(auth.brand.name===auth.brand.fallback?'':auth.brand.name||'');
    const picture=ref(auth.brand.logo||''),brandBusy=ref(false),brandMsg=ref('');
    async function selectLogo(e) {
      const file=e.target.files[0]; e.target.value='';
      if(!file) return;
      brandMsg.value='';
      if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>5*1024*1024) {
        brandMsg.value='Выберите PNG, JPG или WebP до 5 МБ.'; return;
      }
      brandBusy.value=true;
      const url=URL.createObjectURL(file);
      try {
        const img=new Image(); img.src=url; await img.decode();
        const scale=Math.min(1,192/Math.max(img.naturalWidth,img.naturalHeight));
        const c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(img.naturalWidth*scale)); c.height=Math.max(1,Math.round(img.naturalHeight*scale));
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        picture.value=c.toDataURL('image/png');
      } catch { brandMsg.value='Не удалось прочитать изображение.'; }
      finally { URL.revokeObjectURL(url); brandBusy.value=false; }
    }
    async function saveIdentity() {
      if(brandBusy.value) return;
      brandBusy.value=true;brandMsg.value='';
      try {
        const res=await api.saveBrand({name:shortName.value,logo:picture.value});
        auth.brand=res.brand;
        document.title=route.meta.title+' — '+res.brand.name;
        brandMsg.value='Оформление сохранено';
      } catch(e) { brandMsg.value=e.message; }
      finally { brandBusy.value=false; }
    }
    // Свёрнутые блоки «Реквизиты и КП»: открытые запоминаются (сначала открыт только «Реквизиты компании»)
    const fold = ref((() => { try { return JSON.parse(localStorage.getItem('company.fold')) || { company: true }; } catch { return { company: true }; } })());
    function setFold(k, open) {
      if (!!fold.value[k] === open) return;
      fold.value = { ...fold.value, [k]: open };
      try { localStorage.setItem('company.fold', JSON.stringify(fold.value)); } catch { /* приватный режим */ }
    }
    return { auth, shortName, picture, brandMsg, brandBusy, selectLogo, saveIdentity, fold, setFold, TABS, CLIENT_TYPES, PLACEHOLDERS, tab, setTab, templates, cur, select, area, busy, saved, error, preview, previewHtml, insert, saveTpl, copyTpl, removeTpl };
  },
};
