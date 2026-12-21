const geoData=@GEO@,airDB=@AIR@;
function airline(f){let m=/^([A-Z]{3})[A-Z0-9]/.exec(String(f||'').trim().toUpperCase());return m?airDB[m[1]]||null:null}
const mapCanvas=$('chart'),home=[@LON@,@LAT@],rad=Math.PI/180;
let zoom=1,ox=0,oy=0,tracks=new Map(),pins=[],job=0,chosen='',tip='',lastLoad=0;
function resetMap(){zoom=1;ox=oy=0;paint()}
function resetTracks(){job++;tracks.clear();chosen='';lastLoad=0;tip='';$('lookup').value='';$('archiveState').textContent='';$('archive').textContent='Spuren laden'}
function addTrack(id,f,p){
 let obj=tracks.get(id)||{f:'',pts:[]};if(f)obj.f=f;
 obj.pts.push(...p);tracks.set(id,obj)
}
function livePoints(){
 let t=data.aircraft?.now;
 if(!num(t))return;
 for(let a of display)if(num(a.d)){
 let x=a.x,pt=[t-(x.seen_pos??x.seen??0),x.lat,x.lon,a.ground?0:a.v[3]];
 if(mode==='demo'&&!tracks.has(a.id)){
 let pts=Array.from({length:121},(_,i)=>{let u=(120-i)/120,b=rad*x.track;return [pt[0]-u*840,x.lat-u*Math.cos(b)*1.05+.14*Math.sin(5*u),x.lon-u*Math.sin(b)*1.4,pt[3]]});
 addTrack(a.id,a.v[0],pts)
 }else if(pt[0]>(tracks.get(a.id)?.pts.at(-1)?.[0]??0)+.25)addTrack(a.id,a.v[0],[pt])
 }
 if(mode==='live'&&cycle%30===0)for(let [id,o] of tracks){
 let cut=now()-86400,n=o.pts.findIndex(p=>p[0]>=cut);if(n<0)tracks.delete(id);else if(n>0)o.pts.splice(0,n)
 }
 if(page===5)refreshMap()
}
function visibleTracks(){
 let q=$('lookup').value.trim().toUpperCase(),start=(mode==='live'?now():data.aircraft?.now||now())-Number($('span').value);
 return [...tracks].filter(([id,o])=>o.pts.at(-1)?.[0]>=start&&[id,o.f,airline(o.f)].join(' ').toUpperCase().includes(q))
}
function refreshMap(){
 let list=visibleTracks().sort((a,b)=>a[1].f.localeCompare(b[1].f));
 if(!list.some(([id])=>id===chosen))chosen='';
 let options='<option value="">Alle Flüge ('+list.length+')</option>'+list.map(([id,o])=>'<option value="'+esc(id)+'">'+esc((o.f||id)+' · '+id)+'</option>').join('');
 if(options!==$('plane').dataset.opts){$('plane').innerHTML=options;$('plane').dataset.opts=options}
 $('plane').value=chosen;paint()
}
function pointsIn(o){
 let end=(mode==='live'?now():data.aircraft?.now||now()),start=end-Number($('span').value);
 return o.pts.filter(p=>p[0]>=start&&p[0]<=end+15)
}
async function archive(){
 if(mode!=='live'||location.protocol==='file:'){$('archiveState').textContent='Nur die in der Vorschau oder Datei enthaltenen Positionen sind verfügbar.';return}
 if($('archive').textContent==='Abbrechen'){job++;$('archive').textContent='Spuren laden';$('archiveState').textContent='Laden abgebrochen.';return}
 let seq=++job,start=now()-+$('span').value,failed=0,tmp=new Map(),only=chosen,compact=!chosen&&+$('span').value>=3600;
 $('archive').textContent='Abbrechen';$('archiveState').textContent='Lade Spurverzeichnis …';
 try{
 let base='/radar2/tracks/',index=await requestJSON(base+'index.json','track');
 let keys=Object.keys(index).filter(k=>/^\d+$/.test(k)&&+k+300>=start&&(!only||Object.hasOwn(index[k],only))).sort((a,b)=>b-a);
 for(let [i,k] of keys.entries()){
 if(job!==seq)return;
 $('archiveState').textContent='Lade Zeitblock '+(i+1)+' / '+keys.length;
 try{let part=await requestJSON(base+(compact?'mini':'')+k+'.json','track');
 for(let [id,x] of Object.entries(part)){
 if(only&&only!==id)continue;
 let a=tmp.get(id)||{pts:[],f:x.flight};a.pts.push(...x.p);tmp.set(id,a)
 }
 }catch{failed++}
 }
 if(job!==seq)return;
 for(let [id,a] of tmp){
 let old=tracks.get(id);if(old)a.pts.push(...old.pts);
 let pts=[...new Map(a.pts.map(p=>[p[0],p])).values()].sort((a,b)=>a[0]-b[0]);
 tracks.set(id,{pts,f:old?.f||a.f||id})
 }
 lastLoad=now();$('archiveState').textContent=(keys.length?keys.length-failed+' Zeitblöcke geladen · '+clock(lastLoad):'Keine archivierten Positionen im Zeitraum.')+(failed?' · '+failed+' fehlen':'')+(only?' · Einzelspur '+only:compact?' · Übersicht ca. 15 s · Für Details Flug auswählen und erneut laden':'');refreshMap()
 }catch{if(job===seq)$('archiveState').textContent='Archiv fehlt. Dienst radar2-tracks prüfen.'}
 finally{if(seq===job)$('archive').textContent='Spuren laden'}
}
function paint(){
 if(page!==5)return;
 let w=mapCanvas.clientWidth,h=mapCanvas.clientHeight;if(!w||!h)return;
 let dpr=Math.min(devicePixelRatio,2),c=mapCanvas.getContext('2d'),light=document.documentElement.classList.contains('light');
 mapCanvas.width=w*dpr;mapCanvas.height=h*dpr;c.scale(dpr,dpr);
 let k=Math.min(w,h)*zoom/530,lat=home[1],lng=home[0],sx=k*111.195*Math.cos(lat*rad),sy=k*111.195,X=w/2+ox,Y=h/2+oy;
 function xy(lon,y){return [X+(lon-lng)*sx,Y-(y-lat)*sy]}
 let ink=light?'#21455a':'#d6ecf5',sea=light?'#d4ebf6':'#081b2a',line=light?'#9ebac6':'#284256',land=light?'#ecf0df':'#203749';
 c.fillStyle=sea;c.fillRect(0,0,w,h);
 function path(rows,fill,stroke){
 c.beginPath();for(let r of rows){r.forEach(([x,y],i)=>{let p=xy(x,y);if(i)c.lineTo(...p);else c.moveTo(...p)});if(fill)c.closePath()}
 if(fill){c.fillStyle=fill;c.fill('evenodd')}c.strokeStyle=stroke;c.lineWidth=.85;c.stroke()
 }
 path(geoData.land,land,light?'#94afad':'#446779');c.setLineDash([4,3]);path(geoData.bd,null,light?'#829a93':'#59768a');c.setLineDash([]);
 c.font='11px system-ui';c.textAlign='center';c.lineJoin='round';
 function label(s,x,y,col=ink){c.strokeStyle=sea;c.lineWidth=3;c.strokeText(s,x,y);c.fillStyle=col;c.fillText(s,x,y)}
 let step=[1,2,5,10,20,50,100,200,500].find(t=>k*t>=63)||500;
 $('ruler').textContent=step+' km';$('ruler').style.width=step*k+'px';
 c.strokeStyle=line;c.lineWidth=.8;
 for(let i=1;i<=6;i++){let r=step*k*i;c.beginPath();c.arc(X,Y,r,0,Math.PI*2);c.stroke()}
 let occupied=[],inside=(x,y)=>x>0&&x<w&&y>0&&y<h;
 function place(x,y,s,col){let a=c.measureText(s).width/2+5;if(occupied.some(([u,v,r])=>Math.abs(x-u)<a+r&&Math.abs(y-v)<16))return;occupied.push([x,y,a]);label(s,x,y,col)}
 pins=[];
 if($('apt').checked)for(let [x,y,icao,iata,name,size] of geoData.ports){
 let [u,v]=xy(x,y);if(!inside(u,v)||zoom<[0,1.3,4][size]&&icao!=='GCLB')continue;
 c.fillStyle=light?'#2a6695':'#84bdde';c.fillRect(u-2,v-2,4,4);place(u,v-6,iata||icao,c.fillStyle);pins.push([u,v,'',icao+' · '+name])
 }
 for(let [x,y,s,n] of geoData.cities){let [u,v]=xy(x,y);if(inside(u,v)&&n>60000/zoom)place(u,v,s,light?'#516d72':'#90aabb')}
 c.fillStyle=light?'#c73a50':'#ff8294';c.beginPath();c.arc(X,Y,5,0,Math.PI*2);c.fill();label('@NAME@',X,Y+18);
 let live=new Map(display.map(x=>[x.id,x])),count=0;
 function tint(h){return h==null?'#98acbd':h<1000?'#17bdab':h<5000?'#36a4ff':h<10000?'#b18bf4':'#dc9629'}
 for(let [id,o] of visibleTracks()){
 if(chosen&&id!==chosen)continue;
 let pts=pointsIn(o);if(!pts.length)continue;
 let prev=null;c.lineWidth=chosen?2.3:1.35;
 if($('lines').checked){
 c.globalAlpha=chosen?1:.66;let col='';
 for(let [t,y,x,z] of pts){let [u,v]=xy(x,y),next=tint(z);
 if(next!==col){if(col)c.stroke();c.beginPath();c.strokeStyle=col=next}
 if(prev&&t-prev[0]<=30&&Math.hypot(u-prev[1],v-prev[2])<k*(1+(t-prev[0])*.48)){c.moveTo(prev[1],prev[2]);c.lineTo(u,v)}
 prev=[t,u,v]}
 if(col)c.stroke();c.globalAlpha=1
 }
 let [t,y,x,z]=pts.at(-1),[u,v]=xy(x,y),a=live.get(id);
 if(!inside(u,v))continue;count++;
 pins.push([u,v,id]);c.fillStyle=tint(z);
 if(a&&num(a.d)&&(mode!=='live'||Math.abs(now()-t)<75)){c.save();c.translate(u,v);c.rotate((a.x.track||0)*rad);c.strokeStyle=sea;c.lineWidth=2;let shape=new Path2D('M0 -10 Q2 -10 1.6 -1 L9 3 9 5 1.5 3 1 7 4 9 4 10 0 9 -4 10 -4 9 -1 7 -1.5 3 -9 5 -9 3 -1.6 -1 Q-2 -10 0 -10');c.stroke(shape);c.fill(shape);c.restore()}
 else{c.beginPath();c.arc(u,v,3,0,7);c.fill()}
 if($('names').checked||chosen)place(u,v-13,o.f||id,ink)
 }
 let a=tracks.get(chosen),p=a?pointsIn(a):[];
 $('trackCSV').disabled=!p.length;
 $('infoMap').textContent=tip||(p.length?[a.f||chosen,airline(a.f)||'Betreiber unbekannt',chosen,stamp2(p[0][0])+' – '+stamp2(p.at(-1)[0]),p.length+' Positionen',unit(p.at(-1)[3],'m')].join(' · '):count+' Endpunkte im Bild · Flugzeug oder Flughafen anklicken · Ziehen zum Verschieben');
}
$('lookup').oninput=()=>{chosen=tip='';refreshMap()};
$('plane').onchange=()=>{chosen=$('plane').value;tip='';paint()};
$('archive').onclick=archive;
$('span').onchange=()=>{tip='';refreshMap();$('archiveState').textContent='Für ältere Positionen „Spuren laden“ wählen.'};
for(let key of ['apt','lines','names'])$(key).onchange=paint;
let drag;
mapCanvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,ox,oy];mapCanvas.setPointerCapture(e.pointerId)};
mapCanvas.onpointermove=e=>{if(!drag)return;ox=drag[2]+e.clientX-drag[0];oy=drag[3]+e.clientY-drag[1];paint()};
mapCanvas.onpointercancel=()=>drag=null;
mapCanvas.onpointerup=e=>{
 if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
 let r=mapCanvas.getBoundingClientRect(),dist=p=>Math.hypot(e.clientX-r.left-p[0],e.clientY-r.top-p[1]);
 let hit=pins.filter(p=>dist(p)<15).sort((a,b)=>dist(a)-dist(b))[0];tip=hit?.[3]||'';chosen=hit?.[2]===chosen?'':hit?.[2]||'';refreshMap()
 }drag=null
};
function magnify(f,x=0,y=0){let z=Math.max(.56,Math.min(32,zoom*f));ox=x+(ox-x)*z/zoom;oy=y+(oy-y)*z/zoom;zoom=z;paint()}
$('plus').onclick=()=>magnify(1.5);$('minus').onclick=()=>magnify(1/1.5);$('centerMap').onclick=resetMap;
mapCanvas.onwheel=e=>{e.preventDefault();magnify(e.deltaY<0?1.18:1/1.18,e.offsetX-mapCanvas.clientWidth/2,e.offsetY-mapCanvas.clientHeight/2)};
window.addEventListener('resize',paint);
function download21(name,body){let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([body]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
$('dbsave').onclick=()=>download21('OpenFlights-ODbL.json',JSON.stringify(airDB,null,2));
$('trackCSV').onclick=()=>download21('Spur-'+chosen+'.csv','UTC;Breite;Länge;Höhe_m\n'+pointsIn(tracks.get(chosen)).map(([t,y,x,h])=>[new Date(t*1000).toISOString(),y,x,h].join(';')).join('\n'));
