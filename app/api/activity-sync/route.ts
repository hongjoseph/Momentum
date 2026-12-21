import { getChatGPTUser } from "../../chatgpt-auth";
import { env } from "cloudflare:workers";
import { writeActivity } from "../../../lib/session-write";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const user=await getChatGPTUser();
 return writeActivity(request,user?.userId||null,env.DB);
}
