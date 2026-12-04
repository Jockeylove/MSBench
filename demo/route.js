/* One recorded MSR decision, scene 040 at message 41. Labels abbreviate the
   support report, not hidden reasoning. All motion is a function of progress. */
window.makeRoute = function makeRoute(svg, api) {
  const ink = '#15313b', teal = '#09645f', gold = '#98531b', faint = '#c6d5d5';
  const paths = {
    prior: 'M235 200 C302 200 249 102 328 102',
    recent: 'M235 200 C302 200 249 298 328 298',
    reject: 'M714 102 C792 102 749 200 817 200',
    pass: 'M714 298 C792 298 749 200 817 200'
  };
  const palette = {prior:gold, recent:teal, reject:gold, pass:teal};
  const art = (name,x,y,size) =>
    '<g data-art="'+name+'" transform="translate('+x+' '+y+') scale('+(size/120)+')">'+api.art[name]+'</g>';
  const track = name => `
    <path d="${paths[name]}" fill="none" stroke="${faint}" stroke-width="3" stroke-dasharray="5 8"/>
    <path data-part="${name}" d="${paths[name]}" fill="none" pathLength="1" stroke="${palette[name]}"
          stroke-width="4" stroke-linecap="round" stroke-dasharray="1 1"/>
    <circle data-part="${name}Dot" r="7" fill="${palette[name]}" stroke="white" stroke-width="2"/>`;
  const card = (isPrior) => {
    const id = isPrior ? 'old' : 'new', n = isPrior ? 21 : 36;
    const col = isPrior ? gold : teal;
    return `<g transform="translate(328 ${isPrior?26:222})">
      <g data-part="${id}Card" data-message="${n}" tabindex="0" role="button"
         aria-label="Read message ${n}: ${isPrior?'light comedies':'quiet hiking trails'}"
         style="cursor:pointer">
        <title>Read message ${n} in the conversation</title>
        <rect width="386" height="152" rx="17" fill="${isPrior?'#fff4dc':'#e0f2ec'}"
              stroke="${isPrior?'#d9aa61':'#65a89b'}" stroke-width="2"/>
        <text x="19" y="31" font-size="17" font-weight="700" fill="${col}" letter-spacing="1">${isPrior?'MEMORY PREVIEW':'VISIBLE WINDOW'}</text>
        <g data-part="${id}Wait" fill="${col}">
          <text x="19" y="82" font-size="26" font-family="Georgia,serif">${isPrior?'Earlier exchanges':'Last 16 messages'}</text>
          <text x="19" y="119" font-size="19">${isPrior?'10 preview items':'Messages 26–41'}</text>
          ${[0,1,2].map(j=>`<rect x="${286+j*8}" y="${52-j*6}" width="55" height="65" rx="6" fill="white" stroke="${col}" stroke-width="2"/>`).join('')}
          <path d="M314 59h31m-31 11h31m-31 11h20" stroke="${col}" stroke-width="3"/>
        </g>
        <g data-part="${id}Fact">
          <text x="367" y="31" text-anchor="end" fill="${col}" font-size="18" font-weight="700">#${n}</text>
          ${art(isPrior?'film':'boots',12,39,100)}
          <text x="122" y="77" font-size="27" font-family="Georgia,serif" font-weight="bold">${isPrior?'Light comedies':'Quiet hiking trails'}</text>
          <text x="122" y="105" font-size="18">${isPrior?'Top hit · earlier request':'Latest request'}</text>
          <g data-part="${id}Verdict" fill="${col}">
            <path d="${isPrior?'M124 121l12 12m0-12-12 12':'M123 127l5 5 10-12'}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            <text x="146" y="134" font-size="18" font-weight="700">${isPrior?'Wrong request':'Supports the answer'}</text>
          </g>
        </g>
      </g>
    </g>`;
  };
  svg.setAttribute('viewBox','0 0 1080 400');
  svg.innerHTML=`<g fill="${ink}" font-family="Segoe UI,Arial,sans-serif">
    ${Object.keys(paths).map(track).join('')}
    <g text-anchor="middle">
      <circle cx="132" cy="123" r="76" fill="#f7efe0"/>
      ${art('hiker',58,48,148)}
      <text data-part="start" x="132" y="235" fill="${teal}" font-size="17" font-weight="700" letter-spacing="1">QUESTION</text>
      <text data-part="requirement" x="132" y="235" fill="${teal}" font-size="17" font-weight="700" letter-spacing="1">ONE REQUIREMENT</text>
      <g font-family="Georgia,serif" font-size="25">
        <text x="132" y="272">Which preference</text>
        <text x="132" y="304">was withdrawn</text>
        <text x="132" y="336" font-weight="bold">most recently?</text>
      </g>
      <path data-part="underline" d="M49 347 Q130 342 215 347" pathLength="1" stroke-dasharray="1 1" stroke="#df8737" stroke-linecap="round" fill="none" stroke-width="4"/>
    </g>
    ${card(true)}${card(false)}
    <g data-part="stop" transform="translate(766 139)">
      <circle r="16" fill="#fff" stroke="#a57648" stroke-width="2"/>
      <path d="M-5-5l10 10m0-10-10 10" stroke="${gold}" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g text-anchor="middle">
      <rect data-part="output" x="817" y="62" width="238" height="276" rx="20" fill="#f7fafa" stroke="${faint}" stroke-width="2"/>
      <g data-part="waiting">
        <text x="936" y="115" font-size="17" font-weight="700" letter-spacing="1" fill="#526970">SOURCE CHOICE</text>
        <text x="936" y="225" font-size="97" font-family="Georgia,serif" fill="#87a4a4">?</text>
        <text x="936" y="282" font-size="20">Which source</text>
        <text x="936" y="308" font-size="20">has the evidence?</text>
      </g>
      <g data-part="choice">
        <text x="936" y="101" fill="${teal}" font-size="17" font-weight="700" letter-spacing="1">USE RECENT</text>
        <text x="936" y="128" fill="${teal}" font-size="19">Support: #36</text>
        <g data-part="routed">
          <text x="936" y="227" font-size="65" fill="${teal}">✓</text>
          <text x="936" y="277" font-size="20">No missing fact.</text>
          <text x="936" y="304" font-size="20">Keep the window.</text>
        </g>
        <g data-part="answer">
          ${art('boots',879,134,114)}
          <text x="936" y="273" font-family="Georgia,serif" font-size="22" font-weight="bold">Quiet hiking trails</text>
          <text x="936" y="310" fill="${teal}" font-size="20" font-weight="700">✓ Correct</text>
        </g>
      </g>
    </g>
    <g data-part="packet" pointer-events="none">
      <rect x="-29" y="-17" width="58" height="34" rx="10" fill="${teal}" stroke="white" stroke-width="2"/>
      <text text-anchor="middle" y="6" font-size="18" font-weight="700" fill="white">#36</text>
    </g>
  </g>`;
  svg.querySelectorAll('[data-art] > svg').forEach(node=>{
    node.setAttribute('width','120');node.setAttribute('height','120');
  });
  svg.querySelectorAll('[data-message]').forEach(node=>{
    const open=()=>api.open(Number(node.dataset.message));
    node.onclick=open;
    node.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();open()}
    };
  });
  const el=Object.fromEntries([...svg.querySelectorAll('[data-part]')].map(n=>[n.dataset.part,n]));
  const lengths=Object.fromEntries(Object.keys(paths).map(k=>[k,el[k].getTotalLength()]));
  const fade=(k,a)=>el[k].setAttribute('opacity',a);
  const move=(k,x,y)=>el[k].setAttribute('transform','translate('+x+' '+y+')');
  function flow(k,f,alpha=1){
    const pos=el[k].getPointAtLength(f*lengths[k]);
    el[k].setAttribute('stroke-dashoffset',1-f);
    fade(k,f>0?alpha:0);
    move(k+'Dot',pos.x,pos.y);
    fade(k+'Dot',f>0&&f<1?alpha:0);
    return pos;
  }
  function draw(t){
    const ease=(a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)};
    const atom=ease(.04,.19),check=ease(.44,.59),discard=ease(.6,.77);
    const select=ease(.72,.8),answer=ease(.84,.96);
    fade('start',1-atom);fade('requirement',atom);
    el.underline.setAttribute('stroke-dashoffset',1-atom);
    flow('prior',ease(.19,.32),1-.7*discard);
    flow('recent',ease(.19,.32));
    for(const k of ['old','new']){
      const shown=ease(.3,.4);
      fade(k+'Wait',1-ease(.28,.33));fade(k+'Fact',shown);
      move(k+'Fact',0,(1-shown)*10);
      fade(k+'Verdict',check);
    }
    fade('oldCard',1-.26*discard);
    flow('reject',.43*ease(.45,.55),.65);
    fade('stop',check);
    const pos=flow('pass',ease(.59,.78));
    move('packet',pos.x,pos.y);
    fade('packet',ease(.59,.64)*(1-ease(.75,.8)));
    el.output.setAttribute('fill',select>.5?'#e5f4ed':'#f7fafa');
    el.output.setAttribute('stroke',select>.5?teal:faint);
    fade('waiting',1-select);fade('choice',select);
    fade('routed',1-ease(.81,.86));fade('answer',answer);
    move('answer',0,12*(1-answer));
  }
  draw(0);
  return draw;
};
