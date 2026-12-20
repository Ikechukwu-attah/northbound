const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),dir=root+'/work/mapped-traffic-test';fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/package.json','{"type":"commonjs"}');
for(const f of ['mapped-traffic','mapped-transit'])fs.writeFileSync(dir+'/'+f+'.js',ts.transpileModule(fs.readFileSync(root+'/lib/game/'+f+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const {mappedTraffic,movingTrafficPose,trafficPaths}=require(dir+'/mapped-traffic.js');
const {TRACK_OFFSET,FLEXITY_LENGTH}=require(dir+'/mapped-transit.js');
const sources=JSON.parse(fs.readFileSync(root+'/public/toronto/manifest.json','utf8')).areas;
function area(summary){const files=fs.readdirSync(root+'/public/toronto').filter(n=>n===summary.id+'.json.gz'||n.startsWith(summary.id+'.json.gz.part')).sort();return JSON.parse(zlib.gunzipSync(Buffer.concat(files.map(f=>fs.readFileSync(root+'/public/toronto/'+f)))));}
function pointSegment(p,a,b){const x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z),t=Math.max(0,Math.min(l,((p.x-a[0])*x+(p.z-a[1])*z)/l));return Math.hypot(p.x-a[0]-x/l*t,p.z-a[1]-z/l*t)}
test('all mapped areas generate moving full-scale cars on source roads',()=>{
 for(const summary of sources){
  const data=area(summary),routes=trafficPaths(data),fleet=mappedTraffic(data);
  assert.ok(fleet.some(v=>v.kind==='car'),summary.id+' has road traffic');
  assert.ok(routes.length>0);
  for(const v of fleet){
   assert.ok(v.path.length>v.length+2);
   const before=movingTrafficPose(v,0),after=movingTrafficPose(v,1);
   assert.equal(before.scale,1);assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>0.1,summary.id+' '+v.id+' moves');
   for(let t=0;t<100;t+=1.3){
    const p=movingTrafficPose(v,t);assert.ok([p.x,p.z,p.yaw].every(Number.isFinite));if(!p.visible)continue;
    const d=Math.min(...v.path.points.slice(1).map((b,i)=>pointSegment(p,v.path.points[i],b)));
    assert.ok(d<=v.offset+.05,summary.id+' stays in its lane');
   }
  }
 }
});
test('Queen streetcars move along source-inferred track with metric size and matching route',()=>{
 const data=area(sources.find(a=>a.id==='queen-cafe')),fleet=mappedTraffic(data);
 const trams=fleet.filter(v=>v.kind==='streetcar');assert.ok(trams.some(v=>v.route==='501'));
 for(const v of trams){assert.equal(v.length,FLEXITY_LENGTH);assert.equal(v.offset,TRACK_OFFSET);assert.ok(v.speed>0);assert.equal(movingTrafficPose(v,1).route,v.route);}
});
test('parallel car traffic has headway and does not drive on the inferred rails',()=>{
 const fleet=mappedTraffic(area(sources.find(a=>a.id==='queen-cafe')));
 for(const v of fleet.filter(v=>v.kind==='car')){
  if(/queen st|spadina ave/i.test(v.path.name))assert.ok(v.offset-TRACK_OFFSET>2.5);
  for(const w of fleet.filter(w=>w.id!==v.id&&w.kind==='car'&&w.path===v.path&&w.direction===v.direction)){
   assert.equal(v.speed,w.speed);for(let t=0;t<90;t+=.7){const p=movingTrafficPose(v,t),q=movingTrafficPose(w,t);if(p.visible&&q.visible)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>10);}
  }
 }
});
test('mapped meshes cannot display below slab, and traffic updates while the player stands still',()=>{
 const view=fs.readFileSync(root+'/components/game/RealTorontoView.tsx','utf8'),details=fs.readFileSync(root+'/components/game/TorontoStreetDetails.tsx','utf8');
 assert.match(view,/positions\[offset\+1\]=Math\.max\(\.01,points\[vertex\+1\]\*area\.unit\)/);
 assert.match(view,/Math\.max\(9000,area\.radius\*8\)/);
 assert.match(view,/frameloop="always"/);
 assert.match(details,/useFrame\(\(_,delta\)=>\{elapsed\.current\+=/);
});
