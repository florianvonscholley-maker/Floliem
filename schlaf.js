/* Schlafmodell der Baby-App. Reine Rechenfunktionen, damit sich jede Vorhersage an alten Daten nachprüfen lässt.
   1. Wachphasen werden als Verhältnis zum Altersrichtwert gemerkt. So bleiben ältere Werte brauchbar, während das Kind wächst.
   2. Sechs einfache Verfahren schätzen die nächste Wachphase. Wer zuletzt besser lag, zählt mehr. Kein Ausreißer kann das Ergebnis kippen.
   3. Das Zeitfenster kommt aus den eigenen Fehlern der Vergangenheit, nicht aus einer festen Minutenzahl.
   4. Bleibt das Kind länger wach, rechnet das Fenster mit: Nur Verläufe, die noch möglich sind, zählen weiter. */
const SM=(()=>{
const MIN=6e4,H=36e5,DAY=864e5,mod=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60},d0=(t,k=0)=>{const d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+k).getTime()},clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
/* Altersrichtwert als glatte Kurve, Alter in Monaten → Minuten (Mobil Krankenkasse, Erfahrungswerte) */
const PK=[[1,75],[2.5,95],[4,120],[6,150],[8.5,205],[10.5,235],[12,290],[15,320],[18,340]],alter=(b,t)=>(t-b)/DAY/30.4375;
const prior=a=>{if(a<=PK[0][0])return PK[0][1];for(let i=1;i<PK.length;i++)if(a<=PK[i][0]){const[x,y]=PK[i-1],[u,v]=PK[i];return y+(v-y)*(a-x)/(u-x)}return PK.at(-1)[1]};
/* Aufräumen: Überlappungen und Pausen unter 15 min zusammenlegen, Unmögliches weglassen */
function clean(sl,now=Infinity){const o=[];for(const e of sl.filter(e=>isFinite(e.s)&&isFinite(e.e)&&e.e>e.s&&e.e-e.s<=20*H&&e.s<=now).map(e=>({s:e.s,e:Math.min(e.e,now),kd:e.kd})).sort((a,b)=>a.s-b.s)){const p=o.at(-1);if(p&&e.s-p.e<15*MIN){p.e=Math.max(p.e,e.e);if(e.kd==='night')p.kd='night'}else o.push(e)}return o.filter(e=>e.e-e.s>=8*MIN)}
const istNacht=(e,bed)=>e.kd?e.kd==='night':(m=>m>=bed-45||m<300)(mod(e.s))||e.e-e.s>4.5*H;
function quant(v,q){v=v.filter(x=>x[1]>1e-9).sort((a,b)=>a[0]-b[0]);const W=v.reduce((a,x)=>a+x[1],0);if(!W)return null;let c=0,px=null,pc=0;for(const[x,w]of v){const m=(c+w/2)/W;if(m>=q)return px==null?x:px+(x-px)*(q-pc)/(m-pc);px=x;pc=m;c+=w}return px}
const schlaf24=(sl,t)=>sl.reduce((a,e)=>a+Math.max(0,Math.min(e.e,t)-Math.max(e.s,t-DAY))/MIN,0);
/* Auswertbare Wachphasen am Tag. Mehr als das Doppelte des Üblichen gilt als vergessener Eintrag. */
function phasen(D){const{sl,wk=[],birth,bed}=D,o=[];for(let i=0;i<sl.length;i++){const v=sl[i-1],m=wk.filter(x=>x<sl[i].s-5*MIN&&(!v||x>v.e)).at(-1),s=m??v?.e;if(s==null)continue;const x=start(D,s,m==null?v:null),w=(sl[i].s-s)/MIN;if(x.t<240||x.t>=bed-10||w<20||w/x.p>2.1)continue;o.push({...x,w,r:w/x.p,zu:istNacht(sl[i],bed)})}return o}
const start=(D,s,v)=>({s,t:mod(s),p:prior(alter(D.birth,s)),pd:v&&!istNacht(v,D.bed)?(v.e-v.s)/MIN:null,pn:!!v&&istNacht(v,D.bed),s24:schlaf24(D.sl,s)});
const alt=(x,y,h)=>.5**((x.s-y.s)/DAY/h),shr=(v,k)=>{const n=v.reduce((a,x)=>a+x[1],0);return n>1e-6?(quant(v,.5)*n+k)/(n+k):1};
const V={
 alter:()=>1,
 kurz:(x,h)=>shr(h.slice(-7).filter(y=>x.s-y.s<21*DAY).map(y=>[y.r,1]),3),
 trend:(x,h)=>shr(h.map(y=>[y.r,alt(x,y,10)]),4),
 zeit:(x,h)=>shr(h.map(y=>[y.r,alt(x,y,14)*Math.exp(-.5*((x.t-y.t)/90)**2)]),3),
 uhr:(x,h)=>Math.max(.5,shr(h.filter(y=>x.s-y.s<21*DAY).map(y=>[(y.t+y.w-x.t)/x.p,alt(x,y,10)*Math.exp(-.5*((x.t-y.t)/60)**2)]).filter(v=>v[0]>.25),2)),
 druck:(x,h)=>{/* Tageszeit, Dauer des letzten Schlafs und Schlaf der letzten 24 h, stark gedämpfte Regression */
  h=h.filter(y=>x.s-y.s<120*DAY);if(h.length<10)return 1;const F=y=>[1,(y.t-780)/240,y.pd?Math.log(y.pd/50):0,y.pn?1:0,clamp((y.s24-840)/90,-3,3)],X=h.map(F),w=h.map(y=>alt(x,y,25)),d=5,A=X[0].map((_,i)=>[...X[0].map((_,j)=>X.reduce((a,r,q)=>a+w[q]*r[i]*r[j],0)+(i===j?8:0)),X.reduce((a,r,q)=>a+w[q]*r[i]*(Math.min(1.6,h[q].r)-1),0)]);
  for(let i=0;i<d;i++){const p=A[i][i];for(let j=i;j<=d;j++)A[i][j]/=p;for(let k=0;k<d;k++)if(k!==i){const f=A[k][i];for(let j=i;j<=d;j++)A[k][j]-=f*A[i][j]}}return clamp(1+F(x).reduce((a,v,i)=>a+v*A[i][d],0),.5,1.6)}},K=Object.keys(V);
/* Rechnet jede vergangene Phase so nach, wie die App sie damals vorhergesagt hätte */
function lerne(D){const P=phasen(D);P.forEach((x,i)=>{const h=P.slice(0,i);x.v=K.map(k=>V[k](x,h));x.m=mix(x,h).r});return P}
function mix(x,h){const L=K.map((_,i)=>h.reduce((a,y)=>a+alt(x,y,14)*Math.min(.6,Math.abs(y.v[i]-y.r)),0)),m=Math.min(...L),w=L.map(l=>Math.exp(-2*(l-m))),s=w.reduce((a,b)=>a+b);return{r:x.v.reduce((a,v,i)=>a+v*w[i]/s,0),w:w.map(v=>v/s)}}
/* Streuung, solange eigene Fehler fehlen: aus den Rückrechnungen gerundet */
const ST=[[-.42,.5],[-.3,1],[-.2,1.5],[-.11,2],[-.04,2],[.04,2],[.11,2],[.2,1.5],[.31,1],[.48,.6]];
function verteilung(x,h){x.v??=K.map(k=>V[k](x,h));const m=mix(x,h),f=h.map(y=>[y.r-y.m,alt(x,y,30)]),n=f.reduce((a,v)=>a+v[1],0),k=6,ps=ST.reduce((a,v)=>a+v[1],0),A=[...f,...ST.map(([r,w])=>[r,w/ps*k])].map(([r,w])=>[Math.max(.25,m.r+r)*x.p,w]);return{A,n,gew:m.w,mitte:m.r*x.p}}
/* Vorhersage ab Aufwachzeit x.s, wach seit el Minuten */
function wach(x,h,el=0){const{A,n,gew,mitte}=verteilung(x,h),R=A.filter(a=>a[0]>el),W=A.reduce((a,v)=>a+v[1],0),Q=R.reduce((a,v)=>a+v[1],0),rest=Q/W;if(rest<.04)return{spaet:true,mitte,n,gew,rest};const q=p=>quant(R,p),in30=R.filter(a=>a[0]<=el+30).reduce((a,v)=>a+v[1],0)/Q;return{lo:q(.25),mid:q(.5),hi:q(.75),lo8:q(.1),hi8:q(.9),in30,rest,mitte,n,gew}}
/* Dauer des nächsten Naps: ähnliche Tageszeit, kürzlich */
function nap(D,t){const m=mod(t),v=D.sl.filter(e=>!istNacht(e,D.bed)&&e.e<=t+MIN&&t-e.s<60*DAY).map(e=>[(e.e-e.s)/MIN,.5**((t-e.s)/DAY/14)*Math.exp(-.5*((mod(e.s)-m)/100)**2)]);const a=[...v,[30,.6],[45,1],[70,.8],[100,.4]];return{mid:quant(a,.5),lo:quant(a,.25),hi:quant(a,.75),n:v.length}}
/* Bettzeit: Median der letzten Nächte, zur Profilzeit hin gedämpft */
function bett(D,t){const v=D.sl.filter(e=>istNacht(e,D.bed)&&e.s<t&&t-e.s<45*DAY&&(m=>m>=D.bed-120&&m<=D.bed+150)(mod(e.s))).map(e=>[mod(e.s),.5**((t-e.s)/DAY/10)]);const n=v.reduce((a,x)=>a+x[1],0),a=[...v,[D.bed-25,.7],[D.bed,1.6],[D.bed+25,.7]];return{mid:quant(a,.5),lo:quant(a,.25),hi:quant(a,.75),n:v.length,g:n}}
/* Güte: mittlerer Fehler und Trefferquote des Fensters, nachgerechnet */
function guete(P,ab=0){const l=P.map((x,i)=>[x,i]).filter(([x,i])=>x.s>=ab&&i>=5).map(([x,i])=>({x,p:wach(x,P.slice(0,i))}));if(l.length<8)return null;const f=l.map(({x,p})=>Math.abs(p.mitte-x.w)).sort((a,b)=>a-b);return{n:l.length,fehler:f[f.length>>1],mae:f.reduce((a,b)=>a+b)/f.length,in50:l.filter(({x,p})=>x.w>=p.lo&&x.w<=p.hi).length/l.length,in80:l.filter(({x,p})=>x.w>=p.lo8&&x.w<=p.hi8).length/l.length,br:l.reduce((a,{p})=>a+p.hi-p.lo,0)/l.length}}
/* Plan bis zur Bettzeit */
function plan(D,h,x,el,now){const B=bett(D,now),bz=d0(now)+B.mid*MIN,o=[];let c=x,e=el;for(let i=0;i<5;i++){const w=wach(c,h,e),t=w.spaet?now:c.s+w.mid*MIN;if(t>=bz-50*MIN||w.spaet&&i)break;const n=nap(D,t),z=t+n.mid*MIN;if(z>bz-60*MIN){const k=Math.min(n.mid,(bz-75*MIN-t)/MIN);if(k>=20)o.push({s:t,e:t+k*MIN,lo:w.spaet?t:c.s+w.lo*MIN,hi:w.spaet?t:c.s+w.hi*MIN,kurz:true});break}o.push({s:t,e:z,lo:w.spaet?t:c.s+w.lo*MIN,hi:w.spaet?t:c.s+w.hi*MIN});c={...start({...D,sl:[...D.sl,...o.map(p=>({s:p.s,e:p.e,kd:'nap'}))]},z,{s:t,e:z,kd:'nap'})};e=0}return{naps:o,bett:{t:bz,lo:d0(now)+B.lo*MIN,hi:d0(now)+B.hi*MIN,n:B.n}}}
return{clean,phasen,lerne,start,wach,nap,bett,plan,guete,prior,alter,mod,d0,quant,istNacht,K}})();
if(typeof module!=='undefined')module.exports=SM;
