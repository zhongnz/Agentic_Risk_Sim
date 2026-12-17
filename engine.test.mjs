import {simulate,batch,validate} from './engine.mjs';
const n=(id,type="agent",control=0)=>({id,label:id,type,control,x:100,y:100,loss:type==="outcome"?100:0});
const e=(source,target,p=1)=>({id:source+"-"+target,source,target,p});
const m={"version":1,"nodes":[{"id":"a","label":"a","type":"agent","control":0,"x":100,"y":100,"loss":0},{"id":"b","label":"b","type":"agent","control":1,"x":100,"y":100,"loss":0},{"id":"c","label":"c","type":"outcome","control":0,"x":100,"y":100,"loss":100}],"edges":[{"id":"a-b","source":"a","target":"b","p":1},{"id":"b-c","source":"b","target":"c","p":1},{"id":"c-a","source":"c","target":"a","p":1}],"origin":"a","seed":42};
const checks=[["valid schema",()=>validate(m)===m],
["certain cascade terminates on cycle",()=>simulate(m,"a",42,false).failed.length===3],
["perfect control contains cascade",()=>!simulate(m,"a",42,true).systemFailure],
["zero probability blocks edge",()=>simulate({...m,edges:[e("a","b",0),e("b","c")]},"a").failed.length===1],
["initial failure bypasses control",()=>simulate(m,"b",42,true).systemFailure],
["paired outcomes and loss",()=>{const r=batch(m,"a",42,10);return r.baseline.risk===1&&r.controlled.risk===0&&r.prevented===1&&r.baseline.expectedLoss===100}],
["seed reproducibility",()=>JSON.stringify(simulate(m,"a",55))===JSON.stringify(simulate(m,"a",55))],
["invalid edge rejected",()=>{try{validate({...m,edges:[e("a","z")]});return false}catch{return true}}]];
for(const [name,test] of checks){if(!test())throw Error(name);console.log("PASS "+name)}
