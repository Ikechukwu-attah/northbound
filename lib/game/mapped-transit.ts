import type {RealArea,GeoPoint} from './real-toronto';
// TTC Flexity Outlook, TTC vehicle engineering dimensions (Toronto transport
// report): 30.186 m bumper to bumper, 2.54 m wide, 1.495 m track gauge.
export const FLEXITY_LENGTH=30.186,FLEXITY_WIDTH=2.54,TTC_GAUGE=1.495;
export const TRACK_OFFSET=1.75;
export type RailSegment={a:GeoPoint;b:GeoPoint;name:string;length:number;tx:number;tz:number};
export type StreetcarPose={x:number;z:number;yaw:number;scale:number;route:string};
export function streetcarRoute(name:string){
 if(/^queen (st|street)\b/i.test(name))return '501';
 if(/^king (st|street)\b/i.test(name))return '504';
 if(/^dundas (st|street)\b/i.test(name))return '505';
 if(/^(college (st|street)|carlton (st|street))\b/i.test(name))return '506';
 if(/^spadina (ave|avenue)\b/i.test(name))return '510';
 if(/^bathurst (st|street)\b/i.test(name))return '511';
 if(/^queens quay\b/i.test(name))return '509';
 if(/^st\.? clair (ave|avenue)\b/i.test(name))return '512';
 return null;
}
export function inferredRailSegments(area:RealArea):RailSegment[]{
 const result:RailSegment[]=[];
 for(const r of area.roads){
  if(!r.name||!streetcarRoute(r.name)||r.width<8||r.code<201200||r.code>201500)continue;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
   if(length<1)continue;
   result.push({a,b,name:r.name,length,tx:dx/length,tz:dz/length});
  }
 }
 return result;
}
export function pointOnRail(s:RailSegment,distance:number,offset:number):GeoPoint{return [s.a[0]+s.tx*distance+s.tz*offset,s.a[1]+s.tz*distance-s.tx*offset];}
export function mappedStreetcars(area:RealArea):StreetcarPose[]{
 const result:StreetcarPose[]=[],used=new Set<string>();
 const candidates=inferredRailSegments(area).filter(s=>s.length>=FLEXITY_LENGTH+18)
  .sort((a,b)=>Math.hypot(...pointOnRail(a,a.length*.5,0))-Math.hypot(...pointOnRail(b,b.length*.5,0)));
 for(const s of candidates){
  const route=streetcarRoute(s.name)!;if(used.has(route))continue;
  const [x,z]=pointOnRail(s,s.length*.5,TRACK_OFFSET);
  if(Math.max(Math.abs(x),Math.abs(z))>area.radius-18||result.some(p=>Math.hypot(p.x-x,p.z-z)<FLEXITY_LENGTH+6))continue;
  result.push({x,z,yaw:Math.atan2(s.tx,s.tz),scale:1,route});used.add(route);if(result.length===3)break;
 }
 return result;
}
