import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { snapshot } from '../liveSnapshot.js';

export default {
  name: 'ShareWindow',
  props: {geometry:Object, tree:Object, opened:Object, view:Object},
  emits:['close'],
  template:`
    <dialog ref="modal" class="lv-dialog" aria-labelledby="lv-title" @close="$emit('close')" @click.self="dismiss">
      <section>
        <header>
          <h2 id="lv-title">{{link?'Ссылка готова':'Поделиться окном'}}</h2>
          <button type="button" aria-label="Закрыть" @click="dismiss">×</button>
        </header>
        <strong>{{geometry.width}} × {{geometry.height}} мм · {{view.side==='out'?'С улицы':'Из комнаты'}}</strong>
        <p v-if="!link">Сохраним этот вид на 30 дней. Любой, у кого есть ссылка, сможет посмотреть окно со всех сторон без входа. Цены и данные клиента останутся в программе.</p>
        <template v-else>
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
    let ctrl;
    const text='Посмотрите окно в 3D. Его можно поворачивать и приближать.';
    const whatsapp=computed(()=>'https://wa.me/?text='+encodeURIComponent(text+'\n'+link.value));
    onMounted(()=>modal.value.showModal());
    onBeforeUnmount(()=>ctrl?.abort());
    async function save(){
      if(busy.value || link.value) return;
      busy.value=true; notice.value='';
      ctrl=new AbortController();
      const timer=setTimeout(()=>ctrl.abort(),25000);
      try{
        const model=snapshot(props.geometry,props.tree,props.opened,props.view);
        const res=await fetch('/api/calc/live-view',{method:'POST',credentials:'same-origin',
          headers:{'Content-Type':'application/json'},body:JSON.stringify(model),signal:ctrl.signal});
        const json=await res.json();
        if(!res.ok || !/^\/window\/[a-f0-9]{40}$/.test(json?.data?.path)){
          notice.value=json?.error||'Не удалось сохранить вид. Повторите попытку.';
          return;
        }
        link.value=location.origin+json.data.path;
        expiry.value=new Date(json.data.expires*1000).toLocaleDateString('ru-RU');
      }catch{ notice.value=ctrl.signal.aborted?'Сервер долго не отвечает. Откройте окно ещё раз.':'Не удалось создать ссылку. Проверьте подключение и повторите.'; }
      finally{clearTimeout(timer);busy.value=false}
    }
    async function copy(){
      try { await navigator.clipboard.writeText(link.value);notice.value='Ссылка скопирована'; }
      catch {input.value.focus();input.value.select();notice.value='Скопируйте выделенную ссылку';}
    }
    async function send(){
      try{await navigator.share({title:'Окно в 3D',text,url:link.value})}
      catch(e){if(e.name!=='AbortError')notice.value='Скопируйте ссылку и отправьте её в мессенджере';}
    }
    return {modal,input,link,expiry,notice,busy,native,whatsapp,save,copy,send,dismiss:()=>modal.value.close()};
  }
};
