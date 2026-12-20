import type {Point} from './world';
import {centerPlatform} from './station-profiles';
import type {TransitState} from './transit-interiors';

/** A station is an immovable world. This camera tracks only the avatar.
 * Heading is driven by guided walks; manual walking retains the current
 * heading so holding an arrow key never turns into circular movement. */
export function stationCameraPose(t:Pick<TransitState,'stage'|'mode'> & Partial<Pick<TransitState,'legs'|'index'>>,point:Point,yaw:number){
 const outside=t.stage==='outside',surface=t.mode!=='subway',entrance=t.stage==='entrance';
 const center=!!t.legs&&centerPlatform(t.legs[t.index||0].from,t.legs[t.index||0].line);
 const right=outside?17.8:entrance?5.65:4.05,left=outside?17.8:surface||entrance||!center?5.65:4.05;
 const north=outside?-1.62:surface?-6.8:entrance?-1.58:-19.5;
 const south=outside?13:surface?7.6:entrance?10.5:19.5;
 const desired=outside?5.1:4.0;
 // Pick a safe raised boom behind the actor, or beside them near a wall.
 // Exterior camera cannot cross the facade when the actor approaches it.
 const angles=[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI];
 let best={x:point[0],z:point[1],boom:0,score:-Infinity};
 for(const offset of angles){
  const dx=Math.sin(yaw+offset),dz=Math.cos(yaw+offset);let boom=0;
  for(let d=.12;d<desired+.001;d+=.12){
   const x=point[0]+dx*d,z=point[1]+dz*d;
   if(x>right||x< -left||z<north||z>south)break;
   boom=d;
  }
  if(boom<.12)continue;
  const score=boom-Math.abs(offset)*.55;
  if(score>best.score)best={x:point[0]+dx*boom,z:point[1]+dz*boom,boom,score};
 }
 if(outside&&point[1]<north)best={x:point[0],z:point[1]+desired,boom:desired,score:0};
 return {position:[best.x,outside?3.05:2.95,best.z] as [number,number,number],target:[point[0],1.15,point[1]] as [number,number,number],boom:best.boom};
}
