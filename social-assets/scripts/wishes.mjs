// Season's cards (25 Dec 2026, 31 Dec 2026): seeded dots only, palette and text block of g1_er.mjs.
//   node wishes.mjs <daimon-logo.svg> <out dir>   (SVG; PNG with rsvg-convert, font Inter)
import fs from "node:fs";
const [LOGO, OUT] = process.argv.slice(2);
const NAVY="#0a1128",GOLD="#c9a227",CREAM="#f5e9c8",SEC="#8a94ad";
const logo=fs.readFileSync(LOGO,"utf8").replace(/<\?xml[^>]*\?>/,"").replace(/^\s*<svg[^>]*>/,"").replace(/<\/svg>\s*$/,"");
const f=(n)=>Number(n.toFixed(2)),lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const gauss=(r)=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());
const dot=(x,y,r,c,o=1)=>`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"${o<1?` fill-opacity="${f(o)}"`:""}/>`;
const T=(x,y,s,{size,weight=700,fill=CREAM,anchor="start",sp=0})=>`<text x="${x}" y="${y}" font-family="Inter" font-weight="${weight}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${sp?` letter-spacing="${sp}"`:""}>${s}</text>`;
const coin=(x,y,d)=>`<svg x="${x+1}" y="${y+1}" width="${d-2}" height="${d-2}" viewBox="0 0 500 500">${logo}</svg><circle cx="${x+d/2}" cy="${y+d/2}" r="${d/2-1}" fill="none" stroke="${GOLD}" stroke-opacity="0.65" stroke-width="2"/>`;
function dust(w,h,seed,n){const r=rng(seed);let s="";for(let i=0;i<n;i++)s+=dot(r()*w,r()*h,.5+1.1*r(),CREAM,.08+.2*r());return s}

// Peace: the world as one sphere of equal dots, no countries; one string of equal gold lights runs around all of it.
function world(cx,cy,R){const r=rng(20261225),A=-18*Math.PI/180,B=16*Math.PI/180;let back="",front="";
  const p=(x,y,z)=>{const y1=y*Math.cos(B)-z*Math.sin(B),z1=y*Math.sin(B)+z*Math.cos(B);return[x*Math.cos(A)-y1*Math.sin(A),x*Math.sin(A)+y1*Math.cos(A),z1]};
  const N=3400,G=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,q=Math.sqrt(1-y*y),t=i*G;const[a,b,z]=p(q*Math.cos(t),y,q*Math.sin(t));
    if(z<0){if(r()<.22)back+=dot(cx+a*R,cy+b*R,.8,CREAM,.14)}else front+=dot(cx+a*R,cy+b*R,lerp(.8,1.7,z),CREAM,lerp(.8,.48,z)*(.75+.5*r()))}
  const turns=5.5,M=6000,step=R*.115;let last=null,acc=step;
  for(let i=0;i<=M;i++){const u=i/M,la=lerp(-1.36,1.36,u),t=u*turns*2*Math.PI+.6;const v=[Math.cos(la)*Math.cos(t),Math.sin(la),Math.cos(la)*Math.sin(t)];
    if(last)acc+=R*Math.hypot(v[0]-last[0],v[1]-last[1],v[2]-last[2]);last=v;const[a,b,z]=p(...v),x=cx+a*R*1.012,y=cy+b*R*1.012;
    if(i%5===0&&z>0)front+=dot(x+gauss(r)*.5,y+gauss(r)*.5,1,GOLD);
    if(acc>=step){acc-=step;if(z<-.05)back+=dot(x,y,2,GOLD,.35);else{const k=lerp(.72,1,Math.max(0,z));front+=dot(x,y,15*k,GOLD,.1)+dot(x,y,9.5*k,GOLD,.2)+dot(x,y,5.2*k,GOLD)}}}
  return back+front}

// New year: a first light behind one horizon, shared.
function dawn(cx,cy,W,k=1){const r=rng(20261231);let s="";const RH=1150*k,hy=(x)=>cy+RH-Math.sqrt(RH*RH-(x-cx)**2);
  const S=118*k,sy=cy+14*k; // sun centre
  for(let ring=0;ring<=14;ring++){const rr=S*ring/14,n=Math.max(1,Math.round(2*Math.PI*rr/(6.4*k)));for(let i=0;i<n;i++){const a=2*Math.PI*(i+(ring%2)/2)/n,x=cx+rr*Math.cos(a),y=sy+rr*Math.sin(a);if(y<hy(x)-3)s+=dot(x,y,2.3*k,GOLD)}}
  // light spreads in circles, never in rays (a rayed sun is a national and military emblem for many)
  for(let c=1;c<=11;c++){const rr=S+(12*c+1.55*c*c)*k,t=c/11,n=Math.round(2*Math.PI*rr/(lerp(8,19,t)*k)),o=r();for(let i=0;i<n;i++){const a=2*Math.PI*(i+o)/n,x=cx+rr*Math.cos(a)+gauss(r)*.7,y=sy+rr*Math.sin(a)+gauss(r)*.7;if(y<hy(x)-5){const g=r()>t*1.25-.2;s+=dot(x,y,lerp(2.3,1,t)*k,g?GOLD:CREAM,g?1:lerp(.8,.3,t))}}}
  const half=W/2;
  for(let i=0;i<1500;i++){const x=cx+(r()*2-1)*half,e=1-((x-cx)/half)**2;if(r()>e**.8)continue;s+=dot(x,hy(x)+gauss(r)*1.3,.8+1.2*e*r(),CREAM,lerp(.4,.95,e))}
  for(let l=1;l<=9;l++){const n=Math.round(430*(1-l*.075));for(let i=0;i<n;i++){const x=cx+(r()*2-1)*half*(1-l*.035),e=1-((x-cx)/half)**2;if(r()>e)continue;const y=hy(x)+l*l*1.25*k+l*7*k+4*Math.sin(x/(60+9*l)+l*1.7)+gauss(r)*1.1;
      const glint=Math.abs(x-cx)<(26+l*11)*k&&r()<.62;s+=dot(x,y,glint?1.7*k:lerp(1.5,.7,l/9)*(.6+.6*r()),glint?GOLD:SEC,glint?1:lerp(.9,.35,l/9))}}
  return s}

const TXT={peace:{en:{x:["There’s room","for everyone."],tg:["There’s room","for everyone."],d:"Happy holidays, and a world of peace"},it:{tg:["Qui c’è posto","per tutti."],d:"Buone feste, e un mondo di pace"}},
 newyear:{en:{x:["May it be","a kind year."],tg:["May it be a kind year."],d:"Whenever yours begins"},it:{tg:["Che sia un anno gentile."],d:"In qualunque giorno cominci"}}};
function block(x,cy,t,lines,size,anchor,ds){const asc=Math.round(size*.78),p=size+14,h=asc+p*(lines.length-1)+82,y0=Math.round(cy-h/2+asc);
  return lines.map((l,i)=>T(x,y0+i*p,l,{size,anchor})).join("")+T(x,y0+(lines.length-1)*p+82,t.d,{size:ds,weight:600,fill:GOLD,anchor})}
const wrap=(w,h,b)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${NAVY}"/>${b}</svg>`;
fs.mkdirSync(OUT,{recursive:true});
for(const[c,langs]of Object.entries(TXT))for(const[l,t]of Object.entries(langs)){
  const tag=(x,y)=>T(x,y,"daimon-dao",{size:26,weight:500,fill:SEC,anchor:"end"});
  if(t.x)fs.writeFileSync(`${OUT}/${c}_X_${l}.svg`,wrap(1600,900,dust(1600,900,7,130)+(c==="peace"?world(430,480,285):dawn(425,560,720,0.86))+coin(70,70,96)+tag(1530,128)+block(860,460,t,t.x,c==="peace"?84:88,"start",34)));
  fs.writeFileSync(`${OUT}/${c}_TG_${l}.svg`,wrap(1200,1200,dust(1200,1200,9,130)+(c==="peace"?world(600,480,265):dawn(600,570,1000,1.05))+coin(60,60,96)+tag(1140,118)+block(600,980,t,t.tg,t.tg.length>1?86:76,"middle",42)));
}
