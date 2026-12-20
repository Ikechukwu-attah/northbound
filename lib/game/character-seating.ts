import * as THREE from 'three';

/** Pose the original MPFB skin and skeleton into a seated animation.
 * Work in character coordinates with a forward +Z axis; do not replace the
 * mesh or swap the appearance. Restore source transforms before returning. */
export function seatedClip(model:THREE.Object3D,seatHeight:number,characterHeight:number):THREE.AnimationClip{
 const bones:THREE.Bone[]=[];model.traverse(n=>{if(n instanceof THREE.Bone)bones.push(n)});
 const snapshot=bones.map(b=>({b,q:b.quaternion.clone(),p:b.position.clone()}));
 const bone=(name:string)=>model.getObjectByName(name);
 model.updateMatrixWorld(true);
 function aim(name:string,child:string,direction:THREE.Vector3){
  const b=bone(name),c=bone(child);if(!b||!c||!b.parent)return;
  const actual=c.getWorldPosition(new THREE.Vector3()).sub(b.getWorldPosition(new THREE.Vector3())).normalize();
  const q=new THREE.Quaternion().setFromUnitVectors(actual,direction.normalize());
  const world=b.getWorldQuaternion(new THREE.Quaternion()).premultiply(q);
  b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));model.updateMatrixWorld(true);
 }
 const pelvis=bone('pelvis');
 if(pelvis?.parent){const p=pelvis.getWorldPosition(new THREE.Vector3());p.y=(seatHeight+.12)/characterHeight;p.z-=.08;pelvis.position.copy(pelvis.parent.worldToLocal(p));model.updateMatrixWorld(true);}
 for(const [side,sign] of [['l',1],['r',-1]] as const){
  // Adapt thigh pitch to each character's leg length so feet stay on the floor.
  const hip=bone('thigh_'+side),knee=bone('calf_'+side),ankle=bone('foot_'+side);
  if(hip&&knee&&ankle){
   const h=hip.getWorldPosition(new THREE.Vector3()),k=knee.getWorldPosition(new THREE.Vector3()),f=ankle.getWorldPosition(new THREE.Vector3());
   const pitch=THREE.MathUtils.clamp((.09/characterHeight+f.distanceTo(k)-h.y)/k.distanceTo(h),-.42,.30);
   aim('thigh_'+side,'calf_'+side,new THREE.Vector3(sign*.10,pitch,Math.sqrt(Math.max(.01,.99-pitch*pitch))));
  }
  aim('calf_'+side,'foot_'+side,new THREE.Vector3(sign*.015,-1,.02));
  aim('foot_'+side,'ball_'+side,new THREE.Vector3(sign*.06,-.34,.94));
  aim('upperarm_'+side,'lowerarm_'+side,new THREE.Vector3(sign*.14,-1,.12));
  aim('lowerarm_'+side,'hand_'+side,new THREE.Vector3(-sign*.15,-.65,.80));
  aim('hand_'+side,'middle_01_'+side,new THREE.Vector3(-sign*.07,-.30,.95));
 }
 const tracks:THREE.KeyframeTrack[]=bones.flatMap(b=>[
  new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',[0,1],[...b.quaternion.toArray(),...b.quaternion.toArray()]),
  new THREE.VectorKeyframeTrack(b.name+'.position',[0,1],[...b.position.toArray(),...b.position.toArray()])
 ]);
 for(const {b,q,p} of snapshot){b.quaternion.copy(q);b.position.copy(p);}model.updateMatrixWorld(true);
 return new THREE.AnimationClip('NorthboundSeated',1,tracks);
}
