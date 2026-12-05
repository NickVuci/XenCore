// Real user-facing file and IndexedDB recovery workflows. All storage uses
// the actual production host and database; no direct host mutation hooks.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as m from '../../../packages/xen-math/index.mjs';
import * as music from '../../../packages/xen-music/index.mjs';
import * as rhythm from '../../../packages/xen-rhythm/index.mjs';
import {createPitchDocument,encodePitchDocument,decodePitchDocument} from '../pitch-document.mjs';
const reference={rootHz:220,periodCents:1200,showGuides:true,snapEnabled:false};
const ratio=(n,d=1n)=>m.normalizeIntervalValue(m.makeRationalExpr(m.BigRational.from(n,d)));
const legacy={format:'xen-workstation-v1',reference,music:{format:'xen-music-v1',events:[{id:'legacy',start:0,duration:3,amplitude:.2,pitchCurve:[{offsetSeconds:0,pitch:1200*Math.log2(330)}]}]}};
const legacyRaw=JSON.stringify({format:'xen-recovery-v1',savedAt:42,dirty:true,document:JSON.stringify(legacy)});
function mixed(){
 const t=m.createTuningReference({id:'t',rootHz:240,period:ratio(2n),members:[{id:'a',interval:ratio(4n,3n)},{id:'b',interval:ratio(4n,3n)}]});
 const context=m.createPitchIdentityContext([{id:'r',hz:240}],m.createPitchReferenceCollection([m.createTuningPitchReference('ref',t)]),[{referenceId:'ref',rootId:'r'}]);
 const tempoMap=rhythm.createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-period'},{beat:4,bpm:120,interpolation:'step'}]});
 const bound=music.reconstructPitchContour({anchor:'beats',id:'bound',startBeat:'1/3',durationBeats:'2/1',amplitude:.2,pitchAnchor:m.degreePitchIdentity({referenceId:'ref',memberId:'b',periodIndex:-1n}),knotIndex:1,displacementCents:12.5,offsets:[{offsetBeats:'0/1',cents:-300},{offsetBeats:'1/1',cents:0},{offsetBeats:'3/2',cents:150}]},context);
 const free=music.createSecondsEvent({id:'free',start:3,duration:2,amplitude:.2,pitchCurve:[{offsetSeconds:0,pitch:1200*Math.log2(330)}]});
 return JSON.parse(encodePitchDocument(createPitchDocument({project:music.createPitchContourProject({context,tempoMap,events:[bound,free]}),rhythm:rhythm.createReferenceGrid({period:2,levels:[]})})));
}
const q=(p,id)=>p.locator('#'+id);
const ready=p=>q(p,'status').filter({hasText:'Ready.'}).waitFor();
const state=(p,s)=>p.locator('#recovery-status[data-state="'+s+'"]').waitFor();
const load=async(p,data)=>{await q(p,'file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await q(p,'status').filter({hasText:'Project loaded.'}).waitFor();};
async function download(p,id='save'){const d=p.waitForEvent('download');await q(p,id).click();return JSON.parse(await readFile(await (await d).path(),'utf8'));}
async function openMenu(p,id){const menu=q(p,id);if(!await menu.evaluate(el=>el.open))await menu.locator('summary').click();}
async function readSlot(p){return p.evaluate(async()=>{const {openRecoveryDatabase,createIndexedRecoveryStore}=await import('/apps/workstation/indexed-recovery-store.mjs');const store=createIndexedRecoveryStore(await openRecoveryDatabase());try{return JSON.parse(await store.read());}finally{store.close();}});}
async function selectBound(p){
 await p.locator('[data-tool=select]').click();await q(p,'canvas').scrollIntoViewIfNeeded();
 const xy=await p.locator('[data-event-id="bound"]').evaluate(el=>{const t=el.getPointAtLength(el.getTotalLength()/2).matrixTransform(el.getScreenCTM());return {x:t.x,y:t.y};});
 await p.mouse.click(xy.x,xy.y);await q(p,'inspector').waitFor();
}
export async function verifyFileRecoveryHost(browser,url){
 const context=await browser.newContext({viewport:{width:1100,height:850},acceptDownloads:true}),a=await context.newPage(),errors=[];
 let reject=false;a.on('dialog',d=>{if(reject){reject=false;return d.dismiss();}return d.accept();});a.on('pageerror',e=>errors.push(e.message));
 try{
  // Seed legacy localStorage once, retain its exact bytes forever.
  await a.addInitScript(raw=>{if(!localStorage.getItem('xen-workstation-recovery-v1'))localStorage.setItem('xen-workstation-recovery-v1',raw);},legacyRaw);
  await a.goto(url);await ready(a);await state(a,'restore');await openMenu(a,'recovery-menu');
  assert.equal(await q(a,'recovery-source').inputValue(),'legacy');await q(a,'restore-recovery').click();
  await q(a,'status').filter({hasText:'Working copy restored.'}).waitFor();assert.match(await q(a,'document-state').textContent(),/Unsaved/);
  assert.deepEqual(await download(a),legacy);await state(a,'saved');
  assert.equal(await a.evaluate(()=>localStorage.getItem('xen-workstation-recovery-v1')),legacyRaw);
  await openMenu(a,'file-options');const upgraded=await download(a,'save-v5');assert.equal(upgraded.format,'xen-workstation-v5');assert.equal(upgraded.music.events[0].pitch.kind,'absolute');
  await state(a,'saved');assert.equal((await readSlot(a)).current.preferredFormat,'xen-workstation-v5');
  const original=mixed();await load(a,original);await state(a,'saved');
  const before=await readSlot(a);assert.deepEqual(JSON.parse(before.current.document),original);
  await selectBound(a);await q(a,'event-gain').fill('.35');await q(a,'event-gain').press('Enter');
  await state(a,'saved');const edited=await readSlot(a);
  assert.equal(edited.current.dirty,true);assert.deepEqual(JSON.parse(edited.previous.document),original);
  const current=JSON.parse(edited.current.document);assert.deepEqual(current.music.events[0].pitch,original.music.events[0].pitch);
  await openMenu(a,'file-options');await q(a,'copy-format').selectOption('xen-workstation-v1');
  assert.match(await q(a,'copy-loss').textContent(),/Detach 1 anchored events/);assert.match(await q(a,'copy-loss').textContent(),/Flatten 1 beat events/);
  reject=true;await q(a,'export-copy').click();assert.match(await q(a,'document-state').textContent(),/Unsaved/);
  const copy=await download(a,'export-copy');assert.equal(copy.format,'xen-workstation-v1');assert.equal(copy.music.events.length,2);
  assert.match(await q(a,'document-state').textContent(),/Unsaved/);
  const flattened=decodePitchDocument(JSON.stringify(copy));assert.equal(flattened.project.context,null);assert.equal(flattened.project.events[0].anchor,'seconds');
  // Invalid load leaves working document, history, canvas, and recovery unchanged.
  const shape=await a.locator('[data-event-id="bound"]').getAttribute('d'),bad=structuredClone(current);bad.pitchContext.roots=[];
  await q(a,'file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
  await q(a,'status').filter({hasText:'Load:'}).waitFor();assert.equal(await a.locator('[data-event-id="bound"]').getAttribute('d'),shape);
  assert.equal(await q(a,'undo').isEnabled(),true);assert.match(await q(a,'document-state').textContent(),/Unsaved/);assert.deepEqual(await readSlot(a),edited);
  // Restore prior generation through the actual disclosure, no automatic load.
  await a.reload();await ready(a);await state(a,'restore');assert.equal(await a.locator('[data-event-id]').count(),0);
  await openMenu(a,'recovery-menu');await q(a,'recovery-source').selectOption('previous');await q(a,'restore-recovery').click();
  await q(a,'status').filter({hasText:'Working copy restored.'}).waitFor();
  assert.equal(await q(a,'undo').isDisabled(),true);assert.equal(await q(a,'document-state').textContent(),'No changes since export/load');
  const restored=await download(a);assert.deepEqual(restored,original);await state(a,'saved');
  // New tab must not overwrite the active session's pending generation.
  const b=await context.newPage();b.on('dialog',d=>d.accept());b.on('pageerror',e=>errors.push(e.message));
  await b.goto(url);await ready(b);await state(b,'restore');await openMenu(b,'recovery-menu');
  await q(b,'recovery-source').selectOption('current');await q(b,'restore-recovery').click();await q(b,'status').filter({hasText:'Working copy restored.'}).waitFor();
  const winner=await readSlot(b);
  // A focus-triggered check is deterministic even without BroadcastChannel.
  await a.evaluate(()=>window.dispatchEvent(new Event('focus')));await state(a,'conflict');
  await selectBound(a);await q(a,'event-gain').fill('.6');await q(a,'event-gain').press('Enter');
  const manual=await download(a);assert.equal(manual.music.events[0].amplitude,.6);assert.deepEqual(await readSlot(b),winner);
  assert.equal(await a.evaluate(()=>localStorage.getItem('xen-workstation-recovery-v1')),legacyRaw);
  await openMenu(a,'recovery-menu');assert.equal(await q(a,'reopen-recovery').isVisible(),true);
  await q(a,'reopen-recovery').click();await state(a,'restore');assert.equal(await a.locator('[data-event-id="bound"]').count(),1);
  assert.deepEqual(errors,[]);
  console.log('B03.6c file/recovery host passed: legacy read-only restore, explicit upgrade, mixed v5 save, loss report, failed load, previous generation, conflict, manual export, reconnect');
 }finally{await context.close();}
 // Denied IDB must not prevent a new v5 manual file or destroy the old slot.
 const fallback=await browser.newContext({viewport:{width:1100,height:850},acceptDownloads:true}),f=await fallback.newPage();
 try{
  await f.addInitScript(raw=>{Object.defineProperty(window,'indexedDB',{configurable:true,value:undefined});localStorage.setItem('xen-workstation-recovery-v1',raw);},legacyRaw);
  f.on('dialog',d=>d.accept());await f.goto(url);await ready(f);await state(f,'unavailable');
  assert.equal((await download(f)).format,'xen-workstation-v5');
  await openMenu(f,'recovery-menu');await q(f,'restore-recovery').click();await q(f,'status').filter({hasText:'Working copy restored.'}).waitFor();
  assert.deepEqual(await download(f),legacy);
  assert.equal(await f.evaluate(()=>localStorage.getItem('xen-workstation-recovery-v1')),legacyRaw);
  console.log('B03.6c storage-denied manual save/load and read-only legacy fallback passed');
 }finally{await fallback.close();}
}
