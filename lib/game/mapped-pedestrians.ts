import type {GeographicArea} from './geographic-navigation';
import type {Point} from './world';
export type PedestrianRoute={id:string;seed:number;points:Point[];distances:number[];length:number;speed:number};
const d=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
/** Local pedestrians use the exact collision-checked sidewalk graph. No
 * wandering on centreline lanes or through building footprints. */
export function pedestrianRoutes(a:GeographicArea,focus:Point,minutes:number,low=false):PedestrianRoute[]{
 const hour=minutes%1440/60,night=hour<6||hour>=23,central=['bloor-yonge','queen-cafe','queen-west','kensington','harbourfront'].includes(a.id);
 const budget=low?(night?5:9):(night?7:central?18:14);
 const edges=a.nodes.map(()=>[] as number[]);for(const [i,j] of a.edges){edges[i].push(j);edges[j].push(i);}
 const doors=new Set(a.doors.filter(d=>d.facade).map(d=>d.node));
 const candidates=a.nodes.map((p,i)=>({p,i,d:d(p,focus)})).filter(n=>!doors.has(n.i)&&n.d>5&&n.d<85&&edges[n.i].length>0).sort((a,b)=>a.d-b.d);
 const out:PedestrianRoute[]=[],starts:Point[]=[];
 for(const c of candidates){
  if(out.length>=budget)break;if(starts.some(p=>d(p,c.p)<5.1))continue;
  const seed=Math.abs(c.i*337+a.id.length*97),nodes=[c.i],seen=new Set(nodes);let length=0;
  while(length<30&&nodes.length<35){
   const current=nodes.at(-1)!;const next=edges[current].filter(n=>!seen.has(n)&&!doors.has(n)&&d(a.nodes[n],focus)<115);
   if(!next.length)break;
   const n=next[(seed+nodes.length*13)%next.length];length+=d(a.nodes[current],a.nodes[n]);seen.add(n);nodes.push(n);
  }
  if(length<11)continue;const points=nodes.map(n=>a.nodes[n]),distances=[0];
  for(let i=1;i<points.length;i++)distances.push(distances[i-1]+d(points[i-1],points[i]));
  out.push({id:'ped-'+a.id+'-'+c.i,seed,points,distances,length,speed:1.15+(seed%6)*.07});starts.push(c.p);
 }
 return out;
}
export function pedestrianPose(route:PedestrianRoute,progress:number,direction:number){
 const p=Math.max(0,Math.min(route.length,progress));let i=1;
 while(i<route.distances.length-1&&route.distances[i]<p)i++;
 const a=route.points[i-1],b=route.points[i],len=route.distances[i]-route.distances[i-1],t=(p-route.distances[i-1])/len,dx=b[0]-a[0],dz=b[1]-a[1];
 return {point:[a[0]+dx*t,a[1]+dz*t] as Point,yaw:Math.atan2(dx*direction,dz*direction)};
}
