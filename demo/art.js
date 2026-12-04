// Original inline illustrations. No IDs: a scene may contain several copies of one object.
window.storyArt = (() => {
  const ink='#173746', cream='#fff1ce', gold='#efbb65', amber='#dd812d',
        orange='#fa9035', rust='#b94e23', teal='#348684', pine='#17565d',
        mint='#9dc9b2', pale='#d8ead6', leather='#9c572f', sand='#f3b17b';
  const p=(d,f='none',w=0,s=ink)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const line=(d,w=2,s=ink)=>p(d,'none',w,s);
  const oval=(x,y,a,b,f,w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${ink}" stroke-width="${w}"/>`;
  const dot=(x,y,r,f)=>oval(x,y,r,r,f);
  const box=(x,y,a,b,r,f,w=0)=>`<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="${r}" fill="${f}" stroke="${ink}" stroke-width="${w}"/>`;
  const g=(transform,body)=>`<g transform="${transform}">${body}</g>`;
  const svg=body=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  const glint=(x,y,r)=>p(`M${x} ${y-r}l${r*.28} ${r*.72} ${r*.72} ${r*.28} ${-r*.72} ${r*.28} ${-r*.28} ${r*.72} ${-r*.28} ${-r*.72} ${-r*.72} ${-r*.28} ${r*.72} ${-r*.28}z`,amber);

  const hiker=svg(
    // Rolled mat, pack, and bottle behind the shoulders.
    g('rotate(-8 26 39)',box(7,32,40,21,9,teal,3)+oval(15,42,8,10,mint,2.5)+
      line('M16 47c-5 1-6-7-2-9 4-2 7 4 3 6',1.8,pine)+p('M27 32h6v21h-6z',ink))+
    p('M8 100l2-43q2-13 18-12l18 5 12 48-13 12H19q-11 0-11-10Z',pine,3)+
    p('M13 56l12-5-4 43-10 6z',teal)+line('M11 70l17-4M11 95l16-3',3)+
    box(5,71,10,21,3,gold,2)+box(7,67,6,5,1,ink)+
    // Face in profile, ear, sideburn and scarf.
    p('M41 28l40-4 1 14 6 10-6 3-1 9q-1 5-13 3l-1 10-24-10z',sand,3)+
    p('M46 36l34-6 1 7-15 2-3 15 8 8-5 3-18-4z','#cf7443')+
    p('M39 30l28 2-3 9-4 1-1 8-5-2 1 6-6 5-8-8-4-12z',ink)+
    p('M57 44q-8-6-7 3 1 5 7 5',sand,1.7)+line('M54 47l1 2M71 39l6-1M76 56l5-1',1.9)+dot(75,43,1.8,ink)+
    p('M40 49q8 10 18 9l12 7-9 15-25-18z',pine,2.5)+
    // Broad-brimmed felt hat with a gold sunlit plane.
    p('M33 25l8-15q3-5 11-3l8 2 9-2q5 0 8 5l5 12 15 4q5 2 0 5l-28 1-34-2-13-4q-3-2 1-3z',gold,3)+
    p('M44 12l10-3-6 11 24-9-6 9-29 5zm-8 14 36-3 18 8-25 1-32-3z',amber)+
    p('M35 22q25 3 44-3l3 6q-25 6-49 2z',ink)+line('M45 13l-3 5M59 12l6-2',2,cream)+
    // Orange shell, hood, straps and sleeve.
    p('M25 108l-1-27q0-11 8-17l-6-5 9-11q14 3 26 15l6 8 5-8 10 10-1 16 9-9 12 12-12 15-12 5H36z',orange,3.4)+
    p('M32 65l16 5-13 8-5 20 9-6-4 15-8-1-1-25zm30 10 9 10 2 9 8-5-7 11-8-2 10 12H53l5-12-3-4zm30 16 5 1-9 13-10 4z',rust)+
    line('M37 54l12 6M33 76l-3 11M73 75l4 4M85 95l4-5',2.7,gold)+
    p('M38 62q15-1 21 13l5 33-9 3-4-30q-2-12-18-12z',pine,2.5)+
    line('M43 67q10 2 12 12l2 10',2,mint)+
    line('M68 77l3 32M72 90l7-1M35 100l8-14M62 97l8-3M29 62l5 2',2.2)+
    box(53,86,10,8,1,gold,1.8)+line('M56 90h4',1.7)+
    // Trekking pole and glove.
    line('M105 63l-8 51',5)+line('M101 98l-2 13',1.3,mint)+
    p('M99 56q3-5 10-2l1 5-4 24-7-1z',leather,2.6)+line('M103 57l4 1',2,gold)+
    p('M88 81l4-8 6-4 5 2 6 2-1 11-7 7-5 1z',pine,2.6)+
    line('M100 77l7 2M100 82l6 2M94 77l4-4',1.8,mint)+
    p('M84 83l5-5 14 13-6 6z',ink,1.5)+line('M89 83l9 8',2,amber)
  );

  function boot(upper,shade){
    return p('M7 8L2 1l5-1 6 10',pine,2.6)+
      p('M8 9l28-4 5 17 11 10 15 3q13 2 13 15l-10 6H7L4 47l4-18z',upper,3)+
      p('M8 16l12-1-3 15 14 4 9 12 24-2 14 5-8 5H9L6 46z',shade)+
      p('M6 7l27-4q4-1 5 2l1 6-33 6-2-6q-1-3 2-4z',pine,2.5)+
      line('M8 10l25-4',2,mint)+
      p('M5 45l16-10 11 12 24-1 10-11q13 2 14 14l-8 6H5z',ink,2)+
      line('M11 43l9-5 7 7M62 44l5-6 6 3',1.6,teal)+
      p('M3 48q37 6 78-1l1 7-5 5-7 2-1-3-5 1-1 3h-8l-1-3-5 1-1 3H35l-3-5H22l-2 5h-8l-1-3-4 3H3z',ink,2)+
      line('M5 51q34 5 74-1',3,gold)+
      line('M11 27l1 4 10-2 13 12 19-2M16 19l7-1',1.7,cream)+
      [[29,15],[32,22],[37,29],[44,35]].map(([x,y])=>dot(x,y,3.4,ink)+line('M'+x+' '+y+'l9-3',2.2,cream)).join('')+
      line('M41 17l-5 4 8 3-4 4 13 2-6 4 8 7',1.7,cream);
  }
  const boots=svg(glint(17,24,7)+glint(24,12,3.6)+
    g('translate(40 9) rotate(11 30 32) scale(.95)',boot(gold,leather))+
    g('translate(4 43) rotate(-7 43 34) scale(1.1)',boot(orange,leather)));

  const film=svg(g('translate(3 7) scale(.95) rotate(-6 60 68)',
    box(12,42,96,65,5,pine,3.5)+p('M17 61h86v9L19 102z',teal)+
    box(12,41,96,17,2,ink,2.6)+
    [22,44,66,88].map(x=>p('M'+x+' 43h12l-10 13H'+(x-10)+'z',cream)).join('')+
    g('rotate(-19 17 44)',box(11,28,96,17,2,ink,3)+
      [20,42,64,86].map(x=>p('M'+x+' 30h12l10 13H'+(x+10)+'z',gold)).join(''))+
    p('M11 33h9l9 22v6H11z',amber,2.5)+dot(17,40,2.2,ink)+dot(18,54,2.2,ink)+
    // Smiling theater mask.
    p('M37 65q22 6 43 0l-3 16q-3 13-18 19-15-5-19-19z',gold,2.5)+
    p('M59 70l17-2-3 15q-5 9-14 13z',amber)+
    line('M45 78q3-6 8-2M64 76q5-4 8 1',2.7)+
    p('M47 82q12 6 23 0-10 20-23 0z',ink)+line('M52 85q7 2 13 0',1.8,cream)+
    line('M20 91h13M20 97h20M83 91h15M78 97h20',2,mint)
  )+glint(102,18,7)+glint(112,29,3));

  const coffee=svg(
    oval(57,95,51,16,pine,3)+oval(57,91,51,15,mint,2.7)+oval(56,91,38,10,teal)+
    line('M16 93q7 7 26 9M81 100l11-4',2.2,cream)+
    p('M83 54q30-11 30 7 1 20-29 24l1-9q18-4 19-13 0-7-17 0z',gold,3)+
    p('M15 53q0 30 22 41 15 7 32 0 20-9 22-41z',orange,3.2)+
    p('M20 64q24 16 51 7l-7 14 17-6q-11 22-39 15L29 85z',rust)+
    line('M22 66q3 14 13 19M27 67l3 6',3,gold)+
    oval(53,54,38,13,cream,3)+oval(53,56,31,8.4,leather)+
    p('M54 62q-4-3-14-6-11-5 1-5 8 0 12 4 4-5 11-4 10 1 2 5z',cream)+
    line('M43 39C31 25 53 24 41 10M56 39c-7-10 10-15 4-24',3.6,teal)+
    g('rotate(7 86 20)',line('M78 30V11l21-6v20',3.7)+p('M78 11l21-6v7l-21 6z',ink)+
      oval(73.5,31.5,6.6,4.7,ink)+oval(94.5,26,6.6,4.7,ink))+
    line('M17 33V18q9 3 9 9',3,pine)+oval(13,34,5.7,4.4,pine)+glint(106,40,4.7));

  const memory=svg(
    p('M10 40V22q0-3 4-3h27l10 9h43q5 0 5 5v19z',amber,3)+
    g('rotate(-8 47 37)',box(18,15,67,49,3,cream,2.6)+
      dot(32,28,5,amber)+p('M24 48l15-15 9 8 12-16 18 23z',teal)+p('M54 33l6-8 6 9-6-3z',pale))+
    g('rotate(7 71 39)',box(41,22,63,48,3,pale,2.6)+line('M52 32h30M52 39h43M52 46h32',2.7,teal))+
    p('M10 47l13-9h29l9 8h47v35H10z',gold,3)+
    p('M6 48l83 8 24-13-4 47-22 17-77-9z',teal,3.2)+
    p('M89 56l24-13-4 47-22 17z',pine,2.6)+
    p('M10 53l73 7-67 17-4 16z','#57a196')+
    line('M12 51l73 7-1 42',2.5,mint)+line('M96 63l10-6M96 69l10-6',2,teal)+
    g('rotate(6 48 78)',box(27,61,42,20,2,gold,2.4)+box(32,65,32,12,1,cream,1.5)+
      dot(29.5,71,1,ink)+dot(66.5,71,1,ink)+line('M37 71h22',2,pine)+
      p('M35 87v5h26v-5z',amber,2.2))+glint(103,10,6));

  const show=svg(
    line('M32 9l22 21L81 7',3)+dot(32,9,3.4,ink)+dot(81,7,3.4,ink)+
    p('M43 31q11-17 24 0z',teal,3)+
    p('M19 99l-4 12h9l7-12m58 0 7 12h8l-4-12z',ink,2)+
    box(5,29,109,74,10,amber,3.4)+box(8,32,103,64,8,gold)+
    box(11,35,76,61,10,ink)+
    p('M21 42q23-5 54 0 8 3 3 42-1 8-58 2-7-2-4-37 1-6 5-7',teal)+
    p('M19 50l2-5 36-2-39 29z',mint)+
    p('M41 51l23 13-23 14z',cream,2.7)+
    [48,69].map(y=>dot(99,y,9,ink)+dot(99,y,6.2,cream)+line('M96 '+(y+3)+'l6-6',2.8,pine)).join('')+
    line('M93 84h12M93 89h12M93 94h12',2.3,pine)+glint(98,17,5.5));
  return {hiker,boots,film,coffee,memory,show};
})();
