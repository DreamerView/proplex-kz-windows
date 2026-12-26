import { computed, ref, watch } from 'vue';
import { CART_TYPES, cartConfig } from '../productionCarts.js';

export default {
  name:'JobCarts',
  props:{job:{type:Object,required:true},plan:{type:Object,required:true},errors:{type:Array,default:()=>[]},canEdit:Boolean,busy:Boolean},
  emits:['save','labels'],
  setup(props,{emit}){
    const type=ref('profile'), cart=ref(1), query=ref(''), focus=ref(''), configOpen=ref(false);
    const draft=ref(cartConfig(props.job.cart_cells));
    const current=computed(()=>props.plan.types[type.value]);
    const allSlots=computed(()=>current.value.slots.filter(s=>s.cart===cart.value));
    const norm=s=>String(s??'').toLocaleLowerCase('ru').trim();
    const match=(s,q)=>!q||norm([s.address,s.mark,s.product,s.client,s.group,...s.parts.map(b=>[b.sku,b.name,b.label,b.len].join(' '))].join(' ')).includes(q);
    const visible=computed(()=>allSlots.value.filter(s=>match(s,norm(query.value))));
    const found=computed(()=>query.value.trim()?current.value.slots.filter(s=>match(s,norm(query.value))).length:0);
    const byCell=computed(()=>new Map(allSlots.value.map(s=>[s.cell,s])));
    const grid=computed(()=>Array.from({length:current.value.capacity},(_,i)=>byCell.value.get(i+1)||{cell:i+1,cart:cart.value,address:current.value.prefix+String(cart.value).padStart(2,'0')+'-'+String(i+1).padStart(2,'0'),empty:true}));
    const valid=computed(()=>CART_TYPES.every(t=>Number.isInteger(draft.value[t.key])&&draft.value[t.key]>=1&&draft.value[t.key]<=80));
    const dirty=computed(()=>CART_TYPES.some(t=>draft.value[t.key]!==cartConfig(props.job.cart_cells)[t.key]));
    watch(()=>props.job.cart_cells,()=>{draft.value=cartConfig(props.job.cart_cells);configOpen.value=false;},{deep:true});
    watch(()=>current.value.carts,n=>{if(cart.value>Math.max(1,n))cart.value=Math.max(1,n);});
    function setType(k){type.value=k;cart.value=1;focus.value='';query.value='';}
    function selectCart(){focus.value='';}
    function search(){focus.value='';const q=norm(query.value);if(q&&!visible.value.length){const first=current.value.slots.find(s=>match(s,q));if(first){cart.value=first.cart;focus.value='';}}}
    function save(){if(!props.canEdit||props.busy||!valid.value||!dirty.value)return;
      if(!window.confirm('Изменение числа ячеек изменит адреса заготовок. Сохранить новую карту? Старые карты и этикетки необходимо перепечатать до продолжения раскладки.'))return;
      emit('save',{...draft.value});
    }
    function openSettings(){draft.value=cartConfig(props.job.cart_cells);configOpen.value=!configOpen.value;}
    function angle(a){return a==null||a===''?'—':String(a).split('/').map(x=>/^[0-9.]+$/.test(x)?x+'°':x).join('/');}
    return {type,cart,query,focus,configOpen,draft,current,grid,allSlots,visible,found,valid,dirty,CART_TYPES,setType,selectCart,search,save,openSettings,angle};
  },
  template:`
    <section class="prod-cart">
      <div class="prod-cart-warning" v-if="errors.length" role="alert">Карта неполная: {{errors.length}} ошибок расчёта. Не начинайте сортировку до исправления. <router-link :to="{path:'/jobs/'+job.id,query:{step:'blank'}}">Открыть бланк</router-link></div>
      <div class="prod-cart-head no-print">
        <div class="prod-cart-seg" role="group" aria-label="Материал тележки">
          <button v-for="t in CART_TYPES" :key="t.key" type="button" :class="{'is-current':type===t.key}" :aria-pressed="type===t.key" @click="setType(t.key)">{{t.name}} <small>{{plan.types[t.key].carts}}</small></button>
        </div>
        <span class="prod-cart-stats">{{current.slots.length}} яч. · {{current.pieces}} отр.</span>
        <div class="prod-cart-actions">
          <button class="btn btn--ghost btn--sm" type="button" @click="$emit('labels',current.prefix+String(cart).padStart(2,'0'))" :disabled="!current.slots.length" title="Печать этикеток с адресами ячеек">Этикетки ↗</button>
          <button class="btn btn--ghost btn--sm" type="button" v-if="canEdit" :aria-expanded="configOpen" @click="openSettings">⚙ Ячейки</button>
        </div>
      </div>
      <div class="prod-cart-config no-print" v-if="configOpen && canEdit">
        <span>Ячеек в одной тележке:</span>
        <label v-for="t in CART_TYPES" :key="t.key">{{t.name}} <input type="number" v-model.number="draft[t.key]" min="1" max="80" step="1" :disabled="busy"></label>
        <button class="btn btn--sm" type="button" :disabled="!valid||!dirty||busy" @click="save">{{busy?'Сохранение…':'Сохранить'}}</button>
        <button class="btn btn--ghost btn--sm" type="button" @click="configOpen=false">Отмена</button>
      </div>
      <div class="prod-cart-guide no-print">Адрес действует в задании {{job.number}}. Одна ячейка — до 4 отрезков одного экземпляра; физическую тележку обозначьте номером задания и кодом. Это план размещения, не учёт фактического наличия.</div>
      <p v-if="!current.slots.length" class="prod-cart-empty">Нет заготовок этого материала.</p>
      <template v-else>
        <div class="prod-cart-tools no-print">
          <label>Тележка <select v-model.number="cart" @change="selectCart" aria-label="Тележка"><option v-for="n in current.carts" :key="n" :value="n">{{current.prefix+String(n).padStart(2,'0')}} · {{n}} из {{current.carts}}</option></select></label>
          <span>{{allSlots.length}} / {{current.capacity}} ячеек</span>
          <input type="search" v-model.trim="query" @input="search" placeholder="Ячейка, изделие, артикул, размер" aria-label="Поиск заготовок">
          <small v-if="query">Найдено: {{found}} в разделе / {{visible.length}} в тележке</small>
          <button type="button" class="desk-clear" v-if="query" @click="query='';focus=''" aria-label="Сбросить поиск">×</button>
        </div>
        <div class="prod-cart-grid no-print" aria-label="Схема ячеек">
          <button type="button" v-for="s in grid" :key="s.address" :disabled="s.empty||!visible.includes(s)" :class="{'is-empty':s.empty,'is-selected':focus===s.address}" @click="focus=focus===s.address?'':s.address" :title="s.empty?'Свободная по плану':s.mark+' · '+s.group">
            <b>{{s.address}}</b><span v-if="!s.empty">{{s.mark}}</span><small v-if="!s.empty">{{s.parts.length}} шт. · {{s.group}}</small><small v-else>—</small>
          </button>
        </div>
        <div class="prod-cart-printtitle">Задание {{job.number}} · {{current.name}} · тележка {{current.prefix+String(cart).padStart(2,'0')}} · {{allSlots.length}} / {{current.capacity}} ячеек</div>
        <div class="prod-cart-scroll">
          <table class="prod-cart-table">
            <thead><tr><th>Ячейка</th><th>Изделие</th><th>Группа</th><th>Артикул / отрезок</th><th>Длина, мм</th><th>Рез</th><th>Кол-во</th></tr></thead>
            <tbody>
              <template v-for="s in allSlots" :key="s.address">
                <tr v-for="(b,i) in s.parts" :key="b.index" :class="{'prod-cart-newslot':i===0,'prod-cart-highlight':focus===s.address,'prod-cart-filtered':!visible.includes(s)||(focus&&focus!==s.address)}">
                  <td v-if="i===0" :rowspan="s.parts.length"><b>{{s.address}}</b></td>
                  <td v-if="i===0" :rowspan="s.parts.length"><b>{{s.mark}}</b><small>{{s.product}}</small></td>
                  <td v-if="i===0" :rowspan="s.parts.length">{{s.group}}</td>
                  <td><b>{{b.sku}}</b><small>{{b.label}}</small></td><td><b>{{b.len}}</b></td><td>{{angle(b.angle)}}</td><td>1</td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <p v-if="!visible.length" class="prod-cart-empty no-print">В этой тележке нет совпадений.</p>
      </template>
    </section>`,
};
