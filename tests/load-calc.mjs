// Только для выделенного стенда. Каждый клиент имеет своё подключение к одной базе.
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {newConstruction,TEMPLATES} from '../client/js/construction.js';
const n=Number(process.argv[2]||10);
if(!Number.isInteger(n)||n<1||n>100)throw Error('1..100');
const boot=String.raw`require 'server/bootstrap.php';
if(App\Env::get('LOAD_TEST')!==true || !in_array(App\Env::get('DB_HOST'),['localhost','127.0.0.1'],true))exit(2);
`;
const catalog=JSON.parse(execFileSync('php',['-r',boot+String.raw`echo json_encode((new App\Calc\Catalog())->forClient());`],{maxBuffer:16*1024*1024}));
const input=JSON.stringify(newConstruction(catalog,TEMPLATES[1]));
const worker=boot+String.raw`
App\Database::pdo();
echo "ready\n";
$c=json_decode(fgets(STDIN),true);
$t=hrtime(true);
$r=(new App\Calc\Engine(new App\Calc\Catalog()))->calculate($c);
echo json_encode([(hrtime(true)-$t)/1e6,$r['totals']['cost'],$r['totals']['price']]);`;
const all=[];
try{
 const ready=Array.from({length:n},async()=>{
   const p=spawn('php',['-r',worker],{stdio:['pipe','pipe','inherit']});
   all.push(p);
   const done=once(p,'close');
   const result=await Promise.race([once(p.stdout,'data'),done]);
   if(String(result[0]).trim()!=='ready')throw Error('worker failed');
   let out='';p.stdout.on('data',b=>out+=b);
   return async()=>{p.stdin.end(input+'\n');if((await done)[0])throw Error('calc failed');return JSON.parse(out)};
 });
 const go=await Promise.all(ready);
 const start=Date.now();
 const rows=await Promise.all(go.map(run=>run()));
 const times=rows.map(r=>r[0]).sort((a,b)=>a-b);
 if(rows.some(([,cost,price])=>!(cost>0&&price>=cost)||cost!==rows[0][1]||price!==rows[0][2]))throw Error('different totals');
 console.log({n,wall_ms:Date.now()-start,p50:times[Math.ceil(n*.5)-1],p95:times[Math.ceil(n*.95)-1],max:times.at(-1)});
}finally{for(const p of all)if(p.exitCode===null)p.kill()}
