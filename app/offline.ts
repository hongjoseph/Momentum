import type {Session} from "./timing";
export const activeKeys=["study","project","physical"] as const;
// Spiritual exercise is retired from the UI; retain the historical field for syncing old records.
export const keys=[...activeKeys,"spiritual"] as const;
export type Cat=typeof activeKeys[number];
export type Values=Record<typeof keys[number],number>;
export type Log=Values & {date:string};
export type Pending={base:Values;value:Log};
export type Snapshot={account:string;logs:Record<string,Log>;pending:Record<string,Pending>;sessions?:Record<string,Session>;pendingSessions?:Record<string,Session|null>};
const storageKey="momentum-offline-v1";
export const zero:Values={study:0,project:0,physical:0,spiritual:0};
export const equal=(a:Values|undefined,b:Values|undefined)=>keys.every(k=>(a?.[k]||0)===(b?.[k]||0));
export function readSnapshot():Snapshot|null {
 try{const raw=localStorage.getItem(storageKey);if(!raw)return null;const s=JSON.parse(raw);return typeof s.account==="string"&&s.logs&&s.pending?s:null}catch{return null}
}
export function storeSnapshot(s:Snapshot){try{localStorage.setItem(storageKey,JSON.stringify(s));return true}catch{return false}}
export function clearSnapshot(){try{localStorage.removeItem(storageKey)}catch{}}
export function visibleLogs(s:Snapshot){return {...s.logs,...Object.fromEntries(Object.entries(s.pending).map(([date,p])=>[date,p.value]))}}
export function mergePending(p:Pending,cloud:Values):Values|null {
 const merged={...cloud};
 for(const k of keys){
  if(p.value[k]===p.base[k])continue;
  if(cloud[k]!==p.base[k]&&cloud[k]!==p.value[k])return null;
  merged[k]=p.value[k];
 }
 return activeKeys.reduce((s,k)=>s+merged[k],0)<=1440?merged:null;
}

export function visibleSessions(s:Snapshot):Session[]{const all={...s.sessions};for(const [id,session] of Object.entries(s.pendingSessions||{})){if(session)all[id]=session;else delete all[id]}return Object.values(all)}
