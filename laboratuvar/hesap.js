// Saf hesaplar: ekran, kamera ve algılayıcı bilmezler.
(()=>{
const T=2*Math.PI,ort=a=>a.reduce((x,y)=>x+y,0)/a.length,med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},ss=a=>{const m=ort(a);return Math.sqrt(ort(a.map(v=>(v-m)**2)))};
// [saniye,değer] → eşit aralıklı dizi
const esit=(P,fs)=>{const o=[];let j=0;for(let t=P[0][0];t<=P[P.length-1][0];t+=1/fs){while(j<P.length-2&&P[j+1][0]<t)j++;const a=P[j],b=P[j+1],d=b[0]-a[0];o.push(d>0?a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(t-a[0])/d)):a[1])}return o};
const duz=(x,w)=>{const o=[];let s=0;const h=w>>1;for(let i=-h;i<x.length;i++){if(i+h<x.length)s+=x[i+h];if(i-h-1>=0)s-=x[i-h-1];if(i>=0)o.push(s/(Math.min(x.length-1,i+h)-Math.max(0,i-h)+1))}return o};
const yuksek=(x,w)=>{const d=duz(x,w);return x.map((v,i)=>v-d[i])};
// En güçlü frekans; pay: gücün ne kadarı o frekansta
const tepe=(x,fs,a,b)=>{const m=ort(x),n=x.length,w=x.map((v,i)=>(v-m)*(.5-.5*Math.cos(T*i/(n-1)))),df=Math.min(fs/n/3,.05);let en=0,ef=0,top=0;const S=[];for(let f=a;f<=b;f+=df){let c=0,s=0;const k=T*f/fs;for(let i=0;i<n;i++){c+=w[i]*Math.cos(k*i);s+=w[i]*Math.sin(k*i)}const p=c*c+s*s;S.push([f,p]);top+=p;if(p>en){en=p;ef=f}}const yan=S.filter(q=>Math.abs(q[0]-ef)<=1.6*fs/n).reduce((q,v)=>q+v[1],0);return{f:ef,pay:top?yan/top:0,gen:2*Math.sqrt(en)/(n/2)}};
// Kendine benzerlik ile ritim
const ritim=(x,fs,a,b)=>{const m=ort(x),y=x.map(v=>v-m),q=y.reduce((s,v)=>s+v*v,0)/y.length;let en=0,el=0;const R=[];for(let l=Math.floor(fs/b);l<=Math.ceil(fs/a)&&l<y.length/2;l++){let s=0;for(let i=l;i<y.length;i++)s+=y[i]*y[i-l];R[l]=s/(y.length-l)/q}for(const l in R)if(R[l]>en&&!(R[l-1]>R[l])&&!(R[+l+1]>R[l])){en=R[l];el=+l}if(!el)return null;for(const k of[2,3]){const h=Math.round(el/k);for(let l=h-2;l<=h+2;l++)if(R[l]>.85*en){el=l;break}}const A=R[el-1]??0,B=R[el],C=R[el+1]??0,d=A-2*B+C,z=d<0?el+(A-C)/2/d:el;return{f:fs/z,iyi:R[el]}};
// Göz kırpma: P=[[saniye, göz aralığı]]
const kirpma=P=>{let kap=null,n=0,sur=[];const t=med(P.map(p=>p[1])),u=.42,d=.25;for(const[s,a]of P){const v=1-a/t;if(kap==null&&v>u)kap=s;else if(kap!=null&&v<d){const k=s-kap;if(k<.8){n++;sur.push(k)}kap=null}}return{n,sure:sur.length?med(sur):0,hiz:n/(P[P.length-1][0]-P[0][0])*60}};
// Göz takibi: hedef h, göz g (eşit aralıklı)
const kor=(a,b)=>{const x=ort(a),y=ort(b);let s=0,p=0,q=0;for(let i=0;i<a.length;i++){s+=(a[i]-x)*(b[i]-y);p+=(a[i]-x)**2;q+=(b[i]-y)**2}return p&&q?s/Math.sqrt(p*q):0};
const takip=(h,g,fs)=>{let en=0,el=0;for(let l=0;l<=fs*.6;l++){const c=kor(h.slice(0,h.length-l),g.slice(l));if(Math.abs(c)>Math.abs(en)){en=c;el=l}}return{uyum:Math.abs(en),gecikme:el/fs}};
// Göz bebeği: k(x,y)→parlaklık, iris merkezi ve yarıçapı → bebek/iris oranı
const bebek=(k,cx,cy,R)=>{if(R<14)return null;const A=[];for(const m of[0,180])for(let a=-40;a<=40;a+=5)A.push((m+a)*Math.PI/180);const N=60,P=[];for(let i=0;i<N;i++){const r=R*(.08+.92*i/N),v=A.map(a=>k(cx+r*Math.cos(a),cy+r*Math.sin(a))).sort((x,y)=>x-y);P.push(ort(v.slice(4,-8)))}const g=[];for(let i=4;i<N-4;i++)g[i]=ort(P.slice(i+1,i+5))-ort(P.slice(i-4,i));let b=0,bi=0;for(let i=7;i<42;i++)if(g[i]>b){b=g[i];bi=i}const ic=ort(P.slice(0,Math.max(3,bi-3))),dis=ort(P.slice(bi+3,Math.min(50,bi+14)));if(!bi||dis-ic<Math.max(5,.12*dis))return null;return .08+.92*bi/N};
// Renk
const dog=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const lab=(c,beyaz)=>{const l=c.map(dog),w=beyaz?beyaz.map(dog):[1,1,1],k=l.map((v,i)=>Math.min(1.2,v/Math.max(.02,w[i])*(beyaz?.9:1))),X=(.4124*k[0]+.3576*k[1]+.1805*k[2])/.9505,Y=.2126*k[0]+.7152*k[1]+.0722*k[2],Z=(.0193*k[0]+.1192*k[1]+.9505*k[2])/1.089,f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;return[116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))]};
const kirmizi=(c,b)=>100*Math.log10((dog(c[0])/dog(b[0]))/(Math.max(.002,dog(c[1]))/dog(b[1])));
const ADLAR=[['Siyah',10,0,0],['Koyu gri',32,0,0],['Gri',54,0,0],['Açık gri',80,0,0],['Beyaz',97,0,0],['Kırmızı',50,72,52],['Bordo',27,45,25],['Pembe',78,30,2],['Fuşya',55,80,-20],['Turuncu',68,42,70],['Kahverengi',38,20,32],['Ten rengi',76,13,22],['Bej',89,1,13],['Sarı',92,-6,85],['Hardal',70,8,62],['Açık yeşil',86,-40,45],['Yeşil',50,-50,45],['Koyu yeşil',30,-28,24],['Haki',52,-8,32],['Turkuaz',75,-38,-10],['Açık mavi',78,-10,-24],['Mavi',45,10,-62],['Koyu mavi',30,32,-62],['Lacivert',20,18,-45],['Mor',38,48,-45],['Lila',72,22,-26]];
const ad=L=>ADLAR.map(a=>[a[0],Math.hypot((a[1]-L[0])*.8,a[2]-L[1],a[3]-L[2])]).sort((a,b)=>a[1]-b[1])[0][0];
// 4 nokta → düzlem dönüşümü (kart milimetresine)
const duzlem=(p,q)=>{const M=[];for(let i=0;i<4;i++){const[x,y]=p[i],[u,v]=q[i];M.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])}for(let i=0;i<8;i++){let k=i;for(let j=i;j<8;j++)if(Math.abs(M[j][i])>Math.abs(M[k][i]))k=j;[M[i],M[k]]=[M[k],M[i]];if(Math.abs(M[i][i])<1e-9)return null;for(let j=0;j<8;j++)if(j!==i){const f=M[j][i]/M[i][i];for(let c=i;c<9;c++)M[j][c]-=f*M[i][c]}}const h=M.map((r,i)=>r[8]/r[i]);return([x,y])=>{const w=h[6]*x+h[7]*y+1;return[(h[0]*x+h[1]*y+h[2])/w,(h[3]*x+h[4]*y+h[5])/w]}};
const sirala=p=>{const x=ort(p.map(a=>a[0])),y=ort(p.map(a=>a[1])),s=[...p].sort((a,b)=>Math.atan2(a[1]-y,a[0]-x)-Math.atan2(b[1]-y,b[0]-x)),u=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);if(u(s[0],s[1])+u(s[2],s[3])<u(s[1],s[2])+u(s[3],s[0]))s.push(s.shift());return s};
const kart=p=>duzlem(sirala(p),[[0,0],[85.6,0],[85.6,53.98],[0,53.98]]);
const alan=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0))/2;
// Parmağa basıp bırakınca ışığın eski yerine dönme süresi
const dolus=(P,basla,birak)=>{const o=P.filter(p=>p[0]<basla-.2).map(p=>p[1]),b=P.filter(p=>p[0]>birak-1.5&&p[0]<birak).map(p=>p[1]),x=P.filter(p=>p[0]>=birak-.3);if(o.length<20||b.length<10||x.length<60)return null;const s=med(x.slice(-30).map(p=>p[1])),B=med(b),f=B-s;if(Math.abs(f)<Math.max(2,4*ss(x.slice(-30).map(p=>p[1]))))return null;const y=duz(x.map(p=>(p[1]-s)/f),7);let i=0;while(i<y.length&&y[i]>.9)i++;let j=i;while(j<y.length&&y[j]>.1)j++;return j<y.length?x[j][0]-x[i][0]:null};
const findrisc=c=>{const b=c.kilo/(c.boy/100)**2,p=(c.yas<45?0:c.yas<55?2:c.yas<65?3:4)+(b<25?0:b<=30?1:3)+(c.erkek?(c.bel<94?0:c.bel<=102?3:4):(c.bel<80?0:c.bel<=88?3:4))+(c.hareket?0:2)+(c.sebze?0:1)+(c.ilac?2:0)+(c.seker?5:0)+[0,3,5][c.aile];return{p,risk:p<7?1:p<12?4:p<15?17:p<=20?33:50,bki:b}};
globalThis.Hesap={ort,med,ss,esit,duz,yuksek,tepe,ritim,kirpma,kor,takip,bebek,lab,kirmizi,ad,kart,alan,dolus,findrisc,duzlem,sirala};
})();
