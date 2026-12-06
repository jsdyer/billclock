import {terms,fold} from './model.mjs';

const $=id=>document.getElementById(id);
const topic=$('chart-topic'), query=$('chart-query'), all=$('chart-all');
const rows=[...document.querySelectorAll('.chart li')].map(node=>({
  node, text:terms(node.textContent+' '+node.dataset.terms+' '+node.dataset.topic).join(' ')
}));
const home=!!document.querySelector('.quick-search');
const params=new URLSearchParams(location.search);
if ([...topic.options].some(o=>o.value===params.get('topic'))) topic.value=params.get('topic');
query.value=(params.get('law')||'').slice(0,120);
let starters=home && !topic.value && !query.value && !params.has('allLaws');

function draw(update) {
  const input=fold(query.value);
  const bill=/\b(?:bill\s+)?([cs])\s*-?\s*(\d+[a-z]?)\b/;
  const match=input.match(bill);
  const words=terms(input.replace(bill,' '));
  let count=0;
  for(const {node,text} of rows) {
    node.hidden=(starters && node.dataset.starter!=='1') ||
      (topic.value!=='' && node.dataset.topic!==topic.value) ||
      (match && !fold(node.dataset.terms).startsWith(match[1]+'-'+match[2]+' ')) ||
      !words.every(word=>text.includes(word));
    if(!node.hidden) count++;
  }
  $('chart-count').textContent=count ? 'Showing '+count+' of '+rows.length+' featured laws.' :
    'No featured laws match. Clear the topic or try the full bill search.';
  all.hidden=count===rows.length && !query.value && !topic.value && !home;
  all.textContent=home && !starters && !topic.value && !query.value ?
    'Show the starting examples' : 'Show all '+rows.length+' laws';
  if(update) {
    const url=new URL(location.href);
    for(const [key,value] of [['topic',topic.value],['law',query.value],['allLaws',home && !starters && !topic.value && !query.value?'1':'']]) {
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    url.hash='familiar';
    history.replaceState(null,'',url);
  }
}
for(const field of [topic,query])field.addEventListener('input',()=>{starters=false;draw(true);});
all.addEventListener('click',()=>{
  starters=home && !starters && !topic.value && !query.value;
  topic.value=query.value='';
  draw(true);
});
$('chart-controls').hidden=false;
draw(false);
