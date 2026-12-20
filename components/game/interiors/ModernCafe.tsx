'use client';
import {useEffect,useMemo} from 'react';
import * as THREE from 'three';
import type {ThreeEvent} from '@react-three/fiber';
import type {Furniture,HomeLayout} from '@/lib/game/interior-layouts';
import {CAFE_MENU} from '@/lib/game/interiors';
type Point3=[number,number,number];
function Block({p,s,color,metal=0,rough=.52}:{p:Point3;s:Point3;color:string;metal?:number;rough?:number}){
 return <mesh position={p} castShadow receiveShadow><boxGeometry args={s}/><meshStandardMaterial color={color} metalness={metal} roughness={rough}/></mesh>;
}
function Cup({p,cream=false}:{p:Point3;cream?:boolean}){return <group position={p}><mesh castShadow><cylinderGeometry args={[.045,.032,.09,14]}/><meshStandardMaterial color={cream?'#e7dfd2':'#f3f3ef'} roughness={.5}/></mesh><mesh position={[0,.046,0]}><cylinderGeometry args={[.047,.047,.008,14]}/><meshStandardMaterial color="#655044"/></mesh></group>}
function EspressoMachine({x,z}:{x:number;z:number}){
 return <group position={[x,1.01,z]}>
 <Block p={[0,.25,0]} s={[.86,.47,.47]} color="#34383d" rough={.35}/><Block p={[0,.30,.251]} s={[.88,.26,.05]} color="#bfc4c7" metal={.65} rough={.27}/>
 <Block p={[0,.055,.32]} s={[.81,.07,.34]} color="#9b9fa2" metal={.6} rough={.33}/>
 {[-.24,.24].map(x=><group key={x} position={[x,.19,.28]}><mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.05,.05,.09,14]}/><meshStandardMaterial color="#4e5355" metalness={.6}/></mesh><Block p={[0,0,.12]} s={[.07,.06,.19]} color="#181b1c"/><Cup p={[0,-.084,.04]}/></group>)}
 {[-.3,-.18,-.06,.06,.18,.3].map(x=><Cup key={x} p={[x,.53,-.01]} cream/>)}
 <Block p={[0,.38,.286]} s={[.17,.08,.025]} color="#191c1d"/><Block p={[0,.38,.30]} s={[.14,.055,.008]} color="#81a8bb"/>
 </group>;
}
/** Original rebuilt service furniture. Shared gameplay footprint stays metric
 * and click actions still point to the correct register/work area. */
export function CafeServiceFurniture({o,accent,onObject,onHover}:{o:Furniture;accent:string;onObject:(id:string)=>void;onHover:(id:string|null)=>void}){
 const w=o.width,d=o.depth,front=o.kind==='counter'||o.kind==='register',cash=o.kind==='register';
 const click=(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();if(o.use&&e.delta<5)onObject(o.id)};
 return <group position={[o.x,0,o.z]} onClick={click} onPointerOver={()=>onHover(o.use?o.id:null)} onPointerOut={()=>onHover(null)}>
  <Block p={[0,.45,0]} s={[w,.9,d]} color={front?accent:'#e6e5e0'}/>
  <Block p={[0,.055,0]} s={[w-.1,.11,d-.08]} color="#33383a"/>
  <Block p={[0,.945,0]} s={[w+.045,.09,d+.045]} color="#e8e5e0" rough={.25}/>
  {front&&Array.from({length:Math.max(3,Math.floor(w/.105))},(_,j)=><Block key={j} p={[-w/2+.05+j*(w-.1)/Math.max(3,Math.floor(w/.105)-1),.48,d/2+.015]} s={[.043,.76,.035]} color="#b49a78" rough={.75}/>)}
  {!front&&Array.from({length:Math.max(1,Math.floor(w/.55))},(_,j)=>{const n=Math.max(1,Math.floor(w/.55)),x=-w/2+(j+.5)*w/n;return <group key={j}><Block p={[x,.49,d/2+.012]} s={[w/n-.027,.69,.025]} color="#efeeeb"/><Block p={[x,.75,d/2+.04]} s={[.18,.025,.05]} color="#5d6568" metal={.4}/></group>})}
  {o.kind==='counter'&&<group position={[-w*.25,1.0,.03]}>
   <Block p={[0,.045,0]} s={[Math.min(w*.48,2.05),.08,.61]} color="#596066" metal={.5}/>
   <Block p={[0,.58,0]} s={[Math.min(w*.48,2.05),.06,.61]} color="#697076" metal={.5}/>
   <mesh position={[0,.30,.30]}><boxGeometry args={[Math.min(w*.48,2.05),.52,.025]}/><meshStandardMaterial color="#dcf2f4" transparent opacity={.20} roughness={.1} depthWrite={false}/></mesh>
   <mesh position={[0,.30,0]}><boxGeometry args={[Math.min(w*.48,2.05)-.08,.035,.59]}/><meshStandardMaterial color="#d3e5e7" transparent opacity={.55} roughness={.18}/></mesh>
   {[-.74,-.5,-.26,-.02,.22,.46,.7].flatMap((x,j)=>[.11,.36].map(y=><mesh key={x+':'+y} position={[x,y,.06]} rotation={[0,j*.25,0]}><sphereGeometry args={[.085,12,8]}/><meshStandardMaterial color={j%2?'#ad6938':'#d6a15f'} roughness={.86}/></mesh>))}
  </group>}
  {o.kind==='counter'&&<EspressoMachine x={w*.25} z={-.06}/>}
  {cash&&<><Block p={[0,1.10,-.06]} s={[.3,.13,.3]} color="#2d3132"/><Block p={[0,1.31,-.12]} s={[.43,.32,.055]} color="#22282c"/><Block p={[0,1.31,-.085]} s={[.38,.27,.009]} color="#738b94"/><Block p={[.36,1.04,.16]} s={[.14,.10,.21]} color="#454b4d"/><Block p={[.36,1.10,.16]} s={[.11,.012,.14]} color="#768e99"/></>}
  {o.id==='coffee-prep'&&<><EspressoMachine x={-.72} z={0}/>{[.32,.52,.72,1].map(x=><Cup key={x} p={[x,1.04,.12]} cream/>)}</>}
  {o.kind==='worktop'&&<><Block p={[0,1.18,-.06]} s={[.48,.38,.44]} color="#4d5358" metal={.35}/><Block p={[0,1.38,-.06]} s={[.35,.08,.30]} color="#d2d3d3" metal={.5}/></>}
 </group>;
}
export function CafePendant({p}:{p:Point3}){return <group position={p}><mesh position={[0,-.34,0]}><cylinderGeometry args={[.014,.014,.68,10]}/><meshStandardMaterial color="#34373a"/></mesh><mesh position={[0,-.78,0]}><coneGeometry args={[.23,.22,26,1,true]}/><meshStandardMaterial color="#282b2d" side={THREE.DoubleSide} roughness={.45}/></mesh><mesh position={[0,-.85,0]}><sphereGeometry args={[.064,12,12]}/><meshStandardMaterial color="#fff1db" emissive="#ffe2a8" emissiveIntensity={1.3}/></mesh></group>}
export function CafeMenuBoard({layout,name}:{layout:HomeLayout;name:string}){
 const map=useMemo(()=>{const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d')!;g.fillStyle='#26302f';g.fillRect(0,0,1024,512);g.fillStyle='#f5f1e8';g.textAlign='center';g.font='bold 52px Arial';g.fillText(name,512,68,950);g.strokeStyle='#b5aa90';g.lineWidth=3;g.beginPath();g.moveTo(60,95);g.lineTo(964,95);g.stroke();g.font='39px Arial';CAFE_MENU.forEach((item,index)=>{const y=165+index*108;g.textAlign='left';g.fillText(item.name,64,y,750);g.textAlign='right';g.fillText('$'+(item.price/100).toFixed(2),966,y)});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t},[name]);
 useEffect(()=>()=>map.dispose(),[map]);
 return <group position={[-2.8,2.10,-layout.depth/2+.12]}><Block p={[0,0,0]} s={[4.4,2.05,.08]} color="#343b3a"/><mesh position={[0,0,.051]}><planeGeometry args={[4.33,1.97]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh></group>;
}
