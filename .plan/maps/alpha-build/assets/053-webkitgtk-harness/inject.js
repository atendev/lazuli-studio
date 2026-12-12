(() => {
const log = (o) => { try { window.webkit.messageHandlers.log.postMessage(JSON.stringify(o)); } catch {} };
window.__log = log;
const ids={ch:"Chapter 10k.md",a:"Scene A.md"};
const project={path:"/tmp/x/test",name:"test",format:1,labels:[],statuses:[],
 tree:{manuscript:Object.entries(ids).map(([id,name])=>({id,name,children:null})),research:[],trash:[],missing:[]},restore:{expanded:[]}};
let saves=0;
const fixed={window_project:project,launch_report:[],recent_projects:[],prefs_get:{theme:"dark",zoom:null},restore_state_set:null};
window.__lazuliMockIPC((cmd,args)=>{
 if(cmd==="document_open") return {text: JSON.stringify(args).includes('"ch"')?window.__CH:"Scene A text.\n\nMore.",hash:"h0"};
 if(cmd==="document_save") return {result:"Saved",hash:"h"+(++saves)};
 if(cmd==="document_close") return null;
 return fixed[cmd]??null;
});
const V=()=>document.querySelector(".cm-content")?.cmView?.view;
window.__V=V;
const st=()=>{const v=V(); if(!v) return null; const s=v.state.selection.main; return {top:Math.round(v.scrollDOM.scrollTop),a:s.anchor,h:s.head,foc:v.hasFocus}};
window.__st=()=>st();
for(const t of ["mousedown","mouseup","focusin","focusout","dragstart"]) document.addEventListener(t,e=>log({t,x:e.clientX,y:e.clientY,b:e.buttons,d:e.detail,now:Math.round(performance.now()),s:st()}),true);
document.addEventListener("mousemove",e=>{ if(e.buttons) log({t:"dragmove",x:e.clientX,y:e.clientY,now:Math.round(performance.now()),s:st()})},true);
let last=0;
document.addEventListener("scroll",e=>{ const n=e.target.scrollTop; if(Math.abs(n-last)>1500) log({t:"BIGSCROLL",from:Math.round(last),to:Math.round(n),now:Math.round(performance.now()),s:st()}); last=n},true);
window.addEventListener("error",e=>log({t:"error",m:String(e.message)}));
})();
