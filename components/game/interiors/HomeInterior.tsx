'use client';
import Html from '../ProjectedHtml';
import {useFrame,useThree,type ThreeEvent} from '@react-three/fiber';
import {useRef,useEffect,useMemo,useState,Component,type ReactNode,type RefObject} from 'react';
import * as THREE from 'three';
import {interiorLayout,interiorPosition,interiorNavigation,interiorSegment,furnitureSeat,isSeat,CAFE_MENU,type InteriorState,type HomeLayout} from '@/lib/game/interiors';
import {interiorCameraDistance} from '@/lib/game/interior-camera';
import {movementKey,blocksMovement,directionVector,type Direction} from '@/lib/game/ui';
import {ROLES} from '@/lib/game/life';
import {daylightAt} from '@/lib/game/solar';
import {npcAppearance,type HumanAction} from '@/lib/game/characters';
import type {GameState,Command} from '@/lib/game/engine';
import type {Peer} from '@/lib/game/multiplayer';
import {distance,placeById,type Point} from '@/lib/game/world';
import Human from '../Human';
import RealisticHuman from '../RealisticHuman';
import {BrowserCanvas} from '../BrowserRenderer';
import {SceneEnvironment} from '../PhotorealAssets';
import PlayerName from '../PlayerName';
import HomeKit from './HomeKit';
import {CafeMenuBoard} from './ModernCafe';
import {WindowCity} from './WindowCity';
import ObjectHint from './ObjectHint';
import {cafeStatus} from '@/lib/game/interiors';
type Props={game:GameState;peers:Peer[];serverTime?:number;send:(c:Command)=>Promise<boolean>;busy:boolean;movementEnabled:boolean;reset:number;quality:boolean;onBank?:()=>void};
type LocalMotion={point:Point;moving:boolean;loading:boolean};
function Resident({appearance,name,code,interior,minutes,offset=0,hidden=false,realistic=false,localMotion,moving=false}:{localMotion?:RefObject<LocalMotion>;moving?:boolean;realistic?:boolean;appearance:GameState['life']['appearance'];name:string;code?:string;interior:InteriorState;minutes:number;offset?:number;hidden?:boolean}){
 const actor=useRef<THREE.Group>(null),prev=useRef<Point>(interior.position);const [active,setActive]=useState(false);const o=interiorLayout(interior).objects.find(o=>o.id===(interior.seat||interior.pose?.object)),action=interior.pose?.action;
 const lying=active&&action==='sleep',sitting=!!interior.seat||active&&['relax','sit','eat'].includes(action||''),privateUse=active&&['shower','bathroom'].includes(action||'');
 useFrame(()=>{if(!actor.current)return;const p=localMotion&&!interior.movement?localMotion.current.point:interiorPosition(interior,Date.now()+offset),dx=p[0]-prev.current[0],dz=p[1]-prev.current[1],using=!localMotion?.current.moving&&!!interior.pose&&interior.pose.until>Date.now()+offset;
  if((using||interior.seat&&!localMotion?.current.moving)&&o){if(action==='sleep'){actor.current.position.set(o.x,.94,o.z+.65);actor.current.rotation.y=0;}else if(interior.seat||['relax','sit','eat'].includes(action||'')){const seat=furnitureSeat(o);actor.current.position.set(seat.x,0,seat.z);actor.current.rotation.y=seat.yaw;}else{actor.current.position.set(p[0],0,p[1]);actor.current.rotation.y=Math.atan2(o.x-p[0],o.z-p[1]);}}
  else{actor.current.position.set(p[0],0,p[1]);if(Math.hypot(dx,dz)>.001)actor.current.rotation.y=Math.atan2(dx,dz);}prev.current=p;if(using!==active)setActive(using);
 });
 const animation:HumanAction=interior.movement||moving?'walk':lying?'sleep':sitting?active&&action==='eat'?'eat':'sit':active&&action==='cook'?'cook':active&&['resume','office_work'].includes(action||'')?'type':active&&action==='talk'?'talk':active&&action==='coffee'?'coffee':'idle';
 return <group ref={actor} position={[interior.position[0],0,interior.position[1]]} rotation={[0,Math.PI,0]} visible={!privateUse&&!hidden}><PlayerName name={name} code={code} height={lying?.5:sitting?2:2.5}/><group rotation={lying?[-Math.PI/2,0,0]:[0,0,0]}>{realistic?<RealisticHuman sheltered appearance={appearance} scale={1} minutes={minutes} action={animation==='walk'?'walk':sitting?'sit':'idle'} seatHeight={o&&isSeat(o)?furnitureSeat(o).height:.49}/>:<Human sheltered appearance={appearance} scale={1} minutes={minutes} action={animation}/>}</group>{!!code&&!active&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.025,0]}><ringGeometry args={[.35,.45,24]}/><meshBasicMaterial color={code?'#69dce3':'#baff65'}/></mesh>}</group>;
}
function Occupants({i,minutes,quality}:{i:InteriorState;minutes:number;quality:boolean}){
 const l=interiorLayout(i),cafe=i.kind==='cafe',seat=l.objects.find(o=>o.id==='customer-chair'),housemate=l.objects.find(o=>o.id==='housemate-chair'),hour=minutes%1440/60;const Actor=quality?RealisticHuman:Human;const staff=hour>=7&&hour<20||!!i.order,homeAwake=hour>=7&&hour<23;
 if(i.kind==='office')return <group position={[-2,0,-3]} rotation={[0,Math.PI,0]}>{quality?<RealisticHuman sheltered scale={1} appearance={npcAppearance(361)} minutes={minutes} action="idle"/>:<Actor sheltered scale={1} appearance={npcAppearance(361)} minutes={minutes} action="type"/>}</group>;
 if(i.kind==='bank')return <><group position={[-2,0,-6.4]} rotation={[0,0,0]}><Actor sheltered scale={1} appearance={npcAppearance(305)} minutes={minutes} action="wait"/></group><group position={[7.3,0,2]} rotation={[0,-Math.PI/2,0]}><Actor sheltered scale={1} appearance={npcAppearance(146)} minutes={minutes} action="talk"/></group><group position={[-5.5,0,4.6]} rotation={[0,Math.PI,0]}><Actor sheltered scale={1} appearance={npcAppearance(418)} minutes={minutes} action="sit"/></group></>;
 return <>{cafe?<>{staff&&<group position={[-3.15,0,-4.65]}><Actor sheltered scale={1} appearance={npcAppearance(231)} minutes={minutes} action="idle"/></group>}{staff&&<group position={[1.65,0,-4.65]}><Actor sheltered scale={1} appearance={npcAppearance(232)} minutes={minutes} action='idle'/></group>}{staff&&Array.from({length:i.queue||0},(_,n)=><group key={n} position={[-l.width/2+1,0,-.4+n*1.35]} rotation={[0,Math.PI/2,0]}><Actor sheltered scale={1} appearance={npcAppearance(354+n*31)} minutes={minutes} action="wait"/></group>)}{staff&&seat&&<group position={[seat.x,0,seat.z]} rotation={[0,furnitureSeat(seat).yaw,0]}><Actor sheltered scale={1} appearance={npcAppearance(Math.floor(minutes/1440)%2?477:612)} minutes={minutes} action="sit"/></group>}</>:homeAwake&&<><group position={[1.65,0,-l.depth/2+2.5]} rotation={[0,-Math.PI/2,0]}><Actor sheltered scale={1} appearance={npcAppearance(725)} minutes={minutes} action="idle"/></group>{housemate&&<group position={[housemate.x,0,housemate.z]} rotation={[0,Math.PI,0]}><Actor sheltered scale={1} appearance={npcAppearance(856)} minutes={minutes} action="sit"/></group>}</>}</>;
}
function Room({game,peers,serverTime,send,busy,movementEnabled,reset,onBank,quality}:Props){
 const i=game.interior!,l=interiorLayout(i),cafe=i.kind==='cafe',{camera,size,gl}=useThree(),keys=useRef(new Set<Direction>());
 const look=useRef({yaw:0,pitch:0,drag:null as null|{id:number;x:number;y:number}});
 const [windowReady,setWindowReady]=useState(false);
 const [dismissed,setDismissed]=useState<string|null>(null),[selected,setSelected]=useState<string|null>(null),[hovered,setHovered]=useState<string|null>(null),[position,setPosition]=useState<Point>(i.position),[poseActive,setPoseActive]=useState(false),[job,setJob]=useState(ROLES[0].id);
 const offset=useMemo(()=>serverTime?serverTime-Date.now():0,[serverTime]);
 const motion=useRef<LocalMotion>({point:i.position,moving:false,loading:false}),saved=useRef<Point>(i.position),pending=useRef<Point|null>(null),lastSync=useRef(0),guided=useRef(!!i.movement),moveRef=useRef(false),[moving,setMoving]=useState(false);
 const live=useRef({i,busy,send,movementEnabled,minutes:game.minutes,energy:game.needs.energy});live.current={i,busy,send,movementEnabled,minutes:game.minutes,energy:game.needs.energy};
 const nav=useMemo(()=>interiorNavigation(i,game.minutes),[l,i.kind,i.queue,!!i.order,game.minutes]);
 useEffect(()=>{const seat=l.objects.find(o=>o.id===i.seat);if(seat)look.current.yaw=furnitureSeat(seat).yaw+Math.PI;},[i.seat,l]);
 useEffect(()=>{look.current.yaw=0;look.current.pitch=0;motion.current.point=i.position;saved.current=i.position;pending.current=null},[reset,l]);
 useEffect(()=>{if(i.movement)return;const p=i.position;if(guided.current){guided.current=false;motion.current.point=saved.current=p;pending.current=null;}else if(distance(p,saved.current)>.005&&(!pending.current||distance(p,pending.current)>.005)){motion.current.point=saved.current=p;pending.current=null;}},[i.position,i.movement]);
 useEffect(()=>{const el=gl.domElement,down=(e:PointerEvent)=>{if(!movementEnabled||!e.isPrimary||e.button!==0)return;look.current.drag={id:e.pointerId,x:e.clientX,y:e.clientY}},move=(e:PointerEvent)=>{const d=look.current.drag;if(!d||d.id!==e.pointerId||!movementEnabled)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;look.current.yaw-=dx*.004;look.current.pitch=THREE.MathUtils.clamp(look.current.pitch-dy*.003,-.32,.4)},up=()=>{look.current.drag=null};el.addEventListener('pointerdown',down);window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',up);return()=>{el.removeEventListener('pointerdown',down);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);window.removeEventListener('blur',up)}},[gl,movementEnabled]);
 useEffect(()=>{const down=(e:KeyboardEvent)=>{if(!live.current.movementEnabled||blocksMovement(e.target as HTMLElement))return;const key=movementKey(e);if(key){keys.current.add(key);e.preventDefault()}},up=(e:KeyboardEvent)=>{const key=movementKey(e);if(key)keys.current.delete(key)},clear=()=>keys.current.clear(),visibility=()=>{if(document.hidden)clear()};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',visibility);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',visibility);clear()}},[]);
 useFrame((_,dt)=>{
  const state=live.current,t=performance.now();let p=motion.current.point,walking=false;
  if(state.i.movement){guided.current=true;const previous=motion.current.point;p=interiorPosition(state.i);const dx=p[0]-previous[0],dz=p[1]-previous[1];if(Math.hypot(dx,dz)>.001){const desired=Math.atan2(-dx,-dz),delta=Math.atan2(Math.sin(desired-look.current.yaw),Math.cos(desired-look.current.yaw));look.current.yaw+=delta*(1-Math.exp(-Math.min(dt,.25)*8));}motion.current.point=p;walking=true}
  else{
   if(guided.current){guided.current=false;p=motion.current.point=saved.current=state.i.position;pending.current=null}
   if(!state.movementEnabled)keys.current.clear();
   if(state.movementEnabled&&keys.current.size&&(!state.busy||!!pending.current)){
    const v=directionVector(keys.current),yaw=look.current.yaw,step=Math.min(dt,.25)*(state.energy<20?1.2:2.15),dx=(Math.cos(yaw)*v.x-Math.sin(yaw)*v.y)*step,dz=(-Math.sin(yaw)*v.x-Math.cos(yaw)*v.y)*step;
    const anchor=pending.current||saved.current;const candidates:Point[]=[[p[0]+dx,p[1]+dz],[p[0]+dx,p[1]],[p[0],p[1]+dz]];
    const next=candidates.find(q=>distance(anchor,q)<1.23&&distance(q,p)>.0001&&interiorSegment(p,q,nav)&&interiorSegment(anchor,q,nav));
    if(next){p=motion.current.point=next;walking=true;}
   }
   if(distance(saved.current,motion.current.point)>.012&&!pending.current&&!state.busy&&(t-lastSync.current>210||!walking)){
    const target:Point=[...motion.current.point];pending.current=target;lastSync.current=t;
    void state.send({type:'interior_move',point:target}).then(ok=>{if(ok)saved.current=target;else{motion.current.point=saved.current;keys.current.clear()}}).finally(()=>{pending.current=null});
   }
  }
  motion.current.moving=walking;if(moveRef.current!==walking){moveRef.current=walking;setMoving(walking);if(walking)setSelected(null)}
  // A normal third-person camera: avatar stays visible, walls and furniture
  // retain their real height. Drag rotates the camera around the player only.
  const seat=!walking&&!state.i.movement?l.objects.find(o=>o.id===state.i.seat):undefined;
  const target:Point=seat?[seat.x,seat.z]:p;
  const yaw=look.current.yaw,boom=interiorCameraDistance(l,target,yaw,3.35),height=2.15+look.current.pitch;
  camera.position.set(target[0]+Math.sin(yaw)*boom,height,target[1]+Math.cos(yaw)*boom);camera.lookAt(target[0],seat?.kind==='sofa'?1.0:1.15,target[1]);camera.updateMatrixWorld();
  if(distance(p,position)>.12)setPosition(p);const active=!!state.i.pose&&state.i.pose.until>Date.now();if(active!==poseActive)setPoseActive(active);
 });
 const privacy=poseActive&&['bathroom','shower'].includes(i.pose?.action||''),locked=busy||moving||!movementEnabled||!!i.movement;
 const use=(id:string,mode?:string)=>{if(locked)return;void send({type:id==='exit'?'exit_home':'interior_use',id,mode})};
 const select=(id:string)=>{setDismissed(null);const door=l.doors.find(d=>d.id===id);if(door&&id!=='exit'){if(!locked&&!privacy)void send({type:'interior_walk',point:door.rotation?[door.x+(position[0]>door.x?-1:1),door.z]:[door.x,door.z+(position[1]>door.z?-1:1)]});return;}setSelected(id);};
 const floor=(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();if(e.delta<5&&!locked){setSelected(null);setHovered(null);void send({type:'interior_walk',point:[e.point.x,e.point.z]})}};
 const nearest=l.objects.filter(o=>o.use&&distance(o.use,position)<2.1).sort((a,b)=>distance(a.use!,position)-distance(b.use!,position))[0]?.id;
 useEffect(()=>{if(dismissed&&dismissed!==nearest)setDismissed(null)},[nearest,dismissed]);
 const dismiss=()=>{setDismissed(selected||hovered||nearest||null);setSelected(null);setHovered(null)};
 useEffect(()=>{const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();dismiss()}};window.addEventListener('keydown',escape,true);return()=>window.removeEventListener('keydown',escape,true)});
 const visibleId=privacy?null:(selected||i.seat||(hovered!==dismissed?hovered:null)||(nearest!==dismissed?nearest:null)),o=l.objects.find(o=>o.id===visibleId),at=!!o?.use&&distance(i.position,o.use)<.65&&!i.movement;
 const occupied=l.objects.find(o=>o.id===(i.seat||poseActive&&i.pose?.object));const popupPlayer:Point=occupied&&['bed','sofa','chair'].includes(occupied.kind)?[occupied.x,occupied.z]:position;
 const light=daylightAt(game.minutes).light;
 return <><color attach="background" args={[i.kind==='office'?'#dce5ec':'#dce3d2']}/>{quality&&<SceneEnvironment/>}<ambientLight intensity={quality?.23:i.kind==='office'?.65:.45+light*.30}/><hemisphereLight args={['#edf5ff','#9a8d7b',quality?.6:1.2]}/>{quality&&<><pointLight position={[0,3.0,2]} intensity={14} distance={10} color="#fff0db" decay={2}/><pointLight position={[-4,3.0,-4]} intensity={14} distance={12} color="#f4f4ff" decay={2}/><pointLight position={[4,3.0,-4]} intensity={12} distance={12} color="#fff2e0" decay={2}/></>}<directionalLight position={[-8,15,5]} intensity={quality?(i.kind==='office'?1.35:1.5):i.kind==='office'?1.35:1.9} castShadow={quality} shadow-mapSize={[2048,2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-normalBias={.02}/>{quality&&game.geo&&<WindowCity game={game} layout={l} onReady={setWindowReady}/>}<HomeKit openWindows={!!game.geo&&windowReady} immersive quality={quality} layout={l} player={position} privacy={privacy} onObject={select} onHover={setHovered} onFloor={floor}/>
 <Resident realistic={quality} localMotion={motion} moving={moving} appearance={game.life.appearance} name={game.name} interior={i} minutes={game.minutes}/>{peers.filter(p=>p.interior).slice(0,size.width<=620?6:12).map(p=><Resident key={p.id} appearance={p.appearance} name={p.name} code={p.id} interior={p.interior!} minutes={p.minutes} offset={offset}/>)}
 {(cafe||i.kind==='office'||i.kind==='bank'||i.tier==='room')&&<Occupants quality={quality} i={i} minutes={game.minutes}/>}
 {cafe&&<CafeMenuBoard layout={l} name={placeById(i.place)?.name||'Coffee house'}/>}
 {cafe&&occupied&&occupied.kind==='chair'&&(!!i.order?.paid||i.pose?.action==='eat')&&<group position={[occupied.x,.82,occupied.z+1.15]}><mesh><cylinderGeometry args={[.3,.32,.05,18]}/><meshStandardMaterial color="#f3f0e7"/></mesh><mesh position={[0,.09,0]}><boxGeometry args={[.3,.1,.22]}/><meshStandardMaterial color="#c79a54"/></mesh><mesh position={[.4,.11,.08]}><cylinderGeometry args={[.12,.1,.24,14]}/><meshStandardMaterial color="#e4ded0"/></mesh></group>}

 {i.kind==='bank'&&<><group position={[-2,2.9,-7.82]}><mesh><boxGeometry args={[6,1.3,.12]}/><meshStandardMaterial color="#244b40"/></mesh><Html transform position={[0,0,.08]} distanceFactor={5} zIndexRange={[2,1]}><span className="room-sign" style={{color:'#f4ead0',letterSpacing:'2px',fontSize:'13px'}}>NEIGHBOURHOOD CREDIT UNION</span></Html></group><mesh position={[6.4,1.1,-5]}><boxGeometry args={[1.3,2.1,.5]}/><meshStandardMaterial color="#2f6d5b"/></mesh></>}
 {privacy&&<Html center position={[l.bathroom.x,3.5,l.bathroom.z]} zIndexRange={[9,5]}><span className="object-label">Door closed · {i.pose?.action==='shower'?'Showering':'Bathroom occupied'}</span></Html>}
 {visibleId==='exit'&&<ObjectHint player={popupPlayer} seated={!!i.seat} position={[0,2,l.depth/2]}><button className="object-label exit-label" disabled={locked} onClick={()=>use('exit')}>Exit through door ↗</button></ObjectHint>}
 {o?.use&&<ObjectHint player={popupPlayer} seated={!!i.seat} position={[o.x,2.6,o.z]}><div className="object-actions" onKeyDown={e=>e.stopPropagation()}><button className="object-dismiss" aria-label="Dismiss object" onClick={dismiss}>×</button>
 {isSeat(o)?<><strong>{o.kind==='sofa'?'Sofa':i.kind==='cafe'?'Café table':'Chair'}</strong>{i.seat===o.id?<><button disabled={locked} onClick={()=>send({type:'interior_stand'})}>Stand up</button>{i.kind==='cafe'&&<><button disabled={locked||!i.order?.paid} onClick={()=>use(o.id,'eat')}>Eat your order</button><button disabled={locked} onClick={()=>use(o.id,'rest')}>Rest · 30 min</button></>}{o.kind==='sofa'&&i.kind!=='cafe'&&<button disabled={locked} onClick={()=>use(o.id)}>{o.label}</button>}</>:<><button disabled={locked} onClick={()=>use(o.id,'sit')}>Sit down</button>{o.kind==='sofa'&&i.kind!=='cafe'&&<button disabled={locked} onClick={()=>use(o.id)}>{o.label}</button>}</>}</>:i.kind==='office'?<><strong>{o.label||o.kind}</strong><button disabled={locked} onClick={()=>use(o.id)}>{!at?'Walk to '+o.kind:o.action==='office_work'||o.action==='office_clean'?'Start assigned shift':o.label}</button></>:i.kind==='bank'?(()=>{const t=i.ticket,called=!!t?.called;return <><strong>{o.id==='atm'?'ATM':o.id==='ticket'?'Ticket machine':o.id==='advisor'?'Advisor desk':'Teller'}</strong>{o.id==='ticket'?<button disabled={locked} onClick={()=>use(o.id)}>{called?'Ticket #'+t!.n+' · now serving #'+t!.serving:'Take a number'}</button>:<>{!at&&<button disabled={locked} onClick={()=>use(o.id)}>Walk over</button>}{o.id==='atm'?<button disabled={!onBank} onClick={()=>onBank?.()}>Open ATM</button>:<button disabled={!onBank||!called} onClick={()=>onBank?.()}>{called?'Open banking':'Take a number first'}</button>}</>}</>;})():
 o.kind==='desk'?<><strong>Your laptop</strong>{!at?<button disabled={locked} onClick={()=>use(o.id,'approach')}>Walk to laptop</button>:<><button disabled={locked} onClick={()=>use(o.id)}>Prepare résumé · 60 min</button><label>Role<select value={job} onChange={e=>setJob(e.target.value)}>{ROLES.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button disabled={locked} onClick={()=>use(o.id,'tailor:'+job)}>Tailor résumé · 60 min</button><button disabled={locked} onClick={()=>use(o.id,'apply:'+job)}>Apply · 45 min</button></>}</>:
 o.id==='counter'?<><strong>Order at counter</strong>{!!i.queue&&<small>{i.queue} customers ahead · about {i.queue*2} game min</small>}{CAFE_MENU.map(m=><button key={m.id} disabled={locked||!!i.order} onClick={()=>use(o.id,m.id)}>{m.name} · ${(m.price/100).toFixed(2)}</button>)}{i.order&&<small>{cafeStatus(i)}</small>}</>:
 o.id==='register'?<><strong>The till</strong><button disabled={locked||!i.order||i.order.paid} onClick={()=>use(o.id)}>Pay {i.order?'$'+((CAFE_MENU.find(m=>m.id===i.order?.item)?.price||0)/100).toFixed(2):''}</button>{i.order&&!i.order.paid&&<button disabled={locked} onClick={()=>use(o.id,'cancel')}>Cancel unpaid order</button>}</>:
 <><strong style={{textTransform:'capitalize'}}>{o.label?.replace(/ ·.*$/,'')||o.kind}</strong><button disabled={locked} onClick={()=>use(o.id)}>{o.label}{o.action==='cook'&&<small>{game.life.groceries} pantry portions</small>}</button></>}
 </div></ObjectHint>}
 </>;
}
class Boundary extends Component<{children:ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}}render(){return this.state.failed?<div className="webgl-error">This interior needs WebGPU or WebGL 2. You can still exit using the controls below.</div>:this.props.children}}
export default function HomeInterior(props:Props){return <Boundary><BrowserCanvas shadows={props.quality} dpr={[1,props.quality?1.5:1]} camera={{position:[0,2.15,4],fov:65,near:.06,far:150}} quality={props.quality} exposure={1.18}><Room {...props}/></BrowserCanvas></Boundary>}
