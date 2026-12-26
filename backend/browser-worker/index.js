import { Buffer } from "node:buffer";
import { launch } from "@cloudflare/playwright";
import axe from "./axe.txt";
import { render } from "./render.js";

const claim = "https://checklist.dots.to/api/v2/browser/claim";
const stop = status => new Response(null,{status});
export default {
  async fetch(request,env) {
    if(request.method!=="POST" || new URL(request.url).pathname!=="/run") return stop(404);
    const auth=request.headers.get("authorization") || "";
    const bytes=Number(request.headers.get("content-length"));
    if(!/^Bearer [a-f0-9]{64}$/.test(auth) || !(bytes>0 && bytes<4500000)) return stop(403);
    let browser, timer;
    try {
      const body=await request.arrayBuffer();
      const digest=Buffer.from(await crypto.subtle.digest("SHA-256",body)).toString("hex");
      const response=await fetch(claim,{method:"POST",redirect:"error",headers:{
        Authorization:auth,"Content-Type":"application/json","Accept":"application/json"
      },body:JSON.stringify({digest})});
      if(!response.ok || (await response.json()).approved!==true) return stop(403);
      const snapshot=JSON.parse(new TextDecoder().decode(body));
      browser=await launch(env.BROWSER,{guardrails:{allowedDomains:[]},recording:false});
      const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Timeout")),18000)});
      const rows=await Promise.race([render(browser,snapshot,axe),deadline]);
      return Response.json({rows},{headers:{"Cache-Control":"no-store"}});
    } catch {
      return stop(422);
    } finally {
      clearTimeout(timer);
      if(browser) await browser.close().catch(()=>{});
    }
  }
};
