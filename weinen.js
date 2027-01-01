/* Weinen: Klanganalyse und Einordnung. Reine Rechenfunktionen, damit sich alles an Aufnahmen nachprüfen lässt.
   Der Klang sagt: Ist das Weinen, und wie heftig? Den Grund verrät er nicht. Nachgerechnet an 457 offenen Aufnahmen
   (donateacry-corpus, ODbL) lag die Erkennung des Grundes bei Zufall, genau wie in Lockhart-Bouron u. a. 2023.
   Der Grund kommt deshalb aus dem Tag: letzte Mahlzeit, Wachzeit, Windel, Neues auf dem Teller. */
const WM=(()=>{
const SR=8000,N=256,HOP=80,MIN=6e4,med=v=>{const s=[...v].sort((a,b)=>a-b);return s.length?s[s.length>>1]:0},pct=(v,p)=>{const s=[...v].sort((a,b)=>a-b);return s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:0},avg=v=>v.length?v.reduce((a,b)=>a+b,0)/v.length:0,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
/* Auf 8 kHz bringen, mit Tiefpass gegen Spiegelfrequenzen */
function runter(x,sr){if(sr===SR)return x;const q=sr/SR,L=Math.ceil(q*8),h=new Float32Array(2*L+1),fc=.46/q;let s=0;for(let i=-L;i<=L;i++){const v=(i?Math.sin(2*Math.PI*fc*i)/(Math.PI*i):2*fc)*(.5+.5*Math.cos(Math.PI*i/(L+1)));h[i+L]=v;s+=v}
  const n=Math.floor(x.length/q),o=new Float32Array(n);for(let i=0;i<n;i++){const c=Math.round(i*q);let a=0;for(let k=-L;k<=L;k++){const j=c+k;if(j>=0&&j<x.length)a+=x[j]*h[k+L]}o[i]=a/s}return o}
/* kleine FFT für die Klangfarbe */
const COS=Float64Array.from({length:N/2},(_,i)=>Math.cos(2*Math.PI*i/N)),SIN=Float64Array.from({length:N/2},(_,i)=>Math.sin(2*Math.PI*i/N)),HANN=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(N-1)));
function spek(re){const im=new Float64Array(N);for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const t=re[i];re[i]=re[j];re[j]=t}}
  for(let l=2;l<=N;l<<=1)for(let i=0;i<N;i+=l)for(let k=0;k<l/2;k++){const c=COS[k*N/l],s=-SIN[k*N/l],a=i+k,b=a+l/2,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}
  const o=new Float64Array(N/2);for(let i=0;i<N/2;i++)o[i]=re[i]*re[i]+im[i]*im[i];return o}
/* Grundton über Selbstähnlichkeit, 80 bis 1140 Hz. Der kürzeste fast gleich gute Abstand gewinnt. */
const L0=7,L1=100;
function ton(x,a){let e=0;const W=N;if(a+W+L1>x.length)return null;const r=new Float64Array(L1+2);let e0=0;for(let i=0;i<W;i++)e0+=x[a+i]**2;if(e0<1e-9)return null;for(let l=L0-1;l<=L1+1;l++){let c=0,d=0;for(let i=0;i<W;i++){const u=x[a+i+l]||0;c+=x[a+i]*u;d+=u*u}r[l]=c/Math.sqrt(e0*d+1e-12)}
  let m=0;for(let l=L0;l<=L1;l++)if(r[l]>r[l-1]&&r[l]>=r[l+1]&&r[l]>m)m=r[l];if(m<=0)return{f:0,h:0};for(let l=L0;l<=L1;l++)if(r[l]>r[l-1]&&r[l]>=r[l+1]&&r[l]>=.88*m){const p=r[l-1],q=r[l+1],k=(p-q)/(2*(p-2*r[l]+q)||1);return{f:SR/(l+clamp(k,-.5,.5)),h:r[l]}}return{f:0,h:0}}
/* Merkmale einer Aufnahme. Lautstärke zählt nur im Verhältnis zur Aufnahme selbst, der Abstand zum Handy ist ja immer anders. */
function merkmale(x,sr){x=runter(x,sr);const n=Math.floor((x.length-N-L1)/HOP);if(n<80)return null;let m=0;for(const v of x)m+=v;m/=x.length;x=x.map(v=>v-m);
  const R=[];for(let i=0;i<n;i++){let s=0;for(let j=0;j<N;j++)s+=x[i*HOP+j]**2;R.push(Math.sqrt(s/N))}
  const spitze=pct(R,.97),boden=pct(R,.05),an=R.map(r=>r>Math.max(spitze*.16,boden*1.6)&&r>4e-4),A=[];
  const B=[0,0,0,0];let fl=[],ce=[];
  for(let i=0;i<n;i++)if(an[i]){const t=ton(x,i*HOP);if(!t)continue;A.push({i,...t});if(i%2===0){const P=spek(Float64Array.from({length:N},(_,j)=>x[i*HOP+j]*HANN[j]));let s=0,c=0,g=0;for(let k=3;k<N/2;k++){const f=k*SR/N;s+=P[k];c+=f*P[k];g+=Math.log(P[k]+1e-14);B[f<300?0:f<1000?1:f<2200?2:3]+=P[k]/1}if(s>0){ce.push(c/s);fl.push(Math.exp(g/(N/2-3))/(s/(N/2-3)))}}}
  if(A.length<25)return{leise:true,pegel:spitze,sek:x.length/SR};
  const kind=A.filter(t=>t.h>.55&&t.f>=250&&t.f<=1140),tief=A.filter(t=>t.h>.55&&t.f<250&&t.f>0),F=kind.map(t=>Math.log2(t.f)),seg=[];let c=0;for(let i=0;i<=n;i++){if(an[i])c++;else if(c){if(c>=8)seg.push(c*HOP/SR);c=0}}
  let sp=0,sn=0;for(let i=1;i<kind.length;i++)if(kind[i].i===kind[i-1].i+1){sn++;const d=Math.abs(F[i]-F[i-1]);if(d>.08)sp++}
  const T=B.reduce((a,b)=>a+b,0)||1;
  return{sek:x.length/SR,pegel:spitze,aktiv:an.filter(Boolean).length/n,kind:kind.length/A.length,tief:tief.length/A.length,f0:kind.length?2**med(F):0,f9:kind.length?2**pct(F,.9):0,weite:kind.length?pct(F,.9)-pct(F,.1):0,sprung:sn?sp/sn:0,rau:1-avg(A.map(t=>t.h)),dauer:avg(seg),lang:seg.length?Math.max(...seg):0,zahl:seg.length/(x.length/SR),mitte:avg(ce)/1000,flach:avg(fl),b0:B[0]/T,b1:B[1]/T,b2:B[2]/T,b3:B[3]/T,abstand:Math.min(4,Math.log10((spitze+1e-9)/(boden+1e-6)))}}
/* Erkennung „Weinen oder nicht“: gelernt an donateacry (ODbL), ESC-50 (CC BY-NC) und gesprochener Sprache (CC BY-SA). Nur Zahlen, keine Aufnahmen. */
const K=["aktiv", "kind", "tief", "f0", "f9", "weite", "sprung", "rau", "dauer", "lang", "zahl", "mitte", "flach", "b0", "b1", "b2", "b3", "abstand"],G=[1.396, 1.39, -2.971, -1.175, 0.4888, 1.326, -6.32, -6.957, -2.214, 1.275, -0.6298, -0.7541, -0.8302, -1.175, 0.1716, -0.2316, 2.13, 0.22],B0=7.718;
/* Zum Vergleich: 217 Aufnahmen von Kindern ab 2 Monaten. Zehntel-Grenzen je Merkmal und für das Mittel daraus */
const Q={"aktiv": [0.211, 0.298, 0.342, 0.399, 0.475, 0.55, 0.616, 0.666, 0.76], "f0": [357.562, 381.012, 402.328, 419.462, 439.243, 451.986, 479.072, 507.797, 535.364], "rau": [0.079, 0.106, 0.126, 0.147, 0.168, 0.195, 0.22, 0.245, 0.307], "sprung": [0.009, 0.019, 0.03, 0.039, 0.054, 0.066, 0.076, 0.088, 0.112], "lang": [0.486, 0.714, 0.888, 1.01, 1.14, 1.33, 1.49, 1.7, 2.042]},QH=[0.29, 0.36, 0.4, 0.44, 0.49, 0.52, 0.58, 0.67, 0.73],HOCH=600;
const rang=(q,v)=>q.filter(x=>x<v).length;
function klang(m){if(!m||m.leise)return{leise:true};const z=K.reduce((a,k,i)=>a+G[i]*(k==='f0'||k==='f9'?Math.log2(m[k]+100):m[k]),B0),h=avg(Object.keys(Q).map(k=>rang(Q[k],m[k])/9));return{w:1/(1+Math.exp(-z)),ist:z>0,h:rang(QH,h),f0:Math.round(m.f0),hoch:m.f0>=HOCH}}
/* ---- Einordnung aus dem Tag ----
   Jeder Grund bekommt einen Wert von 0 bis 1 und einen Satz, woran das liegt. Der Klang fließt nicht ein.
   c: t, milch/essen/windel (Zeitpunkte oder null), milchOk (Milch wird eingetragen), abst und wAbst (übliche Abstände in min, eigen = aus euren Daten),
   wach {s,von,bis} oder null, schlaeft {s,lo}, nap (Dauer des letzten Naps), nacht, alter (Monate), neu [Namen], re, hist [{s,r}] */
const GR=['hunger','durst','muede','windel','naehe','trubel','warm','bauch'];
function gruende(c,T){const v=x=>x==null?null:(c.t-x)/MIN,o={},S=(k,p,w)=>o[k]={k,p:clamp(p,.03,.95),w},d=T.dur,es=v(c.essen),mi=v(c.milch),wi=v(c.windel),sat=Math.min(es??1e9,mi??1e9);
  /* Hunger */
  if(sat>1e8)S('hunger',.45,'Heute ist noch keine Mahlzeit eingetragen.');
  else{const x=sat/(c.nacht?Math.max(300,c.abst*1.8):c.abst);let p=.05+.9*clamp((x-.45)/.75,0,1),w=`Zuletzt ${mi!=null&&mi<=sat?'Milch':'Brei'} vor ${d(sat)}.${c.nacht?'':c.eigen?` Üblich sind bei euch etwa ${d(c.abst)}.`:` Die App rechnet vorerst mit etwa ${d(c.abst)} Abstand.`}`;if(!c.milchOk&&!(mi!=null&&mi<=sat)&&p>.5){p=.5;w=`Der letzte Brei ist ${d(sat)} her. Ob es dazwischen Milch gab, weiß die App nicht.`}S('hunger',p,w)}
  /* Durst */
  if(c.alter>=5){const n=es!=null&&es<100&&!(mi!=null&&mi<es);S('durst',n?.46:mi!=null&&mi<60?.08:.2,n?`Brei vor ${d(es)}. Danach braucht sie oft etwas Wasser.`:mi!=null&&mi<60?'Sie hat gerade erst Milch bekommen.':'Dafür spricht gerade nichts Besonderes.')}
  /* Müde */
  if(c.schlaeft){const m=v(c.schlaeft.s);S('muede',c.nacht?.5:m<c.schlaeft.lo?.72:.3,c.nacht?'Mitten in der Nacht. Oft reicht wenig Hilfe zum Weiterschlafen.':m<c.schlaeft.lo?`Der Nap läuft erst ${d(m)}. Wahrscheinlich ist sie noch nicht ausgeschlafen.`:`Sie schläft schon ${d(m)}. Der Nap kann vorbei sein.`)}
  else if(c.nacht)S('muede',.5,'Um diese Zeit schläft sie sonst.');
  else if(!c.wach)S('muede',.4,'Seit wann sie wach ist, steht nicht in der App.');
  else{const{s,von,bis}=c.wach,el=v(s),f=(c.t-s)/Math.max(1,von-s);if(c.nap!=null&&c.nap<40&&el<30)S('muede',.58,`Der letzte Nap war mit ${d(c.nap)} kurz.`);else if(c.t>bis)S('muede',.92,`Wach seit ${d(el)}. Müde wird sie sonst bis ${T.hm(bis)}.`);else if(c.t>=von)S('muede',.8,`Wach seit ${d(el)}. Ihr übliches Schlaffenster ist offen.`);else S('muede',.05+.68*clamp((f-.5)/.5,0,1),f>.8?`Wach seit ${d(el)}. Das Schlaffenster öffnet um ${T.hm(von)}.`:`Erst ${d(el)} wach.`)}
  /* Windel */
  if(wi==null)S('windel',.4,'Keine Windel eingetragen. Kurz nachsehen.');else if(wi>Math.max(480,c.wAbst*2.2))S('windel',.45,`Seit ${d(wi)} ist keine Windel eingetragen. Kurz nachsehen.`);else S('windel',wi<20?.03:.06+.64*clamp((wi/c.wAbst-.35)/.9,0,1),`Zuletzt gewechselt vor ${d(wi)}.`);
  /* Bauch, Schmerz: nur was eingetragen ist, nie aus dem Klang */
  {const n=c.neu||[];S('bauch',.14+(n.length?.2:0)+(c.re?.34:0),c.re?'Heute ist eine Auffälligkeit nach dem Essen notiert.':n.length?`Seit gestern neu: ${n.join(', ')}.`:'Die App kann Schmerzen nicht erkennen. Achtet auf die Warnzeichen unten.')}
  S('trubel',c.wach&&c.t>c.wach.bis?.42:.24,c.wach&&c.t>c.wach.bis?'Lange wach. Dann wird schnell alles zu viel.':'Besuch, Lärm, viel Spiel? Das sieht die App nicht.');
  S('warm',.16,'Fühlt zwischen den Schulterblättern: warm, aber nicht verschwitzt ist richtig.');
  const mx=Math.max(...['hunger','muede','windel'].map(k=>o[k].p));S('naehe',c.nacht?.62:mx<.4?.55:.34,c.nacht?'Nachts hilft oft schon eure Nähe.':mx<.4?'Satt, frisch gewickelt und nicht lange wach. Dann fehlt oft Nähe.':c.alter>=6&&c.alter<15?'In diesem Alter ist Trennungsangst normal.':'Das sieht die App nicht.');
  /* Lernen: Was bei euch oft geholfen hat, rückt nach oben, was nie half, nach unten. Neuere Antworten zählen mehr. */
  const H=(c.hist||[]).filter(h=>GR.includes(h.r)).map(h=>[h.r,.5**((c.t-h.s)/864e5/45)]),N=H.reduce((a,h)=>a+h[1],0);if(N>=2)for(const k in o){const n=H.reduce((a,h)=>a+(h[0]===k?h[1]:0),0),f=(n+1)/(N+GR.length)*GR.length;o[k].p=clamp(o[k].p*clamp(f**(N/(N+8)),.6,1.7),.03,.95)}
  return Object.values(o).sort((a,b)=>b.p-a.p)}
const stufe=p=>p>=.6?2:p>=.36?1:0;
/* Übliche Abstände am Tag aus den letzten Einträgen (Zeitpunkte, neueste zuerst) */
function abstand(l,von,bis){const o=[];for(let i=1;i<Math.min(l.length,60);i++){const m=(l[i-1]-l[i])/MIN;if(m>=von&&m<=bis)o.push(m)}return o.length>=6?Math.round(med(o)):null}
return{merkmale,klang,gruende,stufe,abstand,runter,SR,GR}})();
if(typeof module!=='undefined')module.exports=WM;
