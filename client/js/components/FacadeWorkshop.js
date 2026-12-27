import {profileSpec,profileSegment,placement} from '../facadeSections.js';
import {dimensionEnd,makeBuffer,pick,raster} from '../facadeRaster.js';
const buffers=new WeakMap();
import {nodes,parts,sources,scene,projectScene,realParts,jointOptions,jointLabels} from '../facadeWorkshop.js';
import {sections} from '../catalogSections.js';

export default {
  name:'FacadeWorkshop',
  props:{code:String,name:String,geo:Object,cuts:Array,extras:Object,locked:Boolean,pending:Boolean,thickness:String,reference:Boolean},
  emits:['navigate','choose'],
  data(){return {nodes,parts,sources,jointLabels,active:'assembly',mode:'exploded',explode:0.65,yaw:35,pitch:20,focal:'',hidden:[],through:'v',previewJoint:'4001',drag:null,selected:{},detail:'node',detailYaw:28,detailPitch:38,illustration:false,playing:false,frameId:0};},
  computed:{
    current(){return nodes.find(x=>x.id===this.active)||nodes[0]},
    groups(){return [...new Set(nodes.map(x=>x.group))]},
    actual(){return this.pending?{}:realParts(this.geo,this.cuts,this.extras,this.code)},
    options(){return jointOptions(this.actual.rail)},
    gf(){return this.code==='GF50-STD'},
    chosenJoint(){return this.extras?.gf50_joint||''},
    modelJoint(){
      if(!this.gf)return this.previewJoint;
      if(this.reference)return jointOptions([this.skuFor('rail')]).includes(this.previewJoint)?this.previewJoint:'';
      return this.options.includes(this.chosenJoint)?this.chosenJoint:'';
    },
    profiles(){
      const bars=this.geo?.facade_bars, list=bars?.length?bars:(this.cuts||[]);
      const get=k=>{
        const sku=this.skuFor(k);
        return profileSpec(this.code,k,sku,list.filter(b=>b.sku===sku).map(b=>b.dims));
      };
      return {post:get('post'),rail:get('rail')};
    },
    profile(){return this.profiles[this.focal]},
    position(){return this.pending?null:placement(this.geo?.facade_bars,this.focal,this.sku)},
    conflict(){return !this.profile && !!profileSpec(this.code,this.focal,this.sku)},
    solo(){return !!this.profile&&this.detail!=='node'},
    modelBoxes(){return scene(this.active,{explode:this.mode==='assembled'?0:this.explode,through:this.through,joint:this.modelJoint,profiles:this.profiles})},
    visibleKeys(){return this.current.keys.filter(k=>this.modelBoxes.some(q=>q.key===k))},
    model(){
      if(this.solo)return projectScene(profileSegment(this.profile),this.detail==='end'
        ? {yaw:this.focal==='rail'?90:0,pitch:90} : {yaw:this.detailYaw,pitch:this.detailPitch});
      return projectScene(this.modelBoxes,{yaw:this.yaw,pitch:this.pitch,focus:this.focal,hidden:this.hidden});
    },
    skuList(){return this.actual[this.focal]||[]},
    sku(){return this.skuFor(this.focal)},
    section(){return this.sku?(sections.get(this.sku.toUpperCase())||sections.get(this.sku.replace(/-L[\d.]+$/,''))):null}
  },
  watch:{
    model(){this.$nextTick(this.draw)},
    illustration(on){if(!on)this.$nextTick(this.draw)},
    code(){this.selected={};this.resetNode('assembly')},
    profile(p){if(!p)this.detail='node'},
    through(){this.focal='';this.hidden=[];this.detail='node'},
  },
  mounted(){this.draw()},
  beforeUnmount(){this.stopAssembly()},
  methods:{
    skuFor(key){
      const list=this.actual[key]||[];
      return list.includes(this.selected[key])?this.selected[key]:list[0];
    },
    setDetail(value){this.stopAssembly();this.detail=value;this.detailYaw=28;this.detailPitch=38},
    resetNode(id){this.active=id;this.focal='';this.hidden=[];this.detail='node';this.previewJoint='4001';this.through='v';this.illustration=false;this.resetView()},
    resetView(){this.stopAssembly();this.yaw=35;this.pitch=20;this.mode='exploded';this.explode=.65},
    stopAssembly(){if(this.frameId)cancelAnimationFrame(this.frameId);this.frameId=0;this.playing=false},
    playAssembly(){
      if(this.playing)return this.stopAssembly();
      this.mode='exploded';this.hidden=[];this.focal='';this.explode=1;
      if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){this.explode=0;this.mode='assembled';return;}
      this.playing=true;let start;
      const tick=t=>{start??=t;const p=Math.min(1,(t-start)/2400);this.explode=1-p*p*(3-2*p);
        if(p<1)this.frameId=requestAnimationFrame(tick);else{this.frameId=0;this.playing=false;this.mode='assembled';}};
      this.frameId=requestAnimationFrame(tick);
    },
    highlight(key){
      this.stopAssembly();this.illustration=false;
      this.focal=this.focal===key?'':key;
      this.hidden=this.hidden.filter(k=>k!==key);
      this.detail='node';
    },
    toggle(key){this.hidden=this.hidden.includes(key)?this.hidden.filter(k=>k!==key):[...this.hidden,key];if(this.hidden.includes(this.focal))this.focal=''},
    start(e){
      if(e.button!==0||this.drag||this.detail==='end')return;
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.solo?this.detailYaw:this.yaw,pitch:this.solo?this.detailPitch:this.pitch};
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    move(e){
      const d=this.drag;if(!d||d.id!==e.pointerId)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(!d.moved&&Math.hypot(dx,dy)<4)return;
      d.moved=true;
      const yaw=Math.max(-180,Math.min(180,d.yaw+dx*.6)),pitch=Math.max(-45,Math.min(80,d.pitch+dy*.5));
      if(this.solo){this.detailYaw=yaw;this.detailPitch=pitch}
      else{this.yaw=yaw;this.pitch=pitch}
    },
    finish(e){
      if(this.drag?.id!==e.pointerId)return;
      this.move(e);
      if(!this.drag.moved&&!this.solo){
        const c=e.currentTarget,key=pick(buffers.get(c)?.buffer,c.getBoundingClientRect(),e.clientX,e.clientY);
        if(this.visibleKeys.includes(key))this.highlight(key);
        else if(!key)this.focal='';
      }
      this.stop();
    },
    stop(){this.drag=null},
    changeJoint(v){if(!this.locked&&!this.pending&&this.gf&&(v===''||this.options.includes(v)))this.$emit('choose','gf50_joint',v)},
    draw(){
      const c=this.$refs.model;if(!c)return;
      const ctx=c.getContext('2d');if(!ctx)return;
      const w=c.width,h=c.height;
      if(!buffers.has(c)){
        const frame=ctx.createImageData(w,h);
        buffers.set(c,{frame,buffer:makeBuffer(w,h)});
      }
      const {frame,buffer}=buffers.get(c);
      frame.data.fill(0);
      const end=this.solo&&this.detail==='end';
      const rect=raster(this.model,buffer,frame.data,end);
      ctx.putImageData(frame,0,0);
      if(end)dimensionEnd(ctx,rect,this.profile);
      if(!this.model.faces.length){ctx.fillStyle='#506576';ctx.font='22px sans-serif';ctx.textAlign='center';ctx.fillText('Все детали скрыты',w/2,h/2);ctx.textAlign='start';}
    }
  },
  template:`
    <section class="fac-workshop" aria-label="Атлас фасадных узлов">
      <select class="fac-node-select" aria-label="Узел фасада" :value="active" @change="resetNode($event.target.value)">
        <optgroup v-for="g in groups" :key="g" :label="g">
          <option v-for="n in nodes.filter(x=>x.group===g)" :key="n.id" :value="n.id">{{n.title}}</option>
        </optgroup>
      </select>
      <nav class="fac-nav" aria-label="Узлы фасада">
        <template v-for="g in groups" :key="g"><b>{{g}}</b>
          <button v-for="n in nodes.filter(x=>x.group===g)" :key="n.id" type="button" :aria-pressed="active===n.id" @click="resetNode(n.id)">{{n.title}}</button>
        </template>
      </nav>
      <div class="fac-body">
        <div class="fac-title"><h3>{{current.title}}</h3><span>{{name || code || 'Стоечно-ригельный фасад'}}</span></div>
        <div v-if="!illustration" class="fac-stage" :class="{'fac-stage-split':skuList.length}">
          <div class="fac-view">
            <canvas ref="model" width="1200" height="696" role="img" :aria-label="solo?sku+(detail==='end'?' — вид с торца':' — объёмная схема'):current.title+' — условная объёмная схема'" :class="{'fac-end':detail==='end'}" @pointerdown="start" @pointermove="move" @pointerup="finish" @pointercancel="stop" @lostpointercapture="stop"></canvas>
            <span class="fac-viewnote">{{solo?(detail==='end'?'Вид с торца · '+sku:'Вращайте профиль мышью или пальцем'):'Нажмите на деталь · Потяните для поворота'}} · Схема для ознакомления</span>
          </div>
          <aside v-if="skuList.length" class="fac-section">
            <div class="fac-section-title"><b>{{parts[focal][0]}}</b><button class="btn btn--sm btn--ghost" type="button" aria-label="Снять выделение" @click="highlight(focal)">×</button></div>
            <label>{{reference?'Артикул системы':focal==='joint'?'Выбранный соединитель':'Артикул из расчёта'}}
              <select v-if="skuList.length>1" :value="sku" @change="selected[focal]=$event.target.value"><option v-for="s in skuList" :key="s" :value="s">{{s}}</option></select>
              <strong v-else>{{sku}}</strong>
            </label>
            <template v-if="profile">
              <b>{{profile.width}} × {{profile.depth}} мм</b>
              <div class="fac-choice" role="group" aria-label="Вид профиля">
                <button v-for="(title,v) in {node:'Узел',solid:'Профиль 3D',end:'Торец'}" :key="v" type="button" :aria-pressed="detail===v" @click="setDetail(v)">{{title}}</button>
              </div>
            </template>
            <small v-if="conflict" role="alert">Габарит расходится с каталогом. Проверьте размеры в базе. Показана общая схема.</small>
            <img v-if="section" :src="'data:image/webp;base64,'+section[1]" :alt="'Каталожное сечение '+sku">
            <small>{{section?section[0]:'Каталожное сечение для этого артикула не найдено.'}}</small>
            <details v-if="position" class="fac-position">
              <summary>Где в изделии · {{position.count}} шт.</summary>
              <svg :viewBox="position.viewBox" width="100%" height="132" role="img" :aria-label="'Расположение '+sku+' в изделии'">
                <rect v-for="(r,i) in position.rows" :key="i" :x="r.x" :y="r.y" :width="r.w" :height="r.h"
                  :fill="r.selected?'#cb6617':'#afc3d3'" :stroke="r.selected?'#b85709':'#8ba4b7'" vector-effect="non-scaling-stroke" :stroke-width="r.selected?1.5:0.5"/>
              </svg>
            </details>
            <small v-if="profile">Габарит с выступом. Стенки и пазы показаны упрощённо. Выбор здесь меняет только вид.</small>
          </aside>
        </div>
        <figure class="fac-photo" v-else><img src="/client/img/facade/exploded-overview.png" alt="Художественная разнесённая иллюстрация слоёв стоечно-ригельного фасада" width="1536" height="1024" loading="lazy"><figcaption>Обобщённая иллюстрация, не конкретная серия и не карта сборки.</figcaption></figure>
        <button v-if="active==='assembly'&&!solo" type="button" class="btn btn--sm btn--ghost" :aria-pressed="illustration" @click="stopAssembly();illustration=!illustration">{{illustration?'К управляемой 3D-модели':'Объёмная иллюстрация слоёв'}}</button>
        <div class="fac-controls" v-if="!illustration&&!solo">
          <div class="seg seg--xs" role="group" aria-label="Вид узла">
            <button type="button" :class="{'is-active':mode==='assembled'}" @click="stopAssembly();mode='assembled'">Собранный</button>
            <button type="button" :class="{'is-active':mode==='exploded'}" @click="stopAssembly();mode='exploded';explode=explode||.65">Разборка</button>
          </div>
          <button type="button" class="btn btn--sm" @click="playAssembly">{{playing?'Остановить':'Показать сборку'}}</button>
          <button type="button" class="btn btn--sm btn--ghost" @click="resetView">Вписать / сбросить</button>
          <label v-if="mode==='exploded'">Разнос деталей <input aria-label="Разнос деталей" type="range" min="0" max="1" step=".05" v-model.number="explode" @input="stopAssembly"></label>
          <label>Поворот <input aria-label="Поворот модели" type="range" min="-180" max="180" v-model.number="yaw"></label>
          <label>Наклон <input aria-label="Наклон модели" type="range" min="-45" max="80" v-model.number="pitch"></label>
        </div>
        <div v-if="solo&&detail==='solid'" class="fac-controls">
          <button type="button" class="btn btn--sm btn--ghost" @click="setDetail('solid')">Сбросить вид</button>
          <label>Поворот <input aria-label="Поворот профиля" type="range" min="-180" max="180" v-model.number="detailYaw"></label>
          <label>Наклон <input aria-label="Наклон профиля" type="range" min="-45" max="80" v-model.number="detailPitch"></label>
        </div>
        <p v-if="!solo" class="fac-description">{{current.detail}}</p>
        <div v-if="!illustration && !solo && ['assembly','intersection'].includes(active)" class="fac-preview">
          <label>Сквозной профиль · только на модели <select v-model="through"><option value="v">Стойка</option><option value="h">Ригель (крепление стойки отдельно)</option></select></label>
          <label v-if="through==='v' && !gf">Показать принцип соединения <select v-model="previewJoint"><option value="4001">Сухарь</option><option value="5507">Кнопка</option></select></label>
        </div>
        <small v-if="gf&&!illustration&&!solo&&through==='v'&&['assembly','intersection','corner'].includes(active)">
          {{reference&&modelJoint?'Пример крепления · '+jointLabels[modelJoint]:modelJoint?'В расчёте · '+jointLabels[modelJoint]:'Соединитель не показан. Проверьте совместимость и выбор крепления.'}}
        </small>
        <div class="fac-legend" aria-label="Детали узла">
          <div v-for="k in visibleKeys" :key="k" class="fac-part" :class="{'fac-part-active':focal===k,'fac-part-hidden':hidden.includes(k)}">
            <button type="button" :aria-pressed="focal===k" @click="highlight(k)"><i :style="{background:parts[k][1]}"></i><span>{{parts[k][0]}} <small v-if="actual[k]?.length">{{skuFor(k)}}{{actual[k].length>1?' · ещё '+(actual[k].length-1):''}}</small></span></button>
            <label :title="(hidden.includes(k)?'Показать ':'Скрыть ')+parts[k][0]"><input type="checkbox" :aria-label="'Показать '+parts[k][0]" :checked="!hidden.includes(k)" @change="toggle(k)"></label>
          </div>
        </div>
        <div v-if="!reference" class="fac-settings">
          <b>Настройки изделия</b>
          <small v-if="pending" role="status">Жду актуальный расчёт. Артикулы будут показаны после пересчёта.</small>
          <small v-else-if="thickness">Заполнения в изделии: {{thickness}} мм</small>
          <template v-if="gf&&active==='intersection'">
            <label>Соединитель GF50 · на все ригели
              <select :disabled="locked||pending||!options.length" :value="chosenJoint" @change="changeJoint($event.target.value)">
                <option value="">Не выбран · требуется проверка</option>
                <option v-if="chosenJoint&&!options.includes(chosenJoint)" :value="chosenJoint" disabled>Текущий вариант требует сверки: {{chosenJoint}}</option>
                <option v-for="o in options" :key="o" :value="o">{{jointLabels[o]}}</option>
              </select>
            </label>
            <small v-if="!pending&&!options.length">Нет варианта в имеющейся таблице 7-1…7-3 для текущих артикулов. Откройте каталог серии.</small>
            <small>Изменение перечитывает расчёт. Модель не задаёт размеры и крепление сквозного ригеля.</small>
          </template>
          <button type="button" class="btn btn--sm" @click="$emit('navigate',current.action)">{{current.actionLabel}} →</button>
          <button v-if="current.action!=='review'" type="button" class="btn btn--sm btn--ghost" @click="$emit('navigate','review')">Проверка расчёта →</button>
        </div>
        <details class="fac-sources">
          <summary>Документация и контроль узла</summary>
          <p v-if="gf">GF50 · страницы PDF для сверки: {{current.pages.join(', ')}}. <a href="https://gold.com.kz/docs/Технический каталог GF50.pdf" target="_blank" rel="noopener">Каталог производителя ↗</a></p>
          <p v-else>Для текущей серии нужны собственные рабочие чертежи. Не переносите артикулы и размеры из чужой системы.</p>
          <small>Сравнительные материалы (не правила расчёта текущей серии):</small>
          <a v-for="s in sources" :key="s[1]" :href="s[1]" target="_blank" rel="noopener">{{s[0]}} ↗</a>
        </details>
      </div>
    </section>
  `
};
