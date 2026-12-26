import { Buffer } from "node:buffer";
import { launch, limits } from "@cloudflare/playwright";
import axe from "./axe.txt";
import { render } from "./render.js";

const claim = "https://checklist.dots.to/api/v2/browser/claim";
const stop = status => new Response(null,{status});
// The live limits binding reports 4 slots on this account. Never use
// parallel sessions. Require daily metering and reserve 90 seconds.
async function ready(binding) {
  try {
    const {maxConcurrentSessions,usedBrowserTimeSeconds,activeSessions,allowedBrowserAcquisitions}=await limits(binding);
    return [3,4].includes(maxConcurrentSessions) && Number.isFinite(usedBrowserTimeSeconds) &&
      usedBrowserTimeSeconds>=0 && usedBrowserTimeSeconds<=510 &&
      activeSessions.length===0 && allowedBrowserAcquisitions===1;
  } catch {return false}
}
export default {
  async fetch(request,env) {
    if(request.method==="GET" && new URL(request.url).pathname==="/ready")
      return new Response(null,{status:await ready(env.BROWSER)?204:503,headers:{"Cache-Control":"no-store"}});
    if(request.method!=="POST" || new URL(request.url).pathname!=="/run") return stop(404);
    const auth=request.headers.get("authorization") || "";
    const bytes=Number(request.headers.get("content-length"));
    if(!/^Bearer [a-f0-9]{64}$/.test(auth) || !(bytes>0 && bytes<4500000)) return stop(403);
    let browser, timer, stage="digest";
    try {
      const body=await request.arrayBuffer();
      const digest=Buffer.from(await crypto.subtle.digest("SHA-256",body)).toString("hex");
      stage="claim";
      const response=await fetch(claim,{method:"POST",redirect:"manual",headers:{
        Authorization:auth,"Content-Type":"application/json","Accept":"application/json"
      },body:JSON.stringify({digest})});
      if(!response.ok || (await response.json()).approved!==true) return stop(403);
      stage="parse";
      const snapshot=JSON.parse(new TextDecoder().decode(body));
      if(!await ready(env.BROWSER))return stop(503);
      stage="launch";
      browser=await launch(env.BROWSER,{keep_alive:10000,guardrails:{allowedDomains:[]},recording:false});
      stage="render";
      const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Timeout")),18000)});
      const rows=await Promise.race([render(browser,snapshot,axe),deadline]);
      return Response.json({rows},{headers:{"Cache-Control":"no-store"}});
    } catch (error) {
      // Only fixed classifications. Browser errors may include page content.
      const message=String(error?.message||"");
      const reason=["Incomplete snapshot","Timeout","Unable to create new browser","not a function","not defined","Target closed","Unexpected token","Protocol error","not supported","WebSocket","net::"].find(label=>message.includes(label))||"other";
      console.warn("Stage-"+stage+"-"+reason);
      return stop(422);
    } finally {
      clearTimeout(timer);
      if(browser) await browser.close().catch(()=>{});
    }
  }
};
