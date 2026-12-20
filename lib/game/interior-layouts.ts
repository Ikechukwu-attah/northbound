import neighbourhoodCafes from '../../data/toronto/neighbourhood-cafes.json';
import type {Point} from './world';
export type HomeTier='room'|'basement'|'apartment'|'two-bedroom';
export type FurnitureKind='bed'|'stove'|'sink'|'shower'|'toilet'|'sofa'|'desk'|'table'|'wardrobe'|'plant'|'counter'|'register'|'chair'|'worktop'|'fridge'|'media'|'cabinet';
export type Furniture={id:string;kind:FurnitureKind;x:number;z:number;width:number;depth:number;rotation?:number;use?:Point;label?:string;action?:string;zone?:'bedroom'|'shared'|'bathroom'};
export type Wall={x:number;z:number;width:number;depth:number;side?:'north'|'south'|'east'|'west'};
export type Door={id:string;x:number;z:number;width:number;label:string;privacy?:boolean;rotation?:number};
export type HomeLayout={tier:HomeTier|'cafe'|'bank'|'office';width:number;depth:number;door:Point;doors:Door[];objects:Furniture[];walls:Wall[];bathroom:{x:number;z:number;width:number;depth:number};palette:{floor:string;wall:string;accent:string}};
export const LAYOUT_VERSION=3;
export function homeTier(type:string):HomeTier{return type==='basement'?'basement':['two-bedroom','roommates','family'].includes(type)?'two-bedroom':type==='apartment'?'apartment':'room'}
const layouts=new Map<string,HomeLayout>();
function shell(tier:HomeLayout['tier'],width:number,depth:number):HomeLayout{const w=width/2,d=depth/2;return {tier,width,depth,door:[0,d-1],objects:[],doors:[{id:'exit',x:0,z:d,width:2,label:'Exit to street'},{id:'bathroom-door',x:w-1.9,z:-d+4,width:1.8,label:'Bathroom',privacy:true}],bathroom:{x:w-2.2,z:-d+2,width:4.4,depth:4},walls:[{x:0,z:-d,width,depth:.18,side:'north'},{x:-w,z:0,width:.18,depth,side:'west'},{x:w,z:0,width:.18,depth,side:'east'},{x:-(w+1)/2,z:d,width:w-1,depth:.18,side:'south'},{x:(w+1)/2,z:d,width:w-1,depth:.18,side:'south'},{x:w-4.4,z:-d+2,width:.15,depth:4},{x:w-3.6,z:-d+4,width:1.6,depth:.15},{x:w-.5,z:-d+4,width:1,depth:.15}],palette:{floor:'#cba579',wall:'#e8e0ce',accent:'#708264'}}}
function bathroom(l:HomeLayout,shower=true){const w=l.width/2,d=l.depth/2;l.objects.push({id:'toilet',kind:'toilet',x:w-1.2,z:-d+1.1,width:.8,depth:1.2,use:[w-1.2,-d+2.4],label:'Use toilet · 5 min',action:'bathroom',zone:'bathroom'});if(shower)l.objects.push({id:'shower',kind:'shower',x:w-3.2,z:-d+1,width:1.35,depth:1.4,use:[w-3.2,-d+2.4],label:'Shower · 15 min',action:'shower',zone:'bathroom'});}
export function homeLayout(tier:HomeTier):HomeLayout{
 const cached=layouts.get(tier);if(cached)return cached;
 // Distinct rooms, residential-sized furniture and enclosed kitchen.
 // These are original Toronto-inspired floor plans, not private surveys.
 const [width,depth]=tier==='room'?[16,13]:tier==='basement'?[15,12]:tier==='apartment'?[16,13]:[18,14],l=shell(tier,width,depth),w=width/2,d=depth/2;
 const bedWall=-3,bedFront=-.5,kitchenRight=w-4.4,kitchenFront=-d+4,bedDoor=-4.9,kitchenDoor=.0;
 l.door=[0,d-2.55];l.palette={floor:'#e0c9ad',wall:'#f2f1ed',accent:tier==='basement'?'#80918e':tier==='two-bedroom'?'#6e7a87':'#9d9b91'};
 const hwall=(left:number,right:number,z:number)=>{if(right-left>.04)l.walls.push({x:(left+right)/2,z,width:right-left,depth:.16})};
 const partition=(left:number,right:number,z:number,x:number,id:string,label:string)=>{hwall(left,x-.85,z);hwall(x+.85,right,z);l.doors.push({id,x,z,width:1.7,label})};
 l.walls.push({x:bedWall,z:(-d+bedFront)/2,width:.16,depth:bedFront+d});
 partition(-w,bedWall,bedFront,bedDoor,'room-door','Bedroom');
 partition(bedWall,kitchenRight,kitchenFront,kitchenDoor,'kitchen-door','Kitchen');
 // Living room is enclosed on the hall side with a real doorway.
 const livingX=-2.8,livingFront=.25,livingDoorZ=d-2.55;
 l.walls.push({x:livingX,z:(livingFront+livingDoorZ-.85)/2,width:.16,depth:livingDoorZ-.85-livingFront},{x:livingX,z:(livingDoorZ+.85+d)/2,width:.16,depth:d-livingDoorZ-.85});
 l.doors.push({id:'living-door',x:livingX,z:livingDoorZ,width:1.7,label:'Living room',rotation:Math.PI/2});
 l.objects.push(
  {id:'bed',kind:'bed',x:-w+1.25,z:-d+1.9,width:1.85,depth:2.3,use:[-w+2.85,-d+1.9],label:'Sleep · 8 hours',action:'sleep',zone:'bedroom'},
  {id:'desk',kind:'desk',x:-4.1,z:-d+.65,width:1.38,depth:.82,use:[-4.1,-d+1.65],label:'Use laptop',action:'resume',zone:'bedroom'},
  {id:'wardrobe',kind:'wardrobe',x:-w+.65,z:bedFront-1.15,width:.9,depth:1.35,zone:'bedroom'},
  {id:'stove',kind:'stove',x:-1.7,z:-d+.65,width:.95,depth:.88,use:[-1.7,-d+1.75],label:'Cook breakfast · 30 min',action:'cook',zone:'shared'},
  {id:'sink',kind:'sink',x:-.48,z:-d+.65,width:1.2,depth:.88,zone:'shared'},
  {id:'kitchen-cabinet',kind:'cabinet',x:.8,z:-d+.65,width:1.15,depth:.88,zone:'shared'},
  {id:'fridge',kind:'fridge',x:kitchenRight-.65,z:-d+.68,width:.9,depth:.95,zone:'shared'},
  {id:'sofa',kind:'sofa',x:-w+2.35,z:d-1.18,width:2.5,depth:1.05,use:[-w+2.35,d-2.3],label:'Relax · 1 hour',action:'relax',zone:'shared'},
  {id:'table',kind:'table',x:-w+2.35,z:d-3.5,width:1.45,depth:.7,zone:'shared'},
  {id:'television',kind:'media',x:-w+2.35,z:.65,width:1.8,depth:.42,zone:'shared'},
  {id:'plant',kind:'plant',x:-w+.72,z:d-1.2,width:.55,depth:.55,zone:'shared'});
 bathroom(l);
 if(tier==='two-bedroom'){
  const left=w-4.5,front=1.1;
  l.walls.push({x:left,z:(front+d)/2,width:.16,depth:d-front});
  partition(left,w,front,w-2.2,'second-room-door','Second bedroom');
  l.objects.push({id:'second-bed',kind:'bed',x:w-1.6,z:d-2.15,width:1.65,depth:2.25,zone:'bedroom'},{id:'second-wardrobe',kind:'wardrobe',x:left+.65,z:d-1,width:.9,depth:1.25,zone:'bedroom'});
 }else{
  l.objects.push({id:'dining-table',kind:'table',x:w-2.8,z:2.8,width:1.6,depth:.9,zone:'shared'},{id:'dining-chair',kind:'chair',x:w-2.8,z:3.85,width:.65,depth:.65,rotation:Math.PI,zone:'shared',use:[w-2.8,4.65],action:'sit',label:'Sit at dining table'});
  if(tier==='room')l.objects.push({id:'housemate-chair',kind:'chair',x:w-2.8,z:1.7,width:.65,depth:.65,zone:'shared'});
 }
 layouts.set(tier,l);return l;
}
const cafeThemes:Record<string,{wall:string;accent:string}>={
 'queen':{wall:'#e8d7b8',accent:'#356b62'}, 'willowdale':{wall:'#e6e6df',accent:'#506d7c'},
 'eycafe':{wall:'#ebe0d0',accent:'#81553d'}, 'scafe':{wall:'#e1e8dd',accent:'#4e6655'},
 'mimico':{wall:'#eee4d4',accent:'#a27852'},
 ...Object.fromEntries(neighbourhoodCafes.map(c=>[c.id,{wall:c.id==='harbourfront-cafe'?'#e3e9ec':c.id==='queen-west-cafe'?'#e8e1d9':'#e9e3d6',accent:c.accent}]))
};
export function cafeLayout(place='queen'):HomeLayout{
 const key='cafe:'+place,cached=layouts.get(key);if(cached)return cached;const themeIndex=Object.keys(cafeThemes).indexOf(place),wide=themeIndex%3===1;
 const l=shell('cafe',wide?18:16,14),w=l.width/2,d=l.depth/2;
 l.door=[0,d-2.6];l.palette={floor:'#d9d4c9',...(cafeThemes[place]||cafeThemes.queen)};
 const left=-w+3,right=w-3,seatZ=wide?2.6:2.3;
 l.objects=[
  {id:'counter',kind:'counter',x:-3.15,z:-3.15,width:5.25,depth:1.05,use:[-3.15,-1.7],label:'Order at counter',action:'order'},
  {id:'register',kind:'register',x:.15,z:-3.15,width:1.2,depth:1.05,use:[.15,-1.7],label:'Pay at till',action:'pay'},
  {id:'worktop',kind:'worktop',x:.4,z:-d+.38,width:1.5,depth:.65,use:[.4,-d+1.5],label:'Barista station',action:'work'},
  {id:'coffee-prep',kind:'cabinet',x:-3.6,z:-d+.42,width:3.75,depth:.75},
  {id:'display-fridge',kind:'fridge',x:-w+.68,z:-d+.7,width:.85,depth:.85},
  {id:'seat-a',kind:'chair',x:left,z:seatZ,width:.72,depth:.72,use:[left,seatZ-1.05],label:'Sit here',action:'sit'},
  {id:'seat-b',kind:'chair',x:right,z:seatZ,width:.72,depth:.72,use:[right,seatZ-1.05],label:'Sit here',action:'sit'},
  {id:'table-a',kind:'table',x:left,z:seatZ+1.15,width:1.55,depth:.85},
  {id:'table-b',kind:'table',x:right,z:seatZ+1.15,width:1.55,depth:.85},
  {id:'customer-chair',kind:'chair',x:left+2.2,z:seatZ,width:.72,depth:.72},
  {id:'customer-table',kind:'table',x:left+2.2,z:seatZ+1.15,width:1.35,depth:.85},
  {id:'window-bench',kind:'sofa',x:right,z:d-.8,width:2.6,depth:.8},
  {id:'plant',kind:'plant',x:w-.65,z:.35,width:.55,depth:.55}
 ];bathroom(l,false);layouts.set(key,l);return l;
}
export function bankLayout():HomeLayout{
 const cached=layouts.get('bank');if(cached)return cached;const l=shell('bank',20,16);l.palette={floor:'#b9b4a4',wall:'#dde3df',accent:'#2f6d5b'};
 l.objects=[{id:'teller',kind:'counter',x:-2,z:-5,width:9,depth:1.6,use:[-2,-2.9],label:'Speak to a teller',action:'bank'},
 {id:'atm',kind:'register',x:6.4,z:-4.4,width:1.2,depth:1.2,use:[5.1,-4.4],label:'Use the ATM',action:'bank'},
 {id:'ticket',kind:'register',x:-8.3,z:1,width:.7,depth:1,use:[-7,1],label:'Take a number',action:'bank'},
 {id:'advisor',kind:'desk',x:6,z:2,width:2.4,depth:1.2,use:[4.6,2],label:'See an advisor',action:'bank'},
 {id:'seat-a',kind:'chair',x:-5.5,z:4.6,width:.9,depth:.9},{id:'seat-b',kind:'chair',x:-3,z:4.6,width:.9,depth:.9,use:[-3,3.65],action:'sit',label:'Sit in waiting area'},
 {id:'table-a',kind:'table',x:-4.3,z:5.8,width:2.6,depth:1.2},{id:'plant',kind:'plant',x:8.4,z:5,width:.8,depth:.8}];
 bathroom(l,false);layouts.set('bank',l);return l;
}

/** Fictional workplace fit-out: it is not a survey of a real private office. */
export function officeLayout():HomeLayout{
 const cached=layouts.get('office');if(cached)return cached;
 const l=shell('office',22,16);l.palette={floor:'#8e959e',wall:'#e5e9eb',accent:'#4a5664'};
 l.objects=[{id:'reception',kind:'counter',x:-7,z:4.5,width:3.3,depth:1.3,use:[-7,2.9],label:'Reception',action:'reception'},
  {id:'workstation',kind:'desk',x:-5.8,z:-4.6,width:2.8,depth:1.25,use:[-5.8,-3],label:'Use workstation · scheduled shift',action:'office_work'},
  {id:'workstation-chair',kind:'chair',x:-4.68,z:-3.38,width:.9,depth:.9,rotation:Math.PI,use:[-4.68,-2.35],action:'sit',label:'Sit at workstation'},
  {id:'colleague-desk',kind:'desk',x:-2,z:-4.6,width:2.8,depth:1.25},
  {id:'colleague-chair',kind:'chair',x:-.95,z:-3.38,width:.9,depth:.9,rotation:Math.PI},
  {id:'analyst-desk',kind:'desk',x:2,z:-4.6,width:2.8,depth:1.25},
  {id:'analyst-chair',rotation:Math.PI,kind:'chair',x:2,z:-3.05,width:.9,depth:.9},
  {id:'team-desk',kind:'desk',x:-4,z:-.1,width:2.8,depth:1.25},
  {id:'team-chair',rotation:Math.PI,kind:'chair',x:-4,z:1.2,width:.9,depth:.9},
  {id:'meeting-table',kind:'table',x:1.3,z:1.4,width:3.1,depth:2},
  {id:'meeting-chair-a',rotation:Math.PI,kind:'chair',x:1.3,z:3.2,width:.9,depth:.9,use:[1.3,4.25],action:'sit',label:'Sit at meeting table'},
  {id:'meeting-chair-b',rotation:-Math.PI/2,kind:'chair',x:3.6,z:1.4,width:.9,depth:.9,use:[4.65,1.4],action:'sit',label:'Sit at meeting table'},
  {id:'break-sofa',kind:'sofa',x:7,z:5.3,width:3,depth:1.35,use:[7,3.7],label:'Rest in break area · 30 min',action:'office_rest'},
  {id:'supply',kind:'wardrobe',x:-9.7,z:-.6,width:1.1,depth:1.7,use:[-8.1,-.6],label:'Collect cleaning supplies · scheduled shift',action:'office_clean'},
  {id:'office-plant',kind:'plant',x:9.7,z:1,width:.8,depth:.8}];
 bathroom(l,false);layouts.set('office',l);return l;
}

export function isSeat(o:Furniture|undefined):boolean{return !!o?.use&&(o.kind==='chair'||o.kind==='sofa');}
export function furnitureSeat(o:Furniture){const yaw=(o.rotation||0)+(o.kind==='sofa'?Math.PI:0);return {yaw,height:o.kind==='sofa'?.56:.47,x:o.x,z:o.z};}
