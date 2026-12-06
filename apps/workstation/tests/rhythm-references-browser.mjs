// B.07.3 References in the Rhythm bar: grid list with selectors, row actions,
// polyrhythm, accents, refinements, phase, alignment, guide hierarchy and
// level-aware density. Musical data never changes through a reference edit.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openRhythmRail} from './rhythm-rail-helpers.mjs';
export async function verifyRhythmReferences(browser,url){
 const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const q=id=>page.locator('#'+id),target=(g,l,k)=>page.locator('[data-grid-id="'+g+'"][data-level-id="'+l+'"][data-rhythm-target="'+k+'"]');
 const card=id=>page.locator('.rhythm-grid-card[data-grid="'+id+'"]'),action=(id,a)=>page.locator('[data-grid-action="'+a+'"][data-grid="'+id+'"]');
 async function save(){const d=page.waitForEvent('download');await q('save').click();return JSON.parse(await readFile(await (await d).path(),'utf8'));}
 const grid=(doc,id)=>doc.rhythm.grids.find(e=>e.id===id)?.grid;
 try{
  await page.goto(url);await q('status').filter({hasText:'Ready.'}).waitFor();
  await openRhythmRail(page);
  assert.match(await q('rhythm-targets').textContent(),/No grids yet/);
  await q('rhythm-metre').selectOption('4/4');await q('rhythm-subdivision').selectOption('2');
  const base=await save();
  // R-021: every grid and level is listed; selectors equal the session defaults.
  assert.equal(await page.locator('.rhythm-grid-card').count(),1);
  for(const level of ['cycle','pulse','subdivision']){
   assert.equal(await target('main',level,'show').isChecked(),true);assert.equal(await target('main',level,'snap').isChecked(),true);
   assert.equal(await target('main',level,'click').isChecked(),level!=='subdivision');
  }
  assert.equal(await card('main').locator('.rhythm-grid-chain').textContent(),'pulse 4 › subdivision 8');
  assert.equal(await q('rhythm-alignment').textContent(),'Alignment: main repeats every 4 beats.');
  // R-022 polyrhythm: two equal-span grids, one undo step, literal onsets.
  await q('rhythm-poly-ratio').fill('3:2');await q('rhythm-poly-span').fill('4');await q('rhythm-poly-add').click();
  let doc=await save();
  assert.deepEqual(doc.rhythm.grids.map(e=>e.id),['main','poly3','poly2']);assert.deepEqual(grid(doc,'poly3').levels[0].steps,['4/3','4/3','4/3']);
  assert.equal(await q('undo').getAttribute('aria-label'),'Undo: Add polyrhythm 3:2');
  assert.equal(await card('poly3').getAttribute('data-selected'),'true','the new grid is selected for editing');
  assert.equal(await q('rhythm-alignment').textContent(),'Alignment: all 3 grids repeat together every 4 beats; their cycle starts coincide every 4 beats, first at beat 0.');
  assert.deepEqual(doc.music,base.music,'reference edits never move notes');
  // R-023: guide hierarchy by role, and later grids carry a distinct dash.
  assert.ok(await page.locator('.rhythm-guide.role-cycle').count()>0);assert.ok(await page.locator('.rhythm-guide.role-subdivision').count()>0);
  assert.ok(await page.locator('.rhythm-guide.alt-grid[data-grid-ids~="poly3"]').count()>0);
  assert.equal(await page.locator('.rhythm-guide.alt-grid[data-grid-ids~="main"]').count(),0);
  const dash=await page.locator('.rhythm-guide.role-pulse:not(.alt-grid)').first().evaluate(e=>getComputedStyle(e).strokeDasharray);
  const altDash=await page.locator('.rhythm-guide.alt-grid.role-pulse').first().evaluate(e=>getComputedStyle(e).strokeDasharray);
  assert.notEqual(dash,altDash,'not distinguished by colour alone');
  // Exact phase shift: cycle starts no longer coincide.
  await action('poly2','edit').click();assert.equal(await q('rhythm-grid-id').inputValue(),'poly2');
  await page.locator('#rhythm-phase-details > summary').click();
  await q('rhythm-shift').fill('1/3');await q('rhythm-shift-apply').click();
  const unshifted=doc;doc=await save();assert.equal(grid(doc,'poly2').origin,'1/3');assert.deepEqual(grid(doc,'poly2').levels,grid(unshifted,'poly2').levels,'spans unchanged');
  assert.match(await q('rhythm-alignment').textContent(),/never coincide/);
  // An impossible rotation reports and leaves the document alone.
  await action('main','edit').click();await q('rhythm-rotate').fill('1/2');await q('rhythm-rotate-apply').click();
  assert.match(await q('rhythm-ref-message').textContent(),/common explicit level boundary/);assert.equal(await q('rhythm-ref-message').getAttribute('data-error'),'true');
  assert.deepEqual(await save(),doc);
  // Accents on the selected grid.
  await page.locator('#rhythm-accents-details > summary').click();await q('rhythm-accent-level').selectOption('pulse');
  await q('rhythm-accents').fill('2,1,1,1');await q('rhythm-accents').press('Enter');
  doc=await save();assert.deepEqual(grid(doc,'main').levels.find(l=>l.id==='pulse').accents,['2/1','1/1','1/1','1/1']);
  assert.equal(await card('main').locator('.rhythm-grid-chain').textContent(),'pulse 4 (accented) › subdivision 8');
  // Equal-count refinement through the established level form.
  await q('rhythm-parent').fill('pulse');await q('rhythm-level-id').fill('tri');await q('rhythm-refinement-mode').selectOption('count');await q('rhythm-refinement').fill('3');
  await q('rhythm-level-add').click();
  doc=await save();assert.deepEqual(grid(doc,'main').levels.find(l=>l.id==='tri').steps.slice(0,3),['1/3','1/3','1/3']);
  assert.equal(await target('main','tri','show').count(),1,'new level has selectors');
  // Load fields: the form cannot express the extra level and says so.
  await q('rhythm-grid-load').click();
  assert.equal(await q('rhythm-weights').inputValue(),'1,1,1,1');assert.equal(await q('rhythm-subweights').inputValue(),'1/2,1/2');
  assert.match(await q('rhythm-ref-message').textContent(),/cannot express levels tri/);
  // Duplicate, then remove with an inline confirmation naming the grid.
  await action('main','duplicate').click();doc=await save();
  assert.equal(JSON.stringify(grid(doc,'main-2')),JSON.stringify(grid(doc,'main')));
  await action('main-2','remove').click();
  assert.match(await q('rhythm-confirm-text').textContent(),/^Remove grid main-2 \(levels cycle, pulse, subdivision, tri\)/);
  await q('rhythm-confirm-cancel').click();assert.equal(await card('main-2').count(),1);
  await action('main-2','remove').click();await q('rhythm-confirm-apply').click();
  assert.equal(await card('main-2').count(),0);assert.equal(await page.locator('[data-grid-id="main-2"]').count(),0,'its selectors are gone');
  assert.equal(await q('undo').getAttribute('aria-label'),'Undo: Remove rhythmic grid');
  // No Snap level: Snap time is explained rather than silently inert.
  for(const el of await page.locator('[data-rhythm-target="snap"]').all())await el.uncheck();
  assert.match(await q('rhythm-target-note').textContent(),/No Snap levels are chosen/);
  // Level-aware density: zoomed far out, only the finest levels drop.
  await q('view-start').fill('0');await q('view-end').fill('400');await q('apply-view').click();
  await page.waitForFunction(()=>document.getElementById('rhythm-density').textContent.startsWith('Finest guides hidden'),null,{timeout:10000}).catch(async e=>{
   const saved=await save();
   const tiers=await page.evaluate(async saved=>{
    const r=await import(new URL('../../packages/xen-rhythm/index.mjs',location.href).href),M=await import(new URL('./rhythm-references-model.mjs',location.href).href);
    const c=r.deserializeReferenceCollection(JSON.stringify(saved.rhythm)),map=r.deserializeTempoMap(JSON.stringify(saved.music.tempoMap));
    const all=c.grids.flatMap(e=>[{gridId:e.id,levelId:'cycle'},...e.grid.levels.map(l=>({gridId:e.id,levelId:l.id}))]);
    // Repeat one identical pure query: an engine must return one outcome.
    const last=M.densityTiers(c,all).at(-1).selection,outcomes={};
    for(let i=0;i<3000;i++){let n;try{n=r.projectCollectionGuides(c,map,0,400,{maxGuides:512,selection:last}).length;}catch(e){n=e.message;}outcomes[n]=(outcomes[n]??0)+1;}
    // Micro-probes of the exact arithmetic the guide path relies on, each hot.
    const probe={};const note=(k,v)=>{(probe[k]??=[]).length<3&&probe[k].push(v);};
    const divmod=(o,n)=>{let c=o/n,i=o%n;if(i<0n){i+=n;c--;}return [c,i];};
    for(let k=0;k<60000;k++){const o=BigInt(k%2000-200),n=BigInt(1+k%13),[c,i]=divmod(o,n),x=k%2000-200,m=1+k%13;if(Number(c)!==Math.floor(x/m)||Number(i)!==((x%m)+m)%m)note('divmod',[x,m,String(c),String(i)]);}
    const ord=(cy,len,lo)=>BigInt(cy)*BigInt(len)+BigInt(lo);
    for(let k=0;k<60000;k++){const v=ord(String(k%300),1+k%9,k%5);if(Number(v)!==(k%300)*(1+k%9)+k%5)note('ordinal',[k,String(v)]);}
    for(let k=0;k<20000;k++){const n=k%600,d=1+k%6,b=n+'/'+d,cmp=r.compareBeats(b,'200');if(Math.sign(n/d-200)!==cmp)note('compare',[b,cmp]);
     const sum=r.addBeats(b,'1/3');const [sn,sd]=sum.split('/').map(Number);if(Math.abs(sn/sd-(n/d+1/3))>1e-9)note('add',[b,sum]);}
    const loop=(a,b,n)=>{const out=[];for(let k=a;k<b;k++){let i=k%n;if(i<0n)i+=n;out.push(Number(i));}return out;};
    for(let k=0;k<4000;k++){const a=BigInt(k%50-10),n=BigInt(1+k%11),got=loop(a,a+40n,n),x=Number(a),m=Number(n);
     for(let j=0;j<40;j++)if(got[j]!==(((x+j)%m)+m)%m){note('bigintLoop',[x,m,j,got[j]]);break;}}
    // guideAt's exact shape: BigInt(length) inside, ordinal from first+BigInt(i).
    const ph=Array.from({length:14},(_,i)=>({phase:String(i)}));
    const at=(phases,ordinal)=>{const n=BigInt(phases.length);let cycle=ordinal/n,index=ordinal%n;if(index<0n){index+=n;cycle--;}const q=phases[Number(index)];return q?Number(cycle)*1000+Number(q.phase):'undef@'+ordinal+'/'+n+'='+cycle+'r'+index;};
    for(const first of [0n,-50n,7n,1234n]){for(let i=0;i<6000;i++){const o=first+BigInt(i),x=Number(o),got=at(ph,o),want=Math.floor(x/14)*1000+(((x%14)+14)%14);if(got!==want){note('guideAt',[String(first),i,got,want]);break;}}}
    const qdiv=(a,b)=>{const q=a/b;return [q,a%b];};
    for(let k=0;k<50000;k++){const a=BigInt(k)*3n-7000n,b=BigInt(1+k%29),[q,m]=qdiv(a,b);if(q*b+m!==a||(m!==0n&&(m<0n)!==(a<0n)))note('divShape',[String(a),String(b),String(q),String(m)]);}
    for(let k=0;k<20000;k++){const a=(1n<<70n)+BigInt(k),b=BigInt(3+k%5),[q,m]=qdiv(a,b);if(q*b+m!==a)note('bigDiv',[String(a),String(b)]);}
    const cyc=r.createRhythmCycle(['4']);
    for(let k=0;k<20000;k++){const n=k%2400,b=n+'/3',at=r.locateBeat(cyc,b,'1/3');if(Number(at.cycleIndex)!==Math.floor((n-1)/12))note('locate',[b,at.cycleIndex,at.phase]);}
    // The same grids built in memory by the plan functions, as the app does.
    const P=await import(new URL('./rhythm-references-model.mjs',location.href).href),RM=await import(new URL('./rhythm-rail-model.mjs',location.href).href);
    let mem=r.createReferenceCollection([{id:'main',grid:RM.presetGrid('4/4','2')}]);const fake=()=>({rhythm:mem,project:{tempoMap:map}});
    mem=P.planPolyrhythm(fake(),'3:2','4').command.rhythm;mem=P.planShift(fake(),'poly2','1/3').command.rhythm;
    mem=P.planAccents(fake(),'main','pulse','2,1,1,1').command.rhythm;mem=P.planAddLevel(fake(),'main','pulse','tri','count','3').command.rhythm;
    const memAll=mem.grids.flatMap(e=>[{gridId:e.id,levelId:'cycle'},...e.grid.levels.map(l=>({gridId:e.id,levelId:l.id}))]),memLast=M.densityTiers(mem,memAll).at(-1).selection;
    const run=(col,sel)=>{const o={};for(let i=0;i<3000;i++){let n;try{n=r.projectCollectionGuides(col,map,0,400,{maxGuides:512,selection:sel}).length;}catch(e){n=e.message;}o[n]=(o[n]??0)+1;}return o;};
    const memOutcomes=run(mem,memLast),copyOutcomes=run(r.deserializeReferenceCollection(JSON.stringify(mem)),memLast);
    return {outcomes,memOutcomes,copyOutcomes,same:JSON.stringify(mem)===JSON.stringify(c),bigintProbe:probe,tiers:M.densityTiers(c,all).map(t=>{let n;try{n=r.projectCollectionGuides(c,map,0,400,{maxGuides:512,selection:t.selection}).length;}catch(e){n=e.message;}return [M.minimumGuides(c,t.selection,r.secondsToBeat(map,400)-r.secondsToBeat(map,0)),t.selection.length,n];})};
   },saved).catch(x=>'diagnostic failed: '+x.message);
   const state=await page.evaluate(()=>({density:document.getElementById('rhythm-density').textContent,status:document.getElementById('status').textContent,
    view:[document.getElementById('view-start').value,document.getElementById('view-end').value],range:document.getElementById('rhythm-density').dataset.range,attempts:document.getElementById('rhythm-density').dataset.attempts,show:document.querySelectorAll('[data-rhythm-target="show"]:checked').length,guides:document.querySelectorAll('.rhythm-guide').length,guidesOn:document.getElementById('rhythm-show').checked}));
   throw new Error('Dense view did not report hidden levels: '+JSON.stringify(state)+' tiers '+JSON.stringify(tiers),{cause:e});
  });
  assert.ok(await page.locator('.rhythm-guide').count()>0,'coarser guides remain');
  assert.equal(await page.locator('.rhythm-guide.role-subdivision').count(),0);
  // Custom main: the quick strip points to References.
  await action('main','edit').click();await q('rhythm-shift').fill('1/2');await q('rhythm-shift-apply').click();
  assert.equal(await q('rhythm-metre').inputValue(),'custom');assert.equal(await q('rhythm-edit-main').isVisible(),true);
  await q('rhythm-rail-toggle').click();assert.equal(await q('rhythm-panel').getAttribute('data-expanded'),'false');
  await q('rhythm-edit-main').click();assert.equal(await q('rhythm-panel').getAttribute('data-expanded'),'true');
  assert.equal(await q('rhythm-grid-id').inputValue(),'main');assert.equal(await card('main').getAttribute('data-selected'),'true');
  assert.deepEqual((await save()).music,base.music,'no reference edit moved a note');
  // Narrow layout: no horizontal overflow with the list open.
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  console.log('Rhythm references passed: grid list and selectors, polyrhythm, alignment, guide hierarchy, phase shift, rotation error, accents, count refinement, load fields, duplicate, confirmed remove, snap note, level-aware density, custom main, narrow layout');
 }finally{await page.close();}
}
