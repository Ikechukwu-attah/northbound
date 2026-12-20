// Generate illustrative, not surveyed, furniture from the existing Toronto
// centreline meshes. Exclude all saved entrances, walk edges and building bounds.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync(root+'/lib/game/real-toronto.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
const {streetSignPositions}=m.exports;
const manifest=require('../public/toronto/manifest.json'),nav=require('../data/toronto/geographic-navigation.json'),collision=require('../data/toronto/geographic-collision.json'),result={};
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const segdist=(p,a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z)};
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const round=p=>p.map(n=>Math.round(n*100)/100);
for(const summary of manifest.areas){
 const area=JSON.parse(zlib.gunzipSync(Buffer.concat((summary.parts||[summary.path]).map(p=>fs.readFileSync(root+'/public'+p)))));
 const graph=nav.areas.find(a=>a.id===area.id),edges=graph.edges.map(([i,j])=>[graph.nodes[i],graph.nodes[j]]),boxes=collision[area.id].boxes;
 const segs=area.roads.filter(r=>r.name&&r.code>=201200&&r.code<=201500).flatMap(r=>r.points.slice(1).flatMap((b,i)=>{const a=r.points[i],len=d(a,b);return len>1?[{r,a,b,len,dir:sub(b,a).map(n=>n/len)}]:[]}));
 const signs=[],lamps=[],signals=[],poles=[];
 const valid=(p,r)=>Math.max(...p.map(Math.abs))<area.radius-2&&!boxes.some(b=>p[0]>b[0]-r-.45&&p[0]<b[2]+r+.45&&p[1]>b[1]-r-.45&&p[1]<b[3]+r+.45)&&!edges.some(([a,b])=>segdist(p,a,b)<(r+.21)*Math.SQRT2+.05)&&!graph.nodes.some(n=>d(p,n)<(r+.21)*Math.SQRT2+.05)&&!segs.some(s=>segdist(p,s.a,s.b)<s.r.width/2+r+.13)&&!poles.some(o=>d(p,o.point)<1.1);
 const add=(p,r)=>{p=round(p);if(!valid(p,r))return false;poles.push({point:p,radius:r});return true};
 // Source intersections, prefer arterial/collector streets, never freeway ramps.
 const junctions=[];
 for(let i=0;i<segs.length;i++)for(let j=i+1;j<segs.length;j++){
  const a=segs[i],b=segs[j];if(a.r.name===b.r.name||Math.min(a.r.code,b.r.code)>201400||Math.max(a.r.code,b.r.code)>201500)continue;
  const den=cross(a.dir,b.dir);if(Math.abs(den)<.55)continue;
  const v=sub(b.a,a.a),t=cross(v,b.dir)/den,u=cross(v,a.dir)/den;
  if(t<-.65||t>a.len+.65||u<-.65||u>b.len+.65)continue;
  const centre=round([a.a[0]+t*a.dir[0],a.a[1]+t*a.dir[1]]);
  if(Math.max(...centre.map(Math.abs))>area.radius-16||junctions.some(k=>d(k.centre,centre)<9))continue;
  junctions.push({centre,roads:[a.r.name,b.r.name],widths:[a.r.width,b.r.width]});
 }
 junctions.sort((a,b)=>d(a.centre,[0,0])-d(b.centre,[0,0]));
 for(const j of junctions){
  const heads=[];
  for(let group=0;group<2;group++){
   const arms=[];
   for(const s of segs.filter(s=>s.r.name===j.roads[group]&&segdist(j.centre,s.a,s.b)<1.25))for(const p of [s.a,s.b]){
    const len=d(p,j.centre);if(len<7)continue;const dir=sub(p,j.centre).map(n=>n/len);if(!arms.some(a=>a[0]*dir[0]+a[1]*dir[1]>.85))arms.push(dir);
   }
   for(const [dx,dz] of arms){
    // Outward approach direction. Place the pole on its near-side right curb,
    // and face the circular signal lenses toward arriving drivers.
    let placed=false;
    for(const along of [j.widths[1-group]/2+2.5,j.widths[1-group]/2+4,j.widths[1-group]/2+6,j.widths[1-group]/2+9,j.widths[1-group]/2+12]){if(placed)break;for(const offset of [.45,.8,1.2,1.48,.32,1.75,2,2.4,-.45,-.8,-1.2,-1.48,-.32,-1.75,-2,-2.4]){if(placed)break;
     const side=Math.sign(offset)*(j.widths[group]/2+Math.abs(offset)),p=round([j.centre[0]+dx*along-dz*side,j.centre[1]+dz*along+dx*side]);
     if(add(p,.15)){heads.push({point:p,yaw:Math.atan2(dx,dz),group});placed=true;}
    }}
   }
  }
  // Only install complete two-phase junctions. Roll back unusable partial placements.
  if(!heads.some(h=>h.group===0)||!heads.some(h=>h.group===1)){poles.splice(poles.length-heads.length,heads.length);continue;}
  signals.push({...j,heads,offset:signals.length*7%48});
  if(signals.length>=24)break;
 }
 for(const s of streetSignPositions(area)){
  // Keep the official nameplate geometry, but move a post off a saved route.
  const delta=sub(s.point,s.centre),len=d(s.point,s.centre),dir=delta.map(n=>n/len);
  for(const off of [0,-.35,.35,-.55,.48]){
   const p=round([s.point[0]+dir[0]*off,s.point[1]+dir[1]*off]);
   if(add(p,.048)){signs.push({...s,point:p});break;}
  }
 }
 for(const s of segs){
  if(s.len<18)continue;const [dx,dz]=s.dir;
  for(let along=10;along<s.len-6;along+=32)for(const side of [-1,1]){
   for(const extra of [.65,1.05,1.42,.40]){
    const off=s.r.width/2+extra,p=round([s.a[0]+dx*along+side*dz*off,s.a[1]+dz*along-side*dx*off]);
    if(lamps.some(l=>d(l.point,p)<23))break;
    if(add(p,.13)){lamps.push({point:p,yaw:Math.atan2(side*dx,-side*dz)});break;}
   }
  }if(lamps.length>=180)break;
 }
 result[area.id]={signs,lamps,signals};
 console.log(area.id,'signals',signals.length,'heads',signals.reduce((n,s)=>n+s.heads.length,0),'signs',signs.length,'lamps',lamps.length);
}
fs.writeFileSync(root+'/data/toronto/street-furniture.json',JSON.stringify(result)+'\n');
