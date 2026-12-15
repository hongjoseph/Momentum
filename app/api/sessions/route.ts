import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "@/db";
import { timedSessions } from "@/db/schema";
import { eq,and } from "drizzle-orm";
export const dynamic="force-dynamic";
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const idValid=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9-]{36}$/i.test(id);
export async function POST(req:Request){
 const user=await getChatGPTUser();if(!user)return respond({error:"Sign in required."},401);
 let d:Record<string,unknown>;try{d=await req.json() as typeof d}catch{return respond({error:"Invalid data."},400)}
 if(!d||d.account!==user.userId)return respond({error:"Account mismatch."},403);
 const {id,category,date,durationSeconds,completedAt,note}=d;
 if(!idValid(id)||typeof category!=="string"||!["study","project","physical"].includes(category)||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||typeof durationSeconds!=="number"||!Number.isSafeInteger(durationSeconds)||durationSeconds<1||typeof completedAt!=="number"||!Number.isSafeInteger(completedAt)||completedAt<0||(note!==undefined&&(typeof note!=="string"||note.length>2000)))return respond({error:"Invalid session."},400);
 await getDb().insert(timedSessions).values({userId:user.userId,id,category,date,durationSeconds,completedAt,note:typeof note==="string"?note.trim():""}).onConflictDoNothing();
 return respond({ok:true});
}
export async function DELETE(req:Request){
 const user=await getChatGPTUser();if(!user)return respond({error:"Sign in required."},401);
 let d:Record<string,unknown>;try{d=await req.json() as typeof d}catch{return respond({error:"Invalid data."},400)}
 if(!d||d.account!==user.userId)return respond({error:"Account mismatch."},403);
 if(!idValid(d.id))return respond({error:"Invalid session ID."},400);
 // Tombstone deleted sessions, including pending sessions, so a retried older POST cannot restore them.
 await getDb().insert(timedSessions).values({userId:user.userId,id:d.id,category:"study",date:"1970-01-01",durationSeconds:0,completedAt:0,deleted:true}).onConflictDoUpdate({target:[timedSessions.userId,timedSessions.id],set:{deleted:true}});
 return respond({ok:true});
}
