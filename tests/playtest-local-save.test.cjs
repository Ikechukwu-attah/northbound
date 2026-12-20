const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),dir=root+'/work/local-playtest-test';
fs.mkdirSync(dir+'/lib/game',{recursive:true});fs.mkdirSync(dir+'/playtest',{recursive:true});fs.writeFileSync(dir+'/package.json','{"type":"commonjs"}');
fs.cpSync(root+'/data',dir+'/data',{recursive:true});
fs.cpSync(root+"/config",dir+"/config",{recursive:true});
const compile=(source,dest)=>fs.writeFileSync(dest,ts.transpileModule(fs.readFileSync(source,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
for(const f of fs.readdirSync(root+'/lib/game').filter(f=>f.endsWith('.ts')))compile(root+'/lib/game/'+f,dir+'/lib/game/'+f.replace('.ts','.js'));
compile(root+'/playtest/local-game.ts',dir+'/playtest/local-game.js');
const {localGameRequest}=require(dir+'/playtest/local-game.js');
class Memory {map=new Map();getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,v)}}
const post=(s,command,revision)=>localGameRequest(s,{method:'POST',body:JSON.stringify({command,revision})});
test('local single-player start, reload, commands and stale revision recovery',async()=>{
 const s=new Memory();assert.deepEqual(await localGameRequest(s).json(),{state:null,revision:0});
 const start=await post(s,{type:'start',name:'Playtest',path:'local'},0).json();assert.equal(start.revision,1);assert.equal(start.state.name,'Playtest');assert.equal(start.state.geo.area,'kensington');assert.equal(start.state.geo.originPlace,'home');
 const loaded=await localGameRequest(s).json();assert.equal(loaded.state.name,'Playtest');assert.equal(loaded.revision,1);
 const action=await post(s,{type:'geo_rest'},1).json();assert.equal(action.revision,2);assert.ok(action.state.geo);assert.equal(action.state.minutes,start.state.minutes+60);
 const stale=post(s,{type:'rest'},1);assert.equal(stale.status,409);assert.equal((await stale.json()).revision,2);
 assert.equal(post(s,{type:'start',name:'Other'},2).status,400);
 assert.equal((await localGameRequest(s).json()).state.name,'Playtest');
 const leave=await post(s,{type:'geo_leave',id:'home'},2).json();assert.equal(leave.revision,3);assert.equal(leave.state.geo,undefined);assert.equal((await localGameRequest(s).json()).state.geo,undefined);
});
test('corrupt or blocked storage is not silently erased; rejected commands do not advance save',async()=>{
 const s=new Memory();await post(s,{type:'start',name:'Test'},0).json();
 assert.equal(post(s,{type:'not-a-command'},1).status,400);
 assert.equal((await localGameRequest(s).json()).revision,1);
 const key=[...s.map.keys()][0];s.map.set(key,'broken');assert.equal(localGameRequest(s).status,503);assert.equal(s.map.get(key),'broken');
 const blocked=new Memory();blocked.setItem=()=>{throw Error('quota')};assert.equal(post(blocked,{type:'start',name:'Test'},0).status,503);
});

test('legacy browser save upgrades to mapped entry without changing location, balance or time',async()=>{
 const engine=require(dir+'/lib/game/engine.js'),s=new Memory();await post(s,{type:'start',name:'Legacy'},0).json();const key=[...s.map.keys()][0],old=engine.newGame({type:'start',name:'Legacy',path:'local'});s.map.set(key,JSON.stringify({state:old,revision:4}));const migrated=await localGameRequest(s).json();assert.equal(migrated.revision,5);assert.equal(migrated.state.geo.area,'kensington');assert.equal(migrated.state.minutes,old.minutes);assert.equal(migrated.state.cash,old.cash);assert.deepEqual(migrated.state.position,old.position);assert.equal((await localGameRequest(s).json()).revision,5);
});
test('metric streetcar poses follow inferred named rail corridors with safe full-size length',()=>{
 const mt=require(dir+'/lib/game/mapped-transit.js');
 const zlib=require('node:zlib');const files=fs.readdirSync(root+'/public/toronto').filter(n=>n.startsWith('queen-cafe.json.gz'));
 const area=JSON.parse(zlib.gunzipSync(Buffer.concat(files.map(n=>fs.readFileSync(root+'/public/toronto/'+n)))));
 const rails=mt.inferredRailSegments(area),poses=mt.mappedStreetcars(area);assert.ok(rails.length>0);assert.ok(poses.some(p=>p.route==='501'));assert.equal(mt.FLEXITY_LENGTH,30.186);assert.equal(mt.TTC_GAUGE,1.495);
 for(const p of poses){assert.equal(p.scale,1);assert.ok(rails.some(r=>r.length>=mt.FLEXITY_LENGTH+18&&Math.hypot(...mt.pointOnRail(r,r.length/2,mt.TRACK_OFFSET).map((v,i)=>v-[p.x,p.z][i]))<1e-5));}
 for(let i=0;i<poses.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot(poses[i].x-poses[j].x,poses[i].z-poses[j].z)>mt.FLEXITY_LENGTH);
});
