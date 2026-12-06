"""Measure elapsed calendar days between recorded parliamentary stages."""
from datetime import datetime, timezone
import json
from store_data import publish

def day(value):
    if not value or value.startswith('0001'): return None
    # LEGISinfo exports a date at midnight UTC as the previous evening
    # with an eastern offset. The official bill history uses the UTC day.
    stamp=datetime.fromisoformat(value)
    return (stamp.astimezone(timezone.utc) if stamp.tzinfo else stamp).date()

def elapsed(start, end):
    return (end-start).days if start and end and end>=start else ''

def collect(source, config, stage):
    rows = []
    for session in config['sessions']:
        data=json.loads(source.get('bill'+session+'.json',config['inputs']['session']+session).read_bytes().decode('utf-8-sig'))
        if not data or any(f"{r['ParliamentNumber']}-{r['SessionNumber']}" != session for r in data):
            raise ValueError('Unexpected LEGISinfo session '+session)
        for r in data:
            origin='House' if r['IsHouseBill'] else 'Senate'
            other='Senate' if origin=='House' else 'House'
            def reading(chamber,stage): return day(r.get('Passed'+chamber+stage+'ReadingDateTime'))
            first=reading(origin,'First'); second=reading(origin,'Second'); third=reading(origin,'Third'); otherthird=reading(other,'Third')
            assent=day(r['ReceivedRoyalAssentDateTime'])
            reference=r['NumberCode']
            title=r['ShortTitleEn'] or r['LongTitleEn'] or reference
            kind=r['BillDocumentTypeNameEn'] or 'Unclassified'
            rows.append([reference+' · '+title,session,kind,r['StatusNameEn'] or r['LatestCompletedMajorStageNameEn'] or 'Unspecified',str(first or ''),str(assent or ''),elapsed(first,second),elapsed(second,third),elapsed(third,otherthird),elapsed(first,assent),'https://www.parl.ca/legisinfo/en/bill/'+session+'/'+reference.lower()])
    rows.sort(key=lambda r:r[4], reverse=True)
    return rows,'Parliamentary sessions '+config['sessions'][-1]+' through '+config['sessions'][0]

if __name__=='__main__': publish(collect)
