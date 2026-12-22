// Every number belongs to a parliamentary session. Keep it with the code even
// when two sessions contain bills with identical titles.
import {number,fold,terms,sourceLink} from './model.mjs?v=clock2';

export const idOf = row => row[1]+'/'+number(row);
export const stages = ['Full journey','First to second','Second to third','Between chambers','To royal assent'];
export const explanations = [
  'First reading to royal assent, including weekends and breaks.',
  'From first to second reading in the chamber that introduced each bill.',
  'From second to third reading in the chamber that introduced each bill.',
  'From third reading in the first chamber to third reading in the other chamber.',
  'From third reading in the other chamber to royal assent. Calculated only when all three reading intervals and the total are known.'
];
const known=n=>Number.isInteger(n)&&n>=0;
export function intervals(row) {
  const total=known(row[9])?row[9]:null;
  const parts=row.slice(6,9).map(x=>known(x)?x:null);
  const remaining=total!==null&&parts.every(known)?total-parts[0]-parts[1]-parts[2]:null;
  return [total,...parts,known(remaining)?remaining:null];
}
export function margin(a,b,stage) {
  const first=intervals(a)[stage],second=intervals(b)[stage];
  return known(first)&&known(second)?first-second:null;
}
export function makeIndex(rows,cfg){
  const featured=new Map([...cfg.comparison,...cfg.otherStories].map(x=>[x[0]+'/'+x[1],x]));
  const order=new Map([...featured.keys()].map((k,i)=>[k,i]));
  return rows.map(row=>{
    const key=idOf(row),alias=featured.get(key);
    const name=alias?.[2]||row[0].split(' · ').slice(1).join(' · ')||number(row);
    const text=terms([row[0],row[1],row[2],row[3],...(alias||[])].join(' ')).join(' ');
    return {key,row,name,text,rank:order.get(key)??Infinity};
  }).sort((a,b)=>a.rank-b.rank||b.row[4].localeCompare(a.row[4]));
}
export function matching(index,input,group=''){
  const bills=[],sessions=[];
  const topic=fold(input).replace(/\b(?:session\s+)?(\d{2}-\d)\b/g,
    (_,session)=>{sessions.push(session);return ' ';});
  const words=terms(topic.replace(/\b(?:bill\s+)?([cs])\s*-?\s*(\d+[a-z]?)\b/g,
    (_,letter,n)=>{bills.push((letter+'-'+n).toUpperCase());return ' ';}));
  return index.filter(({row,text,rank})=>{
    if(group==='featured'&&!Number.isFinite(rank))return false;
    if(group==='timed'&&!known(row[9]))return false;
    if(group==='missing'&&row[5])return false;
    return sessions.every(s=>row[1]===s)&&bills.every(b=>number(row)===b)&&words.every(w=>text.includes(w));
  });
}
export function pairCSV(rows,edition){
  const fields=['Session','Bill','Title','Recorded status','First reading','Royal assent','Total days',
    'First to second (days)','Second to third (days)','Between third readings (days)','Last third reading to assent (derived days)','Source checked','LEGISinfo'];
  function cell(value){
    let str=String(value??'');
    if(/^\s*[=+@-]/.test(str))str="'"+str;
    return '"'+str.replaceAll('"','""')+'"';
  }
  return [fields,...rows.map(row=>[row[1],number(row),row[0].split(' · ').slice(1).join(' · '),
    row[3],row[4],row[5],...intervals(row),edition,sourceLink(row[10])])].map(line=>line.map(cell).join(',')).join('\r\n')+'\r\n';
}
