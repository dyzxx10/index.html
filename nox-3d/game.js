// NOX   ·   월식의 성채, 공책판
// The simulation runs in the same 640 × 390 space. Only pencil marks move
// at flipbook speed. Heroes, collisions and the timing cursor use real time.
(async function(){
'use strict';
const {sin,cos,abs,min,max,atan2,PI}=Math,TAU=2*PI;
const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v)),mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>clamp(t)**2*(3-2*clamp(t)),ang=t=>atan2(sin(t),cos(t));
const $=id=>document.getElementById(id),world=$('world'),hud=$('hud'),pen=hud.getContext('2d');
const paper=world.getContext('2d',{alpha:false});
const touch=matchMedia('(pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const test=new URLSearchParams(location.search).get('noxQA')==='deterministic';
let c=paper,W,H,dpr,quality=touch?.86:1,time=0,age=0,frame=0,state='home',phase2=false;
let hurt=0,quake=0,walk=0,stepBeat=0;
const sheet=document.createElement('canvas');
const INK='#252639',BLUE='#314580',RED='#bb3536',FAINT='#727284',TEAL='#008974';
const PAGE='#fffbea',YELLOW='#f8cb54',LIGHT='#d2deed',PINK='#f7b5a2';
const font=size=>'700 '+size+'px Gaegu,"Malgun Gothic",sans-serif';
const V=()=>({
 x:0,z:0,set(x,_,z){this.x=x;this.z=z;return this},
 copy(p){return this.set(p.x,0,p.z)},
 lerp(p,k){this.x=mix(this.x,p.x,k);this.z=mix(this.z,p.z,k);return this},
 lengthSq(){return this.x*this.x+this.z*this.z},
 length(){return Math.hypot(this.x,this.z)},
 multiplyScalar(k){this.x*=k;this.z*=k;return this},
 normalize(){return this.multiplyScalar(1/(this.length()||1))},
 clampLength(lo,hi){const n=this.length();return n?this.multiplyScalar(clamp(n,lo,hi)/n):this}
});
const ground=(x,y)=>V().set((x-320)*.035,0,(y-276)*.035+2.4);
const P={pos:V(),move:0,hit:0,yaw:PI,hp:100},B={move:0,hit:0,hp:380};
const battle=createNoxPatterns(hud,$('execution'),capture,()=>{
 P.hit=.42;hurt=.75;quake=max(.85,quake);
});
let arenaView={x:0,y:0,scale:1};
function capture(p){
 const {x,y,scale}=arenaView;
 return {x:(x+scale*p.x)/W,y:(y+scale*p.y)/H,unit:scale/W};
}
// The coarse timing of the old scarf and harpoon rebound, sampled in Blender.
const springBack=[0,500,1000,927,738,480,199,-59,-247,-320,-303,-255,-182,-90,11,95,130,127,117,99,70,31,-9,-40,-53,-43,-19,4,14,12,7,2,0];
function ring(t){
 const f=clamp(t)*32,i=min(31,Math.floor(f));
 return reduced?0:mix(springBack[i],springBack[i+1],f-i)*.001;
}
// A pen skips and overshoots. Seed each stroke in local coordinates so
// moving a character never causes the rest of the page to be redrawn.
const jitter=n=>{const t=sin(n*18.714+2.38)*9344.924;return (t-Math.floor(t))*2-1};
function place(x,y,k,angle,draw){
 c.save();c.translate(x,y);c.scale(k,k);c.rotate(angle);draw();c.restore();
}
function trace(points,ink=INK,width=2,fill=null,wobble=1){
 const n=points.length;
 c.beginPath();c.moveTo(points[0],points[1]);
 let x=points[0],y=points[1];
 for(let i=2;i<n;i+=2){
   const X=points[i],Y=points[i+1],dx=X-x,dy=Y-y;
   const steps=1+Math.floor((abs(dx)+abs(dy))/26);
   for(let j=1;j<steps;j++){
     const v=(j+x*.053+y*.17+i*11+frame*15.2);
     c.lineTo(x+dx*j/steps+jitter(v)*wobble,y+dy*j/steps+jitter(v+43)*wobble);
   }
   c.lineTo(X,Y);x=X;y=Y;
 }
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(ink){c.lineJoin=c.lineCap='round';c.lineWidth=width;c.strokeStyle=ink;c.stroke()}
}
function dash(x,y,u,v,col=INK,w=2){trace([x,y,u,v],col,w)}
function box(x,y,w,h,fill=PAGE,col=INK,l=2){
 trace([x,y+1,x+w*.53,y-1,x+w,y+1,x+w-1,y+h,x+w*.24,y+h+1,x+1,y+h],col,l,fill,1.15);
}
function oval(x,y,rx,ry,ink=INK,w=2,fill=null,angle=0){
 const p=[],a=cos(angle),b=sin(angle),n=rx+ry>40?26:15;
 for(let i=0;i<=n;i++){
   const theta=i*TAU/n,r=1+.043*jitter(i%n+rx*3+frame*7);
   const u=r*rx*cos(theta),v=ry*r*sin(theta);
   p.push(x+u*a-v*b,y+u*b+v*a);
 }
 trace(p,ink,w,fill,.6);
}
// Loose diagonal shading, ink intentionally stops short of the outline.
function hatch(x,y,w,h,color=INK,gap=6,swipe=1){
 c.beginPath();
 for(let i=0;i<w;i+=gap){
   const top=y+jitter(i+x)*2;
   c.moveTo(x+i+3,top);c.lineTo(x+i-2+jitter(i+y)*2,top+h+jitter(i+1)*2);
 }
 c.strokeStyle=color;c.lineWidth=swipe;c.lineCap='round';c.stroke();
}
function scribble(x,y,rx,ry,color=INK){
 for(let i=0;i<4;i++)oval(x+jitter(i)*3,y+jitter(13+i),rx*(1-.12*i),ry*(.55+.4*i/3),color,1.3,null,.06*jitter(i+9));
}
function note(t,x,y,size,color=INK,align='center',tilt=0,limit=W){
 c.save();c.translate(x,y);c.rotate(tilt);c.fillStyle=color;
 c.textBaseline='middle';c.textAlign=align;c.font=font(size);
 c.fillText(t,0,0,limit);c.restore();
}
function rays(x,y,r,ink=RED,n=7,heading=0,span=TAU){
 for(let i=0;i<n;i++){
   const a=heading+span*(i/n-.5),d=r*(1.18+.49*jitter(i+14));
   dash(x+cos(a)*r*.62,y+sin(a)*r*.62,x+cos(a)*d,y+sin(a)*d,ink,1.2+(i%3)*.6);
 }
}
function star(x,y,r,angle=0,col=INK,fill=YELLOW){
 const p=[];
 for(let i=0;i<10;i++){
   const a=angle+i*PI/5-PI/2,d=r*(i%2?.47:1)*(1+.08*jitter(i));
   p.push(x+cos(a)*d,y+sin(a)*d);
 }
 trace(p,col,min(2.6,max(.8,r*.12)),fill);
}
function arrow(x,y,u,v,col=BLUE){
 const a=atan2(v-y,u-x);
 trace([x,y,x*.47+u*.53,(v+y)*.5-7,u,v],col,2);
 for(let k of [-.52,.52])dash(u,v,u-12*cos(a+k),v-12*sin(a+k),col,2);
}
function resize(){
 W=innerWidth;H=innerHeight;dpr=min(2,devicePixelRatio);
 for(const surface of [world,hud,sheet]){
   const scale=surface===hud?dpr:quality>.7?min(dpr,quality*2):min(dpr*.8,1.1);
   surface.width=max(1,Math.round(W*scale));surface.height=max(1,Math.round(H*scale));
   surface.getContext('2d').setTransform(surface.width/W,0,0,surface.height/H,0,0);
 }
 // One scanned-looking exercise book sheet, reused across frames.
 c=sheet.getContext('2d');
 c.fillStyle='#faf6e8';c.fillRect(0,0,W,H);
 const pitch=clamp(H/22,22,37);
 c.fillStyle='#759eb84a';
 for(let y=pitch*.5;y<H;y+=pitch)c.fillRect(0,y,W,.9);
 for(const x of [W*.06,W*.06+3]){c.fillStyle='#ce67684e';c.fillRect(x,0,.93,H)}
 for(let i=0;i<min(63000,W*H/14);i++){
   c.fillStyle=i%2?'#6743150d':'#fffffff0';
   c.fillRect((.5+.5*jitter(i))*W,(.5+.5*jitter(i+79))*H,.5+abs(jitter(i+6))*1.7,.65);
 }
 const margin=clamp(W*.021,7,18);
 for(let y=pitch;y<H;y+=pitch*2){
   oval(margin,y,margin*.38,margin*.41,'#bcb39b',1,'#64594e');
   dash(-2,y+1,margin,y-2,'#343037',max(2,margin*.29));dash(0,y,margin-2,y-3,'#d3cbbb',1.1);
 }
 c=paper;
}
function turret(x,y,mirror,red){
 c.save();c.translate(x,y);c.scale(mirror,1);c.rotate(-.062);
 const col='#787582';
 trace([-35,0,-32,-159,-40,-165,-41,-187,-23,-185,-22,-171,-9,-170,-9,-185,7,-186,7,-171,21,-171,20,-185,36,-188,38,-162,29,-157,36,-3],col,2.1,'#f8f4e6');
 trace([-32,-159,4,-155,29,-157,37,-164],col,1.2);
 hatch(-28,-153,12,145,'#a59e97',3);
 dash(-4,-186,-6,-235,col);
 trace([-6,-232,20,-230,34,-236,27,-222,36,-218,9,-211,-6,-214],col,1.6,red);
 trace([-4,-97,-4,-120,3,-125,9,-117,8,-98],col,1.1,col);
 for(const [u,v] of [[8,-46],[-19,-135],[12,-84],[-18,-68]])trace([u,v,u+14,v-1,u+13,v+6],col,1);
 c.restore();
}
function castle(x,y,k,home){
 place(x,y,k,0,()=>{
   const col='#94909a';
   for(let side of [-1,1]){
     c.save();c.scale(side,1);
     trace([84,-96,118,-93,118,-108,135,-108,135,-93,158,-94,158,-107,178,-108,178,-93,197,-94,200,-112,220,-111,226,-5,80,-10],col,1.75,'#faf6e8');
     for(let i=0;i<8;i++){
       const u=119+(i*37)%70,v=-16-(i*17)%68;
       trace([u,v,u+12,v-1,u+13,v+5],col,1);
     }
     trace([260,-11,318,-7,359,-8,418,-5],col,1.5);
     trace([119,-5,182,49,251,126,313,198],'#a3998a',1.5);
     for(let i=0;i<8;i++){
       const u=41+abs(jitter(i+1))*215,v=33+i*21;
       trace([u,v,u+22,v-2,u+29,v+2],'#a3998a',1.1);
     }
     c.restore();
   }
   const flag=phase2?RED:'#b0bad0';
   turret(-207,0,1,flag);turret(207,-3,-1,flag);
   if(home){
     oval(98,-237,36,37,INK,2.2,YELLOW);
     oval(109,-247,34,35,INK,2,'#faf6e8');
     for(const [u,v,r] of [[49,-247,7],[-159,-180,8],[181,-258,6],[-107,-212,5],[-69,-241,9]])star(u,v,r,u,BLUE,PAGE);
     for(let i=0;i<6;i++)dash(-41+i*9,-246+abs(i-2)*4,-27+i*6,-223+abs(i-2)*3,RED,2);
   }
 });
}
function torch(x,y,col){
 scribble(x,y+1,25,4,'#72685899');
 trace([x-3,y,x-5,y-47,x+6,y-48,x+3,y+1],INK,2,PAGE);
 trace([x-18,y-59,x+18,y-58,x+9,y-44,x-10,y-45],INK,2,'#b3b4b7');
 const t=reduced?0:sin(frame*2.8+x)*6;
 trace([x-13,y-59,x-17,y-78,x-9,y-73,x+t,y-98,x+4,y-79,x+12,y-85,x+14,y-66,x+10,y-59],col,2.1,YELLOW);
 trace([x-7,y-62,x+2,y-75,x+6,y-61],RED,1.1,RED);
}
function dais(x,y,k){
 place(x,y,k,0,()=>{
   scribble(2,25,173,10,'#57567588');
   trace([-139,26,-135,12,-121,9,-118,-3,-102,-4,-101,-18,94,-18,98,-3,113,-2,119,10,136,10,140,25],INK,2.6,'#eee8d8');
   dash(-135,12,135,10);dash(-119,-2,114,-2);
   hatch(-132,15,260,7,'#817c79',6,1.2);
   torch(-165,4,RED);torch(163,1,RED);
   // A lopsided throne drawn with the wrong end of a biro.
   trace([-61,-23,-64,-121,-82,-191,-43,-163,-37,-204,-12,-163,2,-220,21,-162,51,-197,43,-151,80,-182,62,-106,59,-21],INK,3.4,'#cccad0',2);
   trace([-52,-67,-53,-134,-30,-147,3,-161,39,-142,52,-137,47,-56],INK,2.8,'#8b8999');
   hatch(-49,-130,95,70,'#474755',5,1.5);
   trace([-56,-43,-61,-137,-79,-190],INK,1.3);
   for(let s of [-1,1]){
     box(s*61-10,-72,21,57,'#a6a6b1',INK,2.7);
     hatch(s*61-6,-62,14,42,'#565463',5,1.5);
     box(s*61-17,-79,33,10,PAGE,INK);
   }
   box(-45,-56,90,26,'#aaa8b7',INK,2.6);
   hatch(-40,-51,80,16,INK,6);
 });
}
function scarf(x,y,k){
 const w=reduced?0:sin(frame*1.2)*5,shove=ring((time-impactTime)/.48);
 const tip=w-14*shove;
 place(x,y,k,0,()=>{
   trace([0,0,33,-5,52,-24,91,-20+tip,118,-37+tip,114,-19+tip,129,-12+tip,95,0+tip,56,-5,39,7,4,10],INK,2.2,'#df5547',2);
   trace([22,4,51,-14,91,-10+tip,110,-19+tip],'#a72d34',4);
   trace([60,-18,96,-16+tip,107,-25+tip],'#ffeece',1.6);
   trace([6,3,40,8,70,1,94,12+w,81,13+w,82,21+w,69,13,39,20,0,12],INK,2,'#be3b3e');
   hatch(44,-9,53,9,'#8d252e',6,1.5);
 });
}
function helm(x,y,angle){
 place(x,y,1,angle,()=>{
   // Two mismatched horns and a single badly blacked-in visor.
   trace([-27,-3,-46,-23,-41,-51,-34,-28,-15,-18],INK,2.9,PAGE);
   trace([20,-12,36,-27,39,-56,50,-28,41,-9,25,2],INK,2.8,PAGE);
   trace([-32,12,-33,-6,-18,-26,3,-30,25,-21,33,-5,29,17,4,33,-20,24],INK,3.3,'#464553',1.7);
   hatch(-23,-12,46,26,INK,4,2.4);
   trace([-31,-3,-7,1,29,-7,20,4,-6,10,-28,5],INK,2,'#fceabc');
   trace([-7,-27,-7,0,-3,15,0,27],'#aaaab1',2.3);
   trace([-29,-5,-19,-20,1,-26],PAGE,1.6);
   for(let i=-1;i<=1;i++)dash(9+i*5,12,9+i*5,19-abs(i)*2,INK,2);
   trace([-30,-11,-25,-38,-13,-31,-5,-48,6,-33,20,-43,23,-21],INK,2,YELLOW);
   dash(-21,-23,16,-26,INK,1.3);
 });
}
function nox(x,y,k,walking=false,moving=false){
 place(x,y,k,0,()=>{
   const s=moving&&!reduced?sin(stepBeat):0;
   const tilt=B.hit>0?sin(PI*clamp(B.hit/.22))*.21:0;
   const drop=B.hp<=0?ease(age/.66):0;
   c.rotate(tilt+drop*1.27);
   if(walking){
     scribble(0,1,44,6,'#44465c88');
     trace([-15,-93,-40,-9,-13,-25,3,-14,28,-34,47,-11,23,-94],INK,3,'#878496');
     for(let j of [-1,1]){
       const foot=j*(18+12*s),lift=min(0,s*j*8);
       trace([0,-57,foot-6,-29,foot,lift,foot+j*14,lift-3],INK,8);
       trace([j*15,-93,j*(33+6*s),-69,j*(29-8*s),-54],INK,7);
       oval(j*(29-8*s),-54,6,7,INK,3,PAGE);
     }
     trace([-21,-98,21,-98,10,-51,-11,-51],INK,3,BLUE);
     scarf(10,-101,.81);helm(0,-130,-.07+.04*s);
     box(-21,-107,46,13,'#d53a37',INK,2.8);
   }else{
     trace([-24,-97,16,-103,35,-56,-15,-53],INK,3,'#3e4051');
     trace([-16,-96,-34,-57,-47,-26,-30,-31,-9,-52],INK,2.4,'#58576c');
     // Elbow on the armrest, boots crossed, no sword.
     trace([-9,-58,35,-46,35,-14,50,-13],INK,9);
     trace([18,-58,5,-50,-28,-40,-39,-16,-51,-19],INK,9);
     trace([-5,-61,-25,-45,-13,-41,19,-56],INK,2.7,'#646374');
     trace([19,-92,35,-67,6,-53],INK,7);
     oval(6,-54,7,5,INK,2.3,PAGE);
     scarf(-6,-107,1);
     helm(-16,-132,-.19+.016*sin(frame*.98));
     trace([-34,-109,8,-113,18,-103,-9,-95,-32,-98],INK,2.6,'#cf3934');
     trace([-16,-95,-58,-82,-45,-111],INK,7);
     oval(-45,-111,7,6,INK,2.6,'#8d8b96');
   }
 });
}
// Draw the cloth from the collar first, behind both legs. Only the hem trails.
function heroCape(speed,lean){
 const wave=sin(walk*2-.8)*speed;
 const drag=slash<0||reduced?0:sin(PI*clamp((slash-.06)/.45));
 const x=-47-9*speed-lean-5*drag;
 const y=-23-7*speed-5*drag+wave*2;
 trace([-16,-73,-27,-62,x+10,y-21,x+6,y-9,x,y,x+13,y-3,x+23,y+1,-19,y-6,-8,-46,3,-72],INK,2.7,'#6888bd');
 trace([-18,-58,-24,-44,x+20,y-10],BLUE,1.6);
 hatch(x+11,y-15,14,9,BLUE,4,1.3);
}
// Body-local hips follow the breastplate. Subtract the torso shift at the
// ankles so a sword thrust bends the knees without sliding the feet.
function heroLeg(front,speed,lean,bob){
 const sign=front?1:-1;
 const phase=(walk/PI)%2;
 const passing=(phase>=1)===front,t=phase%1;
 const travel=passing?2*ease(t)-1:1-2*t;
 // Keep the passing foot clear while blending to or from the resting stance.
 const clearance=4*speed*(1-speed)*clamp(.45-sign*travel);
 const lift=passing?max(sin(PI*t)*speed,clearance):0;
 const hip=sign*mix(8,1.5,speed);
 const ax=mix(sign*18,sign*1.5+17*travel,speed)-lean-7*lift;
 const ay=-3-bob-12*lift;
 const kneeX=(hip+ax)*.5+mix(front?2:-1,1.5,speed)+12*lift+lean*(front ? .55 : .15);
 const kneeY=(-43+ay)*.5-lift;
 const toeX=ax+(front?11:9);
 trace([hip,-45,kneeX,kneeY,ax,ay,toeX,ay+lift*3],front?INK:'#42455d',5);
}
function hero(x,y,k){
 place(x,y,k,0,()=>{
   const speed=state==='home'&&!reduced?P.move:0;
   const hit=slash<0?0:sin(PI*clamp(slash/.42));
   const swing=slash<0?0:ease((slash-.025)/.18)*(1-ease((slash-.22)/.32));
   const side=sin(P.yaw)<-.25?-1:1;
   const lean=hit*12,bob=-2.5*speed*sin(walk)**2;
   scribble(0,0,38,5,'#37365499');
   c.scale(side,1);
   c.translate(lean,bob);
   heroCape(speed,lean);
   heroLeg(false,speed,lean,bob);
   heroLeg(true,speed,lean,bob);
   trace([-13,-80,14,-76,12,-38,-4,-36,-14,-45],INK,3,LIGHT);
   dash(-11,-65,-29,-53,INK,5);oval(-29,-53,6,6,INK,2,PAGE);
   const handX=26+hit*7,handY=-48-hit*11;
   trace([12,-67,22,-51,handX,handY],INK,6);
   place(handX,handY,1,.47+(combo===2?-1.35:1.62)*swing,()=>{
     trace([-6,-12,-8,-70,1,-89,8,-72,5,-10],INK,2.6,PAGE);
     trace([1,-85,0,-20],BLUE,1.6);
     dash(0,-12,1,13,INK,5);box(-14,-13,28,5,YELLOW,INK,2);
     oval(1,13,4,4,INK,2,YELLOW);
   });
   oval(handX,handY,7,6,INK,2.3,PAGE);
   // Tin bucket and an over-ambitious feather.
   trace([-3,-115,-6,-134,-19,-144,-40,-142,-28,-133,-34,-129,-18,-132,-9,-121],INK,2.5,YELLOW);
   trace([-28,-78,-27,-107,-18,-118,4,-123,27,-114,32,-79,12,-71],INK,3.2,PAGE);
   hatch(-23,-105,11,22,'#878796',4,1.6);
   dash(-31,-106,29,-112,INK,2.1);
   trace([3,-101,29,-105,30,-96,4,-92],INK,1.8,INK);
   for(let i=0;i<3;i++)dash(10+i*6,-89,10+i*6,-82,INK,2);
   box(-19,-76,39,7,BLUE,INK,2.4);
 });
}
function drawStars(st){
 for(const a of st.stars){
   const {x,y,size:r,rotation}=a,body=a.type==='falling';
   if(x<35-r||x>605+r||y<50-r||y>398+r)continue;
   c.globalAlpha=(a.alpha??1)*(a.hitApplied?.42:1);
   if(body){
     const h=a.giant?1.8:1;
     for(let i=-1;i<2;i++)dash(x+r*i*.38,y-r*.45,x+r*i*.38+22*h,y-r*.45-44*h,'#b17832',h*1.7);
     star(x,y,r,rotation,INK,YELLOW);
     place(x,y,r/40,rotation*.37,()=>{
       hatch(-13,-10,24,21,'#e6a83b',4,1.2);
       if(a.giant){
         for(const j of [-1,1])dash(8*j,-6,4*j,-2,INK,2.5);
         trace([-7,8,0,5,8,8],INK,1.8);
       }else{
         oval(-5,-2,1.4,3.2,INK,1,INK);oval(5,-2,1.4,3.2,INK,1,INK);
       }
     });
   }else{
     const q=a.spiral?battle.spiralStarPosition(a.spiral,max(0,a.age-.06)):null;
     dash(x,y,q?q.x:x-a.vx*.046,q?q.y:y-a.vy*.046,'#a47550',1);
     star(x,y,r,rotation,INK,a.spiral?'#fcae85':YELLOW);
   }
 }
 c.globalAlpha=1;
 for(const b of st.burstEffects){
   const t=b.age/b.duration;
   c.globalAlpha=1-t;
   rays(b.x,b.y,b.size*(.72+1.32*t),RED,b.giant?17:9);
   c.globalAlpha=1;
 }
}
// Thick blue ballpoint strokes, with the yellow highlighter missing the line.
function drawBolts(l){
 if(l.mode!=='strike'&&!l.mode.endsWith('Strike'))return;
 const a=battle.arena,w=a.w/(l.mode==='sweepStrike'?l.sweepLaneCount:l.mode.startsWith('finale')?5:16);
 for(const strike of l.activeStrikes){
   const lane=strike.lane,col=l.reverseColumns?.[lane],width=col?.width??w;
   const center=(col?.left??a.x+lane*w)+width*.5;
   const trail=[],seed=lane*32+frame*3;
   c.fillStyle='#f5b93257';c.fillRect(center-width/2,a.y,width,a.h);
   for(let i=0;i<13;i++){
     const y=354-i*19;
     trail.push(center+((i%2?1:-1)*.25+.13*jitter(i+seed))*width,y);
   }
   trace(trail,'#e9a617',min(13,width*.45),null,2);
   trace(trail,BLUE,3.7);trace(trail,PAGE,1.3);
   for(let j=0;j<3;j++){
     const pos=4+j*6,u=trail[pos],v=trail[pos+1],k=(j%2?1:-1)*.19*width;
     trace([u,v,u+k,v+5,u+k*.4,v+8,u+k,v+19],BLUE,1.2);
   }
   rays(center,348,12,RED,7);
 }
}
function drawRocks(e,v){
 if(e)for(const shard of e.shards){
   const age=e.elapsed-shard.start;
   if(age<0||e.elapsed>=shard.end)continue;
   const p=battle.echoShardPosition(shard,age),q=battle.echoShardPosition(shard,max(0,age-.073));
   dash(p.x,p.y,q.x,q.y,'#7562899c',3.4);
   dash(p.x-3,p.y-4,q.x-4,q.y-4,BLUE,1);
   if(!reduced&&(min(p.x-80,560-p.x,p.y-198,354-p.y)<16))rays(p.x,p.y,15,RED,5);
   place(p.x,p.y,1,age*8,()=>trace([-10,0,-6,-10,5,-9,11,2,3,11,-6,7],INK,1.8,shard.hitApplied?PAGE:'#aaa8cf'));
 }
 if(v)for(const s of v.storms){
   const age=v.elapsed-s.start;
   if(age<0||age>=s.duration)continue;
   const center=battle.vortexCenter(s,age),col=s.direction===1?BLUE:RED;
   const p=[];
   for(let i=0;i<55;i++){
     const a=s.spin*age+Math.sign(s.spin)*i*.31,r=i*.96;
     p.push(center.x+cos(a)*r,center.y+sin(a)*r);
   }
   trace(p,col+'95',1.5,null,1.6);
   for(const {index,radius,hitApplied} of s.particles){
     const q=battle.vortexParticlePosition(s,index,age,center);
     if(index>=6&&index<9&&s.enhanced&&age>s.releaseAge){
       const t=max(s.releaseAge,age-.1);
       const prev=battle.vortexParticlePosition(s,index,t,battle.vortexCenter(s,t));
       dash(q.x,q.y,prev.x,prev.y,col,1.8);
     }
     oval(q.x,q.y,radius,radius*.92,INK,1.8,hitApplied?PAGE:index===9?INK:s.direction===1?'#98abd1':PINK,age*3);
     dash(q.x-radius*.45,q.y+radius*.3,q.x+radius*.22,q.y-radius*.45,col,1.3);
   }
 }
}
function drawKnife(p){
 const {x,y,w,h}=battle.arena;
 if(p.blades){
   const height=battle.bladeHeight,spacing=height/3;
   for(const pair of [p.short,p.long]){
     const top=(p.short===pair)===p.top;
     for(const s of [-1,1]){
       const len=s<0?pair.left:pair.right;
       if(!len)continue;
       const wall=x+(s<0?0:w),side=wall-len*s;
       for(let j=0;j<3;j++){
         const cy=y+(top?0:h-height)+spacing*(j+.5);
         const a=side+s*min(len,22);
         trace([wall,cy-13,a,cy-13,side,cy,a,cy+13,wall,cy+13],INK,1.9,LIGHT);
         trace([wall,cy-7,a,cy-6,side,cy],BLUE,1.3);
         dash(wall,cy+8,a,cy+8,INK,1.3);
         if(len>34)hatch(min(wall,a)+2,cy+3,len-24,6,BLUE,7,1);
         if(p.slam)rays(side,cy,14,RED,6);
       }
     }
   }
   return;
 }
 const look=battle.currentLook(p);
 if(!look)return;
 const active=p.time>=look.cut;
 let u=battle.player.x,v=battle.player.y,dx=0,dy=0;
 for(const lane of look.lanes){
   if(lane.horizontal){v=y+lane.center;dy=lane.to-lane.center}
   else{u=x+lane.center;dx=lane.to-lane.center}
 }
 const r=look.lanes.length?p.halfGap-3:14;
 trace([363,166,u+r,v,u-r,v],INK,1,'#ffcb4d52');
 box(356,151,15,21,YELLOW,INK,1.6);
 trace([353,151,363,142,373,151],INK,1.6,PAGE);
 if(!look.lanes.length)return;
 if(active)for(const lane of look.lanes){
   const flat=lane.horizontal,length=flat?w:h,span=flat?h:w;
   c.save();c.translate(x,y);if(!flat)c.transform(0,1,1,0,0,0);
   for(const [a,b] of [[0,lane.center-p.halfGap],[lane.center+p.halfGap,span]]){
     const n=Math.ceil((b-a)/14),step=(b-a)/n,edge=step*.46;
     for(let i=0;i<n;i++){
       const offset=a+step*(i+.5),mid=length*(.5+.1*sin(i*1.7));
       for(const start of [0,length]){
         const end=mid+(start?13:-13);
         trace([start,offset-edge,end,offset-edge,mid,offset,end,offset+edge,start,offset+edge],INK,1.4,LIGHT);
         dash(start,offset,end,offset,BLUE,.9);
       }
       dash(mid-6,offset-edge,mid+5,offset+edge,RED,1.4);
     }
   }
   c.restore();
 }
 // The ink trail shows the remaining sweep before and during the cut.
 oval(u,v,r,r,'#ac7612',1.7,'#f8cb545e');
 const d=Math.hypot(dx,dy);
 if(d>r+4){
   for(let t=r;t<d-4;t+=7){
     const a=t/d,b=min(t+3,d-4)/d;
     dash(u+dx*a,v+dy*a,u+dx*b,v+dy*b,TEAL,2.4);
   }
   oval(u+dx,v+dy,3.5,3.5,TEAL,1.6,YELLOW);
 }
}
function chain(x,y,a,len,k,returning,late,bump){
 if(len<=1)return;
 place(x,y,k,a,()=>{
   const d=len/k,col=late?'#9c4231':INK;
   const t=min(17,d);
   if(returning)c.globalAlpha*=.46;
   c.beginPath();
   for(let u=d-t;u>=0;u-=8.8){
     const sway=bump*sin(u*.13)*1.8;
     c.moveTo(u+6,sway);
     c.ellipse(u,sway,6,3.5,0,0,TAU);
     c.moveTo(u-2,sway);c.lineTo(u-7,sway);
   }
   c.lineWidth=2.2;c.strokeStyle=col;c.stroke();
   trace([d-t,-t*.37,d,0,d-t,t*.37,d-t*.71,0],col,1.65,late?RED:col);
 });
}
const fanOrder=[13,4,11,1,8,5,14,0,10,6,3,12,2,7,9];
function drawChains(p){
 for(const a of battle.groupChainWarnings()){
   const d=14-ease(1-a.remaining/.31)*6;
   chain(a.x,a.y,a.angle,d,1,false,a.late,0);
 }
 for(const a of p.chains){
   const len=a.reachedTipThisFrame?a.maxLength:a.length,age=battle.elapsed-a.impactAt;
   const back=a.age>battle.CHAIN_EXTEND_DURATION&&!a.reachedTipThisFrame;
   chain(a.x,a.y,a.angle,len,1.52,back,a.late,a.impactAt===undefined?0:ring(age/.28));
   if(!reduced&&age>=0&&age<.16)rays(a.x+a.maxLength*cos(a.angle),a.y+a.maxLength*sin(a.angle),17,RED,5);
 }
 const s=p.sector;
 if(!s)return;
 const {x,y}=s.origin,hit=p.mode==='sectorHit',impact=s.impact;
 const last=impact?.returnAt!=null;
 const between=p.mode==='sectorPause'&&s.step>0;
 if(!hit&&(!impact||reduced||!(between||p.mode==='sectorBreak'||p.mode==='opening')))return;
 const recall=hit?0:last?battle.elapsed-impact.returnAt:s.interval-p.timer-battle.sectorHitTime;
 const age=hit?battle.sectorHitTime-p.timer:battle.sectorHitTime+recall;
 if(age>.5)return;
 const dirs=hit?s.route[s.step]:impact.dirs;
 const walls=hit?battle.sectorWalls(s):impact.walls;
 for(const dir of dirs){
   const a=dir*PI/2;
   battle.forEachSectorChain(dir,walls,(slope,d,side,i)=>{
     const angle=a-PI/2+atan2(slope,1),span=d*Math.hypot(1,slope);
     const beat=fanOrder[7+(dir%2?-i:i)],contact=age-battle.CHAIN_EXTEND_DURATION-(beat-7)*.008;
     const t=reduced?1:clamp(1+contact/min(.054,.036+span*.00016));
     const pull=hit?0:last?ease((recall-.039-.004*beat)/.202):ease(recall/.104);
     chain(x,y,angle,span*t*(.64+.36*t)*(1-pull*pull),i%2?.59:.92,!hit,false,ring(contact/.21));
     if(!reduced&&contact>=0&&contact<.15){
       rays(x+span*cos(angle),y+span*sin(angle),9*(1-contact/.15),RED,4,angle+PI,PI);
     }
   });
 }
}
function animate(dt){
 frame=reduced?0:Math.floor(time*(quality>.7?7:4))%3;
 walk+=dt*11*P.move;stepBeat+=dt*11*B.move;
}
function field(){
 const compact=W<H*.99,k=min(W/1070,H/624),px=W*(compact?.51:.586);
 const z=follow.z-3.59,room=compact?min(W/555,H/792):k;
 // A little parallax across the notebook as the knight explores.
 const x=px-follow.x*room*24,y=H*(compact?.434:.464)-z*room*14;
 const hx=px+((P.pos.x-follow.x)*40+P.pos.x*11-33)*room;
 const hy=H*(compact?.655:.818)+((P.pos.z-follow.z)*24+z*14)*room;
 castle(x,y,room,true);
 dais(x,y,room);
 nox(x,y,room);
 hero(hx,hy,room*1.21);
 if(!compact){
   place(x,y,room,0,()=>{
     arrow(150,-168,88,-144,RED);
     note('녹스',148,-183,30,RED,'center',.12);
   });
   place(hx,hy,room,0,()=>{
     arrow(-108,-89,-54,-72,BLUE);
     note('나',-126,-91,31,BLUE,'center',-.24);
   });
 }
}
function fightScene(){
 const cx=W*.5,short=W<H*.98;
 const u=min(W/660,H/630),v=min(W/535,H/595);
 const bossK=mix(u,v*.68,board),bossY=H*(short?.39:.49);
 const q=clamp(1-focus*1.45),b=H*(short?.34:.295);
 const ty=mix(bossY,b,board);
 c.globalAlpha=q;
 if(q>0){
   c.globalAlpha=q*(.72-.28*board);
   castle(cx,ty,bossK,false);
   c.globalAlpha=q;
   dais(cx,ty,bossK);nox(cx,ty,bossK);
 }
 c.globalAlpha=1;
 const dodging=['dodgeIntro','dodge','execution'].includes(battle.phase);
 if(dodging&&state==='fight'){
   drawArena();
   return;
 }
 const k=min(W/650,H/590),x=cx-208*k,y=H*(short?.59:.645);
 hero(x,y,k);
 if(slash>=0){
   const t=clamp(slash/.23),r=sin(t*PI)*31*k;
   const end=ty-108*bossK;
   const dx=mix(x+64*k,cx,t),dy=mix(y-81*k,end,t);
   if(slash<.23){
     trace([dx-25*k,dy-12*k,dx+r,dy-23*k,dx+32*k,dy+23*k],RED,4.2);
     trace([dx-22*k,dy-4*k,dx+r*.83,dy-13*k,dx+26*k,dy+22*k],INK,1.8);
   }else{
     c.globalAlpha=clamp(1-(slash-.23)/.35);
     rays(cx,end,80*k,RED,11);
     note(combo===3?'쾅!!':'퍽',cx+k*94,end-k*27,40*k,RED,'left',.17);
     c.globalAlpha=1;
   }
 }
 if(heal>0)note('+12',x,y-137*k-(.8-heal)*32,32*k,TEAL);
}
function drawArena(){
 const {chainPattern:p,starPattern:st,lightning:l,echoPattern:e,vortexPattern:v,knightPattern:k}=battle.active;
 const a=p?.sector?.box??battle.arena;
 const pad=touch&&!demo&&W>H?(145*stickScale()+16)*(1-focus):0;
 const top=touch?104:clamp(H*.19,87,135),bottom=touch&&W<520?120:clamp(H*.1,52,90);
 const size=min((W-pad-max(24,W*.11))/a.w,(H-top-bottom)/a.h);
 const scale=max(.25,size*(.91+.09*board));
 const cy=clamp(H*mix(.593,.53,focus),top+a.h*scale/2,H-bottom-a.h*scale/2);
 const x=(W+pad)*.5-320*scale,y=cy-276*scale;
 arenaView={x,y,scale};
 place(x,y,scale,0,()=>{
   const {x:u,y:v0,w,h}=a;
   trace([u+4,v0+3,u+w+4,v0+3,u+w+4,v0+h+5,u+4,v0+h+5],null,0,'#59463740');
   box(u,v0,w,h,'#fffcf2f5',INK,focus?1.7:2.4);
   trace([u+1,v0+h-1,u-1,v0-1,u+w+2,v0-2,u+w-1,v0+h+1,u,v0+h+1],BLUE,1,null,1.2);
   for(let i=1;i<7;i++)dash(u+2,v0+h*i/7,u+w-2,v0+h*i/7,'#709fbb3c',.55);
   battle.drawFloor();
   c.drawImage(battle.surface,0,0,640,390);
   if(st){
     c.save();c.beginPath();
     c.rect(u-150,v0-190,w+300,h+198);c.clip();
     drawStars(st);c.restore();
   }
   if(l)drawBolts(l);
   if(k)drawKnife(k);
   if(e||v){
     c.save();c.beginPath();c.rect(u-4,v0-4,w+8,h+8);c.clip();
     drawRocks(e,v);c.restore();
   }
   if(p)drawChains(p);
   if(p?.sector&&focus>.5){
     const o=p.sector.origin;
     nox(o.x,o.y+14,.185,true,B.move);
   }
   const player=battle.player,red=player.invulnerableUntil>battle.elapsed;
   const d=touch&&W<520&&!focus?11:9;
   place(player.x,player.y,1,0,()=>{
     trace([0,-d-1,d,0,0,d,-d,0],PAGE,4,PAGE);
     trace([0,-d-1,d,0,0,d,-d,0],INK,1.75,red?'#ee6650':'#44cfb7');
     dash(-4,0,0,-5,PAGE,1.3);
     if(red&&!reduced)rays(0,0,17,RED,6);
   });
 });
}
function film(){
 c=paper;
 c.drawImage(sheet,0,0,W,H);
 const shake=reduced?0:quake*min(W,H)*.005;
 const dx=shake*sin(time*137),dy=shake*cos(time*105);
 c.save();c.translate(dx,dy);
 if(state==='home')field();
 else{
   fightScene();
   arenaView.x+=dx;arenaView.y+=dy;
 }
 c.restore();
 if(hurt>.02){
   c.globalAlpha=clamp(hurt);
   hatch(0,0,W,18,RED,7,3);hatch(0,H-16,W,16,RED,6,2);c.globalAlpha=1;
 }
}
// A no-hit input replay for the nine turns needed to defeat Nox.
// [tick since dodge intro, horizontal speed, vertical speed] at 60 Hz.
// Velocities use arena units per second. They only drive the normal stick.
const demoTick=1/60;
const demoMoves=[
 // 1. 별
 [
   [114,132,0],[150,-132,0],[216,0,132],[228,-132,-132],[246,132,0],[306,0,132],
   [324,-132,-132],[336,132,0],[408,0,0],[510,132,-132],[528,0,0],[540,-132,-132],
   [564,132,132],[594,-132,0]
 ],
 // 2. 낙뢰와 역전 낙뢰
 [
   [56,-150,0],[62,0,0],[129,150,0],[141,0,0],[193,180,0],[220,0,0],
   [237,-180,0],[260,0,0],[277,180,0],[302,0,0],[323,-180,0],[348,0,0],
   [367,-180,0],[392,0,0],[413,180,0],[438,0,0],[457,180,0],[482,0,0],
   [503,-180,0],[528,0,0]
 ],
 // 3. 칼날 사이
 [
   [56,-154,0],[114,0,0],[169,125,0],[215,0,0],[239,148,0],[297,0,0],
   [352,-128,0],[398,0,0],[421,-160,0],[479,0,0],[534,117,0],[580,0,0]
 ],
 // 4. 파수꾼의 눈
 [
   [82,-148,0],[116,-113,0],[142,0,0],[183,0,-131],[211,0,108],[237,0,0],
   [276,145,0],[311,111,0],[337,0,0],[380,0,-144],[408,0,108],[434,0,0],
   [475,-156,0],[510,-115,0],[536,0,0]
 ],
 // 5. 사슬과 4방향 3세트
 [
   [124,135,-130],[150,0,0],[268,-135,130],[294,0,0],[385,135,-130],[411,0,0],
   [482,-135,130],[508,0,0],[563,135,-130],[589,0,0],[631,-135,130],[657,0,0],
   [687,135,-130],[713,0,0],[735,-135,130],[761,0,0],[1034,96,-129],[1059,0,0],
   [1075,-112,-111],[1090,0,0],[1104,-112,112],[1119,0,0],[1133,112,112],[1148,0,0],
   [1163,112,-112],[1178,0,0],[1449,-72,-49],[1474,0,0],[1489,-112,113],[1504,0,0],
   [1519,112,112],[1534,0,0],[1548,112,-112],[1563,0,0],[1578,-112,-112],[1593,0,0],
   [1863,-24,2],[1888,0,0],[1904,112,112],[1919,0,0],[1934,-112,112],[1949,0,0],
   [1963,-112,-112],[1978,0,0],[1993,112,-112],[2008,0,0]
 ],
 // 6. 되울림
 [
   [192,-132,-132],[210,-132,0],[258,132,132],[276,132,0],[306,0,0],[342,132,-132],
   [378,132,0],[420,0,0],[462,-132,132],[486,-132,-132],[498,-132,0],[564,0,132],
   [582,0,0]
 ],
 // 7. 쌍극 회오리
 [
   [174,132,132],[186,0,0],[318,0,-132],[366,-132,132],[402,132,0],[468,-132,-132],
   [510,0,0],[570,0,132],[612,0,0]
 ],
 // 8. 강화 별
 [
   [90,132,0],[138,-132,0],[216,132,-132],[234,0,0],[288,-132,0],[312,132,0],
   [438,0,0],[540,0,-132],[546,0,0],[552,0,132],[558,0,-132],[564,0,0],
   [570,0,132],[576,0,-132],[582,0,0],[588,0,132],[594,0,-132],[600,0,0],
   [606,0,132],[612,0,-132],[618,-132,0]
 ],
 // 9. 강화 낙뢰와 교차 낙뢰
 [
   [56,-150,0],[62,0,0],[129,150,0],[141,0,0],[209,180,0],[244,0,0],
   [279,-180,0],[299,0,0],[325,-150,0],[337,0,0],[371,-150,0],[383,0,0],
   [417,-180,0],[437,0,0],[463,-150,0],[475,0,0],[509,150,0],[521,0,0],
   [555,-180,0],[575,0,0],[604,180,0],[624,0,0],[706,-186,0],[718,0,0],
   [770,186,0],[782,0,0]
 ]
];
function createDemo(){
 let turn=0,tick=0,next=0,seed=0;
 return {
   pending:0,
   random(){
     // A manual counter or potion returns future rolls to normal play.
     if(!demo)return Math.random();
     seed=(Math.imul(seed,1664525)+1013904223)>>>0;
     return seed/4294967296;
   },
   steer(){
     if(turn!==battle.turn){
       turn=battle.turn;seed=20261325+turn;tick=next=0;
       stickMove.set(0,0,0);
     }
     if(battle.phase!=='dodgeIntro'&&battle.phase!=='dodge'){
       stickMove.set(0,0,0);
       return;
     }
     const move=demoMoves[turn-1]?.[next];
     if(move&&move[0]===tick){
       stickMove.set(move[1],0,move[2]).multiplyScalar(1/190).clampLength(0,1);
       next++;
     }
     tick++;
   }
 };
}
const keys=new Set(),stick={x:0,y:0},stickMove=V();
let seated=1,paused=false,combo=0,slash=-1,heal=0,board=0,focus=0;
let playerMemory=100,bossMemory=380,practice=0,demo=null;
let previousImpact=null,homePanel='',practicePhase=0;
const follow=V();
const stickScale=()=>min(1,H/415,W/625);
let impactTime=-1;
function resetCourt(n,preview=false){
 release();paused=false;homePanel='';age=0;phase2=n>7;
 practice=practicePhase=0;demo=preview?createDemo():null;
 battle.reset(n,demo?.random);
 P.pos.copy(ground(320,310));
 P.hp=playerMemory=100;B.hp=bossMemory=380;

 P.hit=B.hit=P.move=B.move=0;P.yaw=PI;
 slash=-1;combo=heal=board=focus=0;
 seated=1;hurt=quake=walk=stepBeat=0;previousImpact=null;
 impactTime=-1;stickMove.set(0,0,0);
}
function returnHome(){
 resetCourt(1);state='home';follow.copy(P.pos);
}
function begin(n=1,training=false,preview=false){
 resetCourt(n,preview);state='fight';practice=training?n:0;
}
function explore(dt){
 // The steps and the twin braziers are beyond the north edge of the plaza.
 const speed=4.2;
 const dx=stickMove.x*dt*speed,dz=stickMove.z*dt*speed;
 const oldX=P.pos.x,oldZ=P.pos.z;
 P.pos.set(oldX+dx,0,clamp(oldZ+dz,-1.07,8.15)).clampLength(0,10.6);
 const speedRatio=dt>0?Math.hypot(P.pos.x-oldX,P.pos.z-oldZ)/(speed*dt):0;
 P.move=mix(P.move,clamp(speedRatio),min(1,dt*15));
 if(stickMove.lengthSq()>.005)P.yaw+=ang(atan2(stickMove.x,stickMove.z)-P.yaw)*min(1,dt*17);
 follow.lerp(P.pos,reduced?1:1-Math.exp(-10*dt));
}
function act(kind='hit'){
 if(paused)return;
 if(state!=='fight'){
   if(state!=='home'&&age>.6)begin(practice||1,!!practice);
   return;
 }
 const p=battle.player,phase=battle.phase;
 if(kind==='heal'){
   if(phase==='menu'&&p.items&&p.hp<p.maxHp){
     demo=null;
     p.items--;p.hp=min(p.maxHp,p.hp+12);heal=.8;
   }
   return;
 }
 // Transfer control only for a manual counter or a successful heal.
 if(kind==='hit'&&(phase==='menu'||phase==='fight'))demo=null;
 if(phase==='reward'&&battle.elapsed>=.8){battle.acceptReward();return}
 if(phase==='menu'){
   if(practice)begin(practice,true);
   else battle.startFight();
 }else if(phase==='fight'){
   const part=battle.combo.find(s=>s.damage===undefined);
   battle.resolveFight();
   if(!part?.damage)return;
   combo=battle.combo.indexOf(part)+1;slash=0;
   B.hit=.22;quake=combo===3?1.6:.7;
 }
}
function step(dt){
 if(!demo)return stepBattle(dt);
 // Render at the display rate, replay collisions and counters at the recorded rate.
 demo.pending+=dt;
 while(demo&&demo.pending+1e-9>=demoTick){
   demo.pending-=demoTick;
   stepBattle(demoTick);
 }
}
function stepBattle(dt){
 time+=dt;age+=dt;
 quake=max(0,quake-dt*5.4);
 hurt=max(0,hurt-dt*3);heal=max(0,heal-dt);
 for(const f of [P,B])f.hit=max(0,f.hit-dt);

 if(slash>=0){
   slash+=dt;if(slash>.58)slash=-1;
 }
 if(state!=='fight'&&state!=='home')return;
 const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 const z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
 if(demo)demo.steer();
 else if(x||z)stickMove.set(x,0,z).normalize();
 else stickMove.set(stick.x,0,stick.y);
 if(state==='home'){explore(dt);return}
 battle.tick(dt,stickMove.x,stickMove.z);
 const phase=battle.phase,p=battle.player,t=battle.elapsed;
 phase2=battle.turn>7||(battle.turn===7&&!['dodge','dodgeIntro','execution','lost'].includes(phase));
 if(phase==='lost'||phase==='won'){

   state=phase;age=0;P.move=B.move=0;demo=null;
   P.hp=p.hp;B.hp=battle.boss.hp;return;
 }
 if(demo){
   if(phase==='menu'||phase==='reward'){if(t>.8)act('auto')}
   if(phase==='fight'){
     const s=battle.combo.find(s=>s.damage===undefined);
     if(s&&t>=s.time+(s.weakOffset||0))act('auto');
   }
 }
 const {chainPattern:c,lightning:l,starPattern:st,knightPattern:k}=battle.active;
 const dodging=['dodgeIntro','dodge','execution'].includes(phase);
 const enter=phase==='dodgeIntro'?ease(t/.88):1;
 board=dodging?enter:phase==='return'||phase==='reward'?1-ease(t/.8):0;
 focus=c?.sector?clamp((480-c.sector.box.w)/304):0;
 if(dodging){
   P.pos.copy(ground(p.x,p.y));
   P.move=mix(P.move,stickMove.length(),min(1,dt*16));
   if(stickMove.length()>.08)P.yaw+=ang(atan2(stickMove.x,stickMove.z)-P.yaw)*min(1,dt*19);
 }else{
   P.pos.lerp(ground(320,310),min(1,dt*8));P.move=max(0,P.move-5*dt);
   P.yaw+=ang(PI-P.yaw)*min(1,dt*14);
 }
 seated=focus>.5?0:1;
 B.move=c?.mode==="sectorAim"&&c.sector.walk.progress<1?1:0;
 const giant=st?.burstEffects.find(e=>e.giant&&e.age<.3);
 const impact=c?.slam||k?.slam||giant||l?.activeStrikes?.at(-1);
 if(impact&&impact!==previousImpact){
   previousImpact=impact;impactTime=time;
   const strength=giant?1.6:l?.shakeTimer ? .54 : c?.slam?.strength===2 ? .25 : .62;
   quake=max(quake,strength);
 }
 if(c?.sector?.push?.remaining)quake=max(quake,1);
 P.hp=p.hp;B.hp=battle.boss.hp;
 playerMemory=max(P.hp,playerMemory-17*dt);bossMemory=max(B.hp,bossMemory-33*dt);
}

let controls=[],buttons=[];
const mouse={x:-1,y:-1};
const inside=(x,y,b)=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;
function drawHUD(){
 c=pen;c.clearRect(0,0,W,H);
 const small=W<770||H<500,s=clamp(min(W/1170,H/660),.7,1.42),cx=W/2;
 const u=clamp(min(W/1090,H/620),.84,1.36),pad=clamp(W*.08,24,135);
 controls=[];buttons=[];
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 const line=dash,label=note;
 function txt(t,x,y,size,color=INK,align='center'){
   const limit=(size<=18&&y>=H*.7&&align==='center'&&!touch)?W*.58:W*.92;
   note(t,x,y,max(13,size*s*1.24),color,align,0,limit);
 }
 function diamond(x,y,d,col,empty=false){
   const r=d*.74;
   trace([x-r,y,x,y-r,x+r,y,x,y+r],col,1.5,empty?PAGE:col);
 }
 function button(id,title,x,y,w,h,key='',primary=false){
   const over=!touch&&inside(mouse.x,mouse.y,{x,y,w,h});
   place(x,y,1,.009*jitter(id.length*14+x),()=>{
     const active=primary||over;
     box(1,3,w,h,'#3c3b4a40',null);
     box(0,0,w,h,active?'#ffe282':PAGE,INK,2);
     if(active)hatch(4,3,w-6,h-6,'#f4ba4266',6,3.3);
     if(primary)trace([5,h+2,w*.44,h-1,w-8,h+3],RED,1.7);
     const size=min(h*.58,24*u);
     if(key&&!touch&&(w>130||id==='home'||key.length<=2)){
       const kw=max(26*u,(key.length*9+13)*u),kx=w-kw-9*u;
       box(kx,h*.21,kw,h*.58,'#ffffff77',BLUE,1.2);
       note(key,kx+kw*.5,h*.51,min(17*u,h*.44),BLUE);
       note(title,12*u,h*.49,size,INK,'left',0,kx-17*u);
     }else note(title,w*.5,h*.5,size,INK,'center',0,w-7);
     if(over)dash(11,h*.77,w*.46,h*.75,RED,2);
   });
   buttons.push({id,x,y,w,h});
 }
 function joystick(){
   const home=state==='home',l=home?min(1,H/385,W/360):stickScale();
   const x=(home?85:88)*l,y=H-(home?89:87)*l;
   oval(x,y,57*l,58*l,BLUE,2.1,'#fff9e79d');
   oval(x-2,y+1,54*l,57*l,BLUE,1);
   for(const i of [-1,1]){
     dash(x-6,y+42*l*i,x+6,y+42*l*i,BLUE);
     dash(x+42*l*i,y-6,x+42*l*i,y+6,BLUE);
   }
   oval(x+stick.x*39*l,y+stick.y*39*l,21*l,21*l,INK,2.2,YELLOW);
   controls.push(['stick',x,y,(home?95:100)*l]);
 }
 function drawHome(){
   const compact=W<640||H<460,top=min(60*u,H*.08),left=touch?W-pad-min(166*u,W*.43):pad;
   const bw=touch?min(166*u,W*.43):min(238*u,W*.46);
   const h=touch?clamp(H*.114,38,49):clamp(48*u,34,H*.135);
   const base=H-(compact?17:50*u);
   const size=compact?min(W*.098,40):min(W*.055,H*.105);
   place(pad,top,1,-.064,()=>{
     note('N O X',0,0,compact?20:26*u,BLUE,'left');
     star(compact?69:90*u,0,compact?8:11*u,.4,INK,YELLOW);
     const y=size*.89,title='월식의 성채';
     c.font=font(size);
     const width=c.measureText(title).width;
     dash(1,y+size*.24,width-2,y+size*.2,'#edc34bb0',size*.33);
     note(title,0,y,size,INK,'left');
     trace([-4,y+size*.51,width*.49,y+size*.44,width+6,y+size*.49],RED,2.9);
     dash(width*.16,y+size*.54,width*.74,y+size*.56,RED,1.3);
     if(!compact)note('마왕 녹스에게 도전장',3,y+size*.99,23*u,BLUE,'left',.07);
   });
   const gap=h+8*u;
   button('duel','결투 시작',left,base-h-2*gap,bw,h,'Enter',true);
   button('practice','패턴 연습',left,base-h-gap,bw,h,'P');
   button('demo','시범 전투',left,base-h,bw,h,'V');
   const guideWidth=(touch?99:158)*u;
   button('help',touch?'조작법':'단축키',W-pad*(touch?1:.53)-guideWidth,top-18*u,guideWidth,max(40,42*u),'Tab');
   if(touch)joystick();
   else if(W>560){
     const width=min(259*u,W*.267),hints=[['WASD / 방향키','이동'],['1 ~ 7','패턴 연습'],['Shift + 1 ~ 7','2페이즈'],['H','홈으로']];
     const row=min(28*u,H*.058);
     place(W-pad-width,base-4*row,1,.035,()=>{
       box(0,0,width,row*4.42,'#fff2b7',INK,1.4);
       box(width*.31,-6,width*.38,14,'#d0c29fbf','#aca18288',1);
       hints.forEach(([key,title],i)=>{
         note(key,14,(i+.74)*row,min(18*u,row*.76),BLUE,'left',0,width*.52);
         note(title,width-15,(i+.74)*row,min(19*u,row*.76),INK,'right',0,width*.37);
       });
     });
   }
 }
 function drawPanel(){
   const training=homePanel==='practice',wide=W>=600||(H<430&&W>=480);
   const cols=wide?2:1,rows=training?Math.ceil(battle.patterns.length/cols):12/cols;
   const w=min(W-26,(wide?650:392)*u),x=(W-w)/2;
   const header=training?94:57,footer=training?16:62;
   const gap=clamp((H-26-header-footer)/rows,16,training?60*u:40*u);
   const h=header+gap*rows+footer,y=(H-h)/2;
   rect(0,0,W,H,'#eee9deaa');
   box(x,y,w,h,PAGE,INK,2.3);
   star(x+22,y+27,9,0,BLUE,YELLOW);
   label(training?'패턴 연습':touch?'조작법':'단축키',x+39,y+27,25,INK,'left');
   button('close','닫기',x+w-78,y+9,68,36);
   const col=(w-26)/cols;
   if(training){
     for(let j=0;j<2;j++)button('phase'+j,(j+1)+'페이즈',x+16+j*(w-26)/2,y+51,(w-32)/2,36,'',j===practicePhase);
     battle.patterns.forEach((pattern,i)=>{
       const key=String(i+1);
       button('train'+key,pattern.name,x+16+i%cols*col,y+header+Math.floor(i/cols)*gap,col-6,gap-5,(practicePhase?'Shift + ':'')+key);
     });
   }else{
     const rowsText=[
       ['이동',touch?'왼쪽 스틱':'WASD / 방향키'],['결투 시작',touch?'결투 시작 버튼':'Enter'],
       ['반격 · 3연타',touch?'화면 터치':'J / Space / 클릭'],['회복약',touch?'회복약 사용':'Q'],
       ['시범 전투',touch?'시범 전투 버튼':'V'],['패턴 선택',touch?'패턴 연습 버튼':'P'],
       ['1페이즈 연습',touch?'1페이즈 선택':'1 – 7'],['2페이즈 연습',touch?'2페이즈 선택':'Shift + 1 – 7'],
       ['일시 정지',touch?'Ⅱ':'Esc'],['다시 시작',touch?'결과 화면 터치':'R'],
       ['전투 종료 · 홈',touch?'홈 버튼':'H / Home'],['도움말 닫기',touch?'닫기':'Tab / Esc']
     ];
     rowsText.forEach(([name,key],i)=>{
       const a=x+13+Math.floor(i/rows)*col,b=y+header+(i%rows+.5)*gap;
       line(a+9,b+gap*.48,a+col-9,b+gap*.48,'#768ab855');
       label(name,a+10,b,min(19*u,gap*.66),INK,'left');
       label(key,a+col-10,b,min(19*u,gap*.66),BLUE,'right');
     });

     button('quality',quality>.7?'또렷한 선':'성능 우선',x+16,y+h-51,w-32,40,'G');
   }
 }
 if(state==='home'){
   if(homePanel)drawPanel();
   else drawHome();
 }else if(state==='fight'){
 function bar(x,y,w,h,value,color,history=0){
   box(x-1,y-2,w+2,h+4,PAGE,INK,1.8);
   if(history>value)rect(x,y,w*clamp(history),h,YELLOW);
   const len=w*clamp(value);
   if(len>1){rect(x,y,len,h,color+'9e');hatch(x+2,y+1,len-2,h-1,color,3.8,2.2)}
 }
 const framing=board>.6&&!focus&&W>H*1.19;
 const bw=framing?min(W*.255,320*s):min(W*.62,530*s),by=small?35:53*s;
 if(framing){c.save();c.translate(W*.20-cx,0)}
 if(board>.6&&battle.active.starPattern&&W>H){
   rect(cx-bw*.5-20*s,by-34*s,bw+40*s,75*s,'#faf6e8df');
 }
 txt(phase2?'녹스   ·   개기 월식':'월식의 기사   녹스',cx,by-19*s,19,INK);
 bar(cx-bw/2,by,bw,7*s,B.hp/380,phase2?'#dc4833':'#a52c26',bossMemory/380);
 for(let d of [-1,1]){diamond(cx+d*(bw/2+9*s),by+3*s,9*s,BLUE,true);line(cx+d*(bw/2+16*s),by+3*s,cx+d*(bw/2+42*s),by+3*s,'#8b7b7477')}

 if(framing)c.restore();
 const phase=battle.phase,t=battle.elapsed,p=battle.player,sector=battle.active.chainPattern?.sector;
 const dodge=['dodge','dodgeIntro','execution'].includes(phase);
 const hpWidth=min(W*.23,216*s),left=max(16,W*.044),bottom=H-32*s;
 const y=touch?by+72*s:bottom-9*s;
 bar(left,y,hpWidth,7*s,P.hp/100,'#ca4342',playerMemory/100);
 txt('HP  '+P.hp+'   /   100     ·     회복약  '+p.items,left,y-15*s,14,INK,'left');
 if(dodge){
   const tag=(demo?'시범   ·   ':practice?'연습   ·   ':'')+(phase2?'Ⅱ':'Ⅰ')+'   /   '+battle.pattern.name;
   txt(tag,framing?W*.2:cx,by+27*s,16,BLUE);
   if(sector){
     // Keep the marks clear of the potion count on narrow touch screens.
     const marksY=touch&&W<480?y+3.5*s:by+52*s;
     for(let i=0;i<5;i++)diamond(cx+22*s*(i-2),marksY,12*s,i<sector.marks?'#c92a2b':INK,i>=sector.marks);
   }
   const hint=battle.hint.textContent;
   if(touch&&W<520){
     const size=clamp(W/24,13,17),lines=[];
     c.font=font(size);
     let line='';
     for(const word of hint.split(' ')){
       const next=line?line+' '+word:word;
       if(line&&c.measureText(next).width>W*.69){lines.push(line);line=word}
       else line=next;
     }
     lines.push(line);
     lines.forEach((row,i)=>label(row,W*.61,H-24-(lines.length-1-i)*size*1.42,size,INK));
   }else if(!small||touch)txt(hint,touch?W*.58:W*.57,H-29*s,min(16,W*(touch?.7:.50)/max(1,hint.length)/s),INK);
   else txt(hint,W-left,bottom,min(16,W*.61/max(1,hint.length)/s),INK,'right');
 }else if(phase==='menu'||phase==='reward'){
   const reward=phase==='reward';
   const line1=practice?'연습 완료   ·   '+battle.pattern.name:reward?'2페이즈   ·   회복약 3개 획득':'반격의 기회';
   txt(line1,cx,H*.68,27,BLUE);
   txt(reward?'눌러서 계속':practice?'눌러서 같은 패턴 다시 연습':(touch?'탭':'J 또는 클릭')+'으로 시작한 뒤 색칠한 칸에서 세 번 공격',cx,H*.76,16);
   if(!reward&&!practice){
     txt((touch?'회복약 사용':'Q   회복약 사용')+'   +12',W-left,H-42*s,16,p.items&&p.hp<100?BLUE:FAINT,'right');
     controls.push(['heal',W-left-56*s,H-42*s,58*s]);
   }
 }else if(phase==='fight'||phase==='impact'){
   const z=min(W/535,H/432,1.38);
   c.save();c.translate(cx,H*.73);c.scale(z,z);c.translate(-320,-287);
   c.textBaseline='alphabetic';battle.drawMeter(c);c.restore();
   txt(phase==='impact'?battle.hint.textContent:'색칠한 칸에 맞춰 '+(touch?'탭':'J 또는 클릭'),cx,H*.56,18,BLUE);
 }
 if(phase==='execution'){
   battle.drawExecution(t);
   c=$('execution').getContext('2d');
 }
 if(touch&&dodge&&battle.phase!=='execution'&&!paused&&!demo)joystick();
 }else{
 const won=state==='won';
 c.globalAlpha=ease((age-.38)/.62);
 rect(0,0,W,H,'#fff9e4d9');txt(won?'월식이 끝났다':'빛이 꺼졌다',cx,H*.435,45,won?BLUE:INK);
 txt(won?'N O X     ·     V A N Q U I S H E D':'남은 녹스 체력   '+B.hp+' / 380',cx,H*.54,17,INK);
 txt('눌러서 다시 도전',cx,H*.7,16,FAINT);c.globalAlpha=1
 }

 if(paused){
 rect(0,0,W,H,'#fff9e4eb');txt('일시 정지',cx,H*.4,34,INK);
 txt('화면을 누르면 계속합니다',cx,H*.54,17,FAINT);
 txt(touch?'홈을 누르면 현재 전투가 종료됩니다':'H  전투 종료 후 홈으로     R  재도전',cx,H*.64,15,BLUE)
 }
 if(state!=='home'){
   const h=touch?42:max(33,36*u),w=touch?51:104*u;
   const y=W<600?50:12;
   button('home','홈',W-w-10,y,w,h,'H');
   if(touch&&state==='fight'&&!paused)button('pause','Ⅱ',W<600?W-61:W-117,W<600?5:y,51,42);
 }
 hud.style.cursor=buttons.some(b=>inside(mouse.x,mouse.y,b))?'pointer':'default';
}

let pointer=null;
function release(){
 keys.clear();
 if(pointer!==null&&hud.hasPointerCapture(pointer))hud.releasePointerCapture(pointer);
 pointer=null;stick.x=stick.y=0;
}
function pause(value){paused=value;release();drawHUD()}
function moveStick(e){
 if(e.pointerId!==pointer)return;
 const ctrl=controls[0];if(!ctrl||ctrl[0]!=='stick')return;
 const x=e.clientX-ctrl[1],y=e.clientY-ctrl[2],n=max(ctrl[3]*.39,Math.hypot(x,y));stick.x=x/n;stick.y=y/n
}
hud.oncontextmenu=e=>e.preventDefault();
function panel(name){
 release();homePanel=homePanel===name?'':name;
 practicePhase=0;drawHUD();
}
function command(id){
 switch(id){
   case 'home':returnHome();break;
   case 'duel':begin();break;
   case 'demo':begin(1,false,true);break;
   case 'pause':pause(true);break;
   case 'close':panel('');break;
   case 'help':case 'practice':panel(id);break;
   case 'phase0':case 'phase1':practicePhase=Number(id.at(-1));break;
   case 'quality':quality=quality>.7?.61:1;resize();if(paused)film(0);break;
   default:if(id.startsWith('train'))begin(Number(id.at(-1))+practicePhase*7,true);
 }
 drawHUD();
}
hud.onpointerdown=e=>{
 e.preventDefault();
 if(e.button!==0)return;
 const button=buttons.find(b=>inside(e.clientX,e.clientY,b));
 if(button){command(button.id);return}
 if(paused){pause(false);return}
 if(homePanel)return;
 for(const [id,x,y,radius] of controls){
   if(Math.hypot(e.clientX-x,e.clientY-y)>radius)continue;
   if(id==='stick'){
     if(pointer!==null)return;
     pointer=e.pointerId;hud.setPointerCapture(pointer);moveStick(e);
   }else act(id);
   return;
 }
 if(state!=='home')act();
};
hud.onpointermove=e=>{
 mouse.x=e.clientX;mouse.y=e.clientY;moveStick(e);
 if(paused)drawHUD();
};
hud.onlostpointercapture=hud.onpointercancel=hud.onpointerup=e=>{if(pointer===e.pointerId){pointer=null;stick.x=stick.y=0}};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.code;
 if(k==='Space'||k==='Home'||k.startsWith('Arrow')||(state==='home'&&k==='Tab'))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyH'||k==='Home'){command('home');return}
 if(k==='KeyG'){command('quality');return}
 if(state==='home'){
   if(k==='Tab'){panel('help');return}
   if(k==='KeyP'){panel('practice');return}
   if(k==='Escape'){panel('');return}
   if(homePanel==='help')return;
   if(/^Digit[1-7]$/.test(k)){
     begin(Number(k.slice(-1))+(e.shiftKey||practicePhase?7:0),true);
     return;
   }
   if(homePanel)return;
   if(k==='Enter'||k==='KeyR'){command('duel');return}
   if(k==='KeyV'){command('demo');return}
   keys.add(k);return;
 }
 if(k==='Escape'&&state==='fight'){pause(!paused);return}
 if(k==='KeyV'&&state!=='fight'){command('demo');return}
 if(k==='KeyR'){command('duel');return}
 if(paused)return;
 if(/^Digit[1-7]$/.test(k)){begin(Number(k.slice(-1))+(e.shiftKey?7:0),true);return}
 if(['Enter','Space','KeyJ'].includes(k))act();
 else if(k==='KeyQ')act('heal');
 else if(!demo)keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{release();if(!test&&state==='fight')pause(true)});
window.addEventListener('resize',resize);
// Keep the pause screen intact on mobile rotation.
window.addEventListener('resize',()=>{release();if(paused){film(0);drawHUD()}});
let last=0;

function advance(dt){
 step(dt);animate(dt);film(dt);drawHUD();
}
function loop(ms){
 const dt=last?min(.05,(ms-last)/1000):.016;last=ms;
 if(!paused)advance(dt);
 requestAnimationFrame(loop);
}
await document.fonts.load(font(28),'월식의 성채').catch(()=>{});
resize();

returnHome();
advance(.016);
$('loading').remove();
if(test)window.trial={P,B,begin,act,keys,step,advance,animate,film,drawHUD,resize,battle,
 get bounds(){return arenaView},
 get status(){return {state,phase:battle.phase,turn:battle.turn,board,focus,seated,age,hp:P.hp,boss:B.hp,phase2,paused,homePanel,practicePhase,practice,demo:!!demo}}};
else requestAnimationFrame(loop);
window.done=true;
})().catch(e=>{
 console.error(e.stack);
 document.getElementById('loading').textContent='공책을 펼치지 못했어요. 새로고침해 주세요.';
});
