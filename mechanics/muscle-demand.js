/* Educational, single-representative line of action. No claim of real individual muscle force. */
(() => {
'use strict';
const $ = id=>document.getElementById(id), root=document.querySelector('.focus-graphs');
if(!root||!$('stage')||!$('curve'))return;
const heading=root.querySelector('h2'), previous=[...root.children].filter(x=>x!==heading);
const details=document.createElement('details');details.className='muscle-joints-detail';
const summary=document.createElement('summary');summary.textContent='關節力矩詳細曲線（原數據）';
details.append(summary,...previous);
const detailRoot=document.querySelector('.focus-remainder');(detailRoot||root).prepend(details);
const panel=document.createElement('div');panel.className='muscle-estimate-panel';
panel.innerHTML='<div class="muscle-estimate-top"><div><strong id="muscle-estimate-name">目標肌肉</strong><br><span id="muscle-estimate-mode"></span></div><div class="muscle-estimate-current"><b id="muscle-estimate-number">–</b><span>%</span></div></div><svg id="muscle-estimate-chart" viewBox="0 0 360 175" role="img" aria-label="目標肌肉相對負荷估算曲線"></svg><div id="muscle-estimate-note" class="muscle-estimate-note"></div><button id="muscle-joint-toggle" class="muscle-joint-toggle" type="button">查看關節力矩詳細曲線</button>';
root.append(panel);heading.textContent='目標肌肉 · 相對負荷';
$('muscle-joint-toggle').addEventListener('click',()=>{const outer=details.closest('.focus-more');if(outer)outer.open=true;details.open=true;details.scrollIntoView({block:'nearest',behavior:'smooth'})});
const css=document.createElement('style');css.textContent=`
.muscle-estimate-panel{color:#e7edf6;min-width:0}
.muscle-estimate-top{display:flex;align-items:center;justify-content:space-between;gap:9px;background:#172b43;border-radius:8px;padding:7px 10px;margin:3px 0}
.muscle-estimate-top strong{font-size:15px;color:#ffadbd}.muscle-estimate-top span{font-size:11px;color:#b9cee2}
.muscle-estimate-current{flex:none;font-variant-numeric:tabular-nums;color:#ffb6c5}.muscle-estimate-current b{font-size:28px;line-height:1}.muscle-estimate-current span{font-size:14px;color:#ffb6c5}
#muscle-estimate-chart{display:block;width:100%;height:clamp(130px,22vw,220px);background:#101f32;border-radius:8px}
.muscle-estimate-note{font-size:11px;color:#c6d3e2;line-height:1.4;margin:6px 0}.muscle-joint-toggle{font-size:11px!important;min-height:27px;padding:4px 8px!important}
.muscle-joints-detail{background:#112237;padding:9px;border:1px solid #354965;border-radius:8px;margin-bottom:10px}.muscle-joints-detail summary{cursor:pointer;font-size:14px;color:#eac498;font-weight:650}.muscle-joints-detail svg{width:100%;max-height:340px}
@media(max-width:630px){#muscle-estimate-chart{height:124px!important}.muscle-estimate-top{padding:5px 7px}.muscle-estimate-current b{font-size:23px}.muscle-estimate-note{font-size:10px;margin:3px 0}}
`;document.head.append(css);
const V=p=>[p.x,p.y,p.z],Sub=(a,b)=>a.map((x,i)=>x-b[i]),Dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),Cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],Norm=a=>Math.hypot(...a),Unit=a=>{const n=Norm(a);return n>1e-9?a.map(x=>x/n):null};
const cache=new WeakMap();
function compute(e){
 const model=anatomy.models[e.id],name=anatomy.names[model.primary].zh;
 // Same instantaneous shoulder axis as source model (positive direction of concentric travel).
 const arms=e.frames.map((f,i)=>{
   const s=V(f.S),u=Unit(Sub(V(f.E),s)),lo=e.frames[Math.max(0,i-1)],hi=e.frames[Math.min(e.frames.length-1,i+1)],u0=Unit(Sub(V(lo.E),V(lo.S))),u1=Unit(Sub(V(hi.E),V(hi.S)));
   const axis=u&&u0&&u1?Unit(Cross(u,Sub(u1,u0))):null;
   const path=model.frames[i][model.primary].points.map(V),ins=path.at(-1),tangent=Unit(Sub(path.at(-2),ins));
   return axis&&tangent?Dot(Cross(Sub(ins,s),tangent),axis):null;
 });
 // With only schematic insertions and no scapular motion, an arm below 1 model cm
 // or changing sign is not reliable enough for division. Do not clamp the geometry
 // or silently invert the muscle role. A constant moment arm proxy is explicit.
 const valid=arms.every(r=>Number.isFinite(r)&&r>=1&&r<=12);
 const machine=e.forceType==='unknown-machine';
 const torque=e.frames.map(f=>machine?1:Math.max(0,Number.isFinite(f.shoulder)?f.shoulder:0));
 const raw=torque.map((n,i)=>valid?n/arms[i]:n);
 const peak=Math.max(...raw),percent=raw.map(v=>peak>1e-10?v/peak*100:0);
 const mode=valid?(machine?'理想均勻器械 · 單肌假設估算':'單肌假設 · 路徑力臂估算'):(machine?'理想均勻器械 · 力矩代理':'固定力臂假設 · 相對負荷代理');
 const note=valid?(machine?'假設器械關節力矩均勻，再除以示意肌肉力臂。真實凸輪未知。':'用相關肩力矩除以示意內部力臂；假設全由目標代表束承擔，非實際肌力。'):(machine?'真實凸輪及可靠內部力臂未有資料，顯示理想均勻參考。':'現有肌肉路徑不足以可靠計算全程內部力臂；保留相關關節負荷作相對代理，不當肌力。');
 return {name,arms,raw,peak,percent,mode,note,valid,machine,peakFrame:raw.indexOf(peak)};
}
function paint(){
 const e=ex;let m=cache.get(e);if(!m){m=compute(e);cache.set(e,m)}
 $('muscle-estimate-name').textContent=m.name;$('muscle-estimate-mode').textContent=m.mode;
 $('muscle-estimate-number').textContent=String(Math.round(m.percent[t]));
 $('muscle-estimate-note').textContent=m.note+' 每次設定峰值=100%；非肌肉出力百分比。';
 const x=i=>32+i*3.02,y=v=>143-v*1.10;
 let svg='';for(const v of [0,25,50,75,100])svg+='<line x1="32" x2="334" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#35485e" stroke-dasharray="3 4"/><text x="6" y="'+(y(v)+4)+'" fill="#9eb4cb" font-size="10">'+v+'</text>';
 for(const i of [0,25,50,75,100])svg+='<text x="'+x(i)+'" y="162" text-anchor="middle" fill="#9eb4cb" font-size="10">'+i+'%</text>';
 const line=m.percent.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join(' ');
 svg+='<path d="'+line+'" fill="none" stroke="#ff94af" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/><line x1="'+x(t)+'" x2="'+x(t)+'" y1="29" y2="143" stroke="#f6d9e0" stroke-dasharray="3 4" opacity=".7"/><circle cx="'+x(t)+'" cy="'+y(m.percent[t])+'" r="4.7" stroke="#102038" stroke-width="1.8" fill="#ffb0c3"/>';
 $('muscle-estimate-chart').innerHTML=svg;
}
const oldUpdate=update;
update=function(i){oldUpdate(i);paint()};
paint();
})();
