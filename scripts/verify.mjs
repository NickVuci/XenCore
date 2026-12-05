// Single release verification entry point. No hidden installs or remote services.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);
if(args.length>1||args.some(a=>!['--unit','--browser'].includes(a)))throw Error('Usage: npm run verify [-- --unit|--browser]');
const mode=args[0]??'all';
function run(cmd,argv,cwd=root){
  console.log('\n> '+cmd+' '+argv.join(' '));
  const result=spawnSync(cmd,argv,{cwd,stdio:'inherit',shell:process.platform==='win32'&&cmd==='npm'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
}
const npm=(...args)=>run('npm',args);
const node=(...args)=>run(process.execPath,args);
if(mode!=='--browser'){
  npm('run','typecheck');npm('run','build');npm('test');
  npm('run','build:web');npm('test');
  npm('--prefix','packages/xen-music','test');
  npm('--prefix','packages/xen-audio','test');
  npm('--prefix','packages/xen-transport','test');
  npm('--prefix','packages/xen-rhythm','test');
  node('--test','apps/workstation/tests/pitch-recovery.test.mjs','apps/workstation/tests/native-coordinator.test.mjs','apps/workstation/tests/canvas-host.test.mjs','apps/workstation/tests/tonal-reference.test.mjs','apps/workstation/tests/tuning-rail.test.mjs','apps/workstation/tests/event-identity.test.mjs','apps/workstation/tests/pitch-transform.test.mjs','apps/workstation/tests/integrated-oracle.test.mjs',
    'apps/workstation/tests/precision.test.mjs','apps/workstation/tests/packages.test.mjs','apps/workstation/tests/selection.test.mjs','apps/workstation/tests/viewport.test.mjs','apps/workstation/tests/navigator.test.mjs','apps/workstation/tests/tooltips.test.mjs','apps/workstation/tests/tempo-editor.test.mjs','apps/workstation/tests/pitch-adapter.test.mjs','apps/workstation/tests/sound-document.test.mjs','apps/workstation/tests/sound-oracle.test.mjs','apps/workstation/tests/sound-playback.test.mjs','apps/workstation/tests/evaluation.test.mjs');
  node('apps/workstation/tests/persistence-capacity.mjs');
}
if(mode!=='--unit'){
  node('apps/workstation/tests/native-audio-probe.mjs');
  npm('run','release:workstation');
  node('apps/workstation/tests/generate-xensound-projects.mjs');
  node('apps/workstation/tests/browser.mjs');
  run(process.execPath,['tests/render.mjs'],resolve(root,'packages/xen-audio'));
  run(process.execPath,['tests/render.mjs'],resolve(root,'packages/xen-music'));
  node('apps/workstation/tests/portable.mjs');
}
console.log('Verification passed: '+mode);
