let page=0,historyData=null;
const labels2=['Unixzeit','Lokal / s','Mit Position','Distanz km','Gain dB','Noise dBFS','Stark %','CPU °C','Satelliten','Positionen im Fenster','Signal dBFS','Samples verworfen','Ingestion','Empfang aktiv','Signal minus Noise · dB','Lokal/s je Ziel mit Position'];
const panel=(title,body)=>'<article><h2>'+esc(title)+'</h2>'+body+'</article>';
const metrics=items=>'<div class="metrics">'+items.map(x=>metric(...x)).join('')+'</div>';
const duo=items=>'<section class="grid duo">'+items.join('')+'</section>';
const gridTable=(head,rows)=>'<div style="overflow:auto"><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const stamp2=t=>new Date(t*1000).toLocaleString('de-DE',{timeZone:'@ZONE@',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
[...$('tabs').children].forEach((b,i)=>b.onclick=()=>{page=i;for(let a of $('tabs').children)a.classList.toggle('on',a===b);$('analysis').hidden=!i||i===5;$('geo').hidden=i!==5;if(i===5){if(selected&&tracks.has(selected)){chosen=selected;selected='';$('lookup').value=''}refreshMap();if(!lastLoad&&mode==='live'&&$('span').value==='900'&&$('archive').textContent!=='Abbrechen')archive()}$('livepane').hidden=!!i;report();if(!i)render()});
$('hours').onchange=report;
function slice2(){let a=historyData.series;return a.filter(x=>x[0]>a.at(-1)[0]-3600*+$('hours').value)}
$('csv').onclick=()=>{
 let file=new Blob(['\ufeff'+[labels2,...slice2()].map(row=>row.map(x=>typeof x==='number'?String(x).replace('.',','):x??'').join(';')).join('\n')],{type:'text/csv'});
 let a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=(mode==='demo'?'Demo-':'')+'@HOST@-'+$('hours').value+'h.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
function plot2(rows,k){
 let v=rows.filter(x=>num(x[k]));if(!v.length)return panel(labels2[k],'<small>Keine Messwerte</small>');
 let y=v.map(x=>x[k]),lo=Math.min(...y),hi=Math.max(...y),t=rows.at(-1)[0],start=t-3600*+$('hours').value;
 let d='',prev=0;
 for(let a of v){
 let x=600*(a[0]-start)/(t-start),p=hi===lo?65:120-110*(a[k]-lo)/(hi-lo);
 d+=(a[0]-prev>65?'M':'L')+x.toFixed(2)+' '+p.toFixed(2)+'h.3';prev=a[0]
 }
 let col=k%2?'var(--accent)':'var(--blue)';
 return panel(labels2[k],'<div class="line"><strong style="color:'+col+'">'+fmt(rows.at(-1)[k],1)+'</strong><small>Min '+fmt(lo,1)+' · Ø '+fmt(y.reduce((a,b)=>a+b)/y.length,1)+' · Max '+fmt(hi,1)+'</small></div><svg data-column="'+k+'" class="trend" viewBox="0 0 600 130" preserveAspectRatio="none"><path d="M0 10H600 M0 65H600 M0 120H600 M150 0V130 M300 0V130 M450 0V130" stroke="var(--rule)"/><path d="'+d+'" stroke="'+col+'" fill="none" stroke-linecap="round" stroke-width="2"/></svg><div class="line"><small>'+stamp2(start)+'</small><small class="tip">'+stamp2(t)+'</small></div>')
}
function rose(a){
 let max=Math.max(50,Math.ceil(Math.max(...a.sectors)/50)*50);
 let svg='<svg viewBox="-185 -185 370 370" fill="none" stroke="var(--rule)">';
 for(let r=1;r<=4;r++)svg+='<circle r="'+r*38+'"/>';
 a.sectors.forEach((v,i)=>{svg+='<path d="M0 0V-152" transform="rotate('+10*i+')"/>';if(v)svg+='<path transform="rotate('+(10*i+5)+')" fill="var(--accent)" fill-opacity=".52" d="M0 0 L-13 -151H13Z" style="transform:rotate('+(i*10+5)+'deg) scale('+v/max+')"><title>'+i*10+'° · '+fmt(v,1)+' km</title></path>'});
 return '<div id="rose">'+svg+'<g stroke="none" fill="var(--ink)" text-anchor="middle"><text y="-164">N</text><text x="169" y="5">O</text><text y="176">S</text><text x="-169" y="5">W</text></g></svg></div><small>Außenring '+max+' km · 10° pro Sektor · Norden oben</small>'
}
function report(){
 if(!page||page===5)return;
 const h=historyData,o=$('output');$('period').hidden=page!==1||!h;
 if(!h?.series?.length){$('asof').textContent='';o.innerHTML=panel('Noch keine Messreihe','Der Dienst radar2 erzeugt jede Minute eine Messung. Offline steht die Demo unter „Datenquelle“ bereit.');return}
 let t=h.local.time;
 $('asof').textContent=(mode==='demo'?'Demo · ':Math.abs(t-now())>180?'Veraltet · ':'')+'Stand '+stamp2(t)+' · @ZONE@ · '+fmt(h.series.length)+' Minutenwerte';
 if(page===1){
 let rows=slice2();o.innerHTML=duo([1,2,3,4,5,10,14,15,6,9,7,8,11].map(k=>plot2(rows,k)));
 o.querySelectorAll('.trend').forEach(el=>el.onpointermove=e=>{let b=el.getBoundingClientRect(),at=t-Math.round((1-(e.clientX-b.left)/b.width)*+$('hours').value*60)*60;
 let row=rows.find(x=>x[0]===at);el.parentNode.querySelector('.tip').textContent=stamp2(at)+' · '+fmt(row?.[+el.dataset.column],2)});
 }else if(page===2){
 let a=h.day,b=h.daily;
 o.innerHTML=duo([panel('Empfang der letzten 24 Stunden',rose(a)),panel('Entfernungen · 24 h',gridTable(['km','Kennungen','Min. Höhe (m)'],a.bins.map(([n,v],i)=>[['0–10','10–50','50–100','100–200','200–300','300–400','400–500','≥ 500'][i],fmt(n),fmt(v)]))+'<p class="mut">Jede Kennung zählt pro Band einmal. Stichproben im Minutentakt, bekannte MLAT-, TIS-B- und ADS-R-Quellen ausgenommen.</p>'),panel('Heute · Ortszeit',metrics([['Kennungen mit Position',fmt(b.ids)],...[['far','Weitester Kontakt','km'],['low','Niedrigste Höhe','m'],['speed','Schnellstes Flugzeug','km/h'],['run','Längste Messfolge','Minutenwerte']].map(([k,l,u])=>{let r=b.best[k];return [l,r?r[1]+' · '+unit(r[0],u,k==='far'?1:0)+' · '+clock(r[2]):'–']}),['Rufzeichenpräfixe',(b.prefix||[]).map(x=>x.join(' × ')).join(' · ')||'–'],['Häufigste Typen',b.types.map(x=>x.join(' × ')).join(' · ')||'–']])),panel('Richtungen · 24 h','<div style="max-height:300px;overflow:auto">'+gridTable(['Sektor','Max. km','Min. Höhe (m)'],a.sectors.map((d,i)=>[i*10+'–'+(i+1)*10+'°',fmt(d||null,1),fmt(a.lows[i])]))+'</div>')])
 }else if(page===3){
 const status=v=>v==null?'–':v?'Ja':'Nein';
 o.innerHTML=duo([h.local,h.peer].map((x,i)=>{
 if(!x)return panel('Zweite Station','Keine aktuellen Vergleichsdaten. Verbindung zwischen den Pis prüfen.');
 let m=x.metrics;
 return panel(x.name,'<div class="line"><small>'+stamp2(x.time)+'</small><span class="tag '+(Math.abs(now()-x.time)>180?'warn':'good')+'">'+(mode==='demo'?'Demo':Math.abs(now()-x.time)>180?'Veraltet':'Minutenwert')+'</span></div>'+metrics([['Empfang aktiv',status(m[13])],['Flugzeuge mit Position',fmt(m[2])],['Meldungen/s',fmt(m[1],1)],['Gain',unit(m[4],'dB',1)],['Noise',unit(m[5],'dBFS',1)],['Tagesmaximum',unit(x.max,'km',1)],['CPU',unit(m[7],'°C',1)],['RTL-USB',status(x.rtl)],['Ingestion',status(m[12])],['GeoSigner',status(x.geo)],['Satelliten',fmt(m[8])],['Aktiv / erfasste Minuten',x.ok+' / '+x.coverage],['Abdeckung der letzten 24 h',unit(x.coverage/14.4,'%',1)]])+(i&&mode==='live'?'<a href="@PEER@/radar2/index.html">Andere Station öffnen ↗</a>':''))
 }))+'<p class="mut">Zeiten in @ZONE@. Tagesmaximum ab Mitternacht am jeweiligen Standort. Aktiv bedeutet aktuelle Flugzeugdatei und verarbeitete Samples.</p>'
 }else{
 let a=h.health;
 o.innerHTML=duo([panel('Wingbits · Journal der letzten 24 h',metrics([['Heartbeat fehlgeschlagen',fmt(a.hb)],['Letzter Fehler',a.last?stamp2(a.last):'–'],['HTTP 401 beim Heartbeat',fmt(a.auth)],['Signaturfehler',fmt(a.sign)],['NATS wiederverbunden',fmt(a.recon)]])),panel('USB und Beast · Port 30015',metrics([['Verbindungen',fmt(a.connections),a.connections===1?'good':'warn'],['Empfangswarteschlange',unit(a.queue,'Byte')],['USB-Ereignisse · Boot, max. 24 h',fmt(a.usb)],['Pi · get_throttled',a.throttle||'–']]))])+'<p class="mut">„–“ steht für fehlende Daten oder Leserechte. Gezählt werden sichtbare Logzeilen. USB umfasst alle Geräte. Die lokale Verbindung bestätigt keinen erfolgreichen Heartbeat.</p>'
 }
}
function example(){
 let t=Math.floor(now()/60)*60,series=Array.from({length:10080},(_,i)=>{let v=12+7*Math.sin(i/224)+2*Math.cos(i/7);return [t-60*(10079-i),v*9,v|0,250+v*6,39+Math.round(v/5),-31+Math.sin(i/10),v*.8,40+v/3,14+Math.round(v/4),Math.round(v*80),-9+Math.cos(i/7),0,true,true,22,v*9/(v|0)]});
 let day={sectors:Array.from({length:36},(_,i)=>250-160*Math.cos(.175*i)+35*Math.sin(2*i)),lows:Array(36).fill(400),bins:Array.from({length:8},(_,i)=>[75-i*10,120*i*i]),ids:241,types:[['A320',42],['B738',28]],best:{far:[412,'DEMO1',t],low:[115,'DEMO2',t],speed:[940,'DEMO3',t],run:[41,'DEMO4',t]}};
 let local={name:'@NAME@',metrics:series.at(-1),time:t,max:412,coverage:1440,ok:1438,geo:true,rtl:true};
 return {series,local,peer:{...local,name:'@OTHER@',metrics:[t,315,38,280,36,-32,7,44,21,1400,-7,0,true,true]},day,daily:day,health:{hb:1,last:t-600,auth:1,sign:1,recon:2,connections:1,queue:0,usb:0,throttle:'0x0'}}
}
