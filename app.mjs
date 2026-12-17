import {simulate,batch,validate} from './engine.mjs';
const $=id=>document.getElementById(id), NS="http://www.w3.org/2000/svg";
const kinds={agent:["Agent","#3b6bb3"],orchestrator:["Orchestrator","#7957a8"],data:["Data source","#168b88"],tool:["Tool","#65778c"],memory:["Memory","#a16b23"],human:["Human","#65778c"],outcome:["Business outcome","#b24e58"]};
const el=(tag,attrs={},parent)=>{const x=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);if(parent)parent.append(x);return x};
function node(id,label,type,x,y,control=0,loss=0){return {id,label,type,x,y,control,loss}}
function edge(source,target,p=.65){return {id:source+"-"+target,source,target,p}}
function template(name){
 let nodes,edges;
 if(name==="chain"){
 nodes=[node("a","Research","agent",120,280),node("b","Analysis","agent",310,280),node("c","Verification","human",500,280,.7),node("d","Decision","orchestrator",690,280),node("e","Execution","outcome",880,280,0,10000)];edges=[edge("a","b"),edge("b","c"),edge("c","d"),edge("d","e")];
 }else if(name==="hub"){
 nodes=[node("a","Coordinator","orchestrator",500,95),node("b","Research","agent",170,260),node("c","Analysis","agent",500,260,.5),node("d","Review","agent",830,260,.7),node("e","Decision","outcome",500,455,0,10000)];edges=[edge("a","b"),edge("a","c"),edge("a","d"),edge("b","e"),edge("c","e"),edge("d","e")];
 }else if(name==="mesh"){
 nodes=[node("a","Agent A","agent",190,155),node("b","Agent B","agent",500,100),node("c","Agent C","agent",810,155,.5),node("d","Agent D","agent",500,340),node("e","Execution","outcome",810,450,0,10000)];edges=[edge("a","b"),edge("b","c"),edge("c","d"),edge("d","a"),edge("b","d"),edge("c","e"),edge("d","e")];
 }else if(name==="shared"){
 nodes=[node("a","Shared data","data",500,70),node("b","Research","agent",150,255),node("c","Analysis","agent",500,255),node("d","Review","agent",850,255,.7),node("e","Decision","outcome",500,465,0,10000)];edges=[edge("a","b",.9),edge("a","c",.9),edge("a","d",.9),edge("b","e"),edge("c","e"),edge("d","e")];
 }else{
 nodes=[node("a","Financial data","data",110,280),node("b","Fundamentals","agent",340,140),node("c","Market analyst","agent",340,420),node("d","Lead decision","orchestrator",625,280,.7),node("e","Portfolio action","outcome",890,280,0,10000)];edges=[edge("a","b"),edge("a","c"),edge("b","d"),edge("c","d"),edge("d","e")];
 }
 return {version:1,nodes,edges,origin:"a",seed:42};
}
let model=template("parallel"), selected=null, connecting=false, from=null, drag=null, result=null, frame=0, timer=null, analysis=null;
let uid=0;
const pct=x=>(100*x).toFixed(1)+"%", usd=x=>x.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
const notice=s=>{$("notice").textContent=s};
function save(){try{localStorage.setItem("agentic-risk-sim-v1",JSON.stringify(model))}catch{}}
try{const saved=localStorage.getItem("agentic-risk-sim-v1");if(saved)model=validate(JSON.parse(saved))}catch{}
function stop(){if(timer!==null)clearInterval(timer);timer=null;$("run").textContent="▶ Run simulation"}
function resetPlayback(){stop();result=null;frame=0;renderGraph();renderPlayback()}
function changed(){resetPlayback();analysis=null;renderAnalytics();save();renderOrigin();renderInspector()}
function renderOrigin(){const s=$("origin");s.replaceChildren();for(const n of model.nodes){const o=document.createElement("option");o.value=n.id;o.textContent=n.label;s.append(o)}s.value=model.origin;$("seed").value=model.seed;$("networkCount").textContent=model.nodes.length+" components · "+model.edges.length+" connections"}
function renderGraph(){
 const svg=$("graph");svg.replaceChildren();
 const f=result?result.frames[frame]:null;
 const defs=el("defs",{},svg);
 for(const [id,color] of [["normal","#93a4b7"],["fault","#c53642"],["safe","#138066"],["selected","#215bb2"]]){
 const marker=el("marker",{id:"arrow-"+id,markerWidth:8,markerHeight:8,refX:7,refY:4,orient:"auto",markerUnits:"userSpaceOnUse"},defs);el("path",{d:"M0 0 L8 4 L0 8 Z",fill:color},marker)}
 for(const e of model.edges){
 const a=model.nodes.find(n=>n.id===e.source),b=model.nodes.find(n=>n.id===e.target);
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
 const extent=(x,y)=>Math.min(79/Math.max(Math.abs(x),.001),32/Math.max(Math.abs(y),.001));
 const start=extent(ux,uy),end=extent(ux,uy)+5;
 const x1=a.x+ux*Math.min(start,d*.3),y1=a.y+uy*Math.min(start,d*.3),x2=b.x-ux*Math.min(end,d*.3),y2=b.y-uy*Math.min(end,d*.3);
 const reverse=model.edges.some(r=>r.source===e.target&&r.target===e.source),bend=reverse?27:0;
 const mx=(x1+x2)/2-uy*bend,my=(y1+y2)/2+ux*bend;
 const path="M"+x1+" "+y1+" Q"+mx+" "+my+" "+x2+" "+y2;
 const active=f&&f.active.includes(e.id),blocked=active&&f.contained.includes(e.target);
 const state=selected?.kind==="edge"&&selected.id===e.id?"selected":active?(blocked?"safe":"fault"):"normal";
 const color={selected:"#215bb2",safe:"#138066",fault:"#c53642",normal:"#93a4b7"}[state];
 const g=el("g",{"data-edge":e.id,class:"edge",tabindex:0,role:"button","aria-label":a.label+" to "+b.label+", "+pct(e.p)},svg);
 el("path",{d:path,stroke:"transparent","stroke-width":18,fill:"none"},g);
 el("path",{d:path,stroke:color,"stroke-width":state==="normal"?2:3,fill:"none","marker-end":"url(#arrow-"+state+")",class:"visible"},g);
 const tx=(x1+2*mx+x2)/4,ty=(y1+2*my+y2)/4-9;
 el("rect",{x:tx-23,y:ty-11,width:46,height:18,rx:5,fill:"#f8fafc",opacity:.95},g);
 el("text",{x:tx,y:ty+2,"text-anchor":"middle","font-size":12,fill:color,"font-weight":600},g).textContent=Math.round(e.p*100)+"%";
 }
 for(const n of model.nodes){
 const failed=f?.failed.includes(n.id),contained=f?.contained.includes(n.id),chosen=selected?.kind==="node"&&selected.id===n.id;
 const color=failed?"#c53642":contained?"#138066":kinds[n.type][1];
 const g=el("g",{transform:"translate("+n.x+" "+n.y+")","data-node":n.id,class:"node",tabindex:0,role:"button","aria-label":n.label+", "+(failed?"failed":contained?"contained":"normal")},svg);
 if(n.control>0)el("rect",{x:-85,y:-38,width:170,height:76,rx:12,fill:"none",stroke:"#138066","stroke-dasharray":"5 4","stroke-width":1.8},g);
 el("rect",{x:-79,y:-32,width:158,height:64,rx:9,fill:failed?"#fff0f1":contained?"#e8f6f0":"#fff",stroke:chosen?"#215bb2":color,"stroke-width":chosen?3:1.7,class:"main"},g);
 el("rect",{x:-79,y:-32,width:6,height:64,rx:3,fill:color},g);
 const label=n.label.length>20?n.label.slice(0,19)+"…":n.label;
 el("text",{x:0,y:-3,"text-anchor":"middle","font-size":14,"font-weight":700,fill:"#24374b"},g).textContent=label;
 el("text",{x:0,y:16,"text-anchor":"middle","font-size":11,fill:color},g).textContent=failed?"FAILED":contained?"CONTAINED":kinds[n.type][0];
 if(n.id===model.origin){el("circle",{cx:71,cy:-27,r:7,fill:"#c53642",stroke:"#fff","stroke-width":2},g)}
 if(from===n.id)el("rect",{x:-89,y:-42,width:178,height:84,rx:13,fill:"none",stroke:"#215bb2","stroke-width":2},g);
 }
 $("delete").disabled=!selected||(selected.kind==="node"&&model.nodes.length===1);
}
function pick(kind,id){selected={kind,id};renderGraph();renderInspector()}
function clearConnect(){connecting=false;from=null;$("connect").setAttribute("aria-pressed","false")}
function newId(prefix){let id;do{id=prefix+(++uid)}while(model.nodes.some(n=>n.id===id)||model.edges.some(e=>e.id===id));return id}
for(const [type,[label,color]] of Object.entries(kinds)){
 const b=document.createElement("button"),dot=document.createElement("i");dot.className="dot";dot.style.background=color;b.append(dot,document.createTextNode(label));$("palette").append(b);
 b.onclick=()=>{if(model.nodes.length>=40)return notice("Maximum 40 components.");clearConnect();const id=newId("n"),i=model.nodes.length;model.nodes.push(node(id,label,type,130+(i%5)*185,100+(Math.floor(i/5)%4)*110,0,type==="outcome"?10000:0));selected={kind:"node",id};changed();notice("Drag the new component into position.")};
}
function chooseNode(id){
 if(connecting){if(!from){from=id;notice("Choose a destination component.");renderGraph();return}
 if(from===id){notice("Choose a different component.");return}
 if(model.edges.some(e=>e.source===from&&e.target===id)){notice("That connection already exists.");return}
 if(model.edges.length>=160){notice("Maximum 160 connections.");return}
 const e={id:newId("e"),source:from,target:id,p:.65};model.edges.push(e);clearConnect();selected={kind:"edge",id:e.id};changed();notice("Connection created. Adjust transmission in the inspector.");return}
 pick("node",id)
}
function svgPoint(event){const svg=$("graph"),pt=svg.createSVGPoint();pt.x=event.clientX;pt.y=event.clientY;return pt.matrixTransform(svg.getScreenCTM().inverse())}
$("graph").addEventListener("pointerdown",event=>{
 if(event.button!==0)return;const target=event.target.closest("[data-node]"),link=event.target.closest("[data-edge]");
 if(target){const id=target.dataset.node;chooseNode(id);if(connecting||selected?.kind!=="node"||selected.id!==id)return;const n=model.nodes.find(n=>n.id===id),p=svgPoint(event);drag={id,dx:n.x-p.x,dy:n.y-p.y,pointer:event.pointerId};$("graph").setPointerCapture(event.pointerId);event.preventDefault()}
 else if(link&&!connecting)pick("edge",link.dataset.edge);
 else if(!connecting){selected=null;renderGraph();renderInspector()}
});
$("graph").addEventListener("pointermove",event=>{if(!drag||drag.pointer!==event.pointerId)return;const p=svgPoint(event),n=model.nodes.find(n=>n.id===drag.id);n.x=Math.max(90,Math.min(910,p.x+drag.dx));n.y=Math.max(45,Math.min(515,p.y+drag.dy));renderGraph()});
function finishDrag(){if(drag){drag=null;save()}}
$("graph").addEventListener("pointerup",finishDrag);$("graph").addEventListener("pointercancel",finishDrag);$("graph").addEventListener("lostpointercapture",finishDrag);
$("graph").addEventListener("keydown",event=>{if(event.key!=="Enter"&&event.key!==" ")return;const n=event.target.closest("[data-node]"),e=event.target.closest("[data-edge]");if(n||e){event.preventDefault();if(n)chooseNode(n.dataset.node);else if(!connecting)pick("edge",e.dataset.edge)}});
$("connect").onclick=()=>{if(connecting){clearConnect();notice("Connection mode cancelled.")}else{connecting=true;from=null;$("connect").setAttribute("aria-pressed","true");notice("Select the source component, then the destination.")}renderGraph()};
$("delete").onclick=()=>{if(!selected)return;if(selected.kind==="node"){if(model.nodes.length===1)return;model.nodes=model.nodes.filter(n=>n.id!==selected.id);model.edges=model.edges.filter(e=>e.source!==selected.id&&e.target!==selected.id);if(model.origin===selected.id)model.origin=model.nodes[0].id}else model.edges=model.edges.filter(e=>e.id!==selected.id);selected=null;clearConnect();changed();notice("Component or connection removed.")};
function field(parent,label,type,value,commit,opts={}){
 const id="property-"+(++uid),l=document.createElement("label");l.htmlFor=id;l.textContent=label;parent.append(l);
 let input=document.createElement(type==="select"?"select":"input");input.id=id;if(type==="select"){for(const [v,text] of opts.choices){const o=document.createElement("option");o.value=v;o.textContent=text;input.append(o)}}else{input.type=type;for(const [k,v] of Object.entries(opts))input[k]=v}input.value=value;parent.append(input);input.onchange=()=>commit(input.value);return input
}
function range(parent,label,value,commit){const input=field(parent,label+" ("+Math.round(value*100)+"%)","range",Math.round(value*100),v=>commit(Number(v)/100),{min:0,max:100,step:1});input.oninput=()=>{input.previousElementSibling.textContent=label+" ("+input.value+"%)"}}
function renderInspector(){
 const p=$("inspector");p.replaceChildren();
 if(!selected){const h=document.createElement("p");h.className="hint";h.textContent="Select any node or connection. Configure its parameters here.";p.append(h);return}
 if(selected.kind==="node"){
 const n=model.nodes.find(n=>n.id===selected.id);if(!n)return;
 field(p,"Component name","text",n.label,v=>{n.label=v.trim().slice(0,40)||n.label;changed()},{maxLength:40});
 field(p,"Component type","select",n.type,v=>{n.type=v;if(v==="outcome"&&n.loss===0)n.loss=10000;changed()},{choices:Object.entries(kinds).map(([k,v])=>[k,v[0]])});
 range(p,"Control effectiveness",n.control,v=>{n.control=v;changed()});
 if(n.type==="outcome")field(p,"Illustrative loss (USD)","number",n.loss,v=>{const x=Number(v);if(Number.isFinite(x))n.loss=Math.max(0,Math.min(1e9,x));changed()},{min:0,max:1e9,step:100});
 const b=document.createElement("button");b.className="wide";b.textContent=n.id===model.origin?"Initial fault selected":"Inject fault here";b.disabled=n.id===model.origin;b.onclick=()=>{model.origin=n.id;changed()};p.append(b);
 }else{
 const e=model.edges.find(e=>e.id===selected.id);if(!e)return;
 const t=document.createElement("div");t.className="property-title";t.textContent=model.nodes.find(n=>n.id===e.source).label+" → "+model.nodes.find(n=>n.id===e.target).label;p.append(t);
 range(p,"Failure transmission",e.p,v=>{e.p=v;changed()});
 }
}
$("origin").onchange=()=>{model.origin=$("origin").value;changed()};
$("seed").onchange=()=>{const v=Number($("seed").value);if(Number.isInteger(v)&&v>=0&&v<=2147483647)model.seed=v;changed()};
$("controls").onchange=resetPlayback;
$("loadTemplate").onclick=()=>{if(!confirm("Replace the current network with the selected template?"))return;model=template($("template").value);selected=null;clearConnect();changed();notice("Template loaded.")};
$("reset").onclick=()=>{resetPlayback();notice("Playback reset. Model retained.")};
function renderPlayback(){
 const max=result?result.frames.length-1:0;$("timeline").max=max;$("timeline").value=frame;$("timeline").disabled=!result;$("prev").disabled=!result||frame===0;$("next").disabled=!result||frame===max;$("step").textContent=result?"Step "+frame+" / "+max:"Ready";
 const e=$("events");e.replaceChildren();
 if(!result){const p=document.createElement("p");p.className="hint";p.textContent="Run a simulation to inspect the sequence of failures.";e.append(p);return}
 for(const event of result.frames[frame].events){const item=document.createElement("div"),head=document.createElement("strong");item.className="event";head.textContent="STEP "+event.step;item.append(head,document.createTextNode(event.text));e.append(item)}
 e.scrollTop=e.scrollHeight;
}
function showFrame(i){frame=Math.max(0,Math.min(i,result.frames.length-1));renderGraph();renderPlayback()}
$("run").onclick=()=>{if(timer!==null){stop();return}result=simulate(model,model.origin,model.seed,$("controls").checked);frame=0;showFrame(0);if(result.frames.length>1){$("run").textContent="Ⅱ Pause";timer=setInterval(()=>{showFrame(frame+1);if(frame===result.frames.length-1)stop()},750)}notice("Seed "+model.seed+" · change the seed to explore a different trial.")};
$("prev").onclick=()=>{stop();if(result)showFrame(frame-1)};$("next").onclick=()=>{stop();if(result)showFrame(frame+1)};$("timeline").oninput=()=>{stop();if(result)showFrame(Number($("timeline").value))};
function metric(label,value){const box=document.createElement("div"),l=document.createElement("small"),v=document.createElement("strong");box.className="metric";l.textContent=label;v.textContent=value;box.append(l,v);$("metrics").append(box)}
function bar(parent,label,value,color){const row=document.createElement("div"),l=document.createElement("div"),a=document.createElement("span"),b=document.createElement("span"),track=document.createElement("div"),fill=document.createElement("div");row.className="bar-row";l.className="bar-label";a.textContent=label;b.textContent=pct(value);l.append(a,b);track.className="track";fill.className="fill";fill.style.width=(value*100)+"%";fill.style.background=color;track.append(fill);row.append(l,track);parent.append(row)}
function renderAnalytics(){
 for(const id of ["metrics","comparison","histogram","nodeRisk"])$(id).replaceChildren();
 if(!analysis){metric("Baseline outcome risk","—");metric("Residual outcome risk","—");metric("Expected failed nodes","—");metric("Illustrative loss / trial","—");$("comparison").textContent="Run a comparison to calculate risk.";return}
 const b=analysis.baseline,c=analysis.controlled,hasOutcome=model.nodes.some(n=>n.type==="outcome");
 metric("Baseline outcome risk",hasOutcome?pct(b.risk):"N/A");metric("Residual outcome risk",hasOutcome?pct(c.risk):"N/A");metric("Expected failed nodes",c.meanAffected.toFixed(2));metric("Illustrative loss / trial",hasOutcome?usd(c.expectedLoss):"N/A");
 if(hasOutcome){bar($("comparison"),"Without controls",b.risk,"#c53642");bar($("comparison"),"With controls",c.risk,"#138066");const p=document.createElement("p");p.className="hint";p.textContent="Absolute reduction: "+((b.risk-c.risk)*100).toFixed(1)+" pp · Baseline assumed loss: "+usd(b.expectedLoss);$("comparison").append(p)}else $("comparison").textContent="Add a business outcome to define system failure.";
 const h=document.createElement("div");h.className="hist";const peak=Math.max(...b.hist,...c.hist,1);
 for(let i=0;i<b.hist.length;i++){const g=document.createElement("div");g.className="hist-group";g.title=i+" failed: baseline "+b.hist[i]+", controlled "+c.hist[i];for(const [v,color] of [[b.hist[i],"#c53642"],[c.hist[i],"#138066"]]){const x=document.createElement("div");x.className="hist-bar";x.style.height=v/peak*100+"%";x.style.background=color;g.append(x)}h.append(g)}
 const axis=document.createElement("div");axis.className="axis";axis.textContent="0 ← failed components → "+model.nodes.length;$("histogram").append(h,axis);
 const legend=document.createElement("p");legend.className="hint";legend.textContent="Red: baseline · Green: controlled · "+analysis.count.toLocaleString()+" paired trials";$("histogram").append(legend);
 for(const n of [...model.nodes].sort((a,z)=>c.nodeRisk[z.id]-c.nodeRisk[a.id]))bar($("nodeRisk"),n.label,c.nodeRisk[n.id],"#587da9");
}
$("analyse").onclick=async()=>{const b=$("analyse");b.disabled=true;b.textContent="Calculating…";const snapshot=JSON.stringify(model),count=Number($("runs").value);await new Promise(resolve=>setTimeout(resolve,20));try{const copy=JSON.parse(snapshot),out=batch(copy,copy.origin,copy.seed,count);if(JSON.stringify(model)===snapshot){analysis=out;renderAnalytics();notice("Comparison complete: "+count+" paired trials.")}}catch(error){notice(error.message)}finally{b.disabled=false;b.textContent="Compare controls"}};
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(model,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="agentic-risk-model.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$("importBtn").onclick=()=>$("file").click();
$("file").onchange=async()=>{const file=$("file").files[0];if(!file)return;try{if(file.size>1000000)throw Error("File exceeds 1 MB.");const imported=validate(JSON.parse(await file.text()));if(!confirm("Replace the current network with the imported model?"))return;model=imported;selected=null;clearConnect();changed();notice("Model imported.")}catch(e){notice("Import failed: "+e.message)}finally{$("file").value=""}};
renderOrigin();renderInspector();renderGraph();renderPlayback();renderAnalytics();
