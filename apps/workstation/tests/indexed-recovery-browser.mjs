// Real IndexedDB transactions from independent tabs in one origin.
import assert from 'node:assert/strict';
export async function verifyIndexedRecovery(browser,url){
 const context=await browser.newContext(),a=await context.newPage(),b=await context.newPage();
 try{
  const pageUrl=new URL('/apps/workstation/index.html',url).href;
  await Promise.all([a.goto(pageUrl),b.goto(pageUrl)]);
  const init=async name=>{
   const {openRecoveryDatabase,createIndexedRecoveryStore}=await import('/apps/workstation/indexed-recovery-store.mjs');
   const {createTransactionalRecovery}=await import('/apps/workstation/transactional-recovery.mjs');
   const {createPitchDocument}=await import('/apps/workstation/pitch-document.mjs');
   const {createPitchContourProject,createSecondsEvent}=await import('/packages/xen-music/index.mjs');
   const db=await openRecoveryDatabase({name}),store=createIndexedRecoveryStore(db);
   const recovery=await createTransactionalRecovery({store,now:()=>42});
   const doc=n=>createPitchDocument({project:createPitchContourProject({events:[createSecondsEvent({id:'a',start:0,duration:1,amplitude:.2,pitchCurve:[{offsetSeconds:0,pitch:10000+n}]})]})});
   window.__indexedTest={store,recovery,doc,createTransactionalRecovery,db};
  };
  const name='xen-recovery-browser-'+Date.now();
  await Promise.all([a.evaluate(init,name),b.evaluate(init,name)]);
  const race=await Promise.all([a.evaluate(async()=>{const x=window.__indexedTest;x.recovery.queue(x.doc(1),true);return x.recovery.flush();}),
   b.evaluate(async()=>{const x=window.__indexedTest;x.recovery.queue(x.doc(2),false);return x.recovery.flush();})]);
  assert.equal(race.filter(Boolean).length,1);
  const winner=race[0]?a:b,loser=race[0]?b:a;
  assert.equal(await loser.evaluate(()=>window.__indexedTest.recovery.snapshot().conflict),true);
  const second=await winner.evaluate(async()=>{const x=window.__indexedTest;x.recovery.queue(x.doc(3),true);await x.recovery.flush();return JSON.parse(await x.store.read());});
  assert.equal(second.generation,2);assert.ok(second.previous);
  const restored=await loser.evaluate(async()=>{const x=window.__indexedTest;
   const {createPitchDocumentSession}=await import('/apps/workstation/pitch-document-session.mjs');
   const {restorePitchRecovery}=await import('/apps/workstation/pitch-recovery-session.mjs');
   const r=await x.createTransactionalRecovery({store:x.store,now:()=>43}),h=createPitchDocumentSession(x.doc(9));
   const out=await restorePitchRecovery(h,r,'previous');return {restored:out.restored,acknowledged:out.acknowledged,generation:r.snapshot().generation,pitch:h.snapshot().value.project.events[0].event.pitchCurve[0].pitch};});
  assert.equal(restored.restored,true);assert.equal(restored.acknowledged,true);assert.equal(restored.generation,3);assert.equal(restored.pitch,race[0]?10001:10002);
  assert.equal(await winner.evaluate(()=>window.__indexedTest.recovery.externalChange()),false);
  // Abort a real readwrite transaction after queuing a put; previous record
  // must remain unchanged. Quota-specific failure is covered by injected tests.
  const abort=await loser.evaluate(async()=>{const x=window.__indexedTest,before=await x.store.read();
   await new Promise(resolve=>{const t=x.db.transaction('working-copy','readwrite');t.onabort=resolve;t.objectStore('working-copy').put('corrupt','active');t.abort();});
   return (await x.store.read())===before;});
  assert.equal(abort,true);
  await Promise.all([a,b].map(p=>p.evaluate(()=>window.__indexedTest.db.close())));
  console.log('IndexedDB browser recovery passed: two-tab CAS, prior-generation restoration, conflict detection and transaction rollback');
 }finally{await context.close();}
}
