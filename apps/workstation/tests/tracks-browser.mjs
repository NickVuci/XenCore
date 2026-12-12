import {editCommand,saveProject} from './reveal-helper.mjs';
// Tracks: several tracks, each with its own tuning, rhythm lane and
// instrument default; drawing on the active track, undo, fading and save/load.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
export async function verifyTracks(browser,url){
 const page=await browser.newPage({viewport:{width:1400,height:950},acceptDownloads:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const q=id=>page.locator('#'+id);
 async function save(){const d=page.waitForEvent('download');await saveProject(page);return JSON.parse(await readFile(await (await d).path(),'utf8'));}
 async function load(doc){await q('file').setInputFiles({name:'t.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await q('status').filter({hasText:'Project loaded.'}).waitFor();}
 const menu=async open=>{
  if(await q('track-settings').isVisible()===open)return;
  if(open)await page.locator('.track-channel:has([aria-pressed=true].track-number) .track-title').click();
  else await page.getByLabel('Close track settings').click();
 };
 try{
  await page.goto(url);await q('status').filter({hasText:'Ready.'}).waitFor();
  assert.equal(await q('tracks-active').textContent(),'Track 1');
  assert.equal((await save()).tracks,undefined,'a project without tracks writes none');
  // Two tunings: 12-EDO in the rail and an added 22-EDO.
  await q('canvas').focus();await page.keyboard.press('t');
  await page.locator('#rail-family [data-value=equal]').click();await page.locator('#rail-edo-chips [data-divisions="12"]').click();
  await q('rail-extra-value').fill('22');await page.locator('#rail-extra-add button[type=submit]').click();
  await q('tuning-rail-close').click();
  // Track 2 uses 22-EDO.
  await menu(true);await q('tracks-add').click();
  assert.equal(await q('tracks-active').textContent(),'Track 2');
  const row=page.locator('.track-row[data-track-id=t2]');
  await row.getByLabel('Tuning of Track 2').selectOption('edo22');
  await row.getByLabel('Name of Track 2').fill('Bass');await row.getByLabel('Name of Track 2').press('Enter');
  assert.equal(await q('tracks-active').textContent(),'Bass');
  assert.ok(await page.locator('.tonal-guide[data-tonal-key=edo22]').count()>0);
  assert.equal(await page.locator('.tonal-guide[data-tonal-key=tuning]').count(),0,'only the active track\'s tuning is drawn');
  await menu(false);
  await page.getByLabel('Switch to Track 1', {exact:true}).click();
  await page.getByLabel('Mute Bass', {exact:true}).click();
  await page.getByLabel('Volume of Bass').fill('35');
  assert.equal(await q('tracks-active').textContent(),'Track 1');
  await page.getByLabel('Switch to Bass').click();
  assert.equal(await page.getByLabel('Mute Bass', {exact:true}).getAttribute('aria-pressed'),'true');
  await page.getByLabel('Mute Bass', {exact:true}).click();
  assert.equal(await page.getByLabel('Volume of Bass').inputValue(),'35');
  // A note drawn now is on Bass, in one undo step.
  await page.locator('#draw-tool').click();await page.locator('[data-tool=note]').click();
  const box=await q('canvas').boundingBox(),y=box.y+box.height*.5;
  await page.mouse.move(box.x+box.width*.3,y);await page.mouse.down();await page.mouse.move(box.x+box.width*.4,y,{steps:3});await page.mouse.up();
  const drawn=await save(),id=drawn.music.events[0].id;
  assert.deepEqual(drawn.tracks.find(t=>t.id==='t2'),{id:'t2',name:'Bass',tuning:'edo22',events:[id]});
  await q('undo').click();
  assert.equal((await save()).tracks.find(t=>t.id==='t2').events,undefined,'undo removes the note and its membership together');
  await q('redo').click();
  // Back on Track 1, Bass's note is faded and its 12-EDO tuning returns when chosen.
  await menu(true);await page.locator('.track-row[data-track-id=t1]').getByLabel('Tuning of Track 1').selectOption('tuning');
  await page.locator('.track-row[data-track-id=t1] input[type=radio]').check();
  assert.equal(await q('tracks-active').textContent(),'Track 1');
  assert.equal(await page.locator('.event.other-track').count(),1);
  assert.ok(await page.locator('.tonal-guide[data-tonal-key=tuning]').count()>0);
  // Undo and redo of the active track's tuning also restore what is drawn and snapped to.
  await page.locator('.track-row[data-track-id=t1]').getByLabel('Tuning of Track 1').selectOption('edo22');
  assert.equal(await page.locator('.tonal-guide[data-tonal-key=tuning]').count(),0);
  await menu(false);await q('undo').click();
  await page.locator('.tonal-guide[data-tonal-key=tuning]').first().waitFor({state:'attached'});
  assert.equal(await page.locator('.tonal-guide[data-tonal-key=edo22]').count(),0,'undo restores the active track\'s tuning');
  await q('redo').click();await page.locator('.tonal-guide[data-tonal-key=edo22]').first().waitFor({state:'attached'});
  assert.equal(await page.locator('.tonal-guide[data-tonal-key=tuning]').count(),0,'redo reapplies it');
  await q('undo').click();await page.locator('.tonal-guide[data-tonal-key=tuning]').first().waitFor({state:'attached'});
  // Clicking or dragging Bass's faded note from Track 1 neither selects nor moves it.
  await page.locator('#draw-tool').click();await page.locator('[data-tool=select]').click();
  const before=(await save()).music.events[0];
  await page.mouse.move(box.x+box.width*.35,y);await page.mouse.down();await page.mouse.move(box.x+box.width*.45,y+20,{steps:3});await page.mouse.up();
  assert.equal(await page.locator('.event.selected').count(),0,'another track\'s note cannot be picked');
  assert.deepEqual((await save()).music.events[0],before,'another track\'s note cannot be dragged');
  const faded=await page.locator('.event.other-track').evaluate(el=>{
   const point=el.getPointAtLength(el.getTotalLength()/2).matrixTransform(el.getScreenCTM());
   return {x:point.x,y:point.y};
  });
  await page.mouse.click(faded.x,faded.y,{button:'right'});
  assert.deepEqual((await save()).music.events[0],before,'quick erase leaves other tracks intact');
  await menu(true);
  // Moving the note to Track 1, then save and reload.
  await menu(false);await editCommand(page,'select-all');
  await menu(true);await q('tracks-move').click();
  assert.equal(await page.locator('.event.other-track').count(),0);
  const saved=await save();
  assert.deepEqual(saved.tracks,[{id:'t1',name:'Track 1',tuning:'tuning'},{id:'t2',name:'Bass',tuning:'edo22'}]);
  await load({...saved,tracks:undefined});assert.equal(await page.locator('.track-row').count(),1);
  await load(saved);
  assert.equal(await page.getByLabel('Volume of Bass').inputValue(),'100');
  assert.equal(await page.locator('.track-row').count(),2);
  await menu(true);
  await page.locator('.track-row[data-track-id=t2]').getByRole('button',{name:'Remove Bass'}).click();
  assert.equal(await page.locator('.track-row').count(),1);
  await menu(false);
  await page.keyboard.press('Control+a');
  await q('copy-notes').click();
  await q('duplicate-notes').click();
  assert.equal((await save()).music.events.length,2);
  await q('undo').click();
  await q('quick-track').click();
  await q('paste-notes').click();
  const pasted=await save();
  assert.equal(pasted.music.events.length,2);
  assert.equal(pasted.tracks[1].events.length,1);
  await q('undo').click();
  assert.equal((await save()).music.events.length,1);
  assert.deepEqual(errors,[]);
  await verifyTrackScope(browser,url);
  console.log('Tracks passed: add, rename, per-track tuning, drawing on the active track in one undo step, fading, move, save/load, remove');
 }finally{await page.close();}
}

// A phone-sized import puts five bass notes underneath fifteen chord tones.
async function verifyTrackScope(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 const click=selector=>p.locator(selector).click();
 async function save(){
  const d=p.waitForEvent('download');
  await saveProject(p);
  return JSON.parse(await readFile(await (await d).path(),'utf8'));
 }
 async function box(){
  const {x,y,width:w,height:h}=await p.locator('#canvas').boundingBox();
  await p.mouse.move(x+w*.17,y+h*.08);
  await p.mouse.down();
  await p.mouse.move(x+w*.98,y+h*.945,{steps:6});
  await p.mouse.up();
 }
 try{
  const song=[2,22,'2/1',261.63,100,[[4,0,0,13,7],[4,1,0,13,6],[4,0,9,0,16],[4,0,13,4,20],[8,0,0,13,7]]];
  await p.goto(url+'#tonnetz='+encodeURIComponent(JSON.stringify(song)));
  await p.locator('.event').first().waitFor({state:'attached'});
  await click('#draw-tool');await click('[data-tool=select]');await box();
  assert.equal(await p.locator('.event.selected').count(),5);
  await click('#quick-delete');
  assert.equal(await p.locator('.event.other-track').count(),15);
  assert.equal(await p.locator('.event').count(),15);
  await click('#undo');
  await click('#quick-count');await click('#scope-switch');await p.keyboard.press('Escape');
  await box();
  assert.equal(await p.locator('.event.selected').count(),20);
  await click('#deselect');
  const original=await save();
  await click('#sound-picker>summary');
  await p.locator('#instrument-search').fill('Lantern');await click('#instrument-results li');
  await click('#sound-apply');
  const changed=await save(),voice=changed.tracks[0].instrument;
  assert.equal(changed.sound.instruments[voice].name,'22edo Lantern');
  assert.equal(Object.values(changed.sound.events).filter(e=>e.instrument===voice).length,5);
  await click('#undo');
  const restored=await save();
  assert.deepEqual(restored.tracks,original.tracks);
  assert.deepEqual(restored.sound,original.sound);
  await click('.track-channel:nth-child(2) .track-title');
  await click('[aria-label="Choose sound for Chords"]');
  await p.locator('#sound-target').selectOption('future');
  await p.locator('#instrument-search').fill('Pure Interval');await click('#instrument-results li');
  await click('#sound-apply');
  const future=await save();
  assert.equal(future.sound.instruments[future.tracks[1].instrument].name,'Pure Interval');
  assert.deepEqual(future.sound.events,original.sound.events);
  // A pinned inspector must stay outside the drawing area. An orientation
  // change must preserve the draft, including the decimal point.
  await p.setViewportSize({width:1280,height:800});
  await click('#selection-menu>summary');
  await p.locator('#pin-edit').check();
  const panel=await p.locator('.property-body').boundingBox();
  const canvas=await p.locator('#canvas').boundingBox();
  assert.ok(canvas.x+canvas.width<=panel.x);
  const point=await p.locator('.event:not(.other-track)').first().evaluate(el=>{
   const {x,y}=el.getPointAtLength(el.getTotalLength()/2).matrixTransform(el.getScreenCTM());
   return {x,y};
  });
  await p.mouse.click(point.x,point.y);
  await p.locator('#event-hz').fill('198.25');
  await p.setViewportSize({width:390,height:844});
  assert.equal(await p.locator('#event-hz').inputValue(),'198.25');
 }finally{await p.close();}
}
