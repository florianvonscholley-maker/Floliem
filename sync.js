/* Speicher: zuerst auf dem Gerät, dann Abgleich mit einem privaten GitHub-Projekt.
   Jeder Eintrag trägt seine letzte Änderungszeit. Beim Zusammenführen gewinnt je Eintrag die neuere Änderung, nie eine ganze Datei. */
const Speicher=(()=>{
const LS='floliem2',ZK='floliem-zugang',API='https://api.github.com',EDOC=p=>p.startsWith('days/')||['app/products','app/foods','app/growth','app/milestones','app/u6'].includes(p);
const shard=p=>p.startsWith('days/')?`daten/${p.slice(5,12)}.json`:'daten/app.json';
let Z={D:{app:{},days:{}},U:{},dirty:{},sha:{},etag:''},zu=null,subs=[],stat={art:'lokal',t:0},horch=()=>{},ver={},lauf=null,nochmal=false,uhr=0,fehl=0;
const lies=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
function laden(){const z=lies(LS),alt=lies('floliem');if(z?.D?.days&&z.U)Z={dirty:{},sha:{},etag:'',...z,D:{app:{},days:{},...z.D}};else if(alt?.days){Z.D={app:alt.app||{},days:alt.days||{}};for(const[c,o]of Object.entries(Z.D))for(const k in o)Z.dirty[shard(c+'/'+k)]=1}zu=lies(ZK);stat.art=zu?.token?'wartet':'lokal'}
function sichern(){try{localStorage.setItem(LS,JSON.stringify(Z))}catch(e){throw Object.assign(new Error('voll'),{code:'quota_exceeded'})}}
const melden=(art,mehr={})=>{stat={...stat,meldung:'',...mehr,art};horch(stat)};
const mx=o=>new Map(Object.entries(o)),feuern=()=>subs.forEach(f=>f());
const jetzt=()=>{const n=Math.max(Date.now(),(Z.max||0)+1);Z.max=n;return n};
const doc=p=>{const[a,b]=p.split('/');return Z.D[a]?.[b]},setze=(p,v)=>{const[a,b]=p.split('/');Z.D[a]={...Z.D[a],[b]:v}};
function geaendert(p){const s=shard(p);Z.dirty[s]=1;ver[s]=(ver[s]||0)+1;sichern();feuern();if(zu?.token){melden('wartet');planen(2500)}}
const mix=(a,b)=>{const r={...a};for(const k in b)r[k]=b[k]&&typeof b[k]=='object'&&!Array.isArray(b[k])&&r[k]&&typeof r[k]=='object'&&!Array.isArray(r[k])?mix(r[k],b[k]):b[k];return r};
/* Daten von GitHub einarbeiten. Gibt zurück, ob hier etwas Neueres liegt. */
function einarbeiten(f,s){let neu=false,voraus=false;const u=f?.u||{},seen=new Set;for(const[p,d]of Object.entries(f?.docs||{})){if(shard(p)!==s||!d||typeof d!=='object')continue;const l=doc(p);if(EDOC(p)){const e={...(l?.e||{})};let ch=!l;for(const id in d.e||{}){const k=p+'|'+id,r=u[k]||0,h=id in e?Z.U[k]||0:-1;seen.add(k);if(r>h){e[id]=d.e[id];Z.U[k]=r;ch=true}else if(h>r)voraus=true}if(ch){const{e:_,...b}=d;setze(p,{...b,...(l?{...l}:{}),e});neu=true}}else{const r=u[p]||0,h=l===undefined?-1:Z.U[p]||0;seen.add(p);if(r>h){setze(p,d);Z.U[p]=r;neu=true}else if(h>r)voraus=true}}
  for(const v of Object.values(u))if(v>(Z.max||0)&&v<Date.now()+864e5)Z.max=v;
  for(const[p]of alleDocs(s)){if(EDOC(p)){for(const id in doc(p).e||{})if(!seen.has(p+'|'+id))voraus=true}else if(!seen.has(p))voraus=true}
  return{neu,voraus}}
const alleDocs=s=>Object.entries(Z.D).flatMap(([c,o])=>Object.entries(o).map(([k,v])=>[c+'/'+k,v])).filter(([p,v])=>shard(p)===s&&v!=null);
function paket(s){const docs={},u={};for(const[p,d]of alleDocs(s).sort((a,b)=>a[0]<b[0]?-1:1)){docs[p]=d;if(EDOC(p)){for(const id in d.e||{})if(Z.U[p+'|'+id])u[p+'|'+id]=Z.U[p+'|'+id]}else if(Z.U[p])u[p]=Z.U[p]}return JSON.stringify({v:1,docs,u},null,1)}
const b64=t=>{const b=new TextEncoder().encode(t);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)},von64=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0)));
class Netz extends Error{}
async function gh(pfad,o={},Zg=zu){let r;try{r=await fetch(API+'/repos/'+encodeURIComponent(Zg.owner)+'/'+encodeURIComponent(Zg.repo)+pfad,{cache:'no-store',...o,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+Zg.token,...o.headers}})}catch{throw new Netz('offline')}
  if(r.status===401)throw Object.assign(new Error('Der Zugang ist abgelaufen oder ungültig. Lege einen neuen Schlüssel an.'),{zugang:1});
  if(r.status===403||r.status===429){const re=r.headers.get('x-ratelimit-remaining')==='0'||r.headers.get('retry-after');if(re)throw new Netz('GitHub bittet um eine Pause');throw Object.assign(new Error('Der Schlüssel darf in diesem Projekt nicht schreiben. Stelle „Contents“ auf „Read and write“.'),{zugang:1})}
  if(r.status>=500)throw new Netz('GitHub antwortet nicht');return r}
async function hole(s){const r=await gh('/contents/'+s);if(r.status===404){delete Z.sha[s];return null}if(!r.ok)throw new Netz('Lesen fehlgeschlagen');const j=await r.json();let t=j.content?von64(j.content):'';if(!t){const q=await gh('/git/blobs/'+j.sha);t=von64((await q.json()).content)}let f;try{f=JSON.parse(t)}catch{throw Object.assign(new Error(`Die Datei ${s} auf GitHub ist beschädigt. Es wurde nichts überschrieben.`),{zugang:1})}return{f,sha:j.sha}}
async function runde(){
  const r=await gh('/contents/daten',{headers:Z.etag?{'If-None-Match':Z.etag}:{}});let neu=false;
  if(r.status===200){const l=await r.json(),tag=r.headers.get('etag')||'';for(const x of l){if(x.type!=='file'||!/^daten\/(app|\d{4}-\d\d)\.json$/.test(x.path)||Z.sha[x.path]===x.sha)continue;const h=await hole(x.path);if(!h)continue;const e=einarbeiten(h.f,x.path);neu||=e.neu;Z.sha[x.path]=h.sha;if(e.voraus)Z.dirty[x.path]=1}Z.etag=tag}
  else if(r.status===404){const q=await gh('');if(q.status===404)throw Object.assign(new Error('Das Projekt wurde nicht gefunden. Prüfe Name und Freigabe des Schlüssels.'),{zugang:1});Z.sha={};Z.etag='';for(const[c,o]of Object.entries(Z.D))for(const k in o)Z.dirty[shard(c+'/'+k)]=1}
  else if(r.status!==304)throw new Netz('Lesen fehlgeschlagen');
  if(neu){sichern();feuern()}
  for(const s of Object.keys(Z.dirty)){for(let i=0;;i++){const v=ver[s]||0,body={message:'Stand vom '+new Date().toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}),content:b64(paket(s)),...(Z.sha[s]?{sha:Z.sha[s]}:{})},p=await gh('/contents/'+s,{method:'PUT',body:JSON.stringify(body)});
    if(p.ok){Z.sha[s]=(await p.json()).content.sha;if((ver[s]||0)===v)delete Z.dirty[s];Z.etag='';break}
    if((p.status===409||p.status===422)&&i<5){const h=await hole(s);if(h){const e=einarbeiten(h.f,s);Z.sha[s]=h.sha;if(e.neu){sichern();feuern()}}await new Promise(a=>setTimeout(a,200*2**i+Math.random()*200));continue}
    if(p.status===404)throw Object.assign(new Error('Das Projekt wurde nicht gefunden oder ist für den Schlüssel nicht freigegeben.'),{zugang:1});throw new Netz('Schreiben fehlgeschlagen')}}
  sichern()}
function abgleich(){if(!zu?.token)return Promise.resolve();if(lauf){nochmal=true;return lauf}clearTimeout(uhr);melden('laeuft');
  return lauf=runde().then(()=>{fehl=0;melden(Object.keys(Z.dirty).length?'wartet':'ok',{t:Date.now()})}).catch(e=>{try{sichern()}catch{}if(e.zugang)melden('zugang',{meldung:e.message});else if(e instanceof Netz){fehl++;melden('offline',{meldung:e.message});planen(Math.min(3e5,5e3*2**fehl))}else{console.error(e);melden('fehler',{meldung:'Unerwarteter Fehler beim Abgleich.'});planen(12e4)}}).finally(()=>{lauf=null;if(nochmal||Object.keys(Z.dirty).length&&stat.art==='wartet'){nochmal=false;planen(1500)}})}
function planen(ms){clearTimeout(uhr);uhr=setTimeout(abgleich,ms)}
return{
  start(cb){laden();horch=cb||horch;navigator.storage?.persist?.().catch(()=>{});addEventListener('online',()=>abgleich());document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'||Object.keys(Z.dirty).length)abgleich()});addEventListener('storage',e=>{if(e.key===LS){laden();feuern()}});setInterval(()=>document.visibilityState==='visible'&&navigator.onLine!==false&&!['zugang'].includes(stat.art)&&abgleich(),45e3);if(zu?.token)abgleich();return this},
  app(cb){const f=()=>cb(mx(Z.D.app),false);subs.push(f);queueMicrotask(f);return()=>subs.splice(subs.indexOf(f),1)},
  days(n,cb){const f=()=>cb(new Map(Object.entries(Z.D.days).sort((a,b)=>a[0]<b[0]?1:-1).slice(0,n)),false);subs.push(f);queueMicrotask(f);return()=>subs.splice(subs.indexOf(f),1)},
  all:async()=>mx(Z.D.days),
  async set(p,v){setze(p,JSON.parse(JSON.stringify(v)));Z.U[p]=jetzt();geaendert(p)},
  async merge(p,v,base){const t=jetzt();setze(p,mix(doc(p)||base||{},JSON.parse(JSON.stringify(v))));for(const id in v.e||{})Z.U[p+'|'+id]=t;geaendert(p)},
  async verbinden(o){const r=await gh('',{},o);if(r.status===404)throw new Error('Das Projekt wurde nicht gefunden. Prüfe den Namen und ob du es beim Schlüssel ausgewählt hast.');const j=await r.json();if(!j.private)throw new Error('Dieses Projekt ist öffentlich. Aus Schutz für die Daten verbindet die App nur private Projekte.');zu={owner:j.owner.login,repo:j.name,token:o.token};localStorage.setItem(ZK,JSON.stringify(zu));Z.sha={};Z.etag='';sichern();await abgleich();if(stat.art==='zugang'){const m=stat.meldung;this.trennen();throw new Error(m)}if(stat.art==='offline')throw new Error('Keine Verbindung zu GitHub. Versuche es gleich noch einmal.')},
  trennen(){zu=null;localStorage.removeItem(ZK);clearTimeout(uhr);melden('lokal')},
  abgleich,get status(){return{...stat,offen:Object.keys(Z.dirty).length,repo:zu?`${zu.owner}/${zu.repo}`:''}},get leer(){return!Z.D.app.profile}
}})();
if(typeof module!=='undefined')module.exports=Speicher;
