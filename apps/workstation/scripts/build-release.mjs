import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const app=new URL('../',import.meta.url);
const out=new URL('../../../dist/workstation/',import.meta.url);
const [html,css,license]=await Promise.all([
  readFile(new URL('index.html',app),'utf8'),readFile(new URL('style.css',app),'utf8'),
  readFile(new URL('../../../LICENSE',import.meta.url),'utf8')
]);
const result=await build({absWorkingDir:root,entryPoints:['apps/workstation/app.mjs'],
  bundle:true,format:'iife',platform:'browser',target:['es2022'],write:false,
  legalComments:'inline',minify:false});
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const bootstrap='(function(){const status=document.getElementById("status");try{\n'+script+
  '\nstatus.dataset.error="false";status.textContent="Ready.";}catch(e){console.error(e);status.dataset.error="true";status.textContent="Startup failed: "+e.message;}}());';
const standalone=html.replace('<link rel="stylesheet" href="./style.css">','<style>'+css+'</style>')
  .replace(/<script>[\s\S]*?<\/script>/,()=>'<script>'+bootstrap+'</script>');
await mkdir(out,{recursive:true});
await writeFile(new URL('index.html',out),standalone);
await writeFile(new URL('LICENSE.txt',out),license);
await writeFile(new URL('README.txt',out),'Xen Workstation v0.1.1 artifact (B.04 release candidate)\nOpen index.html in a modern browser that supports local HTML execution. No server, network, or installation required.\nSave the project JSON file for durable backups; recovery depends on browser storage permissions.\nSource: https://github.com/NickVuci/XenCore\n');
console.log('Built dist/workstation/index.html ('+Buffer.byteLength(standalone)+' bytes).');
