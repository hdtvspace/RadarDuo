"""One-second aircraft.json snapshots, atomic five-minute chunks."""
import json,os,time,tempfile,sys,re
from pathlib import Path
src=Path(os.environ.get('READSB','/run/readsb'))/'aircraft.json'
out=Path(sys.argv[1])/'tracks'
out.mkdir(exist_ok=True)
def load(p):
    try:return json.loads(p.read_bytes())
    except (OSError,ValueError):return {}
def write(name,obj):
    with tempfile.NamedTemporaryFile('w',dir=out,delete=False) as f:
        json.dump(obj,f,separators=(',',':'),allow_nan=False)
    os.chmod(f.name,0o644)
    os.replace(f.name,out/(str(name)+'.json'))
def summary(chunk):
    return {i:[v['flight'],v['p'][-1][0],len(v['p'])] for i,v in chunk.items() if v['p']}
def publish(slot,chunk):
    write(slot,chunk)
    overview={}
    for i,x in chunk.items():
        pts=x['p']
        mini=[]
        for pt in pts:
            if not mini or pt[0]-mini[-1][0]>=15:mini.append(pt)
        if mini and mini[-1]!=pts[-1]:mini.append(pts[-1])
        overview[i]=dict(flight=x['flight'],p=mini)
    write('mini'+str(slot),overview)
    index[str(slot)]=summary(chunk)
index=load(out/'index.json')
slot=None
last=0
while True:
    ts=int(time.time())
    if slot!=ts//300*300:
        if slot is not None and chunk:
            publish(slot,chunk)
        slot=ts//300*300
        chunk=load(out/(str(slot)+'.json'))
        last=0
    data=load(src)
    if abs(data.get('now',0)-ts)<15:
        for x in data.get('aircraft',[]):
            i=str(x.get('hex','')).upper()
            if not re.fullmatch('~?[0-9A-F]{6}',i) or x.get('seen_pos',0)>15:continue
            if not all(isinstance(x.get(k),(float,int)) for k in ('lat','lon')):continue
            if abs(x['lat'])>90 or abs(x['lon'])>180:continue
            t=round(data['now']-x.get('seen_pos',0),1)
            r=chunk.setdefault(i,dict(flight='',p=[]))
            r['flight']=(x.get('flight') or '').strip() or r['flight']
            h=x.get('alt_baro',x.get('alt_geom'))
            if not r['p'] or t>r['p'][-1][0]+.25:
                r['p'].append([t,round(x['lat'],5),round(x['lon'],5),round(h*.3048) if isinstance(h,(float,int)) else 0 if h=='ground' else None])
    if ts-last>=60 or os.getenv('APS_ONCE'):
        if chunk:
            publish(slot,chunk)
        for f in out.glob('[0-9]*.json'):
            if f.stem.isdigit() and int(f.stem)+300<ts-86400:
                index.pop(f.stem,None)
                (out/('mini'+f.name)).unlink(missing_ok=True)
                f.unlink(missing_ok=True)
        write('index',index)
        last=ts
    if os.getenv('APS_ONCE'):break
    time.sleep(1)
