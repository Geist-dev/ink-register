/* Ink Register — deterministic two-plate registration stress test. MIT */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.InkRegister=factory();})(typeof globalThis==='object'?globalThis:this,()=>{
'use strict';
const maxSide=512,maxRadius=12;
function requireInt(value,min,max,name){if(!Number.isInteger(value)||value<min||value>max)throw new RangeError(name+' must be an integer in '+min+'..'+max);}
function checkSize(w,h){requireInt(w,1,maxSide,'width');requireInt(h,1,maxSide,'height');}
function maskCheck(a,w,h){if(!(a instanceof Uint8Array)||a.length!==w*h||a.some(x=>x!==0&&x!==1))throw new TypeError('Expected binary Uint8Array of width × height');}
function fromRGBA(rgba,w,h,threshold=128){
 checkSize(w,h);requireInt(threshold,1,255,'threshold');if(rgba.length!==4*w*h)throw new RangeError('Wrong RGBA length');
 const mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++){
  const j=i*4, darkness=(255-((2126*rgba[j]+7152*rgba[j+1]+722*rgba[j+2])/10000))*rgba[j+3]/255;
  mask[i]=darkness>=threshold?1:0;
 }
 return mask;
}
function prefix(a,w,h) {
 const stride=w+1,p=new Uint32Array(stride*(h+1));
 for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=a[y*w+x];p[(y+1)*stride+x+1]=s+p[y*stride+x+1];}}
 return p;
}
function box(p,w,x0,y0,x1,y1){const s=w+1;return p[y1*s+x1]-p[y0*s+x1]-p[y1*s+x0]+p[y0*s+x0];}
function morph(a,w,h,r,erode){
 checkSize(w,h);maskCheck(a,w,h);requireInt(r,0,maxRadius,'radius');
 if(!r)return a.slice();
 const p=prefix(a,w,h),out=new Uint8Array(a.length),full=(2*r+1)**2;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const count=box(p,w,Math.max(0,x-r),Math.max(0,y-r),Math.min(w,x+r+1),Math.min(h,y+r+1));
  out[y*w+x]=erode?(count===full?1:0):(count>0?1:0);
 }
 return out;
}
function analyze(a,b,w,h,radius,trap){
 checkSize(w,h);maskCheck(a,w,h);maskCheck(b,w,h);requireInt(radius,0,maxRadius,'shift radius');requireInt(trap,0,maxRadius,'spread radius');
 const union=Uint8Array.from(a,(v,i)=>v|b[i]),core=morph(union,w,h,radius,true),spread=morph(b,w,h,trap,false);
 let coreCount=0,eligible=0,added=0,overlap=0,spill=0;
 const xs=[],ys=[];
 for(let i=0;i<a.length;i++){
  if(core[i]){coreCount++;if(!a[i]){eligible++;xs.push(i%w);ys.push(Math.floor(i/w));}}
  if(spread[i]&&!b[i]){added++;if(a[i])overlap++;else spill++;}
 }
 const offsets=[];let worstBefore=null,worstAfter=null;
 for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
  let before=0,after=0;
  for(let k=0;k<xs.length;k++){
   const x=xs[k]-dx,y=ys[k]-dy;
   if(x<0||x>=w||y<0||y>=h){before++;after++;continue;}
   const i=y*w+x;before+=1-b[i];after+=1-spread[i];
  }
  const item={dx,dy,before,after};offsets.push(item);
  if(!worstBefore||before>worstBefore.before||(before===worstBefore.before&&Math.abs(dx)+Math.abs(dy)<Math.abs(worstBefore.dx)+Math.abs(worstBefore.dy)))worstBefore=item;
  if(!worstAfter||after>worstAfter.after||(after===worstAfter.after&&Math.abs(dx)+Math.abs(dy)<Math.abs(worstAfter.dx)+Math.abs(worstAfter.dy)))worstAfter=item;
 }
 return {w,h,radius,trap,coreCount,eligible,added,overlap,spill,offsets,worstBefore,worstAfter,core,spread};
}
function lossMap(a,b,core,w,h,dx,dy){
 checkSize(w,h);maskCheck(a,w,h);maskCheck(b,w,h);maskCheck(core,w,h);requireInt(dx,-maxRadius,maxRadius,'dx');requireInt(dy,-maxRadius,maxRadius,'dy');
 const map=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,sx=x-dx,sy=y-dy;
  if(core[i]&&!a[i]&&(sx<0||sx>=w||sy<0||sy>=h||!b[sy*w+sx]))map[i]=1;
 }
 return map;
}
function sample(w=384,h=256){
 checkSize(w,h);
 const a=new Uint8Array(w*h),b=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const X=(x+.5)/w,Y=(y+.5)/h,i=y*w+x;
  // Original geometric postcard, intentional adjacent ink regions and paper cutouts.
  const circle=((X-.5)/.35)**2+((Y-.43)/.34)**2<=1;
  const cut=(Math.abs(X-.5)<.013 && Y>.26&&Y<.45)||((X-.62)**2+(Y-.30)**2<.018**2);
  if(circle&&!cut){const boundary=.49+.08*Math.sin(10*Y);if(X<boundary)a[i]=1;else b[i]=1;}
  if(Y>.80&&Y<.88&&X>.15&&X<.85){if(X<.51)a[i]=1;else b[i]=1;}
  if(Y>.91&&Y<.935&&X>.20&&X<.80){if(X<.39||X>.64)a[i]=1;else b[i]=1;}
 }
 return {a,b,w,h};
}
return {maxSide,maxRadius,fromRGBA,morph,analyze,lossMap,sample};
});
