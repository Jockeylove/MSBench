document.querySelectorAll('[data-switch]').forEach(group => {
  const panels = [...group.querySelectorAll('[data-label]')];
  const controls = document.createElement('div');
  controls.className = 'tools';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label',group.dataset.switch);
  const buttons = panels.map((panel,i) => {
    const button = document.createElement('button');
    button.textContent = panel.dataset.label;
    panel.id = 'model-' + i;
    button.setAttribute('aria-controls',panel.id);
    button.onclick = () => select(i);
    controls.append(button);
    return button;
  });
  function select(index) {
    panels.forEach((panel,i) => {
      panel.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed',String(i === index));
    });
  }
  panels[0].before(controls);
  select(0);
});
document.documentElement.classList.add('enhanced');
const copy = document.querySelector('#copy');
copy.hidden = false;
copy.setAttribute('aria-live','polite');
copy.onclick = async () => {
  const bib = document.querySelector('#bib');
  try {
    await navigator.clipboard.writeText(bib.textContent);
    copy.textContent = 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(bib);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copy.textContent = 'Selected · copy with Ctrl/Cmd+C';
  }
  setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 3200);
};
const menu=document.querySelector('#sections'),links=document.querySelector('#navlinks');
function menuState(open){
  links.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
}
menu.onclick=()=>menuState(!links.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))menuState(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&links.classList.contains('open')){menuState(false);menu.focus()}
});
const anchors=[...links.querySelectorAll('a')];
function highlight(){
  const current=anchors.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<=110).at(-1);
  const last=window.scrollY+innerHeight>=document.documentElement.scrollHeight-2;
  for(const a of anchors){
    if(a===(last?anchors.at(-1):current))a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',highlight,{passive:true});highlight();

const dialog=document.querySelector('#viewer'),viewport=document.querySelector('#viewport'),picture=viewport.querySelector('img');
let scale=1;
function zoom(next,reset=false){
  const x=(viewport.scrollLeft+viewport.clientWidth/2)/Math.max(1,picture.offsetWidth);
  const y=(viewport.scrollTop+viewport.clientHeight/2)/Math.max(1,picture.offsetHeight);
  scale=Math.max(1,Math.min(8,next));
  picture.style.width=100*scale+'%';
  viewport.scrollLeft=reset?0:x*picture.offsetWidth-viewport.clientWidth/2;
  viewport.scrollTop=reset?0:y*picture.offsetHeight-viewport.clientHeight/2;
  document.querySelector('#minus').disabled=scale===1;
  document.querySelector('#plus').disabled=scale===8;
}
for(const link of document.querySelectorAll('figure>a')){
  link.setAttribute('aria-haspopup','dialog');
  link.closest('figure').querySelector('figcaption').insertAdjacentHTML('beforeend','<span class="zoomHint">Select the figure to enlarge</span>');
  link.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    picture.src=link.href;picture.alt=link.querySelector('img').alt;
    document.querySelector('#figureTitle').textContent=link.closest('section').id==='method'?'Memory-Source Reasoner':'Two source-choice failures';
    dialog.showModal();zoom(innerWidth<720?2:1,true);
  };
}
document.querySelector('#plus').onclick=()=>zoom(scale*2);
document.querySelector('#minus').onclick=()=>zoom(scale/2);
document.querySelector('#fit').onclick=()=>zoom(1,true);
document.querySelector('#closeFigure').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onkeydown=e=>{
  if(e.key==='+'||e.key==='=')zoom(scale*2);
  if(e.key==='-')zoom(scale/2);
};
