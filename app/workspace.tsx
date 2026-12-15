"use client";
import {useEffect,useState} from "react";
import {BookOpen,Code2,Dumbbell,Flame,Play,Pause,Square,Trash2,Clock3,Sparkles,Check,X} from "lucide-react";
import {useThemedConfirm} from "./themed-controls";
import type {Cat} from "./offline";
import {type Timer,type Session,elapsed,clock,getTier,tiers,readTimer,writeTimer,pauseTimer,resumeTimer} from "./timing";

export const activities=[{key:"study",name:"Study",color:"var(--study)",icon:BookOpen},{key:"project",name:"Personal project",color:"var(--project)",icon:Code2},{key:"physical",name:"Physical exercise",color:"var(--physical)",icon:Dumbbell}] as const;
export function Workspace({account,onFinish,syncing}:{account:string|null;onFinish:(session:Session)=>Promise<boolean>;syncing:boolean}){
 const confirm=useThemedConfirm();
 const [timer,setTimer]=useState<Timer|null>(null),[category,setCategory]=useState<Cat>("study"),[now,setNow]=useState(0),[error,setError]=useState(""),[finishing,setFinishing]=useState(false),[celebration,setCelebration]=useState<Session|null>(null);
 useEffect(()=>{if(!account){setTimer(null);return}const restore=()=>{const t=readTimer(account);setTimer(t);if(t)setCategory(t.category);setNow(Date.now())};restore();const storage=(e:StorageEvent)=>{if(e.key==="momentum-timer-"+account)restore()};window.addEventListener("storage",storage);return()=>window.removeEventListener("storage",storage)},[account]);
 useEffect(()=>{setNow(Date.now());if(!timer||timer.runningSince===null)return;const interval=window.setInterval(()=>setNow(Date.now()),250);const refresh=()=>setNow(Date.now());window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.clearInterval(interval);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)}},[timer]);
 useEffect(()=>{if(!celebration)return;const dismiss=(e:KeyboardEvent)=>{if(e.key==="Escape")setCelebration(null)};window.addEventListener("keydown",dismiss);return()=>window.removeEventListener("keydown",dismiss)},[celebration]);
 const update=(next:Timer|null)=>{if(!account||!writeTimer(account,next)){setError("Device storage is unavailable. Open Momentum in a browser that allows site storage.");return false}setTimer(next);setNow(Date.now());setError("");return true};
 const start=()=>{if(!account){setError("Sign in online before starting a session.");return}const existing=readTimer(account);if(existing){setTimer(existing);setCategory(existing.category);return}update({id:crypto.randomUUID(),account,category,elapsedMs:0,runningSince:Date.now()})};
 const pause=()=>{if(!account)return;const current=readTimer(account);if(current)update(pauseTimer(current))};
 const resume=()=>{if(!account)return;const current=readTimer(account);if(current)update(resumeTimer(current))};
 const discard=async()=>{if(await confirm.ask("Discard this timed session? No time will be logged."))update(null)};
 const finish=async()=>{if(!account||finishing||syncing)return;const t=readTimer(account);if(!t)return;const finishedAt=Date.now();const seconds=Math.floor(elapsed(t,finishedAt)/1000);if(seconds<1){setError("Time at least one second before finishing.");return}
  // Freeze the timer before saving; if the save fails it remains paused and can be retried.
  if(!update(pauseTimer(t,finishedAt)))return;
  setFinishing(true);const d=new Date(finishedAt);const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const session:Session={id:t.id,category:t.category,date,durationSeconds:seconds,completedAt:finishedAt};
  try{if(await onFinish(session)){update(null);setCelebration(session)}else setError("Could not save this session. It remains paused; try Finish again.")}catch{setError("Could not save this session. Try Finish again.")}finally{setFinishing(false)}
 };
 const ms=timer?elapsed(timer,now):0,seconds=Math.floor(ms/1000);
 const selected=activities.find(c=>c.key===(timer?.category||category))||activities[0];
 const award=getTier(selected.key,seconds),max=selected.key==="physical"?105:300;
 const milestones=selected.key==="physical"?["≤15m","15–45m","45–75m","75–105m","105m+"]:["≤20m","20–60m","1–2.5h","2.5–5h","5h+"];
 return <div className="workspace-page">
 <div className="workspace-options">{activities.map(c=><button key={c.key} aria-pressed={selected.key===c.key} className={"workspace-option "+(selected.key===c.key?"selected":"")} disabled={!!timer} onClick={()=>setCategory(c.key)} style={{"--activity":c.color} as React.CSSProperties}><span className="workspace-option-icon"><c.icon size={24}/></span><span><strong>{c.name}</strong><small>{c.key==="physical"?"Exercise session":c.key==="project"?"Build something":"Focus session"}</small></span>{selected.key===c.key&&<Check size={19} className="option-check"/>}</button>)}</div>
 <section className="workspace-timer" style={{"--activity":selected.color,"--award":award.color} as React.CSSProperties}><div className="workspace-head"><span><selected.icon size={19}/> {selected.name}</span><span className={"timer-state "+(timer?.runningSince!=null?"running":"")}><i/>{!timer?"Ready":timer.runningSince===null?"Paused":"Timing"}</span></div>
 <div className="workspace-face"><div className="workspace-orbit"/><div className="workspace-ring" style={{background:"conic-gradient("+award.color+" "+Math.min(100,seconds/(max*60)*100)+"%, color-mix(in srgb,var(--hero-ink) 14%,transparent) 0)"}}><div className="workspace-inner"><div className="stopwatch">{clock(ms)}</div><span>{timer?award.name:"Ready to focus"}</span></div></div></div>
 <div className="timer-controls">{!timer?<button className="timer-main" disabled={!account} onClick={start}><Play size={21} fill="currentColor"/> Start session</button>:<><button className="timer-secondary" onClick={discard} disabled={finishing} aria-label="Discard session"><Trash2 size={19}/> Discard</button><button className="timer-main" disabled={finishing} onClick={timer.runningSince===null?resume:pause}>{timer.runningSince===null?<Play size={21} fill="currentColor"/>:<Pause size={21} fill="currentColor"/>}{timer.runningSince===null?"Resume":"Pause"}</button><button className="timer-secondary finish" disabled={finishing||syncing} onClick={finish}><Square size={18} fill="currentColor"/>{finishing?"Saving…":"Finish"}</button></>}</div>
 <div className="timer-note"><Clock3 size={15}/> Time keeps running when you leave or close the app on this device.</div>{error&&<p className="workspace-error" role="alert">{error}</p>}</section>
 <section className="card rarity-card"><div className="section-top"><div><h2>Session milestones</h2><p>Rewards for a completed {selected.name.toLowerCase()} session.</p></div><div className="log-icon"><Sparkles size={20}/></div></div><div className="rarity-list">{tiers.map((tier,i)=><div key={tier.name} className={"rarity-step "+(timer&&award.name===tier.name?"earned":"")} style={{"--tier":tier.color} as React.CSSProperties}><span className="rarity-orb"/><strong>{tier.name}</strong><small>{milestones[i]}</small></div>)}</div></section>
 {celebration&&<div role="dialog" aria-modal="true" aria-label="Session completed" className="reward-overlay" style={{"--reward":getTier(celebration.category,celebration.durationSeconds).color} as React.CSSProperties}><div className="reward-pulse"/><div className="reward-content"><button className="reward-close" onClick={()=>setCelebration(null)} aria-label="Close reward"><X size={24}/></button><div className="reward-emblem"><Sparkles size={62}/></div><span>SESSION COMPLETE</span><h2>{getTier(celebration.category,celebration.durationSeconds).name}</h2><div className="reward-duration">{clock(celebration.durationSeconds*1000)}</div><p>Your session has been logged.</p><button autoFocus className="reward-button" onClick={()=>setCelebration(null)}>Continue <Check size={18}/></button></div></div>}
 {confirm.dialog}</div>
}
