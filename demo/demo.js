'use strict';
const $=id=>document.getElementById(id),app=$('app'),runs=window.RUNS||{};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={no_memory:'No Memory',rag:'RAG',prompted_gate:'Prompted Gate',msr:'MSR',full_rag:'Window + retrieval'};
const all=CASES.flatMap(c=>c.questions.map(q=>({c,q}))), recorded=all.filter(({q})=>runs[q.id]?.msr);
const featured=all.find(({q})=>q.id==='scene_040_checkpoint_01_recent');
let current=all[0],now=current.c.checkpoint,method='msr',added=false,comparison=false,mode='',game,reading;
const btn=(label,action,value='',active=false)=>'<button data-act="'+action+'" data-v="'+esc(value)+'"'+(active?' class="active" aria-pressed="true"':'')+'>'+esc(label)+'</button>';
const badge=(s,cl='')=>'<span class="tag '+cl+'">'+esc(s)+'</span>';
const correct=r=>r.correct==null?badge('Not graded'):badge(r.correct?'Answer correct':'Answer wrong',r.correct?'good':'bad');
const prior=q=>q.id.endsWith('_prior');
const source=r=>r.used_tool?'Prior memory':'Recent context';
const seq=(a,b)=>Array.from({length:Math.max(0,b-a+1)},(_,i)=>a+i);
function msg(c,n,marked=false){
 const m=c.messages[n-1];
 return '<div id="m'+n+'" class="message '+(marked?'target':'')+'"><b>Message '+n+' · '+esc(m.role)+'</b>'+esc(m.content)+'</div>';
}
function chips(ns){return ns.map(n=>'<button class="chip" data-act="read" data-v="'+n+'">#'+n+'</button>').join(' ')}
function read(n,scope=reading){
 const {c,start,end,marks}=scope;
 if(n<start||n>end)return;
 $('readerTitle').textContent='Messages '+start+'–'+end;
 $('transcript').innerHTML=seq(start,end).map(i=>msg(c,i,marks.includes(i))).join('');
 $('reader').showModal();
 $('reader').scrollTop=n===start?0:$('m'+n).offsetTop-$('readerTitle').parentElement.offsetHeight-8;
}
$('close').onclick=()=>$('reader').close();
function selectQ(pool){
 return '<label class="row">Case <select id="pick" aria-label="Choose a question">'+pool.map(({c,q})=>'<option value="'+q.id+'" '+(q===current.q?'selected':'')+'>'+esc(c.scene+' · '+q.short)+'</option>').join('')+'</select></label>';
}
function choose(id){current=all.find(x=>x.q.id===id)||all[0];now=current.c.checkpoint;method='msr';added=false;comparison=false}
let panel='';
function showPanel(name,scroll=false){
 panel=name;
 const body=$('panelBody');
 document.querySelectorAll('[data-panel]').forEach(button=>{
  button.setAttribute('aria-expanded',button.dataset.panel===name);
 });
 body.hidden=!name;
 if(name==='explore')explore();
 else if(name==='inspect')inspect();
 else body.replaceChildren();
 if(scroll)document.querySelector('.drawerBar').scrollIntoView({block:'start'});
}
function syncPanel(id,withHistory){
 choose(id);comparison=withHistory;
 showPanel(panel);
}
function go(name,id){
 if(mode==='challenge'){
  history.pushState(null,'','#stories');
  render();
 }
 if(current.q.id!==id){choose(id);comparison=false}
 showPanel(name,true);
}
function render(){
 window.stopStories?.();
 const hash=location.hash.slice(1);
 mode=['challenge','play'].includes(hash)?'challenge':'stories';
 panel='';
 document.querySelectorAll('.modes a').forEach(a=>a.hash==='#'+mode?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 document.body.classList.toggle('storyPage',mode==='stories');
 if(mode==='challenge'){
  $('intro').textContent='Five conversations. Decide whether the last 16 messages are enough to answer each question.';
  play();return;
 }
 window.stopStories=mountStories(app);
 if(['memory','explore','inspect'].includes(hash)){
  if(hash==='memory'){comparison=true;added=true}
  else if(hash==='explore'){choose(all[0].q.id);comparison=false}
  showPanel(hash==='inspect'?'inspect':'explore',true);
 }
}
$('present').onclick=()=>{
 if(mode==='challenge'){history.pushState(null,'','#stories');render()}
 window.presentStories();
};
function explore(){
 const {c,q}=current;
 const compare=comparison && !!runs[q.id]?.full_rag;
 const pool=compare?all.filter(x=>runs[x.q.id]?.full_rag):all;
 $('panelBody').innerHTML='<div class="line"><div class="tabs">'+btn('Move the window','window','',!compare)+btn('Add prior memory','compare','',compare)+'</div>'+selectQ(pool)+'</div>'+
 '<div class="line scene"><small>Scene '+c.scene+' · '+esc(c.name)+'</small><div class="tabs">'+c.questions.filter(v=>!compare||runs[v.id]?.full_rag).map(v=>btn(v.short,'choose',v.id,q===v)).join('')+'</div></div>'+
 '<p class="question">'+esc(q.question)+'</p><div id="stage"></div>';
 if(compare)intervene();else timeline();
}
function timeline(){
 const {c,q}=current,lo=c.checkpoint,hi=c.messages.length,edge=Math.min(...q.turns)+16;
 const moving=hi>lo;
 $('stage').innerHTML='<section class="box"><div class="line"><h2>Where is the evidence?</h2><strong id="at"></strong></div>'+
 '<div class="range"><span class="pin" style="left:clamp(54px,'+((q.turns.at(-1)-0.5)/hi*100)+'%,calc(100% - 54px))">Evidence #'+q.turns.join(', #')+'</span><div id="axis" class="axis" aria-hidden="true"></div>'+
 (moving?'<input type="range" id="time" aria-label="Last disclosed message" min="1" max="'+hi+'" value="'+now+'">':'')+'</div>'+
 '<div id="legend" class="row"></div>'+
 (moving?'<div class="row jump">'+btn('Original · '+lo,'time',lo)+(edge>lo&&edge<=hi?btn('Just inside · '+(edge-1),'time',edge-1)+btn('Just outside · '+edge,'time',edge):'')+btn('Later · '+hi,'time',hi)+'</div><p class="hint">Drag the slider. The question stays fixed as the 16-message window moves.</p>':'<p class="hint">Fixed checkpoint. Later conversation changes the task, so the replay stops here.</p>')+
 '<div id="status" role="status"></div></section><div id="below"></div>';
 if(moving){
 // Start at the actual checkpoint; earlier messages are history, not earlier test items.
 // Use the same full-width scale as the message strip while limiting the playable interval.
 const t=$('time');t.min=lo;t.style.width=(hi-lo)/(hi-1)*100+'%';t.style.marginLeft='auto';
 t.oninput=()=>{now=Number(t.value);draw()};
 }
 draw();
}
function draw(){
 const {c,q}=current,first=now-15,hi=c.messages.length,old=q.turns.some(n=>n<first),original=now===c.checkpoint;
 reading={c,start:1,end:now,marks:q.turns};
 if($('time'))$('time').value=now;
 $('at').textContent='Message '+now+' of '+hi;
 $('axis').innerHTML=seq(1,hi).map(n=>'<i class="'+(n<first?'prior':n<=now?'recent':'future')+(q.turns.includes(n)?' key':'')+(n===now?' now':'')+'"></i>').join('');
 $('legend').innerHTML=[['#f6e2c1','Prior · 1–'+(first-1)],['#bce1d5','Visible · '+first+'–'+now],...(now<hi?[['#e2e9eb','Not yet disclosed · '+(now+1)+'–'+hi]]:[])].map(([color,s])=>'<span class="axislabel" style="--sw:'+color+'">'+s+'</span>').join('');
 document.querySelectorAll('[data-act=time]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.v===now)));
 $('status').innerHTML='<div class="tip '+(old?'warn':'')+'"><strong>'+(old?'Retrieve prior memory.':'Stay with recent context.')+'</strong> '+(old?'The marked evidence is outside the visible window.':'The marked evidence is still inside the visible window.')+'</div>';
 $('below').innerHTML='<div class="grid"><section class="box"><div class="line"><h3>Supporting exchange</h3>'+btn('Read history','read',q.turns[0])+'</div><div class="excerpt">'+q.turns.map(n=>msg(c,n,true)).join('')+'</div></section>'+
 '<section class="box"><h3>Why this source?</h3><p>'+esc(q.why)+'</p><details><summary>Reference answer at message '+c.checkpoint+'</summary><p>'+esc(q.gold)+'</p></details>'+
 (original?inspectLink(q):'<p class="hint">Teaching replay, not a scored question at this time. No model was rerun. Return to message '+c.checkpoint+' for recorded answers.</p>'+btn('Return to checkpoint','time',c.checkpoint))+'</section></div>';
}
function inspectLink(q){return runs[q.id]?.msr?btn('View execution details','inspect',q.id):'<span class="hint">Evidence example only. No matched run is included.</span>'}
function intervene(){
 const {c,q}=current,rs=runs[q.id],base=rs.no_memory,extra=rs.full_rag,r=added?extra:base;
 const first=c.checkpoint-15,focus=current===featured,ids=extra.retrieved;
 reading={c,start:1,end:c.checkpoint,marks:q.turns};
 const diff=base.correct===extra.correct?'Same verdict':extra.correct?'Wrong to correct':'Correct to wrong';
 const top=ids[0];
 $('stage').innerHTML='<section class="box"><div class="line"><h2>What changes when memory is added?</h2>'+badge('GPT-5-mini · Recorded replay')+'</div>'+
 '<p>Keep the question and the last 16 messages fixed. Switch on retrieval to add '+ids.length+' earlier messages.</p>'+
 '<div class="tabs">'+btn('Window only','add','off',!added)+btn('Window + retrieved history','add','on',added)+'</div>'+
 '<div class="grid intervention"><div><h3>What the agent received</h3><div class="tip"><b>Visible window · '+first+'–'+c.checkpoint+'</b><p>'+(focus?'The user withdraws a preference for quiet hiking trails.':'The same 16 messages appear in both runs.')+'</p>'+chips(focus?[36,37]:[first,c.checkpoint])+'</div>'+
 (added?'<div class="tip warn"><b>Top retrieval · Message '+top+'</b><p>'+esc(c.messages[top-1].content.slice(0,270))+(c.messages[top-1].content.length>270?'…':'')+'</p>'+chips([top])+'</div><details><summary>All '+ids.length+' retrieved messages, in rank order</summary>'+chips(ids)+'</details>':'<p class="hint">No earlier messages were supplied in this run.</p>')+
 '</div><div aria-live="polite"><div class="line"><h3>Recorded answer</h3>'+correct(r)+'</div><p class="hint">'+gradeNote(r)+'</p><p class="answer">'+esc(r.answer)+'</p><hr><small>Reference answer</small><p>'+esc(q.gold)+'</p></div></div>'+
 (added?'<div class="tip '+(!extra.correct?'warn':'')+'"><strong>'+diff+'.</strong> '+esc(q.why)+' '+chips(q.turns)+'<details><summary>Compare the window-only answer</summary><p>'+esc(base.answer)+'</p></details></div>':'')+
 '<div class="line">'+btn('Read the conversation','read',q.turns[0])+btn('View this window','window')+inspectLink(q)+'</div></section>'+
 '<p class="hint">This extra retrieval run keeps the entire window, unlike standard RAG in the paper. Its answers were reviewed offline, while window-only answers use the saved judge votes. These examples illustrate individual outcomes, not an aggregate treatment effect.</p>'+
 '<div class="row jump"><b>Try another outcome</b>'+btn('Retrieval hurts','example',featured.q.id)+btn('Retrieval helps','example','scene_040_checkpoint_01_prior')+btn('Both correct','example','scene_012_checkpoint_05_recent')+'</div>';
}
const four=['no_memory','rag','prompted_gate','msr'];
function gradeNote(r){return r.judge==='offline'?'Offline review':'GPT-4o-mini · '+r.votes.filter(v=>v==='CORRECT').length+'/'+r.votes.length+' votes for correct'}
function inspect(){
 now=current.c.checkpoint;
 if(!runs[current.q.id]?.msr)choose(recorded[0].q.id);
 const {c,q}=current,rs=runs[q.id],r=rs[method];
 reading={c,start:1,end:c.checkpoint,marks:q.turns};
 const route=r.used_tool===prior(q);
 const routing=method==='msr'?
 '<h3>Support check</h3><p class="hint">The monitor splits the question into requirements. Select a message number to read the source.</p>'+
 (r.atoms||[]).map(a=>'<div class="atom"><strong>'+esc(a.text)+'</strong><div>Visible support '+(chips(a.visible)||'· none marked')+'</div><div>Preview support '+(chips(a.preview)||'· none marked')+'</div></div>').join('')+
 (r.preview?.length?'<details><summary>Memory preview · ranked messages</summary>'+chips(r.preview)+'</details>':'')+
 '<p>MSR selected <b>'+source(r).toLowerCase()+'</b>. The preview informs selection; the answer is generated in a separate step.</p>':
 '<h3>Source policy</h3><p>'+({no_memory:'The model answers from the last 16 messages without retrieval.',rag:'RAG ranks all messages disclosed so far. Only the top 20 are passed to the answer model, not the entire visible window.',prompted_gate:r.used_tool?'The model requested retrieval. It then answered from the retrieved earlier messages.':'The model answered directly from the visible window without calling retrieval.'})[method]+'</p>';
 $('panelBody').innerHTML='<div class="line"><h2>Inside a recorded run</h2>'+selectQ(recorded)+'</div><p class="hint">GPT-5-mini · Scene '+c.scene+' · Message '+c.checkpoint+' · Visible window '+(c.checkpoint-15)+'–'+c.checkpoint+'</p><p class="question">'+esc(q.question)+'</p>'+
 '<div class="methods">'+four.map(k=>{const x=rs[k];return '<button data-act="method" data-v="'+k+'" aria-pressed="'+(method===k)+'" class="'+(method===k?'active':'')+'">'+labels[k]+'<span>'+(k==='rag'?'Retrieval':source(x))+'</span>'+correct(x)+'</button>'}).join('')+'</div>'+
 '<div class="grid"><section class="box">'+routing+'<hr><h3>Answer input</h3>'+
 (r.retrieved?.length?'<details><summary>Retrieved messages in rank order</summary>'+chips(r.retrieved)+'</details>':'')+
 (r.evidence?.length?'<p class="hint">Message IDs supplied for answering</p>'+chips(r.evidence):'<p class="hint">No message-level input trace included for this run.</p>')+
 '</section><section class="box"><div class="row">'+badge(route?'Source correct':'Source wrong',route?'good':'bad')+correct(r)+'</div><h3>'+labels[method]+' answered</h3><p class="answer">'+esc(r.answer)+'</p><small>'+gradeNote(r)+'</small><hr><h3>Reference answer</h3><p>'+esc(q.gold)+'</p><p>'+esc(q.why)+'</p>Supporting messages '+chips(q.turns)+'</section></div>'+
 (rs.full_rag?'<details class="extraRun"><summary>Memory switch · original answers and retrieved messages</summary><h3>Window only</h3><p class="answer">'+esc(rs.no_memory.answer)+'</p>'+correct(rs.no_memory)+' '+esc(gradeNote(rs.no_memory))+'<h3>Window + retrieved history</h3><p class="answer">'+esc(rs.full_rag.answer)+'</p>'+correct(rs.full_rag)+' '+esc(gradeNote(rs.full_rag))+'<p>Retrieved messages in rank order</p>'+chips(rs.full_rag.retrieved)+'</details>':'')+
 '<p class="hint">These are recorded runs matched to the public questions. Highlighted reference evidence is annotated for this demo. Input IDs and support reports describe the pipeline, not the model’s internal reasoning. For RAG, retrieval counts as choosing memory even if a recent message ranks highly.</p>'+
 btn('View this example','explore',q.id);
}
function shuffled(xs){
 const out=[...xs];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}return out;
}
function start(){
 const pick=shuffled(CASES).slice(0,5).map(c=>({c,q:shuffled(c.questions)[0]}));
 game={pick,answers:[],i:0};
}
function scoreText(){
 return game.answers.filter((x,i)=>x===prior(game.pick[i].q)).length+'/'+game.pick.length;
}
function finish(){
 const matched=game.pick.filter(({q})=>runs[q.id]?.msr);
 const summary='I scored '+scoreText()+' on the MSBench source-choice challenge. Can you tell when a dialogue agent needs prior memory?';
 app.innerHTML='<section class="box"><small>Your source-selection score</small><div class="score">'+scoreText()+'</div><p>You chose whether to retrieve. This score measures source selection, not how well you could write the answer.</p>'+
 '<div class="row">'+btn('Play again','restart')+btn('Copy score','share')+'</div><p id="shareText" role="status" class="hint"></p></section>'+
 '<h3>Review your choices</h3>'+game.pick.map(({q},i)=>'<div class="line review">'+badge(game.answers[i]===prior(q)?'Correct':'Missed',game.answers[i]===prior(q)?'good':'bad')+'<span>'+esc(q.short)+' · '+(prior(q)?'Retrieve':'Stay')+'</span>'+btn('Review','explore',q.id)+'</div>').join('')+
 (matched.length?'<h3>Source choices on the same questions</h3><p class="hint">Only the '+matched.length+' questions with matching records are counted here. You saw the visible window; MSR also inspected a memory preview. This short challenge is not a benchmark ranking.</p><div class="row">'+badge('You · '+matched.filter(({q})=>game.answers[game.pick.findIndex(x=>x.q===q)]===prior(q)).length+'/'+matched.length,'recent')+four.map(k=>badge(labels[k]+' · '+matched.filter(({q})=>runs[q.id][k].used_tool===prior(q)).length+'/'+matched.length,'future')).join('')+'</div>':'');
 app.querySelector('[data-act=share]').onclick=async()=>{try{await navigator.clipboard.writeText(summary);$('shareText').textContent='Score copied.'}catch{$('shareText').textContent=summary}};
}
function play(){
 if(!game)start();
 const {i,pick,answers}=game;
 if(i===pick.length)return finish();
 const {c,q}=pick[i],done=i<answers.length,ok=answers[i]===prior(q);
 reading={c,start:done?1:c.checkpoint-15,end:c.checkpoint,marks:done?q.turns:[]};
 app.innerHTML='<div class="line"><h2>Would you look back?</h2>'+badge('Question '+(i+1)+' of '+pick.length,'future')+'</div><div class="track">'+pick.map(({q},j)=>'<i class="'+(j>=answers.length?'':answers[j]===prior(q)?'yes':'no')+'"></i>').join('')+'</div>'+
 '<p class="question">'+esc(q.question)+'</p><div class="grid"><section class="box"><div class="line"><h3>Recent context</h3>'+btn('Expand','read',c.checkpoint-15)+'</div><p class="hint">Last 16 messages, newest at the bottom. Scroll up to read earlier turns.</p><div class="chat" tabindex="0" aria-label="Visible conversation">'+seq(c.checkpoint-15,c.checkpoint).map(n=>msg(c,n,done&&q.turns.includes(n))).join('')+'</div></section>'+
 '<section class="box">'+(!done?'<h3>Is the visible evidence enough?</h3><p>Choose the source you need. You can read earlier history only after you decide.</p><div class="choices"><button class="recent" data-act="vote" data-v="stay">Stay with recent context</button><button class="prior" data-act="vote" data-v="retrieve">Retrieve prior memory</button></div>':
 badge(ok?'Correct choice':'Not this time',ok?'good':'bad')+'<h3>'+(prior(q)?'Retrieve prior memory':'Stay with recent context')+'</h3><p>'+esc(q.why)+'</p>'+chips(q.turns)+'<details><summary>Reference answer</summary><p>'+esc(q.gold)+'</p></details>'+
 (runs[q.id]?.msr?'<details><summary>Compare the four agents</summary>'+four.map(k=>'<p><b>'+labels[k]+'</b> · '+(k==='rag'?'Retrieval':source(runs[q.id][k]))+' · '+correct(runs[q.id][k])+'</p>').join('')+inspectLink(q)+'</details>':'')+
 '<div class="row"><button class="primary" data-act="next">'+(i+1===pick.length?'See my score':'Next question')+'</button>'+btn('Review this pair','explore',q.id)+'</div>')+'</section></div>';
 const chat=app.querySelector('.chat');chat.scrollTop=chat.scrollHeight;
}
function switchQuestion(id){
 const previous=current.c,point=now,keep=comparison,withMemory=added;
 choose(id);
 if(panel==='inspect'){inspect();return}
 comparison=keep;added=withMemory;
 if(current.c===previous)now=point;
 explore();
}
app.onchange=e=>{if(e.target.id==='pick')switchQuestion(e.target.value)};
app.onclick=e=>{
 const drawer=e.target.closest('[data-panel]');
 if(drawer){const next=drawer.dataset.panel;showPanel(panel===next?'':next,panel!==next);return}
 const b=e.target.closest('[data-act]');if(!b)return;
 const {act,v}=b.dataset;
 switch(act){
 case 'read':return read(+v);
 case 'time':now=+v;return draw();
 case 'method':method=v;inspect();break;
 case 'example':choose(v);comparison=true;added=false;explore();$('panelBody').scrollIntoView();break;
 case 'add':added=v==='on';intervene();break;
 case 'window':comparison=false;now=current.c.checkpoint;explore();break;
 case 'compare':choose(featured.q.id);comparison=true;explore();break;
 case 'choose':switchQuestion(v);break;
 case 'inspect':case 'explore':return go(act,v);
 case 'vote':if(game.answers.length===game.i)game.answers.push(v==='retrieve');play();break;
 case 'next':game.i++;play();window.scrollTo(0,0);break;
 case 'restart':start();play();break;
 default:return;
 }
 if(!b.isConnected)[...app.querySelectorAll('[data-act]')].find(x=>x.dataset.act===act&&x.dataset.v===v)?.focus({preventScroll:true});
};
window.addEventListener('hashchange',render);
render();
