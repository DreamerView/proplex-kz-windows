import {sections} from '../catalogSections.js';
import {parts,projectScene} from '../facadeWorkshop.js';
import {makeBuffer,pick,raster} from '../facadeRaster.js';
import {profileSpec} from '../facadeSections.js';
import {glassScene,layers} from '../facadeGlassModel.js';
import {mmList,screwCount,loadPlan,glazingAudit,caps,presses,adjacentBars} from '../facadeGlazing.js';

const stages={
  support:[['Опора','block','Показано одно место передачи веса на ригель. Положение опор на всей длине проверьте отдельно.'],
    ['Подкладка','pad','Показана подкладка 3 мм. Набор на всё поле приведён ниже. Укладку и распределение нагрузки проверьте по проекту.'],
    ['Уплотнение','inner','Внутренний контур на ригеле. Проверьте примыкание к уплотнению стойки и водоотвод.'],
    ['Заполнение','glass','Место опирания в разрезе. Сверьте опорную площадь и положение всех стёкол пакета.']],
  glazing:[['Контур','inner','Внутренние уплотнения несущего профиля. Стороны от оси показаны условно.'],
    ['Стекло','glass','Фрагмент с двух сторон оси показан по толщине выбранного поля.'],
    ['Прижим','press','Прижим удерживает заполнение через две нити наружного уплотнителя.'],
    ['Винт','screw','Показан один винт с шайбой. Шаг и крайние отступы проверьте по проекту.'],
    ['Крышка','cap','Крышка закрывает прижим. Проверьте защёлки, стыки и дренаж.']],
  seals:[['Внутри','inner','Уплотнение со стороны помещения. Для стойки и ригеля используются разные артикулы.'],
    ['Пакет','glass','Внутреннее уплотнение примыкает к заполнению. Толщина определяет артикулы контуров.'],
    ['Снаружи','outer','Две нити на прижимной планке. Термомост проходит между заполнениями.'],
    ['Разрез','press','Проверьте непрерывность обоих контуров и выход воды. Разрез показан без крепежа и крышки.']]
};
const buffers=new WeakMap();
const fmt=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:3});
const unique=a=>[...new Set(a.filter(Boolean))];
export default {
  name:'GlazingGuide',
  props:{initial:String,geo:Object,bom:Array,cuts:Array,reference:Boolean,locked:Boolean,pending:Boolean,profiles:Object,actual:Object},
  emits:['close','choose','navigate'],
  data(){return {parts,mmList,caps,presses,mode:this.initial,axis:this.initial==='support'?'h':'v',index:'',barIndex:0,
    mm:32,step:0,trialPress:'',trialCap:'',focus:'',only:false,spread:.28,yaw:-36,pitch:26,drag:null}},
  computed:{
    audit(){return glazingAudit(this.geo,this.bom,this.cuts)},
    field(){return this.reference?{mm:this.mm,w:1200,h:1000,kind:'glass',formula:''}:this.audit.fields.find(f=>f.id===this.index)||this.audit.fields[0]},
    plan(){return loadPlan(this.field)},
    stages(){return stages[this.mode]},
    current(){return this.stages[this.step]||this.stages[0]},
    vertical(){return this.axis==='v'},
    bars(){
      const cell=this.field?.cell;
      const bars=adjacentBars(this.geo?.facade_bars,cell,this.axis);
      if(this.mode!=='support'||!cell)return bars;
      const r=cell.light||cell;
      return bars.filter(b=>Math.abs(b.y-r.y-r.h)<1.1);
    },
    bar(){return this.bars[this.barIndex]||this.bars[0]},
    profile(){
      const key=this.vertical?'post':'rail';
      if(this.reference)return this.profiles[key];
      return this.bar&&profileSpec('GF50-STD',key,this.bar.sku,[this.bar.dims]);
    },
    basePress(){return this.reference?this.actual.press?.[0]:this.bar?.press_sku},
    baseCap(){return this.reference?this.actual.cap?.[0]:this.bar?.cap_sku},
    press(){return this.trialPress||this.basePress},
    cap(){return this.trialCap||this.baseCap},
    supportedCaps(){return Object.keys(caps).filter(k=>!this.reference||this.actual.cap?.includes(k))},
    supportedPresses(){return Object.keys(presses).filter(k=>!this.reference||this.actual.press?.includes(k))},
    auto(){return this.reference||this.audit.auto},
    changed(){return this.press!==this.basePress||this.cap!==this.baseCap},
    canApply(){return this.mode==='glazing'&&!this.reference&&!this.locked&&!this.pending&&this.changed&&!!this.profile&&
       !!this.plan&&!!this.bar&&this.supportedPresses.includes(this.press)&&this.supportedCaps.includes(this.cap)},
    boxes(){
      if(this.pending)return [];
      return glassScene({field:this.field,profile:this.profile,mode:this.mode,step:this.step,press:this.press,cap:this.cap,
        fasteners:this.auto,spread:this.spread});
    },
    keys(){return unique(this.boxes.map(b=>b.key)).filter(k=>k!=='socket')},
    active(){return this.keys.includes(this.focus)?this.focus:this.keys.includes(this.current[1])?this.current[1]:this.keys[0]},
    model(){
      const boxes=this.only?this.boxes.filter(b=>b.key===this.active||this.active==='screw'&&b.key==='socket'):this.boxes;
      return projectScene(boxes,{yaw:this.yaw,pitch:this.pitch,focus:this.only?'':this.focus});
    },
    skus(){
      if(!this.plan||!this.profile)return {};
      const p=this.plan,r=p.row;
      return {rail:this.profile.sku,post:this.profile.sku,block:p.seat,pad:p.pads[0]?.sku,outer:r.outside,
        inner:this.vertical?r.post:r.rail,thermal:r.bridges.join(' + '),screw:'ISO4762-5.5x'+r.bolt,washer:r.washer,
        press:this.press,cap:this.cap,glass:this.field.formula||this.field.name};
    },
    images(){
      const codes=this.active==='thermal'?this.plan.row.bridges:[this.skus[this.active]];
      return codes.filter(s=>sections.has(s)).map(s=>({sku:s,page:sections.get(s)[0],data:sections.get(s)[1]}));
    },
    details(){
      const p=this.plan,r=p.row;
      const inner=this.vertical?r.sealH:r.sealH-5;
      return {post:'50 × '+this.profile.depth+' мм',rail:'50 × '+this.profile.depth+' мм',
        glass:r.mm+' мм'+(layers(this.field).length===1?' · единый объём':''),
        spacer:'Условное сечение по формуле пакета',inner:'9,5 × '+fmt(inner)+' мм',outer:'10,6 × 3,2 мм · 2 нити',
        thermal:'По длине прижима',block:'Отрезок 100 мм · полка '+fmt(12.5+6*r.g)+' мм',pad:r.padWidth+' × 3 × 100 мм',
        cap:'50 × '+caps[this.cap]+' мм',press:'48,7 × '+fmt(presses[this.press])+' мм',
        washer:'10,2 × 5,8 × 2 мм',screw:'5,5 × '+r.bolt+' мм'}[this.active];
    },
    message(){
      if(this.mode==='support'){
        if(this.plan.heavy)return 'Стандартная опора не показана. Нужен специальный расчёт.';
        if(this.step===3&&!this.plan.pads.length)return 'Подкладки требуют ручного подбора. Положение заполнения не показано.';
        if(!this.step&&!this.plan.seat)return 'Отдельной опоры в расчёте нет. Показан несущий ригель.';
        if(this.step===1&&!this.plan.pads.length)return 'Подкладки не подобраны. Сверьте схему по ширине стеклопакета.';
      }else{
        if(!presses[this.press]&&this.step>=2)return 'Сечения выбранного прижима нет. Планка и крышка скрыты.';
        if(this.step===4&&!caps[this.cap])return 'Сечения выбранной крышки нет. Показан узел без крышки.';
        if(this.step>=2&&!this.auto)return 'Термомост и винты скрыты. Для этого изделия требуется ручная сверка.';
        if(this.mode==='seals'&&this.step===2&&!this.plan.row.bridges.length)return 'Две нити на прижиме. Для этой толщины отдельного термомоста в расчёте нет.';
      }
      return this.current[2];
    }
  },
  watch:{
    model(){this.$nextTick(this.draw)},
    pending(v){if(v){this.trialPress='';this.trialCap='';this.focus='';this.only=false}},
    geo(){this.barIndex=0;this.trialPress='';this.trialCap='';this.focus='';this.only=false},
  },
  mounted(){this.draw()},
  methods:{
    fmt,screwCount,
    formatField(f){return 'Поле '+f.index+(f.part>1?' · '+f.part:'')+' · '+fmt(f.w)+' × '+fmt(f.h)+' · '+f.mm+' мм'+(f.kg>0?' · '+fmt(f.kg)+' кг':'')},
    changeMode(mode){
      this.mode=mode;this.axis=mode==='support'?'h':this.axis;this.barIndex=0;this.trialCap='';this.trialPress='';this.show(0);
    },
    chooseField(id){this.index=id;this.barIndex=0;this.trialCap='';this.trialPress='';this.show(this.step)},
    show(i){
      this.focus='';this.only=false;this.step=i;this.drag=null;
      this.yaw=this.vertical?-32:-48;this.pitch=this.vertical?33:22;
      this.spread=i===this.stages.length-1?0:.32;
    },
    section(){this.spread=0;this.yaw=this.vertical?0:-90;this.pitch=this.vertical?90:0},
    apply(){
      if(!this.canApply)return;
      const press=this.press,cap=this.cap;
      if(press!==this.basePress)this.$emit('choose','gf50_fac_press',press);
      if(cap!==this.baseCap)this.$emit('choose','gf50_fac_cap',cap);
      this.trialCap='';this.trialPress='';
    },
    start(e){
      if(e.button!==0||this.drag)return;
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch};
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    move(e){
      const d=this.drag;if(!d||d.id!==e.pointerId)return;
      const x=e.clientX-d.x,y=e.clientY-d.y;
      if(!d.moved&&Math.hypot(x,y)<4)return;
      d.moved=true;
      this.yaw=Math.max(-180,Math.min(180,d.yaw+x*.6));this.pitch=Math.max(-85,Math.min(90,d.pitch+y*.5));
    },
    finish(e){
      if(this.drag?.id!==e.pointerId)return;
      this.move(e);
      if(!this.drag.moved){
        const c=e.currentTarget,k=pick(buffers.get(c)?.buffer,c.getBoundingClientRect(),e.clientX,e.clientY);
        this.highlight(k==='socket'?'screw':k);
      }
      this.drag=null;
    },
    highlight(k){
      this.focus=k&&this.keys.includes(k)&&this.focus!==k?k:'';
      if(!this.focus)this.only=false;
    },
    draw(){
      const c=this.$refs.model;if(!c)return;
      const ctx=c.getContext('2d');if(!ctx)return;
      if(!buffers.has(c))buffers.set(c,{frame:ctx.createImageData(c.width,c.height),buffer:makeBuffer(c.width,c.height)});
      const {frame,buffer}=buffers.get(c);
      frame.data.fill(0);raster(this.model,buffer,frame.data);ctx.putImageData(frame,0,0);
    }
  },
  template:`
  <div class="fac-guide fg-glass">
    <div class="fac-guide-top">
      <button type="button" class="btn btn--ghost btn--sm" @click="$emit('close')">← К узлу</button>
      <label v-if="reference">Толщина для примера
        <select v-model.number="mm" @change="show(step)"><option v-for="n in mmList" :value="n">{{n}} мм</option></select>
      </label>
      <label v-else-if="!pending&&field">Заполнение
        <select :value="field.id" @change="chooseField($event.target.value)">
          <option v-for="f in audit.fields" :key="f.id" :value="f.id">{{formatField(f)}}</option>
        </select>
      </label>
      <template v-if="mode!=='support'">
        <label>Разрез<select v-model="axis" @change="barIndex=0;show(step)">
          <option value="v">По стойке</option><option value="h">По ригелю</option>
        </select></label>

      </template>
      <label v-if="!pending&&bars.length>1">Сторона
        <select v-model.number="barIndex" @change="show(step)"><option v-for="(b,i) in bars" :value="i">{{vertical?(i?'Справа':'Слева'):(i?'Сверху':'Снизу')}} · {{b.sku}}</option></select>
      </label>
      <button v-if="mode!=='support'" type="button" class="btn btn--sm btn--ghost" @click="changeMode(mode==='seals'?'glazing':'seals')">{{mode==='seals'?'Прижим и крышка':'Уплотнители'}}</button>
    </div>
    <small v-if="pending" role="status">Ждём расчёта изделия…</small>
    <small v-else-if="!field">Нет заполнений для просмотра. Выберите заполнение и пересчитайте фасад.</small>
    <small v-else-if="!plan">Для этой толщины нет строки GF50. Сверьте с таблицей на стр. 107.</small>
    <small v-else-if="!profile">Не найдено сечение у выбранного края. Проверьте ригель, стойку или выберите другое поле.</small>
    <template v-else>
      <div v-if="mode==='glazing'" class="fac-guide-top fg-profiles">
        <label>Прижим<select :value="press" @change="trialPress=$event.target.value;show(2)">
          <option v-if="!supportedPresses.includes(basePress)" :value="basePress">{{basePress||'Не задан'}} · без сечения</option>
          <option v-for="sku in supportedPresses" :value="sku">{{sku}} · {{fmt(presses[sku])}} мм</option>
        </select></label>
        <label>Крышка<select :value="cap" @change="trialCap=$event.target.value;show(4)">
          <option v-if="!supportedCaps.includes(baseCap)" :value="baseCap">{{baseCap||'Не задана'}} · без сечения</option>
          <option v-for="sku in supportedCaps" :value="sku">{{sku}} · {{caps[sku]}} мм</option>
        </select></label>
        <template v-if="changed">
          <small>{{reference?'Справочный просмотр':locked?'Заказ закрыт · только просмотр':'Предпросмотр · перед применением проверьте совместимость прижима и крышки'}}</small>
          <button type="button" class="btn btn--ghost btn--sm" @click="trialCap='';trialPress='';show(step)">Отменить</button>
          <button v-if="canApply" type="button" class="btn btn--sm fg-apply" @click="apply">Применить ко всему изделию</button>
        </template>
      </div>
      <div class="fac-steps" role="group" aria-label="Этапы остекления">
        <button type="button" v-for="(item,i) in stages" :key="mode+i" :aria-pressed="i===step" @click="show(i)"><b>{{i+1}}</b>{{item[0]}}</button>
      </div>
      <div class="fac-stage fac-stage-split">
        <div class="fac-view">
          <canvas ref="model" width="1080" height="620" role="img" :aria-label="'GF50 · '+profile.sku+' · '+current[0]" @pointerdown="start" @pointermove="move" @pointerup="finish" @pointercancel="drag=null" @lostpointercapture="drag=null"></canvas>
          <div class="fac-viewnote fac-guide-note">
            <span aria-live="polite"><b v-if="!only&&((vertical&&pitch===90&&yaw===0)||(!vertical&&yaw===-90&&pitch===0))">{{vertical?'Снизу — улица, сверху — помещение. ':'Слева — улица, справа — помещение. '}}</b>{{message}}</span>
            <div><button type="button" :disabled="step===0" @click="show(step-1)">Назад</button>
              <small>Учебная схема · {{step+1}} / {{stages.length}}</small>
              <button type="button" @click="show((step+1)%stages.length)">{{step===stages.length-1?'Сначала':'Далее'}}</button>
            </div>
          </div>
        </div>
        <aside class="fac-section fg-part" v-if="active">
          <b>{{active==='screw'?'Винт прижима':parts[active][0]}}</b>
          <span v-if="skus[active]">{{skus[active]}}</span>
          <div class="fg-crops" v-if="images.length">
            <figure v-for="photo in images" :key="photo.sku"><img :src="'data:image/webp;base64,'+photo.data" :alt="'Сечение '+photo.sku"><figcaption>{{photo.page}}</figcaption></figure>
          </div>
          <span>{{details}}</span>
          <button class="btn btn--ghost btn--sm" type="button" :aria-pressed="only" @click="only=!only">{{only?'Показать узел':'Только эта деталь'}}</button>
        </aside>
      </div>
      <div class="fg-pieces" aria-label="Выделить деталь">
        <button type="button" v-for="k in keys" :key="k" :aria-pressed="active===k" @click="highlight(k)">
          <i :style="{background:parts[k][1]}"></i>{{parts[k][0]}}
        </button>
      </div>
      <div class="fac-controls">
        <button type="button" class="btn btn--sm btn--ghost" @click="show(step)">Сбросить вид</button>
        <button type="button" class="btn btn--sm btn--ghost" @click="section">С торца</button>
        <label>Разнести <input type="range" min="0" max="1" step=".02" v-model.number="spread"></label>
        <label>Поворот <input type="range" min="-180" max="180" v-model.number="yaw"></label>
        <label>Наклон <input type="range" min="-85" max="90" v-model.number="pitch"></label>
      </div>
      <small>Перетаскивание — вращение. Нажмите на деталь для просмотра. Геометрия упрощена.</small>
      <div v-if="reference" class="fac-settings"><b>Пример 1 200 × 1 000 мм</b><span>Без привязки к заказу и проверки массы. Показан фрагмент узла.</span></div>
      <div v-else class="fac-settings fg-info">
        <b>{{mode==='support'?'На одно поле':mode==='seals'?'Внутренний контур поля':'Участок по оси '+(vertical?'X ':'Y ')+fmt(bar.axis)+' мм'}}</b>
        <template v-if="mode==='support'">
          <span v-if="plan.seat">{{plan.seat}} · 2 × 100 мм</span>
          <span v-for="p in plan.pads">{{p.sku}} · {{p.qty}} шт.</span>
          <small v-for="note in plan.notes">{{note}}</small>
          <small v-if="plan.seat&&audit.rows.some(a=>a.sku===plan.seat&&!a.ok)" class="fg-missing">Опора {{plan.seat}} требует сверки с раскроем. В модели показан предварительный вариант.</small>
          <small>Схема одного места. Положение и набор подкладок согласуйте по листам 5-2 и 7-6. Размеры для реза берите из раскроя.</small>
        </template>
        <template v-else-if="mode==='seals'">
          <span>Стойки · {{plan.row.post}} · {{fmt(plan.vertical)}} м</span>
          <span>Ригели · {{plan.row.rail}} · {{fmt(plan.horizontal)}} м</span>
          <small>Без припуска. Снаружи · 19-1864, две нити по длине прижимов всего изделия.</small>
        </template>
        <template v-else>
          <span>{{bar.sku}} · прижим и крышка {{fmt(bar.cover_len)}} мм</span>
          <template v-if="auto">
            <span>Термомост · {{plan.row.bridges.join(' + ')||'не предусмотрен'}}</span>
            <span>Винт 5,5 × {{plan.row.bolt}} и шайба · по {{screwCount(bar)}} шт.</span>
            <small>Предварительно · шаг до {{vertical?250:300}} мм, крайние отступы по 20 мм. Сверьте по листу 5-2.</small>
          </template>
          <small v-else>Термомосты и винты проверьте вручную по участкам.</small>
        </template>
      </div>
      <details v-if="!reference" class="fg-check">
        <summary>Сверка со спецификацией · всё изделие · {{audit.rows.length}} поз.{{audit.rows.some(r=>!r.ok)?' · есть расхождения':''}}</summary>
        <small>Действующий расчёт без отходов. Предпросмотр не учитывается. Опоры сверены по раскрою, остальные позиции по чистому расходу.</small>
        <p v-for="note in audit.notes">{{note}}</p>
        <div class="fg-line"><b>Артикул</b><b>По узлам</b><b>В расчёте</b></div>
        <div class="fg-line" v-for="item in audit.rows" :key="item.sku" :class="{'fg-missing':!item.ok}">
          <span>{{item.sku}}</span><span>{{fmt(item.qty)}} {{item.unit}}</span><span>{{item.actual===null?'Нет':fmt(item.actual)+' '+item.unit}}{{item.ok?'':' · сверить'}}</span>
        </div>
      </details>
    </template>
    <div class="fac-guide-top" v-if="!reference">
      <button type="button" class="btn btn--sm btn--ghost" @click="$emit('navigate','profiles')">Профили и заполнения →</button>
      <button type="button" class="btn btn--sm btn--ghost" @click="$emit('navigate','review')">Проверка расчёта →</button>
    </div>
  </div>`
};
