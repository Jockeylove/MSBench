'use strict';
const $=id=>document.getElementById(id);
const zhPeople={
 self:{at:8,name:'本人',quote:'我每天坐地铁，想买一副入耳式的，主动降噪得好一点。预算一千左右。',ask:'我自己通勤戴的话，你会推荐哪款？',use:'地铁通勤',model:'入耳式降噪耳机',price:'预算约 ¥1,000',img:'in-ear.svg',facts:['地铁通勤','入耳式、主动降噪','一千元左右']},
 dad:{at:28,name:'父亲',quote:'我爸散步时也想听歌。他不喜欢塞耳朵的，还得听得见路上的声音。五百以内吧。',ask:'那送我爸的话，你会推荐哪款？',use:'户外散步',model:'开放式耳挂耳机',price:'预算 ¥500 以内',img:'open-ear.svg',facts:['户外散步','不堵耳、能听清环境音','五百元以内']}
};
const enPeople={
 self:{...zhPeople.self,name:'Me',quote:'I take the subway every day. I want in-ear buds with good noise cancellation. My budget is around ¥1,000.',ask:'What would you recommend for my commute?',use:'Subway commute',model:'Noise-cancelling earbuds',price:'Around ¥1,000',facts:['Subway commute','In-ear, active noise cancellation','Around ¥1,000']},
 dad:{...zhPeople.dad,name:'Dad',quote:'Dad likes music on his walks. He hates ear tips and needs to hear traffic. I can spend up to ¥500.',ask:'Which pair should I get for my dad?',use:'Outdoor walks',model:'Open-ear headphones',price:'Up to ¥500',facts:['Outdoor walks','Open fit, hear traffic','Up to ¥500']}
};
let zh=location.hash==='#zh';
const t=(en,cn)=>zh?cn:en;
const message=n=>t('Message '+n,'第 '+n+' 条');
const initial=()=>({t:32,who:'dad',history:false,pick:null,msr:false});
let state=initial(),timer=null,step=0,paused=false;
const where=p=>p.at>state.t?'future':p.at<=state.t-16?'past':'recent';
const ids=['self','dad'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function appear(el){if(!reduced.matches)el.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320})}
const bilingual=[...document.querySelectorAll('[data-zh]')].map(el=>[el,el.textContent]);
const accessible=[...document.querySelectorAll('[data-aria-zh]')].map(el=>[el,el.getAttribute('aria-label')]);
function language(){
 zh=location.hash==='#zh';
 document.documentElement.lang=t('en','zh-CN');
 document.title=t('Whose headphones? · MSBench Shopping Demo','这次该听谁的？ · MSBench 中文演示');
 for(const [el,en] of bilingual)el.textContent=t(en,el.dataset.zh);
 for(const [el,en] of accessible)el.setAttribute('aria-label',t(en,el.dataset.ariaZh));
 $('lang').textContent=t('中文','English');
 $('lang').href=t('#zh','#en');
 $('lang').lang=t('zh-CN','en');
 render();
}
function render(){
 const {who,history,msr}=state,n=state.t,cut=Math.max(0,n-16),people=t(enPeople,zhPeople),target=people[who],source=where(target);
 const ready=n>=28,preview=msr||history;
 const labels={past:t('Prior memory','历史记忆'),recent:t('Visible now','近期可见'),future:t('Not yet available','尚未发生')};
 $('clock').value=n;$('now').textContent=t('Paused at message '+n,'对话停在第 '+n+' 条');
 $('clock').setAttribute('aria-valuetext',message(n)+t(', visible: ','，直接可见：')+(cut+1)+'–'+n);
 $('history').style.width=cut/48*100+'%';$('window').style.width=(n-cut)/48*100+'%';
 $('past').textContent=labels.past+' '+(cut?'1–'+cut:'—');
 $('recent').textContent=labels.recent+' '+(cut+1)+'–'+n;
 $('future').textContent=t('Future','尚未发生')+' '+(n<48?n+1+'–48':'—');
 document.querySelectorAll('[data-time]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.time===n));
 document.querySelectorAll('[data-who]').forEach(b=>{b.disabled=!ready;b.setAttribute('aria-pressed',ready&&b.dataset.who===who)});
 $('ask').textContent=ready?target.ask:t('Move to message 28 to compare both requests.','先看聊天经过。到第 28 条，两个人才都提过需求。');
 $('retrieve').disabled=!ready||msr;
 $('retrieve').setAttribute('aria-checked',preview);
 document.querySelector('.hint').textContent=msr?t('MSR previews both sources. The check mark shows which one it uses.','已预览历史。标有“已采用”的消息才是回答依据。'):t('Only the two key messages are shown. Pick one to see what it suggests.','只展示两条关键消息。点选一条，看看按它推荐会怎样。');
 const available=ids.filter(k=>where(people[k])==='recent'||(where(people[k])==='past'&&preview));
 const chosen=!ready?null:msr?who:available.includes(state.pick)?state.pick:available.find(k=>where(people[k])==='recent');
 for(const k of ids){
   const p=people[k],loc=where(p),el=$(k),shown=available.includes(k);
   el.className='msg '+loc;el.disabled=!ready||!shown||msr;el.setAttribute('aria-pressed',chosen===k);
   el.querySelector('span').textContent=message(p.at)+' · '+labels[loc];
   el.querySelector('strong').textContent=shown?'“'+p.quote+'”':loc==='past'?t('Outside the last 16 messages. Turn on “Show memory” to read it.','已移出最近 16 条消息，调入历史后可查看。'):t('The conversation hasn’t reached this message yet.','对话还没进行到这里。');
   el.querySelector('em').textContent=chosen===k?t('✓ In use','✓ 已采用'):shown&&ready?(msr?t('Not used','未采用'):t('Use this','采用这条')):'';
 }
 const p=people[chosen],ok=chosen===who;
 $('basis').textContent=p?(msr?t('MSR example','MSR 示意'):t('Manual','手动试选'))+' · '+message(p.at):'';
 $('buds').hidden=!p;
 if(p){$('buds').alt=p.model;if($('buds').getAttribute('src')!==p.img){$('buds').src=p.img;appear($('product'))}}
 $('use').textContent=p?p.use:'';
 $('price').textContent=p?p.price:'';
 $('verdict').className=!p?'':ok?'good':'bad';
 let model,result,reason;
 if(!ready){
  model=t('Waiting for the question','等待用户提问');result=t('Watch the window move','滑动时间轴，看看哪些消息会移出窗口');
  reason=t('Only the last 16 messages are visible. We skip unrelated chat here.','每次只直接看到最近 16 条消息。中间与选购无关的聊天已省略。');
 }else if(!p){
  model=history?t('Pick a message','请选择一条依据'):t('Both requests are out of view','近期没有这两条需求');
  result=history?t('Both memories are available','两条历史都已调入'):t('Look back at earlier messages','需要回查');
  reason=history?t('Which one applies to this purchase?','哪一条适合这次购买？点选消息试试看。'):t('Turn on “Show memory” and choose which request to use.','两次选购都已移出窗口。调入历史，再选一条作为依据。');
 }else{
  model=p.model;
  result=t(ok?'Right preferences':'Wrong person', '给'+target.name+'买，'+(ok?'选对了依据':'用错了偏好'));
  reason=ok?(source==='past'?t(message(p.at)+' is outside the window. Looking back recovers the right preferences.','第 '+p.at+' 条已经移出窗口。回查后才能找回'+p.name+'的具体要求。'):t(message(p.at)+' is still visible. It already tells us what Dad needs.','第 '+p.at+' 条还在窗口里。只看近期消息就能回答。')):who==='dad'?t('These suit the commuter, not Dad. He needs to hear traffic and has a smaller budget.','这是本人坐地铁时的偏好。父亲不喜欢塞耳朵，预算也不同。'):t('These suit Dad. His walking preferences tell us nothing about the commuter’s needs.','这是父亲散步时的要求。仅凭这段话，无法确定本人通勤时想买什么。');
 }
 $('model').textContent=model;$('result').textContent=result;$('reason').textContent=reason;
 $('quick').textContent=p?result+' · '+model:model;
 $('msr').disabled=!ready;$('msr').textContent=msr?t('Back to manual selection','返回手动试选'):t('How would MSR choose?','看 MSR 怎么选');$('msr').setAttribute('aria-expanded',msr);
 $('trace').hidden=!msr;
 if(msr){
  $('decision').textContent=t(who==='dad'?'For Dad: ':'For the commuter: ','这次是给'+target.name+'买。')+(source==='past'?t('Recent messages lack the details. The preview fills the gap, so use prior memory.','近期缺少对应信息，历史预览能补上，选历史记忆。'):t('The recent conversation has everything we need.','近期证据已经足够，选当前窗口。'));
  $('atoms').replaceChildren(...t(['Use','Fit and features','Budget'],['使用场景','佩戴与功能','预算']).map((name,i)=>{
   const row=document.createElement('tr');
   for(const val of [name,...['recent','past'].map(loc=>source===loc?target.facts[i]+' · '+message(target.at):t('No matching evidence','无对应依据'))])row.insertCell().textContent=val;
   return row;
  }));
 }
 $('narrate').textContent=timer||paused?t(frames[step][2],frames[step][1]):!ready?t('Drag the timeline forward or select “Compare both”.','向右拖动时间轴，或点“两题对照”。'):msr?t('Switch the recipient. Does MSR still use the same message?','同一段对话，换个购买对象再试一次。'):history?t('Finding a memory doesn’t mean we should use it. Try each message.','调入不等于采信。点选不同消息，比较两种推荐。'):t('Try “Show memory”, then switch from Dad to the commuter. The conversation stays the same.','拖动时间轴，看看最近 16 条消息里还剩下谁的要求。');
 $('play').textContent=timer?t('Ⅱ Pause','Ⅱ　暂停讲解'):paused?t('▶ Resume','▶　继续讲解'):t('▶ Play tour','▶　自动讲解');
 $('full').textContent=document.fullscreenElement?t('Exit full screen','退出全屏'):t('Present','全屏演示');
}
function stop(){clearTimeout(timer);timer=null;paused=false}
function manual(changes){stop();Object.assign(state,changes);render()}
$('clock').oninput=e=>manual({t:+e.target.value,msr:false,pick:null,history:false});
document.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>manual({t:+b.dataset.time,history:false,pick:null,msr:false}));
document.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{manual({who:b.dataset.who});appear($('ask'));appear($('verdict'))});
document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>manual({pick:b.dataset.pick}));
$('retrieve').onclick=()=>{manual({history:!state.history,pick:null});appear($('self'))};
$('msr').onclick=()=>{manual({msr:!state.msr});(state.msr?$('msr'):document.querySelector('.question')).scrollIntoView({block:state.msr?'center':'start',behavior:reduced.matches?'instant':'smooth'})};
$('reset').onclick=()=>{manual(initial());scrollTo(0,0)};
const frames=[
 [{t:8},'用户先给自己选耳机：地铁通勤，入耳式，主动降噪。',"The shopper wants noise cancellation for the subway."],
 [{t:32},'对话停在第 32 条。给父亲买，只看近期消息就够了。',"At message 32, Dad’s request is still visible. No memory needed."],
 [{history:true,pick:'self'},'如果照搬本人的旧偏好，就会给父亲推荐错耳机。',"Use the commuter’s old preferences and Dad gets the wrong headphones."],
 [{who:'self',history:true,pick:'self'},'不改聊天记录，只换购买对象。同一条历史现在正好有用。',"Now shop for the commuter. The very same memory is useful."],
 [{who:'self',msr:true},'MSR 核对购买对象。近期没有本人的需求，历史能补上。',"MSR checks who the headphones are for. Only memory covers the commute."],
 [{msr:true},'换回父亲，第 28 条仍在窗口里，不必用旧偏好。',"Switch back to Dad. Message 28 is all we need."],
 [{t:48},'再往后聊 16 条。问题没变，父亲的要求却已经移出了窗口。',"Move ahead 16 messages. Same question, but Dad’s request is no longer visible."],
 [{t:48,msr:true},'现在需要回查第 28 条。什么时候该用记忆，也取决于什么时候问。',"Now we need memory even for Dad. The right source depends on when we ask."]
];
function show(i){clearTimeout(timer);paused=false;step=i;state={...initial(),...frames[i][0]};timer=setTimeout(()=>show((i+1)%frames.length),6000);render();appear($('narrate'));appear($('verdict'))}
$('play').onclick=()=>{if(timer){stop();paused=true;render()}else show(paused?step:0)};
if(!document.fullscreenEnabled)$('full').hidden=true;
$('full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();scrollTo(0,0);show(0)}};
document.onfullscreenchange=()=>{if(!document.fullscreenElement)stop();render()};
document.addEventListener('keydown',e=>{if(!document.fullscreenElement||e.target.matches('input'))return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show((step+(e.key==='ArrowRight'?1:-1)+frames.length)%frames.length)}});
$('quick').onclick=e=>{e.preventDefault();$('product').scrollIntoView({block:'center'})};
addEventListener('hashchange',language);
language();
