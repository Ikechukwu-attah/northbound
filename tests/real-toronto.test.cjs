const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript');
const dest=path.resolve(__dirname,'../work/real-toronto-test');fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(dest+'/package.json','{"type":"commonjs"}');
fs.writeFileSync(dest+'/real-toronto.js',ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../lib/game/real-toronto.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);
const g=require(dest+'/real-toronto.js'),dir=path.resolve(__dirname,'../public/toronto'),manifest=g.validateManifest(JSON.parse(fs.readFileSync(dir+'/manifest.json')));
const bytesFor=summary=>Buffer.concat((summary.parts||[summary.path]).map(p=>fs.readFileSync(path.join(dir,path.basename(p)))));
const areas=manifest.areas.map(summary=>g.validateRealArea(JSON.parse(zlib.gunzipSync(bytesFor(summary))),summary));
test('ten geographically anchored areas contain source-linked municipal geometry and real street names',()=>{
 assert.equal(areas.length,10);assert.equal(areas.reduce((n,a)=>n+a.buildings.length,0),2492);
 assert.equal(areas.reduce((n,a)=>n+a.roads.length,0),1067);
 const downtown=areas.find(a=>a.id==='harbourfront'),cn=downtown.buildings.find(b=>b[0]===2612);assert.ok(cn);assert.ok(Math.abs(cn[2]-553.3)<.5);
 for(const a of areas){assert.match(a.source.attribution,/Open Government Licence/);for(const b of a.buildings){assert.deepEqual(g.buildingAtTriangle(a.buildings,b[5]),b);assert.deepEqual(g.buildingAtTriangle(a.buildings,b[5]+b[6]-1),b);}assert.equal(g.buildingAtTriangle(a.buildings,a.indices.length/3),null);assert.ok(g.namedRoadLabels(a.roads).length);assert.ok(g.streetCamera(a.roads,a.radius).position.every(Number.isFinite));}
 const names=areas.flatMap(a=>a.roadNames).join('|');for(const n of [/Queen St W/i,/Yonge St/i,/Danforth Ave/i,/Weston Rd/i])assert.match(names,n);
});
test('invalid assets are rejected before WebGL allocation',()=>{assert.throws(()=>g.validateManifest({version:1,areas:[{...manifest.areas[0],path:'/other'}]}));assert.throws(()=>g.validateRealArea({...areas[0],indices:[-1,0,1]},manifest.areas[0]));assert.equal(g.buildingAtTriangle(areas[0].buildings,-1),null);});

test('dense areas use bounded sequential asset parts and actually load via native gzip',async()=>{
 const a=manifest.areas.find(a=>a.id==='harbourfront');assert.ok(a.parts.length>1);assert.ok(a.triangles>300000);
 for(const p of a.parts)assert.ok(fs.statSync(path.join(dir,path.basename(p))).size<=750*1024);
 assert.throws(()=>g.validateManifest({version:1,areas:[{...a,parts:[a.parts[1],a.parts[0]]}]}));
 const saved=global.fetch;try{global.fetch=async p=>new Response(fs.readFileSync(path.join(dir,path.basename(p))));const loaded=await g.loadRealArea(a);assert.equal(loaded.buildings.length,76);assert.equal(loaded.indices.length,a.triangles*3);}finally{global.fetch=saved;}
});
test('Blender furnishing batch contains distinct white office surfaces and unchanged home furniture',()=>{
 const glb=zlib.gunzipSync(fs.readFileSync(dir+'/furnishings.glb.gz'));
 assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(4),2);
 const gltf=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString().trim());
 const nodes=gltf.nodes;
 for(const name of ['desk','table','chair','wardrobe','counter','plant'])assert.ok(nodes.find(n=>n.name==='furn-office-'+name),name);
 for(const name of ['bed','desk','table','sofa'])assert.ok(nodes.find(n=>n.name==='furn-'+name));
 const mats=name=>{const root=nodes.find(n=>n.name==='furn-'+name);const ids=new Set();const visit=n=>{if(n.mesh!==undefined)for(const p of gltf.meshes[n.mesh].primitives)ids.add(gltf.materials[p.material].name);for(const c of n.children||[])visit(nodes[c])};visit(root);return ids;};
 assert.ok(mats('office-table').has('Office matte white laminate'));assert.ok(mats('office-desk').has('Office matte white laminate'));assert.ok(!mats('office-desk').has('Natural oak'));assert.ok(mats('desk').has('Natural oak'));
});

test('physical street-name signs occupy sidewalk bands on their own named municipal roads, not building masses',()=>{
 for(const a of areas){const signs=g.streetSignPositions(a);assert.ok(signs.length>2,a.id+' street signs');assert.ok(signs.length<=90);
  const boxes=require('../data/toronto/geographic-collision.json')[a.id].boxes;
  for(const s of signs){const r=a.roads.find(r=>r.id===s.roadId);assert.ok(r&&r.name===s.name);assert.ok(Math.abs(Math.hypot(s.point[0]-s.centre[0],s.point[1]-s.centre[1])-(r.width/2+1))<.001);
   assert.ok(!boxes.some(b=>s.point[0]>b[0]&&s.point[0]<b[2]&&s.point[1]>b[1]&&s.point[1]<b[3]),a.id+' '+s.name);
  }
 }
});
