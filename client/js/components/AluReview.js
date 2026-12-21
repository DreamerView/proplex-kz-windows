import {ref, onUnmounted} from 'vue';
import {api} from '../api.js';
import {aluCases,prepareCase,reviewCase} from '../aluCases.js';

export default {
  emits:['filter'],
  setup(){
    const rows=ref([]),busy=ref(false),error=ref(''),only=ref(false);
    let stopped=false;
    onUnmounted(()=>{stopped=true;});
    async function run(){
      if(busy.value)return;
      rows.value=[];busy.value=true;error.value='';stopped=false;
      try {
        const cat=await api.catalog(true);
        for(const t of aluCases){
          if(stopped)break;
          let row={t,id:cat.systems.find(s=>s.code===t.code)?.id,notes:[],prices:[]};
          try{
            const c=prepareCase(cat,t);
            const result=await api.calc(c);
            Object.assign(row,reviewCase(t,result));
          }catch(e){row.failure=e.message||'Ошибка расчёта';}
          rows.value.push(row);
        }
      }catch(e){error.value=e.message||'Не удалось загрузить справочник';}
      finally{busy.value=false;}
    }
    return {rows,busy,run,error,only,stop:()=>{stopped=true;}};
  },
  template:`
  <details style="border:1px solid var(--line,#cbd5e1);border-radius:12px;padding:12px;margin-bottom:12px">
    <summary style="cursor:pointer;font-weight:650">Алюминий · проверка 20 изделий</summary>
    <p class="muted small">Окна, двери и фасады по текущим справочникам. Запуск не создаёт заказы. После правки повторите проверку. Для выпуска нужны согласованные узлы и расчёт нагрузок.</p>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn btn--sm" @click="busy?stop():run()">{{busy?'Остановить':'Проверить 20 изделий'}}</button>
      <span v-if="rows.length" aria-live="polite">{{rows.length}} / 20 · ошибки {{rows.filter(r=>r.failure).length}} · технические замечания {{rows.filter(r=>r.technical?.length).length}} · сверка артикулов {{rows.filter(r=>r.checks?.length).length}} · с оценочными ценами {{rows.filter(r=>r.prices.length).length}}</span>
      <label><input type="checkbox" v-model="only"> Только с вопросами</label>
      <a href="/catalog" target="_blank">Материалы и цены ↗</a>
    </div>
    <p v-if="error" class="alert alert--error">{{error}}</p>
    <details v-for="r in rows" :key="r.t.id" v-show="!only||r.failure||r.notes.length||r.prices.length" style="padding:9px 0;border-bottom:1px solid #9daabc44">
      <summary style="cursor:pointer"><b>{{r.t.name}}</b> · {{r.t.w}} × {{r.t.h}} · {{r.t.mm}} мм ·
        {{r.failure?'Ошибка':r.technical.length?'Проверить ('+r.technical.length+')':r.checks.length?'Сверить артикулы':'Рассчитано'}} <span v-if="r.prices.length"> · цен по оценке {{r.prices.length}}</span></summary>
      <p v-if="r.failure" class="alert alert--error">{{r.failure}}</p>
      <p v-else class="muted small">{{r.info}}</p>
      <ul v-if="r.technical?.length"><li v-for="n in r.technical" :key="n">{{n}}</li></ul>
      <p v-for="n in r.checks" :key="n" class="small">{{n}}</p>
      <p v-if="r.prices.length" class="small">Предварительно · {{r.prices.join(' · ')}}</p>
      <button type="button" v-if="r.id" class="btn btn--ghost btn--sm" @click="$emit('filter',r.id)">Правила этой системы ↓</button>
    </details>
  </details>`
};
