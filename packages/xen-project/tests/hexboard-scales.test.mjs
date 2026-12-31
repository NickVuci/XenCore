import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHexBoard,createHexLayout,fitHexLayout,fitHexRegister,flipHexPlacement,hexBoardMap,hexLayouts,hexScaleOptions,hexTuning} from '../index.mjs';
import {planRail} from '../tuning-rail-model.mjs';

const tuning=(tuning,period='2/1')=>hexTuning(planRail(null,{rootHz:220,period,scale:null,tuning}).context.collection.references[0]);
const equal=(divisions,period)=>tuning({family:'equal',divisions},period);
const meantone=tuning({family:'temperament',generator:'2^(18/31)',count:19,down:1,mappingKey:''});
const root=1200*Math.log2(220),cfg={style:'bosanquet',root,base:7,target:19,mode:1,register:1};
const key=(b,i)=>b.keys.find(k=>k.index===i);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);

test('scale order removes the middle-of-scale jump in the Temperament Lab 19-note example',()=>{
 const options={...cfg,periodPlacement:{column:2,row:-3}};
 const b=createHexLayout(meantone,options),manual=createHexLayout(meantone,{...options,registerAlignment:'manual'});
 assert.equal(b.wrapping.step,0);
 assert.deepEqual([13,4].map(i=>b.target.indexOf(key(b,i).degree)),[12,13]);
 assert.deepEqual([13,4].map(i=>key(b,i).periodIndex),[0,0]);
 assert.equal(key(manual,4).periodIndex-key(manual,13).periodIndex,1);
 assert.deepEqual(b.keys.map(k=>k.degree),manual.keys.map(k=>k.degree));
 const reversed=createHexLayout(meantone,{...cfg,periodPlacement:{column:-2,row:3}});
 assert.deepEqual(reversed.keys,b.keys);
 // L = -1 period + 2 fifths, chroma = -4 periods + 7 fifths. The
 // 19-note order maps these to 3 and 1 degrees. Both directions cross zero.
 for(const mode of [0,1,5,18]){
  const b=createHexLayout(meantone,{...cfg,mode});
  assert.equal(b.keys.length,133);
  for(const k of b.keys){
   assert.equal(b.target.indexOf(k.degree)+19*k.periodIndex,19+3*k.right+k.up);
   assert.ok(b.find(k.pitch).keys.includes(k.index));
  }
 }
});

test('enabled buttons, the cents table and exported signed steps agree in every register',()=>{
 for(const t of [equal(31),equal(13,'3/1'),equal(17,'2^(1/3)'),meantone]){
  const {base,mode,offset}=hexScaleOptions(t);
  for(const style of ['bosanquet','compressed','period'])for(let rotation=0;rotation<6;rotation++){
   const b=createHexLayout(t,{...cfg,target:t.size,mode,base,offset,rotation,style,flipVertical:true});
   const m=hexBoardMap(b),n=m.cents.length;
   assert.equal(n,t.size);assert.equal(m.steps.length,140);
   assert.equal(b.conflicts.length,0);assert.equal(b.wrapping.aligned,true);
   for(const k of b.keys){
    const step=m.steps[k.index],d=(step%n+n)%n;
    close(root+Math.floor(step/n)*m.cents.at(-1)+(d?m.cents[d-1]:0),k.pitch);
    assert.equal(m.base.includes(d),k.layer===0);
   }
   assert.equal(m.steps.filter(s=>s!==null).length,b.keys.length);
   for(let i=0;i<140;i+=20)assert.equal(m.steps[i],null);
  }
 }
});

test('manual pitch shifts count copies independently of native period extensions',()=>{
 const t=equal(12),conf={...cfg,target:12,mode:0,register:0,style:'period',periodPlacement:{column:12,row:-12},registerAlignment:'manual'};
 for(const copyPeriodStep of [-2,0,1]){
  const b=createHexLayout(t,{...conf,copyPeriodStep});
  for(const k of b.keys){
   const copy=Math.floor(k.up/12);
   assert.equal(k.periodIndex,k.right+Math.floor((k.up-copy*12)*7/12)+copy*copyPeriodStep);
  }
 }
 const parallel=createHexLayout(t,{...conf,periodPlacement:{column:1,row:0},copyPeriodStep:1});
 assert.equal(parallel.conflicts.length,0);assert.ok(parallel.keys.length<133);
 const conflict=createHexLayout(t,{...conf,periodPlacement:{column:1,row:0},copyPeriodStep:-1});
 assert.ok(conflict.conflicts.length);assert.equal(conflict.keys.length,0);assert.throws(()=>hexBoardMap(conflict),/overlap/);
 const short=createHexLayout(t,{...conf,periodPlacement:{column:7,row:-7}});
 assert.ok(short.conflicts.length);assert.ok(short.keys.length);assert.throws(()=>hexBoardMap(short),/overlap/);
 for(const index of short.conflicts)assert.equal(key(short,index),undefined);
});

test('flips mirror manual placements along the displayed axes, quarter turns alone do not retune',()=>{
 const periodPlacement={column:2,row:-3},b=createHexLayout(meantone,{...cfg,periodPlacement,registerAlignment:'manual'});
 for(let deviceRotation=0;deviceRotation<4;deviceRotation++)for(const axis of ['flipHorizontal','flipVertical']){
  const opts={...cfg,deviceRotation,periodPlacement,registerAlignment:'manual'};
  assert.deepEqual(createHexLayout(meantone,opts).keys,b.keys);
  const vector=flipHexPlacement(periodPlacement,deviceRotation,axis);
  assert.deepEqual(flipHexPlacement(vector,deviceRotation,axis),periodPlacement);
  const flipped=createHexLayout(meantone,{...opts,[axis]:true,periodPlacement:vector});
  const x=axis==='flipHorizontal'?deviceRotation%2:!(deviceRotation%2);
  for(const k of flipped.keys){
   const other=b.keys.find(o=>o.x===(x?-k.x:k.x)&&o.y===(x?k.y:-k.y));
   if(other)assert.equal(k.step,other.step);
  }
 }
});

test('changing target, mode and base position leaves the track alone and handles three-step and open scales',()=>{
 const t=equal(31),conf={...cfg,target:8,mode:0},before=structuredClone(t);
 const b=createHexLayout(t,conf),other=createHexLayout(t,{...conf,offset:1});
 assert.equal(b.wrapping.issue,'scale');assert.equal(b.keys.length,133);
 assert.deepEqual(b.keys.map(k=>k.pitch),other.keys.map(k=>k.pitch));
 assert.notDeepEqual(b.subset,other.subset);
 assert.notDeepEqual(b.target,createHexLayout(t,{...conf,mode:1}).target);
 const closed=createHexLayout(t,{...conf,periodWrapping:false});
 const open=createHexLayout(t,{...conf,periodWrapping:false,outside:true});
 assert.ok(closed.keys.length<open.keys.length);assert.equal(open.wrapping,null);
 assert.ok(closed.keys.every(k=>closed.target.includes(k.degree)));
 assert.ok(hexBoardMap(open).cents.length>8);assert.deepEqual(t,before);
 const moved=createHexLayout(t,{...cfg,center:66,register:-1});
 close(key(moved,66).pitch,root-t.period);
 assert.equal(fitHexRegister(t,{...cfg,center:66},[root-t.period]),-1);
 for(const bad of [{target:32},{base:8},{mode:-1},{offset:13},{rotation:6},{center:20},{periodPlacement:{column:0,row:0}},
  {periodPlacement:{column:1.5,row:0}},{registerAlignment:'manual',copyPeriodStep:9},{style:'manual',ap:1,ag:2,bp:2,bg:4}])
  assert.throws(()=>createHexLayout(t,{...cfg,...bad}),/HexBoard/);
});

test('current layout preserves exact key assignments for equal divisions, chains and JI',()=>{
 const just=tuning({family:'just',ratios:'1/1 9/8 5/4 3/2 7/4 11/6'});
 assert.equal(hexScaleOptions(just),null);
 for(const t of [just,equal(24),tuning({family:'temperament',generator:'2^(7/72)',count:21,down:7,mappingKey:''})]){
  for(const layout of hexLayouts(t)){
   const current={...layout,shift:-4};
   const b=createHexLayout(t,{style:'current',current,root});
   assert.deepEqual(b.keys,createHexBoard(t,{root,...current}).keys);
   const map=hexBoardMap(b);for(const k of b.keys)assert.equal(map.steps[k.index],k.step);
  }
 }
});

test('the Miracle grids retain the buttons of Blackjack but wrap in scale order',()=>{
 const t=tuning({family:'temperament',generator:'2^(7/72)',count:21,down:7,mappingKey:''});
 const {base,offset,mode}=hexScaleOptions(t);
 assert.equal(base,9);
 for(const quick of hexLayouts(t).filter(l=>l.chain!==undefined)){
  const before=createHexBoard(t,{root,...quick});
  const b=createHexLayout(t,{style:quick.id,target:21,root,mode,base,offset,rotation:quick.id==='bosanquet'?2:0});
  assert.ok(b.wrapping.aligned);
  assert.equal(b.keys.length,133);
  for(const k of b.keys){
   assert.equal(k.memberId,key(before,k.index).memberId);
   // A secor spans two steps of Blackjack, so 10 back and a period up is
   // one scale step up and 11 back and a period up is one step down.
   if(quick.id==='wilson')assert.equal(k.step,k.up-k.right);
  }
 }
});

test('Fit moves the tonic only when it can reach more music',()=>{
 const t=equal(31),options={...cfg,style:'period',periodWrapping:false,center:65,mode:0,register:0};
 const edge=createHexLayout(t,{...options,center:1});
 const pitches=[root,...[130,131,132,133].map(index=>key(edge,index).pitch)];
 const register=fitHexRegister(t,options,pitches);
 assert.ok(pitches.some(pitch=>!createHexLayout(t,{...options,register}).find(pitch)));
 const fit=fitHexLayout(t,options,pitches);
 assert.notEqual(fit.center,65);
 assert.notEqual(fit.center%20,0);
 assert.equal(fit.covered,pitches.length);
 const board=createHexLayout(t,{...options,...fit});
 assert.ok(pitches.every(pitch=>board.find(pitch)));
 close(key(board,fit.center).pitch,root+fit.register*t.period);
 assert.equal(fitHexLayout(t,{...options,...fit},pitches).center,fit.center);
 assert.deepEqual(fitHexLayout(t,options,[]),{center:65,register:0,covered:0});
});
