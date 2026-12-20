import * as THREE from 'three';
import type {RealBuilding} from '@/lib/game/real-toronto';
/** Original repeatable material kit. Building appearance is illustrative: municipal
 * massing provides geometry, not surveyed facade materials or photographs. */
export function facadeStyle(b:RealBuilding,normalY:number){
 if(Math.abs(normalY)>.48||b[0]===2612)return 0;
 // Keep detailed low-rise landmarks and roof structures as modelled, rather than
 // projecting invented rows of windows over stadiums/post-processing geometry.
 if(b[6]>5000&&b[1]<80)return 0;
 if(b[1]>32)return 2;
 if(b[1]>15)return Math.abs(b[0])%3===0?3:1;
 return Math.abs(b[0])%9===0?3:1;
}
type Kind='brick'|'glass'|'concrete';
function surface(kind:Kind,invalidate:()=>void){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const g=canvas.getContext('2d')!;
 g.scale(2,2);let seed=90217;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const shade=(n:number)=>Math.round(n+(rand()-.5)*11);
 const draw=(photo?:HTMLImageElement)=>{
 if(kind==='glass'){
  const gradient=g.createLinearGradient(0,0,0,256);gradient.addColorStop(0,'#b5c7d6');gradient.addColorStop(.38,'#8199aa');gradient.addColorStop(.57,'#60788b');gradient.addColorStop(1,'#41515d');g.fillStyle='#758592';g.fillRect(0,0,256,256);
  g.fillStyle=gradient;g.fillRect(7,7,242,228);g.fillStyle='rgba(15,24,33,.27)';g.fillRect(15,145,226,88);g.fillStyle='rgba(220,225,229,.14)';for(let y=19;y<150;y+=13)g.fillRect(13,y,230,2);
  g.fillStyle='rgba(220,236,250,.16)';g.beginPath();g.moveTo(7,25);g.lineTo(190,7);g.lineTo(249,7);g.lineTo(7,120);g.fill();
  g.fillStyle='#b7c1c7';g.fillRect(0,0,5,256);g.fillRect(0,0,256,5);g.fillStyle='#6d7980';g.fillRect(251,0,5,256);g.fillRect(0,235,256,21);
 }else{
  g.fillStyle=kind==='brick'?'#9e8c80':'#bcb7aa';g.fillRect(0,0,256,256);
  if(kind==='brick')for(let y=0;y<256;y+=12)for(let x=-((y/12)%2)*22;x<256;x+=44){const tone=shade(0);g.fillStyle='rgb('+[147+tone,101+tone,81+tone].join(',')+')';g.fillRect(x+1,y+1,42,10);}
  else{for(let y=0;y<256;y+=32){g.fillStyle='#b9b7ac';g.fillRect(0,y,256,1);}}
  if(photo){g.drawImage(photo,0,0,256,256);g.fillStyle='rgba(255,255,255,.10)';g.fillRect(0,0,256,256);}
  // Punched windows with recessed dark reveal, separate sill and mullions.
  g.fillStyle=kind==='brick'?'#796553':'#96958b';g.fillRect(55,44,146,164);g.fillStyle='#3f484e';g.fillRect(61,50,134,151);
  const glass=g.createLinearGradient(0,50,0,201);glass.addColorStop(0,'#b5c5cf');glass.addColorStop(.45,'#748e9e');glass.addColorStop(1,'#405664');g.fillStyle=glass;g.fillRect(67,56,122,139);
  g.fillStyle='#c3c5c0';g.fillRect(124,55,6,140);g.fillRect(66,123,124,5);g.fillStyle='#bfb9ac';g.fillRect(50,203,156,7);
 }
 // A small deterministic tonal grain. Filtering handles distance without
 // aliasing; the asset is an original generated texture, not a photograph.
 const pixels=g.getImageData(0,0,512,512);for(let i=0;i<pixels.data.length;i+=4){const v=(rand()-.5)*(kind==='glass'?4:12);for(let c=0;c<3;c++)pixels.data[i+c]+=v;}g.putImageData(pixels,0,0);
 };draw();
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=8;if(kind!=='glass'){const image=new Image();image.onload=()=>{draw(image);tex.needsUpdate=true;invalidate();};image.src='/toronto/materials/'+(kind==='brick'?'red_brick':'painted_plaster_wall')+'-diff.jpg';}return tex;
}
export function createTorontoMaterial(invalidate:()=>void=()=>{}){
 const brick=surface('brick',invalidate),glass=surface('glass',invalidate),concrete=surface('concrete',invalidate);
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:.04,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.uniforms.nbBrick={value:brick};shader.uniforms.nbGlass={value:glass};shader.uniforms.nbConcrete={value:concrete};
  shader.vertexShader='attribute vec2 facadeUv; attribute float facadeKind; varying vec2 nbUv; varying float nbKind;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnbUv=facadeUv; nbKind=facadeKind;');
  shader.fragmentShader='uniform sampler2D nbBrick; uniform sampler2D nbGlass; uniform sampler2D nbConcrete; varying vec2 nbUv; varying float nbKind;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   if(nbKind>0.5){
    vec3 surfaceColor=nbKind<1.5?texture2D(nbBrick,nbUv).rgb:nbKind<2.5?texture2D(nbGlass,nbUv).rgb:texture2D(nbConcrete,nbUv).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,surfaceColor*diffuseColor.rgb,0.88);
   }`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(nbKind>1.5 && nbKind<2.5) roughnessFactor=0.20;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif(nbKind>1.5 && nbKind<2.5) metalnessFactor=0.55;');
 };
 material.customProgramCacheKey=()=> 'northbound-facade-v2';
 return {material,dispose(){material.dispose();brick.dispose();glass.dispose();concrete.dispose()}};
}
