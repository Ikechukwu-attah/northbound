// A look input changes only orientation, never the city's or camera's position.
export const STREET_YAW_LIMIT=Math.PI/8;
export const STREET_PITCH_LIMIT=Math.PI/15;
export const LOOK_RADIANS_PER_PIXEL=.0035;
export type StreetLook={yaw:number;pitch:number};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function dragStreetLook(look:StreetLook,dx:number,dy:number,aspect=1):StreetLook{
 const horizontal=Math.atan(Math.tan(Math.PI/180*24)*Math.max(.1,aspect));
 const yawLimit=Math.min(STREET_YAW_LIMIT,horizontal*.55);
 return {yaw:clamp(look.yaw-dx*LOOK_RADIANS_PER_PIXEL,-yawLimit,yawLimit),pitch:clamp(look.pitch-dy*LOOK_RADIANS_PER_PIXEL,-STREET_PITCH_LIMIT,STREET_PITCH_LIMIT)};
}
export function streetLookDirection(base:readonly [number,number,number],look:StreetLook):[number,number,number]{
 const length=Math.hypot(...base)||1;
 const yaw=Math.atan2(base[0],base[2])+look.yaw;
 const pitch=clamp(Math.asin(clamp(base[1]/length,-1,1))+look.pitch,-Math.PI/2+.02,Math.PI/2-.02);
 return [Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
}
