import {terms,fold,inDayRange} from './model.mjs?v=hill';

const $=id=>document.getElementById(id);
const topic=$('chart-topic'), query=$('chart-query'), all=$('chart-all');
const duration=$('chart-days'), order=$('chart-order');
const rows=[...document.querySelectorAll('.chart li')].map(node=>({
  node, days:Number(node.dataset.days), text:terms(node.textContent+' '+node.dataset.terms+' '+node.dataset.topic).join(' ')
}));
const home=!!document.querySelector('.quick-search');
const params=new URLSearchParams(location.search);
for(const [key,field] of [['topic',topic],['duration',duration],['lawOrder',order]]) {
  if([...field.options].some(o=>o.value===params.get(key))) field.value=params.get(key);
}
query.value=(params.get('law')||'').slice(0,120);
let starters=home && !topic.value && !query.value && !duration.value && !params.has('allLaws');

function draw(update) {
  const input=fold(query.value);
  const bill=/\b(?:bill\s+)?([cs])\s*-?\s*(\d+[a-z]?)\b/;
  const match=input.match(bill);
  const words=terms(input.replace(bill,' '));
  let count=0;
  for(const {node,text,days} of rows) {
    node.hidden=(starters && node.dataset.starter!=='1') ||
      !inDayRange(days,duration.value) ||
      (topic.value!=='' && node.dataset.topic!==topic.value) ||
      (match && !fold(node.dataset.terms).startsWith(match[1]+'-'+match[2]+' ')) ||
      !words.every(word=>text.includes(word));
    if(!node.hidden) count++;
  }
  $('chart-count').textContent=count ? 'Showing '+count+' of '+rows.length+' featured laws.' :
    'No featured laws match. Clear the filters or try the full bill search.';
  all.hidden=count===rows.length && !query.value && !topic.value && !duration.value && !home;
  all.textContent=home && !starters && !topic.value && !query.value && !duration.value ?
    'Show the starting examples' : 'Show all '+rows.length+' laws';
  if(update) {
    const url=new URL(location.href);
    for(const [key,value] of [['topic',topic.value],['law',query.value],['duration',duration.value],['lawOrder',order.value],['allLaws',home && !starters && !topic.value && !query.value && !duration.value?'1':'']]) {
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    url.hash='familiar';
    history.replaceState(null,'',url);
    document.dispatchEvent(new Event('lawfilter'));
  }
}
function arrange() {
  const direction=order.value==='slow'?-1:1;
  const chart=$('familiar').querySelector('ol');
  chart.replaceChildren(...[...rows].sort((a,b)=>direction*(a.days-b.days)).map(r=>r.node));
}
order.addEventListener('change',()=>{arrange();draw(true);});
if (order.value) arrange();
for(const field of [topic,query,duration])field.addEventListener('input',()=>{starters=false;draw(true);});
all.addEventListener('click',()=>{
  starters=home && !starters && !topic.value && !query.value && !duration.value;
  topic.value=query.value=duration.value='';
  draw(true);
});
$('chart-controls').hidden=false;
draw(false);
