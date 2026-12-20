'use client';
import * as THREE from 'three';
import {Canvas,type CanvasProps,type GLProps} from '@react-three/fiber';
import {useCallback,useMemo,useState} from 'react';

const KEY='northbound-webgpu-unavailable';
function markUnavailable(){try{sessionStorage.setItem(KEY,'1')}catch{}}
function unavailable(){try{return sessionStorage.getItem(KEY)==='1'}catch{return false}}
/** Feature-detect an actual hardware adapter and record the backend on the
 * canvas. A device loss remounts a fresh canvas using WebGL2, so an already
 * bound WebGPU context never has to become WebGL on the same element. */
function browserRenderer(exposure:number,quality:boolean,force:boolean,onFailure:()=>void):GLProps{
 return async (settings)=>{
  const canvas=settings.canvas as HTMLCanvasElement;
  const forceWebGL=force||unavailable()||new URLSearchParams(location.search).get('renderer')==='webgl';
  if(!forceWebGL&&'gpu' in navigator&&quality){
   let adapter:GPUAdapter|null=null;
   try{adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});}catch{}
   const info=adapter?.info as (GPUAdapterInfo&{isFallbackAdapter?:boolean})|undefined;
   const software=info?.isFallbackAdapter||/swiftshader|llvmpipe|software|lavapipe/i.test([info?.architecture,info?.description,info?.device,info?.vendor].join(' '));
   if(adapter&&!software){
    try{
     const {WebGPURenderer}=await import('three/webgpu');
     const renderer=new WebGPURenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
     renderer.onDeviceLost=()=>{markUnavailable();onFailure();};
     await renderer.init();
     renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
     canvas.dataset.northboundRenderer=(renderer.backend as unknown as {isWebGPUBackend?:boolean}).isWebGPUBackend?'WebGPU':'WebGL2';
     return renderer as unknown as THREE.WebGLRenderer;
    }catch(error){
     markUnavailable();onFailure();throw error;
    }
   }
  }
  const renderer=new THREE.WebGLRenderer({...settings,canvas,antialias:quality,powerPreference:'high-performance',alpha:false});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;
  canvas.dataset.northboundRenderer='WebGL2';
  return renderer;
 };
}
export function BrowserCanvas({exposure=1.12,quality=true,...props}:Omit<CanvasProps,'gl'>&{quality?:boolean;exposure?:number}){
 const [fallback,setFallback]=useState(false);
 const fail=useCallback(()=>setFallback(true),[]);
 const gl=useMemo(()=>browserRenderer(exposure,quality,fallback,fail),[exposure,quality,fallback,fail]);
 return <Canvas {...props} key={fallback?'webgl-fallback':'automatic'} gl={gl}/>;
}
