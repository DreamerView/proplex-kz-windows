import {computed,ref,nextTick} from 'vue';
import {profileSections} from '../quickFlow.js';

export default {
  name:'QuickProfile',
  props:{rows:Array,value:String,storageKey:String,locked:Boolean},
  emits:['pick'],
  setup(props,{emit}){
    const box=ref(null),origin=ref(null),search=ref(null),query=ref('');
    let saved;
    try {saved=JSON.parse(localStorage.getItem(props.storageKey));}catch{}
    const ids=a=>Array.isArray(a)?a.filter(k=>typeof k==='string'):[];
    const pins=ref(ids(saved?.pins)), recent=ref(ids(saved?.recent));
    const save=()=>{try{localStorage.setItem(props.storageKey,JSON.stringify({pins:pins.value,recent:recent.value}));}catch{}};
    const current=computed(()=>props.rows.find(r=>r.value===props.value));
    const groups=computed(()=>profileSections(props.rows,query.value,pins.value,recent.value,props.value));
    function open(){query.value='';box.value.showModal();nextTick(()=>search.value.focus());}
    function pick(row){
      if(!row || (props.locked && !row.check))return;
      box.value.close();
      emit('pick',row.value);
      nextTick(()=>{
        if(!row.check && props.value===row.value){
          recent.value=[row.value,...recent.value.filter(v=>v!==row.value)].slice(0,5);
          save();
        }
      });
    }
    function pin(value){
      pins.value=pins.value.includes(value)?pins.value.filter(v=>v!==value):[...pins.value,value];
      save();
      nextTick(()=>[...box.value.querySelectorAll('[data-pin]')].find(b=>b.dataset.pin===value)?.focus());
    }
    function move(e,step){
      const items=[search.value,...box.value.querySelectorAll('[data-pick]:not(:disabled)')];
      const i=items.indexOf(e.target);
      if(i>=0){e.preventDefault();items[(i+step+items.length)%items.length].focus();}
    }
    return {box,origin,search,query,pins,current,groups,move,open,pick,pin};
  },
  template:`
    <div class="bar-f bar-f--sys qf-profile">
      <span>Профиль</span>
      <button type="button" ref="origin" aria-haspopup="dialog" :title="current?.label || 'Выбор профиля'" :aria-label="'Профиль · '+(current?.label || 'выбрать')" @click="open">{{current?.short || 'Выбрать профиль'}}</button>
      <teleport to="body">
        <dialog ref="box" aria-label="Выбор профиля" class="qf-catalog" @click.self="box.close()" @keydown.stop @keydown.down="move($event,1)" @keydown.up="move($event,-1)">
          <section>
            <header><strong>Профиль изделия</strong><button type="button" @click="box.close()">Закрыть</button></header>
            <input ref="search" type="search" v-model="query" autocomplete="off" placeholder="Система, производитель, глубина или паз" aria-label="Поиск профиля" @keydown.enter.prevent="pick(groups[0]?.rows[0])">
            <div class="qf-results">
              <p v-if="!groups.length" role="status">Подходящих профилей нет</p>
              <div v-for="g in groups" :key="g.title">
                <h3>{{g.title}}</h3>
                <div class="qf-option" v-for="r in g.rows" :key="r.value">
                  <button type="button" data-pick :disabled="locked && !r.check" :aria-pressed="value===r.value" @click="pick(r)">{{r.label}}</button>
                  <button v-if="!r.check" type="button" :data-pin="r.value" :aria-label="(pins.includes(r.value)?'Открепить ':'Закрепить ')+r.label" :aria-pressed="pins.includes(r.value)" @click="pin(r.value)">{{pins.includes(r.value)?'Открепить':'Закрепить'}}</button>
                </div>
              </div>
            </div>
          </section>
        </dialog>
      </teleport>
    </div>`
};
