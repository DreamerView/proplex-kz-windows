import MaterialPhoto from './MaterialPhoto.js';
import {materialPhoto} from '../materialPhoto.js';
import {ref,computed,onMounted,watch} from 'vue';
import {compactQty,priceSum} from '../materialList.js';

const modes={
  alu:['Алюминиевый профиль','Остальные материалы'],
  profile:['Профиль и металл','Фурнитура и расходники'],
  material:['Алюминий','ПВХ'],
  all:['Все материалы']
};
const amount=n=>compactQty(n)+' ₸';
const group=(r,m)=>m==='all'?0:m==='profile'?+!r.profile:m==='material'?+!r.alu:+!(r.alu&&r.profile);
const invalid=r=>!(+r.qty>0)||!Number.isFinite(+r.qty)||+r.qty>1e8||r.price<0||!Number.isFinite(+r.price)||r.price>1e10||
  (r.step>0&&Math.abs(r.qty/r.step-Math.round(r.qty/r.step))>1e-6);
const names=['Артикул','Материал','Заказ','Ед.'];
export default {
  components:{MaterialPhoto}, props:['photos','list','canCost','label','missing','changed'], emits:['close'],
  template: `
    <teleport to="body">
      <dialog ref="dlg" class="qc-dialog material-order" aria-label="Заказ материалов" @close="$emit('close')" @keydown.stop>
        <div class="mo-header">
          <div class="qc-title"><b>Заказ материалов</b><button type="button" @click="dlg.close()" aria-label="Закрыть список">✕</button></div>
          <div class="mo-tools">
            <select v-model="mode" aria-label="Как разделить накладные" @change="resetGroups">
              <option value="alu">Алюминиевый профиль отдельно</option>
              <option value="profile">Профиль и металл отдельно</option>
              <option value="material">Алюминий и ПВХ отдельно</option>
              <option value="all">Одним списком</option>
            </select>
            <label><input type="checkbox" v-model="pics"> Фото и схемы</label>
            <label v-if="canCost"><input type="checkbox" v-model="prices"> Показать цены и суммы</label>
            <button type="button" class="link-btn" @click="restore">Сбросить правки</button>
          </div>
          <small>{{ label }} · Без вычета склада. Стеклопакеты, панели и услуги заказываются отдельно.</small>
          <small>⇄ переносит строку в другую накладную. Правки количества и цен действуют до закрытия списка.</small>
          <p v-if="issue" role="alert">{{ issue }}</p>
          <p v-else-if="!rows.length" role="status">Нет материалов для заказа.</p>
        </div>
        <section v-for="(doc,i) in docs" v-show="doc.lines.length" :key="i" class="mo-page">
          <div class="mo-heading">
            <b>{{ doc.title }} · {{ doc.on.length }}</b>
            <strong v-if="showPrices">{{ sumText(doc) }}</strong>
            <button class="btn btn--sm btn--ghost" type="button" :disabled="!doc.on.length||!!issue||doc.bad" @click="copy([doc])">Копировать</button>
            <button class="btn btn--sm btn--ghost" type="button" :disabled="!doc.on.length||!!issue||doc.bad" @click="printDocs([doc])">Печать</button>
          </div>
          <div class="mo-scroll">
            <table class="mo-table" :class="{'mo-pics':pics}">
              <colgroup>
                <col class="mo-select-col"><col v-if="pics" class="mo-photo-col"><col class="mo-sku-col"><col class="mo-name-col">
                <col class="mo-count-col"><col class="mo-unit-col"><template v-if="showPrices"><col class="mo-price-col"><col class="mo-sum-col"></template>
                <col v-if="mode!=='all'" class="mo-action-col">
              </colgroup>
              <thead><tr><th>✓</th><th v-if="pics">Фото</th><th class="mo-code">Артикул</th><th class="mo-desc">Материал</th><th class="mo-num mo-qty">Заказ</th><th>Ед.</th>
                <template v-if="showPrices"><th class="mo-num">Цена, ₸</th><th class="mo-num">Сумма, ₸</th></template><th v-if="mode!=='all'">⇄</th></tr></thead>
              <tbody>
                <tr v-for="r in doc.lines" :key="r.index" :class="{'mo-off':!r.on}">
                  <td><input type="checkbox" v-model="r.on" :aria-label="'Включить '+r.name"></td>
                  <td v-if="pics" class="part-cell"><material-photo :sku="r.sku" :name="r.name" :photos="photos"/></td>
                  <td class="mo-code">{{r.sku||'—'}}<span>{{r.name}}</span>
                    <small v-if="r.on&&invalid(r)" role="alert">Проверьте цену и количество{{r.step?' · кратно '+compactQty(r.step)+' '+r.unit:''}}</small></td><td class="mo-desc">{{r.name}}
                    <small v-if="r.on&&invalid(r)" role="alert">Проверьте цену и количество{{r.step?' · кратно '+compactQty(r.step)+' '+r.unit:''}}</small>
                  </td>
                  <td class="mo-num mo-qty"><input type="number" min="0" :step="r.step||0.001" v-model.number="r.qty" :disabled="!r.on" inputmode="decimal" :aria-label="'Количество '+r.name"></td>
                  <td>{{r.unit}}</td>
                  <template v-if="showPrices">
                    <td class="mo-num"><input type="number" min="0" step="0.01" inputmode="decimal" v-model.number="r.price" :aria-label="'Цена '+r.name" :disabled="!r.on"></td>
                    <td class="mo-num">{{!r.on||invalid(r)?'—':r.price>0?compactQty(priceSum(r.qty,r.price)):r.reason||'Нет цены'}}</td>
                  </template>
                  <td v-if="mode!=='all'"><button type="button" class="mo-move" @click="r.doc=1-i" :aria-label="'Перенести в другую накладную '+r.name" title="Перенести в другую накладную">⇄</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <div class="mo-footer">
          <strong v-if="showPrices && selected.length">{{ total }}</strong>
          <button type="button" class="btn btn--sm btn--ghost" @click="copy(selected)" :disabled="disabled">Копировать всё</button>
          <button type="button" class="btn btn--sm" :disabled="disabled||saving" @click="excel">{{saving?'Готовлю…':'Excel'}}</button>
          <button type="button" class="btn btn--sm" @click="printDocs(selected)" :disabled="disabled">Печать / PDF</button>
          <small role="status" v-if="msg">{{ msg }}</small>
          <textarea v-if="fallback" readonly :value="fallback" @focus="$event.target.select()" aria-label="Список для копирования"></textarea>
        </div>
      </dialog>
    </teleport>`,
  setup(props){
    const dlg=ref(),rows=ref([]),prices=ref(false),showPrices=computed(()=>prices.value&&props.canCost);
    const original=props.list.rows.map(r=>({...r,price:props.canCost?r.price:0}));
    const pics=ref(true),saving=ref(false);
    const photo=r=>props.photos.get(r.sku)||materialPhoto(r.sku,false,r.name).src;
    async function excel(){
      if(disabled.value||saving.value)return;
      saving.value=true;msg.value='';
      try{
        const priced=showPrices.value,withPics=pics.value;
        const sheets=selected.value.map(d=>({title:d.title,lines:d.on.map(r=>({
          sku:r.sku,name:r.name,qty:+r.qty,unit:r.unit,src:withPics?photo(r):'',
          ...(priced?{price:+r.price,sum:priceSum(r.qty,r.price)}:{})
        }))}));
        const {workbook}=await import('../materialExcel.js');
        const {file,missing}=await workbook(sheets,day+' · '+props.label,priced,withPics);
        if(disabled.value||!dlg.value?.open||priced!==showPrices.value)return;
        const url=URL.createObjectURL(file),a=document.createElement('a');
        a.href=url;a.download='Материалы-'+day+'.xlsx';a.click();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
        msg.value=missing?'Excel готов. Не загрузилось изображений — '+missing:'Excel готов';
      }catch{msg.value='Не удалось создать Excel. Попробуйте отключить фото.';}
      finally{saving.value=false;}
    }
    watch(showPrices,()=>{fallback.value=msg.value=""});
    const mode=ref('material');
    const msg=ref(''),fallback=ref('');
    function resetGroups(){rows.value.forEach(r=>r.doc=group(r,mode.value));}
    function restore(){rows.value=original.map((r,index)=>({...r,index,on:true,doc:group(r,mode.value)}));msg.value=fallback.value='';}
    restore();
    onMounted(()=>dlg.value.showModal());
    const issue=computed(()=>props.changed?'Расчёт обновляется. Откройте список заново.':props.missing?'Не все изделия рассчитаны. Сначала откройте их в конструкторе.':props.list.blocked.length?'Детали длиннее хлыста. Проверьте раскрой — '+props.list.blocked.join(', '):'');
    const docs=computed(()=>modes[mode.value].map((title,i)=>{
      const lines=rows.value.filter(r=>r.doc===i),on=lines.filter(r=>r.on);
      return {title,lines,on,bad:on.some(invalid)};
    }));
    const selected=computed(()=>docs.value.filter(d=>d.on.length));
    const disabled=computed(()=>!!issue.value||!selected.value.length||selected.value.some(d=>d.bad));
    const sumText=doc=>doc.bad?'Проверьте данные':doc.on.some(r=>!(r.price>0))?'Есть позиции без цены':amount(doc.on.reduce((s,r)=>s+priceSum(r.qty,r.price),0));
    const total=computed(()=>sumText({on:rows.value.filter(r=>r.on),bad:selected.value.some(d=>d.bad)}));
    const header=()=>showPrices.value?[...names,'Цена','Сумма']:names;
    const cells=r=>[r.sku||'—',r.name,compactQty(r.qty),r.unit,...(showPrices.value?(r.price>0?[amount(r.price),amount(priceSum(r.qty,r.price))]:['нет цены','—']):[])];
    const title=d=>'Накладная на материалы · '+d.title;
    const day=new Date().toLocaleDateString('ru-RU');
    async function copy(list){
      const text=list.map(d=>[title(d),day+' · '+props.label,header().join('\t'),...d.on.map(r=>cells(r).map(v=>String(v).replace(/[\t\r\n]/g,' ').replace(/^(?=\s*[=+@-])/,"'")).join('\t')),...(showPrices.value?['Итого · '+sumText(d)]:[])].join('\n')).join('\n\n');
      fallback.value='';
      try{await navigator.clipboard.writeText(text);msg.value='Скопировано';}
      catch{fallback.value=text;msg.value='Выделите и скопируйте текст ниже';}
    }
    function printDocs(list){
      const win=window.open('','_blank');
      if(!win){msg.value='Разрешите открытие окна печати или скопируйте список.';return;}
      const doc=win.document;
      function el(parent,tag,text){const node=doc.createElement(tag);node.textContent=text??'';parent.appendChild(node);return node;}
      doc.title='Заказ материалов · '+day;
      el(doc.head,'meta').setAttribute('name','viewport');doc.head.lastChild.content='width=device-width,initial-scale=1';
      el(doc.head,'style',`
        @page{size:A4;margin:8mm}
        body{font:11px/1.18 Arial,sans-serif;color:#142a40;margin:12px auto;padding:0 8px;max-width:194mm}
        section+section{break-before:page;margin-top:22px}
        h2{font-size:14px;margin:6px 0 2px}p{margin:0 0 5px;color:#536679}
        table{width:100%;border-collapse:collapse;table-layout:fixed;font:inherit;font-variant-numeric:tabular-nums}
        tr{break-inside:avoid}thead{display:table-header-group}
        th,td{border:1px solid #c5cfd7;padding:2px 3px;overflow-wrap:anywhere;text-align:center}
        th{background:#eef3f7;font-size:10px}
        .sku{text-align:left;width:16%;font-size:10px}.material{text-align:left}
        .qty{width:10%;font-size:12px;font-weight:bold;background:#f3f7fa}
        .unit{width:6%;font-size:10px}.price{width:13%;font-size:10px}
        .mo-pic{width:43px;font-size:9px}.mo-pic img{width:40px;height:40px;max-width:100%;object-fit:contain;display:block;margin:auto}tr{break-inside:avoid}
        strong{display:block;text-align:right;margin:7px 0}button,select{padding:8px;margin-right:6px}
        @media screen and (max-width:680px){section{min-width:610px}}
        @media print{body{margin:0;padding:0}button,select{display:none}section+section{margin-top:0}}
      `);
      const columns=['sku','material','qty','unit','price','price'];
      const ready=el(doc.body,'button','Печать / PDF'),pending=[];
      ready.onclick=()=>win.print();ready.disabled=true;
      if(list.length>1){
        const filter=el(doc.body,'select');
        filter.setAttribute('aria-label','Накладные для печати');
        el(filter,'option','Все накладные');
        for(const d of list)el(filter,'option',d.title);
        filter.onchange=()=>doc.querySelectorAll('section').forEach((page,i)=>{
          page.hidden=filter.selectedIndex>0 && i!==filter.selectedIndex-1;
          page.style.breakBefore=filter.selectedIndex?'auto':'';
        });
      }
      for(const d of list){
        const page=el(doc.body,'section');el(page,'h2',title(d));el(page,'p',day+' · '+props.label);
        if(pics.value && d.on.some(r=>photo(r)?.startsWith('data:image/svg') && !r.name?.startsWith('Металл')))el(page,'p','Схемы и примеры фурнитуры даны для ориентира. Сверяйте артикул.');
        const table=el(page,'table'),head=el(el(table,'thead'),'tr'),body=el(table,'tbody');
        if(pics.value)el(head,'th','Фото').className='mo-pic';
        header().forEach((h,i)=>{el(head,'th',h).className=columns[i];});
        for(const r of d.on){
          const tr=el(body,'tr');
          if(pics.value){
            const td=el(tr,'td','—'),src=photo(r);
            td.className='mo-pic';
            if(src){
              td.textContent='';
              const img=el(td,'img');img.alt=r.sku;
              pending.push(new Promise(resolve=>{
                img.onload=()=>resolve();img.onerror=()=>{td.textContent='—';resolve();};img.src=src;
              }));
            }
          }
          cells(r).forEach((v,i)=>{const td=el(tr,'td',v);td.className=columns[i];});
        }
        if(showPrices.value)el(page,'strong','Итого · '+sumText(d));
      }
      win.focus();
      Promise.all(pending).then(()=>{if(!win.closed){ready.disabled=false;win.print();}});
    }
    return {pics,saving,excel,dlg,mode,prices,rows,showPrices,docs,selected,disabled,issue,msg,fallback,invalid,amount,compactQty,priceSum,total,sumText,restore,resetGroups,printDocs,copy};
  }
};
