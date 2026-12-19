'use client';
import {useState} from 'react';
import {ArrowLeft,ArrowRight,CheckCircle2,Flag,Lock,Timer,Trophy} from 'lucide-react';
import {SCENARIOS,EXPANSION_PREVIEW,recordKey,type ChallengeView,type Difficulty,type PersonalRecord,type ObjectiveView} from '@/lib/game/challenges';
import type {Command} from '@/lib/game/engine';
import {money} from '@/lib/game/data';

function duration(minutes:number) {
 const days=Math.floor(minutes/1440), hours=Math.floor((minutes%1440)/60), mins=Math.floor(minutes%60);
 return [days?days+'d':'',hours?hours+'h':'',mins?mins+'m':''].filter(Boolean).join(' ')||'0m';
}
function progress(g:ObjectiveView) {
 if(g.metric==='lease'||g.metric==='debtFree'||g.metric==='employment')return g.complete?'Complete':'Not yet';
 return g.unit==='money'?money(g.value)+' / '+money(g.target):g.value+' / '+g.target;
}
export function ChallengeProgress({challenge}:{challenge:ChallengeView}) {
 const done=challenge.objectives.filter(g=>g.complete).length;
 return <div className="challenge-progress">
  <div className="challenge-summary">
   <div><span>{challenge.status==='active'?'Time remaining':'Time used'}</span><strong><Timer size={19}/>{duration(challenge.status==='active'?challenge.remainingMinutes:challenge.elapsedMinutes)}</strong></div>
   <div><span>Objectives</span><strong>{done} / {challenge.objectives.length}</strong></div>
   <div><span>{challenge.status==='won'?'Final score':'Progress score'}</span><strong>{challenge.score} / 100</strong></div>
  </div>
  <progress aria-label="Objectives complete" value={done} max={challenge.objectives.length}/>
  <ul className="challenge-objectives">{challenge.objectives.map(g=><li key={g.metric} className={g.complete?'complete':''}>
   {g.complete?<CheckCircle2 size={19}/>:<Flag size={17}/>}<div><strong>{g.label}</strong><span>{progress(g)}</span></div>
  </li>)}</ul>
  {challenge.status==='active'&&<p className="challenge-tip"><strong>Plan your next move:</strong> {challenge.tip}</p>}
  <p className="challenge-fineprint">All objectives must be met together before the game-time deadline. Leaving the game does not consume time between actions. A journey already started can finish when you return.</p>
 </div>;
}

export function ChallengeLobby({challenge,records,busy,loaded,error,retry,send}:{challenge:ChallengeView|null;records:Record<string,PersonalRecord>;busy:boolean;loaded:boolean;error:string;retry:()=>void;send:(command:Command)=>Promise<boolean>}) {
 const [difficulty,setDifficulty]=useState<Difficulty>('standard'),[name,setName]=useState(''),[selected,setSelected]=useState(SCENARIOS[0].id);
 const scenario=SCENARIOS.find(s=>s.id===selected)!;
 const canStart=loaded&&!busy&&!!name.trim()&&name.trim().length<=22&&!error;
 return <main className="challenge-lobby">
  <div className="challenge-container">
   <header className="challenge-header"><a className="challenge-back" href="/"><ArrowLeft size={18}/> Toronto life</a><span>NORTHBOUND</span></header>
   <section className="challenge-intro">
    <div><span className="eyebrow">NORTHBOUND / CHALLENGE MODE</span><h1>One city.<br/><em>A new ambition.</em></h1><p>Make difficult choices with a fixed starting budget, a game-time deadline and a fresh life. Your regular Toronto story stays safe.</p></div>
    <div className="challenge-intro-mark" aria-hidden="true"><Flag size={66} strokeWidth={1}/></div>
   </section>
   {!loaded&&<div className="challenge-message" role={error?'alert':'status'}>{error||'Loading your challenge records…'}{error&&<button className="secondary" onClick={retry}>Try again</button>}</div>}
   {challenge&&challenge.status!=='active'&&<section className="challenge-result">
    <div className="challenge-result-heading"><Trophy size={32}/><div><span className="eyebrow">{challenge.status==='won'?'CHALLENGE COMPLETED':challenge.status==='expired'?'TIME EXPIRED':'RUN ABANDONED'}</span><h2>{challenge.title}{challenge.medal?' · '+challenge.medal:''}</h2></div></div>
    <ChallengeProgress challenge={challenge}/>
    <p>{challenge.status==='won'?'Your score is recorded for this scenario and difficulty.': 'Review which goals remained. You can try again for free.'}</p>
   </section>}
   <section className="challenge-select"><div className="challenge-section-head"><div><h2>Choose your challenge</h2><p>Three free scenarios · unlimited replays</p></div>
    <div className="challenge-difficulty" aria-label="Difficulty"><button type="button" aria-pressed={difficulty==='standard'} onClick={()=>setDifficulty('standard')}>Standard</button><button type="button" aria-pressed={difficulty==='expert'} onClick={()=>setDifficulty('expert')}>Expert</button></div>
   </div>
   <div className="challenge-cards" role="group" aria-label="Scenario">
    {SCENARIOS.map((s,i)=>{
     const record=records[recordKey(s.id,difficulty)];
     return <button type="button" aria-pressed={selected===s.id} key={s.id} className={'challenge-card '+(selected===s.id?'selected':'')} onClick={()=>setSelected(s.id)}>
      <div className={'challenge-card-art challenge-art-'+i} aria-hidden="true"><div className="challenge-horizon"/><Flag size={28} strokeWidth={1.5}/></div>
      <div className="challenge-card-body"><span className="challenge-length">{s.days[difficulty]} game days · {money(s.cash)} start</span><h3>{s.title}</h3><p>{s.story}</p>
       <div className="challenge-personal">{record?.wins?<>Personal best: {record.bestScore}/100 · {duration(record.bestMinutes!)}<br/>{record.wins} / {record.attempts} wins</>:record?.attempts?record.attempts+' attempt'+(record.attempts===1?'':'s')+' · No win yet':'No personal record yet'}</div>
      </div>
     </button>;
    })}
   </div>
   <div className="challenge-launch">
    <div><h3>{scenario.title}</h3><ul>{scenario.goals.map(g=><li key={g.metric}>{g.label}</li>)}</ul><p className="challenge-fineprint">Standard and Expert use the same budget and goals; Expert has a shorter deadline. Scores are personal, not competitive.</p></div>
    <form onSubmit={e=>{e.preventDefault();if(canStart)void send({type:'challenge_start',id:scenario.id,mode:difficulty,name:name.trim()});}}>
     <label htmlFor="challenge-name">Character name</label><input id="challenge-name" value={name} onChange={e=>setName(e.target.value)} maxLength={22} required placeholder="Enter a name" autoComplete="off"/>
     <button className="primary" type="submit" disabled={!canStart}>{busy?'Saving…':'Start free challenge'} <ArrowRight size={17}/></button>
    </form>
   </div></section>
   <section className="challenge-expansion"><div className="challenge-section-head"><div><span className="eyebrow">FUTURE EXPANSION</span><h2>More Toronto stories</h2><p>Optional scenario pack concept. Not available to purchase yet.</p></div><Lock size={24}/></div>
    <div className="challenge-expansion-grid">{EXPANSION_PREVIEW.map(s=><article key={s.title}><h3>{s.title}</h3><p>{s.story}</p><span>Preview only</span></article>)}</div>
    <p className="challenge-fineprint">No paid boosts, retries, extra game money or deadline extensions. The free challenge library remains playable.</p>
   </section>
  </div>
 </main>;
}
