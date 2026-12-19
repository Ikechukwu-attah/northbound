const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript');
const dest=path.resolve(__dirname,'../work/real-toronto-test');fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(dest+'/package.json','{"type":"commonjs"}');
fs.writeFileSync(dest+'/real-toronto.js',ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../lib/game/real-toronto.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const g=require(dest+'/real-toronto.js'),dir=path.resolve(__dirname,'../public/toronto'),manifest=g.validateManifest(JSON.parse(fs.readFileSync(dir+'/manifest.json')));
const areas=manifest.areas.map(summary=>g.validateRealArea(JSON.parse(zlib.gunzipSync(fs.readFileSync(dir+'/'+summary.id+'.json.gz'))),summary));
test('seven geographically anchored areas contain source-linked municipal geometry and real street names',()=>{
 assert.equal(areas.length,7);assert.equal(areas.reduce((n,a)=>n+a.buildings.length,0),1891);
 assert.equal(areas.reduce((n,a)=>n+a.roads.length,0),731);
 const downtown=areas.find(a=>a.id==='harbourfront'),cn=downtown.buildings.find(b=>b[0]===2612);assert.ok(cn);assert.ok(Math.abs(cn[2]-553.3)<.5);
 for(const a of areas){assert.match(a.source.attribution,/Open Government Licence/);for(const b of a.buildings){assert.deepEqual(g.buildingAtTriangle(a.buildings,b[5]),b);assert.deepEqual(g.buildingAtTriangle(a.buildings,b[5]+b[6]-1),b);}assert.equal(g.buildingAtTriangle(a.buildings,a.indices.length/3),null);assert.ok(g.namedRoadLabels(a.roads).length);assert.ok(g.streetCamera(a.roads,a.radius).position.every(Number.isFinite));}
 const names=areas.flatMap(a=>a.roadNames).join('|');for(const n of [/Queen St W/i,/Yonge St/i,/Danforth Ave/i,/Weston Rd/i])assert.match(names,n);
});
test('invalid assets are rejected before WebGL allocation',()=>{assert.throws(()=>g.validateManifest({version:1,areas:[{...manifest.areas[0],path:'/other'}]}));assert.throws(()=>g.validateRealArea({...areas[0],indices:[-1,0,1]},manifest.areas[0]));assert.equal(g.buildingAtTriangle(areas[0].buildings,-1),null);});
