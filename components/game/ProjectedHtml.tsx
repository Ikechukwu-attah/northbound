'use client';
import {useLayoutEffect,useRef,type CSSProperties,type ReactNode} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
type Props={position?:[number,number,number];center?:boolean;transform?:boolean;distanceFactor?:number;zIndexRange?:[number,number];style?:CSSProperties;children:ReactNode};
/** A projected DOM label with a dedicated host/root for the lifetime of each
 * overlay. Retire that root AFTER the R3F/React commit, before removing its host,
 * avoiding concurrent root disposal when switching between street and interiors. */
export default function ProjectedHtml({position=[0,0,0],center=false,transform=false,distanceFactor,zIndexRange=[15,0],style,children}:Props){
 const group=useRef<THREE.Group>(null),host=useRef<HTMLDivElement|null>(null),root=useRef<Root|null>(null);const {gl,camera,size,invalidate}=useThree();
 const v=useRef(new THREE.Vector3()),p=useRef(new THREE.Vector3());
 useLayoutEffect(()=>{
  const parent=gl.domElement.parentElement;if(!parent)return;
  const element=document.createElement('div');element.style.cssText='position:absolute;left:0;top:0;transform-origin:0 0;white-space:nowrap;visibility:hidden';parent.appendChild(element);host.current=element;
  const r=createRoot(element);root.current=r;const stop=(event:Event)=>event.stopPropagation();for(const type of ['pointerdown','pointerup','click','dblclick'])element.addEventListener(type,stop);
  invalidate();
  return()=>{host.current=null;root.current=null;for(const type of ['pointerdown','pointerup','click','dblclick'])element.removeEventListener(type,stop);
   queueMicrotask(()=>{r.unmount();element.remove()});
  };
 },[gl,invalidate]);
 useLayoutEffect(()=>{root.current?.render(<div style={{...style,position:'absolute',transform:center||transform?'translate(-50%,-50%)':'none'}}>{children}</div>);if(host.current)host.current.style.pointerEvents=style?.pointerEvents||'auto';invalidate();},[children,center,transform,style,invalidate]);
 useFrame(()=>{
  const el=host.current,node=group.current;if(!el||!node)return;node.getWorldPosition(v.current);p.current.copy(v.current).project(camera);
  if(p.current.z>1||p.current.z< -1||Math.abs(p.current.x)>1.2||Math.abs(p.current.y)>1.2){el.style.visibility='hidden';return;}
  const depth=(1-p.current.z)/2;
  const distance=camera.position.distanceTo(v.current),scale=transform&&distanceFactor?(camera instanceof THREE.OrthographicCamera?THREE.MathUtils.clamp(camera.zoom/25,.65,1.25):THREE.MathUtils.clamp(distanceFactor/Math.max(1,distance),.45,1.4)):1;
  el.style.visibility='visible';el.style.zIndex=String(Math.round(zIndexRange[1]+(zIndexRange[0]-zIndexRange[1])*depth));el.style.transform='translate3d('+((p.current.x+1)*size.width/2)+'px,'+((1-p.current.y)*size.height/2)+'px,0) scale('+scale+')';
 });
 return <group ref={group} position={position}/>;
}
