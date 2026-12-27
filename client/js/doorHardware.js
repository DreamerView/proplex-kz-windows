// Catalog-driven door choices. No nominal rod length is treated as a permitted sash height.
const txt = row => [row?.name,row?.note].filter(Boolean).join(' ').toLocaleLowerCase('ru');
export function doorPartKind(k,row){
  const t=txt(row);
  if(k==='handle')return ['pull','pull_arc'].includes(row?.shape)||/скоб|дуга|ручка[- ](?:дуг|прям)|прям[а-яё]* ручк/.test(t)?'pull':row?.shape==='lever'||/нажимн|гарнитур/.test(t)?'lever':'';
  if(k==='lock')return row?.shape==='roller'||/ролик|бочон|боч[её]н|бочков/.test(t)?'roller':/многозапор|многоточеч/.test(t)?'multi':/защ[её]лк|однозапор/.test(t)?'latch':'';
  if(k==='strike')return /многозапор|многоточеч/.test(t)?'multi':row?.shape==='roller'||/ролик|бочон|боч[её]н|бочков/.test(t)?'roller':/защ[её]лк|однозапор/.test(t)?'latch':'';
  return '';
}
export function doorMaterialOk(row,material){
  const t=txt(row), pvc=/(?:^|[^а-яё])пвх(?![а-яё])|пластиков[а-яё]* двер|\bpvc\b/.test(t), alu=/для алюмини|алюминиев[а-яё]* двер|\balu\b/.test(t);
  const both=/пвх\s*(?:и|\/)\s*алюмини/.test(t)||pvc&&alu;
  // Unmarked legacy rows belong to the aluminum door catalog; PVC requires an explicit designation.
  return both || (material==='pvc'?pvc&&!alu:!pvc);
}
export function doorHeightRange(row){
  const t=txt(row);
  const m=t.match(/(?:по фальцу|высота фальца)\s*[:=]?\s*(\d{3,4})\s*[-–—…]\s*(\d{3,4})\s*(?:мм)?/);
  return m&&+m[1]<=+m[2]? [+m[1],+m[2]]:null;
}
export function doorPartIssue(row,k,{height,weight,leafHeight}={}){
  const r=doorHeightRange(row);
  if(k==='lock'&&r&&height>0&&(height<r[0]||height>r[1]))return 'Фальц '+Math.round(height)+' мм вне '+r.join('–')+' мм';
  if(['hinge','closer'].includes(k)&&weight>0&&+row.kg_to>0&&weight>+row.kg_to)return 'Масса '+weight+' кг превышает '+row.kg_to+' кг';
  if(k==='handle'&&doorPartKind(k,row)==='pull'&&+row.size_mm>0&&leafHeight>0&&+row.size_mm>=leafHeight)return 'Ручка длиннее или равна створке';
  return '';
}
export function handleLockFits(h,l){
  return !(h==='pull'&&['latch','multi'].includes(l)||h==='lever'&&l==='roller');
}
export function doorPartDetail(row,k){
  return [k==='handle'&&+row.size_mm>0?row.size_mm+' мм':'',+row.kg_2>0?'2 шт до '+row.kg_2+' кг':'',+row.kg_to>0?'до '+row.kg_to+' кг':'',
    k==='lock'&&doorPartKind(k,row)==='multi'?(doorHeightRange(row)?'Фальц '+doorHeightRange(row).join('–')+' мм':'Диапазон по фальцу не указан'):'',
    !row.sku?'Артикул не указан':'',row.data_status==='est'?'Требуется сверка':''].filter(Boolean).join(' · ');
}
