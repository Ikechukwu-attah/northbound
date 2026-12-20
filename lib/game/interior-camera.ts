import type {HomeLayout} from './interior-layouts';
import type {Point} from './world';
/** Short third-person camera boom. The camera can never reach the other side
 * of a wall or leave the residential shell, including at open doorways. */
export function interiorCameraDistance(l:HomeLayout,p:Point,yaw:number,wanted=3.35){
 const dx=Math.sin(yaw),dz=Math.cos(yaw);let accepted=0;
 for(let d=.08;d<=wanted+.001;d+=.08){
  const x=p[0]+dx*d,z=p[1]+dz*d;
  if(Math.abs(x)>l.width/2-.17||Math.abs(z)>l.depth/2-.17||l.walls.some(w=>Math.abs(x-w.x)<w.width/2+.12&&Math.abs(z-w.z)<w.depth/2+.12))break;
  accepted=d;
 }
 return Math.max(.12,accepted-.06);
}
