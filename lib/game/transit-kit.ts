/** Dimensions shared by the TTC furnishings and the walkable interior. Original low-poly geometry. */
export function surfaceBoarding(kind:'bus'|'streetcar'){
 const scale=kind==='bus'?2:1.5,center:[number,number]=[5.5,-2];
 const z=kind==='bus'?2.13:2.9;
 return {scale,center,door:[center[0]-.646*scale,center[1]+z*scale] as [number,number],landing:[3.5,center[1]+z*scale] as [number,number]};
}
export type VehicleKind='subway'|'bus'|'streetcar';
export type KitPart={p:[number,number,number];s:[number,number,number];c:string;r?:[number,number,number];shape?:'box'|'tube';finish?:'metal'|'light'|'matte'};
export const TTC_INTERIOR={red:'#b21c2b',priority:'#24578c',silver:'#bfc4c5',panel:'#e7e7e4',black:'#242b2e',floor:'#737679',yellow:'#eab931',grip:'#a82530'};
export const TTC_SEAT_HEIGHT=.49;
export function transitSeats(kind:VehicleKind){return [-2,2].flatMap(x=>[-6,-4.5,-3,-1.5,0,1.5,3].map(z=>({x,z,width:1.05,depth:1.2,rotation:kind==='bus'&&z<=0?0:x<0?Math.PI/2:-Math.PI/2,raised:kind==='bus'&&z<-5?.2:0})));}
/** Place the pelvis toward the front of the deep player-interaction seat so the
 * shins and shoes clear its frame. This is a visual offset, not a nav change. */
export function seatedPassengerPosition(seat:ReturnType<typeof transitSeats>[number]):[number,number,number]{
 return [seat.x+Math.sin(seat.rotation)*.38,seat.raised,seat.z+Math.cos(seat.rotation)*.38];
}
export const TRANSIT_POLES=[[-.9,-5.5],[.9,1],[.9,5.8]] as const;
export function cabinFittings(kind:VehicleKind):KitPart[]{
 const p:KitPart[]=[],c=TTC_INTERIOR,rail=kind==='subway'?c.silver:c.yellow;
 const box=(at:KitPart['p'],s:KitPart['s'],color:string,finish:KitPart['finish']='matte',r?:KitPart['r'])=>p.push({p:at,s,c:color,finish,r});
 const tube=(at:KitPart['p'],length:number,radius=.035,color=rail,r?:KitPart['r'])=>p.push({p:at,s:[radius,length,radius],c:color,shape:'tube',finish:'metal',r});
 if(kind==='subway'){
  // Toronto Rocket: continuous longitudinal benches along both walls (seat pads on a shared frame), facing the aisle.
  for(const side of [-1,1]){const x=side*2;
   box([x,.21,-1.5],[1,.38,10],c.black);                      // continuous bench base
   box([x,.405,-1.5],[1.08,.07,10.1],c.silver,'metal');        // continuous seat-pan frame
   box([side*2.56,.82,-1.5],[.14,.72,10],c.silver,'metal');// continuous backrest frame on the wall side
   for(const z of [-6,-4.5,-3,-1.5,0,1.5,3]){
    box([x,.445,z],[.96,.09,1.28],z===3?c.priority:c.red);                     // seat pad
    box([side*2.49,.83,z],[.1,.64,1.28],z===3?c.priority:c.red);              // backrest pad
    tube([x,.69,z-.72],.95,.022,c.silver,[Math.PI/2,0,side<0?Math.PI/2:-Math.PI/2]); // divider rail
   }
  }
 } else for(const seat of transitSeats(kind)){
  const co=Math.cos(seat.rotation),si=Math.sin(seat.rotation),at=(x:number,y:number,z:number):KitPart['p']=>[seat.x+co*x+si*z,y+seat.raised,seat.z-si*x+co*z];
  box(at(0,.20,0),[.82,.40,.7],c.black);box(at(0,.405,0),[1.05,.07,1.12],c.silver,'metal',[0,seat.rotation,0]);box(at(0,.445,.03),[.96,.09,1.02],seat.z===3?c.priority:c.red,'matte',[0,seat.rotation,0]);
  box(at(0,.82,-.5),[1.05,.72,.15],c.silver,'metal',[0,seat.rotation,0]);box(at(0,.83,-.395),[.93,.64,.11],seat.z===3?c.priority:c.red,'matte',[0,seat.rotation,0]);
  for(const edge of [-.51,.51])tube(at(edge,.69,-.1),.95,.025,c.silver,[Math.PI/2,0,seat.rotation]);
  if(seat.raised)box([seat.x,.09,seat.z],[1.4,.18,1.4],c.black);
 }
 for(const [x,z]of TRANSIT_POLES){tube([x,1.7,z],3.4,.035);tube([x,.06,z],.1,.09,c.silver);if(kind==='subway')tube([x,1.45,z],.75,.05,c.grip);}
 for(const x of [-1.45,1.45]){tube([x,2.8,0],16.5,.04,rail,[Math.PI/2,0,0]);for(const z of [-6,-3,0,3,6]){tube([x,3.08,z],.55,.025,c.silver);}}
 // Longitudinal centre-line safety stripe, brushed-metal subway interior.
 if(kind==='subway')box([0,.018,0],[.055,.012,17.8],c.red);
 // Door threshold and priority-bay floor markings.
 for(const z of [-5.5,5]){box([0,.018,z],[5.8,.025,.055],kind==='subway'?c.red:c.yellow);for(const x of [-2.7,2.7])box([x,.025,z],[.45,.04,1.65],c.yellow);}
 if(kind==='bus'){box([-1.5,.5,7.7],[1,.25,1],c.black);box([-1.5,1.25,8.25],[1.6,.35,.7],c.black);box([-2.5,1.7,7.7],[.08,2.2,2.1],c.black);box([0,.023,7],[5.7,.03,.08],'#f1eee2');}
 return p;
}
export function cabinSide(kind:VehicleKind,side:number):KitPart[]{
 const c=TTC_INTERIOR,p:KitPart[]=[];const box=(y:number,z:number,height:number,depth:number,color:string,thick=.15)=>p.push({p:[side*3,y,z],s:[thick,height,depth],c:color,finish:color===c.silver?'metal':'matte'});
 const doorSide=kind==='subway'||side===1;
 const spans=doorSide?[[-9,-6.4],[-4.6,4.1],[5.9,9]]:[[-9,9]];
 for(const [lo,hi]of spans){box(.4,(lo+hi)/2,.8,hi-lo,c.panel);box(.08,(lo+hi)/2,.16,hi-lo,c.black);}
 box(3.08,0,.52,18,c.panel);
 const frames=kind==='bus'?[-8.9,-6.8,-3.8,-.8,2.2,4,6,8.9]:[-8.9,-6.4,-4.6,-1.6,1.6,4.1,5.9,8.9];
 for(const z of frames)box(1.9,z,2.2,.16,kind==='bus'?c.black:c.silver,.2);
 for(const z of [-7.65,-3.1,0,2.85,7.4]){box(2.68,z,.1,2.1,c.black,.2);box(.98,z,.1,2.1,c.black,.2);}
 if(kind==='bus')box(1.85,0,.065,17.7,c.black,.18);
 box(2.84,0,.08,17.8,'#fff4d7',.21);
 return p;
}
export function platformKit():KitPart[]{
 const p:KitPart[]=[],c=TTC_INTERIOR;
 for(let x=-5.5;x<=3.5;x+=1)for(let z=-6.5;z<=6.5;z+=1)p.push({p:[x,-.03,z],s:[.985,.06,.985],c:(Math.round(x+z)%3===0?'#a5aaa6':'#bdc0b8')});
 for(let z=-6.5;z<6.5;z+=.45){p.push({p:[3.75,.025,z],s:[.65,.06,.42],c:'#eac645'});for(const x of [3.55,3.75,3.95])p.push({p:[x,.06,z],s:[.05,.025,.05],c:'#d1a632'});}
 // Columns sit outside the walkable floor; tiled joints and the red belt repeat the reference.
 for(const z of [-5,1,6]){p.push({p:[-5.72,2.2,z],s:[.45,4.4,.65],c:'#dedbcf'});for(let y=.3;y<4.3;y+=.35){p.push({p:[-5.475,y,z],s:[.015,.018,.65],c:'#a9a99e'});}p.push({p:[-5.72,1.9,z],s:[.48,.35,.68],c:c.red});}
 for(let x=-5.6;x<5.9;x+=.6)for(let y=.25;y<4.3;y+=.5)p.push({p:[x,y,-6.98],s:[.585,.485,.1],c:y>1.5&&y<2.1?c.red:'#dfdbcd'});
 for(const x of [5.25,6.75])p.push({p:[x,-.25,-1],s:[.08,.12,25],c:c.silver,finish:'metal'});
 for(let z=-12;z<12;z+=.8)p.push({p:[6,-.38,z],s:[2.9,.14,.18],c:'#484c49'});
 return p;
}
/** Platform train, built in car-local coordinates with its boarding door at z=0. */
export function subwayExterior(lineId='1'):KitPart[]{
 const p:KitPart[]=[],c=TTC_INTERIOR,metal=lineId==='2'?'#c4c5c4':'#d0d2d2',dark='#191d21',glazing='#253944';const box=(at:KitPart['p'],s:KitPart['s'],color:string,finish:KitPart['finish']='matte')=>p.push({p:at,s,c:color,finish});
 box([0,.25,0],[2.78,.45,19.8],metal,'metal');box([0,3.12,0],[2.83,.31,19.8],metal,'metal');
 for(const side of [-1,1]){
  const x=side*1.41;
  for(const [a,b] of [[-9.9,-.93],[.93,9.9]]){const z=(a+b)/2;box([x,.77,z],[.10,.72,b-a],metal,'metal');box([x,2.78,z],[.10,.58,b-a],metal,'metal');}
  // Finished stainless side panels, rounded window gaskets and closed pairs of passenger doors.
  for(const z of [-8.15,-4.2,3.0,7.1]){box([x,1.85,z],[.10,1.47,1.85],metal,'metal');box([x+side*.065,1.85,z],[.05,1.26,1.66],dark);box([x+side*.10,1.85,z],[.027,1.12,1.52],glazing,'metal');}
  for(const z of [-6.2,-2.05,5.08,9.0]){box([x,1.65,z],[.12,2.50,1.77],metal,'metal');for(const dz of [-.44,.44]){box([x+side*.077,1.94,z+dz],[.035,.95,.68],dark);box([x+side*.10,1.94,z+dz],[.02,.81,.58],glazing,'metal');}box([x+side*.102,1.60,z],[.015,2.4,.023],dark);}
  for(const z of [-9.7,-7.16,-5.19,-3.19,-.97,.97,1.87,4.06,6.09,8.13,9.89])box([x,1.85,z],[.12,1.68,.25],metal,'metal');
  for(let y=.62;y<=1.1;y+=.105)if(lineId==='2')for(const [a,b] of [[-9.85,-.96],[.96,9.85]])box([x+side*.071,y,(a+b)/2],[.028,.025,b-a],metal,'metal');
  box([x+side*.065,2.98,0],[.036,.09,19.78],metal,'metal');
  // Far-side boarding opening remains closed visually.
  if(side===1)box([x,1.62,0],[.12,2.5,1.85],metal,'metal');
 }
 for(const z of [-9.96,9.96]){const sign=Math.sign(z);
  box([0,1.73,z],[2.78,2.74,.1],metal,'metal');
  box([0,2.35,z+sign*.065],[2.51,lineId==='2'?1.16:1.46,.05],dark);
  for(const x of [-.64,.64]){box([x,2.22,z+sign*.10],[1.03,.85,.025],glazing,'metal');box([x,2.78,z+sign*.10],[1.02,.20,.028],'#171b1c');}
  for(const x of [-1.04,1.04])box([x,.68,z+sign*.09],[.23,.18,.065],'#f5efdf','light');
  box([0,.98,z+sign*.075],[.55,.35,.035],c.red);
 }
 for(const x of [-1.05,1.05])for(const z of [-7,7])p.push({p:[x,.12,z],s:[.3,.17,.3],c:dark,shape:'tube',r:[0,0,Math.PI/2],finish:'metal'});
 return p;
}
