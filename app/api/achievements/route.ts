import { getChatGPTUser } from "../../chatgpt-auth";
import { env } from "cloudflare:workers";
import { achievementRequest } from "../../../lib/achievement-write";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const user=await getChatGPTUser();
 return achievementRequest(request,user?.userId||null,env.DB);
}
export const POST=GET;
