// Nabız dalgası hesapları. Aynı dosya hem sayfada hem damar yaşı eğitiminde kullanılır.
(function(kok){
const FS=100;
const orta=a=>{if(!a.length)return NaN;const s=Float64Array.from(a).sort(),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const ort=a=>a.reduce((x,y)=>x+y,0)/a.length;
// Zamanı düzensiz örnekleri saniyede 100 eşit örneğe çevirir (t: ms)
function izgara(t,v){const n=Math.floor((t[t.length-1]-t[0])/10)+1,o=new Float64Array(Math.max(0,n));let j=0;for(let i=0;i<n;i++){const x=t[0]+i*10;while(j<t.length-2&&t[j+1]<x)j++;const d=t[j+1]-t[j];o[i]=d>0?v[j]+(v[j+1]-v[j])*Math.min(1,Math.max(0,(x-t[j])/d)):v[j]}return o}
function iki(f,yuksek){const w=2*Math.PI*f/FS,c=Math.cos(w),al=Math.sin(w)/Math.SQRT2,a0=1+al,k=yuksek?(1+c)/2:(1-c)/2;return[k/a0,(yuksek?-2*k:2*k)/a0,k/a0,-2*c/a0,(1-al)/a0]}
function gec(x,[b0,b1,b2,a1,a2]){const y=new Float64Array(x.length);let x1=x[0],x2=x[0],y1=0,y2=0;const dc=(b0+b1+b2)/(1+a1+a2)*x[0];y1=y2=dc;for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}return y}
// Gecikmesiz süzgeç: 0,5–8 Hz
function suz(x){const p=Math.min(200,x.length-1),n=x.length,u=new Float64Array(n+2*p);for(let i=0;i<p;i++){u[i]=2*x[0]-x[p-i];u[n+p+i]=2*x[n-1]-x[n-2-i]}u.set(x,p);let y=u;for(const f of[iki(.5,true),iki(8,false)]){y=gec(y,f).reverse();y=gec(y,f).reverse()}return y.slice(p,p+n)}
// Kendine benzerlikten atış aralığı (örnek) ve ne kadar belirgin olduğu
function periyot(x){const n=x.length;let e=0;for(const v of x)e+=v*v;let en=0,yer=0;const c=[];for(let k=30;k<=150&&k<n/2;k++){let s=0;for(let i=0;i+k<n;i++)s+=x[i]*x[i+k];c[k]=s/e*n/(n-k)}for(let k=31;k<150&&k<n/2-1;k++)if(c[k]>=c[k-1]&&c[k]>=c[k+1]&&c[k]>en+.08){en=c[k];yer=k}return{yer,guc:en}}
const N=50;
// Süzülmüş dalgadan atışları bulur: her atışın en dik çıkışı zaman, ondan önceki dip başlangıçtır
function atislar(x){
 const n=x.length,d=new Float64Array(n);for(let i=1;i<n-1;i++)d[i]=x[i+1]-x[i-1];
 const P=periyot(x),T=P.yer||80,tepe=[];
 const kova=[];for(let i=0;i<n;i+=T)kova.push(Math.max(...d.subarray(i,Math.min(n,i+T))));const es=orta(kova)*.45;
 for(let i=2;i<n-2;i++)if(d[i]>es&&d[i]>=d[i-1]&&d[i]>d[i+1]){const son=tepe[tepe.length-1];if(son!==undefined&&i-son<Math.max(28,T*.45)){if(d[i]>d[son])tepe[tepe.length-1]=i}else tepe.push(i)}
 const dip=tepe.map(i=>{let j=i;while(j>0&&x[j-1]<x[j])j--;return j}),z=tepe.map(i=>{const a=d[i-1],b=d[i],c=d[i+1],q=a-2*b+c;return(i+(q?(a-c)/(2*q):0))/FS});
 const B=[];for(let k=0;k+1<dip.length;k++){const a=dip[k],b=dip[k+1],L=b-a;if(L<28||L>220)continue;const s=new Float64Array(N);let mn=Infinity,mx=-Infinity;for(let i=0;i<N;i++){const p=a+L*i/(N-1),q=Math.min(n-2,Math.floor(p)),f=p-q,eg=x[a]+(x[b]-x[a])*i/(N-1);s[i]=x[q]+(x[q+1]-x[q])*f-eg;mn=Math.min(mn,s[i]);mx=Math.max(mx,s[i])}if(mx-mn<=0)continue;for(let i=0;i<N;i++)s[i]=(s[i]-mn)/(mx-mn);B.push({t:z[k],aralik:(z[k+1]-z[k])*1000,sekil:s,boy:mx-mn})}
 return{B,P};
}
function benzer(a,b){const p=ort(a),q=ort(b);let s=0,u=0,v=0;for(let i=0;i<a.length;i++){const x=a[i]-p,y=b[i]-q;s+=x*y;u+=x*x;v+=y*y}return s/Math.sqrt(u*v||1)}
// Bütün çözümleme. t: ms, v: parlaklık (kan artınca azalır) ya da ters=false ise doğrudan dalga
function coz(t,v,ters=true){
 let x=t?izgara(t,v):Float64Array.from(v);if(x.length<400)return null;const dc=ort(x);if(ters)x=x.map(a=>-a);const y=suz(x),{B,P}=atislar(y);if(B.length<4)return null;
 const kalip=Float64Array.from({length:N},(_,i)=>orta(B.map(b=>b.sekil[i])));for(const b of B)b.r=benzer(b.sekil,kalip);
 // Düzen için ayrı sınav: yalnız çıkış bölümüne bakar, atış aralığı değişse de bozulmaz
 const dik=B.map(b=>{const m=Math.round(b.t*FS),a=m-12,o=new Float64Array(34);for(let i=0;i<34;i++)o[i]=y[Math.min(y.length-1,Math.max(0,a+i))];return o}),dk=Float64Array.from({length:34},(_,i)=>orta(dik.map(o=>o[i]))),bo=orta(B.map(b=>b.boy));B.forEach((b,i)=>{b.d=b.boy>bo*.35&&b.boy<bo*2.5?benzer(dik[i],dk):0});
 const iyi=B.filter(b=>b.r>.9);const ka=iyi.length>3?Float64Array.from({length:N},(_,i)=>ort(iyi.map(b=>b.sekil[i]))):kalip;
 return{x:y,B,kalip:ka,iyi:iyi.length/B.length,guc:P.guc,nabiz:60000/orta(B.map(b=>b.aralik)),dolasim:dc?orta(B.map(b=>b.boy))/Math.abs(dc)*100:0};
}
// Damar yaşı için 101 sayı: ortalama atışın şekli, ivmesi ve nabız
function ozellik(c){const s=c.kalip,o=Array.from(s);for(let i=0;i<N;i++)o.push(i<2||i>N-3?0:(s[i-2]-2*s[i]+s[i+2])*10);o.push(c.nabiz/100);return o}
function yas(c,M){let a=ozellik(c).map((v,i)=>(v-M.ort[i])/M.sap[i]);if(M.sinir&&Math.sqrt(ort(a.map(v=>v*v)))>M.sinir)return null;let top=0;for(const ag of M.aglar){let h=a;ag.forEach(([W,b],k)=>{h=b.map((bb,j)=>{let s=bb;for(let i=0;i<h.length;i++)s+=h[i]*W[i][j];return k<ag.length-1?Math.max(0,s):s})});top+=h[0]}return top/M.aglar.length*M.ysap+M.yort}
// Atış düzeni. Art arda aralıkların dağınıklığına bakar, dalga şekli bozuksa karar vermez
function duzen(c){
 const B=c.B;if(B.length<25||B.filter(b=>b.d>.85).length/B.length<.85)return{karar:null};const A=[];for(let i=1;i<B.length;i++){const a=B[i-1],b=B[i];if(a.d>.85&&b.d>.85&&b.t-a.t<2.2)A.push([a.aralik,b.aralik])}
 if(A.length<20)return{karar:null};const f=A.map(([a,b])=>b-a),m=orta(A.map(a=>a[0])),rm=Math.sqrt(ort(f.map(v=>v*v)))/m,bozuk=f.filter(v=>Math.abs(v)/m>.15).length/f.length;
 let don=0;for(let i=1;i<f.length;i++)if(f[i]*f[i-1]<0)don++;don/=f.length-1;
 const karar=rm>.12&&bozuk>.25&&don>.5?'duzensiz':bozuk>.12?'tek':'duzenli';return{karar,rm,bozuk,don};
}
kok.Dalga={coz,yas,ozellik,duzen,izgara,suz,orta,FS,N};
})(typeof globalThis!=='undefined'?globalThis:this);
