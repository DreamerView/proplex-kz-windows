import {ref,computed,watch,onMounted} from 'vue';
import {TEMPLATES,newConstruction,mirrorConstruction} from '../construction.js';
import {ALU_TEMPLATES} from '../aluTemplates.js';
import {sizedTpl} from '../pvcTemplates.js';
import {doroFit,doroTemplate} from './DoroCheck.js';
import {scanSheet} from '../readSketch.js';
import TplIcon from './TplIcon.js';

export default {
  components:{TplIcon},
  props:['catalog','current','adding'],
  emits:['close','create'],
  template: `
  <teleport to="body">
    <dialog ref="dlg" class="qc-dialog sketch-import" aria-label="Изделие по эскизу" @close="$emit('close')" @keydown.stop>
      <div class="qc-dialog__inner">
        <div class="qc-title"><b>Изделие по эскизу</b><button type="button" aria-label="Закрыть" @click="dlg.close()">✕</button></div>
        <label class="sketch-file">{{ ready ? 'Заменить фото' : 'Выбрать фото или снять эскиз' }}
          <input type="file" accept="image/*" @change="load" :disabled="reading">
        </label>
        <small class="muted">Фото обрабатывается на устройстве. В расчёт попадут параметры и ваши замечания.</small>
        <span v-if="reading" role="status">Ищу размеры…</span>
        <span v-if="err" role="alert">{{ err }}</span>
        <div v-show="ready" class="sketch-grid">
          <div>
            <canvas ref="canvas" aria-label="Фото замера"></canvas>
            <div class="sketch-picks">
              <button v-for="(v,i) in picks" :key="i" type="button" class="btn btn--sm btn--ghost" @click="assign(v.value)">{{ v.value }}</button>
            </div>
            <small>{{ picks.length ? 'Нажмите на поле ширины или высоты, затем выберите число. Проверьте его по фото.' : 'Размеры не удалось прочитать. Введите их с эскиза.' }}</small>
          </div>
          <form @submit.prevent="submit" @input="checked=false">
            <div class="sketch-three">
              <label>Ширина, мм<input required type="number" inputmode="numeric" :min="min" max="6000" v-model.number="w" @focus="axis='w'"></label>
              <label>Высота, мм<input required type="number" inputmode="numeric" :min="min" max="6000" v-model.number="h" @focus="axis='h'"></label>
              <label>Шт.<input required type="number" inputmode="numeric" min="1" max="1000" v-model.number="qty"></label>
            </div>
            <div class="sketch-two">
              <label>Что измерили?<select required v-model="mode"><option value="">Уточните</option><option value="product">Изделие</option><option value="opening">Проём</option></select></label>
              <label>Что создаём?<select required v-model="kind"><option value="">Выберите</option><option value="window">Окно</option><option value="door">Дверь</option></select></label>
            </div>
            <label>Материал<select v-model="mat"><option value="pvc">ПВХ</option><option value="alu">Алюминий</option></select></label>
            <template v-if="kind">
              <label>Схема открывания<select required v-model="tid"><option value="">Выберите по рисунку</option><option v-for="t in templates" :key="t.id" :value="t.id">{{ t.name }}</option></select></label>
              <div class="sketch-scheme" v-if="tpl">
                <tpl-icon :style="{transform:mirror?'scaleX(-1)':''}" :tpl="tpl" :catalog="catalog"/>
                <label><input type="checkbox" v-model="mirror"> Зеркально</label>
                <label v-if="kind==='door'">Открывание<select v-model="dir" required><option value="">Уточните</option><option value="out">Наружу</option><option value="in">Внутрь</option></select></label>
              </div>
              <label>Профиль<select required v-model="sid"><option value="">Выберите систему</option><option v-for="s in systems" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
              <label>Стеклопакет<select required v-model="gid"><option value="">{{ glazing.length?'Выберите заполнение':'Нет подходящего заполнения' }}</option><option v-for="g in glazing" :key="g.id" :value="g.id">{{ g.thickness }} мм · {{ g.name }}</option></select></label>
              <label>Замечания<textarea rows="2" maxlength="500" placeholder="Например, ручка на высоте 950 мм" v-model.trim="notes"></textarea></label>
              <small>Замечания сохраняются текстом. Проверьте деления, фурнитуру и комплектацию в конструкторе.</small>
              <label class="sketch-ok"><input required type="checkbox" v-model="checked"> Сверил размеры и схему с эскизом</label>
              <button class="btn" type="submit" :disabled="!checked || adding">Добавить изделие в расчёт</button>
            </template>
          </form>
        </div>
      </div>
    </dialog>
  </teleport>`,
  setup(props,{emit}){
    const dlg=ref(),canvas=ref(),ready=ref(false),reading=ref(false),err=ref(''),picks=ref([]),axis=ref('w');
    const w=ref(''),h=ref(''),qty=ref(1),kind=ref(''),mode=ref(''),dir=ref(''),mirror=ref(false),tid=ref(''),sid=ref(''),gid=ref(''),notes=ref(''),checked=ref(false);
    const mat=ref(props.catalog.systems.find(s=>+s.id===+props.current.system_id)?.material==='alu'?'alu':'pvc');
    const min=computed(()=>mode.value==='opening'?400:300);
    const templates=computed(()=>mat.value==='alu'?ALU_TEMPLATES.filter(t=>t.group===kind.value):TEMPLATES.filter(t=>t.group===(kind.value==='door'?'Двери':'Окна')));
    const tpl=computed(()=>templates.value.find(t=>t.id===tid.value));
    const systems=computed(()=>props.catalog.systems.filter(s=>{
      if((s.material==='alu')!==(mat.value==='alu')||s.kind==='facade'||(s.kind==='door')!==(kind.value==='door')||/раздвиж/i.test(s.name))return false;
      if(kind.value==='door'&&dir.value&&doroFit(s.code,0))return doroTemplate(props.catalog.systems,s,'door',{sash:'door_'+dir.value+'_r'})?.id===s.id;
      return true;
    }));
    const glazing=computed(()=>{
      const s=systems.value.find(s=>s.id===sid.value);if(!s)return [];
      const spans=doroFit(s.code,0)?.spans??s.glass_spans;
      return props.catalog.glass.filter(g=>g.kind!=='panel'&&+g.active!==0&&(spans?.length?spans.some(([a,b])=>+g.thickness>=a&&+g.thickness<=b):+g.thickness>=(+s.glass_min||0)&&+g.thickness<=(+s.glass_max||Infinity)));
    });
    watch([mat,kind],()=>{tid.value='';dir.value='';mirror.value=false;});
    watch(systems,l=>{sid.value=l.find(s=>+s.id===+props.current.system_id)?.id??(l.length===1?l[0].id:'');});
    watch(glazing,l=>{gid.value=l.find(g=>+g.id===+props.current.glass_id)?.id??(l.length===1?l[0].id:'');});
    onMounted(()=>dlg.value.showModal());
    function assign(v){if(axis.value==='w'){w.value=v;axis.value='h';}else{h.value=v;axis.value='w';}checked.value=false;}
    async function load(e){
      const file=e.target.files?.[0];if(!file)return;
      e.target.value='';ready.value=false;reading.value=true;err.value='';checked.value=false;
      w.value=h.value=mode.value=kind.value=notes.value=tid.value='';qty.value=1;axis.value='w';
      const url=URL.createObjectURL(file);
      try{
        const img=new Image();img.src=url;await img.decode();
        if(!canvas.value)return;
        const scale=Math.min(1,1600/Math.max(img.width,img.height)),c=canvas.value;
        c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
        const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
        picks.value=scanSheet(ctx.getImageData(0,0,c.width,c.height));
        const horizontal=picks.value.filter(v=>!v.side),vertical=picks.value.filter(v=>v.side);
        if(horizontal.length===1)w.value=horizontal[0].value;
        if(vertical.length===1)h.value=vertical[0].value;
        axis.value=w.value&&!h.value?'h':'w';ready.value=true;
      }catch{err.value='Не удалось прочитать фото. Попробуйте JPG или PNG.';}
      finally{reading.value=false;URL.revokeObjectURL(url);}
    }
    function submit(){
      if(!ready.value||!tpl.value||!checked.value||!systems.value.some(s=>s.id===sid.value)||!glazing.value.some(g=>g.id===gid.value))return;
      const con=newConstruction(props.catalog,sizedTpl(tpl.value,w.value,h.value));
      const orient=n=>{if(/^door_(in|out)_/.test(n.sash))n.sash=n.sash.replace(/^door_(in|out)_/,'door_'+dir.value+'_');n.children?.forEach(orient);};
      if(kind.value==='door')orient(con.root);
      if(mirror.value)mirrorConstruction(con);
      Object.assign(con,{system_id:sid.value,glass_id:gid.value,quantity:qty.value,size_mode:mode.value,opening:mode.value==='opening'?{w:w.value,h:h.value}:null,sketch_note:notes.value});
      emit('create',{c:con,name:(kind.value==='door'?'Дверь':'Окно')+' по эскизу · '+w.value+'×'+h.value+(mode.value==='opening'?' (проём)':'')});
    }
    return {dlg,canvas,ready,reading,err,picks,load,assign,axis,w,h,min,qty,kind,mode,mat,dir,templates,tid,tpl,mirror,systems,sid,glazing,gid,notes,checked,submit};
  }
};
