"use client";
import {useState,useEffect,useLayoutEffect,useCallback,useRef,useMemo} from "react";
import { Activity, Flame, Trophy, CalendarDays, Clock3, ChevronLeft, ChevronRight, Check, Cloud, Plus, Pencil, LayoutDashboard, List, Zap, Target, ChartNoAxesCombined, Download, Timer as TimerIcon, Trash2, Settings, StickyNote, ChartColumn, ChartLine, Compass, Award } from "lucide-react";

import { type Cat,type Values,type Log,type Snapshot,readSnapshot,storeSnapshot,visibleLogs,visibleSessions,mergePending,zero,equal,noteKeys,keys,offlineLocked,setOfflineLocked } from "./offline";

import {ThemeSettings,useAppearance} from "./theme";
import {ThemeSelect,ThemeCalendar,useThemedConfirm,Modal} from "./themed-controls";
import {Workspace,activities as cats} from "./workspace";
import {Achievements} from "./achievements";
import {Birdseye} from "./birdseye";
import {type Session,combineLogs,getTier,clock,isManual,manualDayMinutes} from "./timing";

const dateKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const fromKey=(s:string)=>new Date(s+"T12:00:00");
const shift=(s:string,n:number)=>{const d=fromKey(s);d.setDate(d.getDate()+n);return dateKey(d)};
const total=(v?:Values)=>v?cats.reduce((s,c)=>s+v[c.key],0):0;
const fmt=(n:number)=>{let m=Math.round(n);return n>0&&n<1?Math.round(n*60)+"s":m===0?"0m":m<60?m+"m":Math.floor(m/60)+"h"+(m%60?" "+m%60+"m":"")};
const short=(s:string)=>fromKey(s).toLocaleDateString("en-US",{month:"short",day:"numeric"});
const full=(s:string)=>fromKey(s).toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"});
const weekStart=(s:string)=>shift(s,-((fromKey(s).getDay()+6)%7));
const monthStart=(s:string)=>s.slice(0,7)+"-01";
const monthShift=(s:string,n:number)=>{let d=fromKey(monthStart(s));d.setMonth(d.getMonth()+n);return dateKey(d)};
function getDays(start:string,count:number){return Array.from({length:count},(_,i)=>shift(start,i))}
// Bound each network request so the sync lock cannot get stuck indefinitely.
class SyncFailure extends Error {constructor(message:string,public status?:number){super(message)}}
async function syncRequest(path:string,options:RequestInit={},timeoutMs=30000){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),timeoutMs);
 const stage=(path==="/api/sessions"||path==="/api/activity-sync")?"activity upload":options.method==="PUT"?"daily log upload":"account data download";
 try{
  const res=await fetch(path,{...options,cache:"no-store",credentials:"same-origin",redirect:"manual",signal:controller.signal});
  if(res.status===401||res.status===403||res.type==="opaqueredirect"||(res.status>=300&&res.status<400)||res.redirected)throw new SyncFailure("Sign in again to sync your progress.",401);
  if(!res.ok&&res.status!==409&&res.status!==400&&res.status!==422)throw new SyncFailure("Sync server returned HTTP "+res.status+". Your pending logs are safe.",res.status);
  const contentType=res.headers.get("content-type")||"";
  if(res.ok&&contentType.includes("text/html"))throw new SyncFailure("Sign in again to sync your progress.",401);
  if(!contentType.includes("application/json"))throw new SyncFailure("The sync server returned an unexpected response. Try again.");
  // Only downloads need a response body. A write acknowledgment may have a slow or stalled body.
  if(!options.method||options.method==="GET")await res.clone().arrayBuffer();
  return res;
 }catch(error){
  if(error instanceof SyncFailure)throw error;
  throw new SyncFailure(!navigator.onLine?"You are offline. Your pending logs are saved on this device.":controller.signal.aborted?"Sync timed out during "+stage+". Try again.":"Connection failed during "+stage+". Try again.");
 }finally{clearTimeout(timeout)}
}
async function uploadActivity(method:"POST"|"PUT"|"DELETE",payload:object){
 // Standard URL-encoded form body, no private activity data in URLs or headers.
 // Fall back to the older JSON path only if transport fails; IDs make retries safe.
 try{
  return await syncRequest("/api/activity-sync",{method:"POST",body:new URLSearchParams({operation:method,payload:JSON.stringify(payload)})},12000);
 }catch(error){
  if(error instanceof SyncFailure&&error.status===401)throw error;
  return await syncRequest("/api/sessions",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)},12000);
 }
}
function sameSavedSession(expected:Session|null,actual:Session|undefined){
 return !!expected&&!!actual&&actual.id===expected.id&&actual.category===expected.category&&actual.date===expected.date&&actual.durationSeconds===expected.durationSeconds&&actual.completedAt===expected.completedAt&&(actual.source||"timed")===(expected.source||"timed")&&(actual.note||"")===(expected.note||"").trim();
}
function Chart({kind,logs,today,sessions=[],manualLogs}:{kind:"week"|"month",logs:Record<string,Log>,today:string,sessions?:Session[],manualLogs:Record<string,Log>}){
 const [offset,setOffset]=useState(0),[category,setCategory]=useState<"all"|Cat>("all"),[hover,setHover]=useState<string|null>(null),[day,setDay]=useState<string|null>(null);
 const [chartView,setChartView]=useState<"bar"|"line">("bar");
 const viewKey="momentum-chart-view-"+kind;
 useLayoutEffect(()=>{try{if(localStorage.getItem(viewKey)==="line")setChartView("line")}catch{}},[viewKey]);
 const changeChartView=(v:"bar"|"line")=>{setChartView(v);setHover(null);try{localStorage.setItem(viewKey,v)}catch{}};
 const isWeek=kind==="week";
 const start=isWeek?shift(weekStart(today),offset*7):monthShift(today,offset);
 const days=getDays(start,isWeek?7:fromKey(shift(monthShift(start,1),-1)).getDate());
 const eligible=days.filter(d=>d<=today);
 const selected=cats.filter(c=>category==="all"||c.key===category);
 const value=(d:string)=>selected.reduce((sum,c)=>sum+(logs[d]?.[c.key]||0),0);
 const sum=eligible.reduce((s,d)=>s+value(d),0), avg=eligible.length?sum/eligible.length:0;
 const max=Math.max(180,...eligible.map(value));
 const scale=Math.ceil(max/120)*120;
 const lineColor=category==="all"?"var(--accent)":selected[0].color;
 // Use equal-width day slots and a normalized coordinate system so points align with the dates at every screen width.
 const linePoints=eligible.map((d,i)=>((i+.5)/days.length*1000)+","+(200-200*value(d)/scale)).join(" ");
 const notesFor=(d:string)=>cats.flatMap(c=>{
  const note=manualLogs[d]?.[noteKeys[c.key]];
  const manual=note&&manualLogs[d]?.[c.key]>0?[{id:"manual-"+c.key,category:c.name,source:"Manual entry",duration:fmt(manualLogs[d][c.key]),note,color:c.color}]:[];
  return [...manual,...sessions.filter(s=>s.date===d&&s.category===c.key&&s.note?.trim()).map(s=>({id:s.id,category:c.name,source:isManual(s)?"Manual entry":"Timed session",duration:isManual(s)?fmt(s.durationSeconds/60):clock(s.durationSeconds*1000),note:s.note!,color:c.color}))];
 });
 const dayNotes=day?notesFor(day):[];
 const range=isWeek?short(start)+" – "+short(days[days.length-1]):fromKey(start).toLocaleDateString("en-US",{month:"long",year:"numeric"});
 return <section className="card chart-card">
 <div className="section-top"><div><h2>{isWeek?"Weekly performance":"Monthly performance"}</h2></div><ThemeSelect<"all"|Cat> label={kind+" category"} value={category} options={[{value:"all",label:"All activities"},...cats.map(c=>({value:c.key,label:c.name}))]} onChange={setCategory}/></div>
 <div className="chart-view-switch" role="group" aria-label={kind+" chart view"}>{(["bar","line"] as const).map(v=><button key={v} type="button" aria-pressed={chartView===v} onClick={()=>changeChartView(v)}>{v==="bar"?<ChartColumn size={16}/>:<ChartLine size={16}/>} {v==="bar"?"Bar":"Line"}</button>)}</div>
 <div className="chart-summary"><div><span className="label">Total time</span><strong>{fmt(sum)}</strong></div><div><span className="label">Daily average</span><strong>{fmt(avg)}</strong></div><div className="range"><button aria-label={"Previous "+kind} onClick={()=>{setOffset(o=>o-1);setHover(null)}}><ChevronLeft size={17}/></button><span>{range}</span><button aria-label={"Next "+kind} disabled={offset>=0} onClick={()=>{setOffset(o=>o+1);setHover(null)}}><ChevronRight size={17}/></button></div></div>
 <div className="chart-area"><div className="axis">{[4,3,2,1,0].map(i=><span key={i}>{Math.round(i*scale/4)/60}h</span>)}</div><div className="chart-main"><div className="plot">
 {[0,25,50,75,100].map(i=><div className="gridline" key={i} style={{bottom:i+"%"}}/>)}
 {avg>0&&<div className="avg-line" style={{bottom:100*avg/scale+"%"}}/>}
 {chartView==="line"&&<svg className="chart-trend" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">{eligible.length>1&&<polyline points={linePoints} fill="none" stroke={lineColor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>}</svg>}
 <div className={"bars "+(isWeek?"week":"month")+(chartView==="line"?" line-slots":"")}>{days.map((d,i)=><button type="button" key={d} className={"bar-slot "+(d===today?"today":"")} aria-label={full(d)+": "+(d>today?"Future date":fmt(value(d)))} title={full(d)+": "+(d>today?"Future date":fmt(value(d)))} onMouseEnter={()=>setHover(d)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(d)} onBlur={()=>setHover(null)} onClick={()=>{setHover(null);if(d<=today)setDay(d)}} disabled={d>today} aria-haspopup={d<=today?"dialog":undefined}>
 {chartView==="bar"?<><div className="stack" style={{height:d<=today?100*value(d)/scale+"%":"0%"}}>{selected.map(c=><div key={c.key} style={{background:c.color,flex:logs[d]?.[c.key]||0}}/>)}</div>{value(d)===0&&d<=today&&<div className="zero"/>}</>:d<=today&&<span className="chart-trend-point" style={{bottom:100*value(d)/scale+"%",background:lineColor}}/>}
 {notesFor(d).length>0&&<span className="chart-note-marker" aria-hidden="true"/>}
 {hover===d&&<div className={"tooltip "+(i>days.length*.7?"left":"")}>{short(d)} · {d>today?"Upcoming":fmt(value(d))}</div>}
 </button>)}</div></div>
 <div className={"ticks "+(isWeek?"week":"month")+(chartView==="line"?" line-slots":"")}>{days.map((d,i)=><span key={d} className={d===today?"current":""} onClick={()=>{if(d<=today)setDay(d)}}>{isWeek?fromKey(d).toLocaleDateString("en-US",{weekday:"short"}):i===0||(i+1)%5===0&&days.length-i>2||i===days.length-1?i+1:""}</span>)}</div></div></div>
 {day&&<Modal title={full(day)+", "+day.slice(0,4)} onClose={()=>setDay(null)}><div className="day-notes-summary"><strong>{fmt(total(logs[day]))}</strong><span>Total productivity</span></div><h3 className="day-notes-heading">Activity notes</h3>{dayNotes.length?<div className="day-notes-list">{dayNotes.map(n=><article className="day-note" key={n.id}><div><i style={{background:n.color}}/><strong>{n.category}</strong><small>{n.duration}</small></div><small>{n.source}</small><p>{n.note}</p></article>)}</div>:<p className="dialog-copy">No notes saved for this day.</p>}<div className="dialog-actions"><button type="button" className="primary" onClick={()=>setDay(null)}>Done</button></div></Modal>}
 <div className="legend">{chartView==="line"?<span><i className="trend-legend" style={{background:lineColor}}/>{category==="all"?"Total productivity":selected[0].name}</span>:selected.map(c=><span key={c.key}><i style={{background:c.color}}/>{c.name}</span>)}<span><i className="dash"/>Average</span></div>
 </section>
}

type EditableEntry=Session & {legacy?:boolean};
function EditActivity({entry,onClose,onSave}:{entry:EditableEntry;onClose:()=>void;onSave:(entry:EditableEntry)=>string|null}){
 const manual=entry.legacy||isManual(entry),c=cats.find(c=>c.key===entry.category)!;
 const [hours,setHours]=useState(String(Math.floor(entry.durationSeconds/3600))),[minutes,setMinutes]=useState(String(Math.floor(entry.durationSeconds/60)%60)),[seconds,setSeconds]=useState(String(entry.durationSeconds%60)),[note,setNote]=useState(entry.note||""),[error,setError]=useState("");
 const submit=(e:React.FormEvent)=>{e.preventDefault();const parts=[Number(hours),Number(minutes),manual?0:Number(seconds)];const duration=parts[0]*3600+parts[1]*60+parts[2];if(parts.some(n=>!Number.isSafeInteger(n)||n<0)||parts[1]>=60||parts[2]>=60||duration<1||(manual&&duration>86400)){setError("Enter a valid positive duration.");return}const result=onSave({...entry,durationSeconds:duration,note:note.trim()});if(result)setError(result);else onClose()};
 return <Modal title="Edit activity" onClose={onClose}><form onSubmit={submit}><div className="day-notes-summary"><strong>{c.name}</strong><span>{full(entry.date)} · {manual?"Manual":"Timed"}</span></div><div className="edit-time-fields"><label>Hours<input type="number" min="0" max={manual?24:undefined} step="1" required value={hours} onChange={e=>setHours(e.target.value)}/></label><label>Minutes<input type="number" min="0" max="59" step="1" required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>{!manual&&<label>Seconds<input type="number" min="0" max="59" step="1" required value={seconds} onChange={e=>setSeconds(e.target.value)}/></label>}</div><label className="note-label">Notes (optional)<textarea className="note-input" value={note} maxLength={2000} rows={4} onChange={e=>setNote(e.target.value)}/></label>{error&&<p role="alert" className="notice">{error}</p>}<div className="dialog-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit" className="primary">Save changes</button></div></form></Modal>
}
export default function Dashboard(){
 const [appearance,setAppearance]=useAppearance();
 const confirm=useThemedConfirm();
 const [today,setToday]=useState(()=>dateKey(new Date()));
 const [date,setDate]=useState(today),[manualLogs,setManualLogs]=useState<Record<string,Log>>({}),[inputs,setInputs]=useState<Record<Cat,string[]>>(()=>Object.fromEntries(cats.map(c=>[c.key,["0","0"]])) as Record<Cat,string[]>);
 const [notes,setNotes]=useState<Record<Cat,string>>({study:"",project:"",physical:""});
 const [editing,setEditing]=useState<EditableEntry|null>(null);
 const [historyOffset,setHistoryOffset]=useState(0);
 useEffect(()=>setHistoryOffset(0),[weekStart(today)]);
 const [loading,setLoading]=useState(true),[synced,setSynced]=useState(false),[saving,setSaving]=useState(false),[dirty,setDirty]=useState(false),[notice,setNotice]=useState(""),[view,setViewState]=useState<string|null>(null);
 const setView=(v:string)=>{setViewState(v);try{localStorage.setItem("momentum-view",v)}catch{}};
 useLayoutEffect(()=>{let restored="overview";try{const v=localStorage.getItem("momentum-view");if(v==="collection"){restored="birdseye";localStorage.setItem("momentum-view","birdseye")}else if(v&&["overview","history","workspace","settings","birdseye","achievements"].includes(v))restored=v}catch{}setViewState(restored)},[]);
 const snapshot=useRef<Snapshot|null>(null),busy=useRef(false);
 const [sessions,setSessions]=useState<Session[]>([]),[account,setAccount]=useState<string|null>(null),[email,setEmail]=useState<string|null>(null);
 const logs=useMemo(()=>combineLogs(manualLogs,sessions),[manualLogs,sessions]);
 const [pendingCount,setPendingCount]=useState(0),[conflicts,setConflicts]=useState<string[]>([]),[offline,setOffline]=useState(false),[syncing,setSyncing]=useState(false),[syncIssue,setSyncIssue]=useState("");
 const [installEvent,setInstallEvent]=useState<(Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>})|null>(null),[standalone,setStandalone]=useState(false);
 const publish=useCallback((s:Snapshot)=>{if(snapshot.current&&snapshot.current.account!==s.account)setEditing(null);snapshot.current=s;const persisted=storeSnapshot(s);setManualLogs(visibleLogs(s));setSessions(visibleSessions(s));setAccount(s.account);setEmail(s.email||null);setPendingCount(Object.keys(s.pending).length+Object.keys(s.pendingSessions||{}).length);return persisted},[]);
 const load=useCallback(async()=>{
  if(busy.current)return;busy.current=true;setSyncing(true);
  try{
   const res=await syncRequest("/api/logs");
   if(!res.ok)throw new SyncFailure("Could not read saved progress (HTTP "+res.status+").",res.status);
   const {logs:rows,sessions:remoteSessions,account,email}=await res.json() as {logs:Log[];sessions:Session[];account:string;email?:string};
   if(typeof account!=="string"||!Array.isArray(rows))throw new Error("network");
   setOfflineLocked(false);
   const remote=Object.fromEntries(rows.map(l=>[l.date,l]));
   const prior=snapshot.current||readSnapshot();
   const next:Snapshot={account,email,logs:remote,pending:prior?.account===account?{...prior.pending}:{},sessions:Object.fromEntries((remoteSessions||[]).map(s=>[s.id,s])),pendingSessions:prior?.account===account?{...prior.pendingSessions}:{}};
   const conflictDates:string[]=[];
   let changed=false, rejected=false, uploadIssue="";
   for(const [d,p] of Object.entries(next.pending)){
    const cloud=remote[d]||zero, merged=mergePending(p,cloud);
    if(!merged){conflictDates.push(d);continue}
    if(!equal(merged,cloud)){
     const result=await syncRequest("/api/logs",{method:"PUT",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify({date:d,...merged,account,expected:cloud})});
     if(result.status===409){conflictDates.push(d);continue}
     if(result.status===400||result.status===422){rejected=true;continue}
     if(!result.ok)throw new SyncFailure("Could not save daily activity (HTTP "+result.status+").",result.status);
    }
    if(keys.every(k=>merged[k]===0))delete next.logs[d];else next.logs[d]={date:d,...merged};
    delete next.pending[d];changed=true;publish(next);
   }
   for(const [id,session] of Object.entries(next.pendingSessions||{})){
    const existing=next.sessions?.[id];
    // A previously completed write can be confirmed without writing it again.
    if(sameSavedSession(session,existing)){
     delete next.pendingSessions![id];changed=true;publish(next);continue;
    }
    let result:Response;
    try{
     result=await uploadActivity(session?(session.edited?"PUT":"POST"):"DELETE",session?{...session,account}:{id,account});
    }catch(error){
     if(error instanceof SyncFailure&&error.status===401)throw error;
     // The request may have reached D1 but its acknowledgment was lost.
     // Verify against a fresh authorized read, never against the local overlay.
     try{
      const check=await syncRequest("/api/logs");
      if(!check.ok)throw new Error("readback failed");
      const fresh=await check.json() as {account:string;sessions:Session[]};
      if(fresh.account!==account||!Array.isArray(fresh.sessions))throw new SyncFailure("Sign in again to sync your progress.",401);
      const confirmed=Object.fromEntries(fresh.sessions.map(s=>[s.id,s]));
      next.sessions=confirmed;
      if(sameSavedSession(session,confirmed[id])||(!session&&!!existing&&!confirmed[id])){
       delete next.pendingSessions![id];changed=true;publish(next);continue;
      }
      publish(next);
     }catch(checkError){
      if(checkError instanceof SyncFailure&&checkError.status===401)throw checkError;
      throw error;
     }
     uploadIssue=error instanceof SyncFailure?error.message:"Could not confirm the activity upload.";
     continue;
    }
    if(result.status===400||result.status===422||result.status===409){rejected=true;continue}
    if(!result.ok)throw new SyncFailure("Could not save a session (HTTP "+result.status+").",result.status);
    if(session)next.sessions![id]=session;else delete next.sessions![id];
    delete next.pendingSessions![id];changed=true;publish(next);
   }
   publish(next);setOffline(false);setSyncIssue(uploadIssue|| (rejected?"One or more logs could not be accepted by the server. They remain saved on this device.":""));setConflicts(conflictDates);setSynced(!Object.keys(next.pending).length&&!Object.keys(next.pendingSessions||{}).length);
   if(uploadIssue||rejected)setNotice("");
   else if(conflictDates.length)setNotice("Some dates changed on another device. Choose which version to keep below.");
   else if(changed)setNotice("Saved to your account.");
  }catch(error){
   if(error instanceof SyncFailure&&error.status===401){
    setOfflineLocked(true);snapshot.current=null;setManualLogs({});setSessions([]);setEditing(null);setAccount(null);setEmail(null);setPendingCount(0);setConflicts([]);setSynced(false);setOffline(false);setSyncIssue("");setNotice("Sign in to ChatGPT to access your saved progress.");return;
   }
   const local=offlineLocked()?null:snapshot.current||readSnapshot();
   if(local){publish(local);}
   setOffline(!navigator.onLine);setSynced(false);const message=error instanceof SyncFailure?error.message:"Unable to read synced data. Please try again.";setSyncIssue(message);setNotice("");
  }finally{busy.current=false;setSyncing(false);setLoading(false)}
 },[publish]);
 useEffect(()=>{
  const local=offlineLocked()?null:readSnapshot();if(local&&!navigator.onLine){publish(local);setOffline(true)}
  setStandalone(window.matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
  const install=(e:Event)=>{e.preventDefault();setInstallEvent(e as typeof installEvent)};
  const installed=()=>{setStandalone(true);setInstallEvent(null)};
  window.addEventListener("beforeinstallprompt",install);window.addEventListener("appinstalled",installed);
  if("serviceWorker" in navigator){
   navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).then(()=>navigator.serviceWorker.ready).then(reg=>{
    const assets=performance.getEntriesByType("resource").map(e=>e.name);
    reg.active?.postMessage({type:"WARM_SHELL",assets});
   }).catch(()=>{});
  }
  load();
  const refresh=()=>{setToday(dateKey(new Date()));load()};
  const disconnected=()=>{setOffline(true);setSynced(false);setSyncIssue("")};
  const visible=()=>{if(document.visibilityState==="visible")refresh()};
  window.addEventListener("focus",refresh);window.addEventListener("online",refresh);window.addEventListener("offline",disconnected);document.addEventListener("visibilitychange",visible);
  const interval=window.setInterval(()=>{if(document.visibilityState==="visible"){setToday(dateKey(new Date()));if(navigator.onLine)load()}},30000);
  return()=>{window.removeEventListener("beforeinstallprompt",install);window.removeEventListener("appinstalled",installed);window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);window.removeEventListener("offline",disconnected);document.removeEventListener("visibilitychange",visible);window.clearInterval(interval)};
 },[load,publish]);
 async function installApp(){if(!installEvent)return;await installEvent.prompt();const r=await installEvent.userChoice;if(r.outcome==="accepted")setStandalone(true);setInstallEvent(null)}
 async function resolveConflict(d:string,keepLocal:boolean){
  const current=snapshot.current;if(!current||!current.pending[d]||busy.current)return;
  const pending={...current.pending};if(keepLocal)pending[d]={...pending[d],base:current.logs[d]||zero};else delete pending[d];
  publish({...current,pending});setConflicts(c=>c.filter(v=>v!==d));await load();
 }
 const lastToday=useRef(today);
 useEffect(()=>{if(lastToday.current!==today){if(!dirty&&date===lastToday.current)setDate(today);lastToday.current=today}},[today,date,dirty]);
 const syncLabel=loading?"Connecting…":conflicts.length?"Review conflicts":pendingCount?pendingCount+" pending":offline?"Offline mode":synced?"Account synced":"Sync unavailable";
 const resetManualForm=()=>{setInputs({study:["0","0"],project:["0","0"],physical:["0","0"]});setNotes({study:"",project:"",physical:""});setDirty(false)};
 const choose=async(d:string)=>{if(saving)return false;if(d===date)return true;if(dirty&&!await confirm.ask("Discard unsaved changes?"))return false;resetManualForm();setDate(d);setNotice("");return true};
 const currentValues={...Object.fromEntries(cats.map(c=>[c.key,(Number(inputs[c.key][0])||0)*60+(Number(inputs[c.key][1])||0)])),spiritual:manualLogs[date]?.spiritual||0,...Object.fromEntries(cats.map(c=>[noteKeys[c.key],(Number(inputs[c.key][0])||Number(inputs[c.key][1]))?notes[c.key].trim():""]))} as Values;
 const draftTotal=total(currentValues),todayTotal=total(logs[today]);
 async function save(e:React.FormEvent){e.preventDefault();if(draftTotal>1440||cats.some(c=>inputs[c.key].some(v=>v!==""&&(!Number.isInteger(Number(v))||Number(v)<0))||Number(inputs[c.key][1])>59)){setNotice("Enter whole hours and 0–59 minutes, up to 24 hours total.");return}
 if(draftTotal===0){setNotice("Enter some time to save.");return}
 if(cats.some(c=>notes[c.key].trim()&&!currentValues[c.key])){setNotice("Add time for each activity with notes, or clear its notes.");return}
 const current=snapshot.current;
 if(!current){setNotice("Connect and sign in before saving your first log.");return}
 if(busy.current){setNotice("Syncing — try saving again in a moment.");return}
 if(manualDayMinutes(visibleLogs(current)[date],visibleSessions(current),date)+draftTotal>1440){setNotice("Saved and new manual time cannot exceed 24 hours per day.");return}
 const pendingSessions={...current.pendingSessions};
 for(const c of cats){if(!currentValues[c.key])continue;const id=crypto.randomUUID();pendingSessions[id]={id,date,category:c.key,durationSeconds:currentValues[c.key]*60,completedAt:Date.now(),note:notes[c.key].trim(),source:"manual"}}
 const next={...current,pendingSessions};
 if(!storeSnapshot(next)){setNotice("Device storage is unavailable. Please try again.");return}
 setSaving(true);publish(next);resetManualForm();setSynced(false);setNotice("Saved on this device. Syncing…");
 await load();
 setSaving(false);
 }
 async function finishSession(session:Session){
  const current=snapshot.current;if(!current||busy.current)return false;
  const next={...current,pendingSessions:{...current.pendingSessions,[session.id]:session}};
  if(!storeSnapshot(next))return false;
  publish(next);setSynced(false);void load();return true;
 }
 async function deleteSession(session:Session){
  if(busy.current||!snapshot.current)return;
  if(!await confirm.ask(isManual(session)?"Delete this saved manual activity?":"Delete this saved timed session? Its time and milestone will be removed."))return;
  if(busy.current||!snapshot.current)return;
  const current=snapshot.current,next={...current,pendingSessions:{...current.pendingSessions,[session.id]:null}};
  if(!storeSnapshot(next)){setNotice("Device storage is unavailable. Please try again.");return}
  publish(next);setSynced(false);await load();
 }
 async function deleteManual(d:string,category?:Cat){
  const current=snapshot.current;if(!current||busy.current)return;
  if(!await confirm.ask(category?"Delete this saved manual activity?":"Delete all manually logged time for this day? Timed sessions will be kept."))return;
  const original=manualLogs[d]||{date:d,...zero};
  const value=category?{...original,[category]:0,[noteKeys[category]]:""}:{date:d,...zero,spiritual:original.spiritual};
  const next={...current,pending:{...current.pending,[d]:{base:current.pending[d]?.base||current.logs[d]||zero,value}}};
  publish(next);setSynced(false);await load();
 }
 function saveEdited(entry:EditableEntry):string|null{
  const current=snapshot.current;if(!current||busy.current)return "Wait for syncing to finish and try again.";
  const legacy=visibleLogs(current)[entry.date],all=visibleSessions(current);
  let next:Snapshot;
  if(entry.legacy){
   if(!legacy||!legacy[entry.category])return "This activity no longer exists.";
   if(manualDayMinutes(legacy,all,entry.date)-legacy[entry.category]+entry.durationSeconds/60>1440)return "Manual time cannot exceed 24 hours per day.";
   const value={...legacy,[entry.category]:entry.durationSeconds/60,[noteKeys[entry.category]]:entry.note||""};
   next={...current,pending:{...current.pending,[entry.date]:{base:current.pending[entry.date]?.base||current.logs[entry.date]||zero,value}}};
  }else{
   const original=all.find(s=>s.id===entry.id);if(!original)return "This activity no longer exists.";
   if(isManual(original)&&manualDayMinutes(legacy,all,entry.date,entry.id)+entry.durationSeconds/60>1440)return "Manual time cannot exceed 24 hours per day.";
   next={...current,pendingSessions:{...current.pendingSessions,[entry.id]:{...original,durationSeconds:entry.durationSeconds,note:entry.note,edited:true}}};
  }
  if(!storeSnapshot(next))return "Device storage is unavailable. Please try again.";
  publish(next);setSynced(false);setNotice("Saved changes. Syncing…");void load();return null;
 }
 const week=weekStart(today),weekDays=getDays(week,7).filter(d=>d<=today);
 const bestWeek=Math.max(0,...weekDays.map(d=>total(logs[d])));
 const allDays=Object.keys(logs).filter(d=>d<=today).sort();
 const bestAll=Math.max(0,...allDays.map(d=>total(logs[d])));
 let streak=0;let cursor=today;if(todayTotal<180)cursor=shift(today,-1);while(total(logs[cursor])>=180){streak++;cursor=shift(cursor,-1)}
 let longest=0,run=0,prev="";for(const d of allDays){run=total(logs[d])>=180?(prev&&shift(prev,1)===d?run+1:1):0;longest=Math.max(longest,run);prev=d}
 const weekTotal=weekDays.reduce((s,d)=>s+total(logs[d]),0);
 const historyStart=shift(week,historyOffset*7),historyEnd=shift(historyStart,6);
 const recent=allDays.filter(d=>d>=historyStart&&d<=historyEnd&&total(logs[d])>0).reverse();
 // Do not render the default page until the device-local route has been restored.
 if(view===null)return <div className="startup-screen" aria-busy="true" role="status"><div className="brand-icon"><Activity size={23}/></div><span>Loading Momentum…</span></div>;
 return <div className="shell">
 <aside className="sidebar"><div className="brand"><div className="brand-icon"><Activity size={23}/></div><span>momentum<span className="brand-dot">.</span></span></div><nav><button className={view==="overview"?"active":""} onClick={()=>setView("overview")}><LayoutDashboard size={19}/> Overview</button><button className={view==="workspace"?"active":""} onClick={()=>setView("workspace")}><TimerIcon size={19}/> Workspace</button><button className={view==="history"?"active":""} onClick={()=>setView("history")}><List size={19}/> Activity log</button><button className={view==="birdseye"?"active":""} onClick={()=>setView("birdseye")}><Compass size={19}/> Birdseye View</button><button className={view==="achievements"?"active":""} onClick={()=>setView("achievements")}><Award size={19}/> Achievements</button><button className={view==="settings"?"active":""} onClick={()=>setView("settings")}><Settings size={19}/> Settings</button></nav><div className="side-bottom"><div className="side-goal"><Flame size={21}/><strong>Daily goal</strong><span>3 hours of productivity</span><div className="mini-track"><div style={{width:Math.min(todayTotal/180*100,100)+"%"}}/></div><small>{fmt(todayTotal)} / 3h</small></div><div className="account"><Cloud size={19}/><div><strong>{syncLabel}</strong><small>ChatGPT account</small></div></div></div></aside>
 <main><header><div><div className="date-label"><CalendarDays size={15}/>{full(today)}, {today.slice(0,4)}</div><h1>{view==="overview"?"Your productivity":view==="workspace"?"Workspace":view==="settings"?"Settings":view==="birdseye"?"Birdseye View":view==="achievements"?"Achievements":"Activity log"}</h1></div><div className="header-actions">{installEvent&&!standalone&&<button className="install-button" onClick={installApp}><Download size={18}/> Install app</button>}{view!=="settings"&&view!=="achievements"&&<button className="primary header-button" onClick={()=>{setView("history");setTimeout(()=>document.getElementById("log-form")?.scrollIntoView({behavior:"smooth",block:"start"}),50)}}><Plus size={19}/> Log time</button>}</div></header>
 {!account&&!loading&&<section className="card sign-in-card"><div><h2>Sign in to track your progress</h2><p>Use your ChatGPT account to keep your logs, notes and streaks private and synced across your devices. Momentum receives your account ID and email to identify your records.</p></div><a className="primary sign-in-link" href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in with ChatGPT</a></section>}
 {offline||pendingCount||conflicts.length||syncIssue?<div className="sync-banner" role="status"><Cloud size={18}/><span>{conflicts.length?"Review same-day edits from two devices.":syncIssue?syncIssue+(pendingCount?" "+pendingCount+" pending.":""):pendingCount?pendingCount+" activity log"+(pendingCount===1?"":"s")+" waiting to sync.": "You are offline. Previously saved data is available on this device."}</span><button onClick={load} disabled={syncing}>{syncing?"Syncing…":"Sync now"}</button></div>:null}
 {conflicts.map(d=><div key={d} className="sync-banner conflict"><span><strong>{full(d)}</strong> was edited on another device. Device: {fmt(total(snapshot.current?.pending[d]?.value))}; cloud: {fmt(total(snapshot.current?.logs[d]))}.</span><button disabled={syncing} onClick={()=>resolveConflict(d,true)}>Keep device</button><button disabled={syncing} onClick={()=>resolveConflict(d,false)}>Keep cloud</button></div>)}
 {view==="overview"&&<>
 <section className="hero">
  <div className="hero-content"><div className="hero-label"><Target size={16}/> DAILY GOAL</div><div className="hero-time">{fmt(todayTotal)}<span> / 3h</span></div><h2>{todayTotal>=180?"Goal achieved!":fmt(180-todayTotal)+" to go."}</h2>{todayTotal>=180&&<p>You've hit your daily productivity target.</p>}<button className="hero-action" style={{marginTop:todayTotal<180?12:0}} onClick={()=>{setView("history");setTimeout(()=>document.getElementById("log-form")?.scrollIntoView({behavior:"smooth",block:"start"}),50)}}><Plus size={18}/> Add time</button></div>
  <div className="hero-visual"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-ring" style={{background:"conic-gradient(var(--hero-accent) "+Math.min(todayTotal/180*100,100)+"%, color-mix(in srgb,var(--hero-ink) 14%,transparent) 0)"}}><div><Zap size={22}/><strong>{Math.round(todayTotal/180*100)}%</strong><span>of daily goal</span></div></div></div>
  <div className="hero-week"><div className="hero-week-title"><Flame size={18}/><strong>This week</strong><span>{weekDays.filter(d=>total(logs[d])>=180).length}/7</span></div><div className="week-progress">{getDays(week,7).map(d=><div key={d}><span>{fromKey(d).toLocaleDateString("en-US",{weekday:"narrow"})}</span><div className={"day-circle "+(total(logs[d])>=180?"complete":d===today?"active-day":"")} title={full(d)+": "+fmt(total(logs[d]))}>{total(logs[d])>=180?<Check size={16}/>:fromKey(d).getDate()}</div></div>)}</div><div className="hero-week-foot"><span>Productive time</span><strong>{fmt(weekTotal)}</strong></div></div>
 </section>
 <div className="stats">
 <div className="card stat"><div className="stat-top"><span>Active days</span><div className="stat-icon blue"><Clock3 size={20}/></div></div><strong>{weekDays.filter(d=>total(logs[d])>0).length}<small> / 7</small></strong><span className="stat-foot">Days logged this week</span></div>
 <div className="card stat"><div className="stat-top"><span>Current streak</span><div className="stat-icon orange"><Flame size={21}/></div></div><strong>{streak} <small>{streak===1?"day":"days"}</small></strong><span className="stat-foot">Best streak: {longest} {longest===1?"day":"days"}</span></div>
 <div className="card stat"><div className="stat-top"><span>Weekly high</span><div className="stat-icon purple"><Trophy size={20}/></div></div><strong>{fmt(bestWeek)}</strong><span className="stat-foot">Best day this week</span></div>
 <div className="card stat"><div className="stat-top"><span>All-time high</span><div className="stat-icon green"><Trophy size={20}/></div></div><strong>{fmt(bestAll)}</strong><span className="stat-foot">Personal best in one day</span></div>
 </div>
 <div className="overview-breakdown">
 <section className="card breakdown-card"><div className="section-top"><div><h2>Today's time breakdown</h2></div><div className="log-icon"><ChartNoAxesCombined size={20}/></div></div><div className="breakdown-total"><strong>{fmt(todayTotal)}</strong><span>total logged today</span></div><div className="composition" aria-label="Today's category proportions">{todayTotal?cats.map(c=><div key={c.key} style={{background:c.color,width:100*(logs[today]?.[c.key]||0)/todayTotal+"%"}}/>):<div className="no-composition"/>}</div><div className="breakdown-list">{cats.map(c=>{const mins=logs[today]?.[c.key]||0;return <div className="breakdown-row" key={c.key}><div className="cat-icon" style={{color:c.color,background:"color-mix(in srgb,"+c.color+" 14%,var(--panel))"}}><c.icon size={18}/></div><div className="breakdown-info"><div><span>{c.name}</span><strong>{fmt(mins)}</strong></div><div className="category-track"><div style={{background:c.color,width:(todayTotal?100*mins/todayTotal:0)+"%"}}/></div></div><span className="percentage">{todayTotal?Math.round(100*mins/todayTotal):0}%</span></div>})}</div></section></div>
 <div className="analytics-heading"><h2>Performance</h2></div><div className="charts"><Chart kind="week" logs={logs} today={today} sessions={sessions} manualLogs={manualLogs}/><Chart kind="month" logs={logs} today={today} sessions={sessions} manualLogs={manualLogs}/></div></>}
 {view==="birdseye"&&<Birdseye logs={logs} sessions={sessions} manualLogs={manualLogs} today={today}/>}
 {account&&<Achievements key={account} account={account} today={today} active={view==="achievements"}/>}
 {view==="settings"&&<ThemeSettings appearance={appearance} onChange={setAppearance} email={email} syncLabel={syncLabel} offline={offline}/>}
 {view==="workspace"&&<Workspace account={account} onFinish={finishSession} syncing={syncing}/>}
 {view==="history"&&<div className="history-layout"><section className="card log-card" id="log-form"><div className="section-top"><div><h2>Log time manually</h2></div><div className="log-icon"><Pencil size={21}/></div></div><form onSubmit={save}><div className="date-control"><label htmlFor="date">Date</label><div className="date-actions"><button type="button" aria-label="Previous day" onClick={()=>choose(shift(date,-1))}><ChevronLeft size={17}/></button><ThemeCalendar value={date} max={today} onChange={choose}/><button type="button" aria-label="Next day" disabled={date>=today} onClick={()=>choose(shift(date,1))}><ChevronRight size={17}/></button></div></div>
 {cats.map(c=><div className="manual-activity" key={c.key}><div className="input-row"><div className="cat-icon" style={{color:c.color,background:"color-mix(in srgb,"+c.color+" 14%,var(--panel))"}}><c.icon size={20}/></div><label>{c.name}</label><div className="time-input"><input aria-label={c.name+" hours"} type="number" disabled={saving} min="0" max="24" step="1" value={inputs[c.key][0]} onFocus={e=>e.target.select()} onChange={e=>{setDirty(true);setInputs(p=>({...p,[c.key]:[e.target.value,p[c.key][1]]}))}}/><span>h</span></div><div className="time-input"><input aria-label={c.name+" minutes"} type="number" disabled={saving} min="0" max="59" step="1" value={inputs[c.key][1]} onFocus={e=>e.target.select()} onChange={e=>{setDirty(true);setInputs(p=>({...p,[c.key]:[p[c.key][0],e.target.value]}))}}/><span>m</span></div></div><details className="manual-notes"><summary><StickyNote size={15}/>{notes[c.key].trim()?"Edit notes":"Add notes (optional)"}</summary><textarea className="note-input" disabled={saving} aria-label={c.name+" notes"} value={notes[c.key]} maxLength={2000} rows={3} placeholder="What did you work on?" onChange={e=>{setDirty(true);setNotes(p=>({...p,[c.key]:e.target.value}))}}/></details></div>)}
 <div className="log-total"><span>Manual total</span><strong>{fmt(draftTotal)}</strong></div><button className="primary save" disabled={saving||loading||syncing} type="submit">{saving?"Saving…":"Save daily log"}<Check size={18}/></button>{notice&&!syncIssue&&<p role="status" className={"notice "+(notice.startsWith("Saved")?"success":"")}>{notice}</p>}</form></section><section className="card history"><div className="section-top"><div><h2>Saved activity</h2></div></div><div className="history-week-picker"><button type="button" aria-label="Previous activity week" onClick={()=>setHistoryOffset(o=>o-1)}><ChevronLeft size={18}/></button><span>{historyOffset===0?"This week · ":""}{short(historyStart)} – {short(historyEnd)}</span><button type="button" aria-label="Next activity week" disabled={historyOffset>=0} onClick={()=>setHistoryOffset(o=>o+1)}><ChevronRight size={18}/></button></div>{recent.length===0?<div className="empty"><CalendarDays size={40}/><h3>{loading?"Loading your activity…":"No entries this week"}</h3><p>Start a session or log time manually.</p><button className="primary" onClick={()=>setView("workspace")}>Open workspace</button></div>:recent.map(d=><div className="history-day" key={d}><div className="history-day-heading"><strong>{full(d)}, {d.slice(0,4)}</strong><strong>{fmt(total(logs[d]))}</strong></div>
 {cats.filter(c=>(manualLogs[d]?.[c.key]||0)>0).map(c=><div className="history-entry" key={c.key}><div className="cat-icon" style={{color:c.color,background:"color-mix(in srgb,"+c.color+" 14%,var(--panel))"}}><c.icon size={19}/></div><div className="history-entry-content"><strong>{c.name}</strong><small>Manual entry</small>{manualLogs[d][noteKeys[c.key]]&&<p className="saved-note">{manualLogs[d][noteKeys[c.key]]}</p>}</div><strong>{fmt(manualLogs[d][c.key])}</strong><button className="edit" disabled={saving||syncing} onClick={()=>setEditing({id:"legacy-"+d+"-"+c.key,category:c.key,date:d,durationSeconds:manualLogs[d][c.key]*60,completedAt:0,note:manualLogs[d][noteKeys[c.key]],source:"manual",legacy:true})}><Pencil size={16}/><span>Edit</span></button><button className="delete-entry" disabled={syncing} onClick={()=>deleteManual(d,c.key)} aria-label={"Delete "+c.name+" manual entry for "+d}><Trash2 size={17}/></button></div>)}
 {sessions.filter(s=>s.date===d).sort((a,b)=>b.completedAt-a.completedAt).map(s=>{const c=cats.find(c=>c.key===s.category)!;const award=getTier(s.category,s.durationSeconds,s.completedAt);return <div className="history-entry" key={s.id}><div className="cat-icon" style={{color:c.color,background:"color-mix(in srgb,"+c.color+" 14%,var(--panel))"}}><c.icon size={19}/></div><div className="history-entry-content"><strong>{c.name}</strong><small>{isManual(s)?"Manual entry":<><i style={{background:award.color}}/> {award.name}</>}</small>{s.note&&<p className="saved-note">{s.note}</p>}</div><strong className="session-time">{isManual(s)?fmt(s.durationSeconds/60):clock(s.durationSeconds*1000)}</strong><button className="edit" disabled={saving||syncing} onClick={()=>setEditing(s)}><Pencil size={16}/><span>Edit</span></button><button className="delete-entry" disabled={syncing} onClick={()=>deleteSession(s)} aria-label={"Delete "+c.name+" activity"}><Trash2 size={17}/></button></div>})}
 </div>)}</section></div>}
 <footer><Cloud size={15}/>{synced?"Your progress is synced across devices.":loading?"Connecting to your account…":pendingCount?"Pending edits will sync when online.":offline?"Offline — showing this device’s saved data.":"Progress is not currently synced."}</footer>
 {editing&&<EditActivity key={editing.id} entry={editing} onClose={()=>setEditing(null)} onSave={saveEdited}/>}
 {confirm.dialog}</main></div>
}
