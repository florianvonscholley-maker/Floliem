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
/* Zeitrechnung nur mit erfassten Tagen: Tage ohne Eintrag zählen nicht, eine Pause lässt eigene Daten also nicht veralten.
   tagUhr(starts)(t) = Anzahl erfasster Tage vor t plus Uhrzeit als Bruchteil. */
const UHR=new WeakMap,tagUhr=l=>{const T=[...new Set(l.map(t=>d0(t)))].filter(isFinite).sort((a,b)=>a-b);return t=>{const x=d0(t);let a=0,z=T.length;while(a<z){const m=a+z>>1;if(T[m]<x)a=m+1;else z=m}return a+mod(t)/1440}},
  schlafUhr=D=>{let u=UHR.get(D.sl);if(!u){const n=D.sl.filter(e=>!istNacht(e,D.bed));UHR.set(D.sl,u=tagUhr((n.length?n:D.sl).map(e=>e.s)))}return u};
function quant(v,q){v=v.filter(x=>x[1]>1e-9).sort((a,b)=>a[0]-b[0]);const W=v.reduce((a,x)=>a+x[1],0);if(!W)return null;let c=0,px=null,pc=0;for(const[x,w]of v){const m=(c+w/2)/W;if(m>=q)return px==null?x:px+(x-px)*(q-pc)/(m-pc);px=x;pc=m;c+=w}return px}
const schlaf24=(sl,t)=>sl.reduce((a,e)=>a+Math.max(0,Math.min(e.e,t)-Math.max(e.s,t-DAY))/MIN,0);
/* Auswertbare Wachphasen am Tag. Mehr als das Doppelte des Üblichen gilt als vergessener Eintrag. */
function phasen(D){const{sl,wk=[],birth,bed}=D,o=[];for(let i=0;i<sl.length;i++){const v=sl[i-1],m=wk.filter(x=>x<sl[i].s-5*MIN&&(!v||x>v.e)).at(-1),s=m??v?.e;if(s==null)continue;const x=start(D,s,m==null?v:null),w=(sl[i].s-s)/MIN;if(x.t<240||x.t>=bed-10||w<20||w/x.p>2.1)continue;o.push({...x,w,r:w/x.p,zu:istNacht(sl[i],bed)})}return o}
const start=(D,s,v)=>({s,k:schlafUhr(D)(s),t:mod(s),p:prior(alter(D.birth,s)),pd:v&&!istNacht(v,D.bed)?(v.e-v.s)/MIN:null,pn:!!v&&istNacht(v,D.bed),s24:schlaf24(D.sl,s)});
/* Einträge der letzten Wochen zählen zusätzlich mehr: heute doppelt, nach zwei Wochen anderthalbfach, nach zwei Monaten kaum noch */
const frisch=ms=>1+.5**(Math.max(0,ms)/DAY/14);
const alt=(x,y,h)=>.5**((x.k-y.k)/h)*frisch(x.s-y.s),shr=(v,k)=>{const n=v.reduce((a,x)=>a+x[1],0);return n>1e-6?(quant(v,.5)*n+k)/(n+k):1};
const V={
 alter:()=>1,
 kurz:(x,h)=>shr(h.slice(-7).filter(y=>x.k-y.k<21).map(y=>[y.r,1]),3),
 trend:(x,h)=>shr(h.map(y=>[y.r,alt(x,y,10)]),4),
 zeit:(x,h)=>shr(h.map(y=>[y.r,alt(x,y,14)*Math.exp(-.5*((x.t-y.t)/90)**2)]),3),
 uhr:(x,h)=>Math.max(.5,shr(h.filter(y=>x.k-y.k<21).map(y=>[(y.t+y.w-x.t)/x.p,alt(x,y,10)*Math.exp(-.5*((x.t-y.t)/60)**2)]).filter(v=>v[0]>.25),2)),
 druck:(x,h)=>{/* Tageszeit, Dauer des letzten Schlafs und Schlaf der letzten 24 h, stark gedämpfte Regression */
  h=h.filter(y=>x.k-y.k<120);if(h.length<10)return 1;const F=y=>[1,(y.t-780)/240,y.pd?Math.log(y.pd/50):0,y.pn?1:0,clamp((y.s24-840)/90,-3,3)],X=h.map(F),w=h.map(y=>alt(x,y,25)),d=5,A=X[0].map((_,i)=>[...X[0].map((_,j)=>X.reduce((a,r,q)=>a+w[q]*r[i]*r[j],0)+(i===j?8:0)),X.reduce((a,r,q)=>a+w[q]*r[i]*(Math.min(1.6,h[q].r)-1),0)]);
  for(let i=0;i<d;i++){const p=A[i][i];for(let j=i;j<=d;j++)A[i][j]/=p;for(let k=0;k<d;k++)if(k!==i){const f=A[k][i];for(let j=i;j<=d;j++)A[k][j]-=f*A[i][j]}}return clamp(1+F(x).reduce((a,v,i)=>a+v*A[i][d],0),.5,1.6)}},K=Object.keys(V);
/* Rechnet jede vergangene Phase so nach, wie die App sie damals vorhergesagt hätte */
function lerne(D){const P=phasen(D);P.forEach((x,i)=>{const h=P.slice(0,i);x.v=K.map(k=>V[k](x,h));x.m=mix(x,h).r});return P}
function mix(x,h){const L=K.map((_,i)=>h.reduce((a,y)=>a+alt(x,y,14)*Math.min(.6,Math.abs(y.v[i]-y.r)),0)),m=Math.min(...L),w=L.map(l=>Math.exp(-2*(l-m))),s=w.reduce((a,b)=>a+b);return{r:x.v.reduce((a,v,i)=>a+v*w[i]/s,0),w:w.map(v=>v/s)}}
/* Streuung, solange eigene Fehler fehlen: aus den Rückrechnungen gerundet */
const ST=[[-.42,.5],[-.3,1],[-.2,1.5],[-.11,2],[-.04,2],[.04,2],[.11,2],[.2,1.5],[.31,1],[.48,.6]];
function verteilung(x,h){x.v??=K.map(k=>V[k](x,h));const m=mix(x,h),f=h.map(y=>[y.r-y.m,alt(x,y,30)]),n=f.reduce((a,v)=>a+v[1],0),k=6,ps=ST.reduce((a,v)=>a+v[1],0),A=[...f,...ST.map(([r,w])=>[r,w/ps*k])].map(([r,w])=>[Math.max(.25,m.r+r)*x.p,w]);return{A,n,gew:m.w,mitte:m.r*x.p}}
/* Vorhersage ab Aufwachzeit x.s, wach seit el Minuten */
function wach(x,h,el=0){const{A,n,gew,mitte}=verteilung(x,h),R=A.filter(a=>a[0]>el),W=A.reduce((a,v)=>a+v[1],0),Q=R.reduce((a,v)=>a+v[1],0),rest=Q/W;if(rest<.04)return{spaet:true,mitte,n,gew,rest};const q=p=>quant(R,p),in30=R.filter(a=>a[0]<=el+30).reduce((a,v)=>a+v[1],0)/Q;return{lo:q(.25),mid:q(.5),hi:q(.75),lo8:q(.1),hi8:q(.9),in30,rest,mitte,n,gew}}
/* Dauer eines Naps. Drei Verfahren werden gleich gewichtet gemischt: ähnliche Uhrzeit, die letzten Tage, Länge des vorigen Naps.
   Gezählt werden nur erfasste Tage (hl = Halbwertszeit in erfassten Tagen). Ältere Naps wiegen nur wegen des Altersunterschieds weniger.
   Ergebnis ist immer eine ganze Verteilung, keine einzelne Zahl. Schläft das Kind schon, bleiben nur die Verläufe übrig, die noch möglich sind.
   Uhrzeit und voriger Nap wurden gewählt, weil sie beim Nachrechnen halfen. Wachzeit davor, Nummer des Naps und Schlafsumme halfen nicht und fehlen deshalb. */
const NK=[{hl:7,t:60},{hl:3.5,t:75},{hl:10,t:75,vd:.7}],NB=[[-1.3,.12],[-.65,.22],[0,.32],[.65,.22],[1.3,.12]],LANG=50;
/* Startwerte ohne eigene Daten: kurze Naps um 30 min, lange um 80 min, mit dem Alter mehr lange (Annahme) */
const kurve=(P,a)=>{if(a<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(a<=P[i][0]){const[x,y]=P[i-1],[u,v]=P[i];return y+(v-y)*(a-x)/(u-x)}return P.at(-1)[1]};
/* Übliche Naps am Tag nach Alter in Monaten. Eckpunkte: BIÖG (0 bis 3 Monate etwa 5 Schlafphasen, 12 Monate 2 und mehr, 18 Monate 1) und DKV (3 Monate 3, 6 und 9 Monate 2, 12 Monate 1 bis 2). Dazwischen Annahme. */
const NZ=[[1.5,5],[3,3.6],[5,3],[6,2.8],[8,2.2],[9,2],[12,1.9],[15,1.5],[18,1],[36,1]],NB_=[[0,4,5],[3,3,4],[6,2,3],[9,2,2],[12,1,2],[18,1,1],[36,0,1]];
const napSoll=a=>{const[,lo,hi]=NB_.filter(z=>a>=z[0]).at(-1)||NB_[0];return{lo,hi,n:clamp(Math.round(kurve(NZ,a)),lo,hi)}};
/* Je weniger Naps, desto länger der einzelne: Anteil langer Naps ohne eigene Daten */
const napStart=a=>{const L=kurve([[4,.4],[6,.5],[9,.75],[12,.78],[15,.87],[18,.95]],a),k=1-L;return[[24,.22*k],[30,.3*k],[36,.28*k],[44,.2*k],[55,.18*L],[68,.24*L],[82,.24*L],[95,.18*L],[115,.12*L],[135,.04*L]]};
const napListe=D=>D.sl.filter(e=>!istNacht(e,D.bed)).map((e,i,l)=>{const v=l[i-1];return{s:e.s,k:schlafUhr(D)(e.s),e:e.e,d:(e.e-e.s)/MIN,t:mod(e.s),a:alter(D.birth,e.s),vd:v&&d0(v.e)===d0(e.s)?(v.e-v.s)/MIN:null}});
const PAUSE=30*MIN,buendeln=l=>l.reduce((o,e)=>{const p=o.at(-1);if(p&&e.s-p.e<PAUSE&&d0(p.s)===d0(e.s)){p.e=e.e;p.m+=(e.e-e.s)/MIN}else o.push({s:e.s,e:e.e,m:(e.e-e.s)/MIN});return o},[]);
/* Erfasste Tage: Zahl und Summe der Naps. voll = der Tag sieht vollständig eingetragen aus. nacht = Minuten der Nacht danach. */
function napTage(D,now){const T=new Map;for(const e of buendeln(napListe(D)))(T.get(d0(e.s))||T.set(d0(e.s),[]).get(d0(e.s))).push(e);return[...T].sort((a,b)=>a[0]-b[0]).map(([t,l])=>{const v=t+17*H,z=d0(t,1)+5*H,nacht=D.sl.filter(e=>istNacht(e,D.bed)&&e.s>=v&&e.s<z).reduce((a,e)=>a+(e.e-e.s)/MIN,0);return{t,n:l.length,m:l.reduce((a,e)=>a+e.m,0),a:alter(D.birth,t),nacht,voll:t<d0(now)&&mod(l[0].s)<690&&(l.length>1&&mod(l.at(-1).e)>=840||nacht>0)}})}
const heuteNaps=(D,t,lauf)=>buendeln([...napListe(D).filter(e=>d0(e.s)===d0(t)&&e.s<t),...lauf?[lauf]:[]]).length;
function napVert(x,h){h=h.filter(y=>x.k-y.k<90);const p=napStart(x.a),ps=p.reduce((a,z)=>a+z[1],0);return NK.flatMap(o=>{const V=[...h.map(y=>[y.d,.5**((x.k-y.k)/o.hl)*frisch(x.s-y.s)*Math.exp(-.5*((x.a-y.a)/1.5)**2)*Math.exp(-.5*((x.t-y.t)/o.t)**2)*(o.vd?(x.vd==null)!==(y.vd==null)?.45:x.vd==null?1:Math.exp(-.5*(Math.log(x.vd/y.vd)/o.vd)**2):1)]),...p.map(([d,w])=>[d,w/ps*3])],s=V.reduce((a,z)=>a+z[1],0);return V.flatMap(([d,w])=>NB.map(([z,g])=>[d*Math.exp(z*.12),w*g/s/NK.length]))})}
function napSicht(V,el=0){const R=V.filter(z=>z[0]>el),Q=R.reduce((a,z)=>a+z[1],0),teil=(l,u)=>R.reduce((a,z)=>a+(z[0]>l&&z[0]<=u?z[1]:0),0)/Q;if(Q<.025)return{spaet:true,mid:el+10,lo:el,hi:el+20,lo8:el,hi8:el+30,lang:1,wach:()=>null,noch:u=>u<=el?1:0};const q=p=>quant(R,p),L=R.filter(z=>z[0]>=LANG);return{mid:q(.5),lo:q(.25),hi:q(.75),lo8:q(.1),hi8:q(.9),lang:el>=LANG?1:L.reduce((a,z)=>a+z[1],0)/Q,wennLang:L.length?quant(L,.5):null,wach:m=>teil(el,el+m),noch:u=>u<=el?1:R.reduce((a,z)=>a+(z[0]>u?z[1]:0),0)/Q}}
/* Nap ab t, schläft seit el Minuten. vd: Dauer des vorigen Naps heute, null wenn keiner */
function nap(D,t,el=0,vd){const l=napListe(D).filter(e=>e.e<=t+MIN),v=l.at(-1);if(vd===undefined)vd=v&&d0(v.e)===d0(t)?v.d:null;return{...napSicht(napVert({s:t,k:schlafUhr(D)(t),t:mod(t),a:alter(D.birth,t),vd},l),el),n:l.length}}
/* Güte: jeden früheren Nap nur mit dem Wissen von damals vorhersagen */
function napGuete(D,tage=30){const l=napListe(D),B=l.at(-1)?.k-tage,o=l.map((x,i)=>[x,i]).filter(([x,i])=>i>=8&&x.k>=B).map(([x,i])=>({s:x.s,d:x.d,p:napSicht(napVert(x,l.slice(0,i)))}));if(o.length<8)return null;const f=o.map(z=>Math.abs(z.p.mid-z.d)).sort((a,b)=>a-b);return{n:o.length,fehler:f[f.length>>1],mae:f.reduce((a,b)=>a+b)/f.length,in50:o.filter(z=>z.d>=z.p.lo&&z.d<=z.p.hi).length/o.length,in80:o.filter(z=>z.d>=z.p.lo8&&z.d<=z.p.hi8).length/o.length,letzte:o.slice(-6).reverse()}}
/* Verlauf der Aufwach-Wahrscheinlichkeit von 0 bis X Minuten, in Schritten von 2 Minuten */
function napKurve(D,t,X){const l=napListe(D).filter(e=>e.e<=t+MIN),v=l.at(-1),V=napVert({s:t,k:schlafUhr(D)(t),t:mod(t),a:alter(D.birth,t),vd:v&&d0(v.e)===d0(t)?v.d:null},l),B=new Float64Array(Math.ceil(X)+60);for(const[d,w]of V)if(d<B.length)B[Math.round(d)]+=w;return Array.from({length:X/2+1},(_,i)=>{let s=0;for(let k=Math.max(0,2*i-21);k<=2*i+21&&k<B.length;k++)s+=B[k]*Math.exp(-.5*((k-2*i)/7)**2);return s})}
/* Bettzeit: Median der letzten Nächte, zur Profilzeit hin gedämpft */
function bett(D,t){const N=D.sl.filter(e=>istNacht(e,D.bed)&&e.s<t),u=tagUhr(N.map(e=>e.s)),k=u(t),v=N.filter(e=>k-u(e.s)<45&&(m=>m>=D.bed-120&&m<=D.bed+150)(mod(e.s))).map(e=>[mod(e.s),.5**((k-u(e.s))/10)*frisch(t-e.s)]);const n=v.reduce((a,x)=>a+x[1],0),a=[...v,[D.bed-25,.7],[D.bed,1.6],[D.bed+25,.7]];return{mid:quant(a,.5),lo:quant(a,.25),hi:quant(a,.75),n:v.length,g:n}}
/* Güte: mittlerer Fehler und Trefferquote des Fensters, nachgerechnet */
function guete(P,ab=0){const l=P.map((x,i)=>[x,i]).filter(([x,i])=>x.k>=ab&&i>=5).map(([x,i])=>({x,p:wach(x,P.slice(0,i))}));if(l.length<8)return null;const f=l.map(({x,p})=>Math.abs(p.mitte-x.w)).sort((a,b)=>a-b);return{n:l.length,fehler:f[f.length>>1],mae:f.reduce((a,b)=>a+b)/f.length,in50:l.filter(({x,p})=>x.w>=p.lo&&x.w<=p.hi).length/l.length,in80:l.filter(({x,p})=>x.w>=p.lo8&&x.w<=p.hi8).length/l.length,br:l.reduce((a,{p})=>a+p.hi-p.lo,0)/l.length}}
/* Plan bis zur Bettzeit. Ab 6 Monaten: übliche Zahl der Naps, und der Tagschlaf endet möglichst 4 Stunden vor der Nacht (BIÖG). lauf = gerade laufender Nap */
const VOR=240;
function plan(D,h,x,el,now,lauf){const B=bett(D,now),bz=d0(now)+B.mid*MIN,o=[],a=alter(D.birth,now),So=napSoll(a),da=heuteNaps(D,now,lauf),neu=a>=6,ende=bz-(neu?VOR:75)*MIN;let c=x,e=el;
  for(let i=0;i<5;i++){const w=wach(c,h,e),t=w.spaet?now:c.s+w.mid*MIN,lo=w.spaet?t:c.s+w.lo*MIN,hi=w.spaet?t:c.s+w.hi*MIN;if(t>=bz-50*MIN||w.spaet&&i)break;const n=nap(D,t,0,o.length?(o.at(-1).e-o.at(-1).s)/MIN:x.pd??null);let s=t,d=n.mid,kurz=false,extra=false;
    if(neu){if(da+o.length>=So.n){if(So.hi<=So.n||(bz-c.s)/MIN<1.6*c.p||t>bz-150*MIN)break;extra=kurz=true;d=Math.min(d,30)}
      else if(t+d*MIN>ende){s=Math.max(Math.min(t,Math.max(now,lo)),Math.min(t,ende-d*MIN));if(s+d*MIN>ende){d=clamp((ende-s)/MIN,Math.min(30,d),d);kurz=true}}
      if(s+d*MIN>bz-120*MIN)break}
    else if(t+d*MIN>bz-60*MIN){d=Math.min(d,(bz-75*MIN-t)/MIN);if(d<20)break;kurz=true}
    const z=s+d*MIN;o.push({s,e:z,lo,hi,kurz,extra,frueher:s<t-5*MIN});if(extra||!neu&&kurz)break;
    c={...start({...D,sl:[...D.sl,...o.map(p=>({s:p.s,e:p.e,kd:'nap'}))]},z,{s,e:z,kd:'nap'})};e=0}
  return{naps:o,soll:So,da,ende:neu?ende:null,bett:{t:bz,lo:d0(now)+B.lo*MIN,hi:d0(now)+B.hi*MIN,n:B.n}}}
return{napSoll,napTage,heuteNaps,kurve,VOR,schlafUhr,clean,phasen,lerne,start,wach,nap,napGuete,napListe,napKurve,LANG,bett,plan,guete,prior,alter,mod,d0,quant,istNacht,K}})();
if(typeof module!=='undefined')module.exports=SM;
