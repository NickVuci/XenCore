// The sound section as XenCore owns it: its shape, references and edits, with no sound engine and with a
// small stand-in for one. XenSound's own tests check the real rules against real instruments.
import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as music from '../../xen-music/index.mjs';
import {createPitchDocument,decodePitchDocument,encodePitchDocument} from '../pitch-document.mjs';
import {createPitchWorkstationSession} from '../pitch-workstation-session.mjs';
import * as D from '../sound-document.mjs';

afterEach(()=>D.useSoundRules(null));
const event=(id,start=0)=>music.createSecondsEvent({id,start,duration:2,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:9400}]});
const project=music.createPitchContourProject({events:[event('a'),event('b',3)]});
const doc=sound=>createPitchDocument({project,sound});
const tone=(instanceId,values={level:1},id='test.tone')=>({instanceId,name:instanceId,definition:{id,version:1},values,presetOrigin:null});
const lane=(...knots)=>({knots:knots.map(([t,v])=>({t,v}))});
const section=(o={})=>({version:1,defaultInstrument:null,instruments:{},events:{},routing:{},mix:null,assets:{},...o});
const rejects=(sound,code,path)=>assert.throws(()=>doc(sound),e=>{assert.equal(e.code,code,e.message);assert.equal(e.path,path,e.message);return true;});

// Knows one definition (whose level it doubles in the canonical form, so its use shows), and lanes and
// modulators for 'level' only.
const calls=[];
const engine={
 instrument(raw){
  if(raw.definition.id!=='test.tone')return null;
  if(!(raw.values.level>=0))throw new RangeError('level must not be negative.');
  return {name:raw.name,definition:raw.definition,values:Object.freeze({level:raw.values.level,...(raw.values.sample?{sample:raw.values.sample}:{})}),assets:raw.values.sample?[raw.values.sample]:[]};
 },
 lane(raw,target){if(target!=='level')throw new RangeError('unknown target '+target+'.');return Object.freeze({timeBase:raw.timeBase??'event',knots:Object.freeze(raw.knots.map(k=>Object.freeze({t:k.t,v:k.v})))});},
 modulator(raw){if(raw.target!=='level')throw new RangeError('unknown target.');return Object.freeze({target:raw.target,depth:raw.depth??0});},
 resize(expression,change){calls.push(change);const d=change.newDuration-change.oldDuration;
  return {...expression,automation:Object.fromEntries(Object.entries(expression.automation).map(([k,l])=>[k,{...l,knots:l.knots.map(x=>({t:x.t+d,v:x.v})).filter(x=>x.t>=0)}]))};},
 mix(raw){if(!raw.buses.length)throw new RangeError('a mix needs a bus.');return Object.freeze({buses:Object.freeze(raw.buses.map(b=>Object.freeze({busId:b.busId,gainDb:b.gainDb??0})))});},
 asset(raw){if(typeof raw.sha256!=='string')throw new TypeError('sha256 missing.');return Object.freeze({assetId:raw.assetId,sha256:raw.sha256});}
};

test('without an engine every engine-specific part is kept exactly, and written back in place',()=>{
 const sound=section({defaultInstrument:'x',instruments:{x:tone('x',{z:1,a:{deep:[1,2]}},'someone.else')},
  events:{a:{instrument:'x',expression:{automation:{'any.target':{strange:true,...lane([0,1],[1,2])}},modulators:[{type:'odd',z:1,a:2}]}}},
  routing:{x:'main'},mix:{format:'future',buses:[{busId:'main',odd:1}]},assets:{s1:{assetId:'s1',extra:{y:1,x:2}}}});
 const text=encodePitchDocument(doc(sound));
 assert.equal(JSON.stringify(JSON.parse(text).sound),JSON.stringify(sound),'no key is added, dropped or reordered');
 assert.equal(encodePitchDocument(decodePitchDocument(text)),text);
 assert.equal(D.hasSoundRules(),false);
 assert.ok(Object.isFrozen(doc(sound).sound.instruments.x.values.a.deep));
});

test('the shape and every reference are checked with or without an engine',()=>{
 for(const rules of [null,engine]){
  D.useSoundRules(rules);
  const x={instruments:{x:tone('x')}};
  rejects(section({version:2}),'VERSION','$.sound.version');
  rejects({...section(),extra:1},'FIELDS','$.sound');
  rejects(section({defaultInstrument:'nope'}),'REFERENCE','$.sound.defaultInstrument');
  rejects(section({instruments:{'1x':tone('1x')}}),'ID','$.sound.instruments');
  rejects(section({instruments:{x:tone('y')}}),'ID','$.sound.instruments.x.instanceId');
  rejects(section({instruments:{x:{...tone('x'),name:''}}}),'STRING','$.sound.instruments.x.name');
  rejects(section({instruments:{x:{...tone('x'),definition:{id:'test.tone',version:0}}}}),'ID','$.sound.instruments.x.definition');
  rejects(section({instruments:{x:{...tone('x'),values:[]}}}),'FIELDS','$.sound.instruments.x.values');
  rejects(section({instruments:{x:{...tone('x'),presetOrigin:{presetId:'not an id'}}}}),'ID','$.sound.instruments.x.presetOrigin.presetId');
  rejects(section({...x,events:{gone:{instrument:'x'}}}),'REFERENCE','$.sound.events.gone');
  rejects(section({...x,events:{a:{}}}),'FIELDS','$.sound.events.a');
  rejects(section({...x,events:{a:{instrument:'y'}}}),'REFERENCE','$.sound.events.a.instrument');
  rejects(section({...x,events:{a:{expression:{overrides:{}}}}}),'FIELDS','$.sound.events.a.expression');
  rejects(section({...x,events:{a:{expression:{modulators:Array(17).fill({target:'level'})}}}}),'LIMIT','$.sound.events.a.expression.modulators');
  rejects(section({...x,mix:{buses:[{busId:'main'}]},routing:{x:'other'}}),'REFERENCE','$.sound.routing.x');
  rejects(section({mix:{buses:[{busId:'main'}]},routing:{x:'main'}}),'REFERENCE','$.sound.routing.x');
  rejects(section({assets:{s:{assetId:'t',sha256:'0'}}}),'ID','$.sound.assets.s');
 }
 D.useSoundRules(null);
 rejects(section({events:{a:{expression:{automation:{level:{knots:[]}}}}}}),'FIELDS','$.sound.events.a.expression.automation.level');
 rejects(section({events:{a:{expression:{modulators:['vibrato']}}}}),'FIELDS','$.sound.events.a.expression.modulators[0]');
 rejects(section({mix:{buses:'main'}}),'FIELDS','$.sound.mix');
 rejects(section({assets:{s:null}}),'FIELDS','$.sound.assets.s');
});

test('an engine\'s canonical forms are what is stored, its refusals name the place, and what it does not know is kept',()=>{
 D.useSoundRules(engine);assert.equal(D.hasSoundRules(),true);
 const other=tone('y',{anything:[1]},'someone.else');
 const d=doc(section({instruments:{x:tone('x',{level:2,ignored:true}),y:other},events:{a:{instrument:'x',expression:{automation:{level:lane([0,1])},modulators:[{target:'level',extra:1}]}}},
  mix:{buses:[{busId:'main',more:1}]},assets:{s:{assetId:'s',sha256:'f',more:1}}}));
 assert.deepEqual(d.sound.instruments.x.values,{level:2});assert.deepEqual(d.sound.instruments.y,other);
 assert.deepEqual(d.sound.events.a.expression,{automation:{level:{timeBase:'event',knots:[{t:0,v:1}]}},modulators:[{target:'level',depth:0}]});
 assert.deepEqual(d.sound.mix,{buses:[{busId:'main',gainDb:0}]});assert.deepEqual(d.sound.assets.s,{assetId:'s',sha256:'f'});
 rejects(section({instruments:{x:tone('x',{level:-1})}}),'VALIDATION','$.sound.instruments.x');
 rejects(section({events:{a:{expression:{automation:{pan:lane([0,0])}}}}}),'VALIDATION','$.sound.events.a.expression.automation.pan');
 rejects(section({events:{a:{expression:{modulators:[{target:'level'},{target:'pan'}]}}}}),'VALIDATION','$.sound.events.a.expression.modulators[1]');
 rejects(section({mix:{buses:[]}}),'VALIDATION','$.sound.mix');
 rejects(section({assets:{s:{assetId:'s'}}}),'VALIDATION','$.sound.assets.s');
 rejects(section({instruments:{x:tone('x',{level:1,sample:'s'})}}),'REFERENCE','$.sound.instruments.x');
 assert.ok(doc(section({instruments:{x:tone('x',{level:1,sample:'s'})},assets:{s:{assetId:'s',sha256:'f'}}})));
});

test('automation shares one budget of knots across the project',()=>{
 const long={knots:Array.from({length:D.SOUND_LIMITS.knots/2+1},(_,t)=>({t,v:0}))};
 assert.ok(doc(section({events:{a:{expression:{automation:{level:long}}}}})));
 rejects(section({events:{a:{expression:{automation:{level:long}}},b:{expression:{automation:{level:long}}}}}),'LIMIT','$.sound.events.b.expression');
});

test('musical edits carry the section: deleted notes leave it, a new start moves lanes by the engine\'s rule',()=>{
 const sound=section({instruments:{x:tone('x')},events:{a:{instrument:'x',expression:{automation:{level:lane([0,1],[1.5,2])}}},b:{instrument:'x',expression:{modulators:[{target:'level'}]}}}});
 const lanes=h=>h.snapshot().value.sound.events.a.expression.automation.level.knots;
 D.useSoundRules(engine);calls.length=0;
 let h=createPitchWorkstationSession(doc(sound));const before=h.snapshot().value.sound;
 h.commit(h.prepare({kind:'resize',id:'a',side:'right',edge:3}),'Resize');
 assert.deepEqual(lanes(h),[{t:0,v:1},{t:1.5,v:2}]);assert.equal(calls.length,0,'the end can move without touching the lanes');
 h.commit(h.prepare({kind:'resize',id:'a',side:'left',edge:.5}),'Resize');
 assert.deepEqual(calls,[{oldDuration:3,newDuration:2.5,anchor:'end'}]);assert.deepEqual(lanes(h),[{t:1,v:2}]);
 h.commit(h.prepare({kind:'delete',ids:['a']}),'Delete');assert.deepEqual(Object.keys(h.snapshot().value.sound.events),['b']);
 h.undo();h.undo();h.undo();assert.equal(h.snapshot().value.sound,before);
 // Without an engine nothing guesses at a lane: that one edit is refused and everything else works.
 D.useSoundRules(null);h=createPitchWorkstationSession(doc(sound));
 assert.throws(()=>h.prepare({kind:'resize',id:'a',side:'left',edge:.5}),/needs a sound engine/);
 h.commit(h.prepare({kind:'resize',id:'b',side:'left',edge:3.5}),'Resize');
 h.commit(h.prepare({kind:'resize',id:'a',side:'right',edge:3}),'Resize');
 h.commit(h.prepare({kind:'move',ids:['a'],deltaCents:100}),'Move');
 assert.deepEqual(lanes(h),[{t:0,v:1},{t:1.5,v:2}]);
});

test('edits return plain data and touch only what they name',()=>{
 let s=D.setDefaultInstrument(D.addInstrument(D.addInstrument(null,tone('x')),tone('y')),'x');
 assert.throws(()=>D.addInstrument(s,tone('x',{level:9})),/already exists/);assert.deepEqual(D.addInstrument(s,tone('x')),s);
 s=D.assignInstrument(s,['a','b'],'y');s=D.assignInstrument(s,['b'],null);assert.deepEqual(s.events,{a:{instrument:'y'}});
 assert.equal(D.instrumentFor(s,'a').instanceId,'y');assert.equal(D.instrumentFor(s,'b').instanceId,'x');assert.equal(D.instrumentFor(null,'a'),null);
 s=D.setMix(s,{buses:[{busId:'one'},{busId:'two'}]});s=D.setRouting(D.setRouting(s,'x','one'),'y','two');
 s=D.makeUnique(s,['a'],'y','z');assert.equal(s.events.a.instrument,'z');assert.equal(s.routing.z,'two');assert.throws(()=>D.makeUnique(s,['a'],'y','z'),/taken/);
 assert.deepEqual(D.setMix(s,{buses:[{busId:'two'}]}).routing,{y:'two',z:'two'},'a route leaves with its bus');
 assert.deepEqual(Object.keys(D.removeUnusedInstruments(s).instruments),['x','z']);assert.deepEqual(D.removeUnusedInstruments(s).routing,{x:'one',z:'two'});
 s=D.setExpression(s,'b',{modulators:[{target:'level'}]});assert.ok(s.events.b.expression);assert.equal(D.setExpression(s,'b',null).events.b,undefined);
 s=D.addAssetManifest(s,{assetId:'s',sha256:'1'});assert.throws(()=>D.addAssetManifest(s,{assetId:'s',sha256:'2'}),/different asset/);
 assert.equal(encodePitchDocument(decodePitchDocument(encodePitchDocument(doc(s)))),encodePitchDocument(doc(s)));
 for(const edit of [()=>D.assignInstrument(s,['a'],'q'),()=>D.setDefaultInstrument(s,'q'),()=>D.setRouting(s,'q','one'),()=>D.makeUnique(s,['a'],'q','r')])assert.throws(edit,/Unknown instrument q/);
 D.useSoundRules(engine);assert.throws(()=>D.addInstrument(s,tone('new',{},'someone.else')),/no instrument someone\.else@1/);
});

test('an engine must supply every rule',()=>{
 for(const name of Object.keys(engine)){const {[name]:_,...rest}=engine;assert.throws(()=>D.useSoundRules(rest),new RegExp(name));}
 assert.throws(()=>D.useSoundRules(undefined),TypeError);
});

test('real projects with sound open and save without an engine',()=>{
 const text=readFileSync(new URL('../samples/studio-04-variable-tempo.json',import.meta.url),'utf8');
 const h=createPitchWorkstationSession(decodePitchDocument(text)),ids=h.snapshot().value.project.events.map(e=>e.id??e.event.id);
 h.commit(h.prepare({kind:'delete',ids:[ids[0]]}),'Delete');h.undo();assert.equal(encodePitchDocument(h.snapshot().value),text);
});
