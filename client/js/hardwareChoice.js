// Compact hardware choice helpers. The calculator remains the source of prices and quantities.
export const choiceKey = value => String(value ?? '');
export const selectedKeys = (value,multiple=false) => multiple ? (Array.isArray(value)?value:[]).map(choiceKey) : [choiceKey(value)];
export function choiceSummary(options,value,multiple=false,mixed=false){
  if(mixed)return 'Разные значения';
  const keys=selectedKeys(value,multiple);
  if(!keys.length)return 'Не выбрано';
  return keys.map(key=>options.find(item=>choiceKey(item.value)===key)?.label||'Недоступный вариант').join(', ');
}
export function pickable(options,value){
  const item=options.find(x=>choiceKey(x.value)===choiceKey(value));
  return !!item&&!item.disabled;
}
export function hardwareIssue(row,contexts){
  for(const {system,node,product,access} of contexts){
    if(access?.hardware?.length&&!access.hardware.some(id=>+id===+row.id))return 'Не подключено к системе '+(system?.name||'');
    if(!row.required_axis)continue;
    const axis=+(node?.hw_params?.axis||product?.hw_params?.axis||system?.hw_axis||13);
    if((node?.hw_params?.prof??product?.hw_params?.prof)==='k9')return 'Несовместимые ответные планки для паза 9 мм';
    if(axis!==+row.required_axis)return 'Нужен паз '+row.required_axis+' мм; у створки '+axis+' мм';
  }
  return '';
}
export function filterChoices(options,query){
  const q=String(query||'').trim().toLocaleLowerCase('ru');
  return q?options.filter(x=>[x.label,x.detail,x.reason,x.sku].join(' ').toLocaleLowerCase('ru').includes(q)):options;
}
export const colorHex=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value):'';
