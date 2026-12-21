// The same authenticated, idempotent write path serves both the worker and the route.
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const idValid=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9-]{36}$/i.test(id);
export async function writeActivity(request:Request,userId:string|null,db:D1Database|undefined){
 if(!userId)return respond({error:"Sign in required."},401);
 if(!db)return respond({error:"Sync database unavailable."},503);
 let method=request.method;
 if(!["POST","PUT","DELETE"].includes(method))return respond({error:"Method not allowed."},405);
 const formEncoded=(request.headers.get("content-type")||"").includes("application/x-www-form-urlencoded");
 console.info("Momentum activity sync: request reached worker",formEncoded?"form":"json");
 let data:Record<string,unknown>;
 try{
  if(formEncoded){
   if(method!=="POST")return respond({error:"Method not allowed."},405);
   // Simple form POSTs do not trigger CORS preflight; disallow cross-origin submissions.
   if(request.headers.get("origin")!==new URL(request.url).origin)return respond({error:"Origin mismatch."},403);
   const form=new URLSearchParams(await request.text());
   const operation=form.get("operation");
   if(operation!=="POST"&&operation!=="PUT"&&operation!=="DELETE")return respond({error:"Invalid operation."},400);
   method=operation;
   data=JSON.parse(form.get("payload")||"null") as typeof data;
  }else data=await request.json() as typeof data;
 }catch{return respond({error:"Invalid data."},400)}
 console.info("Momentum activity sync: body received",method);
 if(!data||typeof data!=="object"||data.account!==userId)return respond({error:"Account mismatch."},403);
 if(!idValid(data.id))return respond({error:"Invalid session ID."},400);
 try{
  if(method==="DELETE"){
   // Tombstones prevent delayed retries from reviving deleted sessions.
   await db.prepare("INSERT INTO timed_sessions (user_id,id,category,date,duration_seconds,completed_at,deleted) VALUES (?,?,'study','1970-01-01',0,0,1) ON CONFLICT(user_id,id) DO UPDATE SET deleted=1").bind(userId,data.id).run();
  }else{
   const {id,category,date,durationSeconds,completedAt,note}=data;
   const source=data.source===undefined?"timed":data.source;
   if(source!=="manual"&&source!=="timed")return respond({error:"Invalid activity source."},400);
   if(typeof category!=="string"||!["study","project","physical"].includes(category)||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||typeof durationSeconds!=="number"||!Number.isSafeInteger(durationSeconds)||durationSeconds<1||(source==="manual"&&(durationSeconds%60!==0||durationSeconds>86400))||typeof completedAt!=="number"||!Number.isSafeInteger(completedAt)||completedAt<0||(note!==undefined&&(typeof note!=="string"||note.length>2000)))return respond({error:"Invalid session."},400);
   const prefix="INSERT INTO timed_sessions (user_id,id,category,date,duration_seconds,completed_at,note,source) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(user_id,id) ";
   const suffix=method==="PUT"?"DO UPDATE SET duration_seconds=excluded.duration_seconds,note=excluded.note WHERE timed_sessions.deleted=0 AND timed_sessions.source=excluded.source AND timed_sessions.category=excluded.category AND timed_sessions.date=excluded.date":"DO NOTHING";
   await db.prepare(prefix+suffix).bind(userId,id,category,date,durationSeconds,completedAt,typeof note==="string"?note.trim():"",source).run();
  }
  console.info("Momentum activity sync: database committed",method);
  return respond({ok:true});
 }catch(error){
  // Log only operational failure type, never the account, note, or payload.
  console.error("Momentum activity DB write failed",error instanceof Error?error.name:"unknown");
  return respond({error:"Activity database write failed. Retry later."},503);
 }
}
