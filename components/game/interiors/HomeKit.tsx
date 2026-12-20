'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,Suspense,Component,type ReactNode} from 'react';
import {useFrame,useLoader,type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {DetailFallback,useDetail,usePbr,type DetailAsset} from '../PhotorealAssets';
import {CafeServiceFurniture,CafePendant} from './ModernCafe';
import type {HomeLayout,Furniture,Wall,Door} from '@/lib/game/interiors';
type Part={p:[number,number,number];s:[number,number,number];color:string;object?:string};
/** Original modular low-poly furnishings. Shared box geometry + per-instance colour. */
function pieces(o:Furniture,accent:string,office=false):Part[]{const out:Part[]=[];const yaw=['chair','sofa'].includes(o.kind)?o.rotation||0:0,cos=Math.cos(yaw),sin=Math.sin(yaw);
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>out.push({p:[o.x+x*cos+z*sin,y,o.z-x*sin+z*cos],s:[Math.abs(w*cos)+Math.abs(d*sin),h,Math.abs(w*sin)+Math.abs(d*cos)],color,object:o.use?o.id:undefined});const wood=office?'#eeeeec':'#cfc7b9',dark=office?'#34383b':'#394947',cream='#f5ead6';
 if(o.kind==='bed'){box(0,.35,0,o.width,.55,o.depth,wood);box(0,.7,0,o.width-.12,.25,o.depth-.1,cream);box(0,.9,.6,o.width-.13,.12,o.depth-1.4,accent);box(0,.95,-o.depth/2+.55,o.width-.35,.24,.65,'#fffaf0');box(0,1.2,-o.depth/2,.18+o.width,1.6,.17,wood);}
 if(o.kind==='sofa'){box(0,.29,0,o.width,.42,o.depth,accent);box(0,.72,o.depth/2-.11,o.width,.70,.22,accent);for(const x of [-o.width/2+.15,o.width/2-.15])box(x,.57,0,.25,.47,o.depth,accent);for(const x of [-o.width*.22,o.width*.22])box(x,.53,-.08,o.width*.43,.075,o.depth*.72,'#d1d9ba');}
 if(['stove','sink'].includes(o.kind)){box(0,.65,0,o.width,1.3,o.depth,'#f5f3f0');box(0,1.35,0,o.width+.08,.12,o.depth+.06,'#dedbd4');if(o.kind==='stove'){box(0,.67,.72,1.1,.65,.04,dark);box(0,1.04,.75,.75,.06,.06,cream);for(const x of [-.4,.4])for(const z of [-.33,.33]){box(x,1.43,z,.38,.035,.38,'#263632');box(x,1.45,z,.2,.035,.2,'#5d6e67');}}else{box(0,1.43,0,.9,.04,.75,'#c2d3cf');box(0,1.46,0,.65,.04,.5,'#6c9a9e');box(0,1.66,-.45,.08,.5,.08,'#c4d2cc');box(0,1.9,-.32,.08,.06,.3,'#c4d2cc');}}
 if(o.kind==='shower'){box(0,.12,0,o.width,.2,o.depth,'#e8eee8');box(0,1.5,-.65,o.width,2.7,.09,'#a4c5bf');box(-.63,1.5,0,.07,2.7,o.depth,'#c1d8d1');box(.35,2.65,-.35,.08,.12,.5,dark);box(.35,2.65,-.1,.3,.08,.3,dark);box(0,.26,0,.12,.03,.12,dark);}
 if(o.kind==='toilet'){box(0,.35,.12,.6,.65,.7,'#e9ede4');box(0,.72,.12,.8,.15,.9,'#ffffff');box(0,.82,.12,.43,.04,.53,'#9bafa6');box(0,1,-.42,.78,.85,.3,'#f4f5eb');box(.23,1.45,-.4,.11,.03,.1,'#798c84');}
 if(['desk','table'].includes(o.kind)){box(0,1.15,0,o.width,.16,o.depth,wood);for(const x of [-o.width/2+.15,o.width/2-.15])for(const z of [-o.depth/2+.15,o.depth/2-.15])box(x,.55,z,.12,1.1,.12,dark);if(o.kind==='desk'){box(0,1.28,0,.85,.05,.55,dark);box(0,1.65,.23,.85,.7,.06,dark);box(0,1.65,.19,.72,.55,.02,'#a0d3c2');box(.75,1.4,0,.2,.35,.2,'#f0ece0');}else{box(0,1.3,0,.55,.08,.55,'#e7e1c8');box(0,1.43,0,.3,.2,.3,'#ba6d4a');}}
 if(o.kind==='wardrobe'){box(0,1.3,0,o.width,2.6,o.depth,office?'#dce0e2':'#ebe9e5');box(.52,1.3,.3,.06,.5,.05,dark);box(.52,1.3,-.3,.06,.5,.05,dark);}
 if(o.kind==='plant'){box(0,.35,0,.6,.7,.6,'#b97559');box(0,.85,0,.1,.5,.1,'#61705a');box(0,1.3,0,.8,.7,.6,'#4d7455');box(.15,1.7,.1,.5,.5,.5,'#75905d');}
 if(o.kind==='chair'){box(0,.43,0,o.width,.08,o.depth,accent);box(0,.76,-o.depth/2+.045,o.width,.61,.09,accent);for(const x of [-o.width/2+.06,o.width/2-.06])for(const z of [-o.depth/2+.06,o.depth/2-.06])box(x,.21,z,.07,.42,.07,wood);}
 if(o.kind==='counter'||o.kind==='register'){box(0,.7,0,o.width,1.4,o.depth,office?'#e5e7e7':accent);box(0,1.45,0,o.width+.15,.15,o.depth+.15,wood);if(o.kind==='counter'&&office){box(0,.80,o.depth/2,.87*o.width,.80,.04,'#c6cbd0');box(0,1.7,-.25,.7,.45,.1,dark)}else if(o.kind==='counter'){box(-2,1.85,-.35,1.5,.7,.8,'#71857f');box(-2,2.05,.1,1.1,.3,.1,'#263d36');box(.9,1.8,0,1.5,.6,.9,'#b7d3c7');for(const x of [.4,.9,1.4])box(x,1.58,.1,.3,.15,.35,'#d8a15c');}else{box(0,1.8,0,.5,.55,.12,'#314941');box(0,1.81,.08,.38,.4,.03,'#bed8b9');}}
 if(o.kind==='worktop'){box(0,1.1,0,o.width,.15,o.depth,wood);box(0,1.4,0,.5,.5,.4,'#738980');}
 if(o.kind==='fridge'){box(0,.92,0,o.width,1.84,o.depth,'#c4c8cb');box(0,1.42,o.depth/2+.015,o.width-.045,.78,.035,'#e1e4e5');box(0,.45,o.depth/2+.015,o.width-.045,.86,.035,'#d3d6d8');box(o.width*.33,1.42,o.depth/2+.045,.035,.45,.05,'#525a5f');box(o.width*.33,.52,o.depth/2+.045,.035,.4,.05,'#525a5f');}
 if(o.kind==='cabinet'){box(0,.43,0,o.width,.86,o.depth,'#efeeeb');box(0,.89,0,o.width+.04,.07,o.depth+.04,'#e2e0d9');const sections=Math.max(1,Math.round(o.width/.65));for(let n=0;n<sections;n++){const x=(n+.5)*o.width/sections-o.width/2;box(x,.45,o.depth/2+.018,o.width/sections-.025,.78,.035,'#f6f5f2');box(x,.76,o.depth/2+.045,.19,.025,.04,'#7b8589');}}
 if(o.kind==='media'){box(0,.26,0,o.width,.45,o.depth,'#e6e3dc');box(0,.5,0,o.width+.04,.05,o.depth+.02,'#b3b2ae');box(0,.67,0,.25,.25,.23,'#333b3e');box(0,1.04,0,o.width-.14,.93,.07,'#161c20');box(0,1.04,.045,o.width-.20,.87,.02,'#303c42');}
 return out;
}
function InstancedParts({parts,onObject,onHover}:{parts:Part[];onObject?:(id:string)=>void;onHover?:(id:string|null)=>void}){const ref=useRef<THREE.InstancedMesh>(null);useLayoutEffect(()=>{const mesh=ref.current;if(!mesh)return;const dummy=new THREE.Object3D(),color=new THREE.Color();parts.forEach((p,i)=>{dummy.position.set(...p.p);dummy.scale.set(...p.s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.set(p.color))});mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();},[parts]);const click=(e:ThreeEvent<MouseEvent>)=>{if(!onObject)return;e.stopPropagation();const id=parts[e.instanceId??-1]?.object;if(id&&e.delta<5)onObject?.(id)};return <instancedMesh castShadow receiveShadow ref={ref} args={[undefined,undefined,parts.length]} onClick={click} onPointerMove={e=>{if(onHover){const id=parts[e.instanceId??-1]?.object;onHover(id||null);}}} onPointerOut={()=>onHover?.(null)}><boxGeometry/><meshStandardMaterial roughness={.92}/></instancedMesh>}
function CutawayWall({wall,color,office,immersive,openWindows=false}:{wall:Wall;color:string;office:boolean;immersive:boolean;openWindows?:boolean}){
 const ref=useRef<THREE.Group>(null);
 const plaster=usePbr('painted_plaster_wall',[Math.max(1,Math.max(wall.width,wall.depth)/3),1],immersive);
 useFrame(({camera})=>{if(!ref.current)return;const side=wall.side,normal=side==='north'?[0,-1]:side==='south'?[0,1]:side==='east'?[1,0]:side==='west'?[-1,0]:wall.width>wall.depth?[0,1]:[1,0];ref.current.visible=immersive||normal[0]*camera.position.x+normal[1]*camera.position.z<0;});
 const horizontal=wall.width>wall.depth,span=horizontal?wall.width:wall.depth,thickness=horizontal?wall.depth:wall.width;
 const officeWindow=office&&(wall.side==='north'||wall.side==='west'),homeWindow=!office&&!!wall.side&&horizontal&&span>3;
 const windows=officeWindow?Array.from({length:Math.max(1,Math.floor((span-(wall.side==='north'?5:1))/3.2))},(_,n)=>({x:-span/2+1.7+n*3.2,w:3.03,h:2.3,y:1.82})):homeWindow?[{x:0,w:2.48,h:1.4,y:2}]:[];
 const openings=openWindows&&immersive&&windows.length>0;
 const strips:{x:number;y:number;w:number;h:number}[]=[];
 if(openings){let last=-span/2;for(const win of windows){const a=Math.max(-span/2,win.x-win.w/2),b=Math.min(span/2,win.x+win.w/2);if(a>last)strips.push({x:(a+last)/2,y:1.6,w:a-last,h:3.2});const bottom=win.y-win.h/2,top=win.y+win.h/2;strips.push({x:(a+b)/2,y:bottom/2,w:b-a,h:bottom},{x:(a+b)/2,y:(top+3.2)/2,w:b-a,h:3.2-top});last=b;}if(last<span/2)strips.push({x:(last+span/2)/2,y:1.6,w:span/2-last,h:3.2});}
 else strips.push({x:0,y:1.6,w:span,h:3.2});
 const normalZ=wall.side==='north'?1:wall.side==='south'?-1:0,normalX=wall.side==='west'?1:wall.side==='east'?-1:0;
 const frame=office?'#626d73':'#ece9e1';
 return <group ref={ref}>{strips.filter(s=>s.h>.01&&s.w>.01).map((s,i)=><mesh key={i} castShadow receiveShadow position={[wall.x+(horizontal?s.x:0),s.y,wall.z+(horizontal?0:s.x)]}><boxGeometry args={[horizontal?s.w:thickness,s.h,horizontal?thickness:s.w]}/><meshStandardMaterial color={color} normalMap={plaster.normalMap} normalScale={new THREE.Vector2(.035,.035)} roughness={.90}/></mesh>)}
 <mesh position={[wall.x,.09,wall.z]}><boxGeometry args={[wall.width+.03,.16,wall.depth+.03]}/><meshStandardMaterial color={office?'#c5c8c9':'#f6f5f1'} roughness={.65}/></mesh>
 {windows.map((w,i)=><group key={i} position={[wall.x+normalX*.12+(horizontal?w.x:0),w.y,wall.z+normalZ*.12+(horizontal?0:w.x)]} rotation={[0,horizontal?(normalZ<0?Math.PI:0):(normalX>0?Math.PI/2:-Math.PI/2),0]}>
  {!openings&&<mesh><boxGeometry args={[w.w,w.h,.07]}/><meshStandardMaterial color={frame} metalness={office?.35:.03} roughness={.42}/></mesh>}
  {[[-w.w/2+.04,0,.08,w.h],[w.w/2-.04,0,.08,w.h],[0,-w.h/2+.04,w.w,.08],[0,w.h/2-.04,w.w,.08],[0,0,.055,w.h]].map(([x,y,width,height],j)=><mesh key={j} position={[x,y,.035]} castShadow><boxGeometry args={[width,height,.09]}/><meshStandardMaterial color={frame} metalness={office?.45:.05} roughness={.37}/></mesh>)}
  <mesh position={[0,0,.01]}><planeGeometry args={[w.w-.16,w.h-.16]}/><meshStandardMaterial color="#b8d4e6" transparent={openings} opacity={openings?.16:1} depthWrite={!openings} side={THREE.DoubleSide} metalness={openings?.1:.35} roughness={.19} emissive="#97b4c7" emissiveIntensity={openings?.02:.14}/></mesh>
  <mesh position={[0,-w.h/2-.03,.12]}><boxGeometry args={[w.w+.08,.065,.25]}/><meshStandardMaterial color="#e5e8e8" roughness={.4}/></mesh>
 </group>)}
 </group>
}
function RoomDoor({door:d,player,occupied,onSelect,onHover}:{door:Door;player:[number,number];occupied:boolean;onSelect:(id:string)=>void;onHover:(id:string|null)=>void}){
 const hinge=useRef<THREE.Group>(null);useFrame((_,dt)=>{if(hinge.current){const open=!occupied&&Math.hypot(player[0]-d.x,player[1]-d.z)<2.8;hinge.current.rotation.y=THREE.MathUtils.damp(hinge.current.rotation.y,open?-Math.PI*.48:0,9,dt)}});
 return <group position={[d.x,0,d.z]} rotation={[0,d.rotation||0,0]} onClick={e=>{e.stopPropagation();if(e.delta<5)onSelect(d.id)}} onPointerOver={()=>onHover(d.id)} onPointerOut={()=>onHover(null)}>
 {[-d.width/2,d.width/2].map(x=><mesh key={x} position={[x,1.4,0]}><boxGeometry args={[.15,2.8,.26]}/><meshStandardMaterial color="#f5ead7"/></mesh>)}
 <mesh position={[0,2.8,0]}><boxGeometry args={[d.width+.2,.16,.28]}/><meshStandardMaterial color="#f5ead7"/></mesh>
 <mesh position={[0,3.04,0]}><boxGeometry args={[d.width,.34,.16]}/><meshStandardMaterial color="#f2f1ed"/></mesh><group ref={hinge} position={[-d.width/2,0,0]}><mesh position={[d.width/2,1.35,0]}><boxGeometry args={[d.width-.14,2.7,.12]}/><meshStandardMaterial color={d.privacy?'#bfc4bc':d.id==='exit'?'#6c777b':'#e9e6dd'} roughness={.58}/></mesh><mesh position={[d.width-.32,1.2,-.12]}><sphereGeometry args={[.07,8,8]}/><meshStandardMaterial color="#c6c7c6" metalness={.75} roughness={.33}/></mesh>{d.id==='exit'&&<mesh position={[d.width/2,1.95,-.075]}><boxGeometry args={[d.width-.55,.7,.03]}/><meshStandardMaterial color="#b4d4cb"/></mesh>}</group>
 {d.privacy&&<mesh position={[.35,1.6,-.11]}><boxGeometry args={[.2,.2,.04]}/><meshStandardMaterial color={occupied?'#c66b50':'#91c580'}/></mesh>}
 </group>;
}
const MODEL_SIZES:Record<string,[number,number]>={bed:[2,3.1],sofa:[3,1.35],desk:[2.8,1.25],table:[3,1.8],chair:[.9,.9],wardrobe:[1.1,1.7],plant:[.8,.8],counter:[3.3,1.3]};
function Furnishing({o,source,onObject,onHover}:{o:Furniture;source:THREE.Object3D;onObject:(id:string)=>void;onHover:(id:string|null)=>void}){
 const clone=useMemo(()=>{const model=source.clone(true);model.traverse(n=>{if(n instanceof THREE.Mesh){n.castShadow=true;n.receiveShadow=true}});return model},[source]);
 const size=MODEL_SIZES[o.kind];
 return <group position={[o.x,0,o.z]} rotation={[0,o.rotation||0,0]} scale={[o.width/size[0],o.kind==='chair'?.53:o.zone?({bed:.72,desk:.72,table:.75,wardrobe:.82,sofa:.88} as Record<string,number>)[o.kind]||1:1,o.depth/size[1]]} dispose={null} onClick={e=>{e.stopPropagation();if(o.use&&e.delta<5)onObject(o.id)}} onPointerOver={()=>onHover(o.use?o.id:null)} onPointerOut={()=>onHover(null)}><primitive object={clone}/></group>
}
/** Explicit gzip handling avoids silently depending on a particular static host's
 * Content-Encoding settings; the original furniture remains a fallback. */
class FurnitureLoader extends GLTFLoader{
 override load(url:string,onLoad:(gltf:GLTF)=>void,onProgress?:(event:ProgressEvent)=>void,onError?:(error:unknown)=>void){
  const loader=new THREE.FileLoader(this.manager);loader.setResponseType('arraybuffer');
  loader.load(url,async data=>{try{let buffer=data as ArrayBuffer;const bytes=new Uint8Array(buffer);
   if(bytes[0]===0x1f&&bytes[1]===0x8b){if(typeof DecompressionStream==='undefined')throw new Error('Compressed model unsupported');buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
   this.parse(buffer,'',onLoad,onError);
  }catch(error){onError?.(error)}},onProgress,onError);
 }
}
function NewFurnishing({o,asset,name,size,onObject,onHover}:{o:Furniture;asset:DetailAsset;name:string;size:[number,number];onObject:(id:string)=>void;onHover:(id:string|null)=>void}){
 const source=useDetail(asset).getObjectByName(name);
 const clone=useMemo(()=>{if(!source)return null;const model=source.clone(true);model.traverse(n=>{if(n instanceof THREE.Mesh){n.castShadow=true;n.receiveShadow=true}});return model},[source]);
 if(!clone)return null;
 return <group dispose={null} position={[o.x,0,o.z]} scale={[o.width/size[0],({stove:.72,sink:.72,table:.65,sofa:.83,chair:.82} as Record<string,number>)[o.kind]||1,o.depth/size[1]]} rotation={[0,(o.rotation||0)+(name==='detail-sofa'?Math.PI:0),0]} onClick={e=>{e.stopPropagation();if(o.use&&e.delta<5)onObject(o.id)}} onPointerOver={()=>onHover(o.use?o.id:null)} onPointerOut={()=>onHover(null)}><primitive object={clone}/></group>;
}
const NEW_HOME:Partial<Record<Furniture['kind'],{asset:DetailAsset;name:string;size:[number,number]}>>={
 stove:{asset:'props',name:'detail-stove',size:[1.5,1.4]},sink:{asset:'props',name:'detail-sink',size:[1.5,1.4]},table:{asset:'props',name:'detail-table',size:[2.3,1.6]},sofa:{asset:'sofa_02',name:'detail-sofa',size:[3,1.35]},chair:{asset:'dining_chair_02',name:'detail-chair',size:[.9,.9]},plant:{asset:'accessories',name:'accessory-plant',size:[.65,.65]}
};
function DetailedFurnishings({layout,onObject,onHover}:{layout:HomeLayout;onObject:(id:string)=>void;onHover:(id:string|null)=>void}){
 const {scene}=useLoader(FurnitureLoader,'/toronto/furnishings.glb.gz');
 const office=layout.tier==='office';
 const models=layout.objects.map(o=>({o,source:MODEL_SIZES[o.kind]?(office?scene.getObjectByName('furn-office-'+o.kind):undefined)||scene.getObjectByName('furn-'+o.kind):undefined}));
 return <>{models.map(({o,source})=>{if(layout.tier==='cafe'&&['counter','register','worktop','cabinet'].includes(o.kind))return <CafeServiceFurniture key={o.id} o={o} accent={layout.palette.accent} onObject={onObject} onHover={onHover}/>;const base=source?<Furnishing o={o} source={source} onObject={onObject} onHover={onHover}/>:<InstancedParts parts={pieces(o,layout.palette.accent,office)} onObject={onObject} onHover={onHover}/>;const detail=!office?NEW_HOME[o.kind]:o.kind==='sofa'?NEW_HOME.sofa:o.kind==='plant'?NEW_HOME.plant:undefined;return <DetailFallback key={o.id} fallback={base}>{detail?<NewFurnishing {...detail} o={o} onObject={onObject} onHover={onHover}/>:base}</DetailFallback>})}</>

}
class FurnitureBoundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}}render(){return this.state.failed?this.props.fallback:this.props.children}}
/** Small seamless procedural surface textures, generated once per rendered room. */
function floorMap(office:boolean,tile=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d')!;
 const pixels=ctx.createImageData(256,256);let seed=7283;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=(y*256+x)*4,n=(random()-.5)*(office?22:10);
  let rgb:number[];
  if(tile){const seam=x<2||y<2;rgb=seam?[156,159,160]:[219,221,220];}
  else if(office){const seam=x<2||y<2, weave=(Math.sin(x*2.75)*Math.sin(y*2.5))*5;rgb=seam?[92,96,99]:[133+weave,139+weave,146+weave];}
  else{const plank=Math.floor(y/32),grain=4*Math.sin(x*.075+Math.sin(y*.38)*2)+3*Math.sin(y*1.7+x*.02),seam=y%32<2||(x+(plank%2)*128)%256<1;rgb=seam?[105,81,60]:[174+grain+(plank%3)*5,143+grain+(plank%3)*4,110+grain+(plank%3)*3];}
  for(let c=0;c<3;c++)pixels.data[i+c]=rgb[c]+n;pixels.data[i+3]=255;
 }ctx.putImageData(pixels,0,0);const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(!office&&!tile){const photo=new Image();photo.onload=()=>{ctx.drawImage(photo,0,0,256,256);t.needsUpdate=true;};photo.src='/toronto/materials/wood_floor-diff.jpg';}return t;
}
function SurfaceFloor({layout:l,onFloor}:{layout:HomeLayout;onFloor:(e:ThreeEvent<MouseEvent>)=>void}){
 const office=l.tier==='office',cafe=l.tier==='cafe';const wood=usePbr('wood_floor',[l.width/3.3,l.depth/1.8],!office);const maps=useMemo(()=>{const main=floorMap(office||cafe,cafe),bath=floorMap(false,true);main.repeat.set(l.width/(cafe?.64:office?1.3:3.3),l.depth/(cafe?.64:office?1.3:1.8));bath.repeat.set(l.bathroom.width/1.15,l.bathroom.depth/1.15);return {main,bath}},[office,l]);
 useEffect(()=>()=>{maps.main.dispose();maps.bath.dispose()},[maps]);
 return <group onClick={onFloor}><mesh rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[l.width,l.depth]}/><meshStandardMaterial color={office?"#e5e4e1":cafe?"#dcd6c9":"white"} {...(office||cafe?{map:maps.main}:wood)} normalScale={new THREE.Vector2(.45,.45)} roughness={office?.97:.64}/></mesh>
 <mesh position={[l.bathroom.x,.007,l.bathroom.z]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[l.bathroom.width,l.bathroom.depth]}/><meshStandardMaterial map={maps.bath} roughness={.6}/></mesh></group>
}
function OfficeCeiling({layout:l}:{layout:HomeLayout}){
 const grid=useMemo(()=>{const can=document.createElement('canvas');can.width=can.height=128;const c=can.getContext('2d')!;c.fillStyle='#e7e6e3';c.fillRect(0,0,128,128);c.strokeStyle='#b2b6b7';c.lineWidth=2;c.strokeRect(1,1,126,126);let seed=39;for(let i=0;i<1600;i++){seed=(seed*16807)%2147483647;const x=seed%128;seed=(seed*16807)%2147483647;const y=seed%128;c.fillStyle='rgba(88,91,88,.13)';c.fillRect(x,y,1,1)}const t=new THREE.CanvasTexture(can);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(l.width/1.2,l.depth/1.2);return t},[l]);useEffect(()=>()=>grid.dispose(),[grid]);
 return <group><mesh position={[0,3.22,0]} rotation={[Math.PI/2,0,0]}><planeGeometry args={[l.width,l.depth]}/><meshStandardMaterial map={grid} side={THREE.DoubleSide} roughness={.94}/></mesh>
 {[-6,0,6].flatMap(x=>[-4,0,4].map(z=><group key={x+':'+z} position={[x,3.17,z]}><mesh><boxGeometry args={[2.2,.09,.40]}/><meshStandardMaterial color="#c2c7cc" roughness={.65}/></mesh><mesh position={[0,-.054,0]}><boxGeometry args={[2.08,.035,.33]}/><meshStandardMaterial color="#f5f9ff" emissive="#eaf3ff" emissiveIntensity={.65}/></mesh></group>))}</group>
}
function Accessory({name,position,rotation=0}:{name:string;position:[number,number,number];rotation?:number}){
 const source=useDetail('accessories').getObjectByName(name);
 const model=useMemo(()=>{const group=source?.clone(true);group?.traverse(n=>{if(n instanceof THREE.Mesh){n.castShadow=true;n.receiveShadow=true;}});return group},[source]);
 return model?<group position={position} rotation={[0,rotation,0]} dispose={null}><primitive object={model}/></group>:null;
}
function DesktopAccessories({layout:l}:{layout:HomeLayout}){return <DetailFallback>{l.objects.filter(o=>o.kind==='desk').map(o=><Accessory key={o.id} name="accessory-desk-lamp" position={[o.x-o.width*.34,1.19,o.z+o.depth*.17]} rotation={Math.PI/4}/>)}</DetailFallback>}
function ResidentialCeiling({layout:l}:{layout:HomeLayout}){
 const xCount=Math.max(1,Math.ceil(l.width/5)),zCount=Math.max(1,Math.ceil(l.depth/5));
 return <group><mesh position={[0,3.27,0]}><boxGeometry args={[l.width,.14,l.depth]}/><meshStandardMaterial color="#f0efeb" roughness={.9}/></mesh>
 {l.tier==='cafe'?l.objects.filter(o=>o.kind==='table'||o.kind==='counter').map(o=><CafePendant key={o.id} p={[o.x,3.18,o.z]}/>):Array.from({length:xCount*zCount},(_,i)=>{const x=((i%xCount+.5)/xCount-.5)*l.width,z=((Math.floor(i/xCount)+.5)/zCount-.5)*l.depth;return <group key={i} position={[x,3.17,z]}><DetailFallback fallback={<mesh><cylinderGeometry args={[.18,.18,.07,20]}/><meshStandardMaterial color="#e8e6e0" roughness={.6}/></mesh>}><Accessory name="accessory-ceiling-lamp" position={[0,-.16,0]}/></DetailFallback><mesh position={[0,-.17,0]}><cylinderGeometry args={[.10,.10,.025,20]}/><meshStandardMaterial color="#fff7e0" emissive="#fff2d4" emissiveIntensity={.7}/></mesh></group>})}</group>;
}
function FramedPrint({position,variant=0}:{position:[number,number,number];variant?:number}){
 const texture=useMemo(()=>{const c=document.createElement('canvas');c.width=256;c.height=340;const ctx=c.getContext('2d')!;ctx.fillStyle='#eee8dd';ctx.fillRect(0,0,256,340);const colors=variant%2?['#c7ab90','#556973','#a0a390']:['#b9a490','#61796e','#d9c5a8'];ctx.fillStyle=colors[0];ctx.fillRect(38,44,142,232);ctx.fillStyle=colors[1];ctx.beginPath();ctx.ellipse(150,170,68,105,.52,0,Math.PI*2);ctx.fill();ctx.fillStyle=colors[2];ctx.beginPath();ctx.arc(90,93,48,0,Math.PI*2);ctx.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t},[variant]);useEffect(()=>()=>texture.dispose(),[texture]);
 return <group position={position}><mesh><boxGeometry args={[.68,.90,.045]}/><meshStandardMaterial color="#5d5b58" roughness={.55}/></mesh><mesh position={[0,0,.026]}><planeGeometry args={[.62,.84]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh></group>;
}
function HomeDecor({layout:l}:{layout:HomeLayout}){
 const kitchen=l.doors.find(d=>d.id==='kitchen-door');if(!kitchen)return null;
 const sofa=l.objects.find(o=>o.id==='sofa');return <group>
 <mesh position={[0,.017,l.depth/4-.45]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><planeGeometry args={[1.32,l.depth*.34]}/><meshStandardMaterial color="#a2a7a0" roughness={.97}/></mesh>
 {sofa&&<mesh position={[sofa.x,.018,sofa.z-1.55]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><planeGeometry args={[2.85,2.5]}/><meshStandardMaterial color="#d7d2c9" roughness={1}/></mesh>}
 <FramedPrint position={[-1.95,1.65,kitchen.z+.105]}/><FramedPrint position={[1.75,1.65,kitchen.z+.105]} variant={1}/>
 </group>;
}
function ContactGround({layout}:{layout:HomeLayout}){
 const tex=useMemo(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!;const a=g.createRadialGradient(64,64,17,64,64,64);a.addColorStop(0,'rgba(20,18,14,.35)');a.addColorStop(.5,'rgba(20,18,14,.22)');a.addColorStop(1,'rgba(20,18,14,0)');g.fillStyle=a;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)},[]);useEffect(()=>()=>tex.dispose(),[tex]);
 return <group>{layout.objects.map(o=><mesh key={o.id} position={[o.x,.013,o.z]} rotation={[-Math.PI/2,0,0]} raycast={()=>{}}><planeGeometry args={[o.width*1.08,o.depth*1.08]}/><meshBasicMaterial map={tex} transparent depthWrite={false}/></mesh>)}</group>
}
export default function HomeKit({layout:l,onObject,onHover,onFloor,player,privacy=false,quality=false,immersive=false,openWindows=false}:{layout:HomeLayout;onObject:(id:string)=>void;onHover:(id:string|null)=>void;onFloor:(e:ThreeEvent<MouseEvent>)=>void;player:[number,number];privacy?:boolean;quality?:boolean;immersive?:boolean;openWindows?:boolean}){
 const furniture=useMemo(()=>l.objects.flatMap(o=>pieces(o,l.palette.accent,l.tier==='office')),[l]);const tiles=useMemo(()=>{const p:Part[]=[];for(let x=-l.width/2+.5;x<l.width/2;x++)for(let z=-l.depth/2+.5;z<l.depth/2;z++)p.push({p:[x,-.08,z],s:[.98,.16,.98],color:x>l.width/2-4.4&&z<-l.depth/2+4?'#d0dad2':(l.tier==='office'?(Math.round(x+z)%3?'#858b92':'#90949b'):(Math.round(x+z)%3?'#c3a27e':l.palette.floor))});return p},[l]);
 const service=l.tier==='cafe'?l.objects.filter(o=>['counter','register','worktop','cabinet'].includes(o.kind)):[];const fallback=<><InstancedParts parts={service.length?l.objects.filter(o=>!service.includes(o)).flatMap(o=>pieces(o,l.palette.accent)):furniture} onObject={onObject} onHover={onHover}/>{service.map(o=><CafeServiceFurniture key={o.id} o={o} accent={l.palette.accent} onObject={onObject} onHover={onHover}/>)}</>;
 return <>{quality&&<ContactGround layout={l}/>} {quality&&l.tier!=='office'&&l.tier!=='bank'&&l.tier!=='cafe'&&<HomeDecor layout={l}/>} {quality?<SurfaceFloor layout={l} onFloor={onFloor}/>:<group onClick={onFloor}><InstancedParts parts={tiles}/></group>}{quality?<FurnitureBoundary fallback={fallback}><Suspense fallback={fallback}><DetailedFurnishings layout={l} onObject={onObject} onHover={onHover}/></Suspense></FurnitureBoundary>:fallback}{quality&&<DesktopAccessories layout={l}/>} {l.walls.map((wall,i)=><CutawayWall key={i} wall={wall} color={l.palette.wall} office={l.tier==='office'} immersive={immersive} openWindows={openWindows}/>)}{l.doors.map(d=><RoomDoor key={d.id} door={d} player={player} occupied={!!d.privacy&&privacy} onSelect={onObject} onHover={onHover}/>)}
 {immersive&&(l.tier==='office'?<OfficeCeiling layout={l}/>:<ResidentialCeiling layout={l}/>)}
 {privacy&&<group position={[l.bathroom.x,0,l.bathroom.z]}>{[-1,1].map(sign=><group key={sign}><mesh position={[sign*l.bathroom.width/2,1.6,0]}><boxGeometry args={[.16,3.2,l.bathroom.depth]}/><meshStandardMaterial color={l.palette.wall}/></mesh>{sign===-1?<mesh position={[0,1.6,-l.bathroom.depth/2]}><boxGeometry args={[l.bathroom.width,3.2,.16]}/><meshStandardMaterial color={l.palette.wall}/></mesh>:<>{[[-1.4,1.6],[1.7,1]].map(([x,w])=><mesh key={x} position={[x,1.6,l.bathroom.depth/2]}><boxGeometry args={[w,3.2,.16]}/><meshStandardMaterial color={l.palette.wall}/></mesh>)}</>}</group>)}<mesh position={[0,3.22,0]}><boxGeometry args={[l.bathroom.width,.12,l.bathroom.depth]}/><meshStandardMaterial color="#d5e1d5"/></mesh></group>}
 </>;
}
