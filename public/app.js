import {scenarios,getScenario,schedule,evaluate} from './engine.js';
const $=id=>document.getElementById(id);
const initialParams=new URL(location.href).searchParams;
let id=getScenario(initialParams.get('case')).id, a=0,b=0, events=[],t=-1,playing=false,last=null,raf=0;
const fmt=n=>n.toLocaleString('en-US')+' ms';
const terminal=()=>events.at(-1).t;
function stop(){playing=false;last=null;cancelAnimationFrame(raf);$('play').textContent='▶ Play scenario';$('play').setAttribute('aria-label','Play experiment');}
function controls(){ $('scrub').max=terminal();$('scrub').value=Math.max(0,t);$('delayA').value=a;$('delayB').value=b;$('delayALabel').textContent=fmt(a);$('delayBLabel').textContent=fmt(b); const isUpload=id==='upload';$('delayA').disabled=isUpload;$('delayB').disabled=isUpload;$('reverse').disabled=isUpload;}
function hideShare(){$("shareRow").hidden=true;$("shareStatus").textContent="";}
function choose(value){hideShare();stop();id=getScenario(value).id;const d=getScenario(id);a=d.defaultA;b=d.defaultB;events=schedule(id,a,b);t=-1;document.querySelectorAll('#scenarios button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.case===id)));$('tag').textContent=d.tag;$('title').textContent=d.title;$('description').textContent=d.description;$('rule').textContent=d.rule;$('fix').textContent=d.fix;controls();draw();}
function safeTxt(v){return String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function mock(s,side){
 let label;
 if(id==='search'){
  label=s.visible?(s.visible==='lap'?'Lap desk · Lap cushion':'Laptop stand · Laptop sleeve'):'No results yet';
  return '<h4>Product search</h4><div class="mock"><div><small>Search term</small><br><strong>'+safeTxt(s.query||'Start typing…')+'</strong></div><span class="mockBtn">Search</span></div><div class="result"><span class="resultIcon">⌕</span><div><small class="muted">Visible results</small><br><strong data-value="'+safeTxt(s.visible)+'">'+safeTxt(label)+'</strong></div></div><p class="muted">Latest input: '+safeTxt(s.query||'none')+' · '+safeTxt(s.status)+'</p>';
 }
 if(id==='checkout'){
  return '<h4>Mock shopping cart</h4><div class="mock"><div><small>Sample item</small><br><strong>Canvas tote · $20</strong></div><span class="mockBtn">Place order</span></div><div class="result"><span class="resultIcon">▤</span><div><small class="muted">Orders stored (mock)</small><br><strong data-value="'+s.orders+'">'+s.orders+' '+(s.orders===1?'order':'orders')+'</strong></div></div><p class="muted">Clicks: '+s.clicks+' · No actual purchase</p>';
 }
 if(id==='optimistic'){
  return '<h4>Task manager</h4><div class="mock"><span class="check">'+(s.checked?'✓':'')+'</span><div style="flex:1"><strong>Send report</strong><br><small>Current visible checkbox</small></div><span class="mockBtn">'+(s.checked?'Done':'To do')+'</span></div><div class="result"><span class="resultIcon">↺</span><div><small class="muted">UI state</small><br><strong data-value="'+s.checked+'">'+(s.checked?'Checked':'Unchecked')+'</strong></div></div><p class="muted">Newest intent: v'+s.version+' · '+safeTxt(s.status)+'</p>';
 }
 return '<h4>Mock file upload</h4><div class="mock"><div><small>Illustration file</small><br><strong>sample.png</strong></div><span class="mockBtn">'+safeTxt(s.status)+'</span></div><div class="progress" aria-label="Mock bytes sent"><b style="width:'+s.progress+'%"></b></div><p class="muted">'+s.progress+'% bytes sent · server acknowledgement: '+(s.confirmed?'YES':'NO')+'</p><div class="result"><span class="resultIcon">↑</span><div><small class="muted">Durable upload</small><br><strong data-value="'+s.confirmed+'">'+(s.status==='confirmed'?'Success':s.status==='interrupted'?'Retry needed':'Not confirmed')+'</strong></div></div>';
}
function draw(){
 const result=evaluate(id,events,t);$('bad').innerHTML=mock(result.broken,'bad');$('good').innerHTML=mock(result.fixed,'good');
 $('bad-flag').textContent=result.done?(result.brokenPass?'PASS':'FAILED'):(t<0?'READY':'RUNNING');$('good-flag').textContent=result.done?(result.fixedPass?'PASS':'FAILED'):(t<0?'READY':'RUNNING');
 $('timeLabel').textContent=fmt(Math.max(0,Math.round(t)));$('scrub').value=Math.max(0,t);
 const active=result.trace.length-1;const tl=$('timeline');
 if(tl.children.length!==events.length||tl.dataset.case!==id||tl.dataset.schedule!==JSON.stringify(events)){
  tl.dataset.case=id;tl.dataset.schedule=JSON.stringify(events);tl.replaceChildren(...events.map((e,i)=>{let btn=document.createElement('button');btn.className='event';btn.dataset.index=i;btn.innerHTML='<small>'+fmt(e.t)+' · '+safeTxt(e.lane)+'</small><b>'+safeTxt(e.label)+'</b>';btn.addEventListener('click',()=>{stop();t=e.t;draw()});return btn;}));
 }
 [...tl.children].forEach((btn,i)=>{btn.classList.toggle('active',i===active);btn.classList.toggle('past',i<active);btn.setAttribute('aria-current',i===active?'step':'false')});
 const cur=result.trace.at(-1);$('traceText').innerHTML=cur?'<strong>'+safeTxt(cur.label)+'</strong><br><span class="unsafeText">Unsafe:</span> '+safeTxt(cur.unsafe)+' &nbsp; · &nbsp; <span class="safeText">Corrected:</span> '+safeTxt(cur.safe):'Play the scenario, scrub the timeline or choose an event to inspect both implementations.';
}
function tick(now){if(!playing)return;if(last===null)last=now;else {t=Math.min(terminal(), Math.max(0,t)+(now-last)*.55);last=now;}draw();if(t>=terminal())stop();else raf=requestAnimationFrame(tick);}
function play(){hideShare();if(playing){stop();return;}if(t<0||t>=terminal())t=0;playing=true;$('play').textContent='❚❚ Pause';$('play').setAttribute('aria-label','Pause experiment');raf=requestAnimationFrame(tick);}
function seek(value){hideShare();stop();t=value;draw();}
function boundedInt(raw,min,max){return /^-?\d+$/.test(raw??"")&&Number.isSafeInteger(+raw)&&+raw>=min&&+raw<=max?+raw:null;}
function loadReplay(params){
 if(params.get("case")!==id)return;
 const first=boundedInt(params.get("a"),100,2000),second=boundedInt(params.get("b"),100,2000);
 if(first===null||second===null)return;
 const next=schedule(id,first,second),time=boundedInt(params.get("t"),-1,next.at(-1).t);
 if(time===null)return;
 a=first;b=second;events=next;controls();seek(time);
}
async function copyReplay(){
 stop();t=Math.floor(t);draw();
 const url=new URL(location.pathname,location.origin);
 url.search=new URLSearchParams({case:id,a:String(a),b:String(b),t:String(t)}).toString();
 const input=$("shareUrl");input.value=url.href;$("shareRow").hidden=false;
 try{if(!navigator.clipboard)throw new Error();await navigator.clipboard.writeText(url.href);$("shareStatus").textContent="Replay link copied.";}catch{input.focus();input.select();$("shareStatus").textContent="Copy the selected replay link manually.";}
}
function reschedule(){hideShare();stop();events=schedule(id,a,b);t=-1;controls();draw();}
function exportTest(){
 const d=getScenario(id),end=terminal(), state=evaluate(id,events,end);
 const script = '// RaceLab fixture regression test: '+d.title+'\n// Requires @playwright/test. Set RACELAB_URL to an accessible RaceLab instance.\n// This tests the synthetic laboratory, NOT your production app. Adapt assertions and network controls to your own application.\nimport {test, expect} from "@playwright/test";\n\ntest('+JSON.stringify(d.title)+', async ({page}) => {\n  await page.goto(process.env.RACELAB_URL || "http://127.0.0.1:4173/");\n  await page.getByRole("button", {name:'+JSON.stringify(d.number+' '+d.short)+', exact:true}).click();\n  await page.evaluate(([a,b,end]) => window.raceLab.replay(a,b,end), '+JSON.stringify([a,b,end])+');\n  await expect(page.locator("#bad-flag")).toHaveText('+JSON.stringify(state.brokenPass?'PASS':'FAILED')+');\n  await expect(page.locator("#good-flag")).toHaveText('+JSON.stringify(state.fixedPass?'PASS':'FAILED')+');\n});\n';
 const object=URL.createObjectURL(new Blob([script],{type:'text/javascript'})),link=document.createElement('a');link.href=object;link.download='racelab-'+id+'.spec.mjs';link.click();setTimeout(()=>URL.revokeObjectURL(object),2000);
}
for(const d of scenarios){let button=document.createElement('button');button.dataset.case=d.id;button.setAttribute('aria-pressed','false');button.innerHTML='<b>'+d.number+'</b> '+d.short;button.addEventListener('click',()=>choose(d.id));$('scenarios').appendChild(button);}
$('play').addEventListener('click',play);$('restart').addEventListener('click',()=>seek(-1));$('scrub').addEventListener('input',e=>seek(+e.target.value));
$('step').addEventListener('click',()=>seek(events.find(x=>x.t>t)?.t??terminal()));$('stepBack').addEventListener('click',()=>seek([...events].reverse().find(x=>x.t<t)?.t??-1));
$('delayA').addEventListener('input',e=>{a=+e.target.value;reschedule()});$('delayB').addEventListener('input',e=>{b=+e.target.value;reschedule()});
$('reverse').addEventListener('click',()=>{[a,b]=[b,a];reschedule()});$('preset').addEventListener('click',()=>{const d=getScenario(id);a=d.defaultA;b=d.defaultB;reschedule()});$('download').addEventListener('click',exportTest);
window.raceLab={replay(first,second,end){a=+first;b=+second;reschedule();seek(Math.max(-1,Math.min(terminal(),+end)));return evaluate(id,events,t)},getState(){return {id,a,b,t,...evaluate(id,events,t)}},select:choose};
$('share').addEventListener('click',copyReplay);
choose(id);loadReplay(initialParams);
