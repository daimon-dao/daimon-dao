// "The phoenix" cards (28 Dec 2026): seeded dots only, palette and text block of wishes.mjs.
//   node phoenix.mjs <daimon-logo.svg> <out dir>   (SVG; PNG with rsvg-convert, font Inter)
import fs from "node:fs";
const [LOGO, OUT] = process.argv.slice(2);
const NAVY="#0a1128",GOLD="#c9a227",CREAM="#f5e9c8",SEC="#8a94ad";
const logo=fs.readFileSync(LOGO,"utf8").replace(/<\?xml[^>]*\?>/,"").replace(/^\s*<svg[^>]*>/,"").replace(/<\/svg>\s*$/,"");
const f=n=>Number(n.toFixed(2)),lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const gauss=r=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());
const dot=(x,y,r,c,o=1)=>`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${o<1?` fill-opacity="${f(o)}"`:""}/>`;
const T=(x,y,s,{size,weight=700,fill=CREAM,anchor="start"})=>`<text x="${x}" y="${y}" font-family="Inter" font-weight="${weight}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${s}</text>`;
const coin=(x,y,d)=>`<svg x="${x+1}" y="${y+1}" width="${d-2}" height="${d-2}" viewBox="0 0 500 500">${logo}</svg><circle cx="${x+d/2}" cy="${y+d/2}" r="${d/2-1}" fill="none" stroke="${GOLD}" stroke-opacity="0.65" stroke-width="2"/>`;
function dust(w,h,seed,n){const r=rng(seed);let s="";for(let i=0;i<n;i++)s+=dot(r()*w,r()*h,.5+1.1*r(),CREAM,.08+.2*r());return s}
const bez=(p,t)=>{let q=p.map(a=>[...a]);while(q.length>1)q=q.slice(1).map((b,i)=>[lerp(q[i][0],b[0],t),lerp(q[i][1],b[1],t)]);return q[0]};

// Unit space: y up, the breast at (0,0). S = pixels per unit.
function phoenix(cx,cy,S){const r=rng(20261228);let s="";
  const P=(x,y,rad,c,o=1)=>{s+=dot(cx+x*S,cy-y*S,rad*S/420,c,o)};
  // one feather: a shaft of bright dots, two rows of barbs that thin out towards the edge
  const feather=(p,w,n,{c=GOLD,o=1,shaft=CREAM,fade=0}={})=>{
    const L=p.slice(1).reduce((a,b,i)=>a+Math.hypot(b[0]-p[i][0],b[1]-p[i][1]),0);
    for(let i=0;i<n;i++){const u=Math.pow(r(),.9),[x,y]=bez(p,u),[x2,y2]=bez(p,Math.min(1,u+.01)),[x1,y1]=bez(p,Math.max(0,u-.01));
      const l=Math.hypot(x2-x1,y2-y1)||1,nx=-(y2-y1)/l,ny=(x2-x1)/l,W=w*Math.pow(Math.sin(Math.PI*Math.min(1,.06+.94*u)),.6)*(u>.9?1-(u-.9)*4:1);
      const e=r()*2-1,edge=Math.abs(e);if(fade&&r()<fade*u*u)continue;
      P(x+nx*e*W,y+ny*e*W,lerp(1.25,.75,r()),c,o*(edge>.86?.95:lerp(.62,.28,edge)))}
    const m=Math.round(L*S/5);for(let i=0;i<=m;i++){const u=i/m;if(fade&&r()<fade*u*u)continue;const[x,y]=bez(p,u);P(x,y,lerp(1.5,.8,u),shaft,o*lerp(.95,.55,u))}};

  // embers and ash: the ground she leaves, and the breath of sparks that lifts her
  const G=-1.06;
  for(let i=0;i<2600;i++){const x=gauss(r)*.36,h=.12*Math.exp(-((x/.34)**2)),y=G+h*r()-.03*r()+gauss(r)*.004;P(x,y,.6+1.1*r(),r()<.14?GOLD:SEC,lerp(.75,.25,Math.min(1,Math.abs(x)/.9)))}
  for(let i=0;i<620;i++){const u=Math.pow(r(),1.5),y=G+.08+u*.75,x=gauss(r)*lerp(.2,.42,u)+.05*Math.sin(u*9);P(x,y,lerp(1.7,.7,u)*(.6+.6*r()),r()<.7?GOLD:SEC,lerp(.9,.25,u))}

  // tail: long plumes that come out of the ash
  const tail=[[-.52,-.66],[.55,-.68],[-.43,-.80],[.45,-.83],[-.31,-.92],[.33,-.94],[-.19,-1.0],[.20,-1.01],[-.07,-1.05],[.07,-1.04]];
  tail.forEach(([x,y])=>feather([[x*.06,-.20],[x*.22,y*.50],[x*.42,y*.80],[x,y]],.027,760,{fade:.35}));
  for(const k of [-1,1]){const lift=k<0?0:.03;
    const arm=[[.05*k,.10],[.20*k,.30],[.36*k,.22],[.50*k,.50+lift]];
    const row=(N,t0,t1,len,wd,n,ang0,ang1,opt)=>{for(let i=0;i<N;i++){const q=i/(N-1),t=lerp(t0,t1,q),[x,y]=bez(arm,t),a=lerp(ang0,ang1,Math.pow(q,1.15))*Math.PI/180,L=len(q),d=[Math.cos(a)*k,Math.sin(a)],nn=[-d[1]*k,d[0]*k];const bend=.16*L*(k);
      feather([[x,y],[x+d[0]*L*.45+nn[0]*bend*k,y+d[1]*L*.45+nn[1]*bend*k],[x+d[0]*L,y+d[1]*L]],wd,n,opt)}};
    row(17,.10,1,q=>lerp(.30,.74,Math.pow(q,.8))*(q>.9?.96:1),.033,640,-68,80,{});      // flight feathers
    row(14,.08,.98,q=>lerp(.17,.36,q),.028,330,-60,84,{o:.95});                          // coverts
    row(12,.06,.96,q=>lerp(.09,.17,q),.022,130,-50,88,{c:CREAM,o:.8});                   // lesser coverts
    for(let i=0;i<420;i++){const t=r(),[x,y]=bez(arm,t);P(x+gauss(r)*.011,y+gauss(r)*.011,1.2,CREAM,.85)}
  }
  // body, neck and head, one tapering line, turned to look to the right
  const spine=[[0,-.30],[-.02,-.08],[-.09,.14],[.20,.27],[-.19,.42],[.045,.535]],wd=u=>u<.38?lerp(.03,.098,Math.sin(u/.38*Math.PI/2)):lerp(.098,.026,Math.pow(Math.min(1,(u-.38)/.40),.8));
  for(let i=0;i<4200;i++){const u=r(),[x,y]=bez(spine,u),[a,b]=bez(spine,Math.min(1,u+.01)),l=Math.hypot(a-x,b-y)||1,e=r()*2-1,W=wd(u);const lit=Math.abs(e+.25)<.4;
    P(x-(b-y)/l*e*W,y+(a-x)/l*e*W,lerp(.8,1.35,r()),lit&&r()<.6?CREAM:GOLD,Math.abs(e)>.88?1:lit?.85:.6)}
  const H=[.045,.535];
  for(let i=0;i<520;i++){const a=2*Math.PI*r(),q=Math.sqrt(r());P(H[0]+.047*q*Math.cos(a),H[1]+.038*q*Math.sin(a),1.15,r()<.5?CREAM:GOLD,q>.85?1:.75)}
  for(let i=0;i<260;i++){const u=r(),e=r()*2-1,x=H[0]+.036+.062*u,y=H[1]+.004-.040*u*u*u+e*.021*(1-.85*u);P(x,y,.95,CREAM,.95)}
  s+=dot(cx+(H[0]+.017)*S,cy-(H[1]+.010)*S,3.4*S/420,NAVY);
  [[-.19,.66],[-.14,.72],[-.07,.75]].forEach(([x,y])=>{feather([[H[0]-.01,H[1]+.03],[H[0]-.04,H[1]+.13],[x,y]],.007,70);for(let i=0;i<40;i++){const a=2*Math.PI*r(),q=.015*Math.sqrt(r());P(x+q*Math.cos(a),y+q*Math.sin(a),1,GOLD,.95)}});
  // the egg of myrrh, held close: what she carries
  const E=[0,-.40],A=.088,B=.108;s+=`<ellipse cx="${f(cx+E[0]*S)}" cy="${f(cy-E[1]*S)}" rx="${f((A+.012)*S)}" ry="${f((B+.012)*S)}" fill="${NAVY}"/>`;
  const N=900,g=Math.PI*(3-Math.sqrt(5));for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,q=Math.sqrt(1-y*y),z=q*Math.sin(i*g);if(z<0)continue;P(E[0]+A*q*Math.cos(i*g)*(1-.12*y),E[1]+B*y,lerp(1.1,1.75,z),CREAM,lerp(1,.8,z))}
  for(const k of [-1,1])for(let j=-1;j<=1;j++){const p=[[.03*k,-.24],[(.07+.015*j)*k,-.29],[(.075+.026*j)*k,-.355]];for(let i=0;i<=16;i++){const[x,y]=bez(p,i/16);P(x,y,1.7,GOLD)}}
  return s}

const TXT={en:{x:["The new one","carries the old."],d:"From DMX to DMN"},it:{x:["La nuova porta","con sé la vecchia."],d:"Da DMX a DMN"}};
const wrap=(w,h,b)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${NAVY}"/>${b}</svg>`;
const tag=(x,y)=>T(x,y,"daimon-dao",{size:26,weight:500,fill:SEC,anchor:"end"});
const X=t=>wrap(1600,900,dust(1600,900,7,130)+phoenix(500,484,345)+coin(70,70,96)+tag(1530,128)+T(930,430,t.x[0],{size:76})+T(930,520,t.x[1],{size:76})+T(930,596,t.d,{size:32,weight:600,fill:GOLD}));
const TG=t=>wrap(1200,1200,dust(1200,1200,9,130)+phoenix(600,515,372)+coin(60,60,96)+tag(1140,118)+T(600,1010,t.x.join(" "),{size:60,anchor:"middle"})+T(600,1078,t.d,{size:36,weight:600,fill:GOLD,anchor:"middle"}));
fs.writeFileSync(`${OUT}/phoenix_X_en.svg`,X(TXT.en));fs.writeFileSync(`${OUT}/phoenix_TG_en.svg`,TG(TXT.en));fs.writeFileSync(`${OUT}/phoenix_TG_it.svg`,TG(TXT.it));
