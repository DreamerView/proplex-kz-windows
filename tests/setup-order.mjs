// watch(имя, …) в setup() выполняется сразу: переменная должна быть объявлена выше, иначе страница не откроется.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'js');
const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.js'));
export function early(src) {
  const bad = [];
  for (const m of src.matchAll(/^( +)watch\(\s*(\[[^\]()=>]*\]|[A-Za-z_$][\w$]*)\s*,/gm)) {
    for (const name of m[2].match(/[A-Za-z_$][\w$]*/g) || []) {
      const decl = new RegExp('^' + m[1] + '(?:const|let)\\s+(?:[^=;\\n]*,\\s*)?' + name.replace(/\$/g, '\\$') + '\\s*=', 'gm');
      const at = [...src.matchAll(decl)].map((x) => x.index);
      if (at.length === 1 && at[0] > m.index) bad.push(name);
    }
  }
  return bad;
}
assert.deepEqual(early('    watch(a,()=>{});\n    const a=ref(1);\n'), ['a']);
assert.deepEqual(early('    const a=ref(1);\n    watch(a,()=>{});\n'), []);
for (const f of files) assert.deepEqual(early(fs.readFileSync(path.join(root, f), 'utf8')), [], f);
console.log('PASS setup order', files.length, 'files');
