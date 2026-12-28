import {computed,ref,nextTick,watch,onBeforeUnmount} from 'vue';
import {envelope,fittingTrial,fittingRows,fittingChoices,reviewSwap} from '../engineering.js';
import OpeningChart from './OpeningChart.js';
export default {components:{OpeningChart},
  name:'FittingDesk',
  props:{previewPart:Function,trial:Function,product:Boolean,rows:Array,current:[Number,String],cells:Array,checks:Array,system:String,scope:String,axis:[String,Number],locked:Boolean,pending:Boolean,opening:String},
  emits:['choose'],
  setup(p,{emit}){
    const query=ref(''),fits=ref(false),focus=ref(''),dlg=ref(null),opened=ref(false);
    const cell=computed(()=>p.cells?.find(c=>String(c.path)===focus.value)||p.cells?.[0]);
    const info=computed(()=>{
      const c=cell.value,k=c?.hw_kit,s=c?.sash,g=k?.grip;
      if(!s||p.pending)return {};
      const rule=p.checks?.find(r=>r.n===s.n);
      const str=p.opening||c.type||'';
      const side=str.endsWith('_l')?'Левые':str.endsWith('_r')?'Правые':'';
      const w=k?.w||s.w-2*(s.fz||0),h=k?.h||s.h-2*(s.fz||0);
      const mode=str.replace(/_[lr]$/,'');
      return {rule,side,mode,kind:c.awning?'Верхнеподвесная':({turn:'Поворотная',tilt_turn:'Поворотно-откидная',tilt:'Откидная',door:'Дверь',door_in:'Дверь внутрь',door_out:'Дверь наружу',slide:'Раздвижная'})[mode]||'Створка',
        w:w>0?w:null,h:h>0?h:null,kg:rule?.kg||k?.kg,handle:g?Number(g.center)+Number(g.offset):null};
    });
    const review=computed(()=>info.value.rule?envelope(info.value.rule,cell.value.hw_kit):null);
    const parts=ref(''),section=ref('');
    watch(focus,()=>{section.value='';parts.value=''});
    const allParts=computed(()=>p.pending?[]:fittingRows(cell.value,info.value.kg));
    const groups=computed(()=>[...new Set(allParts.value.map(it=>it.group))]);
    const items=computed(()=>{
      const q=parts.value.trim().toLowerCase();
      return allParts.value.filter(it=>(!section.value||(section.value==='!'?it.attention:it.group===section.value))&&
        (!q||[it.sku,it.name,it.info].join(' ').toLowerCase().includes(q)));
    });
    const trials=ref({}),running=ref(false);
    let revision=0;
    function cancel(){revision++;running.value=false}
    const choices=computed(()=>p.pending?[]:fittingChoices(cell.value));
    const swap=ref(null);
    function clear(){cancel();trials.value={};swap.value=null}
    async function tryPart(it,to){
      swap.value=null;
      if(!to||!p.previewPart||p.locked||p.pending||running.value)return;
      const token={},path=cell.value.path;
      swap.value={it:it.id,token,loading:true};
      const state=swap.value;
      try{
        const {calc,apply}=await p.previewPart(path,it,to);
        if(swap.value!==state)return;
        swap.value={it:it.id,apply,...reviewSwap(calc,path,it,to)};
      }catch{if(swap.value===state)swap.value={it:it.id,error:'Расчёт изменён или замена недоступна.'}}
    }
    function applyPart(){
      if(!swap.value?.apply||swap.value.error||p.locked||p.pending||running.value)return;
      if(swap.value.apply())clear();
      else swap.value={error:'Выберите деталь заново.'};
    }
    watch([focus,opened,()=>p.pending,()=>p.checks,()=>p.current],clear);
    onBeforeUnmount(cancel);
    async function compare(){
      if(running.value){cancel();return}
      const queue=visible.value.filter(r=>+r.value>0&&!r.disabled&&!r.test);
      const rev=++revision;
      running.value=true;
      for(const row of queue){
        if(rev!==revision||!opened.value||p.pending)break;
        let test;
        try{test=fittingTrial(await p.trial(+row.value,p.product,cell.value.path),+row.value)}
        catch{test={rank:2,text:'Не удалось проверить. Повторите расчёт.'}}
        if(rev===revision)trials.value[row.value]=test;
      }
      if(rev===revision)running.value=false;
    }
    const visible=computed(()=>p.rows.map(r=>{
      const kg=info.value.kg, reason=r.reason||(!p.product&&r.limit>0&&kg>r.limit?'Масса выше предела '+r.limit+' кг':'');
      const test=trials.value[r.value];
      return {...r,test,reason,disabled:!!r.disabled||!!reason||!!test?.blocked};
    }).filter(r=>(!fits.value||!r.disabled)&&[r.label,r.sku,r.reason,r.detail].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())).sort((a,b)=>(a.test?.rank??2)-(b.test?.rank??2)));
    function show(path){section.value='';opened.value=true;parts.value='';query.value='';fits.value=false;focus.value=String(p.cells?.find(c=>c.path===path)?.path??p.cells?.[0]?.path??'');nextTick(()=>dlg.value?.showModal())}
    function choose(row){if(!p.pending&&!row.disabled&&!p.locked)emit('choose',row.value)}
    return {choices,swap,tryPart,applyPart,compare,running,clear,dlg,opened,info,cell,review,items,parts,section,groups,allParts,visible,focus,query,fits,show,choose,fmt:v=>Number.isFinite(v)?v.toLocaleString('ru',{maximumFractionDigits:2}):'—'};
  },
  template:`
    <div class="wb-fit-trigger">
      <button type="button" class="btn btn--sm" @click="show()">Подбор фурнитуры <span>↗</span></button>
      <Teleport to="body"><dialog ref="dlg" class="wb-fit" aria-label="Подбор фурнитуры" @close="opened=false" @keydown.stop @click.stop @click.self="dlg.close()">
        <section v-if="opened" class="wb-fit-inner">
          <div class="wb-title"><div><strong>Подбор фурнитуры</strong><small>{{system}} · {{scope}}</small></div><button type="button" class="btn btn--sm" @click="dlg.close()">Готово</button></div>
          <div class="wb-metrics">
            <label v-if="cells?.length>1">Контур<select v-model="focus" @change="parts=''"><option v-for="c in cells" :key="c.path" :value="String(c.path)">Створка №{{c.sash.n}}</option></select></label>
            <div v-else>Контур<b>{{cell?'Створка №'+cell.sash.n:'Изделие'}}</b></div>
            <div>По фальцу, мм<b>{{fmt(info.w)}} × {{fmt(info.h)}}</b></div>
            <div>Масса, кг<b>≈ {{fmt(info.kg)}}</b></div>
            <div>Ручка от фальца, мм<b>{{fmt(info.handle)}}</b></div>
          </div>
          <div class="wb-split">
            <div class="wb-setlist">
              <div class="wb-tools"><input type="search" v-model="query" placeholder="Название, паз, артикул…" aria-label="Искать комплект">
                <label><input type="checkbox" v-model="fits"> Скрыть недоступные</label>
                <button v-if="trial&&cell" type="button" class="btn btn--sm" :disabled="pending" @click="compare">{{running?'Остановить':'Проверить варианты'}}</button>
                <button v-if="trial&&!running" type="button" class="link-btn" @click="clear">Сброс</button></div>
              <div class="wb-rowhead">Схема　 Комплектация · {{visible.length}}</div>
              <button type="button" class="wb-kit" v-for="r in visible" :key="r.value" :disabled="locked||pending||r.disabled" :aria-pressed="String(current)===String(r.value)" @click="choose(r)">
                <svg viewBox="0 0 38 46" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true">
                  <rect x="2" y="2" width="34" height="42"/><rect x="5" y="5" width="28" height="36"/>
                  <path v-if="info.side" :d="info.side==='Левые'?'M5 5L33 23 5 41':'M33 5L5 23 33 41'"/>
                  <path v-if="info.mode?.includes('tilt')" d="M5 41L19 5 33 41"/>
                </svg>
                <span><b>{{r.label}}</b><small>{{[r.detail,r.limit>0&&!r.detail?.includes('до '+r.limit+' кг')?'до '+r.limit+' кг':''].filter(Boolean).join(' · ')}}</small><small v-if="r.test" :title="r.test.detail" :class="{'wb-over':r.test.blocked}">{{r.test.text}}</small><em v-if="r.reason">{{r.reason}}</em></span>
              </button>
              <p v-if="!visible.length">Совпадений нет</p>
            </div>
            <div class="wb-properties">
              <div class="wb-pair"><span>Параметр</span><span>Значение</span></div>
              <div class="wb-pair"><span>Открывание</span><b>{{info.kind || '—'}}</b></div>
              <div class="wb-pair" v-if="info.side"><span>Петли</span><b>{{info.side}}</b></div>
              <div class="wb-pair" v-if="axis"><span>Паз</span><b>{{axis}} мм</b></div>
              <slot :cell="cell"/>
              <details v-if="info.rule" class="wb-detail"><summary>Диаграмма применимости · <span :class="{'wb-over':review.outside}">{{review.status}}</span></summary><opening-chart :row="info.rule" :review="review"/></details>
              <details class="wb-detail" v-if="choices.length">
                <summary>Петли, ножницы и прижимы · {{choices.length}} поз.</summary>
                <section v-for="({it,category,options},i) in choices" :key="i" class="wb-part-choice">
                  <b>{{category}} · {{it.sku||'—'}} × {{it.qty}}</b> {{it.name}}
                  <select v-if="previewPart&&options.length" :aria-label="'Проверить замену '+it.sku" :disabled="locked||pending||running" @change="tryPart(it,+$event.target.value);$event.target.value=''">
                    <option value="">Сравнить замену · {{options.length}}</option>
                    <option v-for="a in options" :value="a.id" :key="a.id">{{a.sku}} · {{a.name}}</option>
                  </select>
                  <aside v-if="swap&&swap.it===it.id" aria-live="polite">
                    <b v-if="swap.loading">Пересчёт…</b><b class="wb-over" v-else-if="swap.error">{{swap.error}}</b>
                    <template v-else><b>{{swap.label}}</b><small>{{swap.note}}</small>
                    <button type="button" class="btn btn--sm" :disabled="locked||pending||running" @click="applyPart">Применить замену</button></template>
                  </aside>
                </section>
                <small v-if="!previewPart">Показан состав расчёта. Отдельные замены доступны в настройках створки при наличии аналогов.</small>
              </details>
              <details class="wb-detail" v-if="allParts.length" :open="product||!!cell?.hw_articles?.length">
                <summary>Состав створки №{{cell.sash.n}} · {{items.length}} из {{allParts.length}} поз.</summary>
                <label class="wb-part-nav"><select v-model="section" aria-label="Место установки">
                  <option value="">Все</option><option v-for="g in groups" :key="g">{{g}}</option><option value="!">Проверить</option>
                </select><input type="search" v-model="parts" aria-label="Найти деталь створки" placeholder="Артикул или деталь"></label>
                <small v-if="!items.length">Совпадений нет.</small>
                <div v-for="(it,i) in items" :key="i"><span>{{it.name}}<small :class="{'wb-over':it.attention}">{{it.info}}</small></span><span>{{it.sku||'—'}}</span><b>{{it.qty}} {{it.unit}}</b></div>
              </details>
            </div>
          </div>
          <div class="wb-foot" role="status">{{pending?'Идёт пересчёт…':locked?'Только просмотр':'Выбор применяется сразу. Ограничения по каталогу проверяются при пересчёте.'}}</div>
        </section>
      </dialog></Teleport>
    </div>`
};