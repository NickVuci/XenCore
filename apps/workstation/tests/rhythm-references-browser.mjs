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
 async function load(doc){await q('file').setInputFiles({name:'references.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await q('status').filter({hasText:'Project loaded.'}).waitFor();}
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
  // Audit F3: selecting a grid loads its own fields, so Replace never rebuilds it from another grid's values.
  assert.equal(await q('rhythm-weights').inputValue(),'2,2');assert.equal(await q('rhythm-period').inputValue(),'4');assert.equal(await q('rhythm-subweights').inputValue(),'');
  assert.equal(await q('rhythm-grid-upsert').textContent(),'Replace poly2');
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
  // Accents set above (pulse 2,1,1,1) cannot be expressed by the form either (PR #23 review).
  assert.match(await q('rhythm-ref-message').textContent(),/cannot express everything: levels tri would be dropped; accents on pulse would be cleared/);
  // The form also cannot retain a kept level's nonstandard role or parent.
  const source=await save(),differentRole=JSON.parse(JSON.stringify(source));
  differentRole.rhythm.grids.find(e=>e.id==='main').grid.levels.find(l=>l.id==='pulse').role='meter';
  await load(differentRole);await q('rhythm-grid-load').click();
  assert.match(await q('rhythm-ref-message').textContent(),/level roles or parent relationships on pulse would change/);
  await load(source);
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
   const state=await page.evaluate(()=>({density:document.getElementById('rhythm-density').textContent,status:document.getElementById('status').textContent,
    view:[document.getElementById('view-start').value,document.getElementById('view-end').value],show:document.querySelectorAll('[data-rhythm-target="show"]:checked').length,guides:document.querySelectorAll('.rhythm-guide').length,guidesOn:document.getElementById('rhythm-show').checked}));
   throw new Error('Dense view did not report hidden levels: '+JSON.stringify(state),{cause:e});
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
  // At 1024 px with Properties open, the selected panel fits the available width.
  await page.setViewportSize({width:1024,height:768});
  const columns=await page.locator('.rhythm-section-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);
  assert.equal(columns,1,'the selected panel uses one column');
  await page.locator('[data-rhythm-section="metronome"]').click();
  const reachable=await page.evaluate(()=>{
   const grid=document.querySelector('.rhythm-section-grid').getBoundingClientRect(),control=document.querySelector('#rhythm-click-end').getBoundingClientRect();
   return control.left>=grid.left&&control.right<=grid.right&&control.top>=grid.top&&control.bottom<=grid.bottom;
  });
  assert.equal(reachable,true,'Metronome controls remain reachable after selecting their section');
  // Narrow layout: no horizontal page overflow with the list open.
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  console.log('Rhythm references passed: grid list and selectors, polyrhythm, alignment, guide hierarchy, phase shift, rotation error, accents, count refinement, load fields, duplicate, confirmed remove, snap note, level-aware density, custom main, narrow layout');
 }finally{await page.close();}
}
