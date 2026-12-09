/* CESWE Reviewer — offline app logic. Data comes from data/content.js and data/items.js. */
(function(){
"use strict";
const D=window.CESWE; // {AREAS, ORDER, NOTES, FLASH, ESSAY, STIM, ITEMS, VERSION}
const L="ABCDE";
const KEY="ceswe-reviewer-v1";
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const byId={};D.ITEMS.forEach(it=>byId[it.id]=it);

/* ---------- storage ---------- */
let S={stats:{},sessions:[],essays:{},flash:{},cur:null,theme:null};
try{const raw=localStorage.getItem(KEY);if(raw)S=Object.assign(S,JSON.parse(raw))}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
if(S.theme)document.documentElement.dataset.theme=S.theme;
function applyText(){const r=document.documentElement;if(S.fs)r.dataset.fs=S.fs;else delete r.dataset.fs;if(S.font)r.dataset.font=S.font;else delete r.dataset.font}
applyText();

/* Leitner box 0..5; 0 = never seen */
function record(id,ok){
  const s=S.stats[id]||{c:0,w:0,b:0,t:0};
  if(ok){s.c++;s.b=Math.min(5,(s.b||0)+1)}else{s.w++;s.b=1}
  s.t=Date.now();s.l=ok?1:0;S.stats[id]=s;
}
const DAY=864e5,GAP=[0,0,1,3,7,14]; // days before an item is due again, by box
function due(id){const s=S.stats[id];if(!s)return false;return s.l===0||Date.now()-s.t>=GAP[s.b]*DAY}
function areaStats(a){
  const its=D.ITEMS.filter(i=>i.a===a);let seen=0,c=0,w=0,m=0;
  its.forEach(i=>{const s=S.stats[i.id];if(s){seen++;c+=s.c;w+=s.w;if(s.b>=3)m++}});
  return{n:its.length,seen,acc:c+w?Math.round(c/(c+w)*100):null,mastered:m};
}

/* ---------- helpers ---------- */
function shuffle(a,seed){const r=seed==null?Math.random:mul(seed);a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function mul(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const fmt=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(x).padStart(2,"0")};
const pct=(a,b)=>b?Math.round(a/b*100):0;
const areaName=a=>D.AREAS[a].name;
function go(h){location.hash=h}

/* ---------- views ---------- */
const V={};
let timer=null;
function stopTimer(){if(timer){clearInterval(timer);timer=null}}

function shell(title,body,back){
  stopTimer();const v=$("#view");v.onclick=v.onchange=null;
  v.innerHTML=(back?`<a class="back" href="${back}">← Back</a>`:"")+(title?`<h1>${title}</h1>`:"")+body;
  window.scrollTo(0,0);
}

V.home=()=>{
  const tot=D.ITEMS.length,seen=Object.keys(S.stats).filter(k=>byId[k]).length;
  const dueN=D.ITEMS.filter(i=>due(i.id)).length;
  const last=S.sessions.filter(x=>x.kind==="mock").slice(-1)[0];
  let rows=D.ORDER.map(a=>{const st=areaStats(a);const w=st.n?pct(st.mastered,st.n):0;
    return`<a class="arow" href="#area-${a}"><span class="an">${areaName(a)}</span><span class="meter" aria-hidden="true"><i style="width:${w}%"></i></span><span class="ast">${st.acc==null?"not started":st.acc+"% · "+st.seen+"/"+st.n}</span></a>`}).join("");
  shell("",`
  <header class="hero"><p class="eyebrow">CES Written Exam · Reviewer</p><h1>Your CESWE reviewer</h1>
  <p class="lede">${tot} practice items across 8 areas, study notes, flashcards, timed mock exams and an essay trainer. Works offline once installed.</p></header>
  ${S.cur?`<div class="card resume"><div><b>Unfinished ${S.cur.kind==="mock"?"mock exam":"practice"}</b><br><span class="muted">${Object.keys(S.cur.ans).length} of ${S.cur.ids.length} answered</span></div><div class="row"><button class="primary" data-act="resume">Resume</button><button data-act="discard">Discard</button></div></div>`:""}
  <div class="tiles">
    <a class="tile" href="#mock"><b>Mock exam</b><span>Timed, scored by area, like the real test</span></a>
    <a class="tile" href="#practice"><b>Practice</b><span>Pick areas, get the answer and rationale right away</span></a>
    <a class="tile" href="#review"><b>Review my mistakes</b><span>${dueN} item${dueN===1?"":"s"} due now</span></a>
    <a class="tile" href="#essay"><b>Essay trainer</b><span>Template, prompts, timer and self-check</span></a>
    <a class="tile" href="#flash"><b>Flashcards</b><span>Key terms, laws and theories</span></a>
    <a class="tile" href="#guide"><b>Exam guide</b><span>Format, timing, strategy</span></a>
    <a class="tile" href="#pray"><b>Prayers</b><span>Prayers for study and exams, and your own intentions</span></a>
  </div>
  <h2>Progress by area</h2>
  <p class="muted small">Bar = share of items you have answered right at least three times in a row. ${seen} of ${tot} items seen.${last?` Last mock: <b>${last.score}%</b> on ${new Date(last.at).toLocaleDateString()}.`:""}</p>
  <div class="areas">${rows}</div>
  <p class="small muted foot">Version ${D.VERSION} · <a href="#setup">Settings, backup and install</a></p>`);
  $("#view").onclick=e=>{const b=e.target.closest("[data-act]");if(!b)return;
    if(b.dataset.act==="resume")go(S.cur.kind==="mock"?"#run":"#run");
    if(b.dataset.act==="discard"){S.cur=null;save();V.home()}};
};

V.area=a=>{
  if(!D.AREAS[a])return go("#");
  const st=areaStats(a);
  shell(areaName(a),`<p class="lede">${D.AREAS[a].desc}</p>
  <div class="row wrap"><button class="primary" data-go="study">Practice this area (${st.n})</button><button data-go="flash">Flashcards</button></div>
  <article class="notes">${D.NOTES[a]||"<p>Notes coming soon.</p>"}</article>
  <div class="row wrap"><button class="primary" data-go="study">Practice this area</button></div>`,"#");
  $("#view").onclick=e=>{const b=e.target.closest("[data-go]");if(!b)return;
    if(b.dataset.go==="study")startRun({kind:"practice",areas:[a],n:Math.min(20,st.n),mode:"study",order:"weak"});
    else go("#flash-"+a)};
};

V.practice=()=>{
  const opts=D.ORDER.map(a=>`<label class="chk"><input type="checkbox" name="ar" value="${a}" checked> ${areaName(a)} <span class="muted small">(${D.ITEMS.filter(i=>i.a===a).length})</span></label>`).join("");
  shell("Practice",`<p class="lede">Each answer is checked right away, with the rationale. Items you miss come back in "Review my mistakes".</p>
  <form id="pf" class="form">
  <fieldset><legend>Areas</legend><div class="chks">${opts}</div><div class="row"><button type="button" id="all">All</button><button type="button" id="none">None</button></div></fieldset>
  <fieldset><legend>How many items</legend><div class="row wrap">${[10,20,40,"all"].map((n,i)=>`<label class="pill"><input type="radio" name="n" value="${n}" ${i===1?"checked":""}> ${n==="all"?"All":n}</label>`).join("")}</div></fieldset>
  <fieldset><legend>Which items first</legend><div class="row wrap">
   <label class="pill"><input type="radio" name="o" value="weak" checked> Unseen and weak first</label>
   <label class="pill"><input type="radio" name="o" value="random"> Random</label></div></fieldset>
  <fieldset><legend>Feedback</legend><div class="row wrap">
   <label class="pill"><input type="radio" name="m" value="study" checked> After each item</label>
   <label class="pill"><input type="radio" name="m" value="exam"> At the end</label></div></fieldset>
  <button class="primary big" type="submit">Start</button></form>`,"#");
  $("#all").onclick=()=>document.querySelectorAll("[name=ar]").forEach(x=>x.checked=true);
  $("#none").onclick=()=>document.querySelectorAll("[name=ar]").forEach(x=>x.checked=false);
  $("#pf").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const areas=f.getAll("ar");if(!areas.length)return alertMsg("Pick at least one area.");
    const n=f.get("n");startRun({kind:"practice",areas,n:n==="all"?9999:+n,mode:f.get("m"),order:f.get("o")})};
};
function ask(msg,yes,fn){const d=$("#ask");d.querySelector("p").textContent=msg;const y=d.querySelector("[data-y]");y.textContent=yes;d.hidden=false;y.onclick=()=>{d.hidden=true;fn()};d.querySelector("[data-n]").onclick=()=>d.hidden=true;y.focus()}
function alertMsg(m){let el=$("#toast");el.textContent=m;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>el.hidden=true,2600)}

V.review=()=>{
  const ids=D.ITEMS.filter(i=>due(i.id)).map(i=>i.id);
  const wrongEver=D.ITEMS.filter(i=>S.stats[i.id]&&S.stats[i.id].w>0).length;
  shell("Review my mistakes",`<p class="lede">Items you missed come back the next time you open this. Each time you get one right, it waits longer before it returns (1, 3, 7, then 14 days). This is spaced repetition, the method review centers recommend: repeat what you got wrong until you get it right every time.</p>
  <div class="card"><p><b>${ids.length}</b> item${ids.length===1?"":"s"} due now · ${wrongEver} missed at least once</p>
  ${ids.length?`<button class="primary" id="rv">Review ${Math.min(ids.length,30)} now</button>`:`<p class="muted">Nothing due. Do a practice set or a mock exam first.</p>`}</div>`,"#");
  if(ids.length)$("#rv").onclick=()=>startRun({kind:"review",ids:shuffle(ids).slice(0,30),mode:"study"});
};

V.mock=()=>{
  const tot=D.ITEMS.length;
  shell("Mock exam",`<p class="lede">The real CESWE has 220 objective items plus an essay in 2 hours 55 minutes, about 40 seconds per item. This mock draws items from all 8 areas in exam order and times you at the same pace. Answers and rationales are shown at the end.</p>
  <form id="mf" class="form"><fieldset><legend>Length</legend><div class="row wrap">
   ${[[40,"Short: 40 items, 27 min"],[100,"Half: 100 items, 67 min"],[Math.min(220,tot),`Full: ${Math.min(220,tot)} items, ${Math.round(Math.min(220,tot)*40/60)} min`]].map((x,i)=>`<label class="pill"><input type="radio" name="n" value="${x[0]}" ${i===0?"checked":""}> ${x[1]}</label>`).join("")}
  </div></fieldset>
  <fieldset><legend>Item choice</legend><div class="row wrap">
   <label class="pill"><input type="radio" name="o" value="random" checked> Random</label>
   <label class="pill"><input type="radio" name="o" value="unseen"> Prefer items I haven't seen</label></div></fieldset>
  <p class="small muted">Tip from review centers: go in order, skip hard items and come back, and never leave a blank at the end. The essay is practiced separately in the Essay trainer.</p>
  <button class="primary big" type="submit">Start mock exam</button></form>
  ${ptSets().length?`<h2>My practice tests</h2><p class="small muted">Full papers in their original order, timed at 40 seconds an item.</p><div class="row wrap">${ptSets().map(t=>`<button class="pill pt" data-pt="${t.p}">${t.p.replace(/^PT/,"Practice Test ").replace(/^BK(\d)/,(m,n)=>"Booklet "+n+" ("+(new Set(t.ids.map(i=>byId[i].a)).size>1?"Management":areaName(byId[t.ids[0]].a))+")")}: ${t.ids.length} items, ${Math.round(t.ids.length*40/60)} min</button>`).join("")}</div>`:""}
  ${histTable()}`,"#");
  document.querySelectorAll("button.pt").forEach(b=>b.onclick=()=>{const t=ptSets().find(x=>x.p===b.dataset.pt);startRun({kind:"mock",ids:t.ids,mode:"exam",timed:true})});
  $("#mf").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);startRun({kind:"mock",n:+f.get("n"),mode:"exam",order:f.get("o")==="unseen"?"unseen":"random",timed:true})};
};
function ptSets(){const m={};D.ITEMS.forEach(i=>{const p=(i.id.match(/^((?:PT|BK)\d+)-/)||[])[1];if(p)(m[p]=m[p]||[]).push(i.id)});return Object.keys(m).sort().map(p=>({p,ids:m[p]}))}
function histTable(){
  const m=S.sessions.filter(x=>x.kind==="mock").slice(-8).reverse();if(!m.length)return"";
  return`<h2>Past mock exams</h2><div class="tbl"><table><thead><tr><th>Date</th><th>Items</th><th>Score</th><th>Time</th><th>Weakest area</th></tr></thead><tbody>${m.map(x=>{const w=Object.entries(x.by||{}).sort((p,q)=>p[1]-q[1])[0];return`<tr><td>${new Date(x.at).toLocaleDateString()}</td><td>${x.n}</td><td>${x.score}%</td><td>${fmt(x.sec)}</td><td>${w?areaName(w[0])+" ("+w[1]+"%)":""}</td></tr>`}).join("")}</tbody></table></div>`;
}

/* ---------- item selection ---------- */
function pick(cfg){
  if(cfg.ids)return cfg.ids;
  if(cfg.kind==="mock"){
    // proportional across areas, exam order, stimulus groups kept together
    const pools={};D.ORDER.forEach(a=>pools[a]=D.ITEMS.filter(i=>i.a===a));
    const tot=D.ITEMS.length,out=[];
    D.ORDER.forEach(a=>{let want=Math.max(1,Math.round(cfg.n*pools[a].length/tot));
      out.push(...orderPool(pools[a],cfg.order).slice(0,want).sort(byStim))});
    return out.slice(0,cfg.n).map(i=>i.id);
  }
  const pool=D.ITEMS.filter(i=>cfg.areas.includes(i.a));
  const chosen=orderPool(pool,cfg.order).slice(0,cfg.n);
  // keep exam order by area, group passages
  return chosen.sort((x,y)=>D.ORDER.indexOf(x.a)-D.ORDER.indexOf(y.a)||byStim(x,y)).map(i=>i.id);
}
function byStim(x,y){return(x.st||"").localeCompare(y.st||"")}
function orderPool(pool,order){
  pool=shuffle(pool);
  if(order==="weak"||order==="unseen"){
    const score=i=>{const s=S.stats[i.id];if(!s)return 0;if(order==="unseen")return 1+(s.b||0);return s.l===0?0.5:1+(s.b||0)};
    pool.sort((x,y)=>score(x)-score(y));
  }
  return pool;
}

function startRun(cfg){
  const ids=pick(cfg);if(!ids.length)return alertMsg("No items match.");
  const perm={};ids.forEach(id=>{const it=byId[id];perm[id]=it.fix?it.o.map((_,j)=>j):shuffle(it.o.map((_,j)=>j))});
  S.cur={kind:cfg.kind,mode:cfg.mode,timed:!!cfg.timed,ids,perm,ans:{},shown:{},sec:0,limit:cfg.timed?ids.length*40:0,pos:0,at:Date.now()};
  save();go("#run");if(location.hash==="#run")V.run();
}

/* ---------- runner ---------- */
V.run=()=>{
  const R=S.cur;if(!R)return go("#");
  stopTimer();$("#view").onclick=null;
  const title=R.kind==="mock"?"Mock exam":R.kind==="review"?"Review":"Practice";
  let h=`<div class="bar"><span class="clock" id="clk">${fmt(R.timed?R.limit-R.sec:R.sec)}</span><span class="count" id="cnt"></span><span class="grow"></span>
   ${R.mode==="exam"?`<button class="primary" id="fin">Submit</button>`:`<button id="fin">Finish</button>`}</div>
   <p class="eyebrow">${title}${R.timed?" · timed":""}</p>`;
  let lastA=null,lastSt=null;
  R.ids.forEach((id,n)=>{const it=byId[id];
    if(it.a!==lastA){h+=`<h2 class="sect">${areaName(it.a)}</h2><p class="muted small">${D.AREAS[it.a].desc}</p>`;lastA=it.a;lastSt=null}
    if(it.st&&it.st!==lastSt){h+=`<div class="stim">${D.STIM[it.st]}</div>`}
    lastSt=it.st||null;
    h+=itemHTML(it,n,R);
  });
  h+=`<div class="row end"><button class="primary big" id="fin2">${R.mode==="exam"?"Submit answers":"Finish and see results"}</button></div>`;
  $("#view").innerHTML=h;
  R.ids.forEach(id=>{if(R.mode==="study"&&R.shown[id])reveal(id)});
  upd();
  const f=$("#view");
  f.onchange=e=>{const m=e.target.name&&e.target.name.match(/^q(.+)$/);if(!m)return;const id=m[1];
    if(R.shown[id])return;R.ans[id]=+e.target.value;
    if(R.mode==="study"){R.shown[id]=1;record(id,R.perm[id][R.ans[id]]===byId[id].k);reveal(id)}
    save();upd()};
  $("#fin").onclick=$("#fin2").onclick=()=>finish(false);
  timer=setInterval(()=>{R.sec++;const c=$("#clk");if(!c)return stopTimer();
    if(R.timed){const left=R.limit-R.sec;c.textContent=fmt(left);c.classList.toggle("over",left<=300);if(left<=0){stopTimer();alertMsg("Time is up.");finish(true)}}
    else c.textContent=fmt(R.sec);
    if(R.sec%5===0)save()},1000);
  function upd(){$("#cnt").textContent=`${Object.keys(R.ans).length} / ${R.ids.length} answered`}
};
function itemHTML(it,n,R){
  const p=R.perm[it.id];const g=R.ans[it.id];
  return`<div class="item" id="it-${it.id}"><div class="num">${n+1}</div><div class="q"><div class="stem">${it.s}</div><div class="opts">${p.map((oj,j)=>`<label class="opt" id="o-${it.id}-${j}"><input type="radio" name="q${it.id}" value="${j}" ${g===j?"checked":""}><span class="bub">${L[j]}</span><span class="txt">${it.o[oj]}</span></label>`).join("")}</div><div class="why" hidden></div></div></div>`;
}
function reveal(id){
  const R=S.cur,it=byId[id],p=R.perm[id],g=R.ans[id],kj=p.indexOf(it.k),ok=g===kj;
  p.forEach((_,j)=>{const o=document.getElementById(`o-${id}-${j}`);if(!o)return;o.classList.toggle("right",j===kj);o.classList.toggle("wrong",j===g&&!ok);o.querySelector("input").disabled=true});
  const w=document.querySelector(`#it-${CSS.escape(id)} .why`);if(!w)return;w.hidden=false;
  w.innerHTML=`<b>${g===undefined?"Not answered.":ok?"Correct.":"Not quite."} Answer: ${L[kj]}.</b> ${remap(it.w,p)}${it.src?`<span class="src">Source: ${it.src}</span>`:""}`;
}
/* rationales mention "Option B" in original order; remap to shown letters */
function remap(w,p){return w.replace(/\bOptions? [A-E](?:(?:, | and | or |, and )[A-E])*/g,m=>{
  const ls=m.match(/\b[A-E]\b/g).map(x=>L[p.indexOf(L.indexOf(x))]).sort();const head=m.startsWith("Options")?"Options ":"Option ";
  return head+(ls.length===1?ls[0]:ls.length===2?ls.join(" and "):ls.slice(0,-1).join(", ")+", and "+ls[ls.length-1])})}

function finish(force){
  const R=S.cur;if(!R)return;
  const left=R.ids.length-Object.keys(R.ans).length;
  if(!force&&R.mode==="exam"&&left>0&&!finish.ok){ask(`${left} item${left===1?" is":"s are"} unanswered. Submit anyway?`,"Submit",()=>{finish.ok=1;finish(false);finish.ok=0});return}
  stopTimer();
  let right=0;const by={};
  R.ids.forEach(id=>{const it=byId[id],ok=R.ans[id]!==undefined&&R.perm[id][R.ans[id]]===it.k;
    if(ok)right++;(by[it.a]=by[it.a]||[0,0])[1]++;if(ok)by[it.a][0]++;
    if(R.mode==="exam")record(id,ok)});
  const byP={};Object.entries(by).forEach(([a,[r,n]])=>byP[a]=pct(r,n));
  const sess={kind:R.kind,at:Date.now(),n:R.ids.length,right,score:pct(right,R.ids.length),sec:R.sec,by:byP};
  S.sessions.push(sess);S.sessions=S.sessions.slice(-100);
  const done=R;S.cur=null;save();
  showResults(done,sess,by);
}
function showResults(R,sess,by){
  const rows=D.ORDER.filter(a=>by[a]).map(a=>{const[r,n]=by[a],p=pct(r,n);return`<tr><td>${areaName(a)}</td><td>${r}/${n}</td><td class="${p>=80?"ok":p<60?"bad":""}">${p}%</td></tr>`}).join("");
  const weak=Object.entries(sess.by).filter(x=>x[1]<80).map(x=>x[0]);
  let h=`<div class="results card"><p class="eyebrow">Result</p><div class="score"><span class="big">${sess.score}%</span><span>${sess.right} of ${sess.n} correct · ${fmt(sess.sec)}</span></div>
  <p class="muted small">There is no official per-item passing mark published for practice like this. Aim for 80% or more in every area, since CESB uses a cut-off score and review centers advise passing every subtest.</p>
  <div class="tbl"><table><thead><tr><th>Area</th><th>Right</th><th>Score</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="row wrap">${weak.length?`<button class="primary" id="drill">Drill my weak areas</button>`:""}<a class="btn" href="#">Home</a></div></div>
  <h2>Answers and rationales</h2>`;
  let lastA=null,lastSt=null;
  R.ids.forEach((id,n)=>{const it=byId[id];if(it.a!==lastA){h+=`<h2 class="sect">${areaName(it.a)}</h2>`;lastA=it.a;lastSt=null}
    if(it.st&&it.st!==lastSt)h+=`<div class="stim">${D.STIM[it.st]}</div>`;lastSt=it.st||null;h+=itemHTML(it,n,R)});
  const v=$("#view");v.onclick=v.onchange=null;v.innerHTML=h;window.scrollTo(0,0);
  const prev=S.cur;S.cur=R;R.ids.forEach(reveal);S.cur=prev;
  document.querySelectorAll("#view .opt input").forEach(i=>i.disabled=true);
  const d=$("#drill");if(d)d.onclick=()=>startRun({kind:"practice",areas:weak,n:20,mode:"study",order:"weak"});
}

/* ---------- flashcards ---------- */
V.flash=a=>{
  const areas=D.ORDER.filter(x=>(D.FLASH[x]||[]).length);
  if(!a){shell("Flashcards",`<p class="lede">Tap a card to flip it. Mark "Got it" or "Again". Cards you mark "Again" come first next time.</p><div class="areas">${areas.map(x=>`<a class="arow" href="#flash-${x}"><span class="an">${areaName(x)}</span><span class="ast">${D.FLASH[x].length} cards</span></a>`).join("")}<a class="arow" href="#flash-all"><span class="an">All areas, shuffled</span><span class="ast">${areas.reduce((s,x)=>s+D.FLASH[x].length,0)} cards</span></a></div>`,"#");return}
  let cards=[];(a==="all"?areas:[a]).forEach(x=>(D.FLASH[x]||[]).forEach((c,i)=>cards.push({k:x+":"+i,f:c[0],b:c[1],a:x})));
  cards=shuffle(cards).sort((p,q)=>(S.flash[p.k]||0)-(S.flash[q.k]||0));
  let i=0,flipped=false;
  shell(a==="all"?"Flashcards":areaName(a),`<div class="fc-wrap"><p class="count" id="fcn"></p><button class="fc" id="fc" aria-live="polite"></button>
  <div class="row center"><button id="again">Again</button><button class="primary" id="got">Got it</button></div></div>`,"#flash");
  function draw(){const c=cards[i];$("#fcn").textContent=`${i+1} / ${cards.length} · ${areaName(c.a)}`;$("#fc").innerHTML=flipped?`<span class="side">Answer</span><div>${c.b}</div>`:`<span class="side">Prompt</span><div class="front">${c.f}</div><span class="muted small">Tap to flip</span>`;$("#fc").classList.toggle("back",flipped)}
  function next(score){S.flash[cards[i].k]=score;save();i=(i+1)%cards.length;flipped=false;draw()}
  $("#fc").onclick=()=>{flipped=!flipped;draw()};
  $("#got").onclick=()=>next(Math.min(3,(S.flash[cards[i].k]||0)+1));
  $("#again").onclick=()=>next(0);
  draw();
};

/* ---------- essay ---------- */
V.essay=p=>{
  const E=D.ESSAY;
  if(p==null||p===""){
    shell("Essay trainer",`<article class="notes">${E.guide}</article>
    <h2>Practice prompts</h2><p class="muted small">Pick one. Outline for 5 minutes, write for 25, then check your work against the list.</p>
    <div class="areas">${E.prompts.map((x,i)=>`<a class="arow" href="#essay-${i}"><span class="an">${i+1}. ${x.q}</span><span class="ast">${S.essays[i]?(S.essays[i].done?"✓ written":"draft"):""}</span></a>`).join("")}</div>`,"#");return}
  const i=+p,P=E.prompts[i];if(!P)return go("#essay");
  const st=S.essays[i]||{text:"",sec:0,checks:{}};
  shell("Essay "+(i+1),`<div class="card"><p class="eyebrow">Prompt</p><p class="prompt">${P.q}</p>${P.hint?`<details><summary>Hint: possible body points</summary><p>${P.hint}</p></details>`:""}</div>
  <div class="bar"><span class="clock" id="eclk">${fmt(1800-st.sec)}</span><span class="count" id="wc"></span><span class="grow"></span><button id="et">${"Start 30-min timer"}</button></div>
  <textarea id="etx" placeholder="Write your essay here. It saves on this device as you type." spellcheck="true">${esc(st.text)}</textarea>
  <h2>Self-check</h2><div class="chks">${E.checks.map((c,j)=>`<label class="chk"><input type="checkbox" data-c="${j}" ${st.checks[j]?"checked":""}> ${c}</label>`).join("")}</div>
  <div class="row wrap"><button class="primary" id="edone">Mark as written</button><button id="eclear">Clear text</button></div>
  ${P.model?`<details class="card"><summary><b>Sample outline</b> (open after you write)</summary>${P.model}</details>`:""}`,"#essay");
  const tx=$("#etx");const wc=()=>{$("#wc").textContent=(tx.value.trim()?tx.value.trim().split(/\s+/).length:0)+" words"};wc();
  const put=()=>{S.essays[i]=st;save()};
  tx.oninput=()=>{st.text=tx.value;wc();put()};
  document.querySelectorAll("[data-c]").forEach(c=>c.onchange=()=>{st.checks[c.dataset.c]=c.checked;put()});
  $("#et").onclick=()=>{if(timer){stopTimer();$("#et").textContent="Resume timer";return}
    $("#et").textContent="Pause timer";timer=setInterval(()=>{st.sec++;const c=$("#eclk");if(!c)return stopTimer();const l=1800-st.sec;c.textContent=fmt(Math.abs(l));c.classList.toggle("over",l<=0);if(st.sec%5===0)put()},1000)};
  $("#edone").onclick=()=>{st.done=1;put();alertMsg("Saved as written.")};
  $("#eclear").onclick=()=>ask("Clear this essay text?","Clear",()=>{st.text="";st.sec=0;tx.value="";wc();put()});
};

/* ---------- prayers ---------- */
const PRAYERS=[
 ["Prayer before study","St. Thomas Aquinas, patron of students. Shortened; translated from his Latin <i>Ante Studium</i>.","Ineffable Creator, true source of light and wisdom, pour the ray of Your brightness into the darkness of my mind, and take from me the double darkness of sin and ignorance. You who make eloquent the tongues of little children, teach my tongue and pour the grace of Your blessing on my lips. Give me sharpness to understand, capacity to remember, method and ease in learning, insight in interpreting, and abundant grace in expressing. Guide the beginning of my work, direct its progress, and bring it to completion. Through Christ our Lord. Amen."],
 ["Prayer to the patron of examinations","St. Joseph of Cupertino struggled in school, yet at his examination he was asked only what he had studied, and he passed.","St. Joseph of Cupertino, you know the fear of an examinee who has studied hard but still feels unready. Pray for me, that God will steady my mind, bring to memory what I have learned, and guide me to the right answers. Help me give my best honestly, and accept the result with faith. Amen."],
 ["Prayer before studying","","Lord, thank You for this chance to grow and to serve. Open my mind to understand what I read and to remember what I learn. Give me patience when the lessons are hard, and discipline when I am tired. Let this study make me not only a better examinee, but a wiser and more just public servant. Amen."],
 ["Prayer before the examination","","Lord, I place this examination in Your hands. Calm my heart and clear my mind. Help me read each question carefully, recall what I have studied, and answer with honesty and confidence. Whatever the result, let me give my best and trust in Your plan for me. Amen."],
 ["Prayer after the examination","","Lord, thank You for carrying me through this examination. I offer You the effort I gave and the result still to come. If I pass, keep me humble and faithful to those I will lead. If I fall short, give me the courage to rise and try again. Amen."]
];
V.pray=()=>{
  S.prayers=S.prayers||[];
  const list=()=>S.prayers.length?S.prayers.slice().reverse().map(p=>`<div class="card pi${p.done?" done":""}"><p>${esc(p.t)}</p><p class="small muted">${new Date(p.at).toLocaleDateString()}${p.done?" · Answered 🙏 "+new Date(p.done).toLocaleDateString():""}</p><div class="row wrap"><button data-pa="ans" data-id="${p.at}">${p.done?"Mark not yet answered":"Answered 🙏"}</button><button data-pa="del" data-id="${p.at}">Delete</button></div></div>`).join(""):`<p class="muted">No intentions yet. Write your first one above.</p>`;
  shell("Prayers",`<p class="lede">Pause, pray and trust. Study hard, and leave the rest to God.</p>
  <blockquote class="verse">“In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.”<br><span class="small muted">Philippians 4:6</span></blockquote>
  ${PRAYERS.map(p=>`<details class="card prayer"><summary><b>${p[0]}</b></summary>${p[1]?`<p class="small muted">${p[1]}</p>`:""}<p>${p[2]}</p></details>`).join("")}
  <h2>My prayer intentions</h2>
  <p class="small muted">Private. Saved only on this device; nobody else can see them.</p>
  <textarea id="ptx" class="ptx" placeholder="Write your prayer intention, e.g. Lord, help me pass the CESWE." maxlength="1000"></textarea>
  <div class="row"><button class="primary" id="padd">Save intention</button></div>
  <div id="plist">${list()}</div>`,"#");
  $("#padd").onclick=()=>{const t=$("#ptx").value.trim();if(!t)return;S.prayers.push({t,at:Date.now()});save();$("#ptx").value="";$("#plist").innerHTML=list();alertMsg("Intention saved.")};
  $("#plist").onclick=e=>{const b=e.target.closest("[data-pa]");if(!b)return;const p=S.prayers.find(x=>String(x.at)===b.dataset.id);if(!p)return;
    if(b.dataset.pa==="ans"){p.done=p.done?null:Date.now();save();$("#plist").innerHTML=list()}
    else ask("Delete this prayer intention?","Delete",()=>{S.prayers=S.prayers.filter(x=>x!==p);save();$("#plist").innerHTML=list()})};
};

/* ---------- guide ---------- */
V.guide=()=>shell("Exam guide",`<article class="notes">${D.GUIDE}</article>`,"#");

/* ---------- settings ---------- */
V.setup=()=>{
  shell("Settings",`
  ${window.CESWE_MODE==="artifact"?`<h2>Use it offline</h2><p class="muted">This is the online preview inside Claude. To study with no internet, install the app version or open the offline file (<i>ceswe-reviewer-offline.html</i>) on your device. Progress made here stays in this browser and can't be downloaded from this preview.</p>`:`<h2>Install on this device</h2><div class="notes">${D.INSTALL}</div>`}
  ${deferredPrompt?`<button class="primary" id="inst">Install now</button>`:""}
  <h2>Theme</h2><div class="row wrap">${[["","Match device"],["light","Light"],["dark","Dark"]].map(x=>`<label class="pill"><input type="radio" name="th" value="${x[0]}" ${(S.theme||"")===x[0]?"checked":""}> ${x[1]}</label>`).join("")}</div>
  <h2>Text size</h2><div class="row wrap">${[["s","Small"],["","Medium"],["l","Large"],["xl","Extra large"]].map(x=>`<label class="pill"><input type="radio" name="fs" value="${x[0]}" ${(S.fs||"")===x[0]?"checked":""}> ${x[1]}</label>`).join("")}</div>
  <h2>Font style</h2><div class="row wrap">${[["","Standard"],["serif","Book (serif)"],["wide","Wide and clear"]].map(x=>`<label class="pill"><input type="radio" name="ff" value="${x[0]}" ${(S.font||"")===x[0]?"checked":""}> ${x[1]}</label>`).join("")}</div>
  <p class="small muted">Applies to every screen and is saved on this device.</p>
  ${window.CESWE_MODE==="artifact"?"":`<h2>Backup and move to another device</h2>
  <p class="muted">Your progress is saved only on this device. To carry it to your phone or laptop, download a backup here and load it on the other device.</p>
  <div class="row wrap"><button class="primary" id="exp">Download backup</button><label class="btn">Load backup<input type="file" id="imp" accept="application/json,.json" hidden></label></div>`}
  <h2>Reset</h2><button id="rst" class="danger">Erase all progress on this device</button>
  <p class="small muted">Content version ${D.VERSION} · ${D.ITEMS.length} items. Items are original practice items written for this reviewer; they are not actual CESWE questions.</p>`,"#");
  document.querySelectorAll("[name=fs]").forEach(r=>r.onchange=()=>{S.fs=r.value||null;applyText();save()});
  document.querySelectorAll("[name=ff]").forEach(r=>r.onchange=()=>{S.font=r.value||null;applyText();save()});
  document.querySelectorAll("[name=th]").forEach(r=>r.onchange=()=>{S.theme=r.value||null;if(S.theme)document.documentElement.dataset.theme=S.theme;else delete document.documentElement.dataset.theme;save()});
  if($("#exp"))$("#exp").onclick=()=>{const b=new Blob([JSON.stringify(Object.assign({app:"ceswe-reviewer",saved:new Date().toISOString()},S))],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="ceswe-progress-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove()};
  if($("#imp"))$("#imp").onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{const o=JSON.parse(t);if(o.app!=="ceswe-reviewer")throw 0;delete o.app;delete o.saved;S=Object.assign({stats:{},sessions:[],essays:{},flash:{},cur:null},o);save();alertMsg("Backup loaded.");V.setup()}).catch(()=>alertMsg("That file is not a reviewer backup."))};
  $("#rst").onclick=()=>ask("Erase all progress, essays and mock results on this device?","Erase",()=>{S={stats:{},sessions:[],essays:{},flash:{},cur:null,theme:S.theme,fs:S.fs,font:S.font,prayers:S.prayers};save();alertMsg("Progress erased.")});
  const ib=$("#inst");if(ib)ib.onclick=()=>{deferredPrompt.prompt();deferredPrompt=null;ib.remove()};
};

/* ---------- router ---------- */
let deferredPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e});
function route(){
  const h=location.hash.replace(/^#\/?/,"");const i=h.search(/[-/]/);const v=i<0?h:h.slice(0,i),arg=i<0?undefined:h.slice(i+1);
  document.querySelectorAll("nav.tabs a").forEach(a=>a.classList.toggle("on",(a.getAttribute("href").slice(1)||"home")===(v||"home")));
  (V[v]||V.home)(arg);
}
window.addEventListener("hashchange",route);
window.addEventListener("beforeunload",save);
route();

if("serviceWorker" in navigator&&location.protocol.startsWith("http")){
  navigator.serviceWorker.register("sw.js").catch(()=>{});
}
})();
