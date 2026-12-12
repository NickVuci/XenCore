import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function verifyIntervals(browser,url){
 const page=await browser.newPage({viewport:{width:920,height:640},acceptDownloads:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const q=s=>page.locator(s);
 async function save(){
  const download=page.waitForEvent('download');
  await q('#save').click();
  return JSON.parse(await readFile(await (await download).path(),'utf8'));
 }
 try{
  await page.goto(url);
  await q('#status').filter({hasText:'Ready.'}).waitFor();
  await q('#add-tuning').click();await q('[data-div="22"]').click();
  const box=await q('#canvas').boundingBox();
  async function draw(i,height){
   const x=box.x+box.width*(.15+.1*i),y=box.y+box.height*height;
   await page.mouse.move(x,y);await page.mouse.down();
   await page.mouse.move(x+25,y,{steps:3});await page.mouse.up();
  }
  for(const [i,height] of [.68,.65,.59,.63,.48,.51,.38,.43].entries())await draw(i,height);
  await page.keyboard.press('Control+a');
  const before=await save();
  await q('#intervals').click();
  const pairs=q('#interval-list button');
  assert.equal(await pairs.count(),7);
  assert.equal(await q('#interval-scope').inputValue(),'selection');
  assert.match(await pairs.first().innerText(),/steps?.*¢/);
  await pairs.first().click();
  assert.equal(await q('.interval-note').count(),2);
  assert.match(await q('#interval-info').textContent(),/Hz → .* Hz/);
  await q('#focus-canvas').click();
  assert.ok(await q('#interval-panel').isHidden());
  assert.equal(await q('.interval-note').count(),0);
  await q('#exit-focus').click();
  assert.ok(await q('#interval-panel').isVisible());
  await q('#interval-close').click();
  assert.equal(await q('.event.selected').count(),8);
  assert.deepEqual(await save(),before);
  await q('#undo').click();assert.equal(await q('.event').count(),7);
  await q('#redo').click();assert.equal(await q('.event').count(),8);
  await q('#pitch-list [data-action=snap]').click();
  await q('[data-tool=note]').click();
  await draw(8,.437);
  await q('#intervals').click();
  await q('#interval-scope').selectOption('track');
  assert.match(await pairs.last().innerText(),/Free/);
  await page.setViewportSize({width:375,height:690});
  await pairs.last().click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
}
