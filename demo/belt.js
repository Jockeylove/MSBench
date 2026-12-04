/* One persistent scene. Every position is derived from the playhead so that
   dragging backwards is the exact inverse of playing forwards. */
window.makeBelt = function makeBelt(svg, api) {
  const ink = '#15313b', green = '#09645f', amber = '#a75612';
  const width = 41, left = 354, right = left + 16 * width, target = 29;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const ease = x => x * x * (3 - 2 * x);
  const art = (name, x, y, size) =>
    '<g transform="translate(' + x + ' ' + y + ') scale(' + size / 120 + ')" pointer-events="none">' +
    api.art[name].replace(/<svg\b[^>]*>/, '<g>').replace(/<\/svg>\s*$/, '</g>') + '</g>';
  const set = (node, key, val) => node.setAttribute(key, val);
  const move = (node, x, y) => set(node, 'transform', 'translate(' + x + ' ' + y + ')');
  const find = key => svg.querySelector('[data-belt="' + key + '"]');
  const tiles = api.c.messages.map((m, i) => i + 1 === target ? '' : `
    <g data-msg="${i+1}" role="button" style="cursor:pointer">
      <title>Open message ${i+1}</title>
      <rect x="-18" y="0" width="36" height="63" rx="6"/>
      <text y="24" text-anchor="middle" font-size="17" font-weight="650">${i+1}</text>
      <path d="M-10 35H10 M-10 42H${m.role === 'user' ? 4 : 10} M-10 49H${m.role === 'user' ? -2 : 5}" stroke="currentColor" opacity=".52" stroke-linecap="round" stroke-width="2.5"/>
    </g>`).join('');
  svg.setAttribute('viewBox','0 0 1080 400');
  svg.innerHTML = `
    <defs>
      <clipPath id="belt-track-mask"><rect x="91" y="151" width="920" height="85"/></clipPath>
      <linearGradient id="belt-fade"><stop stop-color="#fff5e3"/><stop offset="1" stop-color="#fff5e3" stop-opacity="0"/></linearGradient>
    </defs>
    <g font-family="Segoe UI,Arial,sans-serif" fill="${ink}">
      <rect x="10" y="9" width="338" height="240" rx="16" fill="#fff5e3"/>
      <rect x="${left}" y="9" width="${right-left}" height="240" rx="16" fill="#ebf7f3" stroke="#44968a" stroke-width="2"/>
      ${art('memory',23,14,54)}
      <text x="86" y="39" font-size="24" font-weight="700" fill="#714019">Prior memory</text>
      <text x="86" y="62" font-size="17" fill="#714019" data-belt="old"></text>
      <text x="380" y="42" font-size="24" font-weight="700" fill="${green}">Visible window</text>
      <text x="380" y="65" font-size="17" fill="${green}">Last 16 messages</text>
      <text x="983" y="43" font-size="22" font-weight="650" fill="${green}" text-anchor="end" data-belt="range"></text>
      <path d="M354 136V253" stroke="${green}" stroke-width="3" stroke-dasharray="5 5"/>
      <g clip-path="url(#belt-track-mask)">${tiles}</g>
      <rect x="91" y="151" width="24" height="85" fill="url(#belt-fade)" pointer-events="none"/>
      <text x="66" y="202" text-anchor="end" fill="#966b34" font-size="27" data-belt="dots">···</text>
      <g data-belt="future" stroke="#cbd6d7" stroke-dasharray="4 5" fill="#f5f7f7">
        <rect x="1022" y="163" width="37" height="63" rx="6"/>
        <path d="M1030 189h21m-21 8h21m-21 8h13" stroke-width="2"/>
      </g>
      <path data-belt="leader" fill="none" stroke="${ink}" stroke-width="2"/>
      <g data-belt="callout" role="button" tabindex="0" aria-label="Read the café passage in message 29" style="cursor:pointer">
        <rect x="-121" y="-35" width="242" height="70" rx="14" fill="#fff" stroke="${ink}" stroke-width="2"/>
        ${art('coffee',-115,-30,60)}
        <text x="-46" y="-7" font-size="16" font-weight="650" fill="${amber}">MESSAGE 29</text>
        <text x="-46" y="19" font-family="Georgia,serif" font-size="24" font-weight="bold">Café passage</text>
      </g>
      <g data-belt="key" role="button" aria-label="Read message 29" style="cursor:pointer">
        <rect x="-18" y="0" width="36" height="63" rx="6" fill="#ffb752" stroke="${ink}" stroke-width="2.5"/>
        <text y="25" text-anchor="middle" font-size="19" font-weight="800">29</text>
        <path d="M-7 43v-9l14-3v10" fill="none" stroke="${ink}" stroke-width="2.5"/>
        <ellipse cx="-10" cy="44" rx="4.7" ry="3.6"/><ellipse cx="4" cy="42" rx="4.7" ry="3.6"/>
      </g>
      <path data-belt="guide" fill="none" stroke-width="3" stroke-linecap="round"/>
      <path data-belt="travel" fill="none" stroke-width="4" pathLength="1" stroke="${amber}" stroke-linecap="round"/>
      <circle data-belt="start" r="5"/>
      <rect data-belt="answer" x="380" y="288" width="620" height="97" rx="17" stroke-width="2"/>
      ${art('hiker',388,290,91)}
      <text x="494" y="319" font-size="16" font-weight="700" letter-spacing="1.6">EVIDENCE FOR THE ANSWER</text>
      <text x="494" y="357" font-size="27" font-weight="700" data-belt="verdict"></text>
      <g data-belt="slot" transform="translate(945 337)">
        <rect x="-36" y="-36" width="72" height="72" rx="12" fill="#fff" stroke="#869d9c" stroke-dasharray="4 4"/>
        <text text-anchor="middle" y="10" font-size="30" fill="#68817e">?</text>
      </g>
      <g data-belt="copy" pointer-events="none">
        <rect x="-36" y="-36" width="72" height="72" rx="12" fill="#fff9eb" stroke="${ink}" stroke-width="2"/>
        ${art('coffee',-23,-34,46)}
        <text x="0" y="27" font-size="16" font-weight="700" text-anchor="middle">#29</text>
      </g>
    </g>`;
  const parts = Object.fromEntries([...svg.querySelectorAll('[data-belt]')].map(n => [n.dataset.belt,n]));
  const nodes = [...svg.querySelectorAll('[data-msg]')].map(g=>({g,n:+g.dataset.msg,box:g.querySelector('rect')}));
  function link(g,n){
    g.onclick=()=>api.open(n);
    g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();api.open(n)}};
  }
  link(find('callout'),target);
  link(find('key'),target);
  nodes.forEach(({g,n})=>link(g,n));
  let lastMessage=-1;
  return function draw(t) {
    const point=api.point(t), now=Math.floor(point), from=now-15, old=from>target;
    const x=n=>right-width*(point-n+.5);
    const keyX=Math.max(55,x(target)),bubbleX=clamp(keyX,143,882);
    const progress=ease(clamp((t-.8)/.18,0,1)), arrived=progress>=1;
    const inkColor=old?amber:green;
    if(lastMessage!==now){
      parts.old.textContent='Messages 1–'+(from-1);
      parts.range.textContent='Messages '+from+'–'+now;
      parts.future.style.display=now===api.c.messages.length?'none':'';
      lastMessage=now;
    }
    for(const {g,n,box} of nodes){
      const tx=x(n),visible=n<=now&&tx>=95;
      if(!visible){if(g.style.display!=='none')g.style.display='none';continue}
      g.style.display='';
      move(g,tx,163);
      const past=n<from;
      if(g.dataset.zone!==(past?'past':'recent')){
        g.dataset.zone=past?'past':'recent';
        set(g,'tabindex','0');
        set(g,'aria-label','Read message '+n);
        set(box,'fill',past?'#f6dab0':'#b8dfd2');
        set(box,'stroke',past?'#d5a96b':'#79b5a6');
        set(g,'color',past?'#845025':'#155951');
      }
    }
    move(parts.key,keyX,163);move(parts.callout,bubbleX,112);
    set(parts.leader,'d','M'+bubbleX+' 147 L'+keyX+' 161');
    const pinned=x(target+1)<90;
    parts.dots.style.display=keyX<111&&!pinned?'none':'';
    set(parts.dots,'x',pinned?99:66);
    set(parts.dots,'font-size',pinned?19:27);
    const endX=old?945:687;
    const path='M'+keyX+' 231 C'+keyX+' 278 '+endX+' 249 '+endX+' 288';
    set(parts.start,'cx',keyX);set(parts.start,'cy',231);set(parts.start,'fill',inkColor);
    set(parts.guide,'d',path);set(parts.guide,'stroke',old?'#cca879':green);
    set(parts.guide,'stroke-dasharray',old?'7 9':'none');
    set(parts.travel,'d',path);set(parts.travel,'stroke-dasharray',progress+' 1');
    set(parts.travel,'opacity',progress>0?1:0);
    set(parts.answer,'fill',old&&!arrived?'#fff5e3':'#ebf7f3');
    set(parts.answer,'stroke',old&&!arrived?'#d19652':'#63ac9b');
    set(parts.verdict,'fill',old&&!arrived?amber:green);
    parts.verdict.textContent=!old?'Already in the window':arrived?'Retrieved from prior memory':progress?'Retrieving message 29…':'Outside the window';
    // A copy travels; the original remains pinned in the history.
    if(!old||arrived){move(parts.copy,945,337);set(parts.copy,'opacity',1)}
    else if(progress>0){
      const p=parts.travel.getPointAtLength(parts.travel.getTotalLength()*progress);
      move(parts.copy,p.x,p.y+49*progress**8);set(parts.copy,'opacity',1);
    }else set(parts.copy,'opacity',0);
  };
};
