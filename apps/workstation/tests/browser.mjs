import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const playwright=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href):await import('playwright');
// Exercise the same launcher users run, from a non-root working directory.
const server=spawn(process.env.PYTHON??'python3',[resolve(root,'apps/workstation/serve.py'),'--port','0'],{
  cwd:resolve(root,'apps/workstation'),stdio:['ignore','pipe','inherit']
});
let url;
try {
  url=await new Promise((resolveUrl,reject)=>{
    let data='';
    const timeout=setTimeout(()=>reject(Error('Local server did not start')),10000);
    const finish=(fn,value)=>{clearTimeout(timeout);fn(value);};
    server.stdout.on('data',chunk=>{
      data+=chunk.toString();
      if(data.includes('\n'))finish(resolveUrl,data.trim());
    });
    server.once('error',e=>finish(reject,e));
    server.once('exit',code=>finish(reject,Error('Local server exited: '+code)));
  });
}catch(e){server.kill();throw e;}
let browser;
const close=(actual,expected,tol)=>assert.ok(Math.abs(actual-expected)<tol,actual+' != '+expected);
try{
  browser=await playwright.chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  // The actual launcher's URL resolves all shared engine modules and provides MIME types.
  for(const path of ['apps/workstation/app.mjs','public/xen-tune-core.browser.js',
    'packages/xen-audio/index.mjs','packages/xen-music/index.mjs']){
    const response=await fetch(new URL('/'+path,url));
    assert.equal(response.status,200,path);
    assert.match(response.headers.get('content-type'),/javascript/i,path);
    assert.equal(response.headers.get('cache-control'),'no-store');
    await response.arrayBuffer();
  }
  const failure=await browser.newPage();
  // Model a misconfigured host (dependency missing or blocked by browser).
  await failure.route('**/packages/xen-music/index.mjs',route=>route.fulfill({
    status:404,contentType:'text/plain',body:'Missing dependency'
  }));
  await failure.goto(url);
  await failure.locator('#status[data-error=true]').waitFor();
  assert.match(await failure.locator('#status').textContent(),/Startup failed:.*serve.py/i);
  await failure.close();
  const filePage=await browser.newPage();
  await filePage.goto(pathToFileURL(resolve(root,'apps/workstation/index.html')).href);
  await filePage.locator('#status[data-error=true]').waitFor();
  assert.match(await filePage.locator('#status').textContent(),/local file rather than through HTTP/);
  await filePage.close();
  const page=await browser.newPage({viewport:{width:1100,height:850},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const Native=window.AudioContext,trace=[];
    window.__trace=trace;
    let counter=0;
    class TracedContext extends Native{
      createOscillator(){
        const o=super.createOscillator(),id=++counter;
        for(const method of ['start','stop']){
          const original=o[method].bind(o);
          o[method]=(...args)=>{trace.push({id,method,args,hz:o.frequency.value,now:this.currentTime});return original(...args);};
        }
        for(const method of ['setValueAtTime','exponentialRampToValueAtTime','setTargetAtTime']){
          const original=o.frequency[method].bind(o.frequency);
          o.frequency[method]=(...args)=>{trace.push({id,method,args,now:this.currentTime});return original(...args);};
        }
        return o;
      }
    }
    window.AudioContext=TracedContext;
  });
  await page.goto(url);
  await page.locator('#status').filter({hasText:'Ready.'}).waitFor();
  const paths=page.locator('#events .event:not(.draft)');
  const box=()=>page.locator('#canvas').boundingBox();
  async function pt(t,p){
    const b=await box();return {x:b.x+(82+t*902)*b.width/1000,y:b.y+(28+p*390)*b.height/440};
  }
  async function drag(a,b,steps=8){
    await page.mouse.move(a.x,a.y);await page.mouse.down();
    await page.mouse.move(b.x,b.y,{steps});await page.mouse.up();
  }
  async function save(){
    const p=page.waitForEvent('download');await page.locator('#save').click();
    const d=await p;return JSON.parse(await readFile(await d.path(),'utf8'));
  }
  async function load(project){
    await page.locator('#file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
    await page.locator('#status').filter({hasText:'Project loaded.'}).waitFor();
  }
  // Two overlapping continuous-pitch events; notes need one point only.
  await drag(await pt(.12,.48),await pt(.4,.48));
  await drag(await pt(.22,.68),await pt(.48,.68));
  assert.equal(await paths.count(),2);
  let p=await save();assert.equal(p.format,'xen-music-v1');
  close(p.events[0].start,.96,.03);close(p.events[0].duration,2.24,.03);
  assert.equal(p.events[0].pitchCurve.length,1);
  assert.ok(p.events[0].start+p.events[0].duration>p.events[1].start);
  assert.ok(await page.evaluate(()=>__trace.some(x=>x.method==='start')));
  // Freeform curve is one event, with multiple pitch points, not retriggered notes.
  await page.locator('[data-tool=curve]').click();
  const before=await page.evaluate(()=>__trace.length);
  const a=await pt(.18,.35),b=await pt(.32,.18),c=await pt(.54,.45);
  await page.mouse.move(a.x,a.y);await page.mouse.down();
  await page.mouse.move(b.x,b.y,{steps:8});await page.waitForTimeout(70);
  await page.mouse.move(c.x,c.y,{steps:8});await page.mouse.up();
  p=await save();assert.equal(p.events.length,3);
  const glide=p.events[2];assert.ok(glide.pitchCurve.length>3);
  assert.ok(glide.pitchCurve.some((x,i)=>i&&x.pitch!==glide.pitchCurve[i-1].pitch));
  const trace=await page.evaluate(n=>__trace.slice(n),before);
  assert.ok(trace.some(x=>x.method==='setTargetAtTime'),'live pitch audition');
  assert.equal(trace.filter(x=>x.method==='start').length,1,'one oscillator for curve audition');
  // Select and move a note. Resize by dragging selected end grip.
  await page.locator('[data-tool=select]').click();
  await drag(await pt(.15,.48),await pt(.20,.42));
  let q=await save();const moved=q.events[0];close(moved.start-p.events[0].start,.4,.04);
  close(moved.duration,p.events[0].duration,.0001);
  close(moved.pitchCurve[0].pitch-p.events[0].pitchCurve[0].pitch,216,12);
  const handle=page.locator('[data-resize-id]');
  const h=await handle.boundingBox(),delta=(await box()).width*902/1000*.10;
  await drag({x:h.x+h.width/2,y:h.y+h.height/2},{x:h.x+h.width/2+delta,y:h.y+h.height/2});
  const resized=(await save()).events[0];close(resized.duration-moved.duration,.8,.04);
  assert.equal(resized.pitchCurve[0].pitch,moved.pitchCurve[0].pitch);
  await page.locator('#delete').click();assert.equal(await paths.count(),2);
  // Navigation and file save/load: viewport changes don't retune or mutate events.
  const saved=await save(),initial=await page.locator('#view').textContent();
  for(const id of ['time-in','time-right','pitch-up','pitch-in']){
    const old=await page.locator('#view').textContent();await page.locator('#'+id).click();
    assert.notEqual(await page.locator('#view').textContent(),old,id);
  }
  assert.notEqual(await page.locator('#view').textContent(),initial);
  const old=await page.locator('#view').textContent(),m=await pt(.6,.5);
  await page.mouse.move(m.x,m.y);await page.mouse.wheel(0,180);
  await page.waitForFunction(v=>document.querySelector('#view').textContent!==v,old);
  assert.deepEqual(await save(),saved);
  await load(p);assert.deepEqual(await save(),p);
  await page.locator('#file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"format":"bad","events":[]}')});
  await page.locator('#status[data-error=true]').waitFor();
  assert.deepEqual(await save(),p,'invalid import must not overwrite project');
  // Playback and seek use real Xen Audio oscillator scheduling, including curves.
  const fixture={format:'xen-music-v1',events:[
    {id:'note',start:0,duration:3,amplitude:.12,pitchCurve:[{offsetSeconds:0,pitch:1200*Math.log2(330)}]},
    {id:'curve',start:.2,duration:3,amplitude:.12,pitchCurve:[
      {offsetSeconds:0,pitch:1200*Math.log2(220)},{offsetSeconds:3,pitch:1200*Math.log2(880)}]}]};
  await load(fixture);
  await page.evaluate(()=>{__trace.length=0;});
  await page.locator('#play').click();await page.locator('#status').filter({hasText:'Playing.'}).waitFor();
  await page.waitForFunction(()=>__trace.filter(x=>x.method==='start').length>=2);
  assert.ok(await page.evaluate(()=>__trace.some(x=>x.method==='exponentialRampToValueAtTime'&&Math.abs(x.args[0]-880)<.001)));
  // Moving the ruler while playing cancels old events and schedules the remaining project.
  const r=await box();await page.mouse.click(r.x+(82+902*1.6/8)*r.width/1000,r.y+12*r.height/440);
  await page.waitForFunction(()=>__trace.filter(x=>x.method==='start').length>=4);
  const starts=await page.evaluate(()=>__trace.filter(x=>x.method==='start'));
  assert.ok(starts.slice(-2).some(x=>x.hz>400&&x.hz<450),'seek starts within original glide');
  await page.locator('#stop').click();assert.equal(await page.locator('#position').textContent(),'0.00 s');
  assert.equal(await page.locator('#play').textContent(),'Play');
  await page.locator('#play').click();await page.locator('#status').filter({hasText:'Playing.'}).waitFor();
  await page.locator('#play').click();await page.locator('#status').filter({hasText:'Paused.'}).waitFor();
  assert.deepEqual(errors,[]);
  // Touch-only browser: actual touch events, no mouse emulation.
  const touch=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,acceptDownloads:true});
  const touchErrors=[];touch.on('pageerror',e=>touchErrors.push(e.message));
  await touch.goto(url);
  await touch.locator('#status').filter({hasText:'Ready.'}).waitFor();
  assert.ok(await touch.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const tb=await touch.locator('#canvas').boundingBox();
  const tp=(t,p)=>({x:tb.x+(82+t*902)*tb.width/1000,y:tb.y+(28+p*390)*tb.height/440});
  const client=await touch.context().newCDPSession(touch);
  async function stroke(points,cancel=false){
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});
    for(const v of points.slice(1))await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[v]});
    await client.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
  }
  await stroke([tp(.1,.4),tp(.2,.4),tp(.4,.4)]);
  await touch.locator('[data-tool=curve]').tap();
  await stroke([tp(.2,.6),tp(.3,.3),tp(.5,.5)]);
  assert.equal(await touch.locator('#events .event:not(.draft)').count(),2);
  await stroke([tp(.5,.3),tp(.7,.2)],true);
  assert.equal(await touch.locator('#events .event:not(.draft)').count(),2);
  assert.equal(await touch.locator('.draft').count(),0);
  await touch.locator('[data-tool=select]').tap();
  const pos=tp(.18,.4);await touch.touchscreen.tap(pos.x,pos.y);
  assert.equal(await touch.locator('#delete').isEnabled(),true);
  await touch.locator('#delete').tap();
  assert.equal(await touch.locator('#events .event:not(.draft)').count(),1);
  await touch.locator('#play').tap();
  await touch.locator('#status').filter({hasText:'Playing.'}).waitFor();
  await touch.locator('#stop').tap();
  assert.deepEqual(touchErrors,[]);
  console.log('PASS: browser drawing, polyphony, curve audition, move, resize, delete, pan/zoom, save/load, invalid import, playback, seek, pause/stop, touch drawing/selection and cancellation.');
}finally{
  if(browser)await browser.close();
  if(server.exitCode===null&&server.signalCode===null){const exited=once(server,'exit');server.kill();await exited;}
}
