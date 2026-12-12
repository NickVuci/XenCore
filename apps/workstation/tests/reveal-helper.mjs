// Panels that used to live in Properties now sit in the Tuning rail
// (tuning colours, Advanced references) and the Instrument panel's Mix tab
// (buses, mixer, expression). Open whichever holds the element.
export async function reveal(page,id){
 if(id==='recovery-menu')await openCommands(page,'file-menu');
 const where=await page.locator('#'+id).evaluate(el=>({rail:!!el.closest('#tuning-rail-panel'),railOpen:document.getElementById('tuning-rail').dataset.expanded==='true',
  picker:!!el.closest('#sound-picker'),pickerOpen:document.getElementById('sound-picker').open,
  mix:!!el.closest('#instrument-mix'),mixHidden:document.getElementById('instrument-mix').hidden}));
 if(where.rail&&!where.railOpen){await page.locator('#add-tuning').click();await page.locator('#pitch-settings').click();}
 if(where.picker&&!where.pickerOpen)await page.locator('#sound-picker > summary').click();
 if(where.mix&&where.mixHidden)await page.locator('#instrument-tab-mix').click();
}

// Follow the normal disclosure path, including when a previous action closed it.
export async function openCommands(page,id='more-menu'){
 const menu=page.locator('#'+id);
 if(!await menu.evaluate(element=>element.open))await menu.locator(':scope > summary').click();
}
export async function editCommand(page,id,touch=false){
 await openCommands(page,'selection-menu');
 const action=page.locator('#'+id);
 if(touch)await action.tap();else await action.click();
}
export async function muteDrawing(page){
 await openCommands(page);
 await page.locator('#audition').uncheck();
 await page.locator('#more-menu > summary').click();
}

export async function saveProject(page){
 await openCommands(page,'file-menu');
 await page.locator('#save').click();
 if(await page.locator('#save').isVisible())await page.locator('#file-menu>summary').click();
}
export async function exactRange(page){
 if(!await page.locator('#view-tools').isVisible())await page.locator('#view-menu').click();
 await openCommands(page,'exact-view');
}
export async function pinNavigators(page){
 await page.locator('#view-menu').click();
 await page.locator('#overview').selectOption('on');
 await page.locator('#pin-pitch').check();
 await page.locator('#view-menu').click();
}
