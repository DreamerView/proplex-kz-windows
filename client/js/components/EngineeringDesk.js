import {ref,computed,watch,nextTick} from 'vue';
import {thermal,envelope,transoms,postReactions,gravityRow,windRows,inspection,jointAudit,steelRows,commonInsert} from '../engineering.js';
import OpeningChart from './OpeningChart.js';
import BeamDesk from './BeamDesk.js';
export default {components:{OpeningChart,BeamDesk},
  name:'EngineeringDesk',emits:['drawing','height','insert','joint'],props:{locked:Boolean,result:Object,disabled:Boolean,initial:String},
  setup(p){
    const model=computed(()=>p.result.engineering);
    const tab=ref(p.initial||'heat'),source=ref(null),entries=ref({});
    const fmt=(n,d=2)=>n==null||!Number.isFinite(+n)?'—':(+n).toLocaleString('ru',{maximumFractionDigits:d});
    const heat=computed(()=>thermal(model.value,entries.value));
    const wind=computed(()=>model.value.wind);
    const loads=computed(()=>windRows(model.value.beams,wind.value,entries.value,model.value.options));
    // Editing one span or one passport must not rebuild its neighbours.
    const insert=computed(()=>entries.value.pressure==null?commonInsert(loads.value,model.value,(p.result.geometry.mullions?.length||0)-loads.value.length):null);
    const slots=computed(()=>transoms(p.result.geometry).map(b=>computed(()=>gravityRow(b,entries.value,model.value.steel))));
    const bars=computed(()=>slots.value.map(slot=>slot.value));
    const transfer=computed(()=>postReactions(p.result.geometry,bars.value));
    const leaves=computed(()=>{
      const kits=new Map((p.result.geometry.cells||[]).filter(c=>c.sash).map(c=>[c.sash.n,c.hw_kit]));
      return model.value.leaves.map(r=>computed(()=>({...r,review:envelope(r,kits.get(r.n),entries.value['curve'+r.n],entries.value['nitoly'+r.n])})));
    });
    const checks=computed(()=>leaves.value.map(slot=>slot.value));
    const joints=computed(()=>jointAudit(p.result));
    const steel=computed(()=>steelRows(model.value.reinforcement,loads.value));
    const report=computed(()=>inspection({steel:steel.value,joints:joints.value,checks:checks.value,loads:loads.value,bars:bars.value,transfer:transfer.value,
      heat:heat.value,complex:model.value.complex,target:p.result.totals.ro_required,
      omitted:(p.result.geometry.mullions?.length||0)-loads.value.length,warnings:p.result.warnings}));
    async function locate(row){
      tab.value=row.tab;
      await nextTick();
      const el=source.value?.querySelector('[data-review="'+row.id+'"]');
      if(!el)return;
      el.focus({preventScroll:true});
      el.scrollIntoView({block:'center',inline:'nearest'});
    }
    const reset=()=>entries.value={};
    watch(model,reset);
    function print(short=false){
      if(p.disabled||!source.value)return;
      const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:1px;height:1px;bottom:0;left:0;border:none';
      document.body.appendChild(frame);
      const doc=frame.contentDocument,copy=source.value.cloneNode(!short);
      if(short)for(const el of source.value.querySelectorAll('header,.wb-foot,.wb-review'))copy.appendChild(el.cloneNode(true));
      doc.title=(short?'Лист проверки · ':'Паспорт изделия · ')+p.result.system.name;
      const fields=source.value.querySelectorAll('input');
      copy.querySelectorAll('input').forEach((el,i)=>el.replaceWith(fields[i].type==='checkbox'?(fields[i].checked?'Да · ':'Нет · '):fields[i].value||fields[i].placeholder||'—'));
      copy.querySelectorAll('details').forEach(el=>el.open=true);
      copy.querySelectorAll('button,nav').forEach(e=>e.remove());
      copy.querySelectorAll('section').forEach(e=>e.style.display='block');
      const css=doc.createElement('style');
      css.textContent='@page{size:A4 '+(short?'portrait':'landscape')+';margin:12mm}body{font:11px Arial;color:#1e354e}h3{border-bottom:2px solid #2e6992;padding:6px 0}table{width:100%;border-collapse:collapse}th,td{border:1px solid #bfccda;text-align:left;padding:5px}tr,header,label{break-inside:avoid}section{margin:14px 0}label,b,span{margin-right:12px}.wk-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.wk-chart,.wk-beam{break-inside:avoid}.wk-chart svg{display:block;width:235px}.wk-line{display:flex;gap:5px}.wk-chart{overflow-wrap:anywhere}.wk-beam{margin-top:10px}.wk-bad{color:#993b19}small{display:block;margin:6px 0}p{margin:6px 0}.wb-review{overflow-wrap:anywhere}.wb-review h3,.wb-review h4{break-after:avoid;margin:8px 0 4px}.wb-review ul{padding:0;margin:0;list-style:none}.wb-review li{padding:4px 0;border-bottom:1px solid #ccd7e4;break-inside:avoid}.wb-review li b{margin-right:5px}.wb-review h4.wk-bad{color:#8a3011}';
      doc.head.appendChild(css);doc.body.appendChild(copy);
      frame.contentWindow.onafterprint=()=>frame.remove();
      try{frame.contentWindow.print()}finally{setTimeout(()=>frame.remove(),120000)}
    }
    return {insert,steel,joints,model,tab,source,heat,wind,entries,loads,reset,print,fmt,checks,report,locate,bars,transfer,
      names:{steel:'Вкладыш ПВХ',catalog:'Каталог',analog:'Аналог',box:'Оценка сечения'}};
  },
  template:`
    <article ref="source" v-if="model" class="wb-eng">
      <header class="wb-title"><div><strong>{{result.system.name}} · {{result.geometry.width}} × {{result.geometry.height}} мм</strong>
        <small>На одно изделие · {{model.fills.length}} заполн. · {{model.leaves.length}} створ. · масса ≈ {{fmt(result.totals.weight_kg)}} кг</small></div>
        <div class="wb-print"><button type="button" class="btn btn--sm" :disabled="disabled" @click="print(true)">Печать замечаний</button>
        <button type="button" class="btn btn--sm" :disabled="disabled" @click="print()">Печать всех разделов</button></div>
      </header>
      <nav class="wb-switch"><button v-for="(t,k) in {heat:'Теплопередача',wind:'Ветер и прогиб',support:'Ригели и опоры',leaf:'Створки',issues:'Замечания'}" :key="k" type="button" :aria-pressed="tab===k" @click="tab=k">{{t}}<span v-if="k==='issues'&& !disabled && report.count" :class="{'wb-count':report.failed}"> · {{report.count}}</span></button></nav>
      <div v-if="disabled" role="status">Дождитесь актуального расчёта.</div>
      <div v-else>
        <p class="wb-foot">Предварительная оценка. Ввод здесь меняет только этот отчёт до закрытия или пересчёта изделия. <button type="button" class="link-btn" @click="reset">Сбросить сценарий</button></p>
        <section v-show="tab==='heat'">
          <h3 tabindex="-1" data-review="heat">Теплопередача · площадь {{fmt(heat.area,3)}} м²</h3>
          <p v-if="model.complex">Для фасада или составного блока нужен расчёт по отдельным узлам. Общий R₀ здесь не выводится.</p>
          <template v-else>
            <div class="wb-tools">
              <label>R профиля, м²·К/Вт <input inputmode="decimal" :value="entries.profile??(model.profile_r||'')" placeholder="нет данных" @input="entries.profile=$event.target.value"></label>
              <label>Общий Ψ, Вт/(м·К) <input inputmode="decimal" v-model="entries.psi" placeholder="по паспорту"></label>
              <span>Профиль {{fmt(heat.frame,3)}} м² · {{fmt(heat.profile,3)}} Вт/К</span>
            </div>
            <div class="wb-scroll"><table><thead><tr><th>Заполнение</th><th>Свет, м²</th><th>R, м²·К/Вт</th><th>Край, м</th><th>Ψ, Вт/(м·К)</th><th>Площадь, Вт/К</th><th>Край, Вт/К</th></tr></thead>
              <tbody><tr v-for="(f,i) in heat.rows" :key="i"><td>{{i+1}} · {{f.label}}</td><td>{{fmt(f.area,3)}}</td>
                <td><input :aria-label="'R заполнения '+(i+1)" inputmode="decimal" :value="entries['r'+i]??(f.r||'')" placeholder="нет данных" @input="entries['r'+i]=$event.target.value"></td>
                <td>{{fmt(f.edge,3)}}</td><td><input :aria-label="'Ψ края '+(i+1)" inputmode="decimal" :value="entries['p'+i]" :placeholder="entries.psi||'нет данных'" @input="$event.target.value===''?delete entries['p'+i]:entries['p'+i]=$event.target.value"></td>
                <td>{{fmt(f.h,3)}}</td><td>{{fmt(f.line,3)}}</td></tr></tbody>
            </table></div>
            <p>R₀ без края {{fmt(heat.plain,3)}} м²·К/Вт · добавка по краю {{fmt(heat.edge,3)}} Вт/К</p>
            <div v-if="heat.sum" class="wb-total">
              <b>R₀ {{fmt(heat.r0,3)}} м²·К/Вт</b> <b>U {{fmt(heat.uw,3)}} Вт/(м²·К)</b> <b>H {{fmt(heat.sum,3)}} Вт/К</b>
              <span v-if="result.totals.ro_required>0">Цель {{fmt(result.totals.ro_required,3)}} · {{heat.r0>=result.totals.ro_required?'не ниже':'ниже цели'}}</span>
            </div>
            <p v-else class="wb-alert">{{heat.base?'Укажите Ψ для каждого края или общее значение из паспорта узла.':'Проверьте площади и положительные R профиля и каждого заполнения.'}}</p>
            <small>H = Aп / Rп + Σ(Aз / Rз + L × Ψ). R₀ = A / H. Для каждого сочетания профиля, заполнения и рамки нужен свой Ψ. Значение в строке важнее общего. Ноль исключает вклад края.</small>
          </template>
        </section>
        <section v-show="tab==='wind'">
          <h3>Ветер и прогиб</h3>
          <div v-if="steel.length">
            <b>Армирование ПВХ · {{steel.length}} деталей</b>
            <div class="wb-scroll"><table><thead><tr><th>Брусок</th><th>Профиль, мм</th><th>Армирование, мм</th><th>J / нужно, см⁴</th><th>Контроль</th></tr></thead>
              <tbody><tr v-for="r in steel" :key="r.id" :data-review="r.id" tabindex="-1">
              <td>{{r.label}}{{r.bar?' №'+r.bar:''}}</td><td>{{r.profile}} · {{r.span}}</td>
              <td>{{r.sku||'—'}} {{r.length||''}}</td>
              <td>{{r.j>0?fmt(r.j,3):'—'}} / {{r.need?fmt(Math.ceil(r.need*1000)/1000,3):'—'}}</td>
              <td :class="{'wb-alert':r.state==='error'}">{{r.text}}</td></tr></tbody></table></div>
            <small>Порог по длине из настроек. Для рассчитанных импостов учтён и ветер. Здесь J установленного вкладыша, ручная проба ниже его не заменяет.</small>
          </div>
          <p v-if="wind.site">Высота задана по этажу. Изменить её можно в «Умном технологе».</p>
          <div v-else-if="wind.height!=null" class="wb-tools">
            <label>Высота на объекте, м <input type="number" min="0.01" max="200" step="any" :disabled="locked||disabled" :value="wind.height" @change="($event.target.validity.valid&&$event.target.value)?$emit('height',+$event.target.value):($event.target.value=wind.height)"></label>
            <button v-if="wind.own_height" :disabled="locked||disabled" @click="$emit('height',null)">Из настроек</button>
            <small>Изменяет расчёт изделия. Давление ниже можно менять для пробы.</small>
          </div>
          <div class="wb-tools"><label>Давление, Па <input inputmode="decimal" :value="entries.pressure??(wind.pressure||'')" data-review="pressure" placeholder="по проекту" @input="entries.pressure=$event.target.value"></label>
          <span v-if="wind.divisor">База {{fmt(wind.pressure)}} Па · {{wind.source}} · предел L/{{wind.divisor}}</span></div>
          <div class="wb-scroll" v-if="loads.length"><table><thead><tr><th>Элемент</th><th>Источник J</th><th>Пролёт, мм</th><th>Полоса, мм</th><th>J / нужно, см⁴</th><th>Прогиб / предел, мм</th><th>От предела</th></tr></thead>
          <tbody><tr v-for="b in loads" :key="b.no" tabindex="-1" :data-review="'wind'+b.no"><td>№{{b.no}} · {{b.dir==='v'?'верт.':'гор.'}} {{b.sku}} <button type="button" class="link-btn" v-if="result.geometry.mullions?.[b.no-1]?.i!=null&&!result.geometry.mullions[b.no-1].inner" @click="$emit('drawing',b.no)" title="Закрыть отчёт и выделить импост. Ручные значения отчёта сбросятся">На чертёж ↗</button></td><td>{{!b.j?'Нет данных':b.manual?'Вручную':names[b.source]}}</td><td>{{fmt(b.len)}}</td><td>{{fmt(b.strip)}}</td><td><input inputmode="decimal" :aria-label="'J элемента '+b.no" :value="b.value" placeholder="из паспорта" @input="entries['j'+b.no]=$event.target.value"> / {{fmt(b.upgrade.required==null?null:Math.ceil(b.upgrade.required*1000)/1000,3)}}</td><td>{{fmt(b.test?.deflection)}} / {{fmt(b.test?.limit)}}</td>
          <td :class="{'wb-alert':b.test?.ratio>1}">{{b.test?fmt(b.test.ratio*100,1)+' %'+(b.test.ratio>1?' · выше':''):b.j>0?'Укажите давление':'Укажите J'}}</td></tr></tbody></table></div>
          <div v-if="loads.length" class="wk">
            <h3>Подбор усиления по ветру</h3>
            <div class="wb-tools" v-if="insert">
              <b>Все рамные импосты · {{insert.sku}} · J {{fmt(insert.j,3)}} см⁴</b>
              <button type="button" :disabled="disabled||locked" @click="$emit('insert',insert.id)">Применить и пересчитать</button>
              <small>Предварительный подбор. Проверьте опоры и нагрузку по проекту.</small>
            </div>
            <small>По одному элементу. Учитывается минимум J из настроек вкладыша. Разница по прайсу за длину детали, без отходов, наценки и покрытия. Цены могут быть условными. Сверьте паспорт, ось J, соединения и вычеты. Выбор изделия сохраняется.</small>
            <details v-for="b in loads" :key="b.no" :open="b.test?.ratio>1">
              <summary>№{{b.no}} · {{b.sku}} · {{!b.upgrade.required?'Проверьте давление':b.j>=b.upgrade.required?'Жёсткости по этой проверке достаточно':!b.j?'Уточните J': 'Требуется усиление'}} · вариантов {{b.upgrade.choices.length}}</summary>
              <div v-for="a in b.upgrade.choices" :key="a.sku" class="wk-line"><b>{{a.sku}} · {{a.name}}</b>
                <span>J {{fmt(a.j,3)}} см⁴ · прогиб {{fmt(a.deflection,2)}} мм</span><span>{{a.estimate?'Оценка · ':''}}{{a.fit}}</span>
                <span v-if="a.delta!=null">Разница {{a.delta>0?'+':''}}{{fmt(a.delta)}} ₸</span>
              </div>
              <small v-if="!b.upgrade.choices.length">Нет более жёсткого варианта по доступным данным. Сверьте J, посадку и пролёт.</small>
              <small v-if="b.upgrade.facade">Для фасада подбор по J предварительный. Перед заменой проверьте весь узел и соседние ригели.</small>
            </details>
          </div>
          <p v-if="!loads.length">Нет элементов для оценки. Нужны пролёт от 500 мм, грузовая полоса и профиль или стальной вкладыш.</p>
          <p v-if="result.geometry.mullions?.length>loads.length" class="wb-alert">Вне оценки {{result.geometry.mullions.length-loads.length}} элементов. Проверьте длину, опоры, сечение и усиление.</p>
          <small>Две шарнирные опоры, равномерная нагрузка. Для алюминия E = 70 000 МПа, для ПВХ учитывается только стальной вкладыш с E = 210 000 МПа. J можно уточнить по паспорту в см⁴. Сверьте ось, опоры и расчётное давление по проекту. Вес стекла и реакции см. в разделе «Ригели и опоры».</small>
        </section>
        <section v-show="tab==='support'">
          <div v-if="joints.rows.length||joints.issues.length" data-review="connections" tabindex="-1">
            <h3>Соединения и крепёж · {{joints.issues.length}} замеч.</h3>
            <p v-for="(a,i) in joints.issues" :key="i" class="wb-alert">{{a.name}} · {{a.text}}</p>
            <details><summary>Показать узлы и позиции спецификации · {{joints.rows.length}}</summary>
            <div v-for="(a,i) in joints.rows" :key="i" class="wk-line"><b>{{a.name}}</b><span>{{a.value}}</span><span>{{a.detail}}</span></div>
            <small>Крест учитывает два торца. Крепёж найден по названиям и правилам спецификации. Количество и несущую способность каждого узла сверяйте по проекту.</small></details>
          </div>
          <div v-if="result.joint_selection?.length">
            <h3>Автоподбор по узлам · {{result.system.name}}</h3>
            <div class="wk-line" v-for="a in result.joint_selection" :key="a.sku">
              <b>{{a.sku}}</b><span :class="{'wb-alert':a.qty!==a.net}">По узлам {{a.qty}} шт. · учтено {{a.net}}</span>
              <span>{{a.added?'Добавлено из каталога':a.can?'Можно добавить':a.qty===a.net?'По правилам':'Сверить вручную'}}</span>
            </div>
            <button v-if="result.joint_selection.some(a=>a.can&&!a.added)" type="button" :disabled="disabled||locked" @click="$emit('joint','complete')">Добавить отсутствующие артикулы и пересчитать</button>
            <button v-if="result.joint_selection.some(a=>a.added)" type="button" :disabled="disabled||locked" @click="$emit('joint','undo')">Вернуть состав по правилам</button>
          </div>
          <div v-if="result.alu_review?.code==='GF50-STD'&&result.geometry.gf50_ends">
            <h3>Ригель GF50 · {{result.geometry.gf50_ends}} торцов</h3>
            <button v-if="!result.alu_review.checks.some(a=>['5507','PP0455.50','GF50.4001.00'].includes(a.sku))&&result.cuts.some(c=>/^GF50[.]20(0[3-9]|1[0-7])[.]XX$/.test(c.sku))" :disabled="disabled||locked" type="button" @click="$emit('joint','4001')">Подобрать сухарь 4001 и крепёж по ригелю</button>
            <div v-for="a in result.alu_review.checks" class="wk-line"><b>{{a.sku}}</b><span>{{a.actual}} / {{a.n}} шт.</span><span>{{a.ref}}</span></div>
          </div>
          <beam-desk :entries="entries" :fmt="fmt" :bars="bars" :transfer="transfer" :wind="loads" :steel="model.steel"/>
        </section>
        <section v-show="tab==='leaf'">
          <details v-if="result.hardware_review&&(result.hardware_review.rows.length||result.hardware_review.review.length||result.hardware_review.stop.length)" class="wb-detail">
            <summary>Сверка фурнитуры на изделие · {{result.hardware_review.rows.length}} поз. · замечаний {{result.hardware_review.review.length+result.hardware_review.stop.length}}</summary>
            <p v-for="t in result.hardware_review.stop" class="wb-alert">Стоп · {{t}}</p>
            <p v-for="t in result.hardware_review.review">{{t}}</p>
            <div class="wb-scroll"><table><thead><tr><th>Артикул</th><th>Деталь</th><th>Створки</th><th>По составу</th><th>Спецификация</th></tr></thead>
              <tbody><tr v-for="a in result.hardware_review.rows" :class="{'wb-alert':a.check}">
              <td>{{a.sku}}</td><td>{{a.name}}</td><td>{{a.leaves.join(', ')||'Отдельно'}}</td><td>{{fmt(a.used,3)}}</td><td>{{fmt(a.net,3)}} {{a.unit}}</td></tr></tbody></table></div>
            <small>Дополнительные позиции и замены проверяйте по правилам поставщика. Состав закрытых комплектов требует сверки.</small>
          </details>
          <h3>Створки и допустимая масса</h3>
          <div v-if="model.leaves.length" class="wb-scroll"><table><thead><tr><th>№</th><th>Габарит, мм</th><th>Предел Ш × В</th><th>Масса, кг</th><th>Система, кг</th><th>Фурнитура, кг</th><th>Сравнение</th></tr></thead>
          <tbody><tr v-for="(r,i) in checks" :key="i"><td>{{r.n}}</td><td>{{r.w}} × {{r.h}}</td><td>{{r.max_w||'—'}} × {{r.max_h||'—'}}</td><td>≈ {{fmt(r.kg)}}</td><td>{{r.system_kg||'—'}}</td><td>{{fmt(r.review.hardwareKg)}}</td>
          <td :class="{'wb-alert':r.review.status!=='В пределах таблицы'}">{{r.review.status}}</td></tr></tbody></table></div>
          <p v-else>Нет расчётных створок.</p><div class="wk-grid"><opening-chart v-for="r in checks" :key="r.n" :row="r" tabindex="-1" :data-review="'leaf'+r.n" :entries="entries" :review="r.review"/></div><small>Сравнение по габаритам и массе. Сверьте диаграмму применения, пропорции, петли и комплект. Прочерк означает отсутствие предела в таблице.</small>
        </section>
        <section v-show="tab==='issues'" class="wb-review">
          <h3>Лист проверки · {{report.count}} <small><span v-if="loads.length">Давление {{fmt(loads[0]?.pressure)}} Па · </span>{{Object.keys(entries).length?'С ручным вводом':'Исходные данные'}} · нагрузки проверены раздельно</small></h3>
          <div v-for="[title,rows] in report.groups" :key="title">
            <h4 :class="{'wk-bad':title==='Отклонения'}">{{title}} · {{rows.length}}</h4>
            <ul><li v-for="(row,i) in rows" :key="i">
              <b>{{row.title}}</b> <span>{{row.text}}</span>
              <button type="button" v-if="row.tab" class="link-btn" :aria-label="'Перейти · '+row.title" @click="locate(row)">К расчёту ↗</button>
            </li></ul>
          </div>
          <p v-if="!report.count">В выполненных проверках замечаний нет.</p>
          <small>Предварительная проверка одного изделия. Сверьте проект, паспорта и сочетания нагрузок до выпуска в цех.</small>
        </section>
      </div>
    </article>`
};
