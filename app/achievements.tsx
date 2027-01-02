"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {Award,GraduationCap,Dumbbell,UserRound,Plus,Pencil,Trash2,CalendarDays,Cloud,Search,ChevronLeft,ChevronRight} from "lucide-react";
import {Modal,ThemeCalendar} from "./themed-controls";
import type {Achievement,Board} from "../lib/achievement-write";

const boardInfo=[
 {key:"personal",name:"Personal",icon:UserRound,color:"var(--accent)"},
 {key:"school",name:"School",icon:GraduationCap,color:"var(--study)"},
 {key:"gym",name:"Gym",icon:Dumbbell,color:"var(--physical)"}
] as const;
type Pending={value:Achievement|null;token:string};
type Snapshot={records:Record<string,Achievement>;pending:Record<string,Pending>};
const empty=():Snapshot=>({records:{},pending:{}});
const key=(account:string)=>"momentum-achievements-v1-"+account;
function read(account:string):Snapshot{try{const raw=localStorage.getItem(key(account));if(raw){const data=JSON.parse(raw);if(data.records&&data.pending)return data}}catch{}return empty()}
function persist(account:string,s:Snapshot){try{localStorage.setItem(key(account),JSON.stringify(s));return true}catch{return false}}
function visible(s:Snapshot){const records={...s.records};for(const [id,p] of Object.entries(s.pending)){if(p.value)records[id]=p.value;else delete records[id]}return Object.values(records)}
const dateLabel=(date:string)=>new Date(date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
async function request(options:RequestInit={}){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 try{
  const r=await fetch("/api/achievements",{...options,credentials:"same-origin",redirect:"manual",cache:"no-store",signal:controller.signal});
  if(r.status===401||r.status===403||r.type==="opaqueredirect")throw new Error("Sign in again to sync achievements.");
  if(!r.ok)throw new Error("Achievement sync unavailable. Try again.");
  if(!(r.headers.get("content-type")||"").includes("application/json"))throw new Error("Sign in again to sync achievements.");
  return options.method==="POST"?null:await r.json();
 }finally{clearTimeout(timeout)}
}
function AchievementEditor({entry,board,today,defaultDate,onClose,onSave}:{entry:Achievement|null;board:Board;today:string;defaultDate:string;onClose:()=>void;onSave:(a:Achievement)=>boolean}){
 const [title,setTitle]=useState(entry?.title||""),[date,setDate]=useState(entry?.date||defaultDate),[note,setNote]=useState(entry?.note||""),[chosen,setChosen]=useState<Board>(entry?.board||board),[error,setError]=useState("");
 return <Modal title={entry?"Edit achievement":"Add achievement"} onClose={onClose}><form className="achievement-form" onSubmit={e=>{e.preventDefault();if(!title.trim()){setError("Enter an achievement title.");return}if(onSave({id:entry?.id||crypto.randomUUID(),board:chosen,date,title:title.trim(),note:note.trim()}))onClose();else setError("Could not save on this device. Please try again.")}}>
 <label className="note-label">Achievement<input className="achievement-input" autoFocus required maxLength={140} value={title} placeholder="What did you accomplish?" onChange={e=>setTitle(e.target.value)}/></label>
 <div className="achievement-field"><span>Board</span><div className="achievement-board-picker" role="group" aria-label="Achievement board">{boardInfo.map(b=><button key={b.key} type="button" aria-pressed={chosen===b.key} onClick={()=>setChosen(b.key)}><b.icon size={16}/>{b.name}</button>)}</div></div>
 <div className="date-control"><span>Date achieved</span><ThemeCalendar value={date} max={today} onChange={setDate}/></div>
 <label className="note-label">Notes (optional)<textarea className="note-input" rows={4} maxLength={2000} placeholder="Details worth remembering" value={note} onChange={e=>setNote(e.target.value)}/></label>
 {error&&<p className="notice" role="alert">{error}</p>}
 <div className="dialog-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit" className="primary">{entry?"Save changes":"Add achievement"}</button></div></form></Modal>
}
export function Achievements({account,today,active}:{account:string;today:string;active:boolean}){
 const currentYear=Number(today.slice(0,4));
 const [year,setYear]=useState(currentYear);
 const [board,setBoard]=useState<Board>("personal"),[query,setQuery]=useState(""),[editor,setEditor]=useState<Achievement|"new"|null>(null),[deleting,setDeleting]=useState<Achievement|null>(null);
 const [state,setState]=useState<Snapshot>(empty),[ready,setReady]=useState(false),[status,setStatus]=useState(""),[syncing,setSyncing]=useState(false),[verified,setVerified]=useState(false),[authRequired,setAuthRequired]=useState(false);
 const current=useRef<Snapshot>(empty()),busy=useRef(false),mounted=useRef(false);
 const publish=useCallback((s:Snapshot)=>{current.current=s;if(mounted.current)setState(s);return persist(account,s)},[account]);
 const sync=useCallback(async()=>{
  if(busy.current||!mounted.current)return;
  if(!navigator.onLine){setStatus("Offline — changes are saved on this device.");return}
  busy.current=true;setSyncing(true);
  try{
   const readRemote=async()=>{
    const data=await request() as {account?:string;achievements?:Achievement[]}|null;
    if(data?.account!==account||!Array.isArray(data.achievements))throw new Error("Sign in again to sync achievements.");
    if(mounted.current)publish({...current.current,records:Object.fromEntries(data.achievements.map((a:Achievement)=>[a.id,a]))});
   };
   await readRemote();
   // Snapshot the work so new edits made during a request remain queued.
   for(const [id,p] of Object.entries(current.current.pending)){
    if(!mounted.current)return;
    await request({method:"POST",body:new URLSearchParams({payload:JSON.stringify(p.value?{account,operation:"save",...p.value}:{account,operation:"delete",id})})});
    if(!mounted.current)return;
    const latest=current.current,records={...latest.records},pending={...latest.pending};
    if(p.value)records[id]=p.value;else delete records[id];
    if(pending[id]?.token===p.token)delete pending[id];
    publish({records,pending});
   }
   await readRemote();
   if(mounted.current){setStatus("");setVerified(true);setAuthRequired(false)}
  }catch(e){if(mounted.current){const message=e instanceof Error&&e.message.startsWith("Sign in")?e.message:"Could not sync achievements. Your changes are saved on this device.";setStatus(message);setVerified(false);if(message.startsWith("Sign in")){setAuthRequired(true);setEditor(null);setDeleting(null)}}}
  finally{busy.current=false;if(mounted.current)setSyncing(false)}
 },[account,publish]);
 useEffect(()=>{
  mounted.current=true;publish(read(account));setReady(true);void sync();
  const refresh=()=>{if(document.visibilityState==="visible")void sync()};
  window.addEventListener("focus",refresh);window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh);
  const timer=window.setInterval(refresh,30000);
  return()=>{mounted.current=false;window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh);window.clearInterval(timer)};
 },[account,publish,sync]);
 useEffect(()=>{if(active)void sync();else{setEditor(null);setDeleting(null)}},[active,sync]);
 useEffect(()=>{setYear(currentYear);setQuery("")},[currentYear]);
 const change=(id:string,value:Achievement|null)=>{
  const next={...current.current,pending:{...current.current.pending,[id]:{value,token:crypto.randomUUID()}}};
  if(!persist(account,next))return false;publish(next);void sync();return true;
 };
 if(!active)return null;
 if(authRequired)return <section className="card achievement-collection"><h2>Sign in to access your achievements</h2><p>Your saved achievements remain private.</p><a className="primary sign-in-link" href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in with ChatGPT</a></section>;
 const all=visible(state),pending=Object.keys(state.pending).length;
 // Filter only the display; never remove previous years from the synced snapshot.
 const earliestYear=all.reduce((earliest,a)=>Math.min(earliest,Number(a.date.slice(0,4))),currentYear);
 const annual=all.filter(a=>a.date.slice(0,4)===String(year));
 const switchYear=(next:number)=>{if(next>=Math.min(earliestYear,year)&&next<=currentYear){setYear(next);setQuery("")}};
 const entries=annual.filter(a=>a.board===board&&(a.title+" "+a.note).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title));
 const selected=boardInfo.find(b=>b.key===board)!;
 return <section className="achievement-page">
 <div className="history-week-picker year-picker" role="group" aria-label="Achievement year"><button type="button" aria-label="Previous year" disabled={year<=earliestYear} onClick={()=>switchYear(year-1)}><ChevronLeft size={18}/></button><strong aria-live="polite">{year}</strong><button type="button" aria-label="Next year" disabled={year>=currentYear} onClick={()=>switchYear(year+1)}><ChevronRight size={18}/></button></div>
 <div className="achievement-boards" role="group" aria-label="Achievement boards">{boardInfo.map(b=><button type="button" key={b.key} aria-pressed={board===b.key} className={"card achievement-board"+(board===b.key?" selected":"")} style={{"--board-color":b.color} as React.CSSProperties} onClick={()=>{setBoard(b.key);setQuery("")}}><div className="achievement-board-icon"><b.icon size={24}/></div><div><strong>{b.name} board</strong><span>{annual.filter(a=>a.board===b.key).length} achievements</span></div></button>)}</div>
 <div className="card achievement-collection"><div className="section-top achievement-heading"><div><h2>{selected.name} achievements</h2></div><button type="button" className="primary" disabled={!ready} onClick={()=>setEditor("new")}><Plus size={18}/> Add achievement</button></div>
 <div className="achievement-tools"><label className="achievement-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search achievements" aria-label="Search achievements"/></label><div className="achievement-sync" role="status"><Cloud size={15}/><span>{syncing?"Syncing…":pending?pending+" pending":verified&&!status?"Account synced":"Not synced"}</span>{(status||pending>0)&&<button type="button" className="secondary" disabled={syncing} onClick={()=>void sync()}>Sync now</button>}</div></div>
 {status&&<p className="notice" role="status">{status}</p>}
 {!ready?<div className="empty"><p>Loading achievements…</p></div>:entries.length===0?<div className="empty achievement-empty"><Award size={44}/><h3>{query.trim()?"No matching achievements":"Nothing on this board yet"}</h3>{!query.trim()&&<button className="secondary" onClick={()=>setEditor("new")}>Add your first achievement</button>}</div>:<div className="achievement-grid">{entries.map(a=><article className="achievement-item" key={a.id} style={{"--board-color":selected.color} as React.CSSProperties}><div className="achievement-item-top"><div className="achievement-medal"><Award size={24}/></div><div className="achievement-item-actions"><button className="edit" aria-label={"Edit "+a.title} onClick={()=>setEditor(a)}><Pencil size={16}/></button><button className="delete-entry" aria-label={"Delete "+a.title} onClick={()=>setDeleting(a)}><Trash2 size={17}/></button></div></div><h3>{a.title}</h3><div className="achievement-date"><CalendarDays size={14}/>{dateLabel(a.date)}{state.pending[a.id]&&<span> · Pending</span>}</div>{a.note&&<p>{a.note}</p>}</article>)}</div>}
 </div>
 {editor&&<AchievementEditor entry={editor==="new"?null:editor} board={board} today={today} defaultDate={year===currentYear?today:year+"-12-31"} onClose={()=>setEditor(null)} onSave={a=>{if(!change(a.id,a))return false;setBoard(a.board);setYear(Number(a.date.slice(0,4)));setQuery("");return true}}/>}
 {deleting&&<Modal title="Delete achievement?" onClose={()=>setDeleting(null)} small><p className="dialog-copy">Remove “{deleting.title}” from your board?</p><div className="dialog-actions"><button type="button" className="secondary" onClick={()=>setDeleting(null)}>Cancel</button><button type="button" className="danger" onClick={()=>{if(change(deleting.id,null))setDeleting(null);else setStatus("Device storage unavailable. Please try again.")}}>Delete</button></div></Modal>}
 </section>
}
