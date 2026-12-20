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
 const start=await post(s,{type:'start',name:'Playtest',path:'local'},0).json();assert.equal(start.revision,1);assert.equal(start.state.name,'Playtest');
 const loaded=await localGameRequest(s).json();assert.equal(loaded.state.name,'Playtest');assert.equal(loaded.revision,1);
 const action=await post(s,{type:'rest'},1).json();assert.equal(action.revision,2);assert.ok(action.state.journey);
 const stale=post(s,{type:'rest'},1);assert.equal(stale.status,409);assert.equal((await stale.json()).revision,2);
 assert.equal(post(s,{type:'start',name:'Other'},2).status,400);
 assert.equal((await localGameRequest(s).json()).state.name,'Playtest');
});
test('corrupt or blocked storage is not silently erased; rejected commands do not advance save',async()=>{
 const s=new Memory();await post(s,{type:'start',name:'Test'},0).json();
 assert.equal(post(s,{type:'not-a-command'},1).status,400);
 assert.equal((await localGameRequest(s).json()).revision,1);
 const key=[...s.map.keys()][0];s.map.set(key,'broken');assert.equal(localGameRequest(s).status,503);assert.equal(s.map.get(key),'broken');
 const blocked=new Memory();blocked.setItem=()=>{throw Error('quota')};assert.equal(post(blocked,{type:'start',name:'Test'},0).status,503);
});
