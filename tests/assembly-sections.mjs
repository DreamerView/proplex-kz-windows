import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assemblySections, matchesMaterial, sectionTarget } from '../client/js/assemblySections.js';

const view = readFileSync(new URL('../client/js/views/BasesView.js',import.meta.url),'utf8');
const keys = [...view.match(/const TABS = \{(.+)\};/)[1].matchAll(/(\w+):\s*'/g)].map(m=>m[1]);
for (const omit of [['facade'], ['facade','reinf'], ['reinf','hardware','openings']]) {
  const tabs = Object.fromEntries(keys.filter(k=>!omit.includes(k)).map(k=>[k,k]));
  const groups = assemblySections(tabs,{hardware:true,glass:true,colors:true});
  assert.deepEqual(groups.flatMap(g=>g.keys).sort(),Object.keys(tabs).sort());
  assert.deepEqual(groups.flatMap(g=>g.pending),omit.includes('hardware')?['glass','colors']:['glass','hardware','colors']);
  assert.equal(sectionTarget(groups[1],'reinf'),omit.includes('reinf')?'profiles':'reinf');
  assert.equal(sectionTarget(groups[2],'openings'),omit.includes('openings')?'colors':'openings');
}
assert.ok(matchesMaterial({material:'alu'},'alu'));
assert.ok(!matchesMaterial({material:'pvc'},'alu'));
assert.ok(matchesMaterial({},''));
assert.ok(!matchesMaterial({},'pvc'));
const nav = readFileSync(new URL('../client/js/components/SettingsNav.js',import.meta.url),'utf8');
const ruleKeys = [...nav.split('export const RulesTAB_GROUPS')[0].matchAll(/(\w+): \{ title:/g)].map(x=>x[1]).filter(x=>x!=='glazing');
const shown = [...nav.split('export const RulesTAB_GROUPS')[1].split('export const CatalogTABS')[0].matchAll(/'(\w+)'/g)].map(x=>x[1]);
assert.deepEqual(shown.sort(),ruleKeys.sort());
console.log('Assembly sections, 12 rule pages, material filters and pending tabs OK');
