export function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en-CA')
    .replace(/[‐‑–—]/g, '-').replace(/[’]/g, "'");
}

export const number = row => row[0].split(' · ')[0];

export const terms = value => fold(value).replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
export function featuredNames(cfg) {
  return new Map([...cfg.comparison,...cfg.otherStories].map(([session,code,...labels])=>
    [session+'/'+code,labels.join(' ')]));
}

export function selectRows(rows, query, facet, facetIndex, extra = () => true, names = null) {
  const words = fold(query).replace(/\b([cs])\s*-?\s*(\d+[a-z]?)\b/g, '$1-$2')
    .replace(/\bbill\s+(?=[cs]-\d)/g, '').trim().split(/\s+/u).filter(Boolean);
  return rows.filter(row => {
    if ((facet && String(row[facetIndex]) !== facet) || !extra(row)) return false;
    const alias = names?.get(row[1]+'/'+number(row)) || '';
    const text = fold(row.filter(cell => !/^https?:\/\//i.test(cell)).join(' ')+' '+alias);
    const plain=alias ? terms(text).join(' ') : '';
    return words.every(word => /^[cs]-\d+[a-z]?$/.test(word) ? fold(number(row)) === word : text.includes(word) || (alias && terms(word).length>0 && plain.includes(terms(word).join(' '))));
  });
}

export function outcome(row, choice) {
  switch (choice) {
    case 'law': return !!row[5];
    case 'missing': return !row[5];
    case 'defeated': return row[3] === 'Bill defeated';
    case 'timed': return Number.isInteger(row[9]);
    case 'same': return row[9] === 0;
    default: return true;
  }
}

export function ordered(rows, order) {
  const timed = ['slow','fast'].includes(order), index = timed ? 9 : 4;
  const direction = ['old','fast'].includes(order) ? 1 : -1;
  return [...rows].sort((a,b) => {
    const x=a[index], y=b[index];
    const known = v => timed ? Number.isInteger(v) : !!v;
    if (!known(x) || !known(y)) return Number(known(y)) - Number(known(x));
    return direction * (x < y ? -1 : x > y ? 1 : 0);
  });
}

export function summary(rows, latest) {
  const fmt=n=>n.toLocaleString('en-CA');
  if (!rows.length) return '';
  const passed=rows.filter(r=>r[5]).length;
  const current=rows.some(r=>r[1]===latest);
  const parts=[current
    ? fmt(passed)+' of '+fmt(rows.length)+' matching bills have an assent date in this edition. This includes the latest session, so outcomes can change.'
    : fmt(passed)+' of '+fmt(rows.length)+' bills received royal assent ('+(100*passed/rows.length).toFixed(1)+'%).'];
  const times=rows.map(r=>r[9]).filter(Number.isInteger).sort((a,b)=>a-b);
  if (times.length) {
    const median=(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2;
    parts.push(times.length===1 ? 'One bill has both dates.' :
      'Among the '+fmt(times.length)+' bills with both dates, the median (middle) time was '+fmt(median)+' calendar days.');
  }
  return parts.join(' ');
}

export function sourceLink(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function inDayRange(days, range) {
  if (!Number.isInteger(days) || days < 0) return false;
  switch (range) {
    case 'same': return days === 0;
    case 'short': return days >= 1 && days <= 30;
    case 'medium': return days >= 31 && days <= 180;
    case 'long': return days >= 181 && days <= 365;
    case 'over': return days > 365;
    default: return true;
  }
}
