import type { Cat,Log } from "./offline";
export type Session={id:string;category:Cat;date:string;durationSeconds:number;completedAt:number;note?:string;source?:"timed"|"manual";edited?:boolean};
export type Timer={id:string;account:string;category:Cat;elapsedMs:number;runningSince:number|null};
export const tiers=[
 {name:"Plankton",color:"#a1a6ae",description:"A session completed."},
 {name:"Schooler",color:"#79e4e2",description:"A strong session."},
 {name:"Rare",color:"#ff656d",description:"A remarkable session."},
 {name:"Deep Cut",color:"#b179ff",description:"An extraordinary session."},
 {name:"One in a Momentillion",color:"#ffc400",description:"An exceptional session."},
] as const;
// Preserve the original rarity rules for sessions completed before the threshold update.
export const rarityThresholdUpdatedAt=Date.parse("2026-12-20T03:26:15Z");
export function getTier(category:Cat,seconds:number,completedAt=Infinity){
 const newer=category!=="physical"&&completedAt>=rarityThresholdUpdatedAt;
 const [first,second,third,fourth]=category==="physical"?[15,45,75,105]:[newer?30:20,60,150,300];
 const plankton=newer?seconds<first*60:seconds<=first*60;
 const i=plankton?0:seconds<second*60?1:seconds<third*60?2:seconds<fourth*60?3:4;
 return tiers[i]
}
export function elapsed(t:Timer,now=Date.now()){return t.elapsedMs+(t.runningSince===null?0:Math.max(0,now-t.runningSince))}
export function pauseTimer(t:Timer,now=Date.now()):Timer{return {...t,elapsedMs:elapsed(t,now),runningSince:null}}
export function resumeTimer(t:Timer,now=Date.now()):Timer{return t.runningSince===null?{...t,runningSince:now}:t}
export function clock(ms:number){const s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":")}
export function readTimer(account:string):Timer|null{try{const raw=localStorage.getItem("momentum-timer-"+account);if(!raw)return null;const t=JSON.parse(raw) as Timer;return t.account===account&&typeof t.id==="string"&&["study","project","physical"].includes(t.category)&&Number.isFinite(t.elapsedMs)&&(t.runningSince===null||Number.isFinite(t.runningSince))?t:null}catch{return null}}
export function writeTimer(account:string,t:Timer|null){try{if(t)localStorage.setItem("momentum-timer-"+account,JSON.stringify(t));else localStorage.removeItem("momentum-timer-"+account);return true}catch{return false}}
export function combineLogs(manual:Record<string,Log>,sessions:Session[]){const result=Object.fromEntries(Object.entries(manual).map(([date,l])=>[date,{...l}]));for(const s of sessions){const log=result[s.date]||{date:s.date,study:0,project:0,physical:0,spiritual:0};log[s.category]+=s.durationSeconds/60;result[s.date]=log}return result}

export function isManual(s:Session){return s.source==="manual"}
export function manualDayMinutes(legacy:Log|undefined,sessions:Session[],date:string,excludeId?:string){
 return (legacy?.study||0)+(legacy?.project||0)+(legacy?.physical||0)+sessions.filter(s=>s.date===date&&isManual(s)&&s.id!==excludeId).reduce((sum,s)=>sum+s.durationSeconds/60,0);
}
