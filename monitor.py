#!/usr/bin/env python3
"""Read-only monitoring. Run as a regular user, never as a web CGI."""
import os, re, time, json, shutil, socket, subprocess, tempfile, sys
from pathlib import Path
def read(path):
    try:return Path(path).read_text().strip()
    except OSError:return ''
def run(*args):
    try:
        p=subprocess.run(args,capture_output=True,text=True,timeout=8)
        return re.sub(r'\x1b\[[0-9;]*m','',p.stdout).strip()
    except (OSError,subprocess.TimeoutExpired):return ''
def rtl():
    base=Path('/sys/bus/usb/devices')
    if not base.is_dir():return None
    return any(read(dev/'idVendor')=='0bda' and read(dev/'idProduct') in ('2832','2838') for dev in base.iterdir())
def cpu():
    v=list(map(int,read('/proc/stat').splitlines()[0].split()[1:9]))
    return sum(v),v[3]+v[4]
def wing():
    s=run('wingbits','status')
    def ok(label):
        for line in s.splitlines():
            if label.lower() in line.lower():
                val=line.split(':',1)[-1].strip()
                if re.match(r'^(OK|Connected)\b',val,re.I):return True
                if re.search('fail|error|disconnect|not |offline|inactive|unavailable',val,re.I):return False
        return None
    sat=re.search(r'(\d+)\s+satellit',s,re.I)
    state=run('systemctl','is-active','wingbits.service')
    return dict(time=int(time.time()),service=state=='active' if state else ok('Wingbits Service'),
                beast=ok('Data Input'),ingest=ok('Wingbits Ingestion'),geo=ok('Geosigner'),
                satellites=int(sat[1]) if sat else None)
import sqlite3,math,urllib.request,datetime,zoneinfo,collections
cfg=json.loads(Path(sys.argv[1]).read_text())
out=Path(sys.argv[2])
root=Path(os.getenv('READSB','/run/readsb'))
db=sqlite3.connect('history.sqlite')
db.execute('create table if not exists minutes(t integer primary key, metrics text, planes text)')
def save(name,obj):
    with tempfile.NamedTemporaryFile('w',dir=out,delete=False) as fp:
        json.dump(obj,fp,separators=(',',':'),allow_nan=False)
    os.chmod(fp.name,0o644)
    os.replace(fp.name,out/(name+'.json'))
def load(name,age):
    try:
        o=json.loads((root/(name+'.json')).read_text())
        if abs(o['now']-time.time())<age:return o
    except (ValueError,OSError,KeyError,TypeError):pass
    return {}
def snapshot():
    a=load('aircraft',15)
    rows=[]
    for x in a.get('aircraft',[]):
        if x.get('seen',0)>60 or x.get('seen_pos',0)>60 or 'lat' not in x or 'lon' not in x or not x.get('hex'):continue
        y,z,d=map(math.radians,[cfg['lat'],x['lat'],x['lon']-cfg['lon']])
        u=math.sin((y-z)/2)**2+math.cos(y)*math.cos(z)*math.sin(d/2)**2
        km=round(12742*math.asin(math.sqrt(min(1,u))),1)
        b=math.degrees(math.atan2(math.sin(d)*math.cos(z),math.cos(y)*math.sin(z)-math.sin(y)*math.cos(z)*math.cos(d)))%360
        alt=x.get('alt_baro',x.get('alt_geom'))
        rows.append([x['hex'],(x.get('flight') or '').strip() or x['hex'],x.get('t'),km,int(b/10),round(alt*.3048) if isinstance(alt,(float,int)) else None,round(x.get('gs',0)*1.852),x.get('type')])
    return rows if a else None
def logs(unit):
    args=['-u','wingbits.service'] if unit else ['-k']
    raw=run('journalctl','--no-pager','--since','24 hours ago','-o','short-unix',*args)
    return [l for l in raw.splitlines() if re.match(r'^\d+\.',l)]
def health():
    lines=logs(True)
    kernel=logs(False)
    def count(pattern,src=lines):
        return sum(bool(re.search(pattern,l,re.I)) for l in src) if src else None
    h=[l for l in lines if 'Failed to send heartbeat' in l]
    ss=run('ss','-tn','state','established','sport = :30015')
    q=[int(m) for m in re.findall(r'^\s*(\d+)\s+\d+\s+',ss,re.M)]
    return dict(last=int(float(h[-1].split()[0])) if h else None,hb=len(h) if lines else None,
      auth=count(r'heartbeat.*401'),sign=count('failed to add signature'),recon=count('NATS reconnected'),
      usb=count(r'usb .*?(reset .*speed|error -71|disconnect|unable to enumerate)',kernel),
      connections=len(q) if ss else None,queue=sum(q) if ss else None,throttle=run('vcgencmd','get_throttled').split('=')[-1])
def aggregate(history):
    sectors=[0]*36
    lows=[None]*36
    bins=[{} for _ in range(8)]
    ids={};best={};streak={};prefix={}
    for t,rows in history:
        for i,name,typ,d,b,h,s,kind in rows:
            if kind in ('mlat','tisb_icao','adsr_icao','tisb_other','adsr_other'):continue
            if re.match('^[A-Z]{3}[0-9]',name):prefix[i]=name[:3]
            ids[i]=typ or ids.get(i)
            sectors[b]=max(d,sectors[b])
            j=sum(d>=limit for limit in [10,50,100,200,300,400,500])
            band=bins[j]
            band.setdefault(i,None)
            if h!=None:
                band[i]=min(h,band[i] if band[i]!=None else h)
                lows[b]=min(h,lows[b] if lows[b]!=None else h)
            prev,n=streak.get(i,(0,0))
            n=n+1 if t-prev==60 else 1
            streak[i]=(t,n)
            for k,v in [('far',d),('low',h),('speed',s or None),('run',n)]:
                if v!=None and (k not in best or (v<best[k][0] if k=='low' else v>best[k][0])):best[k]=[v,name,t]
    types=collections.Counter(x for x in ids.values() if x)
    return dict(prefix=collections.Counter(prefix.values()).most_common(5),sectors=sectors,lows=lows,bins=[[len(b),min((v for v in b.values() if v!=None),default=None)] for b in bins],ids=len(ids),best=best,types=types.most_common(5))
def record(data,t):
    rows=snapshot()
    st=load('stats',150)
    m=st.get('last1min',{})
    l=m.get('local',{})
    n=sum(l.get('accepted',[]))
    dur=m.get('end',0)-m.get('start',0)
    rate=round(n/dur,2) if dur else None
    cnt=len(rows) if rows!=None else None
    dist=max((x[3] for x in rows or []),default=None)
    metrics=[t,rate,cnt,dist,st.get('gain_db'),l.get('noise'),round(100*l['strong_signals']/n,2) if n and 'strong_signals' in l else None,data['temp'],data['wingbits'].get('satellites'),m.get('position_count_total'),l.get('signal'),l.get('samples_dropped'),data['wingbits'].get('ingest'),bool(rows!=None and l.get('samples_processed',0)>0)]
    signal,noise=l.get('signal'),l.get('noise')
    metrics.extend([round(signal-noise,2) if signal is not None and noise is not None else None,round(rate/cnt,2) if cnt and rate!=None else None])
    with db:
        db.execute('insert or replace into minutes values(?,?,?)',(t,json.dumps(metrics),json.dumps(rows)))
        db.execute('delete from minutes where t<=?',(t-604800,))
        db.execute('update minutes set planes=null where t<=? and planes is not null',(t-86400,))
    day=[(k,json.loads(v) or []) for k,v in db.execute('select t,planes from minutes where t>? and t<=? order by t',(t-86400,t))]
    series=[json.loads(r[0]) for r in db.execute('select metrics from minutes where t<=? order by t',(t,))]
    a=aggregate(day)
    today=datetime.datetime.fromtimestamp(t,zoneinfo.ZoneInfo(cfg['zone'])).replace(hour=0,minute=0,second=0,microsecond=0).timestamp()
    daily=aggregate([(k,r) for k,r in day if k>=today])
    recent=[r for r in series if r[0]>t-86400]
    info=dict(name=cfg['name'],time=t,metrics=metrics,coverage=len(recent),ok=sum(1 for r in recent if len(r)>13 and r[13] is True),max=daily['sectors'] and max(daily['sectors']) or None,rtl=data['rtl'],geo=data['wingbits'].get('geo'))
    save('summary',info)
    peer=None
    if cfg.get('peer'):
        try:
            with urllib.request.urlopen(cfg['peer']+'/radar2/summary.json',timeout=3) as sock:
                other=json.loads(sock.read(8192))
                if isinstance(other,dict) and isinstance(other.get('metrics'),list):peer=other
        except Exception as e:print('Peer:',type(e).__name__,flush=True)
    save('history',dict(series=series,day=a,daily=daily,local=info,peer=peer,health=health()))
last=cpu()
wb={}
minute=0
while True:
    if time.time()-wb.get('time',0)>=60:
        try:
            old=Path('/var/www/html')/'adsb-data'/'station.json'
            prior=json.loads(old.read_text())['wingbits']
            wb=prior if abs(time.time()-prior['time'])<100 else wing()
        except (KeyError,ValueError,TypeError,OSError):wb=wing()
        sync=run('timedatectl','show','-p','NTPSynchronized','--value')
        decoder=run('systemctl','is-active','readsb.service')
    time.sleep(2 if not (out/'station.json').exists() else 5)
    now=cpu()
    usage=round(100*(1-(now[1]-last[1])/max(1,now[0]-last[0])),1)
    last=now
    mem={line.split(':')[0]:int(line.split()[1]) for line in read('/proc/meminfo').splitlines()}
    disk=shutil.disk_usage('/')
    temp=read('/sys/class/thermal/thermal_zone0/temp')
    data=dict(time=int(time.time()),host=socket.gethostname(),cpu=usage,
              temp=round(int(temp)/1000,1) if temp.isdigit() else None,
              ram=round(100*(1-mem['MemAvailable']/mem['MemTotal']),1),
              disk=round(100*disk.used/disk.total,1),uptime=int(float(read('/proc/uptime').split()[0])),
              rtl=rtl(),wingbits=wb,kernel=os.uname().release,ntp=sync,decoder=decoder)
    save('station',data)
    t=int(time.time()//60)*60
    if t!=minute:
        record(data,t)
        minute=t
    if os.getenv('APS_ONCE')=='1':break
