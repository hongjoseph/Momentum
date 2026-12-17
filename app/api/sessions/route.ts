import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "@/db";
import { timedSessions } from "@/db/schema";
import { eq,and } from "drizzle-orm";
export const dynamic="force-dynamic";
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const idValid=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9-]{36}$/i.test(id);
async function saveSession(req:Request,editing:boolean){
 const user=await getChatGPTUser();if(!user)return respond({error:"Sign in required."},401);
 let d:Record<string,unknown>;try{d=await req.json() as typeof d}catch{return respond({error:"Invalid data."},400)}
 if(!d||d.account!==user.userId)return respond({error:"Account mismatch."},403);
 const {id,category,date,durationSeconds,completedAt,note}=d;
 const source=d.source===undefined?"timed":d.source;
 if(source!=="manual"&&source!=="timed")return respond({error:"Invalid activity source."},400);
 if(!idValid(id)||typeof category!=="string"||!["study","project","physical"].includes(category)||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||typeof durationSeconds!=="number"||!Number.isSafeInteger(durationSeconds)||durationSeconds<1||(source==="manual"&&(durationSeconds%60!==0||durationSeconds>86400))||typeof completedAt!=="number"||!Number.isSafeInteger(completedAt)||completedAt<0||(note!==undefined&&(typeof note!=="string"||note.length>2000)))return respond({error:"Invalid session."},400);
 const entry:typeof timedSessions.$inferInsert={userId:user.userId,id,category,date,durationSeconds,completedAt,note:typeof note==="string"?note.trim():"",source};
 const insert=getDb().insert(timedSessions).values(entry);
 // A queued edit may be for an entry not yet synced. Upsert it, but never revive a deleted entry or change its source/category/date.
 if(editing)await insert.onConflictDoUpdate({target:[timedSessions.userId,timedSessions.id],set:{durationSeconds,note:entry.note},setWhere:and(eq(timedSessions.deleted,false),eq(timedSessions.source,source),eq(timedSessions.category,category),eq(timedSessions.date,date))});
 else await insert.onConflictDoNothing();
 return respond({ok:true});
}
export async function POST(req:Request){return saveSession(req,false)}
export async function PUT(req:Request){return saveSession(req,true)}
export async function DELETE(req:Request){
 const user=await getChatGPTUser();if(!user)return respond({error:"Sign in required."},401);
 let d:Record<string,unknown>;try{d=await req.json() as typeof d}catch{return respond({error:"Invalid data."},400)}
 if(!d||d.account!==user.userId)return respond({error:"Account mismatch."},403);
 if(!idValid(d.id))return respond({error:"Invalid session ID."},400);
 // Tombstone deleted sessions, including pending sessions, so a retried older POST cannot restore them.
 await getDb().insert(timedSessions).values({userId:user.userId,id:d.id,category:"study",date:"1970-01-01",durationSeconds:0,completedAt:0,deleted:true}).onConflictDoUpdate({target:[timedSessions.userId,timedSessions.id],set:{deleted:true}});
 return respond({ok:true});
}
