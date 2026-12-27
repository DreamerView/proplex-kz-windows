import { createApp, ref, computed } from 'vue';
import { liveCells, overallSize } from './liveMeasures.js';
import PhotoView from './components/PhotoView.js';

// Страница получателя. Не запускает приложение ERP, не запрашивает заказ или справочники.
const model = JSON.parse(document.getElementById('window-data').textContent);
if (model?.format===1) {
  const g=model.geometry;
  const cells=liveCells(g);
  const caption=model.caption || 'Proplex Windows';
  const size=overallSize(g);
  if(model.caption)document.title=caption+' · '+size+' · Proplex Windows';
  const sashes=g.cells.filter(c=>c.sash && c.type!=='fixed');
  const app=createApp({
    components:{PhotoView},
    template:`
      <header class="lv-top">
        <div class="lv-order">
          <strong>{{caption}}</strong>
          <span>{{size}}</span>
        </div>
        <div class="lv-controls">
          <button type="button" v-if="cells.length" aria-haspopup="dialog" @click="$refs.sizes.showModal()">Размеры ячеек · {{cells.length}}</button>
          <button type="button" v-if="count" @click="all">{{any?'Закрыть':'Открыть'}} {{count===1?'створку':'створки'}}</button>
        </div>
      </header>
      <photo-view :geometry="g" :tree="tree" :saved="view" :view="view.side" :open="open" @toggle="toggle"/>
      <dialog ref="sizes" class="lv-sizes" aria-labelledby="lv-sizes-title" @click.self="$refs.sizes.close()">
        <section>
          <header>
            <strong id="lv-sizes-title">Размеры ячеек</strong>
            <button type="button" aria-label="Закрыть" @click="$refs.sizes.close()">×</button>
          </header>
          <div class="lv-size-caption">{{caption}} · {{size}}</div>
          <svg :viewBox="'0 0 '+g.width+' '+g.height" role="img" aria-label="Ячейки рамы и створок изнутри">
            <g v-for="c in cells" :key="c.id" :class="{'lv-chosen':chosen===c.id, 'lv-panel':c.label==='Панель'}">
              <rect :x="c.x" :y="c.y" :width="c.w" :height="c.h"/>
              <text :x="c.x+c.w/2" :y="c.y+c.h/2" :font-size="Math.min(Math.max(g.width/18,g.height/10),c.h*.65,c.w*1.2/String(c.id).length)" text-anchor="middle" dominant-baseline="central">{{c.id}}</text>
            </g>
          </svg>
          <small>Вид изнутри · размеры по осям импостов</small>
          <div class="lv-size-head"><span>Ячейка</span><span>Ширина × высота, мм</span></div>
          <div class="lv-size-list">
            <button v-for="c in cells" type="button" :key="c.id" :aria-pressed="chosen===c.id" @click="chosen=c.id">
              <span>№ {{c.id}} {{c.label}}</span><b>{{c.width}} × {{c.height}}</b>
            </button>
          </div>
        </section>
      </dialog>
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
      return {g,caption,size,cells,chosen:ref(null),tree:{balcony:model.balcony},view:model.view,count:sashes.length,open,any,all,toggle};
    }
  });
  app.config.errorHandler=()=>{document.getElementById('app').textContent='Не удалось показать окно. Попробуйте открыть ссылку в Chrome или Safari.'};
  app.mount('#app');
}
