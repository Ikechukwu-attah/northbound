import {player} from '@/lib/server/player';
import {getDb} from '@/db';
import {challengeSaves} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {challengeCommand,challengeResponse,emptyChallengeSave,type ChallengeSave} from '@/lib/game/challenges';
import type {Command} from '@/lib/game/engine';

export const dynamic = 'force-dynamic';
function responder(cookie:string|null) {
 return (body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
}
export async function GET(request:Request) {
 const user=await player(request), response=responder(user.cookie);
 const [row]=await getDb().select().from(challengeSaves).where(eq(challengeSaves.userId,user.userId)).limit(1);
 return response(challengeResponse(row?JSON.parse(row.state) as ChallengeSave:emptyChallengeSave(),row?.revision??0));
}
export async function POST(request:Request) {
 const user=await player(request), response=responder(user.cookie);
 const origin=request.headers.get('origin');
 if(origin&&origin!==new URL(request.url).origin)return response({error:'Invalid request origin.'},403);
 const body=await request.text();
 if(body.length>4096)return response({error:'Request too large.'},413);
 try {
  const input=JSON.parse(body);
  if(!input||typeof input.command?.type!=='string')return response({error:'Choose an action.'},400);
  const c=input.command as Command, db=getDb();
  const [row]=await db.select().from(challengeSaves).where(eq(challengeSaves.userId,user.userId)).limit(1);
  const previous=row?JSON.parse(row.state) as ChallengeSave:emptyChallengeSave();
  const revision=row?.revision??0;
  if(input.revision!==revision)return response({...challengeResponse(previous,revision),error:'Another tab changed your challenge. Your latest save is restored.'},409);
  const result=challengeCommand(previous,c);
  const updatedAt=new Date().toISOString();
  const state=JSON.stringify(result.save);
  const writes=row
   ? await db.update(challengeSaves).set({state,revision:revision+1,updatedAt}).where(and(eq(challengeSaves.userId,user.userId),eq(challengeSaves.revision,revision))).returning({revision:challengeSaves.revision})
   : await db.insert(challengeSaves).values({userId:user.userId,state,revision:1,updatedAt}).onConflictDoNothing().returning({revision:challengeSaves.revision});
  if(!writes.length) {
   const [latest]=await db.select().from(challengeSaves).where(eq(challengeSaves.userId,user.userId)).limit(1);
   return response({...challengeResponse(latest?JSON.parse(latest.state):emptyChallengeSave(),latest?.revision??0),error:'Another tab saved first. Your latest save is restored.'},409);
  }
  return response({...challengeResponse(result.save,revision+1),message:result.message,notifications:result.notifications});
 } catch(e) {
  return response({error:e instanceof Error?e.message:'Something went wrong. Please try again.'},400);
 }
}
