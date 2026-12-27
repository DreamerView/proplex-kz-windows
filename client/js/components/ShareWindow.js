import { ref, computed, onMounted } from 'vue';
import { api, ApiError } from '../api.js';
import { overallSize } from '../liveMeasures.js';
import { snapshot } from '../liveSnapshot.js';

export default {
  name: 'ShareWindow',
  props: {geometry:Object, tree:Object, opened:Object, view:Object, caption:String},
  emits:['close'],
  template:`
    <dialog ref="modal" class="lv-dialog" aria-labelledby="lv-title" @close="$emit('close')" @click.self="dismiss">
      <section>
        <header>
          <h2 id="lv-title">{{link?'Ссылка готова':'Поделиться окном'}}</h2>
          <button type="button" aria-label="Закрыть" @click="dismiss">×</button>
        </header>
        <strong>{{size}} · {{view.side==='out'?'С улицы':'Из комнаты'}}</strong>
        <label class="lv-caption" v-if="!link">Подпись для клиента
          <input v-model="captionText" maxlength="64" :disabled="busy" placeholder="Заказ № 0042 · Окно кухни" autocomplete="off">
        </label>
        <p v-if="!link">Подпись и размеры увидит каждый, у кого есть ссылка. Срок доступа — 30 дней. Цены и контакты из заказа не передаются.</p>
        <template v-else>
          <div class="lv-confirm" v-if="captionText">{{captionText}}</div>
          <p>Просмотр без входа до {{expiry}}. Изменения в расчёте не затронут этот вид.</p>
          <a class="lv-primary" target="_blank" referrerpolicy="no-referrer" rel="noopener noreferrer" :href="whatsapp">Отправить в WhatsApp ↗</a>
          <div class="lv-row">
            <button type="button" @click="copy">Копировать ссылку</button>
            <button type="button" v-if="native" @click="send">Ещё…</button>
            <a :href="link" target="_blank" rel="noopener noreferrer">Открыть ↗</a>
          </div>
          <input aria-label="Ссылка для клиента" readonly :value="link" ref="input" @focus="$event.target.select()" />
        </template>
        <div role="status" v-if="notice">{{notice}}</div>
        <button type="button" class="lv-primary" v-if="!link" :disabled="busy" @click="save">{{busy?'Сохраняем…':'Сохранить ссылку'}}</button>
      </section>
    </dialog>`,
  setup(props) {
    const modal=ref(null), input=ref(null), link=ref(''), expiry=ref(''), notice=ref(''), busy=ref(false);
    const native=!!navigator.share;
    const captionText=ref(props.caption || '');
    const size=overallSize(props.geometry);
    const text=computed(()=>[captionText.value,size,'Откройте 3D-вид с размерами ячеек.'].filter(Boolean).join('\n'));
    const whatsapp=computed(()=>'https://wa.me/?text='+encodeURIComponent(text.value+'\n'+link.value));
    onMounted(()=>modal.value.showModal());
    async function save(){
      if(busy.value || link.value) return;
      busy.value=true; notice.value='';
      try{
        const model=snapshot(props.geometry,props.tree,props.opened,props.view);
        captionText.value=captionText.value.trim().replace(/\s+/g,' ');
        if(captionText.value)model.caption=captionText.value;
        const json=await api.saveLiveView(model);
        if(!/^\/window\/[a-f0-9]{40}$/.test(json?.data?.path)){
          notice.value=json?.error||'Не удалось сохранить вид. Повторите попытку.';
          return;
        }
        link.value=location.origin+json.data.path;
        expiry.value=new Date(json.data.expires*1000).toLocaleDateString('ru-RU');
      }catch(e){ notice.value=e instanceof ApiError ? e.message : 'Не удалось создать ссылку. Повторите попытку.'; }
      finally{busy.value=false}
    }
    async function copy(){
      try { await navigator.clipboard.writeText(link.value);notice.value='Ссылка скопирована'; }
      catch {input.value.focus();input.value.select();notice.value='Скопируйте выделенную ссылку';}
    }
    async function send(){
      try{await navigator.share({title:captionText.value||'Окно в 3D',text:text.value,url:link.value})}
      catch(e){if(e.name!=='AbortError')notice.value='Скопируйте ссылку и отправьте её в мессенджере';}
    }
    return {modal,input,captionText,size,link,expiry,notice,busy,native,whatsapp,save,copy,send,dismiss:()=>modal.value.close()};
  }
};
