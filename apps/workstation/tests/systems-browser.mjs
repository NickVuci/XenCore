import assert from 'node:assert/strict';

export async function verifySystems(browser,url){
 const page=await browser.newPage({viewport:{width:1360,height:840}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const q=selector=>page.locator(selector);
 try{
  await page.goto(url);
  await q('#status').filter({hasText:'Ready.'}).waitFor();
  for(const [kind,key,n] of [['pitch','div',22],['pitch','div',31],['beat','beats',4],['beat','beats',3]]){
   await q('[popovertarget="new-'+kind+'"]').click();
   await q('[data-'+key+'="'+n+'"]').click();
  }
  assert.deepEqual(await q('#pitch-list button').allTextContents(),['22edo','31edo']);
  assert.deepEqual(await q('#beat-list button').allTextContents(),['4/4','3/4']);
  assert.ok(await q('.tonal-guide').count()>128);
  assert.ok(await q('.rhythm-guide').count()>0);
  await q('#pitch-list button').last().click();
  assert.equal(await q('#extra-headline').textContent(),'31-EDO');
  await q('#beat-list button').first().click();
  assert.ok(await q('#tuning-rail-panel').isHidden());
  assert.ok(await q('#rhythm-rail-body').isVisible());
  await q('#beat-list button').last().click();
  assert.equal(await q('#beat-list button').last().getAttribute('aria-expanded'),'true');
  await q('#focus-canvas').click();
  assert.deepEqual(await q('#canvas').boundingBox(),{x:0,y:0,width:1360,height:840});
  await page.keyboard.press('Escape');
  await q('#beat-list button').last().click();
  assert.ok(await q('#rhythm-rail-body').isHidden());
  for(let i=0;i<4;i++)await q('#undo').click();
  assert.equal(await q('.system-tag').count(),0);
  for(let i=0;i<4;i++)await q('#redo').click();
  assert.ok(await q('.tonal-guide').count()>128);
  assert.ok(await q('.rhythm-guide').count()>0);
  await page.setViewportSize({width:390,height:844});
  await q('#beat-list button').first().click();
  await q('#pitch-list button').first().click();
  assert.ok(await q('#tuning-rail-panel').isVisible());
  assert.ok(await q('#rhythm-rail-body').isHidden());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
}
