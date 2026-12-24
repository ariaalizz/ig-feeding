// Todo el color se trabaja en Lab y se aplica con una tabla 3D por foto.
const lin=Float32Array.from({length:256},(_,i)=>{i/=255;return i>.04045?((i+.055)/1.055)**2.4:i/12.92});
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const fw=t=>t>.008856?Math.cbrt(t):7.787*t+16/116, fi=t=>t>.206893?t*t*t:(t-16/116)/7.787;
export function toLab(r,g,b){r=lin[r];g=lin[g];b=lin[b];
 const x=fw((.4124*r+.3576*g+.1805*b)/.9505),y=fw(.2126*r+.7152*g+.0722*b),z=fw((.0193*r+.1192*g+.9505*b)/1.089);
 return[116*y-16,500*(x-y),200*(y-z)]}
const enc=v=>v<=0?0:v>=1?255:255*(v>.0031308?1.055*v**(1/2.4)-.055:12.92*v);
function toRgb(L,a,b){const y=(L+16)/116,X=.9505*fi(y+a/500),Y=fi(y),Z=1.089*fi(y-b/200);
 return[enc(3.2406*X-1.5372*Y-.4986*Z),enc(-.9689*X+1.8758*Y+.0415*Z),enc(.0557*X-.204*Y+1.057*Z)]}
const med=v=>v.sort((p,q)=>p-q)[v.length>>1]||0;
// Mide la luz de la foto: fondo claro, tinte y negros
export function analyze(d){const P=[];for(let i=0;i<d.length;i+=4)P.push(toLab(d[i],d[i+1],d[i+2]));
 const s=P.map(p=>p[0]).sort((a,b)=>a-b),at=q=>s[Math.floor(q*(s.length-1))],cut=at(.6);
 const ref=P.filter(p=>p[0]>=cut&&Math.hypot(p[1],p[2])<38);
 if(ref.length<P.length*.04)return{bg:at(.8),a:0,b:0,lo:at(.01),conf:0};
 const a=med(ref.map(p=>p[1])),b=med(ref.map(p=>p[2])),bg=med(ref.map(p=>p[0]));
 const near=P.filter(p=>{const k=p[0]/bg;return p[0]>bg*.7&&Math.hypot(p[1]-a*k,p[2]-b*k)<9}).length/P.length;
 return{bg,a,b,lo:at(.01),conf:ss(.12,.42,near)}}
export function makeLut(m,S,o){const N=33,T=new Float32Array(N*N*N*3),k=o.mix/100;
 let C0=Math.hypot(m.a,m.b),amt=m.conf*(m.b<0&&C0>22?22/C0:1);
 const tgt=Math.max(m.bg-14,Math.min(S.luz,m.bg+10+38*m.conf)),lo=Math.min(m.lo,28,m.bg-20),B=S.negro,cl=S.limpio/100;
 let n=0;
 for(let r=0;r<N;r++)for(let g=0;g<N;g++)for(let b=0;b<N;b++){
  const R=Math.round(r*255/32),G=Math.round(g*255/32),U=Math.round(b*255/32);
  let[L,A,Q]=toLab(R,G,U);const w=Math.min(1.1,L/m.bg)*amt;A-=m.a*w;Q-=m.b*w;
  let t=(L-lo)/(m.bg-lo),Y;
  if(t<=0)Y=B*Math.max(0,L)/Math.max(1,lo);
  else if(t<1){t+=cl*.75*m.conf*t**4*(1-t);const c=S.contraste/100;t+=c*.55*t*(1-t)*(2*t-1);Y=B+(tgt-B)*t}
  else Y=tgt+(100-tgt)*(L-m.bg)/Math.max(1,100-m.bg)*.9;
  Y=Math.max(0,Math.min(100,Y+o.luz*Math.sin(Math.PI*Math.min(1,Y/100))**.7*.6));
  const C=Math.hypot(A,Q),h=(Math.atan2(Q,A)*180/Math.PI+360)%360;
  const skin=Math.exp(-(((h-48)/26)**2)),gr=Math.exp(-(((h-125)/35)**2));
  let f=S.color/100*(1+.45*skin-.25*gr)*(1+o.color/100);
  f*=1-cl*ss(66,86,Y)*(1-ss(6,18,C));
  A=A*f+S.temp*.12*ss(0,60,Y);Q=Q*f+S.temp*.5*ss(0,60,Y);
  const p=toRgb(Y,A,Q);
  T[n++]=R+(p[0]-R)*k;T[n++]=G+(p[1]-G)*k;T[n++]=U+(p[2]-U)*k}
 return T}
export function applyLut(d,T){const X=33*33*3,q=32/255;let s=1;
 for(let i=0;i<d.length;i+=4){const r=d[i]*q,g=d[i+1]*q,b=d[i+2]*q,r0=Math.min(31,r|0),g0=Math.min(31,g|0),b0=Math.min(31,b|0),x=r-r0,y=g-g0,z=b-b0,p=r0*X+g0*99+b0*3;
  s=s*16807%2147483647;const dz=s/2147483647-.5;
  for(let c=0;c<3;c++){const e=p+c;
   const a=T[e]*(1-z)+T[e+3]*z,f=T[e+99]*(1-z)+T[e+102]*z,h=T[e+X]*(1-z)+T[e+X+3]*z,j=T[e+X+99]*(1-z)+T[e+X+102]*z;
   d[i+c]=(a*(1-y)+f*y)*(1-x)+(h*(1-y)+j*y)*x+dz}}}
