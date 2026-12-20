/** Accurate Toronto model assets are intentionally separate from the compressed
 * gameplay grid. Never interpret existing save coordinates as local GIS metres. */
export type GeoPoint=[number,number];
export type AreaSummary={id:string;name:string;district:string;anchor:GeoPoint;radius:number;buildings:number;triangles:number;roads:number;path:string;sourceDate:string;parts?:string[]};
export type RealRoad={id:string;name:string;code:number;width:number;points:GeoPoint[]};
export type RealBuilding=[id:number,height:number,sourceHeight:number|null,x:number,z:number,firstTriangle:number,triangleCount:number];
export type RealArea={
 version:1;id:string;name:string;district:string;anchor:GeoPoint;radius:number;unit:number;
 vertices:number[];indices:number[];buildings:RealBuilding[];roads:RealRoad[];roadNames:string[];
 source:{buildings:string;resource:string;roads:string;licence:string;attribution:string;buildingDate:string;streetsRetrieved:string;tiles:string[];crs:string};
 sourceParts:number;geometryPipeline:string;
};
export type RealManifest={version:1;areas:AreaSummary[]};
const isFinitePoint=(p:unknown):p is GeoPoint=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const int=(v:unknown):v is number=>Number.isInteger(v);
export function validateManifest(value:unknown):RealManifest {
 const m=value as RealManifest;
 if(!m||m.version!==1||!Array.isArray(m.areas)||!m.areas.length||m.areas.length>30)throw new Error('Invalid Toronto area index');
 const ids=new Set<string>();
 for(const a of m.areas){if(!a||!/^[-a-z]+$/.test(a.id)||ids.has(a.id)||a.path!==`/toronto/${a.id}.json.gz`||!isFinitePoint(a.anchor)||!Number.isFinite(a.radius)||a.radius<50||a.radius>1500||!int(a.buildings)||a.buildings<1||!int(a.triangles)||a.triangles<1||!int(a.roads)||a.roads<1||typeof a.name!=='string'||typeof a.district!=='string')throw new Error('Invalid Toronto area summary');if(a.parts!==undefined&&(!Array.isArray(a.parts)||a.parts.length<2||a.parts.length>8||a.parts.some((p,i)=>p!==a.path+'.part'+String(i).padStart(2,'0'))))throw new Error('Invalid Toronto mesh chunks');ids.add(a.id);}
 return m;
}
export function validateRealArea(value:unknown,summary:AreaSummary):RealArea{
 const a=value as RealArea;
 if(!a||a.version!==1||a.id!==summary.id||a.radius!==summary.radius||!isFinitePoint(a.anchor)||a.anchor.some((v,i)=>v!==summary.anchor[i])||a.unit!==.05||!Array.isArray(a.vertices)||a.vertices.length%3||a.vertices.length>1_800_000||!a.vertices.every(v=>int(v)&&Math.abs(v)<60_000)||!Array.isArray(a.indices)||a.indices.length%3||a.indices.length>1_800_000||!a.indices.every(i=>int(i)&&i>=0&&i<a.vertices.length/3)||!Array.isArray(a.buildings)||!Array.isArray(a.roads)||a.indices.length/3!==summary.triangles||a.buildings.length!==summary.buildings||a.roads.length!==summary.roads||!a.source?.attribution||!Array.isArray(a.roadNames))throw new Error('Invalid Toronto building mesh');
 let start=0;const ids=new Set<number>();
 for(const b of a.buildings){if(!Array.isArray(b)||b.length!==7||!int(b[0])||ids.has(b[0])||!Number.isFinite(b[1])||b[1]<=0||b[1]>700||!(b[2]===null||Number.isFinite(b[2]))||!Number.isFinite(b[3])||!Number.isFinite(b[4])||Math.abs(b[3])>a.radius||Math.abs(b[4])>a.radius||b[5]!==start||!int(b[6])||b[6]<=0)throw new Error('Invalid Toronto building provenance');ids.add(b[0]);start+=b[6];}
 if(start!==a.indices.length/3)throw new Error('Incomplete Toronto building provenance');
 for(const r of a.roads)if(!r||typeof r.id!=='string'||typeof r.name!=='string'||!int(r.code)||!Number.isFinite(r.width)||r.width<=0||r.width>50||!Array.isArray(r.points)||r.points.length<2||!r.points.every(p=>isFinitePoint(p)&&p.every(v=>Math.abs(v)<=a.radius+.02)))throw new Error('Invalid Toronto road polyline');
 return a;
}
/** Triangle ranges are source-ID sorted, contiguous and survive the mesh conversion.
 * The renderer can locate source building records without a separate mesh per building. */
export function buildingAtTriangle(buildings:RealBuilding[],face:number):RealBuilding|null{
 if(!Number.isInteger(face)||face<0)return null;
 let low=0,high=buildings.length-1;
 while(low<=high){const mid=(low+high)>>1,b=buildings[mid];if(face<b[5])high=mid-1;else if(face>=b[5]+b[6])low=mid+1;else return b;}
 return null;
}
export async function loadRealArea(summary:AreaSummary,signal?:AbortSignal):Promise<RealArea>{
 const buffers=await Promise.all((summary.parts||[summary.path]).map(async path=>{const res=await fetch(path,{signal});if(!res.ok)throw new Error('This Toronto area could not be loaded.');return res.arrayBuffer()}));
 const total=buffers.reduce((n,b)=>n+b.byteLength,0);if(total>8*1024*1024)throw new Error('Toronto area exceeds the compressed mesh budget.');
 const bytes=new Uint8Array(total);let offset=0;for(const buffer of buffers){bytes.set(new Uint8Array(buffer),offset);offset+=buffer.byteLength;}const prefix=bytes.subarray(0,2);
 let raw:string;
 // Some hosts may transparently decompress static gzip content.
 if(prefix[0]===0x1f&&prefix[1]===0x8b){
  if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot open the compressed 3D city. Use a current browser.');
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  raw=await new Response(stream).text();
 }else raw=new TextDecoder().decode(bytes);
 return validateRealArea(JSON.parse(raw),summary);
}
export function namedRoadLabels(roads:RealRoad[],max=11){
 const lengths=new Map<string,{name:string;point:GeoPoint;length:number;segment:number;code:number}>();
 for(const r of roads){
  if(!r.name||r.code<201200||r.code>201500)continue;
  for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);const p:GeoPoint=[(a[0]+b[0])/2,(a[1]+b[1])/2];const old=lengths.get(r.name);
   if(old){old.length+=d;if(d>old.segment){old.segment=d;old.point=p;}}
   else lengths.set(r.name,{name:r.name,point:p,length:d,segment:d,code:r.code});
  }
 }
 return [...lengths.values()].sort((a,b)=>a.code-b.code||b.length-a.length).slice(0,max);
}
export type StreetSign={name:string;point:GeoPoint;centre:GeoPoint;yaw:number;width:number;roadId:string};
/** Place physical nameplates in the estimated sidewalk band. Never project
 * names through buildings, inside a building footprint, or into cross traffic.
 * The name and road centreline are official; pole locations are inferred. */
export function streetSignPositions(area:RealArea,max=90):StreetSign[]{
 const bounds=area.buildings.map(b=>{let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(let k=b[5]*3;k<(b[5]+b[6])*3;k++){const v=area.indices[k]*3,x=area.vertices[v]*area.unit,z=area.vertices[v+2]*area.unit;x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z)}return [x0,z0,x1,z1]});
 const segs=area.roads.filter(r=>r.code>=201200&&r.code<=201500&&r.name).flatMap(r=>r.points.slice(1).map((b,i)=>({r,a:r.points[i],b})));
 const dist=(p:GeoPoint,a:GeoPoint,b:GeoPoint)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)};
 const available:StreetSign[]=[];
 for(const s of segs){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz);if(len<8)continue;
  // Aim near each junction, and at intervals on longer segments.
  const alongs=[Math.min(7,len*.3),len-Math.min(7,len*.3),...Array.from({length:Math.max(0,Math.floor(len/42)-1)},(_,i)=>(i+1)*42)];
  for(const along of alongs)for(const side of [-1,1]){
   const centre:GeoPoint=[s.a[0]+dx*along/len,s.a[1]+dz*along/len],width=Math.max(1.2,Math.min(2.35,s.r.name.length*.105+.35)),off=s.r.width/2+1.0;
   const point:GeoPoint=[centre[0]+side*dz/len*off,centre[1]-side*dx/len*off];
   const margin=.7+width/2;if(Math.max(Math.abs(point[0]),Math.abs(point[1]))>area.radius-2||bounds.some(b=>point[0]>b[0]-margin&&point[0]<b[2]+margin&&point[1]>b[1]-margin&&point[1]<b[3]+margin)||segs.some(t=>t!==s&&dist(point,t.a,t.b)<t.r.width/2+.4))continue;
   available.push({name:s.r.name,point,centre,yaw:-Math.atan2(dz,dx),width,roadId:s.r.id});break;
  }
 }
 const selected:StreetSign[]=[];const add=(s:StreetSign)=>{if(selected.length<max&&selected.every(t=>Math.hypot(t.point[0]-s.point[0],t.point[1]-s.point[1])>10))selected.push(s)};
 available.sort((a,b)=>Math.hypot(...a.point)-Math.hypot(...b.point));
 for(const name of new Set(available.map(s=>s.name))){const s=available.find(s=>s.name===name);if(s)add(s)}
 for(const s of available)if(selected.every(t=>t.name!==s.name||Math.hypot(t.point[0]-s.point[0],t.point[1]-s.point[1])>32))add(s);
 return selected;
}
export function streetCamera(roads:RealRoad[],radius:number,prefer?:RegExp){
 // Choose an actual named road segment nearest the area's centre. Use the
 // centreline for this camera preview, not the gameplay walking coordinates.
 let best:{a:GeoPoint;b:GeoPoint;score:number;width:number}|null=null;
 for(const r of roads){if(!r.name||r.code<201200||r.code>201500)continue;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<12)continue;const score=Math.hypot((a[0]+b[0])/2,(a[1]+b[1])/2)+(prefer&&!prefer.test(r.name)?radius*4:0);if(!best||score<best.score)best={a,b,score,width:r.width};}}
 if(!best)return {position:[0,1.8,radius/3] as [number,number,number],target:[0,1.8,0] as [number,number,number]};
 const {a,b,width}=best;const len=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
 const side=width/2+.65,pos:GeoPoint=[a[0]+(b[0]-a[0])*.22+dz*side,a[1]+(b[1]-a[1])*.22-dx*side],look:GeoPoint=[a[0]+(b[0]-a[0])*.78,a[1]+(b[1]-a[1])*.78];
 return {position:[pos[0],1.8,pos[1]] as [number,number,number],target:[look[0],2.0,look[1]] as [number,number,number]};
}
