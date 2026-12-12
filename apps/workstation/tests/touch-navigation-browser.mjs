import assert from 'node:assert/strict';

// Chromium's multi-contact API exercises real pointer capture and cancellation.
export async function verifyTouchNavigation(browser,url){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const q=s=>page.locator(s);
 const read=()=>page.evaluate(()=>{
  const number=id=>Number(document.getElementById(id).value);
  return {start:number('view-start'),span:number('view-end')-number('view-start'),
   low:number('view-low'),range:Math.log2(number('view-high')/number('view-low'))};
 });
 try{
  await page.goto(url);
  await q('#status').filter({hasText:'Ready.'}).waitFor();
  const bar=await q('#time-navigator').boundingBox();
  assert.ok(bar.width>150);
  for(const id of ['view-start','time-in','time-out','view-end']){
   const b=await q('#'+id).boundingBox();
   assert.ok(Math.abs((b.y+b.height/2)-(bar.y+bar.height/2))<3);
  }
  const client=await page.context().newCDPSession(page);
  const send=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  for(const tool of ['note','curve','select','pan']){
   if(tool==='pan')await q('#canvas').press('h');
   else await q('[data-tool='+tool+']').tap();
   for(const focus of [false,true]){
    if(focus)await q('#focus-canvas').tap();
    const box=await q('#canvas').boundingBox();
    const at=(id,x,y)=>({id,x:Math.round(box.x+x*box.width),y:Math.round(box.y+y*box.height)});
    const pair=[at(1,.47,.43),at(2,.67,.57)];
    const before=await read();
    await send('touchStart',...pair);
    await send('touchMove',at(1,.39,.37),at(2,.75,.63));
    await send('touchEnd');
    const zoom=await read();
    assert.ok(zoom.span<before.span&&zoom.range<before.range,tool+' zoom, focus '+focus);
    await send('touchStart',...pair);
    await send('touchMove',...pair.map(p=>({...p,x:p.x-20,y:p.y+30})));
    await send('touchEnd');
    const pan=await read();
    assert.ok(pan.start>zoom.start&&pan.low>zoom.low);
    assert.ok(Math.abs(pan.span-zoom.span)<.0001&&Math.abs(pan.range-zoom.range)<.0001);
    await send('touchStart',...pair);
    await send('touchMove',at(1,.50,.45),at(2,.64,.55));
    await send('touchEnd');
    const wider=await read();
    assert.ok(wider.span>pan.span&&wider.range>pan.range);
    assert.equal(await q('.event').count(),0);
    assert.ok(await q('#undo').isDisabled());
    if(focus)await q('#exit-focus').tap();
    await q('#view-menu').tap();await q('#reset-camera').tap();
   }
  }
  await q('[data-tool=note]').tap();
  await q('#focus-canvas').tap();
  const a={x:150,y:360,id:1},b={x:240,y:450,id:2};
  await send('touchStart',a);
  await send('touchMove',{...a,x:180});
  await q('.event.draft').waitFor({state:'attached'});
  await send('touchStart',{...a,x:180},b);
  await send('touchMove',a,b);
  await send('touchCancel');
  assert.equal(await q('.event').count(),0);
  await page.touchscreen.tap(170,370);
  assert.equal(await q('.event.selected').count(),1);
  const note=await q('.event.selected').getAttribute('data-event-id');
  await send('touchStart',a,b);
  await send('touchMove',{...a,x:110},{...b,x:300});
  await send('touchEnd');
  assert.equal(await q('.event.selected').getAttribute('data-event-id'),note);
  await q('#undo').tap();
  assert.equal(await q('.event').count(),0);
  await q('#redo').tap();
  assert.equal(await q('.event').count(),1);
  for(const [width,height] of [[390,844],[844,390],[320,640]]){
   await page.setViewportSize({width,height});
   const bar=await q('.roll-controls').boundingBox();
   assert.ok(bar&&bar.y+bar.height===height);
   assert.deepEqual(await q('#canvas').boundingBox(),{x:0,y:0,width,height:bar.y});
   await q('[data-tool=select]').tap();
   await q('#stop').tap();
  }
  await q('#exit-focus').tap();
  await q('#undo').tap();
  assert.equal(await q('.event').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Two-finger pan and zoom passed in every tool and Focus, including draft cancellation and single-touch recovery.');
 }finally{await page.close();}
}
