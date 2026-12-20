'use client';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {metricCabin,cabinSeatedPosition,type CabinSeat} from '@/lib/game/metric-cabin';
import {boardSign,type TransitState} from '@/lib/game/transit-interiors';
import {LINES} from '@/lib/game/transit';
import {npcAppearance} from '@/lib/game/characters';
import RealisticHuman from '../RealisticHuman';
import {SceneEnvironment} from '../PhotorealAssets';
import {Sign} from './TransitKit';

type V=[number,number,number];
type Part={p:V;s:V;c:string;kind:'shell'|'vinyl'|'metal'|'fabric'|'rubber'|'light'|'yellow'|'glass';yaw?:number;rx?:number;rz?:number;rounded?:boolean;tube?:boolean};
const C={panel:'#deded9',molding:'#aeb5b3',red:'#a71932',blue:'#1b5488',metal:'#b7bec2',dark:'#313739',rail:'#e9b923',floor:'#646a6b',black:'#202528'};
function grain(kind:'vinyl'|'fabric'){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const g=canvas.getContext('2d')!;g.fillStyle=kind==='fabric'?'#cbcbcb':'#b4b4b4';g.fillRect(0,0,128,128);let seed=257;
 for(let i=0;i<128*128;i++){seed=(1664525*seed+1013904223)>>>0;const v=kind==='fabric'?150+(seed%85):112+(seed%92);g.fillStyle='rgb('+v+','+v+','+v+')';g.fillRect(i%128,Math.floor(i/128),1,1);}
 if(kind==='fabric'){for(let n=0;n<128;n+=3){g.fillStyle='#ffffff19';g.fillRect(n,0,1,128);g.fillRect(0,n,128,1)}}
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;return map;
}
function Batch({parts,kind,rounded,tube}:{parts:Part[];kind:Part['kind'];rounded:boolean;tube:boolean}){
 const ref=useRef<THREE.InstancedMesh>(null),geometry=useMemo(()=>tube?new THREE.CylinderGeometry(1,1,1,16):rounded?new RoundedBoxGeometry(1,1,1,3,.07):new THREE.BoxGeometry(1,1,1),[rounded,tube]);
 const map=useMemo(()=>kind==='fabric'||kind==='vinyl'?grain(kind):null,[kind]);
 const material=useMemo(()=>new THREE.MeshStandardMaterial({color:'#ffffff',map,metalness:kind==='metal'?.75:0,roughness:kind==='metal'?.27:kind==='fabric'?.94:kind==='glass'?.12:kind==='shell'?.42:.73,transparent:kind==='glass',opacity:kind==='glass'?.16:1,depthWrite:kind!=='glass',emissive:kind==='light'?'#fff8e5':'#000000',emissiveIntensity:kind==='light'?1.18:0,envMapIntensity:kind==='metal'?.85:.35}),[kind,map]);
 useEffect(()=>{const mesh=ref.current;if(!mesh)return;const matrix=new THREE.Matrix4();for(let n=0;n<parts.length;n++){const p=parts[n];matrix.compose(new THREE.Vector3(...p.p),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx||0,p.yaw||0,p.rz||0)),new THREE.Vector3(...p.s));mesh.setMatrixAt(n,matrix);mesh.setColorAt(n,new THREE.Color(p.c));}mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere()},[parts]);
 useEffect(()=>()=>{geometry.dispose();material.dispose();map?.dispose()},[geometry,material,map]);
 return <instancedMesh ref={ref} args={[geometry,material,parts.length]} dispose={null}/>;
}
function Parts({parts}:{parts:Part[]}){const groups=useMemo(()=>{const m=new Map<string,Part[]>();for(const p of parts){const k=p.kind+':'+!!p.rounded+':'+!!p.tube;const a=m.get(k)||[];a.push(p);m.set(k,a)}return [...m]},[parts]);return <>{groups.map(([k,p])=><Batch key={k} parts={p} kind={p[0].kind} rounded={!!p[0].rounded} tube={!!p[0].tube}/>)}</>}
function box(parts:Part[],p:V,s:V,c:string,kind:Part['kind']='shell',opts:Partial<Part>={}){parts.push({p,s,c,kind,...opts})}
function pipe(parts:Part[],a:V,b:V,r:number,c:string,kind:Part['kind']='metal'){
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start),pos=start.add(end).multiplyScalar(.5),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize()),euler=new THREE.Euler().setFromQuaternion(q);
 box(parts,pos.toArray() as V,[r,dir.length(),r],c,kind,{tube:true,rx:euler.x,yaw:euler.y,rz:euler.z});
}
function seating(seats:CabinSeat[],train:boolean){
 const p:Part[]=[];
 for(const s of seats){
  const co=Math.cos(s.rotation),si=Math.sin(s.rotation),at=(x:number,y:number,z:number):V=>[s.x+x*co+z*si,s.floor+y,s.z-x*si+z*co];
  const fabric=s.priority?C.blue:C.red,w=s.width,d=s.depth;
  const form=(a:V,b:V,c:string,k:Part['kind'],rounded=true,rx?:number)=>box(p,at(...a),b,c,k,{rounded,yaw:s.rotation,rx});
  // Grey molded shell, separate upholstered cushion and angled back, chromed supporting bracket.
  form([0,.425,0],[w+.016,.068,d+.035],C.dark,'shell');
  form([0,.465,.012],[w-.018,.060,d-.03],fabric,'fabric');
  form([0,.737,-d*.48],[w+.012,.50,.072],train?'#b9bcba':'#939b9c','shell',true,-.08);
  form([0,.736,-d*.39],[w-.024,.43,.047],fabric,'fabric',true,-.08);
  if(train){
   form([0,.22,-.06],[w*.9,.34,.32],'#acb2b0','shell');
   form([0,.07,0],[w*.95,.05,.37],'#525858','rubber');
  }else{
   pipe(p,at(-w*.29,.05,-.06),at(-w*.29,.40,-.06),.024,C.metal);
   pipe(p,at(w*.29,.05,-.06),at(w*.29,.40,-.06),.024,C.metal);
   // Passenger grip molded into each seatback, unlike a full bench wall.
   pipe(p,at(-w*.34,.99,-d*.48),at(w*.34,.99,-d*.48),.016,'#6c7475','rubber');
  }
 }
 return p;
}
function cabinFloorParts(t:TransitState){
 const m=metricCabin(t.mode,t.legs[t.index].line),p:Part[]=[],w=m.width,l=m.length,h=m.height,hw=w/2,hl=l/2,bus=t.mode==='bus';
 if(bus){
  box(p,[0,-.055,(m.rearStart+hl)/2],[w,.11,hl-m.rearStart],C.floor,'vinyl');
  box(p,[0,.13,m.rearStart],[w,.26,.36],C.floor,'vinyl');
  box(p,[0,.27,(-hl+m.rearStart-.18)/2],[w,.22,hl+m.rearStart-.18],C.floor,'vinyl');
  box(p,[0,.269,m.rearStart+.18],[w,.033,.04],'#e8cd45','yellow');
  box(p,[0,.391,m.rearStart-.18],[w,.026,.04],'#e8cd45','yellow');
  // Wheel housings and rear aisle step, not floating seats.
  for(const side of [-1,1])box(p,[side*.90,.21,-3.55],[.53,.39,1.35],'#5b6161','shell',{rounded:true});
 }else{
  box(p,[0,-.045,0],[w,.09,l],C.floor,'vinyl');
  if(t.legs[t.index].line!=='2')box(p,[0,.005,0],[.025,.007,l-.1],'#c3433b','vinyl');
 }
 for(const d of m.doors){
  box(p,[d.side*(hw-.13),.008,d.z],[.26,.022,d.width],'#b9bdb9','metal');box(p,[d.side*(hw-.26),.014,d.z],[.04,.016,d.width],'#e4c13a','yellow');
 }
 const rail=bus?C.rail:C.metal,railKind=bus?'yellow':'metal';
 for(const v of m.poles){pipe(p,[v.x,v.floor+.025,v.z],[v.x,h-.16,v.z],.023,rail,railKind);box(p,[v.x,v.floor+.02,v.z],[.09,.04,.09],C.metal,'metal',{rounded:true})}
 for(const x of [-.62,.62]){
  pipe(p,[x,h-.23,-hl+.44],[x,h-.23,hl-.44],.021,rail,railKind);
  for(let z=-hl+1;z<hl-.5;z+=2.15){
   pipe(p,[x,h-.23,z],[x,h-.05,z],.016,rail,railKind);
   // TTC hanging triangular handles; silver subway rails, yellow bus grips.
   const y=h-.43;pipe(p,[x-.09,y,z],[x+.09,y,z],.012,bus?C.rail:'#727773',bus?'yellow':'rubber');pipe(p,[x-.09,y,z],[x,y+.13,z],.012,bus?C.rail:'#727773',bus?'yellow':'rubber');pipe(p,[x+.09,y,z],[x,y+.13,z],.012,bus?C.rail:'#727773',bus?'yellow':'rubber');
  }
 }
 return p;
}
function wall(t:TransitState,side:number){
 const m=metricCabin(t.mode,t.legs[t.index].line),p:Part[]=[],hw=m.width/2,hl=m.length/2,h=m.height,bus=t.mode==='bus';
 const doors=m.doors.filter(d=>d.side===side),gaps=doors.map(d=>[d.z-d.width/2,d.z+d.width/2]).sort((a,b)=>a[0]-b[0]);let start=-hl;
 const ranges:number[][]=[];for(const [a,b]of gaps){if(a>start)ranges.push([start,a]);start=b;}if(start<hl)ranges.push([start,hl]);
 for(const [lo,hi]of ranges){
  const len=hi-lo,z=(hi+lo)/2;
  box(p,[side*hw,.46,z],[.07,.92,len],C.panel,'shell',{rounded:true});
  box(p,[side*(hw-.012),.085,z],[.038,.17,len],'#656c6b','rubber');box(p,[side*(hw-.025),.91,z],[.044,.08,len],C.molding,'shell');
  const n=Math.max(1,Math.round(len/(bus?1.42:1.85))),step=len/n;
  for(let i=0;i<n;i++){
   const wz=lo+step*(i+.5),ww=step-.09; if(ww<.10)continue;
   // Real window apertures, separate rubber gasket and slightly reflective glass.
   box(p,[side*(hw-.017),1.01,wz],[.067,.095,ww],C.dark,'rubber',{rounded:true});
   box(p,[side*(hw-.017),1.94,wz],[.067,.087,ww],C.dark,'rubber',{rounded:true});
   for(const q of [-1,1])box(p,[side*(hw-.017),1.47,wz+q*(ww/2-.032)],[.072,.92,.067],C.dark,'rubber',{rounded:true});
   box(p,[side*(hw+.018),1.47,wz],[.024,.83,ww-.13],'#a6c8d1','glass');
   if(bus)box(p,[side*(hw-.03),1.51,wz],[.055,.04,ww],C.dark,'rubber');
  }
  for(let i=0;i<=n;i++)box(p,[side*hw,1.5,lo+i*step],[.076,1.15,.10],C.panel,'shell',{rounded:true});
 }
 // Shoulder panels have distinct sloping faces, lowering ceiling beside windows.
 box(p,[side*hw,2.10,0],[.075,.34,m.length],C.panel,'shell',{rounded:true});
 box(p,[side*(hw-.15),h-.15,0],[.39,.15,m.length],C.panel,'shell',{rz:side*-.38,rounded:true});
 for(const d of doors){
  for(const k of [-1,1])box(p,[side*(hw-.01),1.09,d.z+k*d.width/2],[.09,2.18,.09],C.metal,bus?'rubber':'metal',{rounded:true});
  box(p,[side*(hw-.014),2.08,d.z],[.09,.18,d.width],C.panel,'shell',{rounded:true});
 }
 return p;
}
function MetricDoor({side,z,width,t,open}:{side:number;z:number;width:number;t:TransitState;open:boolean}){
 const bus=t.mode==='bus',hw=metricCabin(t.mode,t.legs[t.index].line).width/2,groups=[useRef<THREE.Group>(null),useRef<THREE.Group>(null)] as const;
 useFrame((_,dt)=>{groups.forEach((ref,i)=>{if(ref.current)ref.current.position.z=THREE.MathUtils.damp(ref.current.position.z,z+(i?1:-1)*(open?width*.69:width*.25),9,dt)})});
 const p=useMemo(()=>{const a:Part[]=[],x=side*(hw-.01),w=width/2-.012;box(a,[x,.42,0],[.076,.84,w],bus?C.dark:C.metal,bus?'rubber':'metal',{rounded:true});for(const k of [-1,1])box(a,[x,1.46,k*(w/2-.027)],[.079,1.16,.06],C.dark,'rubber',{rounded:true});for(const yy of [.91,2.00])box(a,[x,yy,0],[.075,.10,w],C.dark,'rubber',{rounded:true});box(a,[x-side*.012,1.46,0],[.028,.98,w-.13],'#abc5cc','glass');if(bus)pipe(a,[x-side*.08,.65,0],[x-side*.08,1.32,0],.016,C.rail,'yellow');return a},[hw,side,width,bus]);
 return <>{groups.map((r,i)=><group key={i} ref={r} position={[0,0,z+(i?1:-1)*width*.25]}><Parts parts={p}/></group>)}</>;
}
function CabinViewOutside({t}:{t:TransitState}){
 const g=useRef<THREE.Group>(null),bus=t.mode==='bus',parts=useMemo(()=>{const p:Part[]=[];
 for(const side of [-1,1])for(let i=0;i<10;i++){const z=i*7-34;
  if(bus){box(p,[side*4,-.35,z],[4,.3,6.95],'#92918a','vinyl');box(p,[side*7.2,2.45,z],[4.2,4.9,6.6],i%3===0?'#a16f54':'#b3af9f','shell');for(let y=1.3;y<4.9;y+=1.65)for(let k=-2;k<=2;k++)box(p,[side*5.06,y,z+k*1.1],[.035,.72,.67],'#49606a','glass');}
  else{box(p,[side*3.15,1.4,z],[.15,3.8,6.98],t.stage==='riding'?'#283032':'#a19c91','shell');if(t.stage==='riding')box(p,[side*3.06,2.15,z],[.05,.08,1.8],'#e5dfbe','light');else box(p,[side*3.04,1.15,z],[.055,.23,6.96],'#a32c2c','shell');}
 }return p},[bus,t.stage]);
 useFrame((_,dt)=>{if(g.current&&t.stage==='riding')g.current.position.z=(g.current.position.z+dt*(bus?4.5:7.5))%7});return <group ref={g}><Parts parts={parts}/></group>;
}
export default function MetricCabin({t,minutes,cabinView,quality}:{t:TransitState;minutes:number;cabinView:boolean;quality:boolean}){
 const line=t.legs[t.index].line,m=metricCabin(t.mode,line),bus=t.mode==='bus',t1=!bus&&line==='2',hw=m.width/2,hl=m.length/2,h=m.height,{camera}=useThree();
 const a=useRef<THREE.Group>(null),b=useRef<THREE.Group>(null),open=t.stage==='boarding'||t.stage==='arrival'&&(!bus||t.requested);
 const seats=useMemo(()=>seating(m.seats,!bus),[m,bus]),floor=useMemo(()=>cabinFloorParts(t),[m,line]),left=useMemo(()=>wall(t,-1),[m,line]),right=useMemo(()=>wall(t,1),[m,line]);
 const ceiling=useMemo(()=>{const p:Part[]=[];box(p,[0,h+.025,0],[m.width,.08,m.length],C.panel,'shell',{rounded:true});for(const side of [-1,1]){
   box(p,[side*(hw-.27),h-.10,0],[.38,.16,m.length],'#c5cbc7','shell',{rounded:true});
   for(let z=-hl+1.10;z<hl-.5;z+=2.28){box(p,[side*.51,h-.068,z],[.20,.07,2.14],'#c4cac7','shell',{rounded:true});box(p,[side*.51,h-.108,z],[.166,.030,2.01],'#fcfcf4','light',{rounded:true});}
  }
  for(let z=-hl+.8;z<hl-.8;z+=2.3){box(p,[0,h-.04,z],[.23,.055,.61],'#b8bdbc','shell',{rounded:true});for(let j=-4;j<=4;j++)box(p,[0,h-.073,z+j*.057],[.19,.013,.019],'#6e7878','rubber');}
  return p},[m]);
 const ends=useMemo(()=>{const p:Part[]=[];
 if(bus){
  box(p,[0,.94,-hl],[m.width,1.88,.12],C.panel,'shell',{rounded:true});box(p,[0,2.09,-hl],[m.width,.18,.12],C.panel,'shell',{rounded:true});
  box(p,[0,1.76,-hl+.065],[1.80,.48,.04],C.dark,'rubber',{rounded:true});box(p,[0,1.76,-hl+.09],[1.68,.40,.022],'#5b737c','glass');
  box(p,[0,.47,hl],[m.width,.94,.13],C.panel,'shell');box(p,[0,2.12,hl],[m.width,.44,.11],C.panel,'shell');box(p,[0,1.52,hl],[m.width,1.06,.03],'#b9d2d9','glass');
  box(p,[.86,.34,4.76],[.60,.68,.68],C.dark,'shell',{rounded:true});box(p,[.86,.77,4.75],[.48,.16,.52],C.dark,'rubber',{rounded:true});box(p,[.86,1.13,5.18],[.68,.20,.45],'#3f4648','shell',{rounded:true});box(p,[.32,1.11,4.78],[.045,2.15,.76],'#c6dbe0','glass');box(p,[.3,.55,4.78],[.05,1.05,.76],C.dark,'shell',{rounded:true});
  pipe(p,[-.78,0,4.05],[-.78,2.19,4.05],.021,C.rail,'yellow');box(p,[-.78,1.26,4.05],[.17,.30,.14],'#2b9664','shell',{rounded:true});box(p,[-.78,1.29,3.963],[.125,.20,.03],C.dark,'rubber',{rounded:true});
 }else for(const z of [-hl,hl]){
  const s=Math.sign(z);
  for(const side of [-1,1])box(p,[side*(hw+.38)/2,1.12,z],[hw-.38,2.24,.12],C.panel,'shell',{rounded:true});
  if(t1){box(p,[0,1.10,z],[.77,2.20,.09],'#b82031','shell',{rounded:true});box(p,[0,1.52,z-s*.052],[.43,.67,.025],'#242c30','rubber',{rounded:true});box(p,[0,1.52,z-s*.068],[.36,.59,.012],'#54717e','glass');box(p,[.29,.95,z-s*.058],[.06,.12,.038],C.metal,'metal',{rounded:true});}
  else{for(let n=0;n<8;n++){const zz=z+s*n*.12;box(p,[0,2.08,zz],[.83,.135,.062],'#666d6e','rubber');for(const side of [-1,1])box(p,[side*.45,1.02,zz],[.06,2.05,.062],'#666d6e','rubber');}box(p,[0,-.04,z+s*.6],[.83,.08,1.2],C.floor,'vinyl');box(p,[0,1.05,z+s*1.20],[.83,2.1,.04],'#b2b7b4','shell');}
 }
 return p},[m,bus,t1]);
 useFrame(()=>{if(a.current)a.current.visible=cabinView||camera.position.x>=0;if(b.current)b.current.visible=cabinView||camera.position.x<=0});
 const sign=boardSign(t),doorSide=-1,lineInfo=LINES.find(l=>l.id===line);
 const npcs=m.seats.filter(s=>!s.id.startsWith('seat-')&&((s.x>.55&&s.z<-1.8&&s.z>-4.9)||(s.x>.55&&s.z>1.4&&s.z<2.1))).filter((_,i)=>i%4===0).slice(0,quality?3:1);
 return <>{quality&&<SceneEnvironment/>}<hemisphereLight args={['#fffef8','#a7a8a7',.80]}/>{(quality?[-hl*.7,-hl*.34,0,hl*.34,hl*.7]:[-hl*.48,hl*.48]).map(z=><pointLight key={z} position={[0,h-.32,z]} color="#fffaf0" intensity={3.6} distance={4} decay={2}/>)}<CabinViewOutside t={t}/><Parts parts={floor}/><Parts parts={seats}/>
 <group visible={cabinView}><Parts parts={ceiling}/></group><Parts parts={ends}/>
 {[-1,1].map((side,i)=><group key={side} ref={i?b:a}><Parts parts={i?right:left}/>{m.doors.filter(d=>d.side===side).map(d=><MetricDoor key={d.z} {...d} t={t} open={open&&side===doorSide}/>)}<Sign text="Priority seating" sub="Please offer this seat" position={[side*(hw-.07),2.055,bus?2.55:5.4]} rotation={[0,-side*Math.PI/2,0]} width={bus?.68:.83} height={.19} background="#265a89"/>{!bus&&<Sign text={t1?'BLOOR–DANFORTH':'YONGE–UNIVERSITY'} route={t} position={[side*(hw-.09),2.12,0]} rotation={[0,-side*Math.PI/2,0]} width={2.2} height={.18} background={t1?'#e7e9e6':'#354044'} color={t1?'#242b2b':'#f7f7f1'}/>}</group>)}
 <group visible={cabinView||camera.position.y<2.7}><Sign text={sign.name} sub={t.requested?'STOP REQUESTED':t1?'LINE 2 • NEXT STATION':'NEXT STOP'} position={[0,h-.18,-hl+.16]} width={bus?1.12:1.30} height={.18} color="#f3be51" background="#202523"/></group>
 {bus&&<><Sign text="WATCH YOUR STEP" position={[0,.20,m.rearStart+.194]} width={.78} height={.11} color="#fff1a6" background="#313739"/><Sign text="PRESTO" sub="Tap below" position={[-.78,1.29,3.94]} rotation={[0,Math.PI,0]} width={.125} height={.18} background="#1e8558"/><Sign text={t.requested?'STOP REQUESTED':'STOP'} position={[-hw+.04,1.40,-.83]} rotation={[0,Math.PI/2,0]} width={.21} height={.16} background="#b6212b"/><mesh position={[.86,1.31,5.02]} rotation={[-Math.PI/3,0,0]}><torusGeometry args={[.205,.025,8,24]}/><meshStandardMaterial color={C.black} roughness={.7}/></mesh><group position={[.86,.17,4.62]}><RealisticHuman sheltered scale={1} appearance={npcAppearance(391)} action="sit" seatHeight={.56} minutes={minutes}/></group></>}
 {npcs.map((s,i)=><group key={s.id} position={cabinSeatedPosition(s)} rotation={[0,s.rotation,0]}><RealisticHuman sheltered scale={1} appearance={npcAppearance(241+i*11)} action="sit" seatHeight={.49} minutes={minutes}/></group>)}
 </>;
}
