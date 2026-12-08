'use strict';
const $=id=>document.getElementById(id);
const people={
 self:{at:8,name:'本人',quote:'我每天坐地铁，想买一副入耳式的，主动降噪得好一点。预算一千左右。',ask:'我自己通勤戴的话，你会推荐哪款？',use:'地铁通勤',model:'入耳式降噪耳机',price:'预算约 ¥1,000',img:'in-ear.svg',facts:['地铁通勤','入耳式、主动降噪','一千元左右']},
 dad:{at:28,name:'父亲',quote:'我爸散步时也想听歌。他不喜欢塞耳朵的，还得听得见路上的声音。五百以内吧。',ask:'那送我爸的话，你会推荐哪款？',use:'户外散步',model:'开放式耳挂耳机',price:'预算 ¥500 以内',img:'open-ear.svg',facts:['户外散步','不堵耳、能听清环境音','五百元以内']}
};
const initial=()=>({t:32,who:'dad',history:false,pick:null,msr:false});
let state=initial(),timer=null,step=0,paused=false;
const where=p=>p.at>state.t?'future':p.at<=state.t-16?'past':'recent';
const labels={past:'历史记忆',recent:'近期可见',future:'尚未发生'};
const ids=Object.keys(people);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function appear(el){if(!reduced.matches)el.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:320})}
function render(){
 const {t,who,history,msr}=state,cut=Math.max(0,t-16),target=people[who],source=where(target);
 const ready=t>=28;
 $('clock').value=t;$('now').textContent=t;
 $('clock').setAttribute('aria-valuetext','第 '+t+' 条，直接可见第 '+(cut+1)+' 到 '+t+' 条');
 $('history').style.width=cut/48*100+'%';$('window').style.width=(t-cut)/48*100+'%';
 $('past').textContent='历史可查 '+(cut?'1–'+cut:'暂无');
 $('recent').textContent='直接可见 '+(cut+1)+'–'+t;
 $('future').textContent='尚未发生 '+(t<48?t+1+'–48':'无');
 document.querySelectorAll('[data-time]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.time===t));
 document.querySelectorAll('[data-who]').forEach(b=>{b.disabled=!ready;b.setAttribute('aria-pressed',ready&&b.dataset.who===who)});
 $('ask').textContent=ready?target.ask:'先看聊天经过。到第 28 条，两个人才都提过需求。';
 $('retrieve').disabled=!ready||msr;
 $('retrieve').setAttribute('aria-checked',msr||history);
 document.querySelector('.hint').textContent=msr?'已预览历史。标有“已采用”的消息才是回答依据。':'只展示两条关键消息。点选一条，看看按它推荐会怎样。';
 const available=ids.filter(k=>where(people[k])==='recent'||(where(people[k])==='past'&&(history||msr)));
 const chosen=!ready?null:msr?who:available.includes(state.pick)?state.pick:available.find(k=>where(people[k])==='recent');
 for(const k of ids){
   const p=people[k],loc=where(p),el=$(k),shown=loc!=='future'&&(loc==='recent'||history||msr);
   el.className='msg '+loc;el.disabled=!ready||!shown||msr;el.setAttribute('aria-pressed',chosen===k);
   el.querySelector('span').textContent='第 '+p.at+' 条 · '+labels[loc];
   el.querySelector('strong').textContent=shown?'“'+p.quote+'”':loc==='past'?'已移出最近 16 条消息，调入历史后可查看。':'对话还没进行到这里。';
   el.querySelector('em').textContent=chosen===k?'✓ 已采用':shown&&ready?(msr?'未采用':'采用这条'):'';
 }
 const p=people[chosen],ok=chosen===who;
 $('basis').textContent=p?(msr?'MSR 示意':'手动试选')+' · 依据第 '+p.at+' 条':'';
 $('buds').hidden=!p;
 if(p&&$('buds').getAttribute('src')!==p.img){$('buds').src=p.img;$('buds').alt=p.model;appear($('product'))}
 $('use').textContent=p?p.use:'';
 $('model').textContent=p?p.model:ready?'近期没有这两条需求':'等待用户提问';
 $('price').textContent=p?p.price:'';
 $('verdict').className=!p?'':ok?'good':'bad';
 $('result').textContent=!ready?'滑动时间轴，看看哪些消息会移出窗口':!p?'需要回查':'给'+target.name+'买，'+(ok?'选对了依据':'用错了偏好');
 $('reason').textContent=!ready?'每次只直接看到最近 16 条消息。中间与选购无关的聊天已省略。':!p?'两次选购都已移出窗口。调入历史，再选一条作为依据。':!ok?(who==='dad'?'这是本人坐地铁时的偏好。父亲不喜欢塞耳朵，预算也不同。':'这是父亲散步时的要求。仅凭这段话，无法确定本人通勤时想买什么。'):source==='past'?'第 '+p.at+' 条已经移出窗口。回查后才能找回'+p.name+'的具体要求。':'第 '+p.at+' 条还在窗口里。只看近期消息就能回答。';
 if(ready&&!p&&history){$('model').textContent='请选择一条依据';$('result').textContent='两条历史都已调入';$('reason').textContent='哪一条适合这次购买？点选消息试试看。'}
 $('quick').textContent=p?(ok?'✓ 符合需求':'用错偏好')+' · '+p.model+' · 查看建议':$('model').textContent;
 $('msr').disabled=!ready;$('msr').textContent=msr?'返回手动试选':'看 MSR 怎么选';$('msr').setAttribute('aria-expanded',msr);
 $('trace').hidden=!msr;
 if(msr){
  $('decision').textContent='这次是给'+target.name+'买。'+(source==='past'?'近期缺少对应信息，历史预览能补上，选历史记忆。':'近期证据已经足够，选当前窗口。');
  $('atoms').replaceChildren(...['使用场景','佩戴与功能','预算'].map((name,i)=>{
   const row=document.createElement('tr');
   for(const val of [name,...['recent','past'].map(loc=>source===loc?target.facts[i]+'（第 '+target.at+' 条）':'无对应依据')])row.insertCell().textContent=val;
   return row;
  }));
 }
 $('narrate').textContent=timer||paused?frames[step][1]:!ready?'向右拖动时间轴，或点“两题对照”。':msr?'同一段对话，换个购买对象再试一次。':history?'调入不等于采信。点选不同消息，比较两种推荐。':'拖动时间轴，看看最近 16 条消息里还剩下谁的要求。';
 $('play').textContent=timer?'Ⅱ　暂停讲解':paused?'▶　继续讲解':'▶　自动讲解';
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
 [{t:8},'用户先给自己选耳机：地铁通勤，入耳式，主动降噪。'],
 [{t:32},'对话停在第 32 条。给父亲买，只看近期消息就够了。'],
 [{history:true,pick:'self'},'如果照搬本人的旧偏好，就会给父亲推荐错耳机。'],
 [{who:'self',history:true,pick:'self'},'不改聊天记录，只换购买对象。同一条历史现在正好有用。'],
 [{who:'self',msr:true},'MSR 核对购买对象。近期没有本人的需求，历史能补上。'],
 [{msr:true},'换回父亲，第 28 条仍在窗口里，不必用旧偏好。'],
 [{t:48},'再往后聊 16 条。问题没变，父亲的要求却已经移出了窗口。'],
 [{t:48,msr:true},'现在需要回查第 28 条。什么时候该用记忆，也取决于什么时候问。']
];
function show(i){clearTimeout(timer);paused=false;step=i;state={...initial(),...frames[i][0]};timer=setTimeout(()=>show((i+1)%frames.length),6000);render();appear($('narrate'));appear($('verdict'))}
$('play').onclick=()=>{if(timer){stop();paused=true;render()}else show(paused?step:0)};
if(!document.fullscreenEnabled)$('full').hidden=true;
$('full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();scrollTo(0,0);show(0)}};
document.onfullscreenchange=()=>{$('full').textContent=document.fullscreenElement?'退出全屏':'全屏演示';if(!document.fullscreenElement){stop();render()}};
document.addEventListener('keydown',e=>{if(!document.fullscreenElement||e.target.matches('input'))return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show((step+(e.key==='ArrowRight'?1:-1)+frames.length)%frames.length)}});
render();
