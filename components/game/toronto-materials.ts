import * as THREE from 'three';
import type {RealBuilding} from '@/lib/game/real-toronto';
/** Source masses retain actual geometry. Reusable PBR modules are deliberately
 * illustrative, not surveyed facade or tenant photographs. */
export function facadeStyle(b:RealBuilding,normalY:number){
 if(Math.abs(normalY)>.48||b[0]===2612)return 0;
 if(b[6]>5000&&b[1]<80)return 0;
 if(b[1]>32)return 2;
 if(b[1]>15)return Math.abs(b[0])%3===0?3:1;
 return Math.abs(b[0])%9===0?3:1;
}
export function createTorontoMaterials(invalidate:()=>void=()=>{}){
 const loader=new THREE.TextureLoader();let disposed=false;
 const textures:THREE.Texture[]=[];
 const load=(name:string,channel:string,srgb=false)=>{
  const t=loader.load('/toronto/facades/'+name+'-'+channel+'.jpg',()=>{if(!disposed)invalidate()});
  t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;textures.push(t);return t;
 };
 const facade=(name:string)=>{
  const orm=load(name,'orm');
  return new THREE.MeshStandardMaterial({vertexColors:true,map:load(name,'color',true),normalMap:load(name,'normal'),
   roughnessMap:orm,metalnessMap:orm,roughness:1,metalness:1,normalScale:new THREE.Vector2(.75,.75),side:THREE.DoubleSide,envMapIntensity:name==='curtain'?1.35:.8});
 };
 const materials=[new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.02,side:THREE.DoubleSide}),facade('masonry'),facade('curtain'),facade('limestone')];
 return {materials,dispose(){disposed=true;materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}};
}
