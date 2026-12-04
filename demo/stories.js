// One reversible clock drives every visual, including the conference loop.
window.mountStories=function(root){
 const scenes=[
 {kind:'memory',title:'When memory backfires',question:'Which preference did the user most recently withdraw?',id:featured.q.id,duration:11,steps:[0,.25,.56,.77,1]},
 {kind:'memory',title:'When memory helps',question:'Which shows and films did the assistant recommend for unwinding?',id:'scene_040_checkpoint_01_prior',duration:8,steps:[0,.25,.56,.77,1],watch:true},
 {kind:'window',title:'When memory becomes necessary',question:'What sounds and smells set the scene in the revised café passage?',id:'scene_010_checkpoint_01_recent',duration:13,steps:[0,.32,.48,.78,1]},
 {kind:'route',title:'How MSR chooses',question:'Which preference did the user most recently withdraw?',id:featured.q.id,duration:12,steps:[0,.2,.4,.6,.8,1]}
 ];
 const clamp=x=>Math.min(1,Math.max(0,x));
 const natural=t=>t<.32?29+15*t/.32:t<.48?44+(t-.32)/.16:t<.78?45+32*(t-.48)/.30:77;
 let frozenAt=null;
 const point=t=>natural(frozenAt===null?t:Math.min(t,frozenAt));
 let i=0,t=0,draw,frame=0,playing=false,presenting=false,owned=false,transition=null,last=0,hold=0;
 const events=new AbortController(),on=(node,name,fn)=>node.addEventListener(name,fn,{signal:events.signal});
 const symbol=(d)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
 const playIcon=symbol('M7 4v16l13-8z'),pauseIcon=symbol('M6 4h4v16H6zM14 4h4v16h-4z');
 root.innerHTML=`<section class="theater" aria-label="Interactive stories">
 <div class="storyNav"><div class="chapters"><button data-scene="0">Memory switch</button><button data-scene="2">Moving window</button><button data-scene="3">MSR in action</button></div>
 <button id="zoomStory" aria-pressed="false">Enlarge diagram</button>
 </div>
 <div class="headline"><div><small id="kind"></small><h1 id="storyTitle"></h1></div><div id="variants"></div></div>
 <p id="storyQuestion"></p>
 <div id="canvasWrap"><svg id="canvas" viewBox="0 0 1080 400" role="group" xmlns="http://www.w3.org/2000/svg"></svg></div>
 <div class="storyCaption" id="caption" aria-live="polite"></div>
 <div class="interaction" id="interaction"></div>
 <div class="transport">
 <button id="restartStory" title="Restart this story" aria-label="Restart story">↻</button>
 <button id="previous" title="Previous step (left arrow)" aria-label="Previous step">${symbol('M5 5h2v14H5zm14 0v14L8 12z')}</button>
 <button id="toggle" class="primary"></button>
 <button id="next" title="Next step (right arrow)" aria-label="Next step">${symbol('M17 5h2v14h-2zM5 5v14l11-7z')}</button>
 <input id="scrub" type="range" min="0" max="1000" step="1" value="0" aria-label="Drag through the animation">
 <output id="position"></output>
 <button id="exitShow">Exit</button></div>
 <div class="stageNote" id="stageNote"></div></section>
 <div class="extras">
 <div class="drawerBar"><button data-panel="explore" aria-expanded="false" aria-controls="panelBody">More Examples</button><button data-panel="inspect" aria-expanded="false" aria-controls="panelBody">View Execution Details</button></div>
 <div id="panelBody" hidden></div>
 <div class="storyFoot"><div><strong id="recordLabel"></strong><p class="hint" id="recordNote"></p></div><button id="history">Read story dialogue</button></div>
 </div>
 <p class="hint keys">Drag the diagram or the playback bar. Select a message to read it. Space plays or pauses, and the arrow keys step through the story. F starts a 44-second loop. On a phone, turn sideways for a larger view.</p>`;
 function open(n){
  stop();const {c,q}=all.find(x=>x.q.id===scenes[i].id);
  read(n,{c,start:1,end:i===2?Math.floor(point(t)+1e-7):c.checkpoint,marks:q.turns});
 }
 function setup(index){
  i=index;t=0;hold=0;transition=null;frozenAt=null;
  const s=scenes[i],{c,q}=all.find(x=>x.q.id===s.id),r=runs[s.id];
  $('canvas').replaceChildren();
  $('canvas').setAttribute('aria-label',s.title+'. Select a message to read its source.');
  const api={art:window.storyArt,open,point,c,q,r,watch:!!s.watch};
  draw=(i<2?makeIntervention:i===2?makeBelt:makeRoute)($('canvas'),api);
  document.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.scene===(i===1?0:i)));
  $('kind').textContent=i===2?'MSBench   /   Window simulation':i===3?'MSBench   /   Recorded MSR trace':'MSBench   /   GPT-5-mini replay';
  $('storyTitle').textContent=s.title;$('storyQuestion').textContent=s.question;
  $('variants').innerHTML=i<2?'<button data-case="0" aria-pressed="'+(i===0)+'">Withdrawn preference</button><button data-case="1" aria-pressed="'+(i===1)+'">Watchlist</button>':'';
  $('interaction').innerHTML=i<2?'<button id="memorySwitch" role="switch"><span class="switchTrack"></span><span id="switchLabel"></span></button>':i===2?
   '<button data-to="0">#29</button><button data-to=".32">#44 · Inside</button><button data-to=".48">#45 · Outside</button><button data-to=".78">#77</button><button id="fetch">Retrieve evidence</button>':
   ['Question','Requirement','Preview','Support','Decision','Answer'].map((v,j)=>'<button data-to="'+j/5+'">'+v+'</button>').join('');
  $('recordLabel').textContent='Scene '+c.scene+' · Original checkpoint: message '+c.checkpoint;
  $('recordNote').textContent=i<2?'Same question and 16-message window. The additional run includes 20 retrieved messages. This differs from standard RAG. Lines show inputs, not attention weights.':i===2?'The moving window illustrates evidence availability. Only message 29 is a scored checkpoint for this question. The retrieval animation is illustrative.':'The support labels and selected messages come from the recorded MSR report. The diagram summarizes that report, not hidden model reasoning.';
  syncPanel(s.id,i<2);
  paint();
 }
 function caption(){
  if(i<2){
   if(t<.12)return i?'The window contains no watchlist. Can memory help?':'The latest request is already visible. What if we add memory?';
   if(t<.55)return i?'The earlier recommendations appear in the third retrieved message.':'An older request about comedies ranks first in retrieval.';
   if(t<.81)return 'The same 16 messages are still present. The model now also receives 20 earlier messages.';
   return i?'This time, retrieval recovers all five titles.':'The answer flips from hiking to comedy. The older request was real, but it was not the latest.';
  }
  if(i===2){
   const n=Math.floor(point(t)+1e-7);
   if(t>=.97)return 'The earlier passage is available again as retrieved evidence.';
   if(t>.8)return 'Retrieve a copy of message 29 from prior memory.';
   if(n===44)return 'Message 29 is the oldest visible message. Advance just once.';
   if(n<45)return 'The café passage is inside the last 16 messages. No retrieval is needed.';
   return 'Message 29 is outside the window. The question is unchanged, but now it requires memory.';
  }
  return ['The question asks about the most recent withdrawal.','MSR identifies one requirement: the preference withdrawn most recently.','The preview ranks message 21 first. The visible window contains message 36.','Only message 36 supports this requirement. The preview fills no gap.','MSR keeps the visible window and marks message 36 as support.','Quiet hiking trails. The older comedy request stays out of the final answer input.'][Math.min(5,Math.floor((t+.045)*5))];
 }
 function paint(){
  draw(t);
  const cap=caption();if($('caption').textContent!==cap)$('caption').textContent=cap;
  $('scrub').value=Math.round(t*1000);$('scrub').style.setProperty('--progress',t*100+'%');
  const pos=i===2?'Message '+Math.floor(point(t)+1e-7):Math.round(t*100)+'%';
  $('position').textContent=pos;$('scrub').setAttribute('aria-valuetext',pos);
  if(i<2){$('memorySwitch').setAttribute('aria-checked',t>=.12);$('switchLabel').textContent=t>=.12?'Prior memory on':'Add prior memory'}
  if(i===2){$('fetch').disabled=t<.48;$('fetch').textContent=t>.8?'Return to window':'Retrieve evidence'}
  const stops=Array.from($('interaction').querySelectorAll('[data-to]'));
  const active=stops.filter(b=>Number(b.dataset.to)<=t+.001).at(-1);
  stops.forEach(b=>b.setAttribute('aria-pressed',b===active));
  const label=playing||transition?'Pause':t>=1?'Replay':'Play';
  if($('toggle').getAttribute('aria-label')!==label){$('toggle').setAttribute('aria-label',label);$('toggle').innerHTML=(label==='Pause'?pauseIcon:playIcon)+label}
  $('stageNote').textContent=presenting?'MSBench  ·  NeurIPS 2026     /     '+(i+1)+' of 4     /     Auto loop     ·     Space to pause     ·     Esc to exit':'';
 }
 function stop(){cancelAnimationFrame(frame);playing=false;transition=null;last=0;paint()}
 function tick(stamp){
  const dt=last?Math.min(.12,(stamp-last)/1000):0;last=stamp;
  if(transition){
   const x=clamp((stamp-transition.start)/transition.ms);
   t=transition.from+(transition.to-transition.from)*x*x*(3-2*x);
   if(x===1){t=transition.to;transition=null;if(i===2&&t<=.78)frozenAt=null}
  }else if(playing){
   if(t<1)t=clamp(t+dt/(scenes[i].duration-2));
   else if(presenting){hold+=dt;if(hold>=2)setup((i+1)%scenes.length)}
   else playing=false;
  }
  paint();if(playing||transition)frame=requestAnimationFrame(tick);
 }
 function playClock(){cancelAnimationFrame(frame);transition=null;last=0;hold=0;playing=true;paint();frame=requestAnimationFrame(tick)}
 function toggle(){if(playing||transition){stop();return}if(t>=1){if(presenting)setup((i+1)%4);else{t=0;frozenAt=null}}playClock()}
 function seek(v,ms=650){
  stop();hold=0;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!ms){t=v;paint();return}
  transition={from:t,to:v,start:performance.now(),ms};frame=requestAnimationFrame(tick);
 }
 function step(dir){
  const from=transition?transition.to:t;
  const next=dir>0?scenes[i].steps.find(n=>n>from+.001):scenes[i].steps.filter(n=>n<from-.001).at(-1);
  if(next!=null)seek(next,430);
  else{stop();setup((i+dir+4)%4);t=dir>0?0:1;paint()}
 }
 function leave(){
  if(!presenting)return;
  presenting=false;stop();document.body.classList.remove('presenting');
  if(owned&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  owned=false;$('present').focus({preventScroll:true});
 }
 async function present(){
  stop();presenting=true;document.body.classList.add('presenting');setup(0);playClock();$('toggle').focus({preventScroll:true});
  if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
   try{await document.documentElement.requestFullscreen();owned=true}catch{ $('exitShow').title='Browser fullscreen unavailable. Use F11 for fullscreen.' }
  }
 }
 on(document,'fullscreenchange',()=>{if(owned&&!document.fullscreenElement)leave()});
 on(document,'keydown',e=>{
  if($('reader').open||(!presenting&&e.target.closest('.extras'))||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'&&presenting){leave();return}
  if(e.key.toLowerCase()==='f'){e.preventDefault();presenting?leave():present();return}
  if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
  if(e.code==='Space'&&!e.target.closest('svg [role="button"]')){e.preventDefault();if(!e.repeat)toggle()}
 });
 on(root,'click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.scene!=null||b.dataset.case!=null){stop();setup(+(b.dataset.scene??b.dataset.case));return}
  if(b.dataset.to!=null){frozenAt=null;seek(+b.dataset.to);return}
  switch(b.id){

   case 'zoomStory':{const z=$('canvasWrap').classList.toggle('zoomed');b.setAttribute('aria-pressed',z);b.textContent=z?'Fit diagram':'Enlarge diagram';break}
   case 'exitShow':leave();break;
   case 'toggle':toggle();break;
   case 'next':step(1);break;
   case 'previous':step(-1);break;
   case 'restartStory':frozenAt=null;seek(0,0);playClock();break;
   case 'memorySwitch':seek((transition?.to??t)>.11?0:1,1900);break;
   case 'fetch':
    if(t>.8){const back=frozenAt??.78;seek(back,800)}
    else{frozenAt=Math.min(t,.78);seek(.8,0);seek(1,1300)}
    break;
   case 'history':open(i===2?29:i===1?19:36);break;

  }
 });
 on($('scrub'),'input',e=>{const v=+e.target.value/1000;frozenAt=null;seek(v,0)});
 // Scrub the illustration itself. Drag the message belt left to advance time.
 const canvas=$('canvas');
 let drag=null,suppress=false;
 on(canvas,'pointerdown',e=>{
  suppress=false;
  if(!e.isPrimary||e.button!==0||$('canvasWrap').classList.contains('zoomed'))return;
  drag={id:e.pointerId,x:e.clientX,start:t};
 });
 on(canvas,'pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!e.buttons)return;
  const dx=e.clientX-drag.x;
  if(!suppress&&Math.abs(dx)<6)return;
  if(!suppress){canvas.setPointerCapture(e.pointerId);suppress=true}
  frozenAt=null;
  seek(clamp(drag.start+(i===2?-1:1)*dx/(canvas.clientWidth*.68)),0);
 });
 on(window,'pointerup',()=>{drag=null});
 on(window,'pointercancel',()=>{drag=null});
 canvas.addEventListener('click',e=>{if(suppress&&e.detail){e.stopImmediatePropagation();suppress=false}}, {capture:true,signal:events.signal});
 on(root,'click',e=>{if(e.target.closest('.extras')&&(playing||transition))stop()},{capture:true});
 window.presentStories=present;
 setup(0);
 return ()=>{leave();cancelAnimationFrame(frame);events.abort();window.stopStories=null;window.presentStories=null};
};
