import {api} from '../api.js';

export function projectCuts(c){
 const {num:n,width:w,height:h,root:r,quantity:q}=c;
 // В эскизе оси округлены до целых мм. Для №105 использованы равные пролёты,
 // для №132 — симметрия крайних полей. Для №117 и 134 вычет штапика уточнён по карте.
 const a=[],add=(s,l,k)=>a.push([n,s,l,k*q]);
 const bead=(x,y,count=1)=>{for(const l of [x,y])add(n===67?'ZJYF-4507':[74,75,76].includes(n)?'XJ-85K27':'XJ-65K27',l,count*2)};
 if(n===67||n===169){
   const cold=n===67;
   add(cold?'ZJYF-4501':'XJ-75K01',w,1);add(cold?'ZJYF-4501':'XJ-75K01',h,2);
   const sw=w/2-(cold?40:42),sh=h-(cold?37:54);
   for(const l of [sw,sh])add(cold?'ZJYF-4504':'XJ-75K24',l,4);
   add(cold?'ZJYF-4505':'XJ-75K08',sh-(cold?12:27),1);
   if(!cold){add('XJ-75K09',w-78,1);add('XJ-65K10',sw-60,2)}
   bead(sw-(cold?138:151),sh-(cold?168:190),2);
   return a;
 }
 for(const l of [w,h])add('XJ-75K01',l,2);
 function sash(x,y){
   for(const l of [x,y])add('XJ-75K03',Math.round(l),2);
   bead(Math.floor(x-([117,134].includes(n)?132:131)),y-170);
 }
 if(!r.split)sash(w-78,h-78);
 else{
   add([77,105].includes(n)?'XJ-75K02':'XJ-75K02-JQ',h-78,r.sizes.length-1);
   r.sizes.forEach((x,i)=>{
     const block=r.children[i];
     if(n===105)x=w/4;
     if(n===132&&block.split)x=Math.floor((w-r.sizes[1])/2);
     if(!block.split)bead(Math.round(x-44),h-127);
     else{
       const [top,bottom]=block.sizes;
       add('XJ-75K02-JQ',Math.round(x-56),1);
       sash(x-56,top-56);bead((n===132?Math.floor:Math.round)(x-66),bottom-105);
     }
   });
 }
 return a;
}

export default {
  props:['order','editable'],emits:['updated'],
  data:()=>({busy:false,notice:'',err:'',rows:[],only:false,actual:null,trial:null,code:"",sku:"",page:0,diff:true,mode:"cuts"}),
  computed:{
    src(){return this.order.raskonCuts},
    net(){
      const n={};
      for(const [s,,,,ids] of this.src?.bars||[])for(const i of ids)n[s]=(n[s]||0)+this.src.pieces[i][0];
      return n;
    },
    available(){return [...new Set([...Object.keys(this.net),...(this.actual||[]).map(x=>x[1])])].sort()},
    selected(){
      return this.src.bars.filter(([s,,,,ids])=>(!this.sku||this.sku===s)&&(!this.code||ids.some(i=>this.src.pieces[i][3]===+this.code)));
    },
    audit(){
      const rows=new Map();
      const add=(num,s,len,q,field)=>{
        if((this.code&&num!==this.src.map[this.code])||(this.sku&&s!==this.sku))return;
        const k=[num,s,len].join('|');
        if(!rows.has(k))rows.set(k,{num,s,len,a:0,b:0});
        rows.get(k)[field]+=q;
      };
      for(const [s,,,,ids] of this.src.bars)for(const i of ids){
        const [l,,,code]=this.src.pieces[i];add(this.src.map[code],s,l,1,'a');
      }
      for(const [num,s,l,q] of (this.mode==="trial"?this.trial:this.actual)||[])add(num,s,l,q,'b');
      let a=0,b=0,match=0;
      const list=[];
      for(const r of rows.values()){
        a+=r.a;b+=r.b;match+=Math.min(r.a,r.b);
        if(!this.diff||r.a!==r.b)list.push(r);
      }
      list.sort((x,y)=>x.num-y.num||x.s.localeCompare(y.s)||x.len-y.len);
      return {a,b,match,list,all:[...rows.values()]};
    },
    result(){return this.mode!=='bars'&&this.actual?this.audit.list:this.selected}
  },
  watch:{code(){this.page=0},sku(){this.page=0},mode(){this.page=0},diff(){this.page=0}},
  methods:{
    download(){
      const csv=['Контроль №67 (не в цех);Артикул;Длина мм;RasKon шт.;Контроль шт.;Разница',...this.audit.all.map(r=>[r.num,r.s,r.len,r.a,r.b,r.b-r.a].join(';'))].join('\r\n');
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));a.download='RasKon-67-control.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    },
    fmt(n){return n==null?'—':n.toLocaleString('ru-RU',{maximumFractionDigits:3})},
    async refresh(door=''){
      if(!this.editable || this.busy)return;
      this.busy=true;this.notice='';this.err='';this.rows=[];this.actual=null;
      try{
        const {data}=await api.recalcOrder(this.order.id,door);
        this.notice='Проверено '+data.items+' · обновлено '+data.changed.length+' · ошибок '+data.errors.length;
        this.err=data.errors.map(e=>e.name+' — '+e.error).join(' · ');
        this.$emit('updated');
      }catch(e){this.err=e.message}finally{this.busy=false}
    },
    async compare(){
      this.busy=true;this.err='';this.rows=[];this.actual=null;
      try{
        const {data}=await api.purchase([this.order.id]);
        if(data.errors?.length)throw Error('Есть ошибки расчёта. '+data.errors.map(e=>e.message||e.error||String(e)).join(' · '));
        this.trial=data.raskonGeometry?.length===50?data.raskonGeometry.flatMap(projectCuts):null;
        if(!this.trial)this.mode='cuts';
        this.actual=data.raskonCuts?.length?data.raskonCuts:null;
        if(!this.actual)this.notice='Не удалось определить номера чертежей. Проверьте названия позиций.';
        const m=new Map();
        const line=(sku,unit)=>{
          const key=sku+'|'+unit;
          if(!m.has(key))m.set(key,{sku,unit,parts:[],key,notes:new Set()});
          return m.get(key);
        };
        this.order.raskon.forEach(([sku,q,u,label])=>{
          const r=line(sku,u);r.ref=(r.ref||0)+q;
          if(label)r.parts.push(label+' × '+q);
        });
        for(const s of data.suppliers){
          for(const c of s.categories)for(const l of c.lines){
            const thermal=l.sku==='AH-FAC-TERMO' && l.unit==='м';
            const r=line(thermal?'Термомост_32':l.sku||l.name,l.unit);
            if(thermal)r.alias='AH-FAC-TERMO · проверить тип';
            if(l.sku==='XJ-75K08-1.4')r.alias='Сверить с XJ-75K08';
            r.notes.add(l.name+(l.note?' · '+l.note:''));
            r.net=(r.net||0)+Number(l.qty);
            r.qty=(r.qty||0)+Number(l.whips!=null?l.to_order:l.qty);
          }
          for(const g of s.glass){
            const r=line(g.kind==='panel'?g.name:'СП'+g.thickness,'м²');
            r.qty=(r.qty||0)+g.w*g.h*g.qty/1e6;r.net=r.qty;
          }
        }
        this.rows=[...m.values()].map(r=>{
          const delta=r.ref!=null&&r.qty!=null? +(r.qty-r.ref).toFixed(r.unit==='м²'?2:3):null;
          return {...r,delta,note:[...r.notes].join(' · '),status:r.ref==null?'Только у нас':r.qty==null?'Сверить артикул':delta?'Расхождение':r.alias?'Сверить тип':r.parts.length?'Сверить виды':'По количеству'};
        });
      }catch(e){this.err=e.message}finally{this.busy=false}
    }
  },
  template:`
    <section class="card" style="padding:12px;min-width:0">
      <div style="display:flex;align-items:center;flex-wrap:wrap;gap:10px">
        <b>RasKon · 21.12 · 53 строки</b>
        <button class="btn btn--sm" type="button" @click="compare" :disabled="busy">{{busy?'Считаю…':'Сверить расход №67'}}</button>
        <button v-if="editable && order.status==='draft'" class="btn btn--sm btn--ghost" type="button" :disabled="busy" @click="refresh()">Пересчитать и сохранить цены черновика</button>
        <small aria-live="polite">{{notice}}</small>
        <label v-if="rows.length"><input type="checkbox" v-model="only"> Только расхождения и вопросы</label>
      </div>
      <small>Окна и двери · 593 шт. · 3 793,945 м²　 Фасады · 200 шт. · 2 819,395 м²　 Исключён №55 · 13,4 м²</small>
      <details v-if="src" style="margin:10px 0;font-size:13px">
        <summary style="cursor:pointer"><b>Раскрой окон и дверей · {{fmt(src.bars.length)}} хлыста · {{fmt(src.bars.reduce((q,b)=>q+b[4].length,0))}} отрезков</b></summary>
        <div style="padding:9px 0;line-height:1.55">
          <b>Проверить до резки</b> · №74–76 — штапик XJ-85K27. Обычный XJ-75K02 только на вертикалях №77 и 105, остальные импосты XJ-75K02-JQ. №169 — два щёткодержателя XJ-65K10 по 798 мм на изделие. Штульп XJ-75K08 требует сверки с версией 1.4.
          <div v-if="editable&&order.status==='draft'">
            Поправки только для исходных дверей · №67 штульп 2 360 → 2 351 мм · №169 порог 1 672 → 1 722 мм. При смене размеров или ручных вычетах действует обычный расчёт. Сверьте узлы с поставщиком.
            <div><button class="btn btn--sm" type="button" :disabled="busy" @click="refresh('apply')">Применить к двум дверям</button>
            <button class="btn btn--sm btn--ghost" type="button" :disabled="busy" @click="refresh('reset')">Вернуть стандартные вычеты</button></div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0">
          <select v-model="code" aria-label="Чертёж"><option value="">Все чертежи</option><option v-for="(n,k) in src.map" :value="k">№{{n}} · K{{k}}</option></select>
          <select v-model="sku" aria-label="Профиль"><option value="">Все профили</option><option v-for="s in available">{{s}}</option></select>
          <select v-model="mode" v-if="actual" aria-label="Режим"><option value="cuts">Основной расчёт</option><option v-if="trial" value="trial">Настройки №67 · контроль</option><option value="bars">Хлысты RasKon</option></select>
          <label v-if="actual&&mode!=='bars'"><input type="checkbox" v-model="diff"> Только отличия</label>
        </div>
        <small v-if="!actual">Нажмите «Сверить расход №67» для сравнения с программой.</small>
        <div v-if="actual&&mode!=='bars'">
          <div v-if="mode==='trial'" style="background:#4984c511;padding:8px;margin-bottom:6px">
            <b>Контрольный расчёт №67</b> · по размерам заказа и вычетам, подобранным по этой ведомости. Без изменения цен, закупки и заданий в цех.
            <details><summary>Вычеты и исключения, мм</summary>
              Окна · вертикальный импост −78, боковая перемычка и створка −56 от осей. Одиночная створка −78. Штапик створки −131 по ширине и −170 по высоте. Центральное поле −44 / −127, нижнее −66 / −105.
              №105 — равные четверти, №132 — равные крайние поля с округлением вниз. №117 и 134 — вычет 132 вместо 131. Проверить по исходным осям.
              №67 / 169 · ширина створки от половины проёма −40 / −42, высота −37 / −54. Штульп от створки −12 / −27, штапик −138 × 168 / −151 × 190. Для №169 щёткодержатель −60 от ширины створки.
            </details>
            <button type="button" class="btn btn--sm" @click="download">Скачать сравнение CSV</button>
          </div>
          <div v-if="!trial">Состав исходных чертежей изменён. Контрольный вариант недоступен.</div>
          <b>Совпало {{fmt(audit.match)}} из {{fmt(audit.a)}} по чертежу, артикулу и длине</b> · Не хватает {{fmt(audit.a-audit.match)}} · Сверх ведомости {{fmt(audit.b-audit.match)}}
          <br><small>Другой размер или артикул учитывается с обеих сторон. Углы реза смотрите отдельно на хлыстах.</small>
          <div style="overflow:auto;max-height:40vh"><table style="font-variant-numeric:tabular-nums;text-align:right;width:100%">
          <thead><tr><th>Чертёж</th><th>Артикул</th><th>мм</th><th>RasKon, шт.</th><th>{{mode==='trial'?'Контроль':'У нас'}}, шт.</th><th>Разница</th></tr></thead>
          <tbody><tr v-for="r in result.slice(page*20,page*20+20)"><td>№{{r.num}}</td><td>{{r.s}}</td><td>{{fmt(r.len)}}</td><td>{{r.a}}</td><td>{{r.b}}</td><td>{{r.b>r.a?'+':''}}{{r.b-r.a}}</td></tr></tbody></table></div>
        </div>
        <div v-else style="overflow:auto;max-height:40vh">
          <div v-for="b in result.slice(page*20,page*20+20)" style="padding:6px;border-bottom:1px solid #98aabd60">
            <b>{{b[0]}} · {{b[2]}} мм</b> · стр. {{b[1]}} PDF · остаток {{b[3]}} мм
            <div style="display:flex;gap:4px;flex-wrap:wrap"><span v-for="p in b[4].map(i=>src.pieces[i])" style="background:#5099c521;border-radius:4px;padding:4px" :style="{opacity:code&&p[3]!==+code?0.55:1}">K{{p[3]}}.{{p[4]}} {{p[5]}} · {{p[1]}}° / <b>{{p[0]}}</b> / {{p[2]}}°</span></div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
          <button type="button" class="btn btn--sm" :disabled="!page" @click="page--">Назад</button>
          {{result.length?page*20+1:0}}–{{Math.min(result.length,page*20+20)}} из {{fmt(result.length)}}
          <button type="button" class="btn btn--sm" :disabled="page*20+20>=result.length" @click="page++">Далее</button>
        </div>
      </details>
      <p v-if="err" role="alert">{{err}}</p>
      <template v-if="rows.length">
        <small>Профиль по целым хлыстам, стекло по толщине, остальные позиции по расходу. Разница = наш расчёт минус RasKon. Повторные артикулы объединены. Разные коды требуют сверки.</small>
        <div style="overflow:auto;max-height:48vh">
          <table style="width:100%;font-size:13px;font-variant-numeric:tabular-nums;text-align:right">
            <thead style="position:sticky;top:0;background:var(--c-surface-2)"><tr><th style="text-align:left">Артикул</th><th>Ед.</th><th>RasKon</th><th>Детали PDF, м</th><th>Детали / расход</th><th>У нас</th><th>Разница</th><th>Итог</th></tr></thead>
            <tbody><tr v-for="r in rows.filter(x=>!only||x.delta!==0||x.parts.length||x.alias)" :key="r.key">
              <td style="text-align:left;padding:5px 0" :title="r.note"><b>{{r.sku}}</b><small style="display:block">{{r.alias}}</small><small v-if="r.parts.length" style="display:block">{{r.parts.join(' · ')}}</small></td>
              <td>{{r.unit}}</td><td>{{fmt(r.ref)}}</td><td>{{net[r.sku]?fmt(net[r.sku]/1000):"—"}}</td><td>{{fmt(r.net)}}</td><td>{{fmt(r.qty)}}</td>
              <td><b>{{r.delta>0?'+':''}}{{fmt(r.delta)}}</b></td><td :style="{color:r.status==='По количеству'?'var(--c-primary)':'var(--c-warn)'}">{{r.status}}</td>
            </tr></tbody>
          </table>
        </div>
      </template>
    </section>`
};
