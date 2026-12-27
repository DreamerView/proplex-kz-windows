import {computed} from 'vue';
import {envelope} from '../engineering.js';
export default {
 props:['row','kit','entries'],
 setup(p){return {a:computed(()=>envelope(p.row,p.kit,p.entries?.["curve"+p.row.n])),v:n=>Number.isFinite(n)?+n.toFixed(2):'—'}},
 template:`
 <div class="wk-chart">
  <b>Створка №{{row.n}} · {{row.hardware||'Профиль'}} · {{a.falz?'по фальцу':'габарит'}}, мм</b>
  <svg viewBox="0 0 338 194" role="img" :aria-label="'Ширина '+a.x+', высота '+a.y">
   <path v-for="i in 4" :key="i" :d="'M42 '+(163-i*37)+'h268 M'+(42+i*67)+' 15v148'" stroke="#dde7f0" fill="none"/>
   <polygon v-if="a.polygon" :points="a.polygon" fill="#d6ebff" stroke="#357ec0" stroke-width="1.2"/>
   <path d="M42 15V163H310" stroke="#6383a1" fill="none"/>
   <path :d="'M42 '+a.py+'H'+a.px+'V163'" stroke="#204366" stroke-dasharray="3 3" fill="none"/>
   <polygon v-if="a.outline" :points="a.outline" stroke="#8c4095" stroke-width="2" fill="none" stroke-dasharray="5 2"/>
   <circle :cx="a.px" :cy="a.py" r="5" :fill="a.outside||a.contour?.inside===false?'#c7461e':'#1256a0'" stroke="white"/>
   <g fill="#38536e" font-size="11"><text x="40" y="180">0</text><text x="39" y="18" text-anchor="end">{{a.H}}</text><text x="310" y="180" text-anchor="middle">{{a.W}}</text><text x="8" y="92">В</text><text x="176" y="181">Ш</text>
   <text :x="a.px>213?a.px-8:a.px+8" :text-anchor="a.px>213?'end':'start'" :y="a.py<30?a.py+15:a.py-7">{{a.x}} × {{a.y}}</text></g>
  </svg>
  <div>Ш {{v(a.loX)}}–{{v(a.hiX)}} · В {{v(a.loY)}}–{{v(a.hiY)}} · масса {{row.kg}} кг, предел {{v(a.maxKg)}} кг</div>
  <div v-if="row.ratio">Габарит Ш/В ≤ {{row.ratio}}</div>
  <div v-if="row.diagram?.page">VHS · стр. {{row.diagram.page}} <span v-if="row.diagram.area">· ≤ {{row.diagram.area/1e6}} м² · Ш/В ≤ {{row.diagram.ratio}}</span></div>
  <div v-if="entries" class="wk">
    <label>Контур из паспорта, Ш×В в мм<input style="width:100%" type="text" v-model="entries['curve'+row.n]" placeholder="Вершины по порядку через пробел"></label>
    <small>Введите от 3 до 80 точек по периметру в координатах этой диаграммы, например пары вида 600×900. Выберите контур для текущей массы, петель и открывания. Контур действует только в отчёте.</small>
    <b v-if="a.contour" :class="{'wk-bad':!a.contour.inside}">{{a.contour.invalid?'Проверьте пары Ш×В и порядок точек':a.contour.inside?'Точка в границах введённого контура':'Вне введённого контура'}}</b>
  </div>
  <strong v-if="a.outside" class="wk-bad">Выход за диапазон. Проверьте комплект и габарит.</strong>
  <small>{{a.complete?'Голубой участок — пересечение известных ограничений.':'Для границ диаграммы нужны оба максимальных размера.'}} Ноль в нижней границе без данных означает отсутствие заданного минимума. При смене деталей диапазон меняется. Сверьте паспорт серии и петли.</small>
  <details v-if="a.parts.length"><summary>Диапазоны деталей · {{a.parts.length}}</summary>
    <div v-for="(it,i) in a.parts" :key="i" class="wk-line"><b>{{it.sku||it.name}}</b><span>Ш {{+it.range.w_from||'—'}}…{{+it.range.w_to||'—'}}</span><span>В {{+it.range.h_from||'—'}}…{{+it.range.h_to||'—'}}</span><span>{{+it.range.kg_from||'—'}}…{{+it.range.kg_to||'—'}} кг</span></div>
  </details>
 </div>`
};