// This fixed example is the only scripted website run by the demo.
const origin="https://notebook.invalid/";
function notebook(broken=false) {
  const title="Pocket notes";
  const pages={"/":title,"/help":"Help","/privacy":"Privacy","/da":"Noter"};
  const doc=(path,body)=>`<!doctype html><html lang="${path==="/da"?"da":"en"}"><head>
    <meta charset="utf-8"><title>${broken?title:pages[path]}</title>
    <meta name="description" content="Pocket notes · ${pages[path]}">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="canonical" href="${new URL(path,origin)}">
    <link rel="alternate" hreflang="${path==="/da"?"en":"da"}" href="${path==="/da"?"/":"/da"}">
    <link rel="icon" href="/note.svg"><link rel="manifest" href="/app.webmanifest">
    <meta property="og:title" content="Pocket notes"><meta property="og:description" content="A pocket journal">
    <meta property="og:url" content="${new URL(path,origin)}"><meta property="og:image" content="${origin}cover.svg">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">{"@type":"WebApplication","name":"Pocket notes"}</script>
    <style>
    body{font:1rem/1.5 system-ui;color:#17233c;background:#f3f5fc;margin:3vw auto;padding:0 4vw;max-width:38rem}
    a{color:#2446ae}main{background:white;border-radius:16px;padding:1rem}
    h1{font-size:1.45rem;margin:0 0 .4em}h2{font-size:1.1rem}
    input,button{box-sizing:border-box;font:inherit;min-height:44px;border-radius:8px;padding:8px}
    input{width:100%;border:1px solid #49587a}button{background:#2344aa;color:white;border:0;margin:6px 0}
    nav{display:flex;flex-wrap:wrap;gap:14px}a{display:inline-block;padding:6px}
    @media(prefers-reduced-motion:no-preference){button:hover{transition:background .3s}}
    ${broken?"main{min-width:900px}":""}
    </style></head>
    <body><a id="skip" href="#content">Skip to notes</a>
    <main id="content" tabindex="-1"><h1>${pages[path]}</h1>${body}</main>
    <nav><a href="/">Home</a><a href="/help#save">Help</a><a href="/privacy">Privacy</a><a href="/da">Dansk</a></nav></body></html>`;
  const form=`<form id="form" novalidate>
    ${broken?"":'<label for="draft">Write a note</label>'}
    <input id="draft" autocomplete="off"><p id="error" role="alert"></p>
    <button id="submit">Save note</button></form>
    <h2>Notebook</h2><ul id="notes"></ul><button id="settings">Preferences</button>
    <dialog aria-label="Preferences"><button id="close">Close</button></dialog>
    <img alt="" src="/note.svg" width="32" height="32">
    <script src="/notes.js"></script>`;
  const js=`
    const el=id=>document.getElementById(id);
    ${broken?`if(!sessionStorage.getItem("visited")){
      document.querySelector("h1").textContent="Unable to open notebook";
      sessionStorage.setItem("visited","1");
    }`:""}
    const entries=JSON.parse(localStorage.getItem("entries")||"[]");
    function render() {
      el("notes").replaceChildren(...entries.map(text=>{
        const item=document.createElement("li");item.textContent=text;return item;
      }));
      if(!entries.length)el("notes").textContent="No notes yet";
    }
    render();
    el("form").onsubmit=e=>{
      e.preventDefault();
      const input=el("draft"),text=input.value.trim();
      if(!text){
        el("error").textContent="Enter a note";
        ${broken?"":'input.setAttribute("aria-describedby","error");'}
        input.focus();return;
      }
      el("error").textContent="";input.removeAttribute("aria-describedby");
      ${broken?"":"if(!entries.includes(text))"} entries.push(text);
      ${broken?"":'localStorage.setItem("entries",JSON.stringify(entries));'}
      input.value="";render();
    };
    el("settings").onclick=()=>document.querySelector("dialog").showModal();
    el("close").onclick=()=>document.querySelector("dialog").close();
    fetch("/status.json").then(r=>r.json()).then(data=>document.body.dataset.ready=data.state);
    ${broken?'throw Error("Sample app startup failed")':""}`;
  const files=new Map();
  const add=(path,body,contentType="text/html",status=200)=>files.set(path,{body,contentType,status});
  add("/",doc("/",form));
  add("/da",doc("/da","<p>Skriv en note.</p>"));
  add("/help",doc("/help",broken?"<p>Unavailable</p>":'<p id="save">Choose Save note.</p>'));
  add("/privacy",doc("/privacy","<p>Saved on this device.</p>"));
  add("/notes.js",js,"application/javascript");
  add("/status.json",'{"state":"done"}',"application/json",broken?503:200);
  add("/app.webmanifest",JSON.stringify({name:"Pocket notes",display:"standalone",start_url:"/",scope:"/",
    icons:[{src:"/note.svg",sizes:"any",type:"image/svg+xml"}]}),"application/manifest+json");
  for(const [path,width,height] of [["/note.svg",32,32],["/cover.svg",broken?80:1200,630]])
    add(path,`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#2344aa"/></svg>`,"image/svg+xml");
  return files;
}
module.exports={notebook,origin};
