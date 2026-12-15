"use client";
import {useEffect,useRef,useState,useId,useCallback} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Check,X} from "lucide-react";
export function Modal({title,children,onClose,small=false}:{title:string;children:React.ReactNode;onClose:()=>void;small?:boolean}){
 const ref=useRef<HTMLDialogElement>(null),id=useId();
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[]);
 return createPortal(<dialog ref={ref} className={"theme-dialog"+(small?" compact-dialog":"")} aria-labelledby={id} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose()}}}><div className="dialog-heading"><h2 id={id}>{title}</h2><button type="button" className="dialog-close" aria-label="Close" onClick={onClose}><X size={20}/></button></div>{children}</dialog>,document.body)
}
export function useThemedConfirm(){
 const [request,setRequest]=useState<{message:string;resolve:(v:boolean)=>void}|null>(null);
 const pending=useRef<((v:boolean)=>void)|null>(null);
 const ask=useCallback((message:string)=>new Promise<boolean>(resolve=>{pending.current?.(false);pending.current=resolve;setRequest({message,resolve})}),[]);
 useEffect(()=>()=>{pending.current?.(false)},[]);
 const finish=(answer:boolean)=>{request?.resolve(answer);pending.current=null;setRequest(null)};
 const dialog=request&&<Modal title={request.message.startsWith("Delete")?"Delete activity?":"Discard changes?"} onClose={()=>finish(false)} small><p className="dialog-copy">{request.message}</p><div className="dialog-actions"><button type="button" className="secondary" autoFocus onClick={()=>finish(false)}>Cancel</button><button type="button" className="danger" onClick={()=>finish(true)}>{request.message.startsWith("Delete")?"Delete":"Discard"}</button></div></Modal>;
 return {ask,dialog};
}
export function ThemeSelect<T extends string>({label,value,options,onChange}:{label:string;value:T;options:{value:T;label:string}[];onChange:(s:T)=>void}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="theme-select" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><span>{options.find(o=>o.value===value)?.label}</span><ChevronDown size={16}/></button>{open&&<Modal title="Activity category" onClose={()=>setOpen(false)} small><div className="option-list">{options.map(o=><button type="button" key={o.value} autoFocus={value===o.value} aria-pressed={value===o.value} onClick={()=>{onChange(o.value);setOpen(false)}}>{o.label}{value===o.value&&<Check size={18}/>}</button>)}</div></Modal>}</>
}
const key=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function asDate(s:string){return new Date(s+"T12:00:00")}
export function ThemeCalendar({value,max,onChange}:{value:string;max:string;onChange:(d:string)=>void}){
 const [open,setOpen]=useState(false),[month,setMonth]=useState(value.slice(0,7)+"-01"),[years,setYears]=useState(false);
 const date=asDate(month),first=(date.getDay()+6)%7,count=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
 const navigate=(n:number)=>{const d=asDate(month);d.setMonth(d.getMonth()+n);setMonth(key(d))};
 const choose=(d:string)=>{setOpen(false);onChange(d)};
 return <><button type="button" id="date" className="calendar-trigger" aria-label={"Choose date: "+value} aria-haspopup="dialog" aria-expanded={open} onClick={()=>{setMonth(value.slice(0,7)+"-01");setYears(false);setOpen(true)}}><CalendarDays size={16}/>{asDate(value).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</button>{open&&<Modal title="Choose date" onClose={()=>setOpen(false)}><div className="calendar-top"><button type="button" aria-label="Previous month" onClick={()=>navigate(-1)}><ChevronLeft size={20}/></button><button type="button" className="calendar-month" onClick={()=>setYears(!years)} aria-expanded={years}>{date.toLocaleDateString("en-US",{month:"long",year:"numeric"})}<ChevronDown size={15}/></button><button type="button" aria-label="Next month" disabled={month.slice(0,7)>=max.slice(0,7)} onClick={()=>navigate(1)}><ChevronRight size={20}/></button></div>
 {years&&<div className="calendar-year"><button type="button" onClick={()=>navigate(-12)}>− 1 year</button><button type="button" disabled={date.getFullYear()>=asDate(max).getFullYear()} onClick={()=>{const target=new Date(date.getFullYear()+1,date.getMonth(),1);setMonth(key(target)>max?max.slice(0,7)+"-01":key(target))}}>+ 1 year</button></div>}
 <div className="calendar-grid">{["Mo","Tu","We","Th","Fr","Sa","Su"].map(d=><span key={d}>{d}</span>)}{Array.from({length:first},(_,i)=><span key={"blank"+i}/>)}{Array.from({length:count},(_,i)=>{const d=month.slice(0,8)+String(i+1).padStart(2,"0");return <button key={d} type="button" disabled={d>max} aria-label={asDate(d).toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"})} aria-pressed={d===value} className={d===max?"calendar-today":""} onClick={()=>choose(d)}>{i+1}</button>})}</div><div className="dialog-actions"><button type="button" className="secondary" onClick={()=>setOpen(false)}>Cancel</button><button type="button" className="primary" onClick={()=>choose(max)}>Today</button></div></Modal>}</>
}
