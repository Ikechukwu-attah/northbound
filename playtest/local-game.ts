// Isolated single-player browser save adapter. The D1 API is unchanged on the
// original branch; the Netlify build uses this adapter instead.
import {applyCommand,migrateState,newGame,type GameState,type Command} from '../lib/game/engine';
import {availableGeographicEntries} from '../lib/game/geographic-navigation';
const KEY='northbound-netlify-playtest-v1';
type Save={state:GameState;revision:number;mappedDefault?:true};
/** Enter only verified game gateways; do not invent coordinates or move the player. */
function mapArrival(state:GameState):GameState{const entry=availableGeographicEntries(state)[0];return entry?applyCommand(state,{type:"geo_enter",id:entry.door.place}).state:state;}
type Store=Pick<Storage,'getItem'|'setItem'>;
type Input={command?:Command;revision?:number};
const respond=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function localGameRequest(store:Store,init:RequestInit={}):Response{
 let row:Save|null;
 try{
  const raw=store.getItem(KEY);
  row=raw?JSON.parse(raw):null;
  if(row&&(!row.state||!Number.isSafeInteger(row.revision)||row.revision<1))throw new Error('Invalid save');
  if(row)row={...row,state:migrateState(row.state)};
 }catch{return respond({error:'This browser cannot read your local playtest save. Your stored data has not been deleted.'},503);}
 if(!init.method||init.method==='GET'){
  if(row&&!row.mappedDefault){
   const state=mapArrival(row.state);row={state,revision:row.revision+(state!==row.state?1:0),mappedDefault:true};
   try{store.setItem(KEY,JSON.stringify(row))}catch{return respond({error:'Unable to migrate your local save. Your previous save is retained.'},503);}
  }
  return respond(row||{state:null,revision:0});
 }
 if(init.method!=='POST')return respond({error:'Unsupported request.'},405);
 try{
  if(typeof init.body!=='string'||init.body.length>4096)return respond({error:'Invalid request.'},400);
  const input:Input=JSON.parse(init.body);const c=input?.command;
  if(!c||typeof c.type!=='string')return respond({error:'Choose an action.'},400);
  if(input.revision!==(row?.revision??0))return respond({error:'Your progress changed in another tab. Your latest save has been restored.',...(row||{state:null,revision:0})},409);
  if(!row&&c.type!=='start')return respond({error:'Create your character first.'},400);
  if(row&&c.type==='start')return respond({error:'Your character already exists. Continue your story.'},400);
  const result=row?applyCommand(row.state,c):{state:newGame(c),message:'Welcome to your Toronto life.',notifications:[]};
  const revision=(row?.revision??0)+1;
  if(c.type==='start'||(c.type==='arrive'&&!row?.state.journey?.boardingStop)||(row?.state.transit&&!result.state.transit))result.state=mapArrival(result.state);
  try{store.setItem(KEY,JSON.stringify({state:result.state,revision,mappedDefault:true}));}
  catch{return respond({error:'Unable to save to this browser. Storage may be full or disabled. Your previous save has not been overwritten.'},503);}
  return respond({...result,revision});
 }catch(e){return respond({error:e instanceof Error?e.message:'Something went wrong. Please try again.'},400);}
}
export async function playtestRequest(init:RequestInit={}):Promise<Response>{
 try{
  const work=()=>localGameRequest(window.localStorage,init);
  return navigator.locks?await navigator.locks.request(KEY,work):work();
 }catch{return respond({error:'Local browser storage is unavailable.'},503);}
}
