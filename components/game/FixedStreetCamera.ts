'use client';
import {useEffect,useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {dragStreetLook,streetLookDirection,type StreetLook} from '@/lib/game/fixed-street-camera';

export type FixedStreetControl={target:THREE.Vector3;update:()=>void;reset:()=>void;drag:(dx:number,dy:number)=>void};
/** Unlike OrbitControls, no input can translate the camera, change its
 * distance, or rotate the scene. Only the player's validated walking moves
 * its follow position. Street look is a small, in-place viewing adjustment. */
export function useFixedStreetCamera(lookEnabled:boolean):FixedStreetControl{
 const {camera,gl,invalidate}=useThree();
 const control=useMemo<FixedStreetControl>(()=>{
  let look:StreetLook={yaw:0,pitch:0};
  const target=new THREE.Vector3(),aim=new THREE.Vector3(),base=new THREE.Vector3();
  const update=()=>{
   base.subVectors(target,camera.position);
   if(base.lengthSq()<.000001)return;
   if(look.yaw===0&&look.pitch===0){camera.lookAt(target);return;}
   const direction=streetLookDirection([base.x,base.y,base.z],look);
   aim.set(...direction).add(camera.position);camera.lookAt(aim);
  };
  return {target,update,reset(){look={yaw:0,pitch:0};update();invalidate()},drag(dx,dy){look=dragStreetLook(look,dx,dy,(camera as THREE.PerspectiveCamera).aspect||1);update();invalidate()}};
 },[camera,invalidate]);
 useEffect(()=>{
  const canvas=gl.domElement;
  // A fixed welcome shot has no pointer navigation at all.
  if(!lookEnabled)return;
  let pointer:number|null=null,startX=0,startY=0,lastX=0,lastY=0,dragged=false;
  const down=(e:PointerEvent)=>{
   if(pointer!==null||!e.isPrimary||e.button!==0)return;
   pointer=e.pointerId;startX=lastX=e.clientX;startY=lastY=e.clientY;dragged=false;
  };
  const move=(e:PointerEvent)=>{
   if(e.pointerId!==pointer)return;
   if(!dragged&&Math.hypot(e.clientX-startX,e.clientY-startY)<5)return;
   dragged=true;control.drag(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;
  };
  const up=(e:PointerEvent)=>{if(e.pointerId===pointer){pointer=null;dragged=false}};
  const blur=()=>{pointer=null;dragged=false};
  const touch=canvas.style.touchAction;canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',down);
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',blur);
  return()=>{canvas.style.touchAction=touch;canvas.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);window.removeEventListener('blur',blur)};
 },[lookEnabled,gl,control]);
 return control;
}
