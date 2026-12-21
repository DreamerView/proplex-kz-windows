import {api} from '../api.js';

export default {
  props:['order','editable'],emits:['updated'],
  data:()=>({busy:false,notice:'',err:'',rows:[],only:false}),
  methods:{
    fmt(n){return n==null?'—':n.toLocaleString('ru-RU',{maximumFractionDigits:3})},
    async refresh(){
      if(!this.editable || this.busy)return;
      this.busy=true;this.notice='';this.err='';this.rows=[];
      try{
        const {data}=await api.recalcOrder(this.order.id);
        this.notice='Проверено '+data.items+' · обновлено '+data.changed.length+' · ошибок '+data.errors.length;
        this.err=data.errors.map(e=>e.name+' — '+e.error).join(' · ');
        this.$emit('updated');
      }catch(e){this.err=e.message}finally{this.busy=false}
    },
    async compare(){
      this.busy=true;this.err='';this.rows=[];
      try{
        const {data}=await api.purchase([this.order.id]);
        if(data.errors?.length)throw Error('Есть ошибки расчёта. '+data.errors.map(e=>e.message||e.error||String(e)).join(' · '));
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
        <button v-if="editable && order.status==='draft'" class="btn btn--sm btn--ghost" type="button" :disabled="busy" @click="refresh">Пересчитать и сохранить цены черновика</button>
        <small aria-live="polite">{{notice}}</small>
        <label v-if="rows.length"><input type="checkbox" v-model="only"> Только расхождения и вопросы</label>
      </div>
      <small>Окна и двери · 593 шт. · 3 793,945 м²　 Фасады · 200 шт. · 2 819,395 м²　 Исключён №55 · 13,4 м²</small>
      <p v-if="err" role="alert">{{err}}</p>
      <template v-if="rows.length">
        <small>Профиль по целым хлыстам, стекло по толщине, остальные позиции по расходу. Разница = наш расчёт минус RasKon. Повторные артикулы объединены. Разные коды требуют сверки.</small>
        <div style="overflow:auto;max-height:48vh">
          <table style="width:100%;font-size:13px;font-variant-numeric:tabular-nums;text-align:right">
            <thead style="position:sticky;top:0;background:var(--c-surface-2)"><tr><th style="text-align:left">Артикул</th><th>Ед.</th><th>RasKon</th><th>Детали / расход</th><th>У нас</th><th>Разница</th><th>Итог</th></tr></thead>
            <tbody><tr v-for="r in rows.filter(x=>!only||x.delta!==0||x.parts.length||x.alias)" :key="r.key">
              <td style="text-align:left;padding:5px 0" :title="r.note"><b>{{r.sku}}</b><small style="display:block">{{r.alias}}</small><small v-if="r.parts.length" style="display:block">{{r.parts.join(' · ')}}</small></td>
              <td>{{r.unit}}</td><td>{{fmt(r.ref)}}</td><td>{{fmt(r.net)}}</td><td>{{fmt(r.qty)}}</td>
              <td><b>{{r.delta>0?'+':''}}{{fmt(r.delta)}}</b></td><td :style="{color:r.status==='По количеству'?'var(--c-primary)':'var(--c-warn)'}">{{r.status}}</td>
            </tr></tbody>
          </table>
        </div>
      </template>
    </section>`
};
