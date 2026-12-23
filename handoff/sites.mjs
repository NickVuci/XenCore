// Serves the four built sites at their published addresses to any Playwright context (no network).
import {readFile,stat} from 'node:fs/promises';import path from 'node:path';
export const ORIGIN='https://nickvuci.github.io';
const roots={XenCore:'/home/claude/xencore/dist/pages',XenStudio:'/home/claude/xenstudio/dist/pages',XenSound:'/home/claude/xensound/dist/pages',IntroToXen:'/home/claude/introtoxen'};
for(const [k,v] of Object.entries(roots))if(process.env['SITE_'+k])roots[k]=process.env['SITE_'+k];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain','.wav':'audio/wav','.mp3':'audio/mpeg','.woff2':'font/woff2'};
export const missing=[];
export async function serve(target,{overrides={}}={}){
 await target.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.protocol==='data:'||url.protocol==='blob:')return route.continue();
  if(url.origin!==ORIGIN)return route.abort();
  if(overrides[url.pathname]!==undefined)return route.fulfill({contentType:'text/plain',body:overrides[url.pathname]});
  const [,site,...rest]=url.pathname.split('/');
  if(!roots[site]){missing.push(url.pathname);return route.fulfill({status:404,contentType:'text/html',body:'<h1>404</h1>'});}
  if(!rest.length)return route.fulfill({status:301,headers:{location:url.pathname+'/'+url.search}});
  let file=path.join(roots[site],decodeURIComponent(rest.join('/')));
  try{const s=await stat(file);if(s.isDirectory()){if(!url.pathname.endsWith('/'))return route.fulfill({status:301,headers:{location:url.pathname+'/'+url.search}});file=path.join(file,'index.html');}
   return route.fulfill({contentType:types[path.extname(file)]??'application/octet-stream',body:await readFile(file)});
  }catch{missing.push(url.pathname);return route.fulfill({status:404,contentType:'text/html',body:'<h1>404</h1>'});}
 });
}
