"""Render searchable inputs, edition summaries and canonical result pages offline."""
from decimal import Decimal
from html import escape
import json
from datetime import date
from pathlib import Path
from statistics import median
import shutil
from urllib.parse import urlencode
from xml.etree import ElementTree as ET
from search_metadata import add_search_metadata

ROOT=Path(__file__).resolve().parents[1]
def esc(value):return escape(str(value),quote=True)
def link(url,text):return f'<a href="{esc(url)}">{esc(text)}</a>'
def fmt(value):return f'{value:,}' if isinstance(value,int) else str(value)
def read(path):return json.loads(path.read_bytes())
def match(row,p,c):
    return (not p.get('group') or row[1]==p['group']) and (not p.get('facet') or str(row[c['facetIndex']]).casefold()==p['facet'].casefold()) and all(w in ' '.join(map(str,row[:-1])).casefold() for w in p.get('q','').casefold().split()) and (p.get('where') is None or row[p['where'][0]]==p['where'][1])

def highlights(rows,c):
    if not rows: return 'No matching records in this edition.'
    slug=c['id']
    if slug=='billclock':
        parts=[]
        if all(r[1] != c['sessions'][0] for r in rows):
            passed = sum(bool(r[5]) for r in rows)
            parts.append(f'{passed:,} of {len(rows):,} bills received royal assent ({100 * passed / len(rows):.1f}%).')
        for i,stage in [(6,'first to second reading'),(9,'first reading to royal assent')]:
            values=[r[i] for r in rows if isinstance(r[i],int)]
            if values: parts.append(f'The median from {stage} was {median(values):g} days across {len(values):,} bills with both dates.')
        return ' '.join(parts)
    if slug=='researchgrants':
        year=max(r[2] for r in rows)
        period=[r for r in rows if r[2]==year]
        total=sum(Decimal(r[7]) for r in period)
        return f'In fiscal year {year}, NSERC recorded {len(period):,} expenditures totalling CAD {total:,.2f} for this selection.'
    if slug=='pollutantledger':
        return f'{len(rows):,} facilities have reported releases in this selection. Their earliest release year is {min(r[6] for r in rows)} and their latest is {max(r[7] for r in rows)}.'
    if slug=='saraatlas':
        return f'This selection contains {len(rows):,} Schedule 1 entries, including separately listed populations. {sum(bool(r[6]) for r in rows):,} have a dated assessment matched in the Parks Canada export.'
    if slug=='consultationwatch':
        dates=sorted(r[4] for r in rows if r[4])
        if rows[0][1]=='Accepting input' and all(r[1]=='Accepting input' for r in rows) and dates:return f'{len(rows):,} consultations are accepting input in this capture. The earliest stated deadline is {dates[0]}.'
        return f'{len(rows):,} register entries match. Departments marked {sum(r[6]=="Recorded as published" for r in rows):,} of these as having a published report.'
    if slug=='terminalpulse':
        return ' '.join(f'{r[1]} in {r[3]}: {fmt(r[4])}. Change from the comparable 2019 period: {r[6] or "unavailable"}.' for r in rows[:2])
    return f'{len(rows):,} district results match across {len({r[1] for r in rows})} election editions. Candidate totals and the winning margin refer to each edition’s boundaries.'

def number(row):
    return row[0].split(' · ')[0]

def search(base,params):
    return base+'?'+urlencode(params)+'#matches'

def bill_link(base,row,label=None):
    return link(search(base,dict(group=row[1],q=number(row))),label or row[0])

def chart(base,rows,c,checked):
    index={}
    for row in rows:
        index.setdefault((row[1],number(row)),[]).append(row)
    seen=set()
    def lookup(session,code):
        key=(session,code)
        matches=index.get(key,[])
        if key in seen or len(matches)!=1:
            raise ValueError(f'Expected one example for {session} {code}')
        seen.add(key)
        return matches[0]
    selected=[]
    for i,(session,code,short,topic,aliases) in enumerate(c['comparison']):
        row=lookup(session,code)
        if not isinstance(row[9],int) or row[9]<0 or row[9]!=(date.fromisoformat(row[5])-date.fromisoformat(row[4])).days:
            raise ValueError('Check example dates for '+code)
        selected.append((row,short,topic,aliases,i<8))
    selected.sort(key=lambda pair: pair[0][9])
    maximum=max(1,selected[-1][0][9])
    bars=[]
    for row,short,topic,aliases,starter in selected:
        days=row[9]
        url=search(base,dict(group=row[1],q=number(row)))
        track="track zero" if days==0 else "track"
        terms=esc(' '.join([row[0],row[1],aliases]))
        bars.append(f'<li data-topic="{esc(topic)}" data-terms="{terms}" data-starter="{int(starter)}" data-days="{days}"><a class="bar" href="{esc(url)}">'
                    f'<span>{esc(short)} <small>{esc(number(row))} · {esc(row[5][:4])}</small></span>'
                    f'<span class="{track}" aria-hidden="true"><i style="width:{100*days/maximum:.4f}%"></i></span>'
                    f'<strong>{fmt(days)} {"day" if days==1 else "days"}</strong></a></li>')
    options=''.join(f'<option>{esc(topic)}</option>' for topic in sorted({r[2] for r in selected}))
    others=[]
    unmeasured=[]
    for session,code,short,aliases in c['otherStories']:
        row=lookup(session,code)
        if isinstance(row[9],int):
            raise ValueError('Move newly timed example to comparison: '+code)
        outcome=('Royal assent '+row[5]+'. First reading date unavailable in this session record.' if row[5]
                 else 'No assent recorded in this session. Last recorded status · '+row[3]+'.')
        if (session,code)==('43-2','C-218'):
            outcome+=' Parliament reinstated the sports betting bill from the previous session.'
        others.append('<li>'+bill_link(base,row,short)+f' · {esc(code)} · session {esc(session)}<br>{esc(outcome)}</li>')
        unmeasured.append(row)
    html=(f'<section class="chart panel" id="familiar"><p class="eyebrow">Featured laws</p><h2>How long did these bills take?</h2>'
          '<p>Choose a topic or a time range. Select a bar to see the bill’s stages.</p>'
          '<div id="chart-controls" hidden><label>Topic<select id="chart-topic"><option value="">All topics</option>'+options+'</select></label>'
          '<label>Find a featured law<input id="chart-query" type="search" placeholder="Try O Canada"></label>'
          '<label>Time to assent<select id="chart-days"><option value="">Any duration</option>'
          '<option value="same">Same day</option><option value="short">1–30 days</option>'
          '<option value="medium">31–180 days</option><option value="long">181–365 days</option>'
          '<option value="over">366+ days</option></select></label>'
          '<label>Sort by time<select id="chart-order"><option value="">Shortest first</option>'
          '<option value="slow">Longest first</option></select></label>'
          f'<button type="button" id="chart-all">Show all {len(bars)} laws</button></div>'
          '<p id="chart-count" role="status"></p>'
          f'<p>Calendar days from first reading to royal assent. A dot means same-day assent. The longest bar spans {fmt(maximum)} days across all topics. Years show assent.</p>'
          '<ol>'+''.join(bars)+'</ol>'
          '<small>Selected laws · Parliament of Canada, LEGISinfo · '+esc(checked)+'</small></section>'
          '<section id="other-bills" class="panel"><h2>What happened to these bills?</h2>'
          '<p>These records lack one or both dates needed for a bar. A missing date can also occur for a bill that became law. Open the bill for its history.</p><ul>'
          +''.join(others)+'</ul></section>')
    return html,[r[0] for r in selected]+unmeasured

def records_table(base,rows,c):
    items=[]
    for row in rows:
        extra=c['connections'].get(row[1]+'/'+number(row))
        links=link(row[10],'Parliament’s history')
        if extra:
            links+='<br>'+link(extra[1],extra[0])
        outcome='Became law' if row[5] else 'No assent date recorded'
        if row[1]+'/'+number(row)=='45-1/C-5':
            links+='<br>'+link(c['voteComparison'],'Compare the timeline with votes')
        items.append('<tr><td>'+bill_link(base,row)+'<br>Session '+esc(row[1])+' · '+esc(row[2])+
                     '<br>'+links+'</td><td>'+outcome+'<br>'+esc(row[3])+'</td><td>'+esc(row[4] or 'Unknown')+
                     '</td><td>'+esc(row[5] or 'None recorded')+'</td><td>'+esc(fmt(row[9]) if isinstance(row[9],int) else 'Unknown')+'</td></tr>')
    return ('<div class="scroll" tabindex="0" role="region" aria-label="Bill dates"><table><thead><tr>'
            '<th>Bill and sources</th><th>Outcome and recorded status</th><th>First reading</th><th>Royal assent</th>'
            '<th>Elapsed days</th></tr></thead><tbody>'+''.join(items)+'</tbody></table></div>')

def build(root=ROOT):
    web=root/'web'; c=read(web/'config.json');tool=read(root/'tool.json'); snap=read(web/'data/index.json')
    dist=root/'dist'
    if dist.is_symlink():raise ValueError('Unsafe output path')
    if dist.exists():shutil.rmtree(dist)
    shutil.copytree(web,dist)
    allrows=[]
    for group in snap['groups']:
        rows=read(web/'data'/group['file'])
        if len(rows)!=group['count'] or any(r[1]!=group['label'] for r in rows):raise ValueError('Group count or key mismatch')
        allrows.extend(rows)
    if len(allrows)!=snap['count'] or not allrows:raise ValueError('Incomplete snapshot')
    check_label = 'Source checked ' + snap['checked_at'][:10] if snap.get('checked_at') else 'Offline inputs · live check unavailable'
    base='https://coolcode.ca'+tool['url'];paths=[]
    def render(route,title,desc,body):
        paths.append(route); prefix='../'*route.count('/') or './'; target=dist/route;target.mkdir(exist_ok=True,parents=True)
        sources=' · '.join(link(url,label) for label,url in c['sources'])
        related=' · '.join(link(url,label) for label,url in c['related'])
        shell=(web/'page.html').read_text()
        for token,value in {'TITLE':esc(title),'DESCRIPTION':esc(desc),'CSS':prefix+'style.css','NAME':esc(c['name']),'TOOL':base,'BODY':body,'SOURCES':sources,'NOTE':esc(c['note']),'RELATED':related,'SLUG':tool['id'],'EDITION':esc(snap['period'])+' · '+esc(check_label),'SOURCE_REPO':esc(tool['source'])}.items():
            shell=shell.replace('{{'+token+'}}',value)
        if not route:
            shell=shell.replace('</head>','<link rel="preload" as="image" href="./parliament.webp"></head>')
        if route:
            shell=shell.replace('</head>','<link rel="canonical" href="'+base+route+'"></head>')
        else:
            shell=add_search_metadata(shell,tool,category='ReferenceApplication')
        (target/'index.html').write_text(shell)
    comparison,examples=chart(base,allrows,c,check_label)
    chart_title='Compare the time to royal assent for Canadian laws'
    chart_url=base+'results/compare-laws/'
    chart_intro='Find familiar bills by topic, compare time to royal assent and follow proposals that never became law in that session.'
    render('results/compare-laws/',chart_title,chart_intro,
           '<h1>'+chart_title+'</h1><script type="module" src="../../chart.mjs?v=clock2"></script>'+comparison+'<h2>Check the dates</h2>'
           '<p>Subtract the first reading date from the royal assent date. These examples illustrate a range of times. '
           +link(search(base,dict(sort='slow',outcome='timed')),'Rank all bills with both dates')+'.</p>'
           +records_table(base,examples,c)+'<p>'+link(base+'#examples','Try another question')+'</p>')
    def links():
        return '<ul class="pages"><li>'+link(chart_url,chart_title)+'</li>'+''.join('<li>'+link(base+'results/'+p['slug']+'/',p['title'])+'</li>' for p in c['pages'])+'</ul>'
    listings=[]
    for p in c['pages']:
        selected=[r for r in allrows if match(r,p,c)]
        if not selected:raise ValueError('Empty example: '+p['slug'])
        intro=highlights(selected,c)
        query={k:p[k] for k in ['group','facet','q'] if p.get(k)}
        if p.get('where'):query['extra']=p['where'][1]
        if p.get('facet') and selected:query['facet']=selected[0][c['facetIndex']]
        url=search(base,query)
        table=records_table(base,selected[:25],c)
        render('results/'+p['slug']+'/',p['title'],intro or c['description'],'<h1>'+esc(p['title'])+'</h1><p class="intro">'+esc(intro)+'</p><p>'+link(url,'Explore these records')+'</p><p>Showing '+str(min(len(selected),25))+' of '+fmt(len(selected))+' matching records.</p>'+table+'<p>'+link(base+'results/','Browse all saved results')+'</p>')
        listings.append((p,intro))
    directory='<h1>'+esc(c['directoryTitle'])+'</h1><section><h2>'+link(chart_url,chart_title)+'</h2><p>'+chart_intro+'</p></section>'+''.join('<section><h2>'+link(base+'results/'+p['slug']+'/',p['title'])+'</h2><p>'+esc(intro)+'</p></section>' for p,intro in listings)
    render('results/',c['directoryTitle'],c['description'],directory)
    body=(web/'search.html').read_text()
    shortcuts=''.join(link(search('./',params),label) for label,params in c['examples'])
    for token,value in {'CHART':comparison.replace(esc(base+'?'),'./?'),'EXAMPLES':shortcuts,'CHECK':esc(check_label),'HEADING' :esc(c['name']),'DESCRIPTION':esc(c['description']),'GROUP':esc(c['columns'][1]),'FACET':esc(c['columns'][c['facetIndex']]),'EXAMPLE':esc(c['example']),'RESULTS':links(),'TOTAL':fmt(snap['count']),'SNAP':esc(snap['period'])}.items():body=body.replace('{{'+token+'}}',value)
    body=body.replace('<!-- extra-control -->', '<label>'+esc(c['columns'][c['extraFacet']])+'<select id="extra"></select></label>' if 'extraFacet' in c else '')
    body=body.replace('<!-- distance-control -->', (web/'distance.html').read_text() if (web/'distance.html').is_file() else '')
    render('',c['searchTitle'],c['description'],body)
    for name in ['page.html','search.html']:(dist/name).unlink()
    xml=ET.Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in sorted(paths):ET.SubElement(ET.SubElement(xml,'url'),'loc').text=base+path
    ET.ElementTree(xml).write(dist/'sitemap.xml',encoding='utf-8',xml_declaration=True)
    (dist/'.nojekyll').touch()

if __name__=='__main__':build()
