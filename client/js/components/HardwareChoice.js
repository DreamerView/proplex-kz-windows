import { computed, nextTick, ref } from 'vue';
import { choiceKey, selectedKeys, choiceSummary, pickable, filterChoices } from '../hardwareChoice.js';

export default {
  name:'HardwareChoice',
  props:{label:{type:String,required:true},options:{type:Array,default:()=>[]},modelValue:{default:''},multiple:Boolean,mixed:Boolean,disabled:Boolean,list:Boolean},
  emits:['pick'],
  setup(props,{emit}){
    const dialog=ref(null),button=ref(null),query=ref(''),search=ref(null),position=ref({});
    const keys=computed(()=>selectedKeys(props.modelValue,props.multiple));
    const on=value=>!props.mixed&&keys.value.includes(choiceKey(value));
    const current=computed(()=>!props.mixed&&keys.value.length===1?props.options.find(x=>choiceKey(x.value)===keys.value[0]):null);
    const summary=computed(()=>choiceSummary(props.options.map(o=>o.sku?{...o,label:o.label+' · '+o.sku}:o),props.modelValue,props.multiple,props.mixed));
    const visible=computed(()=>filterChoices(props.options,query.value));
    async function open(){
      if(props.disabled||dialog.value?.open)return;
      query.value='';
      if(button.value){
        const r=button.value.getBoundingClientRect(), w=Math.min(510,window.innerWidth-24);
        const below=window.innerHeight-r.bottom-12, above=r.top-12;
        const max=Math.max(100,Math.min(440,Math.max(below,above)));
        position.value={left:Math.max(12,Math.min(r.right-w,window.innerWidth-w-12))+'px',width:w+'px',maxHeight:max+'px',
          ...(below>=above?{top:(r.bottom+4)+'px',bottom:'auto'}:{bottom:(window.innerHeight-r.top+4)+'px',top:'auto'})};
      }
      dialog.value?.showModal();await nextTick();
      if(props.options.length>6)search.value?.focus();
    }
    function close(){if(dialog.value?.open)dialog.value.close();}
    function pick(value){
      if(props.disabled||!pickable(props.options,value))return;
      emit('pick',value);
      if(!props.multiple)close();
    }
    function closed(){query.value='';button.value?.focus();}
    return {dialog,button,query,search,position,current,summary,visible,on,open,close,pick,closed,choiceKey};
  },
  template:`
    <div class="hw-choice">
      <span class="hw-choice__label">{{label}}</span>
      <button ref="button" type="button" class="hw-choice__value" :disabled="disabled" :aria-label="label+': '+summary" aria-haspopup="dialog" :title="summary" @click="open">
        <span>{{summary}}</span><span class="hw-choice__arrow" aria-hidden="true">›</span>
      </button>
      <teleport to="body">
        <dialog ref="dialog" class="hw-choice-dialog hw-choice-dialog--list" :style="position" :aria-label="label" @close="closed" @keydown.stop @click.self="close">
          <div class="hw-choice-dialog__sheet">
            <header><b>{{label}}</b><button type="button" class="icon-btn" aria-label="Закрыть" @click="close">✕</button></header>
            <p v-if="multiple" class="hw-choice-dialog__hint">Можно выбрать несколько вариантов.</p>
            <input v-if="options.length>6" ref="search" class="hw-choice-dialog__search" v-model="query" type="search" placeholder="Поиск по названию или артикулу" aria-label="Поиск вариантов">
            <div class="hw-choice-dialog__rows">
              <div class="hw-choice-rowhead"><span>Наименование / параметры</span><span>Артикул</span></div>
              <button v-for="item in visible" :key="choiceKey(item.value)" type="button" class="hw-choice-row" :class="{'is-selected':on(item.value)}" :aria-pressed="on(item.value)" :disabled="disabled||item.disabled" :title="item.reason||item.detail||item.label" @click="pick(item.value)">
                <span><b>{{on(item.value)?'✓ ':''}}{{item.label}}</b><small v-if="item.detail">{{item.detail}}</small><small v-if="item.reason" class="hw-choice-tile__reason">{{item.reason}}</small><small v-if="item.price">{{item.price}}</small></span>
                <span class="hw-choice-row__sku">{{item.sku || item.skuHint || '—'}}</span>
              </button>
              <p v-if="!visible.length" class="hw-choice-dialog__hint">Варианты не найдены.</p>
            </div>
            <footer v-if="multiple"><button type="button" class="btn btn--sm" @click="close">Готово</button></footer>
          </div>
        </dialog>
      </teleport>
    </div>`
};
