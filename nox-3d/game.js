// NOX   ·   Court of the Eclipse
// Metres, seconds. The stage, fighters and effects all share the same world.
(async function(){
'use strict';
const T=THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), PI=Math.PI, TAU=2*PI,
 {sin,cos,sqrt,abs,min,max,pow,atan2}=Math, clamp=(x,l=0,h=1)=>max(l,min(h,x)),
 mix=(a,b,k)=>a+(b-a)*k, ease=x=>clamp(x)**2*(3-2*clamp(x)), ang=a=>atan2(sin(a),cos(a)),
 face=(a,b)=>atan2(b.x-a.x,b.z-a.z), dir=a=>V(sin(a),0,cos(a));
let seed=79883;
const rnd=(a=0,b=1)=>mix(a,b,((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const $=id=>document.getElementById(id), world=$('world'),hud=$('hud'), pen=hud.getContext('2d'),
 touch=matchMedia('(pointer:coarse)').matches,test=new URLSearchParams(location.search).get('noxQA')==='deterministic',
 reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const r=new T.WebGLRenderer({canvas:world,antialias:false,powerPreference:'high-performance'});
const scene=new T.Scene(), camera=new T.PerspectiveCamera(46,1,.055,155);
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.14;
let W,H,quality=touch?.77:1, time=0, flash=0, quake=0, phase2=false, state='ready', age=0;
const add=(parent,obj,x=0,y=0,z=0)=>{parent.add(obj);obj.position.set(x,y,z);return obj},
 group=(p,...args)=>add(p,new T.Group(),...args),
 mesh=(p,g,m,...args)=>add(p,new T.Mesh(g,m),...args),
 basic=(color,props={})=>new T.MeshBasicMaterial({color,...props}),
 pbr=(color,metalness=0,roughness=.75,props={})=>new T.MeshStandardMaterial({color,metalness,roughness,...props}),
 cylinder=(a,b,h,n=10)=>new T.CylinderGeometry(a,b,h,n), box=(...args)=>new T.BoxGeometry(...args);
const loader=new T.TextureLoader();
async function texture(key,srgb=false){
 const t=await loader.loadAsync('data:image/jpeg;base64,'+NoxData[key]);
 if(srgb)t.colorSpace=T.SRGBColorSpace;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
}
const [knight,stone,norm,rough,bricks,stoneN,skyMap]=await Promise.all([
 new GLTFLoader().parseAsync(Uint8Array.from(atob(NoxData.heromodel),c=>c.charCodeAt(0)).buffer,''),
 texture('roadbaseColor',true),texture('roadnormal'),texture('roadroughness'),
 texture('wallbaseColor',true),texture('wallnormal'),texture('skybackground',true)]);
delete window.NoxData;
// Keep the full sky for the backdrop, but prefilter only a small lighting probe.
const probe=document.createElement('canvas');probe.width=512;probe.height=256;
probe.getContext('2d').drawImage(skyMap.image,0,0,512,256);
scene.environment=new T.CanvasTexture(probe);
scene.environment.colorSpace=T.SRGBColorSpace;
scene.environment.mapping=T.EquirectangularReflectionMapping;scene.environmentIntensity=.58;
const yieldFrame=()=>new Promise(ok=>requestAnimationFrame(()=>setTimeout(ok,0)));
for(const t of [stone,norm,rough,bricks,stoneN,skyMap]){
 r.initTexture(t);await yieldFrame();
}
scene.fog=new T.FogExp2(0x56667b,.033);
const fogBase=new T.Color(0x56667b);
const sky=mesh(scene,new T.SphereGeometry(117,48,32),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{cloud:{value:skyMap},storm:{value:0},blood:{value:0}},
 vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;uniform sampler2D cloud;uniform float storm,blood;
 void main(){
  vec3 d=normalize(v);vec2 uv=vec2(atan(d.z,d.x)/6.283+.5,.515+asin(abs(d.y))/3.14159);
  float n=texture2D(cloud,uv).g;
  vec3 sun=normalize(vec3(-.061,.252,-1.));
  float dist=length(d-sun);
  vec3 cold=mix(vec3(.27,.36,.46),vec3(.02,.036,.068),smoothstep(-.09,.47,d.y));
  vec3 col=cold*(.31+n*1.48)+vec3(.035,.045,.06)+storm*.65;
  vec3 fire=mix(vec3(1.,.59,.29),vec3(1.,.095,.023),blood);
  col+=fire*(.7+n)*(.56*exp(-dist*6.)+2.3*exp(-abs(dist-.086)*68.));
  col=mix(vec3(.031,.027,.04)+n*.032,col,smoothstep(.081,.085,dist));
  col+=fire*3.5*exp(-abs(dist-.084)*520.);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}));
const sun=add(scene,new T.DirectionalLight(0xffdeb5,3.9),-7,15,-12);
sun.castShadow=true;sun.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);
Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.3,far:56});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00036;sun.shadow.normalBias=.023;
const fill=add(scene,new T.HemisphereLight(0xc1defa,0x706056,1.06));
const rim=add(scene,new T.DirectionalLight(0xacd9ff,2.26),8,5,2);
const pulse=add(scene,new T.PointLight(0xff8b38,0,9));
function canvasTexture(draw,n=128){
 const c=document.createElement('canvas');c.width=c.height=n;draw(c.getContext('2d'),n);
 return new T.CanvasTexture(c);
}
const haze=canvasTexture((c,n)=>{const g=c.createRadialGradient(64,64,0,64,64,64);
 for(const [d,a] of [[0,1],[.1,.64],[.24,.29],[.51,.087],[1,0]])g.addColorStop(d,'rgba(255,255,255,'+a+')');
 c.fillStyle=g;c.fillRect(0,0,n,n)});
function glow(parent,color,x,y,z,size,alpha){
 const sprite=add(parent,new T.Sprite(new T.SpriteMaterial({map:haze,color,transparent:true,opacity:alpha,blending:T.AdditiveBlending,depthWrite:false})),x,y,z);
 sprite.scale.setScalar(size);return sprite;
}
// A mirrored camera supplies the cold sky, architecture, torches and the two fighters.
const mirror=new T.PerspectiveCamera(), reflected=new T.WebGLRenderTarget(512,288);
const floorMat=pbr(0x717988,.22,.72,{map:stone,normalMap:norm,roughnessMap:rough});
for(const map of [stone,norm,rough])map.repeat.set(10,10);
floorMat.normalScale.set(.58,.58);
const floor=mesh(scene,new T.PlaneGeometry(44,44),floorMat);floor.rotation.x=-PI/2;floor.receiveShadow=true;
const floorUniforms={wetView:{value:new T.Matrix4()},wetColor:{value:reflected.texture},
 clock:{value:0},wet:{value:1},footA:{value:V()},footB:{value:V()}};
floorMat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,floorUniforms);
 s.vertexShader='varying vec3 wPos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nwPos=(modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader=`varying vec3 wPos;uniform sampler2D wetColor;uniform mat4 wetView;uniform float clock,wet;uniform vec3 footA,footB;\n`+
 s.fragmentShader.replace('#include <opaque_fragment>',`
 vec4 projected=wetView*vec4(wPos,1.);
 vec2 re=projected.xy/projected.w*.5+.5;
 float pools=texture2D(roughnessMap,vMapUv*.31).r;
 float puddle=1.-smoothstep(.47,.74,pools);
 vec2 ripple=texture2D(normalMap,vMapUv*1.9+clock*.004).rg-.5;
 vec2 cell=wPos.xz*1.44;
 vec2 delta=fract(cell)-.5;
 float a=fract(sin(dot(floor(cell),vec2(41.1,57.2)))*13037.);
 float phase=fract(clock*1.75+a*12.);
 float ring=length(delta-vec2(a-.5,fract(8.*a)-.5)*.38)-phase*.29;
 float rippleMask=(1.-smoothstep(.003,.022,abs(ring)))*(1.-phase)*smoothstep(.53,.97,a);
 vec2 off=(texture2D(normalMap,vMapUv).xy-.5)*vec2(.05,.24)*(.8-puddle*.66)+ripple*.016+rippleMask*delta*.084;
 vec3 puddleView=texture2D(wetColor,vec2(1.-re.x,re.y)+off).rgb;
 float fres=pow(1.-normalize(cameraPosition-wPos).y,2.);
 float aoA=smoothstep(.0,.79,length(wPos.xz-footA.xz));
 float aoB=smoothstep(.0,1.28,length(wPos.xz-footB.xz));
 outgoingLight=mix(outgoingLight,puddleView,(.1+.67*fres)*(.23+.77*puddle)*wet);
 outgoingLight+=rippleMask*.25;
 outgoingLight*=.24+.76*min(aoA,aoB);
 #include <opaque_fragment>`);
};
// Batch the stonework by material. UV lengths are measured in metres.
const masonry=pbr(0x979eaa,0,.94,{map:bricks,normalMap:stoneN}), trim=pbr(0x646876,.08,.64,{map:bricks}),
 dark=pbr(0x252932,.18,.69),iron=pbr(0x443828,.77,.4),brass=pbr(0xb89958,.7,.34),
 ember=basic(0xffbd66),ash=pbr(0x323c3e), batches=new Map();
function bake(geo,mat,x,y,z,ax=0,ay=0,az=0){
 if(geo.index)geo=geo.toNonIndexed();
 geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(ax,ay,az,'YXZ'))).translate(x,y,z);
 if(mat.map){
 const pos=geo.attributes.position,uv=geo.attributes.uv,normal=geo.attributes.normal;
 for(let i=0;i<pos.count;i++){
 const a=abs(normal.getX(i)),b=abs(normal.getY(i)),c=abs(normal.getZ(i));
 uv.setXY(i,(a>c?pos.getZ(i):pos.getX(i))*.29,(b>.7?(a>c?pos.getX(i):pos.getZ(i)):pos.getY(i))*.29);
 }}
 if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(geo);
}
function beam(a,b,rad,m,tip=rad,n=7){
 const g=cylinder(tip,rad,a.distanceTo(b),n);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1),b.clone().sub(a).normalize()));
 bake(g,m,...a.clone().lerp(b,.5).toArray());
}
function tower(x,z,w,h,spire){
 bake(cylinder(w*.86,w,h,9),masonry,x,h*.5-1,z);
 for(const y of [h*.52,h-1,h-.59])bake(cylinder(w*.99,w*.95,.36,9),trim,x,y,z);
 if(spire){
 bake(cylinder(.025,w*1.01,w*4,9),dark,x,h+w*2-.42,z);
 bake(cylinder(.025,.08,2.4,6),iron,x,h+w*4,z);
 }
 for(let i=0;i<9;i++){
 const a=i*TAU/9;
 if(!spire||i%3===0)bake(box(w*.37,rnd(.65,1.6),w*.37),trim,x+sin(a)*w*.82,h-.28,z+cos(a)*w*.82,0,a);
 if(i%2)bake(box(.14,1.5,.11),rnd()<.52?ember:dark,x+sin(a)*w*.89,h-3,z+cos(a)*w*.89,0,a);
 }
}
const fires=[], banners=[];
function brazier(x,z){
 bake(cylinder(.44,.64,1.15,8),trim,x,.57,z);
 bake(cylinder(.57,.24,.46),iron,x,1.27,z);
 for(let i=0;i<8;i++){const a=i*PI*.25;bake(cylinder(.012,.06,.47,4),iron,x+sin(a)*.48,1.53,z+cos(a)*.48,0,a,.14)}
 // Keep moving light on the dais and nearest arch. Distant torches use a baked pool.
 const light=(Math.abs(x)<4&&z<0)?add(scene,new T.PointLight(0xff6924,17,12,2),x,2,z):null;
 if(!light){
   const pool=mesh(scene,new T.PlaneGeometry(10,10),basic(0xff662e,{map:haze,
     blending:T.AdditiveBlending,transparent:true,opacity:.45,depthWrite:false}),x,.009,z);
   pool.rotation.x=-PI/2;
 }
 const flame=glow(scene,0xff7425,x,1.96,z,5,.9);
 fires.push({x,z,light,flame});
}
function tree(x,y,z,h){
 function branch(a,d,n,radius){
 const b=a.clone().add(d);beam(a,b,radius,dark,radius*.56,5);
 if(n)for(let j=0;j<2;j++)branch(b,d.clone().multiplyScalar(.64).add(V(rnd(-1,1),rnd(-.33,.62),rnd(-1,1)).multiplyScalar(d.length()*.46)),n-1,radius*.57);
 }
 branch(V(x,y,z),V(.22,h*.34,.12),5,.32);
}
function arch(a,rad,w,H,broken){
 const pt=(x,y,z=0)=>V(x*cos(a)+(rad+z)*sin(a),y,x*sin(a)-(rad+z)*cos(a));
 function block(x,y,z,width,h,dep,m,tilt=0){bake(box(width,h,dep),m,...pt(x,y,z).toArray(),0,-a,tilt)}
 for(let sign of [-1,1]){
 const x=w*sign,h=broken&&sign===1?H*.55:H;
 block(x,h/2,0,1.22,h,1.56,masonry);
 for(const side of [-.46,0,.46])bake(cylinder(.13,.19,h,7),trim,...pt(x+side,h/2,-.76).toArray());
 for(const y of [.24,.63,h-.46,h-.13])block(x,y,0,1.67,.26,2,trim);
 block(x,h+1,0,1.08,2.35,1.18,masonry);
 if(!broken){
 bake(cylinder(.035,.76,3.6,4),trim,...pt(x,h+3.75,0).toArray(),0,-a+PI/4);
 for(let j=0;j<3;j++)block(x,h+1.25+j*.31,0,1.4,.1,1.46,trim);
 }
 const point=t=>pt(sign*w*(2*cos(t)-1),H+2*w*sin(t),0);
 for(let i=0;i<(broken?(sign>0?0:4):13);i++){
 const u=i*PI/39,v=(i+1)*PI/39;
 const mid=point((u+v)*.5),len=point(u).distanceTo(point(v));
 bake(box(len*.98,.69,1.1),masonry,...mid.toArray(),0,-a,sign*(PI*.5+(u+v)*.5));
 beam(point(u).add(pt(0,0,-.58).sub(pt(0,0))),point(v).add(pt(0,0,-.58).sub(pt(0,0))),.115,trim);
 }
 if(!broken&&sign<0){
 const flag=mesh(scene,new T.PlaneGeometry(1.38,4.2,8,18),pbr(0x691f20,.08,.9,{side:T.DoubleSide}),...pt(x,h-1.8,-1.06).toArray());
 flag.rotation.y=-a; banners.push(flag);
 }
 }
}
for(let i=0;i<48;i++){
 const a=i*TAU/48+.03,rad=rnd(30,57),h=rnd(7,27);
 if(abs(ang(a))>.23)tower(sin(a)*rad,-cos(a)*rad,rnd(1.3,3.2),h,i%4!==2);
}
for(let i=0;i<16;i++){
 const a=i*TAU/16,rad=16;
 arch(a,rad,rad*Math.tan(PI/16)*.99,i===0?8.2:rnd(4.7,7.3),i%4===2);
 if(i%2)tree(sin(a)*19,0,-cos(a)*19,rnd(6,11));
 if(i%4===1||i%4===3)tower(sin(a)*21,-cos(a)*21,2.18,rnd(8,15),true);
 if(i%2===0)for(let s of [-1,1]){const d=a+s*.238;brazier(sin(d)*12.9,-cos(d)*12.9)}
 for(let j=0;j<9;j++){
 const t=a+j*TAU/144;
 bake(box(.53,.24,.56),trim,12.22*sin(t),.045,-12.22*cos(t),0,-t);
 if(i%4!==0) bake(box(.87,rnd(1.85,3.08),1.48),masonry,17.32*sin(t),.36,-17.32*cos(t),0,-t);
 }
}
for(let i=0;i<1050;i++){
 const a=rnd(0,TAU),rad=rnd(11.6,18),size=rnd(.025,.36)*(rad>13?2.6:.74);
 bake(new T.DodecahedronGeometry(size),i%3?trim:ash,rad*sin(a),rnd(-.38,.22)*size,rad*cos(a),a,rad,0);
}
// The three stone risers stop clear of the back edge of the combat rectangle.
const throneZ=-4.45, dais=.84;
for(let i=0;i<4;i++){
 const w=6.4-i*.72,d=5.6-i*.72,y=.21*i;
 bake(box(w,.205,d),trim,0,y+.1,throneZ);
 bake(box(w+.06,.038,d+.06),i===3?brass:dark,0,y+.19,throneZ);
}
bake(box(2.34,.77,1.35),dark,0,dais+.39,throneZ-.16);
bake(box(2.44,.08,1.42),brass,0,1.59,throneZ-.14);
bake(box(2.16,.1,1.28),iron,0,1.67,throneZ-.12);
bake(box(1.79,.21,.65),trim,0,.95,throneZ+1.03);
bake(box(1.83,.038,.69),brass,0,1.071,throneZ+1.03);
for(let i=-5;i<=5;i++){
 const h=4.38-.235*abs(i),x=i*.22;
 bake(box(.215,h,.34),i%2?dark:trim,x,dais+h/2,throneZ-.7);
 bake(cylinder(0,.16,.7,4),brass,x,dais+h+.32,throneZ-.7,0,PI/4);
}
for(const s of [-1,1]){
 const x=s*1.09;
 bake(box(.4,1.49,1.82),trim,x,1.54,throneZ-.05);
 bake(box(.48,.085,1.89),brass,x,2.29,throneZ-.05);
 for(const z of [-.76,.7]){
 const h=z>0?1.46:3.54;
 bake(cylinder(.15,.21,h,8),iron,x,dais+h/2,throneZ+z);
 for(const y of [dais+.1,dais+h-.17,dais+h])bake(cylinder(.234,.23,.08,8),brass,x,y,throneZ+z);
 bake(cylinder(0,.2,z>0?.3:1.1,6),brass,x,dais+h+(z>0?.15:.55),throneZ+z);
 }
 for(const k of [0,.13])beam(V(x,3.61+k,throneZ-.47),V(0,4.89+k,throneZ-.47),.055,brass);
 brazier(s*3.55,throneZ+.5);
}
bake(new T.TorusGeometry(.78,.034,6,52),brass,0,3.47,throneZ-.42);
glow(scene,0xff6a27,0,3.5,throneZ-.3,4.7,.56);
for(const [mat,geos] of batches){
 const obj=mesh(scene,mergeGeo(geos),mat);obj.receiveShadow=true;obj.castShadow=mat!==ember;
}
batches.clear();
// Cut a small window behind the camera target instead of letting a wall block the duel.
const cutaway={value:V()};
for(const m of [trim,masonry,dark,iron,ember,ash]){
 m.onBeforeCompile=shader=>{
  shader.uniforms.eyePoint=cutaway;
  shader.vertexShader='varying vec3 wallPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallPoint=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader='uniform vec3 eyePoint;varying vec3 wallPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(length(wallPoint-eyePoint)<3.4)discard;');
 }
}

const steel=pbr(0xadc3d5,.86,.22),black=pbr(0x181e28,.81,.33),gold=pbr(0xd7ab61,.8,.29);
const bladeEdge=basic(0xffde9c),rune=basic(0xff5934),red=pbr(0xab1521,.04,.71,{side:T.DoubleSide});
function blade(holder,boss){
 const grip=group(holder);
 mesh(grip,cylinder(.026,.027,.46),black,0,-.04);
 for(let i=0;i<6;i++)mesh(grip,cylinder(.029,.029,.012),gold,0,-.21+i*.054);
 mesh(grip,new T.OctahedronGeometry(.063),gold,0,-.29);
 const length=boss?1.83:1.37, width=boss?.123:.058;
 const shape=new T.Shape();shape.moveTo(-width,.14);shape.lineTo(-width*.79,length-.18);
 shape.lineTo(0,length);shape.lineTo(width*.79,length-.18);shape.lineTo(width,.14);
 const main=mesh(grip,new T.ExtrudeGeometry(shape,{depth:.02,bevelThickness:.011,bevelSize:.014,bevelSegments:1}),boss?black:steel,0,0,-.01);
 main.geometry.clearGroups();
 mesh(grip,box(.013,length-.42,.047),boss?rune:brass,0,length*.5);
 for(let s of [-1,1]){
 const edge=mesh(grip,box(.011,length-.32,.025),boss?steel:bladeEdge,s*width*.973,length*.5-.02);
 edge.rotation.z=s*width*.21/(length-.32);
 const guard=mesh(grip,box(.246,.048,.057),gold,s*.12,.139);guard.rotation.z=-s*.24;
 if(boss)for(let j=0;j<5;j++)mesh(grip,box(.014,.065,.049),rune,s*.028,.33+j*.112).rotation.z=-s*.71;
 }
 mesh(grip,new T.OctahedronGeometry(.092),brass,0,.15);
 mesh(grip,new T.OctahedronGeometry(.051),rune,0,.15,.066);
 return {grip,length};
}
const mantle=canvasTexture((c,n)=>{
 c.fillStyle='#263344';c.fillRect(0,0,n,n);c.strokeStyle='#ad966a';c.lineWidth=4;
 c.strokeRect(15,-30,n-30,n+5);c.lineWidth=1;c.strokeRect(21,-20,n-42,n-13);
 c.translate(n/2,n*.45);c.lineWidth=4;
 for(let j=0;j<2;j++){c.beginPath();c.arc(0,0,68+j*10,0,TAU);c.stroke()}
 for(let i=0;i<12;i++){
 c.rotate(PI/6);c.beginPath();c.moveTo(-9,77);c.lineTo(0,i%3?97:143);c.lineTo(9,77);c.stroke()}
 c.fillStyle='#b9a16b';c.beginPath();c.arc(0,0,48,0,TAU);c.fill();c.fillStyle='#263344';c.beginPath();c.arc(12,-6,43,0,TAU);c.fill();
 for(let i=0;i<16000;i++){c.fillStyle='rgba(0,0,0,'+rnd(.06,.53)+')';c.fillRect(rnd(-256,256),rnd(-256,280),1.3,3)}
},512);mantle.colorSpace=T.SRGBColorSpace;
const capeMat=pbr(0xffffff,.05,.91,{map:mantle,side:T.DoubleSide});
function makeFighter(boss){
 const root=group(scene),roll=group(root,0,.86),body=group(roll,0,-.86);
 root.scale.setScalar(boss?1.69:1);
 const model=add(body,cloneRig(knight.scene)),bone=k=>model.getObjectByName(k);
 const skin=bone('body');skin.material=skin.material.clone();
 skin.material.color.set(boss?0x928796:0xd3d0ca);skin.material.metalness=.8;skin.material.roughness=.78;
 model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=o.receiveShadow=true}});
 const anim=new T.AnimationMixer(model),acts=['Idle','Run','Walk'].map(name=>anim.clipAction(knight.animations.find(c=>c.name===name)).play());
 // Keep procedural offsets separate from the mixer's cached animation tracks.
 const poseBase=[];
 model.traverse(o=>{if(o.isBone)poseBase.push([o,o.quaternion.clone()])});
 for(const s of [-1,1]){
 const arm=bone(s<0?'upperarm_R':'upperarm_L');
 const plate=group(arm,0,.038,0);
 for(let layer=0;layer<(boss?3:2);layer++){
 const size=(boss?.17:.136)-layer*.012;
 const shell=mesh(plate,new T.SphereGeometry(size,16,8,0,TAU,0,1.46),layer===1?black:boss?iron:steel,0,.042*layer);
 shell.rotation.x=PI;shell.scale.y=.65;
 const lip=mesh(plate,new T.TorusGeometry(size,.009,5,22),gold,0,.042*layer-.012);
 lip.rotation.x=PI/2;
 }

 }
 const head=bone('head');
 if(boss){
 const crown=group(head,0,.091,.012);
 for(let i=0;i<9;i++){
 const a=i*TAU/9;
 const spike=mesh(crown,cylinder(.001,.036,i%3===0?.248:.143,5),black,.119*sin(a),.094,.12*cos(a));
 spike.rotation.order='YXZ';spike.rotation.set(.34,a,0);
 }
 mesh(crown,cylinder(.148,.134,.046,12),gold,0,.019);
 for(const s of [-1,1]){
 let horn=mesh(crown,cylinder(.007,.049,.26,6),brass,s*.17,.095,0);horn.rotation.z=-s*.47;
 const eye=mesh(head,box(.098,.014,.022),rune,s*.043,.047,.152);eye.rotation.z=s*.15;
 }
 glow(head,0xff1d06,0,.054,.17,.56,.7);
 for(let j=0;j<3;j++){
 const wrap=mesh(bone('neck'),new T.TorusGeometry(.162+j*.018,.054,8,24),red,0,.01-j*.022,.01);
 wrap.rotation.set(1.41,.1*j,.2);
 }
 }
 const cloth=mesh(body,new T.PlaneGeometry(1,1,18,25),boss?red:capeMat);cloth.frustumCulled=false;cloth.castShadow=true;
 const sword=blade(body,boss);
 body.traverse(o=>{if(o.isMesh&&!o.isSprite)o.castShadow=true});
 const silk=boss?mesh(body,new T.PlaneGeometry(1,1,18,25),red):null;
 if(silk)silk.frustumCulled=false;
 // Short, time-limited ribbon with a bright cutting edge.
 const tint=boss?0xff6329:0xffe2b8;
 const trailG=new T.BufferGeometry(),buf=new Float32Array(6*13),idx=[];
 for(let i=0;i<24;i+=2)idx.push(i,i+1,i+2,i+2,i+1,i+3);
 trailG.setIndex(idx);trailG.setAttribute('position',new T.BufferAttribute(buf,3));
 const texcoords=[];for(let i=0;i<=12;i++)texcoords.push(i/12,0,i/12,1);
 trailG.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));
 const trail=mesh(scene,trailG,new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{tint:{value:new T.Color(tint)},gain:{value:0}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float gain;
  void main(){float fade=pow(1.-v.x,2.)*gain;
  float wave=pow(v.y,3.)*.83+smoothstep(.92,.94,v.y)+.13*step(.53,v.y);
  gl_FragColor=vec4(tint*2.4+vec3(.65)*step(.94,v.y),wave*fade);}`
 }));trail.frustumCulled=false;
 return {boss,poseBase,root,roll,body,bone,model,anim,acts,cloth,silk,...sword,trail,buf,pos:root.position,tip:V(),
  hp:boss?380:100,yaw:0,move:0,hit:0,turn:0};
}
const P=makeFighter(false),B=makeFighter(true);
function pointBone(a,b,offset){
 const start=a.getWorldPosition(V()),d=b.getWorldPosition(V()).sub(start).normalize();
 const q=a.parent.getWorldQuaternion(new T.Quaternion()),iw=q.clone().invert();
 const rot=new T.Quaternion().setFromUnitVectors(d,offset.normalize());
 a.quaternion.premultiply(iw.multiply(rot).multiply(q));a.updateWorldMatrix(false,true);
}
function fabric(f,cloth,offset){
 const attr=cloth.geometry.attributes.position;
 const neck=f.body.worldToLocal(f.bone('neck').getWorldPosition(V()));
 for(let i=0;i<attr.count;i++){
 const u=i%19/18-.5,v=Math.floor(i/19)/25,k=sin(7*u+1.4*sin(v*3.7-time*2.4)),flap=sin(v*9-time*5+offset);
 const rag=.025*sin(i%19*81.1)*v**8;
 if(f.boss){
 attr.setXYZ(i,neck.x+.09+v*(offset?1.28:1.41),neck.y+.012+u*(offset?.093:.174)-.27*v+v*.21*flap+rag,
   neck.z-.18-v*(.45+offset*.36)+.115*v*sin(v*12-time*3)+u*.055);
 }else{
 attr.setXYZ(i,neck.x*(1-v)+u*(.48+.43*v)+v*v*.24+flap*v*.08,neck.y-.016-v*(1.19-.21*f.move)+rag+v*.044*flap,
   min(neck.z-.184,-.13-.207*ease(v*4))-.063*(1-cos(v*PI))-.39*f.move*v-.046*k-.032*sin(24*u+v*4)+.12*u*u);
 }
 }
 attr.needsUpdate=true;cloth.geometry.computeVertexNormals();
}
function pose(f,dt,swing,pitch,reach,energy,rolling,guard){
 const {body,root,roll,acts,anim,bone,grip,boss}=f;
 root.rotation.y=f.yaw;
 const run=clamp(f.move),walk=boss?run:0;
 acts[0].setEffectiveWeight(1-run);acts[1].setEffectiveWeight(boss?0:run);acts[2].setEffectiveWeight(walk);
 for(const [joint,q] of f.poseBase)joint.quaternion.copy(q);
 const moving=!boss&&run>.1&&rolling===0;
 const walkAngle=moving?ang(atan2(stickMove.x,stickMove.z)-f.yaw):0;
 const reverse=abs(walkAngle)>PI*.55;
 acts[1].timeScale=reverse?-1.25:1.25;acts[2].timeScale=1.17;anim.update(dt);
 for(const [joint,q] of f.poseBase)q.copy(joint.quaternion);
 const lean=clamp(ang(walkAngle+(reverse?PI:0)),-1.02,1.02)*run;
 bone('pelvis').rotation.y+=lean;bone('spine1').rotation.y-=lean*.92;
 roll.rotation.x=rolling*TAU-(f.hit*.48);
 roll.position.y=.86-.27*sin(rolling*PI);
 if(f.hp<=0){
 const drop=ease((age-.08)/.91);
 roll.rotation.x=-drop*1.51;
 roll.position.y=mix(.86,.215,drop);
 roll.rotation.z=.22*sin(PI*drop);
 }else roll.rotation.z=0;
 const stance=(1-run)*(1-sin(PI*rolling));
 // Split stance and flexed knees, blended back to the captured gait in motion.
 for(const side of ['L','R']){
 const sign=side==='L'?1:-1;
 const leg=bone('thigh_'+side),knee=bone('shin_'+side),foot=bone('foot_'+side);
 function flex(part,x,z){
 const inv=body.getWorldQuaternion(new T.Quaternion()).invert().multiply(part.parent.getWorldQuaternion(new T.Quaternion()));
 const turn=new T.Quaternion().setFromEuler(new T.Euler(x*stance,0,z*stance));
 part.quaternion.premultiply(inv.clone().invert().multiply(turn).multiply(inv));
 }
 flex(leg,-.22-.24*sign-.16*reach,sign*.19);
 flex(knee,.43+.28*reach,0);
 flex(foot,-.21+.24*sign-.12*reach,-sign*.19);
 }
 roll.position.y-=stance*(.049+.044*reach)*Number(f.hp>0);
 bone('spine2').rotation.y+=.18+.44*sin(swing)+.22*guard;
 bone('spine1').rotation.x+=.27*reach+.44*sin(PI*rolling);
 if(rolling>0){bone('thigh_L').rotation.x+=sin(PI*rolling)*.8;bone('thigh_R').rotation.x+=sin(PI*rolling)*.9}
 body.updateWorldMatrix(true,true);
 // Seat the pelvis behind the knees. Blend back to the walk clip as he rises.
 if(boss&&seated>0){
   for(const side of ['L','R']){
     const thigh=bone('thigh_'+side),shin=bone('shin_'+side),foot=bone('foot_'+side);
     const a=thigh.quaternion.clone(),b=shin.quaternion.clone(),sign=side==='L'?1:-1;
     pointBone(thigh,shin,V(sign*.52,-.08,1).applyQuaternion(qBody()));
     pointBone(shin,foot,V(.14*sign,-1,.26).applyQuaternion(qBody()));
     thigh.quaternion.slerp(a,1-seated);shin.quaternion.slerp(b,1-seated);
   }
   body.updateWorldMatrix(true,true);
 }
 function qBody(){return body.getWorldQuaternion(new T.Quaternion())}
 const arm=bone('upperarm_R'),elbow=bone('forearm_R'),hand=bone('hand_R');
 const local=V(sin(swing)*cos(pitch),sin(pitch),cos(swing)*cos(pitch));
 const q=body.getWorldQuaternion(new T.Quaternion());
 pointBone(arm,elbow,V(-.33+local.x*reach,-.86+reach*(.8+local.y),.14+reach*local.z*.8).applyQuaternion(q));
 pointBone(elbow,hand,V(-.31*(1-reach)+local.x*.71,.04+local.y*.78,1-.56*abs(local.x)).applyQuaternion(q));
 pointBone(bone('upperarm_L'),bone('forearm_L'),V(.32+.48*reach,-.84,.12+guard*.53).applyQuaternion(q));
 pointBone(bone('forearm_L'),bone('hand_L'),V(-.54,.33+guard*.44,.82).applyQuaternion(q));
 if(boss&&seated>0){
   for(const side of ['L','R']){
     const upper=bone('upperarm_'+side),lower=bone('forearm_'+side),sign=side==='L'?1:-1;
     const a=upper.quaternion.clone(),b=lower.quaternion.clone();
     pointBone(upper,lower,V(.74*sign,-1,.1).applyQuaternion(q));
     pointBone(lower,bone('hand_'+side),V(.21*sign,-.24,1).applyQuaternion(q));
     upper.quaternion.slerp(a,1-seated);lower.quaternion.slerp(b,1-seated);
   }
   body.updateWorldMatrix(true,true);
 }
 grip.position.copy(body.worldToLocal(hand.getWorldPosition(V()))).addScaledVector(local,.045);
 grip.quaternion.setFromEuler(new T.Euler(PI/2-pitch,swing,0,'YXZ'));
 grip.rotateY(.23+reach*.78);
 grip.updateMatrixWorld(true);f.tip.set(0,f.length,0).applyMatrix4(grip.matrixWorld);
 const base=grip.getWorldPosition(V());
 const arr=f.buf;
 const stride=clamp(Math.round(dt*86),1,12);
 arr.copyWithin(stride*6,0);
 base.lerp(f.tip,.18).toArray(arr,0);f.tip.toArray(arr,3);
 for(let j=1;j<stride;j++)for(let k=0;k<6;k++)arr[j*6+k]=mix(arr[k],arr[stride*6+k],j/stride);
 if(energy<.01||dt>.096)for(let j=1;j<=12;j++)arr.copyWithin(j*6,0,6);
 f.trail.visible=energy>.01&&f.hp>0;f.trail.material.uniforms.gain.value=energy*.93;
 f.trail.geometry.attributes.position.needsUpdate=true;
 fabric(f,f.cloth,0);if(f.silk)fabric(f,f.silk,1);
}

// Flame tongues, ash, ground mist, rain and transient impacts.
const drops=touch?630:1480, rainGeo=new T.BufferGeometry(), rainArray=new Float32Array(drops*6);
rainGeo.setAttribute('position',new T.BufferAttribute(rainArray,3));
for(let i=0;i<drops;i++)rainArray.set([rnd(-15,15),rnd(0,13),rnd(-15,15)],i*6);
const rain=add(scene,new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xc7e0ff,transparent:true,opacity:.136,depthWrite:false})));
rain.frustumCulled=false;
const drift=Array.from({length:36},(_,i)=>{
 const a=i*TAU/36,rad=rnd(12.7,22);
 const o=glow(scene,0xb7c6d2,rad*sin(a),rnd(.1,2),rad*cos(a),1,rnd(.16,.42));
 o.scale.set(rnd(9,21),rnd(1.9,4.9),1);return {o,x:o.position.x};
});
const fireMesh=new T.InstancedMesh(new T.OctahedronGeometry(1),basic(0xffffff),fires.length*26);
scene.add(fireMesh);fireMesh.frustumCulled=false;
const dummy=new T.Object3D();
for(let i=0;i<fireMesh.count;i++)fireMesh.setColorAt(i,new T.Color(i%3?0xffa042:0xffe3a1).multiplyScalar(2.5));
function weather(dt){
 for(let i=0;i<rainArray.length;i+=6){
 let y=rainArray[i+1]-dt*13.8;
 if(y<0){y+=13;rainArray[i]=rnd(-15,15)}
 const x=rainArray[i]+=dt*2.5;
 rainArray[i+1]=y;rainArray[i+3]=x-.052;rainArray[i+4]=y+.291;rainArray[i+5]=rainArray[i+2];
 }
 rainGeo.attributes.position.needsUpdate=true;
 drift.forEach(({o,x},i)=>o.position.x=x+3.3*sin(time*.19+i));
 fires.forEach(({x,z,light,flame},i)=>{
 const k=sin(i+time*17)*.07+cos(time*9+i*13)*.12;
 if(light)light.intensity=42+72*k;flame.material.opacity=.95+k;
 for(let j=0;j<26;j++){
 const t=(j*.618+time*(1.16+.16*cos(j)))%1,s=j%5===0?.014:.156*(1-t);
 dummy.position.set(x+.274*cos(j*41+i)*(1-t)+t*t*.34,1.48+t*(j%5===0?2.5:.86),z+.205*sin(j*16+i)*(1-t));
 dummy.rotation.z=-t*.44;dummy.scale.set(s,.028+s*2.63,s);dummy.updateMatrix();
 fireMesh.setMatrixAt(i*26+j,dummy.matrix);
 }
 });
 fireMesh.instanceMatrix.needsUpdate=true;
 banners.forEach((flag,j)=>{const pos=flag.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
 const u=(i%9)/8,v=Math.floor(i/9)/18;
 pos.setXYZ(i,(u-.5)*1.38+v*v*.23*sin(time+j),2.1-v*4.2+v**12*.31*sin(u*37+j),.062*sin(u*18)+v*(.16*sin(v*5-time*3+j)+.15));
 }pos.needsUpdate=true;});
}
const rt=new T.WebGLRenderTarget(1,1,{type:r.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const screenScene=new T.Scene(), screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
const grade=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{img:{value:rt.texture},hurt:{value:0}},
 vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 vUv;uniform sampler2D img;uniform float hurt;
 void main(){
 vec3 color=texture2D(img,vUv).rgb;
 vec2 px=1./vec2(textureSize(img,0));
 vec3 up=texture2D(img,vUv+vec2(0.,px.y)).rgb;
 vec3 down=texture2D(img,vUv-vec2(0.,px.y)).rgb;
 vec3 east=texture2D(img,vUv+vec2(px.x,0.)).rgb;
 vec3 west=texture2D(img,vUv-vec2(px.x,0.)).rgb;
 float contrast=length(up-down)+length(east-west);
 color=mix(color,(up+down+east+west)*.25,.29*smoothstep(.12,.61,contrast));
 vec3 blur=texture2D(img,vUv,3.4).rgb*.55+texture2D(img,vUv,5.).rgb*.45;
 color+=max(blur-.29,vec3(0.))*.29;
 vec2 p=vUv*2.-1.;float edge=dot(p,p);
 color*=1.-.22*edge;
 color+=vec3(.48,.011,.004)*edge*hurt;
 color=color*vec3(.98,1.01,1.05);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(fract(sin(dot(vUv,vec2(321.1,131.7)))*18437.87)-.5)*.019;
 }`});
mesh(screenScene,new T.PlaneGeometry(2,2),grade);
function resize(){
 W=innerWidth;H=innerHeight;
 const dpr=min(2,devicePixelRatio),scale=min(dpr,1650/W,1060/H)*quality;
 r.setSize(W*scale,H*scale,false);rt.setSize(world.width,world.height);
 reflected.setSize(Math.floor(world.width*.44),Math.floor(world.height*.44));
 hud.width=W*dpr;hud.height=H*dpr;pen.setTransform(dpr,0,0,dpr,0,0);
 camera.aspect=W/H;camera.updateProjectionMatrix();
}
resize();window.addEventListener('resize',resize);
let hurt=0;
function film(dt){
 const look=frameCourt();
 if(!reduced&&quake>.01)camera.position.add(V(sin(time*147),cos(time*104),0).multiplyScalar(quake*.088));
 camera.lookAt(look);camera.updateMatrixWorld();
 sky.position.copy(camera.position);
 sky.material.uniforms.storm.value=flash;
 const eclipsed=Number(phase2);
 sun.color.set(0xffdeb5).lerp(new T.Color(0xff743d),eclipsed);
 fill.color.set(0xc1defa).lerp(new T.Color(0xa6b8f8),eclipsed);
 fogBase.set(0x56667b).lerp(new T.Color(0x7e4550),eclipsed);sky.material.uniforms.blood.value=phase2?1:0;
 sun.intensity=3.85+flash*12;scene.fog.color.copy(fogBase).multiplyScalar(1+flash*.67);
 floorUniforms.footA.value.copy(P.pos);floorUniforms.footB.value.copy(B.pos);floorUniforms.clock.value=time;
 cutaway.value.copy(camera.position);
 for(const a of fires)a.flame.visible=camera.position.distanceTo(a.flame.position)>3.55;
 for(const o of banners)o.visible=camera.position.distanceTo(o.position)>3.7;
 const reflect=quality>.7;
 floorUniforms.wet.value=reflect?1:0;
 r.shadowMap.needsUpdate=reflect||sun.shadow.map===null||r.info.render.frame%4===0;
 if(reflect){
 mirror.copy(camera);mirror.position.y*=-1;look.y*=-1;mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld();
 floorUniforms.wetView.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
 floor.visible=false;rain.visible=false;r.setRenderTarget(reflected);r.render(scene,mirror);
 floor.visible=true;rain.visible=true;
 }
 r.setRenderTarget(rt);r.render(scene,camera);r.setRenderTarget(null);grade.uniforms.hurt.value=hurt;r.render(screenScene,screenCam);
}

const fxPool=[];
function particles(count,color){
 const o=new T.InstancedMesh(new T.OctahedronGeometry(1),basic(color,{depthWrite:false,blending:T.AdditiveBlending,transparent:true}),count);
 scene.add(o);o.frustumCulled=false;o.count=0;return o;
}
const sparks=particles(370,0xffac4d);
function burst(pos,n,s=1){
 for(let i=0;i<n;i++)fxPool.push({p:pos.clone(),v:V(rnd(-6,6),rnd(.7,7),rnd(-6,6)).multiplyScalar(s),t:rnd(.18,.59)});
}
function updateParticles(dt){
 let count=0;
 for(let i=fxPool.length-1;i>=0;i--){
 const a=fxPool[i];a.t-=dt;
 if(a.t<=0){fxPool.splice(i,1);continue}
 a.v.y-=17*dt;a.p.addScaledVector(a.v,dt);
 if(a.p.y<.015){a.p.y=.015;a.v.y*= -.32}
 if(count>=370)continue;
 dummy.position.copy(a.p);dummy.scale.set(.014,.14,.014).multiplyScalar(min(1,a.t*6));
 dummy.quaternion.setFromUnitVectors(V(0,1),a.v.clone().normalize());dummy.updateMatrix();sparks.setMatrixAt(count++,dummy.matrix);
 }
 sparks.count=count;sparks.instanceMatrix.needsUpdate=true;
}
const chains=new T.InstancedMesh(new T.TorusGeometry(.118,.037,5,10),pbr(0xb88b63,.78,.32),1400);
scene.add(chains);chains.frustumCulled=false;chains.castShadow=true;
const chainUp=V(0,1);
function chain(a,b,sag,scale=1){
 const steps=max(1,Math.ceil(a.distanceTo(b)/(.284*scale)));
 const point=t=>a.clone().lerp(b,t).add(V(0,-4*t*(1-t)*sag,0));
 let prev=point(0);
 for(let i=0;i<steps&&chains.count<1400;i++){
 const next=point((i+1)/steps),delta=next.clone().sub(prev);
 dummy.position.copy(prev).lerp(next,.5);
 dummy.scale.set(.86*scale,delta.length()/.18,scale);
 dummy.quaternion.setFromUnitVectors(chainUp,delta.normalize());dummy.rotateY(i*PI*.5+.39);
 dummy.updateMatrix();chains.setMatrixAt(chains.count++,dummy.matrix);prev=next;
 }
}
const lightning=new T.InstancedMesh(cylinder(.69,1,1,5),basic(0x9accff),770);
const corona=new T.InstancedMesh(cylinder(.8,1,1,6),basic(0x659fff,{transparent:true,blending:T.AdditiveBlending,opacity:.27,depthWrite:false}),770);
lightning.material.color.multiplyScalar(5);corona.material.color.multiplyScalar(2);
for(const m of [lightning,corona]){m.frustumCulled=false;scene.add(m)}
function bolt(w){
 const intensity=clamp(1-(w.t-w.delay)/.24),p=w.pos;
 let seed=w.seed+Math.floor(w.t*17);
 function rand(){return ((seed=Math.imul(seed,1103515245)+12345)>>>0)/4294967296}
 function segment(a,b,width){
 if(lightning.count>=lightning.instanceMatrix.count)return;
 const delta=b.clone().sub(a);
 dummy.position.copy(a).lerp(b,.5);dummy.scale.set(width,delta.length()+width*.66,width);
 dummy.quaternion.setFromUnitVectors(chainUp,delta.normalize());dummy.updateMatrix();
 lightning.setMatrixAt(lightning.count++,dummy.matrix);
 dummy.scale.x=dummy.scale.z=width*3.43;dummy.updateMatrix();
 corona.setMatrixAt(corona.count++,dummy.matrix);
 }
 let last=p.clone(),drift=0;
 for(let i=1;i<=38;i++){
 drift=drift*.78+(rand()-.48)*.51;
 const next=p.clone().add(V(drift+i*.025,i*.28,(rand()-.5)*.38));
 segment(last,next,.047*intensity+.009);
 if(i%4===2){
 let v=next.clone(),sign=rand()>.5?1:-1;
 for(let j=0;j<7;j++){
 const tip=v.clone().add(V(sign*rand()*.33,-rand()*.19,(rand()-.5)*.25));
 if(tip.y<0)break;
 segment(v,tip,.017*intensity*(1-j/8));v=tip;
 }
 }
 last=next;
 }
}
let audio,master,noise,muted=false;
function startAudio(){
 if(audio||test||!window.AudioContext)return;
 audio=new AudioContext();master=audio.createGain();master.gain.value=muted?0:.34;master.connect(audio.destination);
 noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
 const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
 const rainSound=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
 rainSound.buffer=noise;rainSound.loop=true;f.type='lowpass';f.frequency.value=2300;g.gain.value=.07;
 rainSound.connect(f).connect(g).connect(master);rainSound.start();
}
function sound(freq,to,dur,volume,noisy=false){
 if(!audio||muted)return;
 const s=noisy?audio.createBufferSource():audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
 const f=noisy?audio.createBiquadFilter():s;
 if(noisy){s.buffer=noise;f.type='lowpass';s.connect(f)}
 f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(to,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.014);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 f.connect(g).connect(master);s.start();s.stop(t+dur);
}

// The same scale on both floor axes keeps every circle and sector true.
const unit=.035, centerZ=2.4;
const ground=(x,y,h=0)=>V((x-320)*unit,h,centerZ+(y-276)*unit);
function capture(player){
 const point=ground(player.x,player.y,.06).project(camera);
 const edge=ground(player.x+1,player.y,.06).project(camera);
 return {x:(point.x+1)/2,y:(1-point.y)/2,unit:(edge.x-point.x)/2};
}
function onHit(){
 P.hit=.42;hurt=.87;quake=max(.85,quake);
 burst(ground(battle.player.x,battle.player.y,.36),19,.58);
 sound(126,29,.17,.48);
}
const battle=createNoxPatterns(hud,$('execution'),capture,onHit);
const paint=new T.CanvasTexture(battle.surface);
paint.colorSpace=T.SRGBColorSpace;paint.generateMipmaps=false;paint.minFilter=T.LinearFilter;
const groundFx=mesh(scene,new T.PlaneGeometry(640*unit,390*unit),
 basic(0xffffff,{map:paint,transparent:true,depthWrite:false,fog:false}),...ground(320,195,.024).toArray());
groundFx.rotation.x=-PI/2;groundFx.renderOrder=3;
const court=group(scene,0,.012,centerZ);
const shade=mesh(court,new T.PlaneGeometry(1,1),basic(0x061121,{transparent:true,opacity:.66,depthWrite:false}));
shade.rotation.x=-PI/2;shade.renderOrder=1;
const border=basic(0xffda98);border.color.multiplyScalar(1.35);
const sides=[];
for(const s of [-1,1]){
 for(const m of [brass,border]){
   const rail=mesh(court,box(1,.045,1),m);
   const end=mesh(court,box(1,.045,1),m);
   sides.push({rail,end,s,outer:m===brass});
 }
}
function fitCourt(b){
 const w=b.w*unit,h=b.h*unit;
 shade.scale.set(w,h,1);
 for(const {rail,end,s,outer} of sides){
   const t=outer?.078:.032,d=outer?.123:.016;
   rail.scale.set(w+d*2+t,1,t);rail.position.z=s*(h/2+d);
   end.scale.set(t,1,h+d*2);end.position.x=s*(w/2+d);
 }
}
// A jewel on the player's footprint is the only hit target. Always readable over the cape.
const gem=mesh(scene,new T.OctahedronGeometry(1),basic(0x7affeb,{transparent:true,depthTest:false,depthWrite:false,fog:false}));
gem.renderOrder=11;gem.scale.set(8*unit,.085,8*unit);
const gemEdge=mesh(scene,new T.OctahedronGeometry(1),basic(0x08101d,{transparent:true,depthTest:false,depthWrite:false,fog:false}));
gemEdge.renderOrder=10;gemEdge.scale.set(11*unit,.089,11*unit);
function starGeometry(){
 const v=[],points=[];
 for(let i=0;i<10;i++){
   const a=i*PI/5,r=i%2?.46:1;
   points.push([sin(a)*r,0,-cos(a)*r]);
 }
 for(let i=0;i<10;i++){
   const a=points[i],b=points[(i+1)%10];
   v.push(0,.34,0,...b,...a,0,-.18,0,...a,...b);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}
function pool(geo,n){
 const obj=new T.InstancedMesh(geo,pbr(0xffffff,.25,.32,{emissive:0x35303e,flatShading:true,fog:false}),n);
 obj.frustumCulled=false;scene.add(obj);return obj;
}
const stars=pool(starGeometry(),384),shards=pool(new T.OctahedronGeometry(1),96);
function crystal(pool,point,radius,color,angle=0){
 if(pool.count>=pool.instanceMatrix.count)return;
 dummy.position.copy(ground(point.x,point.y,.085+radius*unit*.095));
 dummy.rotation.set(0,-angle,0);dummy.scale.set(radius*unit,radius*unit*.65,radius*unit);
 dummy.updateMatrix();pool.setMatrixAt(pool.count,dummy.matrix);
 pool.setColorAt(pool.count++,new T.Color(color).multiplyScalar(1.6));
}
const edges=Array.from({length:4},()=>{
 const sword=mesh(scene,box(1,1,1),steel);
 const lip=mesh(sword,box(1,.065,1.07),bladeEdge,0,.555,0);
 return sword;
});
const gaze=glow(B.bone('head'),0xff1709,0,.04,.23,2.8,.9);
const coneGeometry=new T.BufferGeometry();
coneGeometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(9),3));
const sight=mesh(scene,coneGeometry,basic(0xff3024,{transparent:true,opacity:.23,side:T.DoubleSide,
 blending:T.AdditiveBlending,depthWrite:false}));
sight.frustumCulled=false;
const strikePool=[chains,lightning,corona,stars,shards];
function battlefield(){
 for(const m of strikePool)m.count=0;
 for(const e of edges)e.visible=false;
 gaze.visible=sight.visible=false;
 const {chainPattern:c,starPattern:st,echoPattern:e,vortexPattern:v,lightning:l,knightPattern:k}=battle.active;
 const arena=battle.arena;
 const dodge=state==='fight'&&['dodge','dodgeIntro','execution'].includes(battle.phase);
 court.visible=groundFx.visible=gem.visible=gemEdge.visible=dodge;
 if(!dodge)return;
 fitCourt(c?.sector?.box??arena);
 gem.position.copy(P.pos);gem.position.y=.066;gemEdge.position.copy(gem.position);
 gem.material.color.set(battle.player.invulnerableUntil>battle.elapsed?0xff594b:0x48ffe6);
 battle.drawFloor();paint.needsUpdate=true;
 if(st)for(const a of st.stars){
   if(a.alpha<.3)continue;
   crystal(stars,a,a.size*.93,a.giant?0xf6d794:0xdbebff,a.rotation);
 }
 if(e)for(const a of e.shards){
   if(e.elapsed>=a.start&&e.elapsed<a.end)crystal(shards,battle.echoShardPosition(a,e.elapsed-a.start),10,0xc5dfff,time*3);
 }
 if(v)for(const storm of v.storms){
   const age=v.elapsed-storm.start;
   if(age<0||age>=storm.duration)continue;
   const origin=battle.vortexCenter(storm,age);
   for(const orb of storm.particles){
     const p=battle.vortexParticlePosition(storm,orb.index,age,origin);
     if(p.x<80||p.x>560||p.y<198||p.y>354)continue;
     crystal(shards,p,orb.radius*.86,storm.direction===1?0x8fc5ff:0xff962d,age*4);
   }
 }
 if(l&&(l.mode==='strike'||l.mode.endsWith('Strike'))){
   const width=arena.w/(l.mode==='sweepStrike'?l.sweepLaneCount:l.mode.startsWith('finale')?5:16);
   for(const a of l.activeStrikes){
     const col=l.reverseColumns?.[a.lane];
     const x=col?col.left+col.width/2:80+width*(a.lane+.5);
     bolt({pos:ground(x,258),t:.18-a.timer,delay:0,seed:72177+a.lane*3047});
   }
 }
 if(c)for(const a of c.chains){
   const length=a.reachedTipThisFrame?a.maxLength:a.length;
   if(length>1)chain(ground(a.x,a.y,.17),ground(a.x+cos(a.angle)*length,a.y+sin(a.angle)*length,.16),.045,.72);
 }
 if(c?.mode==='sectorHit'){
   const s=c.sector;
   const t=reduced?1:1-(1-clamp((.18-c.timer)/.11))**2;
   for(const dir of s.route[s.step])battle.forEachSectorChain(dir,battle.sectorWalls(s),(slope,d)=>{
     const end=V(slope,0,-1).multiplyScalar(d*t*unit).applyAxisAngle(chainUp,-dir*PI/2);
     chain(B.pos.clone().add(V(0,.72,0)),end.add(B.pos).add(V(0,.12,0)),.07,.66);
   });
 }
 if(k?.blades){
   let i=0;
   for(const pair of [k.short,k.long])for(const side of [-1,1]){
     const obj=edges[i++],span=side<0?pair.left:pair.right;
     if(span<1)continue;
     const y=(pair===k.short)===k.top?241:311;
     obj.visible=true;obj.position.copy(ground(320+side*(240-span/2),y,.15));
     obj.scale.set(span*unit,.16,.22);
   }
 }else if(k){
   const look=battle.currentLook(k);
   gaze.visible=!!look;
   if(look){
     const on=k.time>=look.at;
     gaze.material.color.set(on?0xff1709:0xffc880);
     gaze.material.opacity=.12+.86*battle.gazeCharge(k,look)**3;
     if(on){
       sight.visible=true;
       const points=coneGeometry.attributes.position;
       gaze.getWorldPosition(V()).toArray(points.array);
       ground(80,198,.09).toArray(points.array,3);
       ground(560,198,.09).toArray(points.array,6);
       points.needsUpdate=true;
     }
   }
 }
 for(const m of strikePool){
   m.instanceMatrix.needsUpdate=true;
   if(m.instanceColor)m.instanceColor.needsUpdate=true;
 }
}
const keys=new Set(),stick={x:0,y:0},stickMove=V();
let seated=1,paused=false,combo=0,slash=-1,heal=0,board=0,focus=0;
let playerMemory=100,bossMemory=380,practice=0,demo=false;
let previousImpact=null;
const counter=mesh(scene,new T.TorusGeometry(.82,.047,6,38,PI*.85),basic(0xffe3b3,{transparent:true,blending:T.AdditiveBlending}));
counter.material.color.multiplyScalar(4);
function frameCourt(){
 const aspect=W/H;
 // Fit the near corners first. Widen the lens on vertical screens, not the hitbox.
 const tilt=mix(.966,1.32,focus),halfWidth=mix(8.66,3.42,focus);
 const tangent=max(.155,min(1.12,.156/aspect));
 const distance=max(mix(6.08,4.65,focus)/tangent,
   halfWidth/(tangent*aspect*.92)+cos(tilt)*mix(5.21,3.1,focus),
   mix(12.5,9,focus));
 const target=V(0,0,mix(.04,centerZ,focus));
 const high=target.clone().add(V(0,sin(tilt),cos(tilt)).multiplyScalar(distance));
 const ready=state==='ready',near=V(ready?1.27:1.04,ready?1.76:2.15,ready?8.07:7.64);
 const look=V(ready?-.08:0,ready?1.66:1.48,ready?-.8:-1.1);
 if(aspect<1)near.z+=1.35;
 camera.position.copy(near).lerp(high,board);
 look.lerp(target,board);
 camera.fov=mix(aspect<1?59:43,Math.atan(tangent)*360/PI,board);
 camera.updateProjectionMatrix();
 scene.fog.density=mix(.033,.006,board);
 return look;
}
function begin(n=1,training=false,preview=false){
 release();paused=false;demo=preview;practice=training?n:0;
 battle.reset(n);
 state='fight';age=0;phase2=n>7;
 P.hp=playerMemory=100;B.hp=bossMemory=380;
 P.hit=B.hit=P.move=B.move=0;P.yaw=PI;B.yaw=0;
 slash=-1;combo=heal=board=focus=0;seated=1;
 fxPool.length=0;hurt=flash=quake=0;previousImpact=null;
 startAudio();audio?.resume();
}
function act(kind='hit'){
 if(paused)return;
 if(state!=='fight'){
   if(state==='ready'||age>.6)begin(practice||1,!!practice);
   return;
 }
 const p=battle.player,phase=battle.phase;
 if(kind==='heal'){
   if(phase==='menu'&&p.items&&p.hp<p.maxHp){
     p.items--;p.hp=min(p.maxHp,p.hp+12);heal=.8;sound(310,590,.31,.13);
   }
   return;
 }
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
   sound(1000,68,.28,.44,true);sound(186,46,.2,.28);
 }
}
function step(dt){
 time+=dt;age+=dt;
 quake=max(0,quake-dt*5.4);flash=max(0,flash-dt*4.3);
 hurt=max(0,hurt-dt*3);heal=max(0,heal-dt);
 for(const f of [P,B])f.hit=max(0,f.hit-dt);
 pulse.intensity=max(0,pulse.intensity-dt*93);
 if(slash>=0){
   if(slash<.23&&slash+dt>=.23){
     const pos=B.pos.clone().add(V(0,1.8,.4));
     burst(pos,combo===3?62:30);pulse.position.copy(pos);pulse.intensity=25;
   }
   slash+=dt;if(slash>.58)slash=-1;
 }
 if(state!=='fight')return;
 const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 const z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
 if(demo)stickMove.set(sin(age*2.4),0,cos(age*3.4)).clampLength(0,1);
 else if(x||z)stickMove.set(x,0,z).normalize();
 else stickMove.set(stick.x,0,stick.y);
 const before=battle.phase;
 battle.tick(dt,stickMove.x,stickMove.z);
 const phase=battle.phase,p=battle.player,t=battle.elapsed;
 phase2=battle.turn>7||(battle.turn===7&&!['dodge','dodgeIntro','execution','lost'].includes(phase));
 if(phase==='lost'||phase==='won'){
   state=phase;age=0;P.move=B.move=0;demo=false;
   P.hp=p.hp;B.hp=battle.boss.hp;return;
 }
 if(demo){
   if(phase==='menu'||phase==='reward'){if(t>.8)act()}
   if(phase==='fight'){
     const s=battle.combo.find(s=>s.damage===undefined);
     if(s&&t>=s.time+(s.weakOffset||0))act();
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
 P.root.scale.setScalar(1-board*(.23+.15*focus));
 const visiting=battle.pattern.id==='chain'&&dodging;
 const climb=battle.pattern.id==='chain'&&phase==='return';
 const travel=visiting?enter:climb?1-ease(t/.81):0;
 seated=1-ease(travel*4.5);
 const walk=ease((travel-.12)/.88);
 B.pos.set(0,dais*(1-ease(walk*1.42))-.34*seated+.22*sin(PI*walk),mix(throneZ,-.97,walk));
 if(c?.sector)B.pos.lerp(ground(c.sector.origin.x,c.sector.origin.y),focus);
 B.root.scale.setScalar(mix(1.69,.79,focus));
 B.move=walk>0&&walk<1||c?.mode==='sectorAim'?1:0;
 const target=c?.mode==='sectorAim'?PI-c.sector.walk.dir*PI/2:climb&&walk>.25&&walk<.94?PI:face(B.pos,P.pos)*.24;
 B.yaw+=ang(target-B.yaw)*min(1,dt*12);
 const giant=st?.burstEffects.find(e=>e.giant&&e.age<.3);
 const impact=c?.slam||k?.slam||giant||l?.activeStrikes?.[0];
 if(impact&&impact!==previousImpact){
   previousImpact=impact;
   quake=max(quake,giant?2.1:l?.shakeTimer ? .83 : .71);
   if(l||giant)flash=giant?.56:.38;
   sound(giant?107:178,39,.17,giant?.49:.21);
 }
 if(c?.sector?.push?.remaining)quake=max(quake,1);
 if(before!==phase&&phase==='reward')sound(360,720,.45,.19);
 P.hp=p.hp;B.hp=battle.boss.hp;
 playerMemory=max(P.hp,playerMemory-17*dt);bossMemory=max(B.hp,bossMemory-33*dt);
}
function animate(dt){
 const spin=slash<0?0:ease((slash-.052)/.21);
 const power=slash<0?0:sqrt(sin(PI*clamp(slash/.398)));
 const arc=(combo===2?-1:1)*mix(-1.77,1.72,spin);
 const pitch=mix(-.45,.43-spin*.65+(combo===3?.81*(1-spin):0),power);
 pose(P,dt,mix(-1.04,arc,power),mix(pitch,.96,sin(PI*heal/.8)),power,spin>.06?power:0,0,0);
 const c=battle.active.chainPattern;
 const thrust=c?.mode==='sectorHit'?1:c?.chains.length ? .72 : 0;
 pose(B,dt,mix(-.91,-.42,thrust),mix(-.64,.34,thrust),thrust,thrust*.62,0,thrust);
 counter.visible=slash>=0&&slash<.27;
 if(counter.visible){
   counter.position.copy(P.pos).lerp(B.pos,clamp(slash/.23));counter.position.y=1.3+slash*3;
   counter.rotation.set(.1,.1,combo===2?-.87:.85);counter.material.opacity=sin(PI*slash/.27);
 }
 battlefield();updateParticles(dt);weather(dt);
}
const ivory='#f3e8cf',goldInk='#e1bd80',soft='#bec6cd';
let controls=[],showcaseButton=null;
function drawHUD(){
 const c=pen,small=W<770||H<500,s=min(1.42,max(.7,min(W/1170,H/660))),cx=W/2;
 c.clearRect(0,0,W,H);
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function line(x1,y1,x2,y2,color,width=1){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
 function txt(t,x,y,size,color=ivory,align='center',serif=false){
 c.save();c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
 c.shadowBlur=5;c.shadowColor='black';c.shadowOffsetY=1;
 c.font=(serif?'600 ':'500 ')+size*s+'px '+(serif?'"Batang","Noto Serif KR",Georgia,serif':'"Malgun Gothic",sans-serif');c.fillText(t,x,y);c.restore();
 }
 function diamond(x,y,d,color,hollow=false){
 c.save();c.translate(x,y);c.rotate(PI/4);rect(-d/2,-d/2,d,d,color);
 if(hollow)rect(-d*.34,-d*.34,d*.68,d*.68,'#131820');c.restore()
 }
 function fade(y1,y2,a){let g=c.createLinearGradient(0,y1,0,y2);g.addColorStop(0,'rgba(4,6,11,'+a+')');g.addColorStop(1,'rgba(4,6,11,0)');rect(0,y1,W,y2-y1,g)}
 fade(0,H*.195,.57);fade(H,H*.75,.82);
 controls=[];
 if(state==='ready'){
 const x=small?W*.055:W*.06,y=H*.158;
 const g=c.createLinearGradient(0,0,W*.5,0);g.addColorStop(0,'#030911bc');g.addColorStop(1,'#03081100');rect(0,0,W,H,g);
 line(x,y,x+28*s,y,goldInk,1.4);
 txt('A S H E N   V I G I L',x+40*s,y,13,goldInk,'left',true);
 txt('월식의 기사',x,y+52*s,small?33:45,ivory,'left',true);
 txt('N  O  X',x+2*s,y+96*s,19,soft,'left',true);
 const startY=H-(small?74:94)*s;
 const right=W-max(22,W*.048);
 showcaseButton={x:right-145*s,y:startY-24*s,w:150*s,h:48*s};
 const box=showcaseButton;
 rect(box.x,box.y,box.w,box.h,'#0c0d1485');c.strokeStyle='#dfc89888';c.lineWidth=1;
 c.strokeRect(box.x,box.y,box.w,box.h);
 txt(touch?'▶  시범 전투':'V   ·   시범 전투',box.x+box.w/2,startY,15,goldInk);
 diamond(x+7*s,startY,11*s,goldInk,true);
 txt(touch?'화면을 눌러 결투 시작':'클릭 또는 Enter로 결투 시작',x+28*s,startY,18,ivory,'left',true);
 line(x,startY+23*s,x+217*s,startY+23*s,'#e9cb8a77');

 if(!touch&&!small)txt('WASD   이동     J / 클릭   3연타     Q   회복     1–7   패턴 연습     Shift + 숫자   2페이즈',x,H-32*s,14,soft,'left');
 if(touch&&W<H)txt('가로 화면 권장',cx,H-24,15);
 }else if(state==='fight'){
 function bar(x,y,w,h,value,color,history=0){
 rect(x-2,y-2,w+4,h+4,'#03070cbb');rect(x,y,w,h,'#402f2f');
 if(history>value)rect(x,y,w*clamp(history),h,'#e7be76');
 rect(x,y,w*clamp(value),h,color);line(x,y,x+w,y,'#f6d7a485');line(x,y+h,x+w,y+h,'#f4cf963d');
 }
 const framing=board>.6&&!focus&&W>H*1.19;
 const bw=framing?min(W*.255,320*s):min(W*.62,530*s),by=small?35:53*s;
 if(framing){c.save();c.translate(W*.20-cx,0)}
 txt(phase2?'녹스   ·   개기 월식':'월식의 기사   녹스',cx,by-19*s,19,ivory,'center',true);
 bar(cx-bw/2,by,bw,7*s,B.hp/380,phase2?'#dc4833':'#a52c26',bossMemory/380);
 for(let d of [-1,1]){diamond(cx+d*(bw/2+9*s),by+3*s,9*s,goldInk,true);line(cx+d*(bw/2+16*s),by+3*s,cx+d*(bw/2+42*s),by+3*s,'#e1bd8080')}

 if(framing)c.restore();
 const phase=battle.phase,t=battle.elapsed,p=battle.player,sector=battle.active.chainPattern?.sector;
 const dodge=['dodge','dodgeIntro','execution'].includes(phase);
 const hpWidth=min(W*.23,216*s),left=max(16,W*.044),bottom=H-32*s;
 const y=touch?by+72*s:bottom-9*s;
 bar(left,y,hpWidth,7*s,P.hp/100,'#cb4335',playerMemory/100);
 txt('HP  '+P.hp+'   /   100     ·     회복약  '+p.items,left,y-15*s,14,ivory,'left');
 if(dodge){
   const tag=(demo?'시범   ·   ':practice?'연습   ·   ':'')+(phase2?'Ⅱ':'Ⅰ')+'   /   '+battle.pattern.name;
   txt(tag,framing?W*.2:cx,by+27*s,16,goldInk);
   if(sector)for(let i=0;i<5;i++)diamond(cx+22*s*(i-2),by+52*s,12*s,i<sector.marks?'#ff3629':ivory,i>=sector.marks);
   const hint=battle.hint.textContent;
   const warning=hint==='정지!';
   if(warning)txt(hint,cx,H-34*s,25,'#ff7862','center',true);
   else if(!small||touch)txt(hint,touch?W*.58:W*.57,H-29*s,min(16,W*(touch?.7:.50)/max(1,hint.length)/s),warning?'#ffada7':ivory);
   else txt(hint,W-left,bottom,min(16,W*.61/max(1,hint.length)/s),ivory,'right');
 }else if(phase==='menu'||phase==='reward'){
   const reward=phase==='reward';
   const line1=practice?'연습 완료   ·   '+battle.pattern.name:reward?'2페이즈   ·   회복약 3개 획득':'반격의 기회';
   txt(line1,cx,H*.68,27,goldInk,'center',true);
   txt(reward?'눌러서 계속':practice?'눌러서 같은 패턴 다시 연습':(touch?'탭':'J 또는 클릭')+'으로 시작한 뒤 빛나는 칸에서 세 번 공격',cx,H*.76,16);
   if(!reward&&!practice){
     txt((touch?'회복약 사용':'Q   회복약 사용')+'   +12',W-left,H-42*s,16,p.items&&p.hp<100?goldInk:soft,'right');
     controls.push(['heal',W-left-56*s,H-42*s,58*s]);
   }
 }else if(phase==='fight'||phase==='impact'){
   const z=min(W/535,H/432,1.38);
   c.save();c.translate(cx,H*.73);c.scale(z,z);c.translate(-320,-287);
   c.textBaseline='alphabetic';battle.drawMeter(c);c.restore();
   txt(phase==='impact'?battle.hint.textContent:'빛나는 칸에 맞춰 '+(touch?'탭':'J 또는 클릭'),cx,H*.56,18,goldInk);
 }
 if(phase==='execution')battle.drawExecution(t);
 if(touch){
   if(dodge){
 function circle(x,y,r,color){c.fillStyle='#10162070';c.strokeStyle=color;c.lineWidth=1.5;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.stroke()}
 const l=min(1,H/415,W/625),x0=88*l,y0=H-87*l;
 circle(x0,y0,57*l,'#ffffff73');circle(x0+stick.x*39*l,y0+stick.y*39*l,20*l,ivory);
 controls.push(['stick',x0,y0,100*l]);

   }
   txt('Ⅱ',W-28,30,20);controls.push(['pause',W-28,30,27]);
 }
 }else{
 const won=state==='won';
 c.globalAlpha=ease((age-.38)/.62);
 rect(0,0,W,H,'#05080c77');txt(won?'월식이 끝났다':'빛이 꺼졌다',cx,H*.435,45,won?goldInk:ivory,'center',true);
 txt(won?'N O X     ·     V A N Q U I S H E D':'남은 녹스 체력   '+B.hp+' / 380',cx,H*.54,17,ivory);
 txt('눌러서 다시 도전',cx,H*.7,16,soft);c.globalAlpha=1
 }

 if(paused){
 rect(0,0,W,H,'#03070bba');txt('일시 정지',cx,H*.4,34,ivory,'center',true);
 txt('화면을 누르면 계속합니다',cx,H*.54,17,soft);
 txt('M  소리     G  그래픽 품질     R  재도전',cx,H*.64,14,goldInk)
 }
 if(!touch&&state==='ready'&&!small)txt((muted?'M  소리 켜기':'M  소리 끄기')+'       G  '+(quality>.7?'고화질':'성능 우선'),W-34,H-32*s,13,ivory,'right')
}
// Compile material variants while the loading overlay is still interactive.
await yieldFrame();
r.setRenderTarget(rt);
for(const m of [stars,shards])m.setColorAt(0,new T.Color());
await r.compileAsync(scene,camera);
r.setRenderTarget(null);
await r.compileAsync(screenScene,screenCam);
await yieldFrame();
let pointer=null;
function release(){keys.clear();pointer=null;stick.x=stick.y=0}
function pause(value){paused=value;release();if(audio){if(value)audio.suspend();else audio.resume()}drawHUD()}
function moveStick(e){
 if(e.pointerId!==pointer)return;
 const ctrl=controls[0];if(!ctrl||ctrl[0]!=='stick')return;
 const x=e.clientX-ctrl[1],y=e.clientY-ctrl[2],n=max(ctrl[3]*.39,Math.hypot(x,y));stick.x=x/n;stick.y=y/n
}
hud.oncontextmenu=e=>e.preventDefault();
hud.onpointerdown=e=>{
 e.preventDefault();
 if(paused){pause(false);return}
 const b=showcaseButton;
 if(state==='ready'&&b&&e.clientX>=b.x-6&&e.clientX<=b.x+b.w+6&&e.clientY>=b.y-6&&e.clientY<=b.y+b.h+6){
  showDuel();return;
 }

 if(state!=='fight'){act();return}
 demo=false;
 for(const [id,x,y,radius] of controls){
   if(Math.hypot(e.clientX-x,e.clientY-y)>radius)continue;
   if(id==='pause')pause(true);
   else if(id==='stick'){pointer=e.pointerId;hud.setPointerCapture(pointer);moveStick(e)}
   else act(id);
   return;
 }
 act();
};
function showDuel(){begin(1,false,true)}
hud.onpointermove=moveStick;
hud.onlostpointercapture=hud.onpointercancel=hud.onpointerup=e=>{if(pointer===e.pointerId){pointer=null;stick.x=stick.y=0}};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.code;
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
 if(e.repeat)return;
 if(k==='Escape'&&state==='fight'){pause(!paused);return}
 if(k==='KeyG'){quality=quality>.7?.61:1;resize();if(paused){film(0);drawHUD()}return}
 if(k==='KeyM'){muted=!muted;if(master)master.gain.value=muted?0:.34;drawHUD();return}
 if(k==='KeyV'&&state!=='fight'){showDuel();return}

 if(k==='KeyR'){pause(false);begin();return}
 if(paused)return;
 if(/^Digit[1-7]$/.test(k)){begin(Number(k.slice(-1))+(e.shiftKey?7:0),true);return}
 if(['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyJ','KeyQ','Enter','Space'].includes(k))demo=false;
 keys.add(k);
 if(['Enter','Space','KeyJ'].includes(k))act();
 if(k==='KeyQ')act('heal');
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{release();if(!test&&state==='fight')pause(true)});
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
P.pos.copy(ground(320,310));B.pos.set(0,dais-.34,throneZ);P.yaw=PI;
advance(.016);
$('loading').remove();
if(test)window.trial={P,B,begin,act,keys,step,advance,animate,film,drawHUD,resize,scene,camera,r,battle,
 get status(){return {state,phase:battle.phase,turn:battle.turn,board,focus,seated,age,hp:P.hp,boss:B.hp,phase2,paused}}};
else requestAnimationFrame(loop);
window.done=true;
})().catch(e=>{
 console.error(e.stack);
 document.getElementById('loading').textContent='WebGL 2를 사용할 수 없어요. 브라우저의 그래픽 가속을 확인해 주세요.';
});
