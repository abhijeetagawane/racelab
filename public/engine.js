export const scenarios = [
 {id:'search',number:'01',title:'The search that goes backwards',short:'Stale search',tag:'OUT-OF-ORDER RESPONSE',description:'Replay two queries. The older, slower response arrives last and replaces the newer results in the unsafe implementation.',rule:'Only the newest request may update visible results.',fix:'Track a monotonically increasing request ID. Discard responses whose ID is no longer current; cancellation can save work but is not a substitute for this check.',defaultA:1200,defaultB:350,expected:'laptop'},
 {id:'checkout',number:'02',title:'Two clicks, two orders',short:'Double submit',tag:'DUPLICATE MUTATION',description:'A synthetic checkout receives two clicks before either request returns. Compare two independent writes with a server that deduplicates a stable operation key.',rule:'One logical checkout creates at most one order.',fix:'Use a stable idempotency key for the logical operation, enforce deduplication atomically on the server, and guard the UI against accidental repeat clicks.',defaultA:950,defaultB:280,expected:1},
 {id:'optimistic',number:'03',title:'The checkbox that unticks itself',short:'Stale optimistic state',tag:'STALE REFETCH',description:'A user checks and then unchecks a task. An older read arrives late and clobbers the most recent intent in the unsafe UI.',rule:'The newest acknowledged version wins; old snapshots cannot replace it.',fix:'Attach versions to snapshots and ignore lower versions. In a real service, define ordering and conflict resolution with the server; optimistic state alone is not authoritative.',defaultA:1200,defaultB:350,expected:false},
 {id:'upload',number:'04',title:'100% is not uploaded',short:'Lost acknowledgement',tag:'NETWORK INTERRUPTION',description:'A synthetic upload sends all bytes, then loses the connection before the server acknowledges it. The unsafe UI mistakes bytes sent for durable success.',rule:'Success is shown only after an acknowledgement, or a verified status check.',fix:'Separate bytes sent from server acknowledgement. Retry with a stable operation key or query status; the example models an idempotent retry, not a real file upload.',defaultA:1200,defaultB:350,expected:'confirmed'}
];
export const getScenario=id=>scenarios.find(s=>s.id===id)||scenarios[0];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function schedule(id, a, b){
 const d=getScenario(id); a=clamp(Number.isFinite(+a)?+a:d.defaultA,100,2000); b=clamp(Number.isFinite(+b)?+b:d.defaultB,100,2000);
 const make=(t,kind,label,lane,payload={})=>({t,kind,label,lane,...payload});
 let events;
 if(d.id==='search')events=[
  make(0,'query','Query: lap','USER',{version:1,query:'lap'}),make(180,'query','Query: laptop','USER',{version:2,query:'laptop'}),
  make(a,'response','Response A: lap','API',{version:1,query:'lap'}),make(180+b,'response','Response B: laptop','API',{version:2,query:'laptop'})];
 else if(d.id==='checkout')events=[
  make(0,'click','Click #1 · order request','USER',{version:1}),make(180,'click','Click #2 · order request','USER',{version:2}),
  make(a,'order','Server handles request A','API',{version:1}),make(180+b,'order','Server handles request B','API',{version:2})];
 else if(d.id==='optimistic')events=[
  make(0,'toggle','Check “Send report”','USER',{version:1,checked:true}),make(180,'toggle','Uncheck “Send report”','USER',{version:2,checked:false}),
  make(a,'snapshot','Older snapshot: checked','API',{version:1,checked:true}),make(180+b,'snapshot','Newest snapshot: unchecked','API',{version:2,checked:false})];
 else events=[
  make(0,'start','Start mock upload','USER'),make(150,'progress','40% bytes sent','NETWORK',{progress:40}),make(400,'progress','100% bytes sent','NETWORK',{progress:100}),
  make(600,'offline','Connection lost before ACK','NETWORK'),make(950,'online','Connection restored','NETWORK'),make(1050,'retry','Retry / verify mock operation','USER'),make(1450,'ack','Server confirms stored file','API')];
 return events.sort((x,y)=>x.t-y.t);
}
function initial(id){
 if(id==='search')return {query:'',visible:'',version:0,status:'idle'};
 if(id==='checkout')return {clicks:0,orders:0,status:'ready',seen:false};
 if(id==='optimistic')return {checked:false,version:0,status:'idle'};
 return {progress:0,status:'idle',confirmed:false,retried:false,stored:0};
}
function apply(id,s,e,fixed){
 if(id==='search'){
  if(e.kind==='query'){s.query=e.query;s.version=e.version;s.status='loading';return 'Request '+e.version+' started';}
  if(fixed&&e.version!==s.version)return 'Ignored obsolete response';
  s.visible=e.query;s.status='results';return 'Rendered '+e.query;
 }
 if(id==='checkout'){
  if(e.kind==='click'){s.clicks++;s.status='pending';return 'Sent simulated request '+e.version;}
  if(fixed&&s.seen){s.status='confirmed';return 'Same operation key: reused order';}
  s.seen=true;s.orders++;s.status='confirmed';return 'Created mock order '+s.orders;
 }
 if(id==='optimistic'){
  if(e.kind==='toggle'){s.checked=e.checked;s.version=e.version;s.status='optimistic';return e.checked?'Rendered checked immediately':'Rendered unchecked immediately';}
  if(fixed&&e.version<s.version)return 'Ignored older snapshot';
  s.checked=e.checked;s.status='synced';return 'Applied version '+e.version;
 }
 if(e.kind==='start'){s.status='sending';return 'Upload started';}
 if(e.kind==='progress'){s.progress=e.progress;s.status=!fixed&&e.progress===100?'confirmed':'sending';return s.status==='confirmed'?'Incorrectly displayed success':'Bytes sent; waiting for acknowledgement';}
 if(e.kind==='offline'){if(fixed)s.status='interrupted';return fixed?'Marked retryable':'Still claims success without acknowledgement';}
 if(e.kind==='online')return 'Connection available again';
 if(e.kind==='retry'){if(fixed){s.retried=true;s.status='sending';return 'Retried with stable operation key';}return 'Skipped retry because UI claims success';}
 if(e.kind==='ack'){if(fixed&&s.retried){s.confirmed=true;s.stored=1;s.status='confirmed';return 'Acknowledgement verified';}return 'No retry was sent; no acknowledgement received';}
 return '';
}
function passes(id,s){
 if(id==='search')return s.visible==='laptop';
 if(id==='checkout')return s.orders===1;
 if(id==='optimistic')return s.checked===false;
 return s.confirmed&&s.stored===1;
}
export function evaluate(id,events,t=Infinity){
 id=getScenario(id).id;const broken=initial(id),fixed=initial(id),trace=[];
 for(const event of events){if(event.t>t)break;const unsafe=apply(id,broken,event,false),safe=apply(id,fixed,event,true);trace.push({...event,unsafe,safe,broken:{...broken},fixed:{...fixed}});}
 const done=t>=events.at(-1).t;return {broken,fixed,trace,done,brokenPass:done?passes(id,broken):null,fixedPass:done?passes(id,fixed):null};
}
