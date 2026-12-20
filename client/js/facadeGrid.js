// Размеры до осей от наружных краёв. Целые мм, без накопления погрешности.
export function spans(total, count, list, label) {
  const values = [];
  if (list.trim()) {
    for (const part of list.trim().split(/[\s,;]+/)) {
      const m = /^(?:(\d{1,2})[xх×*])?(\d{1,5})$/i.exec(part);
      if (!m || +m[1] === 0) throw Error(label + ' — введите миллиметры через пробел, например 4×1000 800.');
      const n = +(m[1] || 1);
      if (values.length + n > 64) throw Error(label + ' — максимум 64 части.');
      for(let i=0;i<n;i++) values.push(+m[2]);
    }
    const sum = values.reduce((a,b)=>a+b,0);
    if(sum !== total) throw Error(label+' — сумма '+sum+' мм, нужно '+total+' мм. Разница '+(total-sum)+' мм.');
  } else {
    if(!Number.isInteger(count) || count<1 || count>64) throw Error(label+' — от 1 до 64 частей.');
    for(let i=0;i<count;i++) values.push(Math.round(total*(i+1)/count)-Math.round(total*i/count));
  }
  if(Math.min(...values)<230) throw Error(label+' — оставьте от 230 мм на каждую часть.');
  return values;
}
export function planGrid(w,h,g) {
  const x=spans(w,g.cols,g.widths,'Пролёты'), y=spans(h,g.rows,g.heights,'Ряды');
  if(x.length*y.length>144) throw Error('Максимум 144 поля. Уменьшите число рядов или пролётов.');
  if(x.length*y.length<2) throw Error('Задайте хотя бы два пролёта или два ряда.');
  const cuts=a=>a.slice(0,-1).map((_,i)=>a.slice(0,i+1).reduce((s,t)=>s+t,0));
  return {w,h,x,y,v:cuts(x),u:cuts(y)};
}
export function gridTree(plan,first,leaf) {
  function build(dirs) {
    if(!dirs.length) return JSON.parse(JSON.stringify(leaf));
    const dir=dirs[0], sizes=dir==='v'?plan.x:plan.y;
    if(sizes.length===1) return build(dirs.slice(1));
    return {split:dir,sizes:[...sizes],children:sizes.map(()=>build(dirs.slice(1)))};
  }
  return build(first==='v'?['v','h']:['h','v']);
}
export function solution(message) {
  for(const [pattern,tip] of [
    [/фасаде.*створка/i,'Нажмите «Фасад», выберите «Весь фасад» и постройте сетку. Выделите поле под дверь или окно и нажмите «Проём».'],
    [/144 пол|144 яче/i,'Уменьшите количество делений или разделите проект на отдельные изделия по монтажной схеме.'],
    [/стойк.*хлыст|отметк.*стык|стык.*стоек/i,'Откройте «Фасад» и укажите проектные высоты стыков от низа в мм. Сверьте длины с хлыстом с учётом торцовки.'],
    [/ригел.*хлыст/i,'Разбейте длинный пролёт стойками. Проверьте, какой профиль проходит через узел.'],
    [/статику|ветров|прогиб|нагрузк/i,'Согласуйте с конструктором сечение, шаг опор и крепление до передачи в цех.'],
    [/цена|цены|стоимост|прайс/i,'Проверьте артикул, единицу и цену в разделе «Материалы и цены». Затем пересчитайте.'],
    [/заполнени|стекл|штапик/i,'Сверьте толщину и габариты заполнения с допусками системы. Выберите совместимый пакет или разделите поле.'],
    [/фурнитур|петл/i,'Сверьте размер и вес створки с таблицей фурнитуры. Проверьте тип открывания.'],
    [/размер|габарит|узкая|мал[ао]|ширин|высот/i,'Откройте размеры, проверьте миллиметры и расстояния до соседних осей. При необходимости отмените последнее деление.'],
    [/сохран|сеть|сервер|соединение с/i,'Сохраните копию расчёта и проверьте подключение перед повторной отправкой.']
  ]) if(pattern.test(message)) return tip;
  return 'Сверьте выбранную систему и параметры элемента с каталогом. Если замечание осталось, передайте его технологу до запуска в цех.';
}
