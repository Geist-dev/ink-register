'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),E=require('../engine.js');
const sum=a=>a.reduce((s,x)=>s+x,0);
function simpleMorph(a,w,h,r,erode){
 return Uint8Array.from(a,(_,i)=>{const x=i%w,y=Math.floor(i/w);let n=0;for(let yy=y-r;yy<=y+r;yy++)for(let xx=x-r;xx<=x+r;xx++)if(xx>=0&&xx<w&&yy>=0&&yy<h)n+=a[yy*w+xx];return erode?Number(n===(2*r+1)**2):Number(n>0);});
}
function mask(w,h,f){return Uint8Array.from({length:w*h},(_,i)=>Number(f(i%w,Math.floor(i/w))));}
test('white and transparency are paper, threshold exact for grayscale',()=>{
 const pixels=Uint8ClampedArray.from([0,0,0,255,255,255,255,255,0,0,0,0,127,127,127,255,128,128,128,255,0,0,0,128]);
 assert.deepEqual([...E.fromRGBA(pixels,6,1,128)],[1,0,0,1,0,1]);
 assert.deepEqual([...E.fromRGBA(pixels,6,1,255)],[1,0,0,0,0,0]);
});
test('square dilation/erosion match direct neighborhood reference',()=>{
 let seed=381;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed<0x80000000?1:0;};
 let cases=0;
 for(let h=1;h<=8;h++)for(let w=1;w<=9;w++){const a=mask(w,h,random);for(let r=0;r<=4;r++)for(const erode of [false,true]){assert.deepEqual(E.morph(a,w,h,r,erode),simpleMorph(a,w,h,r,erode));cases++;}}
 assert.equal(cases,720);
});
test('all shifts match independent pixelwise reference on 100 fixtures',()=>{
 let seed=7; const bit=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return Number(seed<0xa0000000);};
 let checks=0;
 for(let t=0;t<100;t++){
  const w=4+t%7,h=5+t%6,r=t%3,trap=(t+1)%4,a=mask(w,h,bit),b=mask(w,h,bit),u=Uint8Array.from(a,(v,i)=>v|b[i]),core=simpleMorph(u,w,h,r,true),spread=simpleMorph(b,w,h,trap,false),result=E.analyze(a,b,w,h,r,trap);
  assert.deepEqual(result.core,core);assert.deepEqual(result.spread,spread);
  assert.equal(result.coreCount,sum(core));assert.equal(result.eligible,sum(core.map((v,i)=>v&&!a[i])));
  assert.equal(result.added,sum(spread.map((v,i)=>v&&!b[i])));assert.equal(result.added,result.overlap+result.spill);
  assert.equal(result.offsets.length,(2*r+1)**2);
  for(const item of result.offsets){
   let before=0,after=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,xx=x-item.dx,yy=y-item.dy;if(!core[i]||a[i])continue;
    const valid=xx>=0&&xx<w&&yy>=0&&yy<h;
    if(!valid||!b[yy*w+xx])before++;
    if(!valid||!spread[yy*w+xx])after++;
   }
   assert.equal(item.before,before);assert.equal(item.after,after);
   assert.equal(sum(E.lossMap(a,b,core,w,h,item.dx,item.dy)),before);
   assert.equal(sum(E.lossMap(a,spread,core,w,h,item.dx,item.dy)),after);
   assert.ok(after<=before);checks++;
  }
  assert.equal(result.worstBefore.before,Math.max(...result.offsets.map(v=>v.before)));
  assert.equal(result.worstAfter.after,Math.max(...result.offsets.map(v=>v.after)));
 }
 assert.equal(checks,1156);
});
test('known adjacent rectangles: trap 2 covers shift 2, paper margin is excluded',()=>{
 const w=20,h=14,a=mask(w,h,(x,y)=>x>=2&&x<10&&y>=2&&y<12),b=mask(w,h,(x,y)=>x>=10&&x<18&&y>=2&&y<12),r=E.analyze(a,b,w,h,2,2);
 assert.equal(r.worstBefore.before,12);assert.equal(r.worstBefore.dx,2);assert.equal(r.worstAfter.after,0);assert.equal(r.worstAfter.dx,0);assert.equal(r.coreCount,72);assert.equal(r.eligible,36);assert.ok(r.spill>0);
});
test('sample regression and exhaustive radius 6 coverage',()=>{const{a,b,w,h}=E.sample();const r=E.analyze(a,b,w,h,6,3);assert.equal(r.offsets.length,169);assert.equal(r.worstBefore.before,1002);assert.equal(r.worstAfter.after,449);assert.equal(r.spill,3051);assert.equal(r.overlap,939);});
test('empty mask or completely overlapping plate cannot claim evaluated interior',()=>{const a=new Uint8Array(16),b=new Uint8Array(16);let r=E.analyze(a,b,4,4,2,1);assert.equal(r.coreCount,0);assert.equal(r.eligible,0);assert.equal(r.worstBefore.before,0);a.fill(1);b.fill(1);r=E.analyze(a,b,4,4,1,0);assert.equal(r.coreCount,4);assert.equal(r.eligible,0);});
test('zero tolerance preserves aligned coverage and a zero spread is a no-op',()=>{const {a,b,w,h}=E.sample(51,25),r=E.analyze(a,b,w,h,0,0);assert.deepEqual(r.spread,b);assert.equal(r.offsets.length,1);assert.equal(r.worstBefore.before,0);assert.equal(r.added,0);});
test('invalid input rejected without mutating source arrays',()=>{const a=Uint8Array.of(1,0,1,0),b=a.slice();E.analyze(a,b,2,2,1,2);assert.deepEqual(a,b);assert.throws(()=>E.analyze(a,b,1,4,13,0));assert.throws(()=>E.analyze(a,b,2,2,1,.5));assert.throws(()=>E.analyze(a,b,2,3,1,1));assert.throws(()=>E.analyze(Uint8Array.of(2,0,0,0),b,2,2,1,1));assert.throws(()=>E.fromRGBA([],1,1));});
test('full tolerance window, radius-sized spread guarantees zero gaps in this restricted model',()=>{const {a,b,w,h}=E.sample(512,512),r=E.analyze(a,b,w,h,12,12);assert.equal(r.offsets.length,625);assert.equal(r.worstAfter.after,0);assert.ok(r.worstBefore.before>0);assert.ok(r.spill>0);});
