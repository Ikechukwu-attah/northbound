import type {VehicleKind} from './transit-kit';
import type {Point} from './world';
export type CabinSeat={id:string;x:number;z:number;rotation:number;floor:number;priority:boolean;width:number;depth:number;side:'left'|'right'|'rear'};
export type CabinPole={x:number;z:number;floor:number};
export type MetricCabin={width:number;length:number;height:number;seats:CabinSeat[];doors:{side:number;z:number;width:number}[];poles:CabinPole[];rearFloor:number;rearStart:number};
export const metricMode=(mode:VehicleKind)=>mode==='bus'||mode==='subway';
export const subwayLine=(line?:string)=>line==='2'?'t1':'rocket';
const seat=(id:string,x:number,z:number,rotation:number,floor=0,priority=false,width=.44,depth=.44):CabinSeat=>({id,x,z,rotation,floor,priority,width,depth,side:x<0?'left':x>0?'right':'rear'});
function bus():MetricCabin{
 const seats:CabinSeat[]=[];
 // Main floor, wheel arch and accessible folding/side-facing seats at the front.
 for(const z of [1.45,1.95,2.45,2.95])seats.push(seat('blueR'+z,1.00,z,-Math.PI/2,0,true));
 for(const z of [2.15,2.65,3.15])seats.push(seat(z===2.65?'seat-2':'blueL'+z,-1.00,z,Math.PI/2,0,true));
 // Forward-facing pairs. The aisle is a realistic 0.58–0.65 m, never an oversized hall.
 const rows=[-4.65,-3.75,-2.85,-1.95,.20];
 for(const z of rows)for(const side of [-1,1])for(const lane of [0,1]){
  // Keep the rear passenger door and flexible boarding area clear.
  const x=side*(lane===0?.56:1.00),id=side===-1&&lane===0?(z===-3.75?'seat-0':z===-1.95?'seat-1':'seatL'+z):'seat'+side+':'+z+':'+lane;
  seats.push(seat(id,x,z,0,z<=-2.85?.38:0));
 }
 seats.push(seat('blueR3.45',1,3.45,-Math.PI/2,0,true));
 for(let i=0;i<5;i++)seats.push(seat('rear'+i,(i-2)*.445,-5.23,0,.38,false,.435,.40));
 return {width:2.39,length:11.05,height:2.36,seats,doors:[{side:-1,z:4.46,width:1.16},{side:-1,z:-.83,width:1.16}],poles:[{x:-.37,z:3.71,floor:0},{x:.37,z:1.05,floor:0},{x:-.36,z:-1.55,floor:0},{x:.36,z:-2.4,floor:0},{x:-.35,z:-4.1,floor:.38}],rearFloor:.38,rearStart:-2.55};
}
function train():MetricCabin{
 const seats:CabinSeat[]=[],doors=[-7.68,-2.56,2.56,7.68].flatMap(z=>[-1,1].map(side=>({side,z,width:1.42})));
 for(const side of [-1,1]){
  // Separate upholstered pads between each set of four sliding doors.
  for(const [bay,centre] of [-9.52,-5.12,0,5.12,9.52].entries()){
   const end=bay===0||bay===4;
   const count=end?3:5;
   for(let i=0;i<count;i++){
    const z=end?centre+(i-1)*.47:centre-1.38+i*.47;
    const id=side===-1&&i===2&&!end?'seat-'+(bay-1):'bench'+side+':'+bay+':'+i;
    seats.push(seat(id,side*1.17,z,side<0?Math.PI/2:-Math.PI/2,0,bay===3&&i<3||bay===4,.455,.455));
   }
   if(!end){
    // Shared approximation of mixed transverse and longitudinal seating.
    // Both models keep all four door wells clear.
    const rows=[{z:centre+.95,yaw:Math.PI},{z:centre+1.47,yaw:0}];
    for(const row of rows)for(const lane of [0,1])seats.push(seat('pair'+side+':'+bay+':'+row.z+':'+lane,side*(lane===0?.73:1.18),row.z,row.yaw,0,false,.43,.42));
   }
  }
 }
 return {width:2.86,length:21.55,height:2.29,seats,doors,poles:[-9.0,-6.25,-4.0,-1.30,1.30,4.0,6.25,9].flatMap((z,i)=>[{x:i%2===0?-.62:.62,z,floor:0}]),rearFloor:0,rearStart:-99};
}
const BUS=bus(),T1=train(),ROCKET=train();
export function metricCabin(mode:VehicleKind,line?:string):MetricCabin{return mode==='bus'?BUS:subwayLine(line)==='t1'?T1:ROCKET;}
// Save coordinates remain the 6 x 18 logical space. Only the visual/nav metric
// mapping changes, so old journey positions, timers and fare state stay intact.
export function cabinPoint(mode:VehicleKind,p:Point,line?:string):Point{
 if(!metricMode(mode))return p;const m=metricCabin(mode,line);return [p[0]*m.width/6,p[1]*m.length/18];
}
export function logicalPoint(mode:VehicleKind,p:Point,line?:string):Point{
 if(!metricMode(mode))return p;const m=metricCabin(mode,line);return [p[0]*6/m.width,p[1]*18/m.length];
}
export function cabinFloor(mode:VehicleKind,z:number,line?:string){if(mode!=='bus')return 0;const c=metricCabin(mode,line);return z<c.rearStart-.20?c.rearFloor:z<c.rearStart+.16?c.rearFloor*.5:0;}
export function cabinSeat(mode:VehicleKind,id:string,line?:string){return metricCabin(mode,line).seats.find(s=>s.id===id);}
export function cabinSeatedPosition(s:CabinSeat):[number,number,number]{const d=.07;return [s.x+Math.sin(s.rotation)*d,s.floor,s.z+Math.cos(s.rotation)*d];}
export function cabinActorPoint(mode:VehicleKind,p:Point,line?:string):[number,number,number]{const [x,z]=cabinPoint(mode,p,line);return [x,cabinFloor(mode,z,line),z];}
export function metricObject(mode:VehicleKind,id:string,line?:string,stage?:string):{point:Point;use:Point}|undefined{
 if(!metricMode(mode))return;
 const s=cabinSeat(mode,id,line);
 if(s)return {point:logicalPoint(mode,[s.x,s.z],line),use:logicalPoint(mode,[0,s.z],line)};
 const m=metricCabin(mode,line);const position=id==='reader'?[-.78,4.05]:id==='stand'?[.36,1.0]:id==='request'?[-.97,-.83]:id==='door'?[-m.width/2+.07,mode==='bus'?(stage==='boarding'?4.46:-.83):7.68]:undefined;
 if(!position)return;
 return {point:logicalPoint(mode,position as Point,line),use:logicalPoint(mode,[0,position[1]],line)};
}
/** Obstructions converted from physical seat/pole extents into logical grid units. */
export function metricObstacles(mode:VehicleKind,line?:string){
 const m=metricCabin(mode,line),sx=6/m.width,sz=18/m.length;
 const seats=m.seats.map(s=>{const transverse=Math.abs(Math.sin(s.rotation))>.5;return {x:s.x*sx,z:s.z*sz,width:(transverse?s.depth:s.width)*sx,depth:(transverse?s.width:s.depth)*sz};});
 // The central aisle is clear; handrails stay just outside its pedestrian envelope.
 const poles=m.poles.map(p=>({x:p.x*sx,z:p.z*sz,width:.05*sx,depth:.05*sz}));
 const driver=mode==='bus'?[{x:.8*sx,z:4.7*sz,width:.75*sx,depth:1.4*sz}]:[];
 return [...seats,...poles,...driver];
}
