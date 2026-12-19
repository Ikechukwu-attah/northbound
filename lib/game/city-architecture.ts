/**
 * Original, compressed Toronto-inspired streetscapes. Buildings stay inside the
 * existing block parcels; roads, paths and destination coordinates are untouched.
 * Geometry is generated once per visible tile and rendered in instanced batches.
 */
import type {Piece} from './roads';

export type ArchitectureStyle='commercial-row'|'office'|'condominium'|'apartment'|'residential';
export type Architecture={boxes:Piece[];roofs:Piece[];style:ArchitectureStyle};
type P=[number,number,number];
const BRICK=['#a85a44','#b77251','#ae8d65','#b38b72','#a65d50','#c0a17d'];
const GLASS=['#758f9d','#8faeb5','#91a8aa','#688b9b'];
const TRIM=['#efe1cd','#c9b8a1','#d8cfbd','#b6b9b1'];
const SHINGLE=['#414b50','#62605a','#754c40','#4e5755','#6a6660'];
const AWNING=['#354f50','#934b39','#4e6851','#c0a26a','#50647b'];
const mod=(n:number,d:number)=>((Math.floor(n)%d)+d)%d;
export function architectureStyle(district:string,seed:number,arterial=false):ArchitectureStyle{
 if(district==='toronto')return mod(seed,5)===0?'office':mod(seed,5)===1?'condominium':'commercial-row';
 if(district==='north-york')return mod(seed,5)<3?'condominium':mod(seed,5)===3?'apartment':'commercial-row';
 if(district==='etobicoke')return mod(seed,6)===0?'condominium':mod(seed,6)===1?'apartment':'residential';
 if(arterial&&mod(seed,4)===0)return 'commercial-row';
 return mod(seed,7)===0?'apartment':'residential';
}
/** A point-normalized gable prism, ridge running along Z. */
export const GABLE_VERTICES=[
 -.5,-.5,-.5, .5,-.5,-.5, 0,.5,-.5,
 -.5,-.5,.5, .5,-.5,.5, 0,.5,.5,
];
export const GABLE_INDICES=[0,2,1,3,4,5,0,4,3,0,1,4,0,5,2,0,3,5,1,5,4,1,2,5];

export function buildArchitecture(district:string,x:number,z:number,seed:number,detail=true,arterial=false):Architecture{
 const style=architectureStyle(district,seed,arterial),boxes:Piece[]=[],roofs:Piece[]=[];
 const put=(p:P,s:P,c:string,window=false)=>boxes.push({p,s,c,...(window?{window:true}:{})});
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,window=false)=>put([x,y,z],[w,h,d],c,window);
 const roof=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>roofs.push({p:[x,y,z],s:[w,h,d],c});
 const brick=(i=0)=>BRICK[mod(seed+i+(district==='york'?1:district==='east-york'?3:district==='scarborough'?2:0),BRICK.length)],trim=(i=0)=>TRIM[mod(seed+i,TRIM.length)];
 const glazing=(i=0)=>GLASS[mod(seed+i,GLASS.length)];
 const pane=(x:number,y:number,z:number,w:number,h:number,d:number,i=0)=>box(x,y,z,w,h,d,glazing(i),true);
 const base=(x:number,z:number,w:number,d:number,h:number,color:string)=>box(x,.13+h/2,z,w,h,d,color);
 // All four elevations are modeled so that rotating the existing camera works.
 const facade=(bx:number,bz:number,w:number,d:number,y:number,h:number,columns:number,glass:boolean,i:number)=>{
  for(const sign of [-1,1]){
   for(let col=0;col<columns;col++){const step=w/columns,a=-w/2+step*(col+.5);pane(bx+a,y,bz+sign*(d/2+.025),step*(glass?.79:.52),h,.07,i+col);}
   const sides=Math.max(2,Math.round(columns*d/w)),step=d/sides;
   for(let col=0;col<sides;col++)pane(bx+sign*(w/2+.025),y,bz-d/2+step*(col+.5),.07,h,step*(glass?.79:.5),i+col+1);
  }
 };
 const parapet=(bx:number,bz:number,w:number,d:number,y:number,c:string)=>{
  for(const s of [-1,1]){box(bx,y,bz+s*d/2,w+.22,.27,.18,c);box(bx+s*w/2,y,bz,.18,.27,d,c);}
 };
 const mechanical=(bx:number,bz:number,w:number,d:number,y:number,i:number)=>{
  box(bx-w*.19,y+.35,bz+d*.2,1.35,.65,1.15,'#777f7e');
  box(bx+w*.19,y+.61,bz-d*.2,1.2,1.18,1.4,'#9da29a');
  if(detail){for(const a of [-.35,0,.35])box(bx-w*.19+a,y+.69,bz+d*.2,.12,.04,.86,'#3b494c');if(i%2===0)box(bx,y+.12,bz-d*.28,2.1,.16,1.35,'#45656d');}
 };
 if(style==='commercial-row'){
  // Individually coloured narrow masonry properties, rather than one monolithic shop.
  const count=3,step=3.65,d=8.6,bz=z+10.8;
  for(let j=0;j<count;j++){
   const bx=x+12+(j-1)*step,w=step-.035,storeys=2+mod(seed+j,3)%2,h=storeys*2.05+.65,c=brick(j*2),t=trim(j),a=AWNING[mod(seed+j,AWNING.length)];
   base(bx,bz,w,d,h,c);
   box(bx,h+.18,bz,w+.12,.27,d+.14,t);box(bx,h+.4,bz+d/2,w+.12,.3,.24,c);
   box(bx,2.11,bz+d/2+.075,w-.09,.23,.13,t);
   for(const sign of [-1,1]){
    const fz=bz+sign*(d/2+.04);
    box(bx,1.17,fz,w-.36,1.93,.13,'#394b4b');
    pane(bx-.58,1.22,fz+sign*.08,1.36,1.38,.06,j);
    box(bx+.89,1.15,fz+sign*.10,.83,1.92,.065,'#304744');
    pane(bx+.89,1.4,fz+sign*.14,.61,1.15,.04,j+2);
    box(bx,2.48,fz+sign*.08,w-.28,.48,.13,a);
    if(detail){box(bx,2.2,fz+sign*.34,w-.36,.14,.63,a);box(bx,1.22,fz+sign*.13,.065,1.37,.07,t);}
    for(let f=1;f<storeys;f++)for(const offset of [-.84,.84]){
     const yy=1.52+f*2.05;
     box(bx+offset,yy,fz,.92,1.5,.10,t);
     pane(bx+offset,yy,fz+sign*.06,.7,1.23,.055,f+j);
     if(detail){box(bx+offset,yy+.78,fz+sign*.09,1.03,.14,.18,t);box(bx+offset,yy-.7,fz+sign*.11,1.06,.13,.22,t);}
    }
   }
   if(detail)for(const s of [-1,1]){box(bx+s*(w/2-.10),h/2,bz+d/2+.08,.17,h,.17,c);if((j===0&&s===-1)||(j===count-1&&s===1))for(let f=1;f<storeys;f++)pane(bx+s*(w/2+.03),1.52+f*2.05,bz, .07,1.24,1.05,j+f);}
   if(j===1)mechanical(bx,bz,w,d,h+.43,seed);
  }
  box(x+12,.10,z+16.4,11.1,.05,1.6,'#d1c6b1');
  // Decorative planters behind the through-walkway.
  for(const a of [7,17]){box(x+a,.34,z+16.55,.9,.46,.8,'#777c71');box(x+a,.63,z+16.55,.8,.35,.7,'#557753');}
 }else if(style==='office'||style==='condominium'){
  const bx=x+12,bz=z+11.8,podiumW=11.5,podiumD=9.8,podiumH=3.05;
  const condo=style==='condominium',w=(condo?7.2:7.8)+mod(seed,4)*.27,d=(condo?6.8:7.2)+mod(seed,3)*.3,floors=condo?6+mod(seed,4):7+mod(seed,4),floor=1.85,h=podiumH+floors*floor;
  base(bx,bz,podiumW,podiumD,podiumH,condo?'#a6aca5':'#798789');
  facade(bx,bz,podiumW,podiumD,1.55,2,5,true,seed);
  box(bx,podiumH+.08,bz,podiumW+.2,.26,podiumD+.2,'#e4dfd3');
  const towerColor=condo?['#b9c6c4','#a1b3b4','#c1c3b9'][mod(seed,3)]:glazing(2);
  box(bx,podiumH+floors*floor/2+.13,bz,w,floors*floor,d,towerColor);
  for(let f=0;f<floors;f++){
   const yy=podiumH+(f+.5)*floor+.13;
   if(detail)facade(bx,bz,w,d,yy,1.32,4,true,f);
   else facade(bx,bz,w,d,yy,1.32,2,true,f);
   if(condo||f%2===0){
    const extra=condo?.70:.13,c=condo?'#d9dcd3':'#a8b6b8';
    box(bx,yy-.82,bz,w+extra,.15,d+extra,c);
    if(detail&&condo&&f%2===0){for(const sign of [-1,1]){box(bx,yy-.4,bz+sign*(d/2+.32),w-.38,.38,.08,'#718f97');box(bx+sign*(w/2+.32),yy-.4,bz,.08,.38,d-.38,'#718f97');}}
   }
  }
  box(bx,h+.17,bz,w+.24,.3,d+.24,'#d0d9d5');
  box(bx-.45,h+.85,bz, w*.62,1.13,d*.58,'#a3ada9');
  if(detail&&mod(seed,3)===0){box(bx+w*.31,h+.39,bz+d*.29,w*.18,.12,d*.30,'#6c8c65');box(bx+w*.31,h+.49,bz-d*.18,w*.17,.18,d*.36,'#526977');}
  mechanical(bx-.45,bz,w*.62,d*.58,h+1.42,seed);
 }else if(style==='apartment'){
  const bx=x+12,bz=z+11.7,w=10.8,d=8.2,floors=4+mod(seed,3),h=floors*1.95;
  base(bx,bz,w,d,h,brick());
  for(let f=0;f<floors;f++){
   const yy=1.06+f*1.95;
   facade(bx,bz,w,d,yy,1.23,4,false,f);
   if(f>0){for(const s of [-1,1]){box(bx,yy-.66,bz+s*(d/2+.22),w-.6,.16,.48,trim());if(detail)box(bx,yy-.40,bz+s*(d/2+.45),w-.8,.35,.08,'#7b8e8b');}}
  }
  box(bx,h+.15,bz,w+.24,.33,d+.24,trim());parapet(bx,bz,w,d,h+.37,brick(1));mechanical(bx,bz,w,d,h+.35,seed);
 }else{
  // Detached houses with actual pitched roofs, brickwork, chimneys and porches.
  for(const [j,[dx,dz]] of [[8.55,8.35],[15.45,8.35],[8.55,14.15],[15.45,14.15]].entries()){
   const bx=x+dx,bz=z+dz,w=4.55,d=4.7,h=mod(seed+j,3)===0?3.05:4.15,c=brick(j*2),t=trim(j),rc=SHINGLE[mod(seed+j,SHINGLE.length)],rh=1.25+mod(seed+j,2)*.28;
   base(bx,bz,w,d,h,c);
   box(bx,h+.13,bz,w+.25,.17,d+.28,t);roof(bx,h+.2+rh/2,bz,w+.35,rh,d+.39,rc);
   box(bx+w*.31,h+rh*.65,bz-d*.19,.4,1.4,.43,brick(j+3));
   for(const sign of [-1,1]){
    const fz=bz+sign*(d/2+.035);
    box(bx-.95,1.48,fz,1.35,1.35,.09,t);pane(bx-.95,1.48,fz+sign*.055,1.12,1.12,.055,j);
    box(bx+1.05,1.06,fz,.85,1.85,.09,'#404c47');
    if(h>3.5){for(const a of [-1,.95]){box(bx+a,h-.78,fz,1.04,1.14,.075,t);pane(bx+a,h-.78,fz+sign*.045,.81,.92,.055,j+2);}}
    if(detail){for(const a of [-.95,1.05])box(bx+a,2.19,fz+sign*.07,1.40,.1,.16,t);pane(bx+sign*(w/2+.045),1.5,bz,.07,1.1,1.35,j+1);}
   }
   box(bx+1,.17,bz+d/2+.34,1.48,.22,.7,'#c3b9a8');
   box(bx+1,2.22,bz+d/2+.33,1.65,.15,.78,rc);
   for(const a of [.32,1.68])box(bx+a,1.22,bz+d/2+.63,.10,1.9,.1,t);
   if(detail){box(bx-.95,1.48,bz+d/2+.10,.07,1.1,.045,t);box(bx-.95,.53,bz+d/2+.2,1.38,.21,.25,'#586f51');box(bx-.95,.23,bz+d/2+.44,1.5,.18,.38,'#8c9b72');}
  }
 }
 return {boxes,roofs,style};
}
