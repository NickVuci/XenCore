import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FINGER_NAMES,createHandRater,rateBothHands} from '../hand-model.mjs';
import {HEX_KEYS} from '../hexboard-model.mjs';
const near=(a,b,tol=1e-3)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b),keys=list=>list.map(([right,up])=>({right,up}));
// Rated by the Temperament Explorer's own src/shapes/hand-model.mjs (commit fa84853), which this was carried over from.
const SHAPES={'three in a row':[[0,0],[1,0],[2,0]],triangle:[[0,0],[1,0],[0,1]],spread:[[0,0],[2,1],[-1,3]],four:[[0,0],[1,1],[3,0],[2,-2]],five:[[-2,1],[-1,2],[0,2],[1,1],[3,-1]],far:[[0,0],[6,0]]};
const RATED=[
 ['three in a row','R',0,'234',0,'A'],['triangle','R',0,'132',67.99,'B'],['spread','R',0,'153',50.9669,'B'],['four','R',0,'2451',45.7417,'B'],['five','R',0,'12345',48.4934,'B'],['far','R',0,'15',175.469,'D'],
 ['three in a row','R',1,'321',33.9551,'B'],['triangle','R',1,'213',46.8256,'B'],['spread','R',1,'214',63.2417,'B'],['four','R',1,'4312',166.0513,'C'],['five','R',1,'54321',347.3846,'D'],['far','R',1,'51',247.0085,'D'],
 ['three in a row','L',0,'432',0,'A'],['triangle','L',0,'312',67.99,'B'],['spread','L',0,'513',84.4087,'B'],['four','L',0,'5421',106.5175,'C'],['five','L',0,'54321',6.6644,'A'],['far','L',0,'51',175.469,'D'],
 ['three in a row','L',1,'321',33.9551,'B'],['triangle','L',1,'312',55.2025,'B'],['spread','L',1,'412',73.6368,'B'],['four','L',1,'3215',60.0876,'B'],['five','L',1,'32145',230.234,'D'],['far','L',1,'51',247.0085,'D']
];
test('shapes have the fingers and the strain that the Temperament Explorer gives them',()=>{
 for(const [name,hand,rotation,fingers,strain,grade] of RATED){const r=createHandRater({hand,rotation}).rate(keys(SHAPES[name]));assert.equal(r.fingers.join(''),fingers,name+hand+rotation);near(r.strain,strain);assert.equal(r.grade,grade);assert.equal(r.tier,0);}
 assert.equal(FINGER_NAMES.length,5);
});
test('the left hand is the mirror image of the right one, wherever a shape is',()=>{
 const R=createHandRater(),L=createHandRater({hand:'L'});let seed=3;const random=n=>{seed=seed*16807%2147483647;return seed%n;};
 for(let i=0;i<40;i++){
  const shape=[];while(shape.length<2+i%4){const k={right:random(7)-3,up:random(5)-2};if(!shape.some(o=>o.right===k.right&&o.up===k.up))shape.push(k);}
  // Left and right change places: a key that is `right + up/2` across goes as far the other way.
  const other=shape.map(({right,up})=>({right:-right-up,up})),a=R.rate(shape),b=L.rate(other),moved=R.rate(shape.map(k=>({right:k.right+4,up:k.up-3})));
  near(a.strain,b.strain,1e-6);near(a.strain,moved.strain,1e-6);assert.equal(a.grade,b.grade);assert.ok(a.strain>=0);
 }
});
test('one hand has five fingers, and keys are not pressed twice',()=>{
 const R=createHandRater(),row=n=>keys(Array.from({length:n},(_,i)=>[i,0]));assert.ok(R.rate(row(5)));assert.equal(R.rate(row(6)),null);
 assert.throws(()=>R.rate([]),RangeError);assert.throws(()=>R.rate(keys([[0,0],[0,0]])),/different keys/);assert.throws(()=>createHandRater({hand:'X'}),RangeError);assert.throws(()=>createHandRater({rotation:.5}),RangeError);
});
test('two hands share a chord from left to right, and are at least as easy as any other way to divide it so',()=>{
 for(const rotation of [0,1]){
  const L=createHandRater({hand:'L',rotation}),R=createHandRater({rotation}),wide=[45,46,65,66,24,87].map(i=>HEX_KEYS.find(k=>k.index===i)),both=rateBothHands(L,R,wide);
  assert.deepEqual([...both.left.keys,...both.right.keys].sort(),[0,1,2,3,4,5]);
  // Turned a quarter to the right, what was up on the board is at the right.
  const across=i=>rotation?wide[i].y:wide[i].x;assert.ok(Math.max(...both.left.keys.map(across))<=Math.min(...both.right.keys.map(across))+1e-9);
  near(both.strain,Math.max(both.left.rating.strain,both.right.rating.strain),1e-9);
  const order=[0,1,2,3,4,5].sort((a,b)=>across(a)-across(b)||a-b);
  for(let n=1;n<6;n++){const a=L.rate(order.slice(0,n).map(i=>wide[i])),b=R.rate(order.slice(n).map(i=>wide[i]));assert.ok(both.strain<=Math.max(a.strain,b.strain)+1e-9);}
 }
 assert.equal(rateBothHands(createHandRater({hand:'L'}),createHandRater(),[HEX_KEYS[0]]),null,'one key needs one hand');
});
