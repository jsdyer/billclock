import {number,sourceLink} from './model.mjs?v=clock2';
import {idOf,intervals,margin,stages,explanations,makeIndex,matching,pairCSV} from './timing.mjs?v=clock2';
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-CA');
const days=n=>fmt(n)+(n===1?' day':' days');
const day=new Intl.DateTimeFormat('en-CA',{dateStyle:'medium',timeZone:'UTC'});
const date=d=>d?day.format(new Date(d+'T00:00Z')):'Missing';
function el(tag,text,style){
  const node=document.createElement(tag);
  if(style)node.className=style;
  if(text!=null)node.textContent=text;
  return node;
}
function button(label,style,action){
  const b=el('button',label,style);
  b.type='button';b.onclick=action;
  return b;
}
export function compareBills(rows,cfg,index,markSection) {
  const library=makeIndex(rows,cfg);
  const lookup=new Map(library.map(item=>[item.key,item]));
  const presets=(cfg.pairs||[]).filter(([,a,b])=>lookup.has(a)&&lookup.has(b));
  const params=new URLSearchParams(location.search);
  const keys=['billA','billB'];
  const pair=keys.map((k,i)=>lookup.get(params.get(k))||lookup.get(presets[0]?.[i+1])||library[i]);
  if(!pair[1])return;
  const dialog=$('choose'),input=$('choose-input'),filter=$('choose-filter'),results=$('choices');
  let slot=0;
  let stage=Number(params.get('stage'));
  if(!Number.isInteger(stage)||stage<0||stage>=stages.length)stage=0;
  const choices=presets.map(([label,a,b])=>button(label,'preset',()=>{
    pair[0]=lookup.get(a);pair[1]=lookup.get(b);stage=0;paint(true);
  }));
  $('pairs').append(...choices);
  const tabs=stages.map((label,i)=>{
    const tab=button(label,'phase phase-'+i,()=>{stage=i;paint(true);});
    if(i)tab.prepend(el('i'));
    return tab;
  });
  $('phases').append(...tabs);
  function address(){
    const url=new URL('./',import.meta.url);
    keys.forEach((k,i)=>url.searchParams.set(k,pair[i].key));
    if(stage)url.searchParams.set('stage',stage);
    url.hash='compare';
    return url;
  }
  function showOptions(){
    const list=matching(library,input.value,filter.value);
    let count=0;
    results.replaceChildren();
    $('option-count').textContent=list.length?fmt(list.length)+(list.length===1?' bill':' bills')+
      (list.length>50?' · Refine your search or load more.':''):'No matches. Try a bill number, another topic or all bills.';
    function more(){
      const start=count;
      for(const item of list.slice(start,start+50)){
        const r=item.row;
        const b=button('','choice',()=>{
          dialog.close();
          setBill(item,slot);
        });
        const title=el('span');
        title.append(el('b',item.name),el('small',number(r)+' · Session '+r[1]+' · '+r[2]));
        b.append(title,el('span',Number.isInteger(r[9])?days(r[9]):r[3],'outcome'));
        b.disabled=item===pair[1-slot];
        if(b.disabled)b.lastChild.textContent='Already selected';
        results.append(b);count++;
      }
      if(count<list.length)results.append(button('Load more','light',event=>{
        event.currentTarget.remove();more();
      }));
      if(start>0)results.children[start].focus();
    }
    more();results.scrollTop=0;
  }
  function choose(i){
    slot=i;
    $('choose-title').textContent='Choose bill '+(i?'B':'A');
    input.value=filter.value='';showOptions();
    dialog.showModal();input.focus();
  }
  function setBill(item,i){
    if(pair[1-i]===item)pair[1-i]=pair[i];
    pair[i]=item;
    paint(true);
    $('change-'+i).focus({preventScroll:true});
    $('compare').scrollIntoView();
  }
  $('dismiss').onclick=()=>dialog.close();
  input.oninput=filter.onchange=showOptions;
  input.onkeydown=e=>{
    if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button:enabled')?.focus();}
    if(e.key==='Enter'&&!e.isComposing&&results.childElementCount===1){
      // Selection restores focus to the opener. Don't activate it again with Enter.
      e.preventDefault();
      results.firstChild.click();
    }
  };
  results.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    const options=[input,...results.querySelectorAll('button:enabled')];
    e.preventDefault();
    options[options.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)]?.focus();
  };
  function paint(update){
    const values=pair.map(item=>intervals(item.row));
    const scale=Math.max(1,...values.map(v=>v[stage]??0));
    choices.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(pair.every((item,j)=>item.key===presets[i][j+1]))));
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===stage)));
    $('phase-note').textContent=explanations[stage];
    pair.forEach(({row:r,name},i)=>{
      const c=$('change-'+i),n=values[i][stage];
      c.onclick=()=>choose(i);
      c.setAttribute('aria-label','Choose bill '+(i?'B':'A')+', currently '+name+', '+r[1]+' '+number(r));
      c.querySelector('b').textContent=name;
      const card=c.closest('article');
      const official=card.querySelector('.source');
      official.textContent=number(r)+' · Session '+r[1]+' ↗';
      official.href=sourceLink(r[10]);
      official.setAttribute('aria-label','Parliament’s history for '+number(r)+' in session '+r[1]);
      const stat=card.querySelector('.value');
      stat.textContent=n===null?'Unknown':days(n);
      stat.classList.toggle('missing',n===null);
      const meta=card.querySelector('.dates');
      meta.textContent=r[5]?date(r[4])+' → '+date(r[5]):(r[4]?date(r[4])+' · ':'')+r[3];
      const bar=card.querySelector('.duration');
      bar.replaceChildren();
      if(n===null){
        const absent=r[5]?'Incomplete dates':r[3]==='Bill defeated'?'Bill defeated':'No assent recorded';
        bar.append(el('span',stage?'Missing interval':absent,'unmeasured'));
      }else if(n===0){
        bar.append(el('span','Same day','instant'));
      }else{
        const fill=el('div',null,'fill');
        fill.style.width=100*n/scale+'%';
        const split=!stage&&values[i][4]!==null;
        (split?[1,2,3,4]:[stage]).forEach(j=>{
          const part=values[i][j];
          if(!part)return;
          const segment=el('i',null,'phase-'+j);
          segment.style.flex=part+' 0 0%';
          segment.title=stages[j]+' · '+days(part);
          segment.append(el('span',fmt(part),part<100?'short':part<1000?'medium':'long'));
          fill.append(segment);
        });
        bar.append(fill);
      }
      const info=$('detail-'+i);
      info.replaceChildren(el('h3',number(r)+' · '+r[1]),el('p',r[0].split(' · ').slice(1).join(' · ')),
        el('p',r[2]+' · '+r[3]));
      const chamber=number(r).startsWith('S')?'Senate':'House of Commons';
      const other=chamber==='Senate'?'House of Commons':'Senate';
      const dl=el('dl');
      const labels=['First reading to assent','First to second in the '+chamber,'Second to third in the '+chamber,
        'Third in the '+chamber+' to third in the '+other,'Third in the '+other+' to assent'];
      labels.forEach((label,j)=>{
        dl.append(el('dt',label),el('dd',values[i][j]===null?'Unknown':days(values[i][j])));
      });
      info.append(dl);
    });
    const d=margin(pair[0].row,pair[1].row,stage);
    const a=pair.map(({row:r,name})=>name.length>38||pair[0].name===pair[1].name?number(r)+' ('+r[1]+')':name);
    $('difference').textContent=d===null?'The dates needed to compare these times are incomplete. See the recorded stages below.':
      d===0?'Both bills took the same time for this comparison.':
      a[d>0?0:1]+' took '+days(Math.abs(d))+' longer than '+a[d>0?1:0]+'.';
    $('pair-message').textContent='';
    $('manual-link').hidden=true;
    $('pair-share').href=address();
    if(update){
      const url=new URL(location.href);
      keys.forEach((k,i)=>url.searchParams.set(k,pair[i].key));
      if(stage)url.searchParams.set('stage',stage);else url.searchParams.delete('stage');
      url.hash='compare';history.replaceState(null,'',url);markSection();
      $('invalid-pair').hidden=true;
    }
  }
  $('pair-share').onclick=async event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const url=address().href;
    try{
      await navigator.clipboard.writeText(url);
      if(address().href===url)$('pair-message').textContent='Link copied';
    }catch{
      if(address().href!==url)return;
      const field=$('manual-link');
      field.value=url;field.hidden=false;field.select();
      $('pair-message').textContent='Copy the selected link';
    }
  };
  $('pair-csv').onclick=()=>{
    const download=el('a');
    download.href=URL.createObjectURL(new Blob([pairCSV(pair.map(item=>item.row),index.checked_at||'')],{type:'text/csv;charset=utf-8'}));
    download.download='bill-clock-'+pair.map(item=>item.key.replace('/','-')).join('-')+'.csv';
    download.click();setTimeout(()=>URL.revokeObjectURL(download.href),1000);
  };
  if(keys.some(k=>params.has(k)&&!lookup.has(params.get(k)))||pair[0]===pair[1]){
    pair[0]=lookup.get(presets[0]?.[1])||library[0];pair[1]=lookup.get(presets[0]?.[2])||library[1];
    $('invalid-pair').hidden=false;
  }
  $('rows').addEventListener('click',e=>{
    const btn=e.target.closest('button[data-pick]');
    if(btn)setBill(lookup.get(btn.dataset.key),Number(btn.dataset.pick));
  });
  paint(false);
  $('compare').hidden=false;
  $('compare-link').hidden=false;
  if(location.hash==='#compare')$('compare').scrollIntoView();
}
