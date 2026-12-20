import { getChatGPTUser } from "../../chatgpt-auth";
import { env } from "cloudflare:workers";
import { writeActivity } from "../../../lib/session-write";
export const dynamic="force-dynamic";
async function handle(req:Request){
 const user=await getChatGPTUser();
 return writeActivity(req,user?.userId||null,env.DB);
}
export const POST=handle;
export const PUT=handle;
export const DELETE=handle;
