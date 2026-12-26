// Pure UI helpers; no production calculations or writes.
const normalize = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/№/g, ' ').replace(/\s+/g, ' ').trim();
export const matchesWords = (hay, query) => normalize(query).split(/\s+/).filter(Boolean).every(w => normalize(hay).includes(w));
const created = (a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || (+b.id||0)-(+a.id||0);
export function sortJobs(jobs, mode) {
  return [...jobs].sort((a,b) => {
    if(mode === 'oldest') return -created(a,b);
    if(mode !== 'due') return created(a,b);
    const done = Number(a.status === 'done') - Number(b.status === 'done');
    if(done) return done;
    return String(a.due_date || '9999-12-31').localeCompare(String(b.due_date || '9999-12-31')) || created(a,b);
  });
}
export function boardUnitMatches(hay, pct, query, mode) {
  return matchesWords(hay, query) && (mode === 'all' || (mode === 'done' ? pct === 100 : pct < 100));
}
