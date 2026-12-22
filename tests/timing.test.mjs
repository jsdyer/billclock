import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {idOf,intervals,margin,makeIndex,matching,pairCSV} from '../web/timing.mjs';
const json=path=>JSON.parse(readFileSync(new URL('../web/'+path,import.meta.url),'utf8'));
const cfg=json('config.json');
const rows=json('data/index.json').groups.flatMap(g=>json('data/'+g.file));
const list=makeIndex(rows,cfg);
const lookup=new Map(rows.map(row=>[idOf(row),row]));
const get=key=>lookup.get(key);

test('all examples refer to distinct, unambiguous bills',()=>{
  assert.equal(lookup.size,rows.length);
  for(const [label,a,b] of cfg.pairs){
    assert.ok(label&&get(a)&&get(b));
    assert.notEqual(a,b);
  }
});
test('reading intervals, including the final duration, compare on one scale',()=>{
  const a=get('42-1/C-45'),b=get('44-1/C-64');
  assert.deepEqual(intervals(a),[434,56,172,192,14]);
  assert.deepEqual(intervals(b),[224,68,27,129,0]);
  assert.equal(margin(a,b,0),210);
  assert.equal(margin(a,b,1),-12);
  assert.equal(margin(b,a,4),-14);
});
test('incomplete dates are distinct from zero, and negative residuals are suppressed',()=>{
  const a=get('43-1/C-14'),b=get('43-2/C-213');
  assert.deepEqual(intervals(a),[0,0,0,0,0]);
  assert.deepEqual(intervals(b),Array(5).fill(null));
  assert.equal(margin(a,b,1),null);
  const copy=[...get('45-1/C-5')];
  copy[8]=null;
  assert.deepEqual(intervals(copy),[20,10,4,null,null]);
  copy[8]=9;
  assert.equal(intervals(copy)[4],null);
});
test('bill lookup uses exact numbers and sessions, nicknames and dated status',()=>{
  const hits=matching(list,'Bill C 11');
  assert.ok(hits.length>1&&hits.every(x=>x.key.endsWith('/C-11')));
  assert.deepEqual(matching(list,'44-1/C11').map(x=>x.key),['44-1/C-11']);
  assert.deepEqual(matching(list,'session 45-1 Bill C–5').map(x=>x.key),['45-1/C-5']);
  assert.ok(matching(list,'casl','featured').length);
  assert.ok(matching(list,'C-14 43-1','timed').length);
  assert.ok(matching(list,'C-213 43-2','missing').length);
  assert.equal(matching(list,'C-213 43-2','timed').length,0);
});
test('CSV includes source links and escapes unsafe or missing cells',()=>{
  const a=[...get('43-2/C-213')];
  a[0]='C-213 · =1+"2"';
  const text=pairCSV([get('43-1/C-14'),a],'2026-12-21');
  assert.match(text,/"0","0","0","0","0","2026-12-21"/);
  assert.ok(text.includes('"\'=1+""2"""'));
  assert.ok(text.includes('"","","","","","2026-12-21"'));
  assert.ok(text.includes(a[10]));
});
