import {nodes,parts,sources,scene,projectScene,realParts,jointOptions,jointLabels} from '../facadeWorkshop.js';
import {sections} from '../catalogSections.js';

export default {
  name:'FacadeWorkshop',
  props:{code:String,name:String,geo:Object,cuts:Array,extras:Object,locked:Boolean,pending:Boolean,thickness:String,reference:Boolean},
  emits:['navigate','choose'],
  data(){return {nodes,parts,sources,jointLabels,active:'assembly',mode:'exploded',explode:0.65,yaw:35,pitch:20,focal:'',hidden:[],through:'v',previewJoint:'4001',drag:null,actualSku:'',illustration:false,playing:false,frameId:0};},
  computed:{
    current(){return nodes.find(x=>x.id===this.active)||nodes[0]},
    groups(){return [...new Set(nodes.map(x=>x.group))]},
    actual(){return this.pending?{}:realParts(this.geo,this.cuts,this.extras,this.code)},
    options(){return jointOptions(this.actual.rail)},
    gf(){return this.code==='GF50-STD'},
    chosenJoint(){return this.extras?.gf50_joint||''},
    modelJoint(){return this.gf&&this.options.includes(this.chosenJoint)?this.chosenJoint:this.previewJoint},
    modelBoxes(){return scene(this.active,{explode:this.mode==='assembled'?0:this.explode,through:this.through,joint:this.modelJoint})},
    visibleKeys(){return this.current.keys.filter(k=>this.modelBoxes.some(q=>q.key===k))},
    model(){return projectScene(this.modelBoxes,{yaw:this.yaw,pitch:this.pitch,focus:this.focal,hidden:this.hidden})},
    skuList(){return this.actual[this.focal]||[]},
    sku(){return this.skuList.includes(this.actualSku)?this.actualSku:this.skuList[0]},
    section(){return this.sku?(sections.get(this.sku.toUpperCase())||sections.get(this.sku.replace(/-L[\d.]+$/,''))):null}
  },
  watch:{
    model(){this.$nextTick(this.draw)},
    illustration(on){if(!on)this.$nextTick(this.draw)},
    code(){this.resetNode('assembly')},
    through(){this.focal='';this.hidden=[];this.actualSku=''},
  },
  mounted(){this.draw()},
  beforeUnmount(){this.stopAssembly()},
  methods:{
    resetNode(id){this.active=id;this.focal='';this.hidden=[];this.actualSku='';this.previewJoint='4001';this.through='v';this.illustration=false;this.resetView()},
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
    highlight(key){this.focal=this.focal===key?'':key;this.hidden=this.hidden.filter(k=>k!==key);this.actualSku=''},
    toggle(key){this.hidden=this.hidden.includes(key)?this.hidden.filter(k=>k!==key):[...this.hidden,key];if(this.hidden.includes(this.focal))this.focal=''},
    start(e){if(e.button!==0)return;this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch};e.currentTarget.setPointerCapture(e.pointerId)},
    move(e){if(!this.drag||this.drag.id!==e.pointerId)return;this.yaw=Math.max(-180,Math.min(180,this.drag.yaw+(e.clientX-this.drag.x)*.6));this.pitch=Math.max(-45,Math.min(65,this.drag.pitch+(e.clientY-this.drag.y)*.5))},
    stop(){this.drag=null},
    changeJoint(v){if(!this.locked&&!this.pending&&this.gf&&(v===''||this.options.includes(v)))this.$emit('choose','gf50_joint',v)},
    draw(){
      const c=this.$refs.model;if(!c)return;
      const ctx=c.getContext('2d');if(!ctx)return;
      const w=c.width,h=c.height,{faces,bounds}=this.model,[x0,y0,x1,y1]=bounds,scale=Math.min((w-104)/Math.max(1,x1-x0),(h-104)/Math.max(1,y1-y0));
      ctx.clearRect(0,0,w,h);
      const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#f7fafc');bg.addColorStop(1,'#e7edf1');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#dfe6eb';ctx.lineWidth=1;for(let y=32;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
      const offX=(w-(x1-x0)*scale)/2-x0*scale,offY=(h-(y1-y0)*scale)/2-y0*scale;
      ctx.lineJoin='round';ctx.lineWidth=1;
      for(const f of faces){ctx.beginPath();for(let i=0;i<f.points.length;i++){const [x,y]=f.points[i];ctx[i?'lineTo':'moveTo'](x*scale+offX,y*scale+offY)}ctx.closePath();
        ctx.globalAlpha=f.dim ? 0.25 : 1;ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.key==='glass'?'#528ba3':'#526575';ctx.stroke();}
      ctx.globalAlpha=1;
      if(!faces.length){ctx.fillStyle='#506576';ctx.font='22px sans-serif';ctx.textAlign='center';ctx.fillText('Все детали скрыты',w/2,h/2);ctx.textAlign='start';}
    }
  },
  template:`
    <section class="fac-workshop" aria-label="Атлас фасадных узлов">
      <nav class="fac-nav" aria-label="Узлы фасада">
        <template v-for="g in groups" :key="g"><b>{{g}}</b>
          <button v-for="n in nodes.filter(x=>x.group===g)" :key="n.id" type="button" :aria-pressed="active===n.id" @click="resetNode(n.id)">{{n.title}}</button>
        </template>
      </nav>
      <div class="fac-body">
        <div class="fac-title"><h3>{{current.title}}</h3><span>{{name || code || 'Стоечно-ригельный фасад'}}</span></div>
        <div class="fac-view" v-if="!illustration">
          <canvas ref="model" width="1000" height="580" role="img" :aria-label="current.title+' — условная объёмная схема, без масштаба'" @pointerdown="start" @pointermove="move" @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop"></canvas>
          <span class="fac-viewnote">Учебная 3D-схема · не чертёж для изготовления</span>
        </div>
        <figure class="fac-photo" v-else><img src="/client/img/facade/exploded-overview.png" alt="Художественная разнесённая иллюстрация слоёв стоечно-ригельного фасада" width="1536" height="1024" loading="lazy"><figcaption>Обобщённая иллюстрация, не конкретная серия и не карта сборки.</figcaption></figure>
        <button v-if="active==='assembly'" type="button" class="btn btn--sm btn--ghost" :aria-pressed="illustration" @click="stopAssembly();illustration=!illustration">{{illustration?'К управляемой 3D-модели':'Объёмная иллюстрация слоёв'}}</button>
        <div class="fac-controls" v-if="!illustration">
          <div class="seg seg--xs" role="group" aria-label="Вид узла">
            <button type="button" :class="{'is-active':mode==='assembled'}" @click="stopAssembly();mode='assembled'">Собранный</button>
            <button type="button" :class="{'is-active':mode==='exploded'}" @click="stopAssembly();mode='exploded';explode=explode||.65">Разборка</button>
          </div>
          <button type="button" class="btn btn--sm" @click="playAssembly">{{playing?'Остановить':'Показать сборку'}}</button>
          <button type="button" class="btn btn--sm btn--ghost" @click="resetView">Вписать / сбросить</button>
          <label v-if="mode==='exploded'">Разнос деталей <input aria-label="Разнос деталей" type="range" min="0" max="1" step=".05" v-model.number="explode" @input="stopAssembly"></label>
          <label>Поворот <input aria-label="Поворот модели" type="range" min="-180" max="180" v-model.number="yaw"></label>
          <label>Наклон <input aria-label="Наклон модели" type="range" min="-45" max="65" v-model.number="pitch"></label>
        </div>
        <p class="fac-description">{{current.detail}}</p>
        <div v-if="!illustration && ['assembly','intersection'].includes(active)" class="fac-preview">
          <label>Сквозной профиль · только на модели <select v-model="through"><option value="v">Стойка</option><option value="h">Ригель (крепление стойки отдельно)</option></select></label>
          <label v-if="through==='v' && !gf">Показать принцип соединения <select v-model="previewJoint"><option value="4001">Сухарь</option><option value="5507">Кнопка</option></select></label>
        </div>
        <div class="fac-legend" aria-label="Детали узла">
          <div v-for="k in visibleKeys" :key="k" class="fac-part" :class="{'fac-part-active':focal===k,'fac-part-hidden':hidden.includes(k)}">
            <button type="button" :aria-pressed="focal===k" @click="highlight(k)"><i :style="{background:parts[k][1]}"></i><span>{{parts[k][0]}} <small v-if="actual[k]?.length">{{actual[k].join(' · ')}}</small></span></button>
            <label :title="(hidden.includes(k)?'Показать ':'Скрыть ')+parts[k][0]"><input type="checkbox" :aria-label="'Показать '+parts[k][0]" :checked="!hidden.includes(k)" @change="toggle(k)"></label>
          </div>
        </div>
        <div v-if="skuList.length" class="fac-section">
          <label>{{reference?'Артикул системы':focal==='joint'?'Выбранный соединитель':'Артикул из расчёта'}} <select :value="sku" @change="actualSku=$event.target.value"><option v-for="s in skuList" :key="s" :value="s">{{s}}</option></select></label>
          <img v-if="section" :src="'data:image/webp;base64,'+section[1]" :alt="'Каталожное сечение '+sku">
          <small>{{section?section[0]:'Каталожное сечение для этого артикула не найдено.'}}</small>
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
