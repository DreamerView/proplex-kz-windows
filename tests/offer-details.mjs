import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const v of ['KpView','DealerKpView'])assert.match(read('client/js/views/'+v+'.js'),/window-drawing [^>]*clean sheet offer/);
const script=read('database/migrations/379_company_inn.sql');
assert.match(script,/^INSERT INTO pw_settings .*\nVALUES \('company_inn', '', .*'company', 'text', 21\)\nON DUPLICATE KEY UPDATE skey = skey;\s*$/);
assert.match(read('client/js/views/KpView.js'),/c.company_inn/);
console.log('Both offer templates and non-overwriting optional company field OK');
