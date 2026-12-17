import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "@/db";
import { dailyLogs, timedSessions } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import type {Values} from "../../offline";
export const dynamic = "force-dynamic";
const response = (data: unknown, status=200) => Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const noteFields=["studyNote","projectNote","physicalNote"] as const;
const categories=["study","project","physical"] as const;
const validNote=(n:unknown)=>n===undefined||(typeof n==="string"&&n.length<=2000);
export async function GET(){
 const user=await getChatGPTUser();
 if(!user) return response({error:"Sign in to access your logs."},401);
 const logs=await getDb().select({date:dailyLogs.date,study:dailyLogs.study,project:dailyLogs.project,physical:dailyLogs.physical,spiritual:dailyLogs.spiritual,studyNote:dailyLogs.studyNote,projectNote:dailyLogs.projectNote,physicalNote:dailyLogs.physicalNote}).from(dailyLogs).where(eq(dailyLogs.userId,user.userId));
 const sessions=await getDb().select({id:timedSessions.id,category:timedSessions.category,date:timedSessions.date,durationSeconds:timedSessions.durationSeconds,completedAt:timedSessions.completedAt,note:timedSessions.note,source:timedSessions.source}).from(timedSessions).where(and(eq(timedSessions.userId,user.userId),eq(timedSessions.deleted,false)));
 return response({logs,sessions,account:user.userId,email:user.email});
}
export async function PUT(req:Request){
 const user=await getChatGPTUser();
 if(!user) return response({error:"Sign in to save your logs."},401);
 let data:Values & {date:string;account?:string;expected?:Values};try{data=await req.json() as typeof data}catch{return response({error:"Invalid data."},400)}
 if(!data||typeof data!=="object") return response({error:"Invalid data."},400);
 const {date,study,project,physical,spiritual}=data;
 const values=[study,project,physical,spiritual];
 if(typeof date!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date || values.some(v=>!Number.isInteger(v)||v<0||v>1440)||study+project+physical>1440||noteFields.some(f=>!validNote(data[f]))) return response({error:"Enter a valid date, up to 24 total hours, and notes of up to 2000 characters."},400);
 if(data.account && data.account!==user.userId)return response({error:"This device is signed into a different account."},403);
 const db=getDb(),identity=and(eq(dailyLogs.userId,user.userId),eq(dailyLogs.date,date));
 // Old clients may omit notes; preserve them unless the corresponding category is removed.
 const notes:Partial<Record<typeof noteFields[number],string>>={};
 noteFields.forEach((field,i)=>{if(data[categories[i]]===0)notes[field]="";else if(data[field]!==undefined)notes[field]=data[field]!.trim()});
 const changes={study,project,physical,spiritual,...notes};
 const isZero=values.every(v=>v===0);
 if(data.expected){
  const e=data.expected;
  if([e.study,e.project,e.physical,e.spiritual].some(v=>!Number.isInteger(v)||v<0||v>1440)||noteFields.some(f=>!validNote(e[f])))return response({error:"Invalid baseline."},400);
  const where=and(identity,eq(dailyLogs.study,e.study),eq(dailyLogs.project,e.project),eq(dailyLogs.physical,e.physical),eq(dailyLogs.spiritual,e.spiritual),...noteFields.filter(f=>e[f]!==undefined).map(f=>eq(dailyLogs[f],e[f]!)));
  const expectedZero=[e.study,e.project,e.physical,e.spiritual].every(v=>v===0);
  if(expectedZero){
   if(isZero){const existing=await db.select().from(dailyLogs).where(identity);if(existing.length)return response({error:"Entry changed on another device."},409);return response({ok:true})}
   const rows=await db.insert(dailyLogs).values({userId:user.userId,date,...changes}).onConflictDoNothing().returning({date:dailyLogs.date});
   return rows.length?response({ok:true}):response({error:"Entry changed on another device."},409);
  }
  const rows=isZero?await db.delete(dailyLogs).where(where).returning({date:dailyLogs.date}):await db.update(dailyLogs).set(changes).where(where).returning({date:dailyLogs.date});
  return rows.length?response({ok:true}):response({error:"Entry changed on another device."},409);
 }
 if(isZero)await db.delete(dailyLogs).where(identity);
 else await db.insert(dailyLogs).values({userId:user.userId,date,...changes}).onConflictDoUpdate({target:[dailyLogs.userId,dailyLogs.date],set:changes});
 return response({ok:true});
}
