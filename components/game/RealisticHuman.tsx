'use client';
import {Component,Suspense,useEffect,useMemo,type ReactNode} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import Human from './Human';
import {seatedClip} from '@/lib/game/character-seating';
import {SKIN_TONES,type Appearance,type HumanAction} from '@/lib/game/characters';
import assets from '@/data/toronto/characters.json';
type Variant=keyof typeof assets;
class CharacterLoader extends THREE.Loader<GLTF>{
 load(key:string,onLoad:(data:GLTF)=>void,_progress?:((event:ProgressEvent)=>void),onError?:((err:unknown)=>void)){
  const parts=assets[key as Variant];if(!parts){onError?.(new Error('Unknown character model'));return;}
  (async()=>{const chunks:Uint8Array[]=[];for(const path of parts){const res=await fetch(path);if(!res.ok)throw new Error('Character asset unavailable');const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.byteLength>750*1024)throw new Error('Invalid character chunk');chunks.push(bytes);}const bytes=new Uint8Array(chunks.reduce((n,v)=>n+v.length,0));let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(decoded.byteLength>12*1024*1024)throw new Error('Character geometry too large');onLoad(await new GLTFLoader(this.manager).parseAsync(decoded,''));})().catch(e=>onError?.(e));
 }
}
type Props={appearance:Appearance;action?:HumanAction;minutes:number;scale?:number;sheltered?:boolean;seatHeight?:number;shadows?:boolean};
class Boundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}}render(){return this.state.failed?this.props.fallback:this.props.children}}
function Model({appearance:a,action='idle',scale=1,seatHeight=.49,shadows=true}:Props){
 const shade=SKIN_TONES.indexOf(a.skin),key:Variant=(a.model==='b'?'female':'male')+'-'+(shade>=5?'dark':'light') as Variant;
 const gltf=useLoader(CharacterLoader,key);
 const model=useMemo(()=>{const obj=clone(gltf.scene);obj.traverse(node=>{if(!(node instanceof THREE.Mesh))return;node.castShadow=shadows;node.receiveShadow=shadows;node.frustumCulled=false;const original=Array.isArray(node.material)?node.material:[node.material];const mats=original.map(source=>{const mat=source.clone() as THREE.MeshStandardMaterial;if(mat.name==='Skin'){mat.roughness=.57;mat.envMapIntensity=.36;const ref=new THREE.Color(shade>=5?'#8f5b42':'#efd0b3'),target=new THREE.Color(a.skin);mat.color.setRGB(Math.min(1.35,target.r/ref.r),Math.min(1.35,target.g/ref.g),Math.min(1.35,target.b/ref.b));}if(mat.name==='Eyes'){mat.roughness=.20;mat.envMapIntensity=.8;}if(mat.name==='Hair'){mat.roughness=.77;mat.alphaTest=.2;}if(mat.name==='Brows'){mat.alphaTest=.15;}if(mat.name==='Hair'&&a.hairstyle==='bald'){mat.transparent=true;mat.opacity=0;mat.depthWrite=false;}if(mat.name==='Clothing'){const tint=new THREE.Color(a.color);mat.color.lerp(tint,.21);}return mat;});node.material=Array.isArray(node.material)?mats:mats[0];});return obj;},[gltf.scene,a.skin,a.color,a.hairstyle,shade,shadows]);
 const mixer=useMemo(()=>new THREE.AnimationMixer(model),[model]);
 const seated=useMemo(()=>action==='sit'?seatedClip(clone(gltf.scene),seatHeight/scale,a.height):undefined,[gltf.scene,seatHeight,scale,a.height,action==='sit']);
 useEffect(()=>{const clip=action==='sit'?seated:gltf.animations.find(c=>c.name===(action==='walk'?'Walk':'Idle'));if(clip){const anim=mixer.clipAction(clip);anim.reset().fadeIn(.14).play();return()=>{anim.fadeOut(.14);};}},[mixer,gltf.animations,action,seated]);
 useEffect(()=>()=>{mixer.stopAllAction();mixer.uncacheRoot(model);model.traverse(n=>{if(n instanceof THREE.Mesh){const m=Array.isArray(n.material)?n.material:[n.material];m.forEach(x=>x.dispose());}})},[mixer,model]);
 useFrame((_,dt)=>mixer.update(Math.min(dt,.06)));
 const width=a.body==='broad'?1.08:a.body==='slim'?.93:1;
 return <group scale={[scale*width,scale*a.height,scale]}><primitive object={model}/></group>;
}
// Walking, standing and seated transit share the same detailed skinned model.
// Other specialist interactions still retain their legacy clips.
export default function RealisticHuman(props:Props){
 const fallback=<Human {...props} scale={props.scale??1}/>;
 if(props.action&&!['idle','walk','wait','sit'].includes(props.action))return fallback;
 return <Boundary fallback={fallback}><Suspense fallback={fallback}><Model {...props}/></Suspense></Boundary>;
}
