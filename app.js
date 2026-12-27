'use strict';
const E=InkRegister,$=id=>document.getElementById(id);
let source=null,analysis=null,selected=null,mode='before',loading=false;
const nfmt=new Intl.NumberFormat('en-US');
const colors={paper:[250,247,233],a:[37,105,132],b:[238,118,81],both:[98,64,70],gap:[255,215,61]};
function status(id,message,error=false){const e=$(id);e.textContent=message;e.classList.toggle('error',error);}
function sample(){source={...E.sample(),sample:true,originalWidth:384,originalHeight:256};$('nameA').textContent='Sample plate A';$('nameB').textContent='Sample plate B';$('fileA').value='';$('fileB').value='';status('fileStatus','Built-in geometric example · 384 × 256');run();}
function values(){return{radius:Number($('radius').value),trap:Number($('trap').value),threshold:Number($('threshold').value)};}
function sync(){const{radius,trap,threshold}=values();$('radiusValue').textContent=radius+' px';$('trapValue').textContent=trap+' px';$('thresholdValue').textContent=threshold+' / 255';}
async function decode(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Choose a PNG, JPEG or WebP for both plates.');
 if(file.size>32*1024*1024)throw new Error('Use files smaller than 32 MiB.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth*img.naturalHeight>25000000)throw new Error('Maximum decoded image area is 25 megapixels.');
  const scale=Math.min(1,E.maxSide/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,w,h);
  return{rgba:c.getImageData(0,0,w,h).data,w,h,ow:img.naturalWidth,oh:img.naturalHeight};
 }finally{URL.revokeObjectURL(url);}
}
async function loadFiles(){
 if(loading)return;loading=true;$('load').disabled=true;$('sample').disabled=true;
 try{
  const fa=$('fileA').files[0],fb=$('fileB').files[0],a=await decode(fa),b=await decode(fb);
  if(a.ow!==b.ow||a.oh!==b.oh)throw new Error('The original plate dimensions must match exactly.');
  source={sample:false,rgbaA:a.rgba,rgbaB:b.rgba,w:a.w,h:a.h,originalWidth:a.ow,originalHeight:a.oh};
  $('nameA').textContent=fa.name;$('nameB').textContent=fb.name;
  status('fileStatus',a.ow+' × '+a.oh+' original · '+a.w+' × '+a.h+' analysis'+(a.w!==a.ow||a.h!==a.oh?' (resampled)':' (native size)'));
  run();
 }catch(e){status('fileStatus',e.message+' Previous loaded artwork retained.',true);}
 finally{loading=false;$('load').disabled=false;$('sample').disabled=false;}
}
function run(){
 if(!source)return;
 sync();
 try{
  const {radius,trap,threshold}=values(),{w,h}=source;
  if(!source.sample){source.a=E.fromRGBA(source.rgbaA,w,h,threshold);source.b=E.fromRGBA(source.rgbaB,w,h,threshold);}
  analysis=E.analyze(source.a,source.b,w,h,radius,trap);
  analysis.threshold=source.sample?null:threshold;
  $('worstBefore').textContent=nfmt.format(analysis.worstBefore.before);$('worstAfter').textContent=nfmt.format(analysis.worstAfter.after);$('spill').textContent=nfmt.format(analysis.spill);
  $('caseCount').textContent=analysis.offsets.length+' offsets';
  $('coreInfo').textContent=nfmt.format(analysis.coreCount)+' reference-interior pixels · '+nfmt.format(analysis.eligible)+' originally B-only · '+nfmt.format(analysis.overlap)+' new A/B overlap pixels at alignment.';
  $('emptyWarning').hidden=analysis.eligible!==0;
  status('status','Tested ±'+radius+' px; spread '+trap+' px.'+(source.sample?' Sample is binary; threshold does not affect it.':''));
  select(analysis.worstBefore);buildGrid();
 }catch(e){status('status',e.message,true);}
}
function draw(canvas,a,b,loss,dx,dy,highlight){
 const {w,h}=analysis;canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,sx=x-dx,sy=y-dy,bitA=a[i],bitB=sx>=0&&sx<w&&sy>=0&&sy<h?b[sy*w+sx]:0;
  const c=highlight&&loss[i]?colors.gap:bitA?(bitB?colors.both:colors.a):bitB?colors.b:colors.paper,j=i*4;
  im.data[j]=c[0];im.data[j+1]=c[1];im.data[j+2]=c[2];im.data[j+3]=255;
 }
 ctx.putImageData(im,0,0);
}
function select(item){
 if(!item||!analysis)return;selected=item;
 const a=source.a,b=source.b,{core,spread,w,h}=analysis,{dx,dy,before,after}=item,highlight=$('highlight').checked;
 draw($('before'),a,b,E.lossMap(a,b,core,w,h,dx,dy),dx,dy,highlight);
 draw($('after'),a,spread,E.lossMap(a,spread,core,w,h,dx,dy),dx,dy,highlight);
 for(const [id,value] of [['offsetX',dx],['offsetY',dy]]){const el=$(id);el.min=-analysis.radius;el.max=analysis.radius;el.value=value;}
 $('offsetLabel').textContent='Offset: x '+dx+' px / y '+dy+' px';
 $('beforeCount').textContent=nfmt.format(before);$('afterCount').textContent=nfmt.format(after);
 $('selectedInfo').textContent='Selected shift ('+dx+', '+dy+'): '+nfmt.format(before)+' → '+nfmt.format(after)+' gap pixels.';
 for(const button of $('matrix').children){const active=Number(button.dataset.dx)===dx&&Number(button.dataset.dy)===dy;button.setAttribute('aria-pressed',String(active));button.tabIndex=active?0:-1;}
}
function buildGrid(){
 const matrix=$('matrix'),max=analysis.worstBefore.before;matrix.replaceChildren();matrix.style.gridTemplateColumns='repeat('+(analysis.radius*2+1)+',minmax(0,1fr))';$('scaleMax').textContent=nfmt.format(max)+' pixels';
 for(const item of analysis.offsets){
  const button=document.createElement('button'),v=max?item[mode]/max:0,ratio=Math.sqrt(v);
  button.style.backgroundColor='rgb('+[Math.round(233+(191-233)*ratio),Math.round(233+(73-233)*ratio),Math.round(223+(45-223)*ratio)].join(',')+')';
  button.dataset.dx=item.dx;button.dataset.dy=item.dy;
  button.title='x '+item.dx+', y '+item.dy+': '+item[mode]+' gaps';button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-pressed',String(item===selected));button.tabIndex=item===selected?0:-1;button.addEventListener('click',()=>select(item));
  button.addEventListener('keydown',e=>{const deltas={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!deltas[e.key])return;
    e.preventDefault();const [x,y]=deltas[e.key],next=[...matrix.children].find(n=>Number(n.dataset.dx)===item.dx+x&&Number(n.dataset.dy)===item.dy+y);if(next){next.click();next.focus();}});
  matrix.append(button);
 }
}
function chooseMode(next){mode=next;$('mapBefore').setAttribute('aria-pressed',String(next==='before'));$('mapAfter').setAttribute('aria-pressed',String(next==='after'));buildGrid();}
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function exportJSON(){const {core,spread,...data}=analysis;const payload={schema:'ink-register/1',source:{originalWidth:source.originalWidth,originalHeight:source.originalHeight,sample:source.sample},...data,selected,units:'analysis pixels',model:'binary plates, integer translations in square, eroded aligned union'};
 save(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),'ink-register-proof.json');}
function exportPNG(){
 const {w,h}=analysis,scale=Math.max(1,Math.ceil(320/Math.max(w,h))),pw=w*scale,ph=h*scale,c=document.createElement('canvas');const column=Math.max(340,pw);c.width=column*2+60;c.height=ph+124;
 const ctx=c.getContext('2d');ctx.fillStyle='#efece3';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#17485c';ctx.font='bold 20px sans-serif';ctx.fillText('INK REGISTER / shift '+selected.dx+', '+selected.dy+' px',20,29);
 ctx.font='13px sans-serif';ctx.fillText('Original: '+selected.before+' gap pixels',20,54);ctx.fillText('Spread '+analysis.trap+' px: '+selected.after+' gap pixels',column+40,54);ctx.imageSmoothingEnabled=false;
 ctx.drawImage($('before'),20,64,pw,ph);ctx.drawImage($('after'),column+40,64,pw,ph);ctx.fillText('Analysis '+w+'×'+h+' · binary approximation · not a press certification',20,ph+88);
 ctx.fillText($('highlight').checked?'Yellow = newly exposed reference-interior paper':'Gap overlay off',20,ph+106);
 c.toBlob(blob=>{if(blob)save(blob,'ink-register-proof.png');},'image/png');
}
$('load').addEventListener('click',loadFiles);$('sample').addEventListener('click',sample);$('run').addEventListener('click',run);
for(const id of ['radius','trap','threshold'])$(id).addEventListener('input',()=>{sync();status('status','Settings changed. Run stress test to update the proof.');});
$('highlight').addEventListener('change',()=>select(selected));
$('worst').addEventListener('click',()=>select(analysis.worstBefore));$('worstSpread').addEventListener('click',()=>select(analysis.worstAfter));$('aligned').addEventListener('click',()=>select(analysis.offsets.find(p=>p.dx===0&&p.dy===0)));
for(const id of ['offsetX','offsetY'])$(id).addEventListener('change',()=>{const clamp=v=>Math.min(analysis.radius,Math.max(-analysis.radius,Math.round(Number(v)||0)));const dx=clamp($('offsetX').value),dy=clamp($('offsetY').value);select(analysis.offsets.find(p=>p.dx===dx&&p.dy===dy));});
$('mapBefore').addEventListener('click',()=>chooseMode('before'));$('mapAfter').addEventListener('click',()=>chooseMode('after'));$('exportJSON').addEventListener('click',exportJSON);$('exportPNG').addEventListener('click',exportPNG);
sample();
