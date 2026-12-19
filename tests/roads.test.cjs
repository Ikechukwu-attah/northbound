const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const dest=path.resolve(__dirname,'../work/road-test');fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'package.json'),'{"type":"commonjs"}');
for(const file of fs.readdirSync(path.resolve(__dirname,'../lib/game')).filter(f=>f.endsWith('.ts')).map(f=>f.slice(0,-3)))fs.writeFileSync(path.join(dest,file+'.js'),ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../lib/game/'+file+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText);
const {roadAt,signalAt,signalized,makeRoadTiles,trafficBudget,stepTraffic,vehiclePoint}=require('../work/road-test/roads.js');
const {chunksAround}=require('../work/road-test/world.js');
const car=(extra={})=>({id:0,axis:'x',road:-48,at:-10,direction:1,lane:0,kind:'car',length:2.4,speed:3.4,min:-72,max:72,halted:false,...extra});
test('named arterials have 4–6 lanes; local streets are narrower than their blocks',()=>{for(const [axis,coordinate,along]of [['z',0,-48],['z',-48,-48],['x',-96,0],['x',-48,0],['x',-24,0],['x',-192,0],['x',-312,0]]){const r=roadAt(axis,coordinate,along);assert.ok(r.arterial);assert.ok(r.lanes===4||r.lanes===6);assert.ok(r.width<24-r.width);assert.equal(r.width,r.lanes*r.laneWidth);}assert.equal(roadAt('z',24,-48).lanes,2);assert.ok(roadAt('z',24,-48).width<roadAt('z',0,-48).width);});
test('Toronto tracks and bike lanes occupy the intended corridors',()=>{for(const [axis,coord,along]of [['x',-48,0],['x',-24,0],['z',-48,-48]])assert.equal(roadAt(axis,coord,along).tracks,true);assert.equal(roadAt('z',-48,-192).tracks,false);assert.equal(roadAt('x',-96).bike,true);assert.equal(roadAt('x',-312).tracks,false);});
test('every visible land block is occupied and static instance counts stay bounded',()=>{for(const p of [[-24,-48],[0,-360],[264,-192],[-192,-72],[-108,-192],[108,-144]]){const cells=chunksAround(p),data=makeRoadTiles(cells);assert.equal(data.blocks.length,cells.filter(c=>c[1]<0).length);assert.ok(data.boxes.length<10000);assert.ok(data.trees.length<250);assert.ok(data.blocks.every(b=>['destination','park','parking','shops','houses'].includes(b.kind)));assert.ok(data.boxes.every(b=>b.p.every(Number.isFinite)&&b.s.every(n=>Number.isFinite(n)&&n>0)));const colours=new Set(data.boxes.map(b=>b.c));assert.ok(colours.has('#565b5f')&&colours.has('#dbd7c8')&&colours.has('#8d9f72'));}});
test('opposing traffic never has simultaneous green and all-red intervals exist',()=>{let allRed=false;for(let t=0;t<64;t+=.25){const a=signalAt(0,-48,t,'x'),b=signalAt(0,-48,t,'z');assert.ok(!(a==='green'&&b==='green'));if(a==='red'&&b==='red')allRed=true;}assert.ok(allRed);assert.ok(signalized(0,-48));assert.equal(signalized(24,-72),false);});
test('vehicles stay fully in the lane, including six-lane arterials',()=>{for(const axis of ['x','z'])for(const direction of [-1,1])for(const lane of [0,1,2]){const road=axis==='x'?-192:0,v=car({axis,road,direction,lane}),p=vehiclePoint(v),r=roadAt(axis,road,v.at);const across=p[axis==='x'?1:0]-road;assert.ok(Math.abs(across)+.56<r.width/2);assert.equal(Math.sign(across),axis==='x'?direction:-direction);}});
test('red light stops a vehicle before the zebra; green releases it',()=>{const v=car(),reservations=new Map();const red=Array.from({length:32},(_,i)=>i).find(t=>signalAt(0,-48,t,'x')==='red');for(let i=0;i<100;i++)stepTraffic([v],.05,red,[],reservations);assert.ok(v.at<=-7.69);assert.ok(v.halted);const green=Array.from({length:32},(_,i)=>i).find(t=>signalAt(0,-48,t,'x')==='green');for(let i=0;i<30;i++)stepTraffic([v],.05,green,[],reservations);assert.ok(v.at>-7);});
test('cars yield to a pedestrian in their lane and resume after the crossing clears',()=>{const v=car({at:10}),p=vehiclePoint(v);const pedestrians=[[15,p[1]]],reservations=new Map();for(let i=0;i<50;i++)stepTraffic([v],.05,i*.05,pedestrians,reservations);assert.ok(v.at<=12.71);assert.ok(v.halted);stepTraffic([v],.05,3,[],reservations);assert.ok(v.at>12.7);});
test('queues keep a gap and stop-sign intersections pause before entering',()=>{const front=car({id:1,at:14,speed:0}),rear=car({at:10}),reservations=new Map();for(let i=0;i<50;i++)stepTraffic([front,rear],.05,i*.05,[],reservations);assert.ok(front.at-rear.at>=3.39);const local=car({road:-72,at:14,min:0,max:72});for(let i=0;i<20;i++)stepTraffic([local],.05,i*.05,[],new Map());assert.ok(local.at<=16.31);assert.ok(local.waitUntil>0);});
test('phone traffic is capped and responds to rush hour and nighttime',()=>{assert.equal(trafficBudget(480,true,true),18);assert.equal(trafficBudget(480,false,true),36);assert.ok(trafficBudget(60,true,true)<trafficBudget(480,true,true));assert.ok(trafficBudget(720,true,true)<trafficBudget(480,true,true));assert.ok(trafficBudget(480,true,false)<trafficBudget(480,true,true));});
test('no street dead-ends at the lake: every shore street terminates in a waterfront road or lookout',()=>{
 for(const centre of [[-24,-48],[12,-12],[-192,-72],[-132,-12],[252,-12]]){
  const cells=chunksAround(centre),d=makeRoadTiles(cells);
  const shoreCx=[...new Set(cells.filter(c=>c[1]===-1).map(c=>c[0]))];
  assert.ok(shoreCx.length>0,`centre ${centre} should include shore cells`);
  for(const cx of shoreCx)assert.ok(d.ends.some(e=>Math.abs(e.x-cx*24)<1&&['waterfront','lookout','culdesac'].includes(e.kind)),`shore street x=${cx*24} must terminate (centre ${centre})`);
 }
 // Inland districts (East York ravine, York river at Weston, North York) have no shore cells and
 // no missing-cell gaps, so no grid street dead-ends there.
 for(const centre of [[108,-144],[-108,-192],[0,-360]])assert.equal(chunksAround(centre).filter(c=>c[1]===-1).length,0);
});
const {architectureStyle,buildArchitecture,GABLE_VERTICES,GABLE_INDICES}=require('../work/road-test/city-architecture.js');
test('Toronto-inspired built forms differ by district without flattening the neighbourhoods',()=>{
 const styles=d=>new Set(Array.from({length:60},(_,i)=>architectureStyle(d,i,true)));
 assert.ok(styles('toronto').has('commercial-row')&&styles('toronto').has('office'));
 assert.ok(styles('north-york').has('condominium')&&styles('north-york').has('apartment'));
 for(const d of ['scarborough','etobicoke','york','east-york'])assert.ok(styles(d).has('residential'));
});
test('new architecture is deterministic, remains within parcels, and retains silhouettes in low detail',()=>{
 for(const district of ['toronto','north-york','scarborough','etobicoke','york','east-york'])for(let seed=0;seed<30;seed++){
  const hi=buildArchitecture(district,0,0,seed,true,true),lo=buildArchitecture(district,0,0,seed,false,true);
  assert.deepEqual(hi,buildArchitecture(district,0,0,seed,true,true));
  assert.equal(hi.style,lo.style);assert.ok(lo.boxes.length<=hi.boxes.length);assert.deepEqual(hi.roofs,lo.roofs);
  for(const p of [...hi.boxes,...hi.roofs]){
   assert.ok(p.p.every(Number.isFinite)&&p.s.every(n=>Number.isFinite(n)&&n>0));
   assert.ok(p.p[0]-p.s[0]/2>=5.7&&p.p[0]+p.s[0]/2<=18.3,district+' '+seed+' x footprint');
   assert.ok(p.p[2]-p.s[2]/2>=5.7&&p.p[2]+p.s[2]/2<=18.3,district+' '+seed+' z footprint');
  }
  if(hi.style==='residential')assert.equal(hi.roofs.length,4);
  else assert.ok(hi.boxes.some(b=>b.window));
 }
});
test('gable roof is a closed triangular prism with eight outward triangles',()=>{
 assert.equal(GABLE_VERTICES.length,18);assert.equal(GABLE_INDICES.length,24);
 const seen=new Map();for(let i=0;i<GABLE_INDICES.length;i+=3){const tri=GABLE_INDICES.slice(i,i+3);for(let a=0;a<3;a++){const edge=[tri[a],tri[(a+1)%3]].sort().join(',');seen.set(edge,(seen.get(edge)||0)+1);}}
 assert.equal(seen.size,12);assert.ok([...seen.values()].every(n=>n===2));
});
test('popular low quality view has smaller instance budget but the same roads, blocks, roof silhouettes and traffic signals',()=>{
 for(const p of [[-24,-48],[0,-360],[264,-192],[-192,-72],[-108,-192],[108,-144]]){
  const cells=chunksAround(p),hi=makeRoadTiles(cells),lo=makeRoadTiles(cells,false,false);
  assert.ok(lo.boxes.length<hi.boxes.length&&lo.trees.length<hi.trees.length);
  assert.deepEqual(lo.blocks,hi.blocks);assert.deepEqual(lo.roofs,hi.roofs);assert.deepEqual(lo.lights,hi.lights);assert.deepEqual(lo.ends,hi.ends);
  assert.deepEqual(lo.boxes.filter(b=>b.c==='#565b5f'),hi.boxes.filter(b=>b.c==='#565b5f'));
 }
});
