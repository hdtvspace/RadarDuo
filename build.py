from pathlib import Path
import sys,json,re,zoneinfo
cfg=json.loads(Path(sys.argv[1]).read_text())
zoneinfo.ZoneInfo(cfg['zone'])
assert -90<=cfg['lat']<=90 and -180<=cfg['lon']<=180
assert re.fullmatch(r'https?://[a-zA-Z0-9.:-]+',cfg['peer'])
base=Path(__file__).parent
html=(base/'template.html').read_text().replace('@CODE@',(base/'report.js').read_text())
html=html.replace('@MAP@',(base/'map.html').read_text()).replace("source('live');setInterval", (base/'map.js').read_text()+"\nsource('live');setInterval")
def embed(name):
    return json.dumps(json.loads((base/(name+'.json')).read_text()),ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
html=html.replace('@AIR@',embed('airlines')).replace('@GEO@',embed('north' if cfg['lat']>40 else 'south'))
for k,v in cfg.items():
    if k!='peer' and not re.fullmatch(r'[\w. /+-]+',str(v)):raise ValueError(k)
    html=html.replace('@'+k.upper()+'@',str(v))
assert not re.search('@[A-Z]+@',html)
Path(sys.argv[2]).write_text(html)
