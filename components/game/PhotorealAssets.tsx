'use client';
import {Component,Suspense,useEffect,useMemo,useRef,type ReactNode} from 'react';
import {useLoader,useThree,useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {vehiclePoint,type Vehicle} from '@/lib/game/roads';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';

export const DETAIL_PARTS={props:1,sofa_02:1,dining_chair_02:2,accessories:3,vehicles:2} as const;
export type DetailAsset=keyof typeof DETAIL_PARTS;
type Asset=DetailAsset;
class DetailLoader extends THREE.Loader<GLTF>{
 load(name:string,onLoad:(gltf:GLTF)=>void,_progress?: (e:ProgressEvent)=>void,onError?:(err:unknown)=>void){
  (async()=>{const count=DETAIL_PARTS[name as Asset];if(!count)throw Error('Unknown detail asset');
   const parts=await Promise.all(Array.from({length:count},async(_,i)=>{const r=await fetch('/toronto/detail/'+name+'.glb.gz.part'+String(i).padStart(2,'0'));if(!r.ok)throw Error('Detail asset unavailable');const b=await r.arrayBuffer();if(b.byteLength>750*1024)throw Error('Detail part too large');return b;}));
   const decoded=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(decoded.byteLength>20*1024*1024)throw Error('Detail model too large');
   onLoad(await new GLTFLoader(this.manager).parseAsync(decoded,''));
  })().catch(e=>onError?.(e));
 }
}
export const useDetail=(name:Asset)=>useLoader(DetailLoader,name).scene;
class DetailBoundary extends Component<{fallback:ReactNode;children:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return{failed:true}}render(){return this.state.failed?this.props.fallback:this.props.children}}
export function DetailFallback({children,fallback=null}:{children:ReactNode;fallback?:ReactNode}){return <DetailBoundary fallback={fallback}><Suspense fallback={fallback}>{children}</Suspense></DetailBoundary>}

/** Source HDRI sky provides physically based reflections without putting a foreign
 * city's photograph behind Toronto. Outdoor sky is visible only during daylight. */
export function SceneEnvironment({outdoor=false,day=1}:{outdoor?:boolean;day?:number}){
 const {scene,gl,invalidate}=useThree();
 useEffect(()=>{let disposed=false,source:THREE.DataTexture|undefined,target:THREE.WebGLRenderTarget|undefined;
  const previous=scene.environment,background=scene.background,prevIntensity=scene.environmentIntensity,prevBg=scene.backgroundIntensity;
  const webgpu=!!(gl as unknown as {isWebGPURenderer?:boolean}).isWebGPURenderer;
  const pmrem=webgpu?null:new THREE.PMREMGenerator(gl);
  new HDRLoader().load('/toronto/detail/sky.hdr',texture=>{if(disposed){texture.dispose();return;}source=texture;source.mapping=THREE.EquirectangularReflectionMapping;if(pmrem){target=pmrem.fromEquirectangular(source);scene.environment=target.texture;}else{scene.environment=source;}scene.environmentIntensity=outdoor?.50*day+.12:.48; if(outdoor&&day>.25){scene.background=source;scene.backgroundIntensity=.68*day;}invalidate();},undefined,()=>{});
  return()=>{disposed=true;scene.environment=previous;scene.background=background;scene.environmentIntensity=prevIntensity;scene.backgroundIntensity=prevBg;source?.dispose();target?.dispose();pmrem?.dispose();invalidate();};
 },[scene,gl,invalidate,outdoor,day]);return null;
}
export function usePbr(name:string,repeat:[number,number],enabled=true){
 const {invalidate}=useThree();
 const textures=useMemo(()=>{const make=(suffix:string,srgb:boolean)=>{const t=new THREE.Texture();t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=8;return {t,suffix}};return [make('diff',true),make('normal',false),make('rough',false)]},[name,repeat[0],repeat[1]]);
 const [map,normalMap,roughnessMap]=textures.map(x=>x.t);
 useEffect(()=>{if(!enabled)return;let live=true;for(const {t,suffix} of textures){const img=new Image();img.onload=()=>{if(!live)return;t.image=img;t.needsUpdate=true;invalidate()};img.src='/toronto/materials/'+name+'-'+suffix+'.jpg';}return()=>{live=false;for(const {t} of textures)t.dispose()}},[textures,enabled,name,invalidate]);
 return enabled?{map,normalMap,roughnessMap}:{}; 
}
/** Draw many copies with the geometry/materials from a bounded Blender export.
 * Instance transforms are derived from the source model, not inferred collision. */
export function DetailInstances({name,poses,asset='props'}:{name:string;asset?:DetailAsset;poses:{x:number;z:number;yaw:number;scale:number}[]}){
 const scene=useDetail(asset);
 const templates=useMemo(()=>{const src=scene.getObjectByName(name);if(!src)return [];scene.updateMatrixWorld(true);const v: {geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[];matrix:THREE.Matrix4}[]=[];src.traverse(o=>{if(o instanceof THREE.Mesh)v.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()})});return v},[scene,name]);
 const matrices=useMemo(()=>poses.map(p=>{const o=new THREE.Object3D();o.position.set(p.x,.04,p.z);o.rotation.y=p.yaw;o.scale.setScalar(p.scale);o.updateMatrix();return o.matrix.clone()}),[poses]);
 return <group dispose={null}>{templates.map((t,i)=><Batch key={i} template={t} matrices={matrices}/>)}</group>;
}
function Batch({template,matrices}:{template:{geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[];matrix:THREE.Matrix4};matrices:THREE.Matrix4[]}){
 const ref=useRef<THREE.InstancedMesh>(null);const {invalidate}=useThree();useEffect(()=>{if(!ref.current)return;const m=new THREE.Matrix4();matrices.forEach((v,i)=>ref.current!.setMatrixAt(i,m.multiplyMatrices(v,template.matrix)));ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();invalidate()},[template,matrices,invalidate]);
 return matrices.length?<instancedMesh ref={ref} args={[template.geometry,template.material,matrices.length]} castShadow receiveShadow dispose={null}/>:null;
}

/** Existing traffic simulation remains authoritative; GLB render scale respects its compressed collision envelope. */
export function RealVehicleTraffic({vehicles}:{vehicles:Vehicle[]}){
 const scene=useDetail('vehicles');const templates=useMemo(()=>{scene.updateMatrixWorld(true);return ['car-white','car-slate','car-red-suv','ttc-bus','ttc-streetcar'].flatMap((name,i)=>{const source=scene.getObjectByName(name),parts:{geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[];matrix:THREE.Matrix4}[]=[];source?.traverse(o=>{if(o instanceof THREE.Mesh)parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()})});const fleet=vehicles.filter(v=>i<3?v.kind==='car'&&v.id%3===i:v.kind===(i===3?'bus':'streetcar'));return parts.map(part=>({name,part,fleet,i}));});},[scene,vehicles]);
 return <group dispose={null}>{templates.map((t,i)=><MovingBatch key={i} {...t}/>)}</group>;
}
function MovingBatch({part,fleet,i}:{part:{geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[];matrix:THREE.Matrix4};fleet:Vehicle[];i:number}){
 const ref=useRef<THREE.InstancedMesh>(null);const {dummy,matrix}=useMemo(()=>({dummy:new THREE.Object3D(),matrix:new THREE.Matrix4()}),[]);
 useFrame(()=>{if(!ref.current)return;for(let j=0;j<fleet.length;j++){const v=fleet[j],p=vehiclePoint(v);dummy.position.set(p[0],0,p[1]);dummy.rotation.y=(v.axis==='x'?v.direction*Math.PI/2:v.direction===1?0:Math.PI)+(i<3?Math.PI:0);dummy.scale.set(i<3?.60:i===3?.455:.43,i<3?.74:.49,v.length/(i<3?(i===2?4.62:4.55):i===3?12.1:30.2));dummy.updateMatrix();ref.current.setMatrixAt(j,matrix.multiplyMatrices(dummy.matrix,part.matrix));}ref.current.instanceMatrix.needsUpdate=true;});
 return fleet.length?<instancedMesh ref={ref} args={[part.geometry,part.material,fleet.length]} frustumCulled={false} dispose={null}/>:null;
}
