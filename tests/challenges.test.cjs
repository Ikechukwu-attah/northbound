const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const {DatabaseSync}=require('node:sqlite');
const dest=path.resolve(__dirname,'../work/challenge-test');
fs.mkdirSync(dest,{recursive:true});
fs.writeFileSync(dest+'/package.json','{"type":"commonjs"}');
for(const f of fs.readdirSync(path.resolve(__dirname,'../lib/game')).filter(f=>f.endsWith('.ts')))
 fs.writeFileSync(dest+'/'+f.replace('.ts','.js'),ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../lib/game',f),'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const ch=require(dest+'/challenges.js'),engine=require(dest+'/engine.js'),world=require(dest+'/world.js'),life=require(dest+'/life.js');
const now=1900000000000;
const start=(id='city-pass-v1',mode='standard',save=ch.emptyChallengeSave(),extra={})=>ch.challengeCommand(save,{type:'challenge_start',id,mode,name:'Test player',...extra},now).save;
const act=(save,c,t=now)=>ch.challengeCommand(save,c,t).save;
const view=save=>ch.challengeView(save);
const reload=save=>JSON.parse(JSON.stringify(save));
const record=(s,id=s.run.scenarioId,mode=s.run.difficulty)=>s.records[ch.recordKey(id,mode)];
const ready=s=>{for(const k of Object.keys(s.run.game.needs))s.run.game.needs[k]=90;return s;};
// Test-only fixture: all city goals met except the savings deposit, so the last
// action must pass through real banking and grading rules.
function nearWin(){
 const s=start();const g=s.run.game;g.visited=['toronto','northyork','scarborough','york'];g.tripCount=3;g.community.stamps=['toronto:stretch','north-york:stretch','york:stretch'];
 return s;
}
test('catalog has distinct, fixed scenarios and shorter expert deadlines, no imported money or path',()=>{
 for(const scenario of ch.SCENARIOS){
  const s=start(scenario.id,'standard',ch.emptyChallengeSave(),{path:'student',cash:99999999,game:{cash:999999}});
  assert.equal(s.run.game.cash,scenario.cash);assert.equal(s.run.game.life.path,scenario.path);
  assert.equal(s.run.deadline-s.run.startedMinute,scenario.days.standard*1440);
  const expert=start(scenario.id,'expert');assert.equal(expert.run.game.cash,scenario.cash);
  assert.ok(expert.run.deadline<s.run.deadline);
  assert.equal(record(s).attempts,1);assert.equal(record(s).wins,0);assert.equal(view(s).status,'active');
 }
});
test('premium placeholders, invalid difficulty and empty character name are rejected',()=>{
 assert.throws(()=>start('fourteen-nights-v1'),/available free/);
 assert.throws(()=>start('city-pass-v1','paid'),/Standard or Expert/);
 assert.throws(()=>start('city-pass-v1','standard',ch.emptyChallengeSave(),{name:'  '}),/name/);
});
test('active run cannot be overwritten; abandon and replay retain isolated records',()=>{
 let s=start();assert.throws(()=>start('first-lease-v1','standard',s),/Finish or abandon/);
 s=act(s,{type:'challenge_abandon'});assert.equal(view(s).status,'abandoned');assert.equal(ch.challengeResponse(s,2).state,null);
 assert.throws(()=>act(s,{type:'wait',id:'60'}),/Start a new challenge/);
 s=start('city-pass-v1','standard',s);assert.equal(record(s).attempts,2);assert.equal(record(s).wins,0);
 s=act(s,{type:'challenge_abandon'});s=start('city-pass-v1','expert',s);
 assert.equal(record(s).attempts,1);assert.equal(record(s,'city-pass-v1','standard').attempts,2);
});
test('all conditions use actual game state; real phone deposit completes challenge and freezes result',()=>{
 const before=nearWin();const s=act(before,{type:'bank',origin:'phone',id:'deposit',amount:30000});
 assert.equal(view(s).status,'won');assert.equal(view(s).medal,'Gold');
 assert.equal(s.run.game.cash,35000);assert.equal(s.run.game.life.bank.savings,30000);
 assert.equal(record(s).wins,1);assert.equal(record(s).bestMinutes,0);
 assert.equal(ch.challengeResponse(s,2).state,null);
 assert.equal(before.run.game.life.bank.savings,0);assert.equal(view(before).status,'active');
 assert.throws(()=>act(s,{type:'bank',origin:'phone',id:'withdraw',amount:30000}),/Start a new challenge/);
 assert.equal(record(s).wins,1);
});
test('borrowed savings do not satisfy debt-free and available cash requirements',()=>{
 let s=nearWin();s.run.game.cash=35000;s.run.game.life.bank.loan=100000;
 s=act(s,{type:'bank',origin:'phone',id:'deposit',amount:30000});
 assert.equal(view(s).status,'active');assert.equal(view(s).objectives.find(g=>g.metric==='debtFree').complete,false);
 assert.equal(view(s).objectives.find(g=>g.metric==='spendable').complete,false);
});
test('emergency placement without a signed lease cannot meet the housing goal',()=>{
 const s=start('first-lease-v1');s.run.game.life.housing.type='room';s.run.game.life.housing.temporaryUntil=0;
 assert.equal(view(s).objectives.find(g=>g.metric==='lease').complete,false);
 s.run.game.life.housing.place='listing-room';
 assert.equal(view(s).objectives.find(g=>g.metric==='lease').complete,true);
});
test('skills, payroll and shift goals require the persisted game values',()=>{
 const s=start('career-pivot-v1');
 assert.equal(view(s).objectives.find(g=>g.metric==='skill').complete,false);
 s.run.game.skill=2;s.run.game.job='gallery';s.run.game.shifts=3;s.run.game.life.paystubs=[{date:'2026-10-29',gross:10000,hours:4,cpp:0,ei:0,tax:0,net:10000}];
 assert.equal(view(s).objectives.filter(g=>g.complete).length,5);
 const finished=act(s,{type:'appearance',appearance:{color:'#ce7551'}});
 assert.equal(view(finished).status,'won');
});
test('exact-deadline completion succeeds; overrun loses even when final objectives are met',()=>{
 let s=nearWin();s.run.game.minutes=s.run.deadline;
 s=act(s,{type:'bank',origin:'phone',id:'deposit',amount:30000});
 assert.equal(view(s).status,'won');assert.equal(view(s).score,60);
 const late=nearWin();late.run.game.minutes=late.run.deadline+1;
 const result=act(late,{type:'bank',origin:'phone',id:'deposit',amount:30000});
 assert.equal(view(result).status,'expired');assert.equal(record(result).wins,0);assert.equal(view(result).medal,null);
});
test('elapsed game time, not browser time, controls deadline; expired run cannot resume',()=>{
 const s=start();assert.equal(view(reload(s)).remainingMinutes,2*1440);
 s.run.game.minutes=s.run.deadline-10;
 const expired=act(s,{type:'wait',id:'30'},now+15*86400000);
 assert.equal(view(expired).status,'expired');assert.equal(view(expired).remainingMinutes,0);
 assert.equal(ch.challengeResponse(expired,2).state,null);
 assert.throws(()=>act(expired,{type:'wait',id:'30'}),/Start a new challenge/);
});
test('bank transfer preserves total wealth and best record is monotonic across replays',()=>{
 let s=nearWin();s.run.game.minutes+=12*60;s=act(s,{type:'bank',origin:'phone',id:'deposit',amount:30000});
 const first=record(s).bestScore;
 let next=start('city-pass-v1','standard',reload(s));next.run.game.visited=s.run.game.visited;next.run.game.tripCount=3;next.run.game.community.stamps=s.run.game.community.stamps;
 next.run.game.minutes+=36*60;next=act(next,{type:'bank',origin:'phone',id:'deposit',amount:30000});
 assert.equal(record(next).wins,2);assert.equal(record(next).bestScore,first);assert.equal(record(next).bestMinutes,12*60);
});
test('career application randomness is repeatable after reload and failed commands cannot consume it',()=>{
 const s=start('career-pivot-v1');s.run.game.life.resume=true;s.run.game.life.tailored=['warehouse'];
 const cmd={type:'apply',id:'warehouse'};
 assert.throws(()=>act(s,{type:'apply',id:'not-a-role'}),/Choose a job/);
 const a=act(s,cmd),b=act(reload(s),cmd);
 assert.equal(a.run.game.life.applications[0].quality,b.run.game.life.applications[0].quality);
 assert.equal(a.run.randomStep,1);assert.equal(s.run.randomStep,0);
});
test('server-owned route and transit actions update objectives; invalid command state never commits',()=>{
 let s=start();const from=s.run.game.location;
 const stop=require(dest+'/transit.js').nearestStop(s.run.game.position);
 if(world.distance(s.run.game.position,stop.point)>3){
  s=act(s,{type:'walk',id:'stop:'+stop.id});assert.throws(()=>act(s,{type:'arrive'},now),/still on your way/);
  const j=s.run.game.journey;s=act(s,{type:'arrive'},now+j.seconds*1000+1);
 }
 const other=require(dest+'/transit.js').STOPS.find(p=>p.id!==stop.id);
 s=ready(s);s=act(s,{type:'transit',id:other.id});assert.equal(s.run.game.tripCount,1);
 const persisted=reload(s);assert.equal(view(persisted).objectives.find(g=>g.metric==='trips').value,1);
 assert.throws(()=>act(s,{type:'bank',id:'deposit',amount:Infinity}),/valid amount/);
 assert.throws(()=>act(s,{type:'walk',point:[Infinity,0]}),/Invalid destination/);
 assert.notEqual(from,'');assert.equal(s.run.game.life.bank.savings,0);
});
test('migration is additive; separate row and revision guard leave city and other players intact',()=>{
 const db=new DatabaseSync(':memory:');
 for(const f of fs.readdirSync(path.resolve(__dirname,'../drizzle')).filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync(path.resolve(__dirname,'../drizzle',f),'utf8'));
 const main=engine.newGame({type:'start',name:'Main',path:'student'});
 db.prepare('INSERT INTO games VALUES(?,?,?,?)').run('alice',JSON.stringify(main),7,'now');
 const first=start();db.prepare('INSERT INTO challenge_saves VALUES(?,?,?,?)').run('alice',JSON.stringify(first),1,'now');
 const second=start('first-lease-v1');db.prepare('INSERT INTO challenge_saves VALUES(?,?,?,?)').run('bob',JSON.stringify(second),1,'now');
 const won=act(nearWin(),{type:'bank',origin:'phone',id:'deposit',amount:30000});
 const update=db.prepare('UPDATE challenge_saves SET state=?, revision=revision+1 WHERE user_id=? AND revision=?');
 assert.equal(Number(update.run(JSON.stringify(won),'alice',1).changes),1);
 assert.equal(Number(update.run(JSON.stringify(first),'alice',1).changes),0);
 assert.deepEqual(JSON.parse(db.prepare('SELECT state FROM games WHERE user_id=?').get('alice').state),main);
 assert.equal(db.prepare('SELECT revision FROM games WHERE user_id=?').get('alice').revision,7);
 assert.equal(db.prepare('SELECT revision FROM challenge_saves WHERE user_id=?').get('bob').revision,1);
 db.close();
});
test('a complete expert city run is achievable using only real commands from a fresh save',()=>{
 let s=start('city-pass-v1','expert');let clock=now;
 const transit=require(dest+'/transit.js');
 function action(c){s=act(reload(s),c,clock);}
 function arrive(){clock+=s.run.game.journey.seconds*1000+1;action({type:'arrive'});}
 function walk(id){action({type:'walk',id});arrive();}
 function ride(id){const stop=transit.nearestStop(s.run.game.position);if(world.distance(s.run.game.position,stop.point)>3)walk('stop:'+stop.id);action({type:'transit',id});arrive();}
 action({type:'district_activity',id:'toronto:stretch'});
 ride('stclairwest');walk('humbertrail');action({type:'district_activity',id:'york:stretch'});
 ride('nyc');walk('mel');action({type:'district_activity',id:'north-york:stretch'});
 ride('kipling');action({type:'bank',origin:'phone',id:'deposit',amount:30000});
 assert.equal(s.run.status,'won');assert.ok(s.run.game.minutes-s.run.startedMinute<1440);
 assert.equal(view(s).objectives.every(g=>g.complete),true);
 assert.equal(record(s).wins,1);
});
