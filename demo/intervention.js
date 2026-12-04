// Two actual recordings. Paths show supplied inputs, not attention weights.
window.makeIntervention=function(svg,api){
 const watch=api.watch, ink='#15313b',teal='#09645f',gold='#b0661a',red='#b3422c';
 const n=watch?19:21,rank=api.r.full_rag.retrieved.indexOf(n)+1;
 const art=(key,x,y,size)=>'<g transform="translate('+x+' '+y+') scale('+size/120+')" pointer-events="none">'+api.art[key].replace(/<svg\b[^>]*>/,'<g>').replace(/<\/svg>\s*$/,'</g>')+'</g>';
 const txt=(x,y,s,size=21,color=ink,bold=600,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+bold+'" fill="'+color+'" text-anchor="'+anchor+'">'+s+'</text>';
 const path=(id,d,col,w=4)=>'<path id="'+id+'" d="'+d+'" fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-linecap="round"/>';
 const old='M330 294 C425 294 392 202 472 202',out='M615 202 C688 202 656 294 744 294';
 const verdict=ok=>ok?'<path d="M0 10l9 9L26 0" stroke="'+teal+'" stroke-width="5" fill="none"/>':'<path d="M2 0l20 20M22 0L2 20" stroke="'+red+'" stroke-width="5"/>';
 const result=(y,ok,heading,lines,key)=>'<g transform="translate(744 '+y+')"><rect width="316" height="138" rx="16" fill="'+(ok?'#e2f2eb':'#fff0ed')+'" stroke="'+(ok?'#96c9b9':'#edb5a9')+'"/>'+txt(20,32,heading,17,ok?teal:red,700)+'<g transform="translate(267 20)">'+verdict(ok)+'</g>'+lines.map((l,i)=>txt(20,78+i*30,l,25)).join('')+(key?art(key,222,49,78):'')+'</g>';
 svg.innerHTML='<defs><pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#d6e2e0"/></pattern></defs>'+
 '<rect width="1080" height="400" fill="url(#dots)"/>'+
 path('visibleFlow','M330 101 C418 101 395 178 472 178',teal)+
 path('baseFlow','M615 178 C686 178 660 101 744 101',teal)+
 '<g stroke-dasharray="7 10">'+path('oldTrack',old,'#c2ceca',3)+path('newTrack',out,'#c2ceca',3)+'</g>'+
 path('oldFlow',old,'#d18a38',5)+path('answerFlow',out,watch?teal:red,5)+
 '<g data-message="36" role="button" tabindex="0" aria-label="Read visible message 36"><rect x="20" y="32" width="310" height="138" rx="16" fill="#dcf1ea" stroke="#98cabb"/>'+
 art('boots',29,59,94)+txt(129,69,'VISIBLE  ·  #36',17,teal,700)+txt(129,106,'Quiet trails',26)+txt(129,136,'Latest withdrawal',19,teal,500)+'</g>'+
 '<g id="oldCard" data-message="'+n+'" role="button" tabindex="0" aria-label="Read prior message '+n+'"><rect x="20" y="225" width="310" height="138" rx="16" fill="#fff0d4" stroke="#d5a35f"/>'+
 art(watch?'show':'film',30,249,93)+txt(129,262,'PRIOR  ·  #'+n,17,gold,700)+txt(129,300,watch?'Watchlist':'Light comedies',24)+txt(129,331,watch?'Five titles':'Earlier withdrawal',19,gold,500)+'</g>'+
 '<g id="ranking"><rect x="208" y="208" width="109" height="32" rx="16" fill="#a75a12"/>'+txt(263,230,'Rank '+rank,18,'white',700,'middle')+'</g>'+
 '<circle id="ring" cx="544" cy="188" r="83" fill="#fff" stroke="#9cc8bf" stroke-width="3"/>'+art('hiker',477,119,134)+
 txt(544,306,'GPT-5-mini',26,ink,700,'middle')+'<text id="inputCount" x="544" y="336" text-anchor="middle" font-size="19" fill="#4a6067"></text>'+
 result(32,api.r.no_memory.correct,'WINDOW ONLY',watch?['No titles','available']:['Quiet hiking','trails'],watch?'':'boots')+
 '<g id="waiting"><rect x="744" y="225" width="316" height="138" rx="16" fill="#f6f8f8" stroke="#acc0bd" stroke-dasharray="7 6"/>'+txt(902,282,'With prior memory',23,ink,600,'middle')+'<text id="pending" x="902" y="318" text-anchor="middle" font-size="19" fill="#546970">Switch memory on</text></g>'+
 '<g id="newAnswer">'+result(225,api.r.full_rag.correct,'WINDOW + HISTORY',watch?['All five titles','recovered']:['Light','comedies'],watch?'show':'film')+'</g>'+
 '<g id="travel"><circle r="31" fill="#fff5dd" stroke="#cd8233" stroke-width="2"/>'+art(watch?'show':'film',-26,-26,52)+'</g><circle id="pulse" r="10" fill="'+(watch?teal:red)+'"/>';
 const el=id=>svg.querySelector('#'+id),lengths=['oldFlow','answerFlow'].map(id=>el(id).getTotalLength());
 svg.querySelectorAll('[data-message]').forEach(g=>{g.onclick=()=>api.open(+g.dataset.message);g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick()}}});
 function flow(id,marker,l,v){
  const p=el(id),m=el(marker),pt=p.getPointAtLength(l*v);
  p.style.strokeDasharray=(l*v)+' '+(l+1);p.style.opacity=v?1:0;
  m.setAttribute('transform','translate('+pt.x+' '+pt.y+')');m.style.opacity=v>0&&v<1?1:0;
 }
 const f=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
 return t=>{
  const enter=f(t,.12,.28),send=f(t,.28,.56),reply=f(t,.61,.81),show=f(t,.81,.9);
  el('oldCard').style.opacity=.51+.49*enter;el('ranking').style.opacity=enter;
  flow('oldFlow','travel',lengths[0],send);flow('answerFlow','pulse',lengths[1],reply);
  el('ring').setAttribute('stroke',send===1?'#d08c3e':'#9cc8bf');
  el('ring').setAttribute('r',83+6*Math.sin(Math.PI*f(t,.54,.67)));
  el('inputCount').textContent=send===1?'16 visible + 20 retrieved':'16 visible messages';
  el('pending').textContent=t<.12?'Switch memory on':send<1?'Adding earlier messages…':'Replaying the answer…';
  el('waiting').style.opacity=1-show;el('newAnswer').style.opacity=show;
  el('newAnswer').setAttribute('transform','translate(0 '+(14*(1-show))+')');
 };
};
