import { createApp, ref, computed } from 'vue';
import PhotoView from './components/PhotoView.js';

// Страница получателя. Не запускает приложение ERP, не запрашивает заказ или справочники.
const model = JSON.parse(document.getElementById('window-data').textContent);
if (model?.format===1) {
  const g=model.geometry;
  const sashes=g.cells.filter(c=>c.sash && c.type!=='fixed');
  const app=createApp({
    components:{PhotoView},
    template:`
      <header class="lv-top">
        <strong>Proplex Windows</strong>
        <span>{{g.width}} × {{g.height}} мм</span>
        <button type="button" v-if="count" @click="all">{{any?'Закрыть':'Открыть'}} {{count===1?'створку':'створки'}}</button>
      </header>
      <photo-view :geometry="g" :tree="tree" :saved="view" :view="view.side" :open="open" @toggle="toggle"/>
      <footer>Тяните для поворота · Масштаб меняйте пальцами или кнопками − и +<span v-if="count"> · Дважды нажмите на створку для открывания</span></footer>
    `,
    setup(){
      const open=ref(Object.fromEntries(sashes.filter(c=>c.mode).map(c=>[c.path,c.mode])));
      const any=computed(()=>!!Object.keys(open.value).length);
      const initial=c=>c.type==='tilt'?'tilt':'turn';
      function toggle(path){
        const c=sashes.find(c=>c.path===path);
        if(!c)return;
        const mode=open.value[path];
        if(!mode)open.value[path]=initial(c);
        else if(mode==='turn' && /^tilt_turn/.test(c.type)) open.value[path]='tilt';
        else delete open.value[path];
      }
      const all=()=>{open.value=any.value?{}:Object.fromEntries(sashes.map(c=>[c.path,initial(c)]))};
      return {g,tree:{balcony:model.balcony},view:model.view,count:sashes.length,open,any,all,toggle};
    }
  });
  app.config.errorHandler=()=>{document.getElementById('app').textContent='Не удалось показать окно. Попробуйте открыть ссылку в Chrome или Safari.'};
  app.mount('#app');
}
