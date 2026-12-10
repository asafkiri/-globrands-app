// v429: "שלח שוב" מהיסטוריית ההזמנות — הזמנה חדשה ונפרדת, בלי לגעת בטיוטה הפתוחה.
import test from 'node:test';
import assert from 'node:assert/strict';
import {phone,createCloud,root,settle} from './handoff-harness.mjs';
const alive=[];const make=(c,o)=>{const p=phone(c,o);alive.push(p);return p;};
test.afterEach(()=>{while(alive.length)alive.pop().stop();});
const past={id:'old_order',timestamp:1,sentTo:'אלי',items:[{productId:'milk',name:'חלב',amount:3,unit:'ארגזים'},{productId:'coffee',name:'קפה',amount:1,unit:'ארגזים'}]};
const resend=async p=>{p.context.past=structuredClone(past);p.context.window.location={href:''};p.run('openResend(past)');await p.run("performSend({name:'סאמר',phone:'050-869-9214'})");await settle();};
// runCloudTask נרשם ב-p.writes (ב-harness); שמירת טיוטה נכתבת לענן המדומה.
const orders=p=>p.writes.filter(w=>w.op==='set'&&w.path.at(-2)==='history');

test('resend with an empty order draft saves a new order and opens WhatsApp',async()=>{
 const c=createCloud(),a=make(c);await settle();await resend(a);
 assert.equal(orders(a).length,1);const rec=orders(a)[0].data;
 assert.equal(rec.sentTo,'סאמר');assert.deepEqual(rec.items.map(x=>[x.name,x.amount,x.unit]),[['חלב',3,'ארגזים'],['קפה',1,'ארגזים']]);
 assert.match(a.run('window.location.href'),/^https:\/\/wa\.me\/972508699214\?text=/);
 assert.doesNotMatch(a.toasts.join(' '),/לא אושרה/);
});
test('resend leaves an open order draft untouched and still open',async()=>{
 const c=createCloud(),a=make(c);await settle();
 a.change("orderState.milk={amount:'7',unit:'ארגזים'};saveDraft()");await a.sync('order');
 const draftId=a.run('orderDraftId');assert.ok(draftId);
 await resend(a);
 assert.equal(orders(a).length,1);assert.notEqual(orders(a)[0].path.at(-1),draftId);assert.deepEqual(c.paths('/history/'),[]);
 assert.equal(a.run('orderDraftId'),draftId);assert.equal(a.run('orderState.milk.amount'),'7');
 assert.equal(a.state('order').away,null);
});
