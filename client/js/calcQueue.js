// Component-scoped. Share only pending requests, never cached prices.
export function calcQueue(send){
 const pending=new Map();
 return {
   clear(){pending.clear()},
   request(body,markup,data){
     const key=JSON.stringify([markup??null,body]);
     const current=pending.get(key);
     if(current)return current.then(r=>JSON.parse(JSON.stringify(r)));
     const task=send(data).finally(()=>{if(pending.get(key)===task)pending.delete(key)});
     pending.set(key,task);
     return task;
   }
 };
}
