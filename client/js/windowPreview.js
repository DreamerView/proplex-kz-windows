import { createApp, ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { liveCells, overallSize } from './liveMeasures.js';
import PhotoView from './components/PhotoView.js';
import LiveIcon from './components/LiveIcon.js';

// Сохранённые модели выбираются локально. Данные ERP и сессия клиента здесь не нужны.
const model=JSON.parse(document.getElementById('window-data').textContent);
const items=model?.format===2 ? model.items : model?.format===1 ? [model] : [];
if(items.length){
  const app=createApp({
    components:{PhotoView,LiveIcon},
    template:`
      <header v-show="!expanded" class="lv-top">
        <div class="lv-order" aria-live="polite">
          <strong>{{caption}}</strong>
          <span class="lv-spec">{{size}}<template v-if="profile"> · {{profile}}</template></span>
          <span class="lv-finish" v-if="finish"><i :style="{backgroundColor:swatch}"></i>{{finish}}</span>
        </div>
        <div class="lv-controls">
          <button type="button" v-if="cells.length" aria-haspopup="dialog" @click="$refs.sizes.showModal()"><live-icon name="grid"/>Размеры ячеек · {{cells.length}}</button>
          <button type="button" v-if="count" @click="all"><live-icon :name="any?'close':'open'"/>{{any?'Закрыть':'Открыть'}} {{count===1?'створку':'створки'}}</button>
        </div>
      </header>
      <nav v-if="items.length>1 && !expanded" class="lv-switch" aria-label="Изделия заказа">
        <button type="button" aria-label="Предыдущее изделие" @click="shift(-1)"><live-icon name="left"/></button>
        <label>{{index+1}} из {{items.length}}<live-icon name="down"/>
          <select v-model.number="index" aria-label="Выбрать изделие">
            <option v-for="(m,i) in items" :key="i" :value="i">{{i+1}} · {{m.caption || 'Изделие'}} · {{overallSize(m.geometry)}}</option>
          </select>
        </label>
        <button type="button" aria-label="Следующее изделие" @click="shift(1)"><live-icon name="right"/></button>
      </nav>
      <photo-view :key="index" :geometry="g" :tree="{balcony:item.balcony}" :saved="item.view" :view="item.view.side" :open="open"
        @side="visibleSide=$event" :expanded="expanded" :initial-mode="mode" @measure="mode=$event" @expand="expand" @toggle="toggle"/>
      <dialog ref="sizes" class="lv-sizes" aria-labelledby="lv-sizes-title" @click.self="$refs.sizes.close()">
        <section>
          <header>
            <strong id="lv-sizes-title">Размеры ячеек</strong>
            <button type="button" aria-label="Закрыть" @click="$refs.sizes.close()"><live-icon name="x"/></button>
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
      <footer v-show="!expanded">Потяните для поворота · Масштаб меняйте пальцами или кнопками − и +<span v-if="count"> · Двойное нажатие открывает створку</span></footer>
    `,
    setup(){
      const index=ref(model.start || 0), chosen=ref(null), mode=ref(2), expanded=ref(false);
      const item=computed(()=>items[index.value]), g=computed(()=>item.value.geometry);
      const cells=computed(()=>liveCells(g.value)),size=computed(()=>overallSize(g.value));
      const caption=computed(()=>item.value.caption || (items.length>1?'Изделие '+(index.value+1):'Proplex Windows'));
      const profile=computed(()=>{
        const {material,depth}=g.value;
        const name=item.value.profile || (material==='alu'?'Алюминий':material==='pvc'?'ПВХ':'');
        const label=name || (depth?'Профиль':'');
        return depth && !label.includes(String(depth)) ? label+' '+depth+' мм' : label;
      });
      const visibleSide=ref(null);
      const swatch=computed(()=>{
        const color=g.value['color_'+(visibleSide.value || item.value.view.side)];
        return /^#[\da-f]{6}$/i.test(color)?color:'transparent';
      });
      const finish=computed(()=>{
        if(item.value.finish)return item.value.finish;
        if(swatch.value==='transparent')return '';
        const color=swatch.value.toUpperCase();
        if(color==='#FFFFFF')return 'Белый';
        if(color==='#000000')return 'Чёрный';
        // У старых снимков нет каталожного имени декора. Оставляем образец и сторону.
        return (visibleSide.value || item.value.view.side)==='out'?'Цвет снаружи':'Цвет внутри';
      });
      const sashes=computed(()=>g.value.cells.filter(c=>c.sash && c.type!=='fixed'));
      const open=ref({});
      watch(index,()=>{
        chosen.value=null;visibleSide.value=item.value.view.side;
        open.value=Object.fromEntries(sashes.value.filter(c=>c.mode).map(c=>[c.path,c.mode]));
        document.title=[caption.value,size.value,caption.value==='Proplex Windows'?'':'Proplex Windows'].filter(Boolean).join(' · ');
      },{immediate:true});
      const any=computed(()=>!!Object.keys(open.value).length);
      const initial=c=>c.type==='tilt'?'tilt':'turn';
      function toggle(path){
        const c=sashes.value.find(c=>c.path===path);
        if(!c)return;
        const state=open.value[path];
        if(!state)open.value[path]=initial(c);
        else if(state==='turn' && /^tilt_turn/.test(c.type)) open.value[path]='tilt';
        else delete open.value[path];
      }
      function all(){open.value=any.value?{}:Object.fromEntries(sashes.value.map(c=>[c.path,initial(c)]));}
      function shift(n){index.value=(index.value+n+items.length)%items.length;}
      function syncScreen(){expanded.value=!!document.fullscreenElement;}
      async function expand(){
        if(expanded.value){
          expanded.value=false;
          if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
        }else{
          expanded.value=true;
          // На iPhone без Fullscreen API разворачиваем модель в доступной области вкладки.
          try{await document.documentElement.requestFullscreen?.();}catch{}
        }
      }
      function key(e){
        if(document.querySelector('dialog[open]') || e.target.closest?.('select,input'))return;
        if(e.key==='Escape' && expanded.value && !document.fullscreenElement)expanded.value=false;
        if(!expanded.value && items.length>1 && ['ArrowLeft','ArrowRight'].includes(e.key))shift(e.key==='ArrowLeft'?-1:1);
      }
      onMounted(()=>{document.addEventListener('fullscreenchange',syncScreen);document.addEventListener('keydown',key);});
      onBeforeUnmount(()=>{document.removeEventListener('fullscreenchange',syncScreen);document.removeEventListener('keydown',key);});
      return {g,caption,profile,finish,swatch,visibleSide,size,cells,chosen,items,index,item,shift,overallSize,mode,expanded,expand,count:computed(()=>sashes.value.length),open,any,all,toggle};
    }
  });
  app.config.errorHandler=()=>{document.getElementById('app').textContent='Не удалось показать окно. Попробуйте открыть ссылку в Chrome или Safari.'};
  app.mount('#app');
}
