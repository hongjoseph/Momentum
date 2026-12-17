import type {Session} from "./timing";
export const activeKeys=["study","project","physical"] as const;
// Spiritual exercise is retired from the UI; retain the historical field for syncing old records.
export const keys=[...activeKeys,"spiritual"] as const;
export type Cat=typeof activeKeys[number];
export const noteKeys={study:"studyNote",project:"projectNote",physical:"physicalNote"} as const;
export type NoteKey=typeof noteKeys[Cat];
export type Values=Record<typeof keys[number],number> & Partial<Record<NoteKey,string>>;
export type Log=Values & {date:string};
export type Pending={base:Values;value:Log};
export type Snapshot={account:string;email?:string;logs:Record<string,Log>;pending:Record<string,Pending>;sessions?:Record<string,Session>;pendingSessions?:Record<string,Session|null>};
const storageKey="momentum-offline-v1";
export const zero:Values={study:0,project:0,physical:0,spiritual:0,studyNote:"",projectNote:"",physicalNote:""};
export const equal=(a:Values|undefined,b:Values|undefined)=>keys.every(k=>(a?.[k]||0)===(b?.[k]||0))&&activeKeys.every(k=>(a?.[noteKeys[k]]||"")===(b?.[noteKeys[k]]||""));
export function readSnapshot():Snapshot|null {
 try{const raw=localStorage.getItem(storageKey);if(!raw)return null;const s=JSON.parse(raw);return typeof s.account==="string"&&s.logs&&s.pending?s:null}catch{return null}
}
export function storeSnapshot(s:Snapshot){try{localStorage.setItem(storageKey,JSON.stringify(s));return true}catch{return false}}
export function clearSnapshot(){try{localStorage.removeItem(storageKey)}catch{}}
export function visibleLogs(s:Snapshot){return {...s.logs,...Object.fromEntries(Object.entries(s.pending).map(([date,p])=>[date,p.value]))}}
export function mergePending(p:Pending,cloud:Values):Values|null {
 const merged={...cloud};
 for(const k of activeKeys){
  const field=noteKeys[k],baseNote=p.base[field]||"",desiredNote=p.value[field]===undefined?baseNote:p.value[field]!,cloudNote=cloud[field]||"";
  const timeChanged=p.value[k]!==p.base[k],noteChanged=desiredNote!==baseNote;
  if(!timeChanged&&!noteChanged)continue;
  if(timeChanged&&cloud[k]!==p.base[k]&&cloud[k]!==p.value[k])return null;
  if(noteChanged&&cloudNote!==baseNote&&cloudNote!==desiredNote)return null;
  if((timeChanged&&p.value[k]===0&&cloudNote!==baseNote)||(noteChanged&&cloud[k]===0&&p.base[k]!==0&&!timeChanged))return null;
  if(timeChanged)merged[k]=p.value[k];
  if(noteChanged)merged[field]=desiredNote;
  if(merged[k]===0)merged[field]="";
 }
 if(p.value.spiritual!==p.base.spiritual){if(cloud.spiritual!==p.base.spiritual&&cloud.spiritual!==p.value.spiritual)return null;merged.spiritual=p.value.spiritual;}
 return activeKeys.reduce((s,k)=>s+merged[k],0)<=1440?merged:null;
}

export function visibleSessions(s:Snapshot):Session[]{const all={...s.sessions};for(const [id,session] of Object.entries(s.pendingSessions||{})){if(session)all[id]=session;else delete all[id]}return Object.values(all)}

// Keep offline records private after the server has explicitly rejected authentication.
// Retain pending edits, but do not display them again until an account is verified.
const lockKey="momentum-offline-auth-required";
export function offlineLocked(){try{return localStorage.getItem(lockKey)==="1"}catch{return true}}
export function setOfflineLocked(locked:boolean){try{if(locked)localStorage.setItem(lockKey,"1");else localStorage.removeItem(lockKey)}catch{}}

// New manual entries add to the day's saved totals; explicit edits replace them.
export function manualEntryValues(existing:Values,draft:Values,editing:boolean):Values {
 const next={...existing};
 for(const k of activeKeys){
  const field=noteKeys[k];
  next[k]=editing?draft[k]:existing[k]+draft[k];
  next[field]=editing?(draft[k]?draft[field]||"":""):[existing[field]||"",draft[field]||""].filter(Boolean).join("\n");
 }
 return next;
}
