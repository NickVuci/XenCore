// Panels that used to live in Properties now sit in the Tuning rail
// (tuning colours, Advanced references) and the Instrument panel's Mix tab
// (buses, mixer, expression). Open whichever holds the element.
export async function reveal(page,id){
 const where=await page.locator('#'+id).evaluate(el=>({rail:!!el.closest('#tuning-rail-panel'),railOpen:document.getElementById('tuning-rail').dataset.expanded==='true',
  picker:!!el.closest('#sound-picker'),pickerOpen:document.getElementById('sound-picker').open,
  mix:!!el.closest('#instrument-mix'),mixHidden:document.getElementById('instrument-mix').hidden}));
 if(where.rail&&!where.railOpen){await page.locator('#add-tuning').click();await page.locator('#pitch-settings').click();}
 if(where.picker&&!where.pickerOpen)await page.locator('#sound-picker > summary').click();
 if(where.mix&&where.mixHidden)await page.locator('#instrument-tab-mix').click();
}
