export const boards=["personal","school","gym"] as const;
export type Board=typeof boards[number];
export type Achievement={id:string;board:Board;title:string;date:string;note:string};
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const validDate=(d:unknown):d is string=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const validId=(id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export async function achievementRequest(request:Request,userId:string|null,db:D1Database|undefined){
 if(!userId)return response({error:"Sign in required."},401);
 if(!db)return response({error:"Database unavailable."},503);
 try{
  if(request.method==="GET"){
   const result=await db.prepare("SELECT id,board,title,date,note FROM achievements WHERE user_id=? AND deleted=0 ORDER BY date DESC,id DESC").bind(userId).all<Achievement>();
   return response({account:userId,achievements:result.results});
  }
  if(request.method!=="POST")return response({error:"Method not allowed."},405);
  if(request.headers.get("origin")!==new URL(request.url).origin)return response({error:"Origin mismatch."},403);
  let data:Record<string,unknown>;
  try{
   const form=new URLSearchParams(await request.text());
   data=JSON.parse(form.get("payload")||"null");
  }catch{return response({error:"Invalid data."},400)}
  if(!data||data.account!==userId)return response({error:"Account mismatch."},403);
  if(!validId(data.id))return response({error:"Invalid ID."},400);
  if(data.operation==="delete"){
   await db.prepare("INSERT INTO achievements (user_id,id,board,title,date,note,deleted) VALUES (?,?,'personal','','1970-01-01','',1) ON CONFLICT(user_id,id) DO UPDATE SET deleted=1").bind(userId,data.id).run();
  }else if(data.operation==="save"){
   const {id,board,title,date,note}=data;
   if(!boards.includes(board as Board)||typeof title!=="string"||!title.trim()||title.trim().length>140||!validDate(date)||typeof note!=="string"||note.length>2000)return response({error:"Invalid achievement."},400);
   await db.prepare("INSERT INTO achievements (user_id,id,board,title,date,note) VALUES (?,?,?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET board=excluded.board,title=excluded.title,date=excluded.date,note=excluded.note WHERE achievements.deleted=0").bind(userId,id,board,title.trim(),date,note.trim()).run();
  }else return response({error:"Invalid operation."},400);
  return response({ok:true});
 }catch(error){console.error("Momentum achievement database operation failed",error instanceof Error?error.name:"unknown");return response({error:"Achievement sync failed. Try again."},503)}
}
