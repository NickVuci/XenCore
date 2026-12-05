import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const pw=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const url=pathToFileURL(resolve('dist/mvp-acceptance-lab/index.html')).href;
for(const name of ['chromium','firefox','webkit']){
 const browser=await pw[name].launch();
 try{
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:390,height:844}});
  const errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,route=>{network.push(route.request().url());return route.abort();});
  await page.goto(url);
  assert.equal(await page.locator('.case').count(),28);
  assert.match(await page.locator('#counts').innerText(),/Not run: 28/);
  assert.equal(await page.locator('#projects details').count(),10);
  await page.locator('#filter').selectOption('Composition');
  assert.equal(await page.locator('.case:visible').count(),4);
  await page.locator('#case-C01 select').selectOption('Pass');
  await page.locator('#case-C01 textarea').fill('Synthetic browser test, not manual evidence');
  await page.locator('#add-defect').click();
  await page.locator('#defects textarea').first().fill('C01');
  await page.locator('#defects select').first().selectOption('S2');
  const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
  const r=JSON.parse(await readFile(await d.path(),'utf8'));
  assert.equal(r.cases.find(c=>c.id==='C01').status,'Pass');
  assert.equal(r.cases.filter(c=>c.status==='Not run').length,27);
  assert.equal(r.defects[0].severity,'S2');assert.equal(r.ownerDecision,'Not evaluated');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#import').setInputFiles({name:'report.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});
  await page.waitForFunction(()=>document.getElementById('notice').textContent==='Report imported.');
  await page.locator('#filter').selectOption('Math');
  const [p]=await Promise.all([page.waitForEvent('download'),page.locator('#case-M01 button').click()]);
  assert.equal(p.suggestedFilename(),'02-12edo.json');
  assert.ok(JSON.parse(await readFile(await p.path(),'utf8')).music);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log(name+': portable lab workflow passed');
 }finally{await browser.close();}
}
