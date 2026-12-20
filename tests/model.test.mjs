import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRows,sourceLink} from '../web/model.mjs';
test('search supports new records, accents, extra words and exact facets',()=>{
 const rows=[['Montréal','QC','2023',51],['Halifax','NS','2025',17],['Other','QC','2025',27]];
 assert.deepEqual(selectRows(rows,'montreal 51','2023',2),[rows[0]]);
 assert.deepEqual(selectRows(rows,'','2025',2),rows.slice(1));
 assert.deepEqual(selectRows(rows,'other','',2),[rows[2]]);
});
test('external source links must use a public web scheme',()=>{
 assert.equal(sourceLink('javascript:alert(1)'),'');
 assert.equal(sourceLink('https://user:pw@example.org/'),'');
 assert.equal(sourceLink('https://example.org/'),'https://example.org/');
});

import {readFileSync} from 'node:fs';
import {number,outcome,ordered,summary} from '../web/model.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../web/'+path,import.meta.url)));
const rows=read('data/index.json').groups.flatMap(g=>read('data/'+g.file));

test('a number matches exactly, with or without the parliamentary prefix punctuation',()=>{
 for(const q of ['C-5','c5','Bill C 5','C‑5']){
   const hits=selectRows(rows,q,'',2);
   assert.ok(hits.length>1);
   assert.ok(hits.every(r=>number(r)==='C-5'));
   assert.equal(hits.filter(r=>r[1]==='45-1').length,1);
 }
});
test('every suggested question opens actual matching bills',()=>{
 for(const [label,p] of read('config.json').examples){
   const hits=selectRows(rows,p.q,p.facet,2,r=>(!p.group||r[1]===p.group)&&outcome(r,p.outcome));
   assert.ok(hits.length,label);
 }
});
test('unknown intervals stay last and same-day assent is a measured zero',()=>{
 const sample=[['','x','','','','','',0,0,''],['','x','','','a','a',0,0,0,0],['','x','','','a','b',0,0,1,1]];
 assert.deepEqual(ordered(sample,'fast').map(r=>r[9]),[0,1,'']);
 assert.deepEqual(ordered(sample,'slow').map(r=>r[9]),[1,0,'']);
 assert.deepEqual(sample.filter(r=>outcome(r,'same')),[sample[1]]);
 assert.match(summary(sample,'y'),/2 of 3 bills received royal assent \(66.7%\).*0.5 calendar days/);
 assert.doesNotMatch(summary(sample,'x'),/%/);
});

import {featuredNames} from '../web/model.mjs';
test('familiar terms find the correct session even where the title omits them',()=>{
 const names=featuredNames(read('config.json'));
 for(const [query,key] of [['same sex marriage','38-1/C-38'],['CASL','40-3/C-28'],['GST holiday','44-1/C-78'],['MAID','42-1/C-14'],['sports gambling','43-2/C-218']]) {
   const matches=selectRows(rows,query,'',2,undefined,names);
   assert.ok(matches.some(row=>row[1]+'/'+number(row)===key),query);
 }
});

import {inDayRange} from '../web/model.mjs';
test('featured duration groups are exhaustive and do not overlap at the edges',()=>{
 const ranges=['same','short','medium','long','over'];
 for(const [day,expected] of [[0,'same'],[1,'short'],[30,'short'],[31,'medium'],[180,'medium'],
      [181,'long'],[365,'long'],[366,'over'],[1291,'over']]){
   assert.deepEqual(ranges.filter(key=>inDayRange(day,key)),[expected]);
 }
 for(const invalid of [null,undefined,-1,1.5]) assert.equal(inDayRange(invalid,''),false);
});
