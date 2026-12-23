// Preload for IntroToXen's own browser walks: every context sees the four built sites.
import {createRequire,register} from 'node:module';import {serve,missing} from './sites.mjs';
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){return s==='playwright'?{url:'file:///opt/npm-tools/node_modules/playwright/index.mjs',shortCircuit:true}:n(s,c);}`));
const pw=createRequire('/opt/npm-tools/node_modules/playwright/index.js')('/opt/npm-tools/node_modules/playwright');
const launch=pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch=async o=>{const b=await launch(o);
 const nc=b.newContext.bind(b);b.newContext=async x=>{const c=await nc(x);await serve(c);return c;};
 b.newPage=async x=>{const c=await b.newContext(x);return c.newPage();};return b;};
process.on('exit',()=>{const m=[...new Set(missing)];if(m.length)console.log('404s:',m.join(' '));});
