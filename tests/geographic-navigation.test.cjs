const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),zlib=require('node:zlib');
const dest=path.resolve(__dirname,'../work/geographic-test');fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(dest+'/package.json','{"type":"commonjs"}');
for(const f of fs.readdirSync(path.resolve(__dirname,'../lib/game')).filter(f=>f.endsWith('.ts')))fs.writeFileSync(dest+'/'+f.replace(/\.ts$/,'.js'),ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../lib/game',f),'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const e=require(dest+'/engine.js'),w=require(dest+'/world.js'),g=require(dest+'/geographic-navigation.js');
const act=(s,type,id,now=1000)=>e.applyCommand(s,{type,id},now,.5).state;
const initial=place=>{const s=e.newGame({name:'Toronto test',path:'local'});s.position=w.entrance(w.placeById(place));s.location=place;s.minutes=600;return s;};
const finish=s=>act(s,'geo_arrive',undefined,s.geo.walk.startedAt+s.geo.walk.seconds*1000+1);
test('geographic routes are connected, short edges without crossing municipal building bounds; doors have source IDs',()=>{
 const manifest=require('../public/toronto/manifest.json');
 assert.equal(g.geographicAreas.length,10);
 assert.deepEqual(g.geographicAreas.map(a=>a.id).sort(),manifest.areas.map(a=>a.id).sort());
 for(const a of g.geographicAreas){
  const m=manifest.areas.find(m=>m.id===a.id),mesh=JSON.parse(zlib.gunzipSync(Buffer.concat((m.parts||[m.path]).map(p=>fs.readFileSync(path.join(__dirname,'../public',p))))));
  const boxes=mesh.buildings.map(b=>{let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(let i=b[5]*3;i<(b[5]+b[6])*3;i++){const v=mesh.indices[i]*3,x=mesh.vertices[v]*mesh.unit,z=mesh.vertices[v+2]*mesh.unit;minX=Math.min(x,minX);maxX=Math.max(x,maxX);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ);}return {minX,maxX,minZ,maxZ,id:b[0]};});
  const adj=a.nodes.map(()=>[]);for(const [i,j] of a.edges){adj[i].push(j);adj[j].push(i);const p=a.nodes[i],q=a.nodes[j],d=w.distance(p,q);assert.ok(d<=19.01&&d>0);for(let k=0;k<=Math.ceil(d/.28);k++){const t=k/Math.ceil(d/.28),x=p[0]*(1-t)+q[0]*t,z=p[1]*(1-t)+q[1]*t;assert.ok(!boxes.some(b=>x>b.minX-.24&&x<b.maxX+.24&&z>b.minZ-.24&&z<b.maxZ+.24),a.id+' intersects a source footprint');}}
  const seen=new Set([0]),queue=[0];while(queue.length){for(const j of adj[queue.pop()])if(!seen.has(j)){seen.add(j);queue.push(j);}}assert.equal(seen.size,a.nodes.length);for(const d of a.doors){assert.ok(w.placeById(d.place));assert.ok(d.building===null||boxes.some(b=>b.id===d.building));}
 }
});
test('starting cafe is geographically playable and opening hours are preserved',()=>{let s=initial('queen');assert.equal(g.availableGeographicEntries(s)[0].door.place,'queen');s=act(s,'geo_enter','queen');assert.ok(s.geo);assert.equal(e.isNear(s,'queen'),false);assert.throws(()=>act(s,'work'),/mapped entrance/);const inside=act(s,'geo_building','queen');assert.equal(inside.interior.kind,'cafe');assert.equal(inside.geo.node,s.geo.node);const exit=act(inside,'exit_home');assert.equal(exit.interior,undefined);assert.deepEqual(exit.geo,s.geo);assert.equal(act(exit,'geo_leave','queen').geo,undefined);const closed={...s,minutes:60};assert.throws(()=>act(closed,'geo_building','queen'),/closed/);});
test('walking consumes time, arrival cannot be accelerated, and saved geographic position survives reload',()=>{let s=act(initial('home'),'geo_enter','home');const a=g.geographicArea(s.geo.area),dest=a.doors.find(d=>d.place==='kensington');assert.throws(()=>act(s,'geo_leave','kensington'),/entrance/);const walk=act(s,'geo_walk','kensington');assert.ok(walk.geo.walk.path.length>1);assert.equal(walk.minutes,s.minutes);assert.equal(walk.cash,s.cash);assert.throws(()=>act(walk,'geo_arrive'),/Finish walking/);assert.throws(()=>act(walk,'geo_building','home'),/Finish or stop/);const arrived=finish(e.migrateState(JSON.parse(JSON.stringify(walk))));assert.equal(arrived.geo.node,dest.node);assert.equal(arrived.minutes,s.minutes+walk.geo.walk.minutes);assert.throws(()=>act(arrived,'geo_building','home'),/entrance/);const back=finish(act(arrived,'geo_walk','home'));const home=act(back,'geo_building','home');assert.equal(home.interior.kind,'home');assert.equal(act(home,'exit_home').geo.node,s.geo.node);});
test('geographic navigation prevents remote actions and forged coordinates, cancellation does not teleport',()=>{const s=act(initial('home'),'geo_enter','home');for(const type of ['fast','transit','visit','enter_office','bank','enter_home','work','geo_enter'])assert.throws(()=>act(s,type,'reference'));for(const point of [[NaN,1],[999999,999999],['2','4']])assert.throws(()=>e.applyCommand(s,{type:'geo_walk',point},1000));const walk=act(s,'geo_walk','kensington'),end=walk.geo.walk.path.at(-1),cancel=act(walk,'geo_cancel',undefined,walk.geo.walk.startedAt+walk.geo.walk.seconds*250);assert.notEqual(cancel.geo.node,end);assert.ok(walk.geo.walk.path.includes(cancel.geo.node));assert.equal(cancel.geo.walk,undefined);const invalid=e.migrateState({...s,geo:{...s.geo,node:99999}});assert.equal(invalid.geo,undefined);assert.equal(invalid.cash,s.cash);});
test('Bloor–Yonge office and bank are distinct buildings; employment access is enforced',()=>{const s=initial('reference');assert.throws(()=>act(s,'geo_enter','reference'));s.job='developer';const street=act(s,'geo_enter','reference');const a=g.geographicArea(street.geo.area);assert.notEqual(a.doors.find(d=>d.place==='bank').building,a.doors.find(d=>d.place==='reference').building);const office=act(street,'geo_building','reference');assert.equal(office.interior.kind,'office');const out=act(office,'exit_home');const bank=finish(act(out,'geo_walk','bank'));assert.equal(act(bank,'geo_building','bank').interior.kind,'bank');});
test('four textured Blender character variants have skinned meshes, compact chunks, and walk and idle clips',()=>{const manifest=require('../data/toronto/characters.json');assert.equal(Object.keys(manifest).length,4);for(const parts of Object.values(manifest)){const buffers=parts.map(f=>fs.readFileSync(path.join(__dirname,'../public',f)));assert.ok(buffers.every(b=>b.length<=750*1024));const glb=zlib.gunzipSync(Buffer.concat(buffers));assert.equal(glb.toString('ascii',0,4),'glTF');const model=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());assert.ok(model.skins.length);assert.ok(model.images.length>=5);assert.deepEqual(model.animations.map(a=>a.name).sort(),['Idle','Walk']);assert.ok(model.meshes.length>=5);}});

test('every mapped neighbourhood has a playable public interior, connected walking, and a same-door round trip',()=>{
 const interior=require(dest+'/interiors.js');
 for(const a of g.geographicAreas){
  const d=a.doors.find(d=>d.kind==='cafe'||d.kind==='bank');assert.ok(d,a.id+' lacks public venue');
  let s=initial(d.place),start=act(s,'geo_enter',d.place);
  assert.equal(start.geo.area,a.id);assert.ok(d.building!==null);
  const next=a.edges.find(edge=>edge.includes(d.node)).find(n=>n!==d.node);
  let walk=e.applyCommand(start,{type:'geo_walk',point:a.nodes[next]},1000,.5).state;
  assert.ok(walk.geo.walk.minutes>=1);s=finish(walk);
  assert.equal(s.geo.node,next);s=finish(act(s,'geo_walk',d.place));
  const inside=act(s,'geo_building',d.place);assert.equal(inside.interior.kind,d.kind);
  assert.equal(inside.geo.node,d.node);assert.equal(inside.interior.place,d.place);
  const l=interior.interiorLayout(inside.interior);
  const object=d.kind==='cafe'?'counter':'ticket';const o=l.objects.find(o=>o.id===object);
  assert.ok(interior.interiorPath(l.door,o.use,interior.interiorNavigation(inside.interior,inside.minutes)).length>1);
  const moved=e.applyCommand(inside,{type:'interior_use',id:object,mode:'coffee'},1000,.5).state;
  assert.ok(moved.interior.movement);
  let used=act(moved,'interior_arrive',undefined,1000+moved.interior.movement.seconds*1000+1);
  assert.ok(d.kind==='cafe'?used.interior.order?.item==='coffee':used.interior.ticket?.called);
  let exitMove=act(used,'exit_home');if(exitMove.interior?.movement)exitMove=act(exitMove,'interior_arrive',undefined,1000+exitMove.interior.movement.seconds*1000+1);
  assert.equal(exitMove.interior,undefined);assert.equal(exitMove.geo.node,d.node);
  assert.equal(act(exitMove,'geo_leave',d.place).geo,undefined);
 }
});

const roam=require(dest+'/geographic-roam.js');
const move=(s,point)=>e.applyCommand(s,{type:'geo_move',point},1000,.5).state;
const roamStart=()=>act(initial('home'),'geo_enter','home');
test('every mapped entrance and graph edge supports continuous collision-aware walking',()=>{
 for(const a of g.geographicAreas){
  for(const d of a.doors)assert.ok(roam.validFreeStreetPoint(a.id,a.nodes[d.node]),a.id+' '+d.place);
  for(const [i,j] of a.edges)assert.ok(roam.freeStreetSegment(a.id,a.nodes[i],a.nodes[j]),a.id+' '+i+' '+j);
 }
});
test('free walking leaves the entrance circle, persists exact coordinates, and routes back to the door',()=>{
 let s=roamStart();const a=g.geographicArea(s.geo.area),home=a.doors.find(d=>d.place==='home'),origin=a.nodes[s.geo.node];
 const end=Array.from({length:32},(_,i)=>[origin[0]+Math.cos(i*Math.PI/16)*4,origin[1]+Math.sin(i*Math.PI/16)*4]).find(p=>roam.freeStreetSegment(a.id,origin,p));
 assert.ok(end);
 for(let i=1;i<=10;i++)s=move(s,[origin[0]+(end[0]-origin[0])*i/10,origin[1]+(end[1]-origin[1])*i/10]);
 assert.deepEqual(s.geo.point,end);assert.ok(roam.streetDistance(origin,s.geo.point)>3.9);
 assert.deepEqual(e.migrateState(JSON.parse(JSON.stringify(s))).geo.point,end);
 assert.equal(g.geoAtNode(a,s.geo,home.node),false);assert.throws(()=>act(s,'geo_building','home'),/entrance/);
 assert.throws(()=>move(s,[end[0]+20,end[1]]),/blocks/);assert.throws(()=>move(s,[NaN,0]),/valid/);
 const back=finish(act(s,'geo_walk','home'));assert.equal(back.geo.point,undefined);assert.equal(act(back,'geo_building','home').interior.kind,'home');
});
test('swept building collision blocks crossings and map-edge escapes; free distance advances time',()=>{
 let s=roamStart();const a=g.geographicArea(s.geo.area),p=a.nodes[s.geo.node],bounds=require('../data/toronto/geographic-collision.json')[a.id];
 const box=bounds.boxes.find(b=>{const z=(b[1]+b[3])/2;return roam.validFreeStreetPoint(a.id,[b[0]-.4,z])&&roam.validFreeStreetPoint(a.id,[b[2]+.4,z])});
 assert.ok(box);const z=(box[1]+box[3])/2;assert.equal(roam.freeStreetSegment(a.id,[box[0]-.4,z],[box[2]+.4,z]),false);
 assert.equal(roam.validFreeStreetPoint(a.id,[bounds.radius+1,0]),false);
 const q=Array.from({length:16},(_,i)=>[p[0]+Math.cos(i*Math.PI/8)*.51,p[1]+Math.sin(i*Math.PI/8)*.51]).find(q=>roam.freeStreetSegment(a.id,p,q));
 assert.ok(q);const mins=s.minutes;
 for(let i=0;i<158;i++)s=move(s,i%2?p:q);
 assert.equal(s.minutes,mins+1);assert.ok(s.geo.freeMetres<1);
});

test('all rendered sign, lamp and traffic-signal posts are solid without obstructing any entrance or walk route',()=>{
 const fixtures=require(dest+'/street-furniture.js');
 let count=0;
 for(const a of g.geographicAreas){
  const f=fixtures.streetFurniture(a.id);assert.ok(f.signals.length>0,a.id+' has traffic lights');
  for(const pole of fixtures.streetPoles(a.id)){
   count++;const [x,z]=pole.point;
   assert.equal(roam.validFreeStreetPoint(a.id,pole.point),false,a.id+' pole blocks player');
   const from=[x-.6,z],to=[x+.6,z];assert.equal(roam.freeStreetSegment(a.id,from,to),false);
   if(roam.validFreeStreetPoint(a.id,from))assert.equal(roam.freeStreetSegment(a.id,from,roam.slideStreetStep(a.id,from,1.2,0)),true);
  }
 }
 assert.ok(count>1000);
});

test('new mapped arrivals stop outside a real facade, then require a separate entrance command',()=>{
 let s=e.newGame({name:'Entrance test',path:'local',mode:'street-arrival'});
 assert.ok(s.geo);assert.equal(s.interior,undefined);
 assert.ok(g.geographicArea(s.geo.area).doors.find(d=>d.place===s.location).facade);
 s=act(s,'geo_leave',s.location);
 s.position=w.entrance(w.placeById('queen'));s.location='queen';
 s=e.applyCommand(s,{type:'walk',id:'home',mode:'street-arrival'},1000,.5).state;
 s=act(s,'arrive',undefined,s.journey.startedAt+s.journey.seconds*1000+1);
 assert.equal(s.interior,undefined);assert.equal(s.geo.area,'kensington');
 const a=g.geographicArea(s.geo.area),d=a.doors.find(d=>d.place==='home');assert.equal(s.geo.node,d.node);assert.ok(d.facade);
 s=act(s,'geo_building','home');assert.equal(s.interior.kind,'home');
 // Old save inside at the original node migrates to the new door, not the map.
 s.geo.node=d.legacyNode;const migrated=e.migrateState(s);assert.equal(migrated.geo.node,d.node);
});
test('all facade approaches are close to the actual recorded wall and all housing types have a mapped entrance',()=>{
 for(const a of g.geographicAreas)for(const d of a.doors.filter(d=>d.kind!=='gateway')){
  assert.ok(d.facade,a.id+' '+d.place);const p=a.nodes[d.node],wall=d.facade.wall;
  assert.ok(roam.streetDistance(p,wall)>=1.5&&roam.streetDistance(p,wall)<=3.12);
  const dx=p[0]-wall[0],dz=p[1]-wall[1];assert.ok(dx*Math.sin(d.facade.yaw)+dz*Math.cos(d.facade.yaw)>1.5);
  assert.ok(a.edges.some(edge=>edge.includes(d.node)));
 }
 for(const place of ['home','listing-room','listing-basement','listing-apartment','listing-two-bedroom','listing-roommates'])assert.ok(g.mappedBuilding(place),place);
});
test('pedestrians populate each neighbourhood and stay on connected collision-checked sidewalks',()=>{
 const {pedestrianRoutes,pedestrianPose}=require(dest+'/mapped-pedestrians.js');
 for(const a of g.geographicAreas){
  const focus=a.nodes[a.doors.find(d=>d.facade).node],routes=pedestrianRoutes(a,focus,540);
  assert.ok(routes.length>=5,a.id+' '+routes.length+' visible walking routes');
  for(const r of routes){assert.ok(r.length>=11&&r.speed>0);for(let i=1;i<r.points.length;i++)assert.ok(roam.freeStreetSegment(a.id,r.points[i-1],r.points[i]));
   for(let s=0;s<r.length;s+=2)assert.ok(roam.validFreeStreetPoint(a.id,pedestrianPose(r,s,1).point));
  }
 }
});

test('Explore guides a mapped player to the local doorway and then connects cross-area journeys',()=>{
 let s=act(initial('queen'),'geo_enter','queen');
 const a=g.geographicArea(s.geo.area),queen=a.doors.find(d=>d.place==='queen');
 // Move away from the doorway before selecting the remote destination.
 s.geo.node=a.edges.find(edge=>edge.includes(queen.node)).find(n=>n!==queen.node);
 s=e.applyCommand(s,{type:'geo_travel',id:'home',mode:'street-arrival'},1000,.5).state;
 assert.ok(s.geo.walk);assert.ok(s.geo.departure);assert.equal(s.journey,null);
 s=e.migrateState(JSON.parse(JSON.stringify(s)));assert.ok(s.geo.departure);
 s=finish(s);assert.equal(s.geo,undefined);assert.ok(s.journey.streetArrival);
 s=act(s,'arrive',undefined,s.journey.startedAt+s.journey.seconds*1000+1);
 assert.equal(s.geo.area,'kensington');assert.equal(s.interior,undefined);
});
test('Explore can reach a bus stop from a mapped area, supports cancellation, and boards a bus-only route',()=>{
 let s=act(initial('queen'),'geo_enter','queen'),a=g.geographicArea(s.geo.area);
 const gate=a.doors.find(d=>d.place==='queen');
 s.geo.node=a.edges.find(edge=>edge.includes(gate.node)).find(n=>n!==gate.node);
 const command={type:'geo_travel',id:'stop:kennedy',mode:'walk-stop'};
 let travelling=e.applyCommand(s,command,1000,.5).state;
 assert.ok(travelling.geo.departure);
 let cancelled=act(travelling,'geo_cancel',undefined,1001);assert.equal(cancelled.geo.departure,undefined);
 travelling=finish(travelling);assert.equal(travelling.journey.boardingStop,'kennedy');
 travelling=act(travelling,'arrive',undefined,travelling.journey.startedAt+travelling.journey.seconds*1000+1);
 travelling=e.applyCommand(travelling,{type:'transit',origin:'kennedy',id:'stc',mode:'playable-bus'},999999,.5).state;
 assert.equal(travelling.transit.mode,'bus');
 assert.equal(travelling.transit.paid,false);
});
