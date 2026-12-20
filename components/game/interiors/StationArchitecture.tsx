'use client';
import {useMemo,useEffect,useRef,useState} from 'react';
import {useFrame,type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {stationDesign,centerPlatform} from '@/lib/game/station-profiles';
import {transitStop,transitPosition,STATION_DOOR_Z,type TransitState} from '@/lib/game/transit-interiors';
import {LINES} from '@/lib/game/transit';
import type {KitPart} from '@/lib/game/transit-kit';
import {KitParts,Sign,PlatformTrain} from './TransitKit';
import {DetailFallback,DetailInstances,SceneEnvironment} from '../PhotorealAssets';

function Surface({position,rotation=[0,0,0],size,color,kind='tile',repeat=[1,1]}:{position:[number,number,number];rotation?:[number,number,number];size:[number,number];color:string;kind?:'tile'|'stone'|'brick'|'asphalt'|'tactile';repeat?:[number,number]}){
 const maps=useMemo(()=>{const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d')!,n=document.createElement('canvas');n.width=n.height=256;const bump=n.getContext('2d')!;const rng=(i:number)=>((Math.sin(i*71.31)*93743)%1+1)%1;ctx.fillStyle=color;ctx.fillRect(0,0,256,256);bump.fillStyle='#b3b3b3';bump.fillRect(0,0,256,256);
  if(kind==='tile'||kind==='brick'){const rows=kind==='brick'?4:2;for(let j=0;j<rows;j++)for(let i=-1;i<3;i++){const x=i*128+(kind==='brick'&&j%2?64:0),y=j*256/rows;ctx.fillStyle='#777974';ctx.fillRect(x,y,128,256/rows);ctx.fillStyle=color;ctx.fillRect(x+2,y+2,124,256/rows-4);ctx.fillStyle='rgba(255,255,255,.19)';ctx.fillRect(x+2,y+2,124,2);bump.fillStyle='#555555';bump.fillRect(x,y,128,256/rows);bump.fillStyle='#b9b9b9';bump.fillRect(x+2,y+2,124,256/rows-4);}}
  if(kind==='tactile'){for(let y=16;y<256;y+=32)for(let x=16;x<256;x+=32){ctx.fillStyle='#8c6c18';ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f5d353';ctx.beginPath();ctx.arc(x-1,y-2,8,0,Math.PI*2);ctx.fill();bump.fillStyle='#efefef';bump.beginPath();bump.arc(x,y,8,0,Math.PI*2);bump.fill();}}
  for(let i=0;i<6000;i++){const x=rng(i*2)*256,y=rng(i*2+1)*256;ctx.fillStyle=i%2?'rgba(0,0,0,.13)':'rgba(255,255,255,.14)';ctx.fillRect(x,y,kind==='stone'||kind==='asphalt'?2:1,1);}
  const tex=new THREE.CanvasTexture(c),height=new THREE.CanvasTexture(n);tex.colorSpace=THREE.SRGBColorSpace;for(const t of [tex,height]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=8;}return {tex,height};},[color,kind,repeat[0],repeat[1]]);
 useEffect(()=>()=>{maps.tex.dispose();maps.height.dispose()},[maps]);
 return <mesh position={position} rotation={rotation} receiveShadow><planeGeometry args={size}/><meshStandardMaterial map={maps.tex} bumpMap={maps.height} bumpScale={kind==='brick'?.025:.009} roughness={kind==='tile'?.41:kind==='stone'?.62:.88} side={THREE.DoubleSide}/></mesh>;
}
const box=(p:KitPart['p'],s:KitPart['s'],c:string,finish:KitPart['finish']='matte'):KitPart=>({p,s,c,finish});
const white='#eae9e1',black='#242a2d',silver='#a7adae';
function EntranceFacade({t,onEnter}:{t:TransitState;onEnter?:(e:ThreeEvent<MouseEvent>)=>void}){
 const left=useRef<THREE.Group>(null),right=useRef<THREE.Group>(null);
 useFrame((_,dt)=>{const pos=transitPosition(t),open=!t.outsideExit&&Math.abs(pos[0])<1.65&&Math.abs(pos[1]-STATION_DOOR_Z)<2.55;
  if(left.current)left.current.position.x=THREE.MathUtils.damp(left.current.position.x,open?-1.65:-.55,10,dt);
  if(right.current)right.current.position.x=THREE.MathUtils.damp(right.current.position.x,open?1.65:.55,10,dt);
 });
 const stop=transitStop(t),profile=stationDesign(stop.id,stop.name),pavilion=profile.entrance==='pavilion',mall=profile.entrance==='mall',width=pavilion?14:21,height=pavilion?4.7:9;
 const details=useMemo(()=>{const p:KitPart[]=[box([0,height-.12,-5.85],[width,.34,7.5],pavilion?'#a1a5a5':'#babcb9'),box([0,3.75,-2.15],[width,.54,.4],black),box([0,3.2,-2.07],[6.6,.19,.52],silver,'metal'),box([0,.13,-2.1],[width,.20,.5],silver)];
  for(const side of [-1,1]){p.push(box([side*(width/2-.3),height/2,-2.18],[.45,height,.55],pavilion?'#755a4e':'#b8b7b1'));for(let x=1.5;x<width/2-.4;x+=1.9)p.push(box([side*x,1.81,-2.17],[.065,3.45,.15],silver,'metal'));p.push(box([side*1.15,1.45,-2.08],[.11,2.9,.18],silver,'metal'));}

  for(const x of [-4.4,4.4])p.push(box([x,1.15,-1.91],[.26,.1,.45],silver,'metal'));
  if(!pavilion)for(let y=4.65;y<15;y+=2.55)for(let x=-width/2+.75;x<width/2;x+=1.7)p.push(box([x,y,-2.2],[1.47,1.91,.19],'#637b89'));
  for(let x=-12;x<=12;x+=12){p.push(box([x,.10,4.9],[10,.2,.12],'#e1e0d6'),box([x===0?10:x,2.2,4.4],[.09,4.4,.09],black,'metal'),box([x===0?10:x,4.42,4.4],[.48,.1,.62],black));}
  return p;},[pavilion,mall,width,height]);
 return <><SceneEnvironment outdoor/><Surface position={[0,-.018,0]} rotation={[-Math.PI/2,0,0]} size={[40,26]} color="#a9aaa4" kind="stone" repeat={[20,13]}/><Surface position={[0,.001,10]} rotation={[-Math.PI/2,0,0]} size={[40,9]} color="#474b4e" kind="asphalt" repeat={[17,4]}/><Surface position={[0,1.9,-7.4]} size={[width,4.0]} color={pavilion?'#c4c1b7':'#c1c3bf'} kind="tile" repeat={[width,4]}/>
 <Surface position={[0,(height+3.5)/2,-2.24]} size={[width,height-3.5]} color={pavilion?'#876959':'#bdbbb5'} kind={pavilion?'brick':'stone'} repeat={[width/1.1,(height-3.5)/.65]}/>
 {[-1,1].map(side=><group key={side}><Surface position={[side*(width/2),height/2,-5.8]} rotation={[0,Math.PI/2,0]} size={[7.5,height]} color={pavilion?'#876959':'#bdbbb5'} kind={pavilion?'brick':'stone'} repeat={[6,height/.65]}/><mesh position={[side*(width/2-.29),1.8,-2.2]}><boxGeometry args={[.6,3.6,.45]}/><meshStandardMaterial color={pavilion?'#795d4c':'#b1b1ab'}/></mesh></group>)}
 <KitParts parts={[box([0,.02,-4.3],[width,.08,6.1],'#a7aaa4'),box([0,3.44,-5.0],[width,.12,6.3],white),...[-4,0,4].map(x=>box([x,3.32,-5.1],[.23,.09,4.5],'#f4f4ef','light')),box([0,1.0,-6.2],[3.5,2,.13],'#737c7e'),box([-4.2,.62,-5.4],[1.55,1.24,.6],silver,'metal'),box([4.2,.62,-5.4],[1.55,1.24,.6],silver,'metal')]}/><KitParts parts={details}/>
 {[-1,1].map(side=><group key={side}><mesh position={[side*(width/4+1),1.81,-2.10]}><planeGeometry args={[width/2-1.5,3.4]}/><meshStandardMaterial color="#91a9b0" metalness={.12} roughness={.18} transparent opacity={.44} depthWrite={false}/></mesh><group ref={side===-1?left:right} position={[side*.55,0,-2.04]} onClick={onEnter}>
  <mesh position={[0,1.44,0]}><planeGeometry args={[1.03,2.85]}/><meshStandardMaterial color="#a3b9bd" metalness={.12} roughness={.16} transparent opacity={.32} depthWrite={false} side={THREE.DoubleSide}/></mesh>
  <KitParts parts={[box([-.51,1.45,0],[.055,2.9,.095],silver,'metal'),box([.51,1.45,0],[.055,2.9,.095],silver,'metal'),box([0,.055,0],[1.05,.11,.095],silver,'metal'),box([0,2.85,0],[1.05,.09,.095],silver,'metal'),box([-side*.27,1.05,.09],[.065,.43,.095],silver,'metal')]}/>
 </group></group>)}
 <Sign text={profile.name} sub={pavilion?'STATION':mall?'EMPRESS WALK · SUBWAY':'SUBWAY · HUDSON’S BAY CENTRE'} position={[0,3.75,-1.92]} width={pavilion?5.6:7.8} height={.60} background="#202425" color="#f4f3ec"/>
 <Sign text={t.legs[t.index].line} position={[-width/2+.65,3.75,-1.92]} width={.42} height={.42} background={t.legs[t.index].line==='1'?'#f4cd25':'#109449'} color="#141a18"/>
 <Sign text="ENTRANCE" position={[0,3.04,-1.89]} width={1.78} height={.25} background="#da291c" color="#fff"/><Sign text={profile.address} position={[0,3.24,-1.79]} width={5.8} height={.22} background="#d9d9d1" color="#202425"/>
 <DetailFallback><DetailInstances asset="vehicles" name="car-white" poses={[{x:-5.5,z:8.8,yaw:Math.PI/2,scale:1}]}/><DetailInstances asset="vehicles" name="car-slate" poses={[{x:9,z:8.8,yaw:-Math.PI/2,scale:1}]}/>{pavilion&&<DetailInstances asset="vehicles" name="ttc-bus" poses={[{x:-14,z:11.8,yaw:Math.PI/2,scale:1}]}/>}</DetailFallback>
 </>;
}
function Gates({t}:{t:TransitState}){
 const stop=transitStop(t),p=stationDesign(stop.id,stop.name),line=LINES.find(l=>l.id===t.legs[t.index].line)!;
 const parts=useMemo(()=>{const a:KitPart[]=[];for(const x of [-4.4,-2.2,-.9,.9,2.2,4.4]){a.push(box([x,.63,-2],[.38,1.26,1.38],silver,'metal'),box([x,1.29,-1.73],[.34,.12,.36],black),box([x,1.36,-1.73],[.23,.025,.22],'#38ad65','light'));}for(const x of [-3.3,0,3.3])a.push(box([x,.8,-2],[1.20,1.1,.06],'#63858a','metal'));
  for(const s of [-1,1])for(let j=0;j<9;j++)a.push(box([s*3.4,.08+j*.16,-4-j*.36],[2.7,.16,.37],'#92938e'));
  for(const s of [-1,1])a.push(box([s*1.95,.95,-5.6],[.055,.055,3],silver,'metal'),box([s*4.85,.95,-5.6],[.055,.055,3],silver,'metal'));
  for(const x of [-4.4,4.4])a.push(box([x,1.01,2.0],[.85,2.02,.37],black),box([x,1.50,2.22],[.64,.67,.035],'#3a6b78'),box([x,.74,2.23],[.62,.30,.05],silver,'metal'));
  return a;},[]);
 return <><Surface position={[0,-.02,0]} rotation={[-Math.PI/2,0,0]} size={[12,22]} color="#a7aaa5" kind="stone" repeat={[6,11]}/>{[-1,1].map(s=><group key={s}><Surface position={[s*5.95,2.1,-2]} rotation={[0,-s*Math.PI/2,0]} size={[18,4.2]} color={p.tile} repeat={[18,4]}/><mesh position={[s*5.90,1.95,-2]}><boxGeometry args={[.07,.20,18]}/><meshStandardMaterial color={p.trim}/></mesh></group>)}<Surface position={[0,2.1,-10.9]} size={[12,4.2]} color={p.tile} repeat={[12,4]}/><KitParts parts={parts}/><Sign text={p.name} sub="SUBWAY · PRESTO" position={[0,3.1,-2.08]} width={5.6} height={.76} background="#25292a"/><Sign text={line.name} sub="↓ Trains" position={[0,2.55,-5.7]} width={4.3} height={.65} background="#24282b" color={line.color}/>
 <Sign text="FARES" sub="PRESTO" position={[-4.4,1.6,2.26]} width={.54} height={.5} background="#264c48"/>
 </>;
}
function Platform({t,eye}:{t:TransitState;eye:boolean}){
 const train=useRef<THREE.Group>(null),[ready,setReady]=useState(Date.now()>=t.readyAt);useFrame(()=>{if(train.current)train.current.position.z=-Math.max(0,(t.readyAt-Date.now())/1000)*6;if(!ready&&Date.now()>=t.readyAt)setReady(true)});useEffect(()=>setReady(Date.now()>=t.readyAt),[t.readyAt]);
 const stop=transitStop(t),p=stationDesign(stop.id,stop.name),line=LINES.find(l=>l.id===t.legs[t.index].line)!,center=centerPlatform(stop.id,line.id);
 const geometry=useMemo(()=>{const a:KitPart[]=[];for(const side of center?[-1,1]:[1]){const x=side*6;for(const r of [-.75,.75])a.push(box([x+r,-.25,0],[.075,.11,42],silver,'metal'));for(let z=-20;z<=20;z+=.65)a.push(box([x,-.46,z],[2.87,.16,.19],'#50514e'));a.push(box([x,-.53,0],[3.3,.14,42],'#3d3d3a'));}
  for(let z=-18;z<=18;z+=5){const x=center?-2.7:-5.62;a.push(box([x,2.2,z],[.5,4.4,.64],p.tile),box([x,3.85,z],[.56,.26,.70],p.trim));if(center)a.push(box([2.5,2.2,z],[.45,4.4,.55],p.tile));}
  for(const z of [-4,3.5,11]){a.push(box([-4,.56,z],[.47,.13,2.15],silver,'metal'),box([-4.31,.91,z],[.12,.6,2.15],silver,'metal'),box([-4.12,.21,z],[.43,.4,1.8],black));}
  return a;},[p,center]);
 return <><Surface position={[center?0:-.95,-.02,0]} rotation={[-Math.PI/2,0,0]} size={[center?8.5:10.1,42]} color="#aeb0aa" kind="stone" repeat={[7,26]}/>
 {[-1,1].filter(s=>s===1||center).map(s=><Surface key={s} position={[s*3.85,.016,0]} rotation={[-Math.PI/2,0,0]} size={[.65,42]} color="#e8c342" kind="tactile" repeat={[1,52]}/>)}
 {(center?[-8.05,8.05]:[-5.97,8.05]).map(x=><group key={x}><Surface position={[x,2.1,0]} rotation={[0,x<0?Math.PI/2:-Math.PI/2,0]} size={[42,4.2]} color={p.tile} repeat={[42,5]}/><KitParts parts={[box([x+(x<0?.018:-.018),2.20,0],[.04,.19,42],p.trim),box([x+(x<0?.02:-.02),.13,0],[.04,.25,42],black)]}/>{[-13,-2,9,18].map(z=><Sign key={z} text={stop.id==='bloor'?(line.id==='2'?'YONGE':'BLOOR'):p.name} position={[x+(x<0?.027:-.027),2.84,z]} rotation={[0,x<0?Math.PI/2:-Math.PI/2,0]} width={stop.id==='nyc'?5.0:3.5} height={.58} background={p.tile} color={p.trim}/>)}</group>)}
 <KitParts parts={geometry}/><Surface position={[center?0:-1,2.10,-20.96]} size={[center?8.1:9.8,4.2]} color={p.tile} repeat={[10,5]}/><Sign text={p.name} position={[center?0:-1,2.75,-20.9]} width={4} height={.55} background={p.tile} color={p.trim}/>
 <group ref={train}><PlatformTrain open={ready} line={line}/></group>
 {center&&<group position={[-12,0,0]} rotation={[0,0,0]}><PlatformTrain open={false} line={line}/></group>}
 <Sign text={line.id==='2'?'Line 2 · '+(t.legs[t.index].to==='woodbine'?'Eastbound':'Trains'):'Line 1 · Trains'} sub={p.name} position={[0,3.35,-5]} width={3.4} height={.65} background="#282c2d" color="#f2f1e9"/>
 <Sign text="EXIT ↑" sub="Street · Bus connections" position={[0,3.3,5.8]} rotation={[0,Math.PI,0]} width={2.8} height={.62} background="#276443"/>
 </>;
}
export default function StationArchitecture({t,eye,onEnter}:{t:TransitState;eye:boolean;onEnter?:(e:ThreeEvent<MouseEvent>)=>void}){
 const stop=transitStop(t),p=stationDesign(stop.id,stop.name);
 const roof=useMemo(()=>{const a:KitPart[]=[];const depth=t.stage==='entrance'?22:42;for(let z=-depth/2+1;z<depth/2;z+=3){a.push(box([0,4.16,z],[16,.17,.22],p.ceiling),box([-1.65,4.05,z],[.36,.08,2.4],'#f1f2ec','light'),box([1.65,4.05,z],[.36,.08,2.4],'#f1f2ec','light'));}if(eye)a.push(box([0,4.36,0],[18,.27,depth],p.ceiling));return a;},[p,eye,t.stage]);
 if(t.stage==='outside')return <EntranceFacade t={t} onEnter={onEnter}/>;
 return <><SceneEnvironment/><KitParts parts={roof}/>{t.stage==='entrance'?<Gates t={t}/>:<Platform t={t} eye={eye}/>}<pointLight position={[0,3.7,1]} color="#f4f5ff" intensity={27} distance={13}/><pointLight position={[0,3.7,-8]} color="#fff8e8" intensity={22} distance={14}/></>;
}
