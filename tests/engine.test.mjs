import test from 'node:test';import assert from 'node:assert/strict';
import {scenarios,schedule,evaluate} from '../public/engine.js';
for(const s of scenarios){
test(s.id+' default exposes failure and fix',()=>{const events=schedule(s.id,s.defaultA,s.defaultB);const r=evaluate(s.id,events);assert.equal(r.brokenPass,false);assert.equal(r.fixedPass,true);assert.equal(r.done,true);assert.deepEqual(evaluate(s.id,events),r);});
}
test('reverse ordering removes stale-search and stale-snapshot failures',()=>{for(const id of ['search','optimistic']){const r=evaluate(id,schedule(id,250,1100));assert.equal(r.brokenPass,true);assert.equal(r.fixedPass,true);}});
test('checkout idempotency stays true regardless of arrival order',()=>{for(const [a,b] of [[200,1000],[1900,100],[180,180]]){const r=evaluate('checkout',schedule('checkout',a,b));assert.equal(r.broken.orders,2);assert.equal(r.fixed.orders,1);}});
test('upload never confirms before acknowledgement',()=>{const scheduleUpload=schedule('upload');const r=evaluate('upload',scheduleUpload,600);assert.equal(r.broken.status,'confirmed');assert.equal(r.broken.confirmed,false);assert.equal(r.fixed.status,'interrupted');assert.equal(r.fixed.confirmed,false);assert.equal(r.done,false);});
test('seek back and replay are deterministic',()=>{const e=schedule('search');const start=evaluate('search',e,180);evaluate('search',e,9999);assert.deepEqual(start,evaluate('search',e,180));});
test('delay bounds and equal timestamp order are deterministic',()=>{const e=schedule('search',-4,9999);assert.equal(e[1].t,100);assert.equal(e.at(-1).t,2180);assert.ok(evaluate('search',schedule('search',380,200)).fixedPass);});
