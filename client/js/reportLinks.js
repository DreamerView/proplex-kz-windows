const links=[
 ['wind','Ветер','Ветер, прогиб и армирование'],
 ['leaf','Створки','Допустимая масса и сверка фурнитуры'],
 ['support','Узлы','Соединения, крепёж, ригели и опоры'],
 ['blank','Бланк','Бланк задания для цеха']
];
export function reportLinks(tabs,dealer){
 if(dealer)return [];
 const visible=new Set(tabs.map(t=>t.k));
 return links.map(([key,label,title],i)=>({key,label,title:title+' · Alt+'+(i+1),digit:i+1,
   tab:key==='blank'?'blank':'engineering'})).filter(a=>visible.has(a.tab));
}
export function reportKey(e,links){
 if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.repeat||!/^Digit[1-4]$/.test(e.code))return null;
 return links.find(a=>a.digit===Number(e.code.slice(-1)))||null;
}
