// B.07.2 (B07-D15): rhythm controls moved from the Properties disclosure into
// the bottom rhythm rail with unchanged IDs. Tests open the rail instead of
// the old <details id="rhythm-panel">; nothing else about them changes.
export async function openRhythmRail(page){
 const rail=page.locator('#rhythm-panel');
 if(await rail.getAttribute('data-expanded')!=='true')await page.locator('#rhythm-rail-toggle').click();
 await page.locator('#rhythm-rail-body').waitFor();
}
