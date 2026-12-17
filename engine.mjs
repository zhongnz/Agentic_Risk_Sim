// Conditional independent-edge toy model; no empirical calibration.
export function simulate(model, origin, seed=42, controls=true) {
  const nodes=new Map(model.nodes.map(n=>[n.id,n]));
  if(!nodes.has(origin)) throw Error("Unknown initial failure");
  const failed=new Set([origin]), contained=new Set(), exposed=new Set(), active=new Set();
  const frames=[], events=[];
  function random(key) {
    let h=2166136261;
    for(const c of String(seed)+"|"+key){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}
    h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;
    return (h>>>0)/4294967296;
  }
  const capture=()=>frames.push({failed:[...failed],contained:[...contained],exposed:[...exposed],active:[...active],events:[...events]});
  events.push({step:0,text:nodes.get(origin).label+" — initial failure injected."});capture();
  let frontier=[origin],step=0;
  while(frontier.length) {
    step++;
    const next=new Set(), incoming=new Map();
    for(const edge of model.edges) {
      if(!frontier.includes(edge.source)) continue;
      if(random("edge:"+edge.id)>=edge.p) continue;
      active.add(edge.id);
      if(failed.has(edge.target))continue;
      exposed.add(edge.target);
      if(!incoming.has(edge.target))incoming.set(edge.target,[]);
      incoming.get(edge.target).push(edge.source);
    }
    for(const [id,sources] of incoming) {
      const n=nodes.get(id);
      if(controls&&random("control:"+id)<n.control) {
        if(!contained.has(id))events.push({step,text:n.label+" — incoming failure blocked by control."});
        contained.add(id);
      } else {
        failed.add(id);next.add(id);
        events.push({step,text:n.label+" — failure propagated from "+sources.map(s=>nodes.get(s).label).join(", ")+"."});
      }
    }
    if(next.size||incoming.size)capture();
    frontier=[...next];
  }
  const outcomes=model.nodes.filter(n=>n.type==="outcome");
  const loss=outcomes.filter(n=>failed.has(n.id)).reduce((s,n)=>s+n.loss,0);
  return {frames,events,failed:[...failed],contained:[...contained],exposed:[...exposed],active:[...active],systemFailure:outcomes.some(n=>failed.has(n.id)),loss};
}

export function batch(model,origin,seed=42,count=1000) {
  if(!Number.isInteger(count)||count<1||count>10000)throw Error("Run count must be 1–10,000");
  function accumulator(){return {failures:0,affected:0,loss:0,hist:Array(model.nodes.length+1).fill(0),nodes:Object.fromEntries(model.nodes.map(n=>[n.id,0]))}}
  const baseline=accumulator(),controlled=accumulator();
  function add(a,r){a.failures+=Number(r.systemFailure);a.affected+=r.failed.length;a.loss+=r.loss;a.hist[r.failed.length]++;for(const id of r.failed)a.nodes[id]++}
  let prevented=0;
  for(let i=0;i<count;i++){
    const b=simulate(model,origin,seed+i,false),c=simulate(model,origin,seed+i,true);
    add(baseline,b);add(controlled,c);prevented+=Number(b.systemFailure&&!c.systemFailure);
  }
  function finish(a){return {risk:a.failures/count,meanAffected:a.affected/count,expectedLoss:a.loss/count,hist:a.hist,nodeRisk:Object.fromEntries(Object.entries(a.nodes).map(([id,v])=>[id,v/count]))}}
  return {count,baseline:finish(baseline),controlled:finish(controlled),prevented:prevented/count};
}

export function validate(model) {
  const types=["agent","orchestrator","data","tool","memory","human","outcome"];
  if(!model||model.version!==1||!Array.isArray(model.nodes)||!Array.isArray(model.edges)||model.nodes.length<1||model.nodes.length>40||model.edges.length>160)throw Error("Invalid model: expected version 1, 1–40 nodes and at most 160 edges.");
  const ids=new Set(),edgeIds=new Set(),pairs=new Set();
  const prob=p=>typeof p==="number"&&Number.isFinite(p)&&p>=0&&p<=1;
  for(const n of model.nodes){
    if(typeof n.id!=="string"||!(/^[a-zA-Z0-9_-]{1,64}$/).test(n.id)||ids.has(n.id)||typeof n.label!=="string"||!n.label.trim()||n.label.length>40||!types.includes(n.type)||!prob(n.control)||!Number.isFinite(n.x)||n.x<0||n.x>1000||!Number.isFinite(n.y)||n.y<0||n.y>560||!Number.isFinite(n.loss)||n.loss<0||n.loss>1e9)throw Error("Invalid node: "+String(n.id));
    ids.add(n.id);
  }
  for(const e of model.edges){
    const pair=e.source+"|"+e.target;
    if(typeof e.id!=="string"||!(/^[a-zA-Z0-9_-]{1,128}$/).test(e.id)||edgeIds.has(e.id)||pairs.has(pair)||!ids.has(e.source)||!ids.has(e.target)||e.source===e.target||!prob(e.p))throw Error("Invalid connection: "+String(e.id));
    edgeIds.add(e.id);pairs.add(pair);
  }
  if(!ids.has(model.origin))throw Error("Select an existing initial failure node.");
  if(!Number.isSafeInteger(model.seed)||model.seed<0||model.seed>2147483647)throw Error("Invalid seed.");
  return model;
}
