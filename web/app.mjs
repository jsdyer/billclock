import {featuredNames,number, selectRows, sourceLink, outcome, ordered, summary} from './model.mjs?v=clock2';
import {compareBills} from './compare.mjs?v=clock2';
const base = new URL('./', import.meta.url);
const $ = id => document.getElementById(id);
const group=$('group'), facet=$('facet'), query=$('query'), status=$('status');
const fmt=n=>n.toLocaleString('en-CA');
const take=20;
let page=0;
async function fetchJSON(path) {
  const response = await fetch(new URL(path, base));
  if (!response.ok) throw new Error('Download failed');
  return response.json();
}
function el(tag,text) {
  const node=document.createElement(tag);
  if (text !== undefined) node.textContent=text;
  return node;
}
function link(title,url) {
  const a=el('a',title);
  a.href=url;
  return a;
}
function search(params) {
  const url=new URL(base);
  url.search=new URLSearchParams(params);
  url.hash='matches';
  return url;
}
function unit(n) { return fmt(n)+(n===1?' day':' days'); }
function record(row,cfg,maximum) {
  const code=number(row), session=row[1];
  const item=el('li');
  const detail=search({group:session,q:code});
  const title=el('h3');
  title.append(link(row[0],detail));
  item.append(el('small','Session '+session+' · '+row[2]),title);
  const featured=[...cfg.comparison,...cfg.otherStories].find(([s,n])=>s===session && n===code);
  if(featured) item.append(el('p','Featured as “'+featured[2]+'”'));
  const timed=Number.isInteger(row[9]);
  const result=row[5]?'Became law'+(timed?(row[9]===0?' the same day':' in '+unit(row[9])):'')
    : row[3]==='Bill defeated'?'Defeated':'No royal assent date recorded';
  item.append(el('strong',result));
  if (timed) {
    const track=el('span'),mark=el('i');
    track.className=row[9]===0?'track zero':'track'; track.setAttribute('aria-hidden','true');
    mark.style.width=(100*row[9]/maximum)+'%';
    track.append(mark); item.append(track);
  }
  item.append(el('p','First reading '+(row[4]||'date unavailable')+' · Royal assent '+(row[5]||'not recorded')));
  if (!timed && row[5]) item.append(el('p','The available dates do not establish an elapsed time.'));
  if (!row[5] || row[3]!=='Royal assent received') {
    item.append(el('p','Recorded status · '+row[3]));
    if (!row[5] && session!==cfg.sessions[0] && row[3]!=='Bill defeated')
      item.append(el('small','This earlier session ended. A similar proposal in another session has its own record.'));
  }
  const origin=code.startsWith('S')?'Senate':'House of Commons';
  const other=origin==='Senate'?'House of Commons':'Senate';
  const more=el('details'),dl=el('dl');
  more.append(el('summary','Time between readings'));
  ['First to second reading in the '+origin,'Second to third reading in the '+origin,
    'Third reading in the '+origin+' to third reading in the '+other].forEach((label,i)=>{
    const value=row[i+6];
    dl.append(el('dt',label),el('dd',Number.isInteger(value)?unit(value):'Unknown'));
  });
  more.append(dl,el('small','Each interval needs both dates. Amendments and further votes can affect timing. The total uses first reading and assent directly.'));
  const links=el('nav');
  links.append(link('Open Parliament’s bill history',sourceLink(row[10])),link('Link to this bill',detail),
    link('Find '+code+' across sessions',search({q:code})));
  const compare=el('div');
  compare.className='send-to';
  for (const i of [0,1]) {
    const button=el('button',i?'Set as bill B':'Set as bill A');
    button.type='button';
    button.className='light';
    button.dataset.key=session+'/'+code;
    button.dataset.pick=i;
    compare.append(button);
  }
  item.append(compare);
  const related=cfg.connections[session+'/'+code];
  if (related) links.append(link(related[0],sourceLink(related[1])));
  if (session+'/'+code==='45-1/C-5') links.append(link('Compare the timeline with votes',cfg.voteComparison));
  item.append(more,links);
  return item;
}
async function main() {
  const [cfg,index]=await Promise.all([fetchJSON('config.json'),fetchJSON('data/index.json')]);
  const rows=(await Promise.all(index.groups.map(g=>fetchJSON('data/'+g.file)))).flat();
  group.add(new Option('All sessions since 2001',''));
  for (const {label} of [...index.groups].reverse()) {
    const years=rows.filter(r=>r[1]===label).flatMap(r=>[r[4],r[5]]).filter(Boolean).map(d=>d.slice(0,4)).sort();
    const span=[...new Set([years[0],years.at(-1)].filter(Boolean))].join('–');
    const [parliament,session]=label.split('-');
    group.add(new Option((span?span+' · ':'')+parliament+'-'+session+(label===cfg.sessions[0]?' (latest)':''),label));
  }
  facet.add(new Option('All bill types',''));
  for (const type of [...new Set(rows.map(r=>r[2]))].sort()) facet.add(new Option(type,type));
  const fields={group,facet,q:query,outcome:$('outcome'),sort:$('sort')};
  const params=new URLSearchParams(location.search);
  for (const [key,field] of Object.entries(fields)) {
    const value=params.get(key)??(key==='group'&&!params.size?cfg.defaultGroup:'');
    if (field===query || [...field.options].some(o=>o.value===value)) field.value=value;
  }
  const names=featuredNames(cfg);
  let found=[];
  function draw() {
    const versions=$('versions');
    versions.replaceChildren();
    versions.hidden=true;
    if (found.length>1 && found.every(r=>number(r)===number(found[0]))) {
      versions.append(el('strong',number(found[0])+' appears in different sessions. Choose the bill by its title.'));
      for (const row of found) {
        versions.append(link(row[1]+' · '+row[0].split(' · ').slice(1).join(' · '),search({group:row[1],q:number(row)})));
      }
      versions.hidden=false;
    }
    const longest=found.reduce((n,r)=>Math.max(n,r[9]||0),0);
    const timed=found.filter(r=>Number.isInteger(r[9])).length;
    $('rows').replaceChildren(...found.slice(page*take,(page+1)*take).map(r=>record(r,cfg,longest||1)));
    $('selection').textContent=[query.value.trim(),...[group,facet,$('outcome'),$('sort')].map(f=>f.selectedOptions[0].text)].filter(Boolean).join(' · ');
    status.textContent=found.length?fmt(found.length)+' matching '+(found.length===1?'bill':'bills')+
      (found.length>take?' · Showing '+fmt(page*take+1)+'–'+fmt(Math.min((page+1)*take,found.length)):'')+
      ' · '+(index.checked_at?'Source checked '+index.checked_at.slice(0,10):'Offline edition'):'No matches. Try fewer words or clear the filters to search all sessions.';
    $('cohort').textContent=summary(found,cfg.sessions[0])+
      (timed?' Bars compare days from first reading to assent. The longest here is '+unit(longest)+'. A dot means the same day.':'')+
      (['slow','fast'].includes($('sort').value)&&timed<found.length?' Bills without a known duration come last.':'');
    $('prev').disabled=page===0;
    $('next').disabled=(page+1)*take>=found.length;
  }
  function filter(update) {
    page=0;
    found=ordered(selectRows(rows,query.value,facet.value,2,r=>(!group.value||r[1]===group.value)&&outcome(r,$('outcome').value),names),$('sort').value);
    if (update) {
      const url=new URL(base);
      const previous=new URL(location.href);
      for (const key of ['topic','law','allLaws','duration','lawOrder','billA','billB','stage']) if(previous.searchParams.has(key)) url.searchParams.set(key,previous.searchParams.get(key));
      for (const [key,field] of Object.entries(fields)) if (field.value.trim()) url.searchParams.set(key,field.value.trim());
      if (!group.value) url.searchParams.set('scope','all');
      url.hash='find';history.replaceState(null,'',url);markSection();
    }
    draw();
  }
  for (const control of [group,facet,$('outcome'),$('sort')]) control.onchange=()=>filter(true);
  $('form').onsubmit=e=>{e.preventDefault();filter(true);location.hash='matches';$('matches').focus();};
  $('clear').onclick=()=>{
    group.value=facet.value=query.value=$('outcome').value='';
    $('sort').value='new';filter(true);query.focus();
  };
  for (const [id,step] of [['prev',-1],['next',1]]) $(id).onclick=()=>{page+=step;draw();status.focus();};
  compareBills(rows,cfg,index,markSection);
  filter(false);
  if(['#matches','#find','#examples','#familiar','#sources','#other-bills'].includes(location.hash))
    $(location.hash.slice(1)).scrollIntoView();
}
main().catch(()=>{status.textContent='Could not load all sessions. Reload to retry or open the saved guides below.';});

function markSection(){
  const links=[...document.querySelectorAll('.sections a')];
  const hash=['#familiar','#examples','#find'].includes(location.hash)?location.hash:
    location.hash==='#matches'?'#find':'#compare';
  links.forEach(link=>link.classList.toggle('current',link.hash===hash));
}
window.addEventListener('hashchange',markSection);
document.addEventListener('lawfilter',markSection);
markSection();
