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
let W,H,quality=touch?.77:1, time=0, flash=0, quake=0, phase2=false, state='home', age=0;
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

// Local hinge positions (mm) and closed angles (rad) from the Blender glove study.
const fingerLayout=[
 ['thumb',38,-60,[51,84,110],[0.24,0.48,0.36]],
 ['index',-12,-49,[100,143,175],[0.96,1.34,0.86]],
 ['middle',-12,-16,[94,141,176],[1.01,1.39,0.88]],
 ['ring',-11,15,[91,136,168],[1.07,1.42,0.95]],
 ['little',-10,43,[84,125,154],[1.14,1.4,0.95]]
];
function articulateGloves(skin){
 const {bones,boneInverses}=skin.skeleton;
 const rig=bones.slice(),bind=boneInverses.slice(),fingers=[];
 const {position,skinIndex,skinWeight}=(skin.geometry=skin.geometry.clone()).attributes;
 for(const side of ['R','L']){
   const hand=skin.skeleton.getBoneByName('hand_'+side),id=bones.indexOf(hand);
   const sign=side==='R'?1:-1,local=bind[id].clone().multiply(skin.bindMatrix);
   const first=rig.length;
   for(const [name,x,z,pivots,angles] of fingerLayout){
     let parent=hand,last=V();
     pivots.forEach((y,j)=>{
       const joint=new T.Bone(),origin=V(sign*x,y,z).multiplyScalar(.001);
       joint.name=name+(j+1)+'_'+side;
       joint.position.subVectors(origin,last);
       parent.add(joint);
       rig.push(joint);
       bind.push(new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z).multiply(bind[id]));
       fingers.push({joint,sign,j,angle:angles[j],thumb:name==='thumb',lane:z/50});
       parent=joint;last=origin;
     });
   }
   // Interpolate across each hinge, and across neighbouring digits on the
   // shared leather surface. The mitt has continuous topology at the roots.
   const p=V();
   for(let i=0;i<position.count;i++){
     if(skinIndex.getX(i)!==id||skinWeight.getX(i)<.5)continue;
     p.fromBufferAttribute(position,i).applyMatrix4(local).multiplyScalar(1000);
     const {y,z}=p,thumb=p.x*sign>23&&z<-35;
     if(y<(thumb?39:70))continue;
     let lane=thumb?0:1;
     if(!thumb)while(lane<4&&z>fingerLayout[lane+1][2])lane++;
     const a=fingerLayout[lane][2];
     const blend=lane&&lane<4?ease((z-a)/(fingerLayout[lane+1][2]-a)):0;
     function weights(k,w,index){
       const pivots=fingerLayout[k][3],base=first+3*k;
       const j=y>pivots[2]-13?2:y>pivots[1]-14?1:0;
       const bend=ease(.5+(y-pivots[j])/26);
       skinIndex.setComponent(i,index,j?base+j-1:id);
       skinIndex.setComponent(i,index+1,base+j);
       skinWeight.setComponent(i,index,w*(1-bend));
       skinWeight.setComponent(i,index+1,w*bend);
     }
     weights(lane,1-blend,0);weights(blend?lane+1:lane,blend,2);
   }
 }
 skin.skeleton=new T.Skeleton(rig,bind);
 return fingers;
}
const steel=pbr(0xadc3d5,.86,.22),black=pbr(0x181e28,.81,.33),gold=pbr(0xd7ab61,.8,.29);
const bladeEdge=basic(0xffde9c),rune=basic(0xff5934);
function blade(holder){
 const grip=group(holder);
 mesh(grip,cylinder(.026,.027,.46),black,0,-.04);
 for(let i=0;i<6;i++)mesh(grip,cylinder(.029,.029,.012),gold,0,-.21+i*.054);
 mesh(grip,new T.OctahedronGeometry(.063),gold,0,-.29);
 const length=1.37,width=.058;
 const shape=new T.Shape();shape.moveTo(-width,.14);shape.lineTo(-width*.79,length-.18);
 shape.lineTo(0,length);shape.lineTo(width*.79,length-.18);shape.lineTo(width,.14);
 const main=mesh(grip,new T.ExtrudeGeometry(shape,{depth:.02,bevelThickness:.011,bevelSize:.014,bevelSegments:1}),steel,0,0,-.01);
 main.geometry.clearGroups();
 mesh(grip,box(.013,length-.42,.047),brass,0,length*.5);
 for(let s of [-1,1]){
 const edge=mesh(grip,box(.011,length-.32,.025),bladeEdge,s*width*.973,length*.5-.02);
 edge.rotation.z=s*width*.21/(length-.32);
 const guard=mesh(grip,box(.246,.048,.057),gold,s*.12,.139);guard.rotation.z=-s*.24;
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
// Curl the unrigged fingers in the hand frame. Local -Z points to the thumb.
const palmCenter=V(.021,.091,0);
const hiltSlope=V(.17,.20,-1),hiltAxis=hiltSlope.clone().normalize();
const edgeAxis=V(0,1,0).addScaledVector(hiltAxis,-hiltAxis.y).normalize();
const socketRotation=new T.Quaternion().setFromRotationMatrix(
 new T.Matrix4().makeBasis(edgeAxis,hiltAxis,edgeAxis.clone().cross(hiltAxis)));
const handFromGrip=socketRotation.clone().invert();
function curlGauntlet(skin,hand){
 const joint=skin.skeleton.bones.indexOf(hand);
 const bindToHand=skin.skeleton.boneInverses[joint].clone().multiply(skin.bindMatrix);
 const handToBind=bindToHand.clone().invert();
 // Both fighters share the original geometry. Work on a private copy.
 const geo=skin.geometry=skin.geometry.clone();
 const {position,normal,skinIndex,skinWeight}=geo.attributes;
 const p=V(),changed=[];
 for(let i=0;i<position.count;i++){
   let weight=0;
   for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===joint)weight+=skinWeight.getComponent(i,j);
   if(weight<.5)continue;
   p.fromBufferAttribute(position,i).applyMatrix4(bindToHand);
   const {x,y,z}=p;
   if(y<.039)continue;
   if(x>.023&&z<-.035){
     // Oppose the thumb to the first two fingers across the handle.
     const bend=ease((y-.052)/.05),angle=bend*.99;
     p.x+=.033*bend;
     p.y=.052+(y-.052)*cos(angle)-(z+.070)*sin(angle);
     p.z=-.070+(y-.052)*sin(angle)+(z+.070)*cos(angle);
   }else{
     const cx=palmCenter.x-hiltSlope.x*z,cy=palmCenter.y-hiltSlope.y*z;
     const distance=y-cy;
     if(distance<=0)continue;
     // Follow a circular arc from the knuckles. Remove the existing gentle
     // curl first so that the leather and the outer plates bend together.
     const angle=distance/.031;
     const straightX=x-.028*ease((y-.126)/.087);
     const radius=.042+(cx-straightX-.042)*.76;
     p.x=cx-radius*cos(angle);
     p.y=cy+radius*sin(angle);
     p.z=z+hiltSlope.x*(p.x-x)+hiltSlope.y*(p.y-y);
   }
   p.applyMatrix4(handToBind);
   position.setXYZ(i,p.x,p.y,p.z);
   skinIndex.setXYZW(i,joint,0,0,0);skinWeight.setXYZW(i,1,0,0,0);
   changed.push(i);
 }
 const authored=normal.clone();
 geo.computeVertexNormals();
 for(const i of changed)authored.setXYZ(i,normal.getX(i),normal.getY(i),normal.getZ(i));
 geo.setAttribute('normal',authored);
}
function equipPlayer(hand){
 const sword=blade(hand),grip=sword.grip;
 grip.position.copy(palmCenter).addScaledVector(hiltAxis,.029);
 grip.quaternion.copy(socketRotation);
 return sword;
}
function alignWrist(arm,elbow,hand,local,bodyRotation,reach){
 const axis=local.clone().applyQuaternion(bodyRotation);
 // Keep the blade on the authored swing and the knuckles in line with
 // the forearm. The sword never moves relative to the closed hand.
 const windup=ease(reach);
 const edge=V(-.28,-.125,1).lerp(V(0,-.78,1),windup).applyQuaternion(bodyRotation);
 edge.addScaledVector(axis,-edge.dot(axis)).normalize();
 // A bent elbow carries the hilt forward while the tip rises above the hand.
 // Extend the wrist only as the strike opens.
 pointBone(elbow,hand,edge.clone().addScaledVector(axis,mix(.47,.73,windup)));
 const frame=new T.Matrix4().makeBasis(edge,axis,edge.clone().cross(axis));
 const parentInv=elbow.getWorldQuaternion(new T.Quaternion()).invert();
 hand.quaternion.setFromRotationMatrix(frame).multiply(handFromGrip).premultiply(parentInv);
 // Transfer roll about the forearm's local Y axis to the forearm itself
 // so the wrist only bends. This also keeps the skinned cuff from pinching.
 const twist=new T.Quaternion(0,hand.quaternion.y,0,hand.quaternion.w).normalize();
 elbow.quaternion.multiply(twist);
 hand.quaternion.premultiply(twist.invert());
 // Share the forearm roll with the shoulder without displacing the elbow.
 const roll=new T.Quaternion().setFromAxisAngle(V(0,1,0),.04*(1-reach)-1.42*local.x);
 arm.quaternion.multiply(roll);
 elbow.quaternion.premultiply(roll.invert());
 arm.updateWorldMatrix(false,true);
}
// Stretch the armour along each limb's own axis, keeping joints free to bend.
// The knight shares the source clips and bind matrices with the player.
const legLength=1.30,armLength=1.14,torsoLength=.88;
function tailorNox(skin,clips){
 const {skeleton}=skin;
 const fit=new Map();
 skeleton.boneInverses=skeleton.bones.map((joint,i)=>{
   const part=joint.name.split('_')[0];
   let scale;
   if(part==='head')scale=V(.37,.49,.435);
   else if(part==='neck')scale=V(.78,1,.78);
   else if(['spine1','spine2','chest','pelvis'].includes(part))scale=V(.94,torsoLength,.89);
   else if(part==='thigh'||part==='shin')scale=V(1,legLength,1);
   else if(part==='upperarm'||part==='forearm')scale=V(.96,armLength,.96);
   else if(part==='clavicle')scale=V(1,1.09,1);
   else return skeleton.boneInverses[i];
   fit.set(joint.name,scale);
   return new T.Matrix4().makeScale(...scale.toArray()).multiply(skeleton.boneInverses[i]);
 });
 // Translate child joints to the new ends of the bones in every keyframe.
 // Nonuniform scaling on the joints themselves would shear bent limbs.
 return clips.map(clip=>{
   const adapted=clip.clone();
   for(const track of adapted.tracks){
     if(!track.name.endsWith('.position'))continue;
     const joint=skeleton.getBoneByName(track.name.split('.')[0]);
     const scale=fit.get(joint.parent.name);
     if(!scale)continue;
     const values=track.values;
     for(let i=0;i<values.length;i+=3){
       values[i]*=scale.x;values[i+1]*=scale.y;values[i+2]*=scale.z;
     }
   }
   return adapted;
 });
}
// Blender mesh in millimetres, in the shin's local frame. Each face starts
// with a material index (plate, obsidian, bronze, rim), then vertex indices.
const greavePoints=[
   [0,36,-146],[67,51,-114],[74,48,-108],[106,36,-41],[100,36,21],
   [0,155,-140],[64,133,-109],[71,130,-104],[102,118,-22],[96,118,21],
   [0,189,-135],[62,167,-105],[69,164,-100],[98,152,-18],[92,152,21],
   [0,375,-112],[47,353,-87],[52,350,-83],[74,338,-4],[70,338,21],
   [0,481,-103],[39,459,-80],[43,456,-76],[62,444,-15],[58,444,21],
   [0,497,-105],[40,475,-82],[45,472,-78],[64,460,-14],[60,460,21],
   [0,5,-177],[0,-119,-112],[91,-52,-82],[111,14,-46],[93,68,-64],
   [0,168,-151],[0,-111,-117],[85,-48,-89],[103,13,-55],[86,63,-72],
   [0,156,-153],[-67,51,-114],[-74,48,-108],[-106,36,-41],[-100,36,21],
   [-64,133,-109],[-71,130,-104],[-102,118,-22],[-96,118,21],[-62,167,-105],
   [-69,164,-100],[-98,152,-18],[-92,152,21],[-47,353,-87],[-52,350,-83],
   [-74,338,-4],[-70,338,21],[-39,459,-80],[-43,456,-76],[-62,444,-15],
   [-58,444,21],[-40,475,-82],[-45,472,-78],[-64,460,-14],[-60,460,21],
   [-91,-52,-82],[-111,14,-46],[-93,68,-64],[-85,-48,-89],[-103,13,-55],
   [-86,63,-72]
].map(p=>p.map(mm=>mm*.001));
const greaveFaces=[
   [0,0,5,6,1],[2,1,6,7,2],[1,2,7,8,3],[0,3,8,9,4],[0,5,10,11,6],
   [2,6,11,12,7],[1,7,12,13,8],[0,8,13,14,9],[0,10,15,16,11],[3,11,16,17,12],
   [1,12,17,18,13],[0,13,18,19,14],[0,15,20,21,16],[3,16,21,22,17],[1,17,22,23,18],
   [0,18,23,24,19],[2,20,25,26,21],[2,21,26,27,22],[2,22,27,28,23],[2,23,28,29,24],
   [2,31,36,37,32],[0,30,37,36],[3,32,37,38,33],[1,30,38,37],[3,33,38,39,34],
   [0,30,39,38],[2,34,39,40,35],[1,30,40,39],[0,0,41,45,5],[2,41,42,46,45],
   [1,42,43,47,46],[0,43,44,48,47],[0,5,45,49,10],[2,45,46,50,49],[1,46,47,51,50],
   [0,47,48,52,51],[0,10,49,53,15],[3,49,50,54,53],[1,50,51,55,54],[0,51,52,56,55],
   [0,15,53,57,20],[3,53,54,58,57],[1,54,55,59,58],[0,55,56,60,59],[2,20,57,61,25],
   [2,57,58,62,61],[2,58,59,63,62],[2,59,60,64,63],[2,31,65,68,36],[0,30,36,68],
   [3,65,66,69,68],[1,30,68,69],[3,66,67,70,69],[0,30,69,70],[2,67,35,40,70],
   [1,30,70,40]
];
// Right-side crown from Blender. Each row is a nine-point cross section
// in the helmet frame, in thousandths. The opposite side shares the cut.
const crownRings=[
 [
  [[86,165,0],[104,137,54],[107,131,58],[118,107,79],[128,51,43],[128,27,0],[109,63,-47],[93,102,-66],[86,137,-47]],
  [[163,216,-16],[189,179,54],[193,170,58],[210,138,85],[226,63,39],[227,30,-16],[199,79,-76],[175,131,-101],[164,178,-76]],
  [[152,220,-20],[193,191,50],[199,182,54],[225,154,81],[258,78,35],[264,42,-20],[219,83,-80],[181,131,-105],[159,179,-80]],
  [[174,229,-26],[214,201,43],[220,193,47],[245,166,74],[276,92,28],[280,57,-26],[236,97,-85],[200,143,-110],[180,189,-85]],
  [[232,255,-45],[268,230,11],[274,223,14],[298,198,36],[331,133,-1],[338,101,-45],[297,137,-93],[262,178,-113],[241,219,-93]],
  [[289,280,-66],[325,267,-19],[331,262,-17],[356,246,1],[393,196,-30],[403,170,-66],[362,191,-106],[325,219,-123],[301,250,-106]],
  [[332,314,-95],[364,315,-60],[370,313,-58],[394,308,-44],[436,279,-67],[450,260,-95],[412,264,-125],[376,275,-138],[349,293,-125]],
  [[355,361,-125],[378,369,-98],[383,369,-97],[402,372,-86],[441,363,-104],[457,355,-125],[428,349,-148],[398,347,-157],[373,352,-148]],
  [[358,438,-150],[376,444,-131],[380,445,-130],[395,447,-122],[428,446,-135],[442,442,-150],[419,436,-166],[394,433,-173],[374,434,-166]],
  [[368,522,-169],[382,523,-154],[385,523,-153],[396,523,-147],[419,518,-157],[428,514,-169],[411,514,-182],[393,515,-187],[379,518,-182]],
  [[405,609,-184],[413,606,-175],[415,605,-175],[421,602,-171],[434,595,-177],[439,591,-184],[429,595,-192],[419,600,-195],[411,605,-192]],
  [[504,732,-197],[505,731,-196],[505,731,-196],[505,731,-196],[506,731,-196],[506,730,-197],[505,731,-198],[505,731,-198],[504,731,-198]]
 ],
 [
  [[138,144,-50],[163,140,-10],[168,138,-8],[186,132,8],[218,104,-19],[228,88,-50],[198,96,-84],[170,109,-99],[150,126,-84]],
  [[190,227,-76],[215,225,-44],[220,223,-42],[239,218,-29],[271,192,-51],[282,177,-76],[252,183,-103],[224,194,-115],[203,210,-103]],
  [[203,246,-94],[225,252,-69],[230,252,-68],[247,253,-58],[279,237,-74],[291,224,-94],[264,221,-115],[237,223,-124],[217,232,-115]],
  [[225,287,-117],[239,294,-98],[242,294,-97],[254,297,-90],[279,292,-102],[289,287,-117],[271,281,-133],[252,279,-140],[237,281,-133]],
  [[231,362,-140],[238,366,-129],[240,367,-129],[245,370,-125],[259,371,-132],[265,370,-140],[256,365,-149],[246,362,-153],[238,361,-149]],
  [[215,457,-163],[215,457,-162],[216,457,-162],[216,457,-162],[217,457,-162],[217,457,-163],[216,457,-164],[216,457,-164],[215,457,-164]]
 ]
];
// The scarf is articulated separately from the still pose. Integrating the
// direction along each strip keeps its length constant as a gust travels out.
function makeScarf(neck,scarlet,dusk){
 const segments=26,across=4;
 const tails=[scarlet,dusk].map((mat,i)=>{
   const geo=new T.PlaneGeometry(1,1,across-1,segments);
   const tail=mesh(neck,geo,mat);
   tail.name=i?'Scarf lining':'Scarf';
   tail.frustumCulled=false;
   geo.attributes.position.setUsage(T.DynamicDrawUsage);
   return geo;
 });
 // Keep sudden walk/attack transitions from snapping both tails at once.
 let drag=0;
 return function windScarf(dt,move){
   const t=reduced?0:time;
   drag=mix(drag,move,1-Math.exp(-8*dt));
   const gust=.5+.32*sin(t*1.63)+.18*sin(t*2.37);
   for(let k=0;k<tails.length;k++){
     const geo=tails[k],p=geo.attributes.position,step=(k?1.59:2.03)/segments;
     let x=.078,y=.002-.032*k,z=-.139-.03*k;
     for(let i=0;i<=segments;i++){
       const u=i/segments,free=ease(u*2.6);
       const wave=4.35*t-8.3*u+.54*k+.48*sin(1.65*t-2*u);
       const ripple=8.2*t-14*u-1.6*k;
       const pitch=.31-.15*k-.32*u+(.13+.29*free+.18*gust)*sin(wave)
                   +free*.12*sin(ripple);
       const yaw=-.38+.34*u+free*(.19*cos(wave*.84)-.49*drag);
       const cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);
       if(i){x+=step*cp*cy;y+=step*sp;z+=step*cp*sy}
       // Roll the free edge into and out of the light. Pin the collar row.
       const roll=free*(.54*sin(wave-.6)+.27*sin(ripple-.7))+.16;
       const half=(k ? .06 : .092)*(1-.19*u)*(1-.97*ease((u-.82)/.18));
       const cr=cos(roll),sr=sin(roll),tilt=i?sp:0;
       for(let j=0;j<across;j++){
         const edge=2*j/(across-1)-1;
         const fold=(j===1 ? .27 : j===2 ? -.09 : 0)*half;
         const h=edge*half*cr-fold*sr,d=edge*half*sr+fold*cr;
         p.setXYZ(i*across+j,x-h*tilt*cy-d*(i?sy:0),y+h*(i?cp:1),z-h*tilt*sy+d*(i?cy:1));
       }
     }
     p.needsUpdate=true;
     geo.computeVertexNormals();
   }
 };
}
// Nox's regalia is built in the knight's bone frames. Batch the facets by
// material on each bone, so the crown, horns and plates need no extra rig.
function dressDemonKing(bone){
 const two={side:T.DoubleSide};
 const plate=pbr(0x303345,.72,.34,two),rim=pbr(0x9294a7,.83,.28,two);
 const obsidian=pbr(0x171522,.54,.43,two),bronze=pbr(0xb78850,.76,.34,two);
 const dusk=pbr(0x510d1b,.14,.77,two),scarlet=pbr(0x991426,.07,.68,two);
 const fire=basic(0xff3816,two),abyss=basic(0x080610,two);
 fire.color.multiplyScalar(2.6);
 const sections=new Map();
 function face(mat,...points){
   if(!sections.has(mat))sections.set(mat,[]);
   const out=sections.get(mat);
   for(let i=2;i<points.length;i++)out.push(...points[0],...points[i-1],...points[i]);
 }
 function finish(parent){
   for(const [material,points] of sections){
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
     geo.computeVertexNormals();
     const piece=mesh(parent,geo,material);
     piece.receiveShadow=material!==fire;
   }
   sections.clear();
 }
 // A plate with a raised central ridge and a contrasting bevel.
 function shield(mat,edge,peak,outline,width=.06){
   const inset=outline.map(p=>p.map((v,i)=>mix(v,peak[i],width)));
   inset.forEach((p,i)=>{
     const j=(i+1)%inset.length;
     face(mat,peak,p,inset[j]);
     face(edge,outline[i],outline[j],inset[j],p);
   });
 }
 // Sweep a polygonal cross section through each horn. The base bands
 // interrupt the long ridges without adding separate meshes.
 function horn(side,path,bands=[]){
   const points=path.map(([x,y,z])=>V(side*x,y,z));
   let prev;
   for(let i=0;i<points.length;i++){
     const t=points[min(i+1,points.length-1)].clone().sub(points[max(0,i-1)]).normalize();
     const u=V(-t.y,t.x,0).normalize(),v=t.clone().cross(u);
     const ring=[];
     for(let j=0;j<12;j++){
       const angle=j*PI/6,radius=path[i][3]*(j%2?.89:1);
       ring.push(points[i].clone().addScaledVector(u,radius*cos(angle)).addScaledVector(v,radius*sin(angle)).toArray());
     }
     if(prev)for(let j=0;j<12;j++){
       const k=(j+1)%12;
       const mat=bands.includes(i)?bronze:j%3===0?plate:obsidian;
       face(mat,prev[j],prev[k],ring[k],ring[j]);
     }
     prev=ring;
   }
 }
 // A narrow gilt channel runs up the fluted inner face of each tine.
 function crown(side,rings,band){
   let previous;
   rings.forEach((row,i)=>{
     const ring=row.map(([x,y,z])=>[side*x*.001,y*.001,z*.001]);
     if(previous)for(let j=0;j<ring.length;j++){
       const k=(j+1)%ring.length;
       const inlay=i===band||(j===1&&i<8);
       const mat=inlay?bronze:(j===0||j===3||j===6)?plate:obsidian;
       face(mat,previous[j],previous[k],ring[k],ring[j]);
     }
     previous=ring;
   });
 }
 const head=bone('head');
 const helm=group(head,0,.022,.003);
 helm.scale.set(.379,.49,.445);
 mesh(helm,new T.SphereGeometry(1,16,12),obsidian,0,.056,-.013).scale.set(.166,.205,.185);
 for(const s of [-1,1]){
   const pp=(x,y,z)=>[s*x,y,z];
   crown(s,crownRings[0],3);
   crown(s,crownRings[1],2);
   // The visor is a single recessed, ember-lit chevron.
   face(abyss,pp(0,.09,.209),pp(.155,.117,.112),pp(.153,-.03,.11),pp(0,-.07,.209));
   face(fire,pp(0,.018,.217),pp(.068,.036,.189),pp(.144,.069,.134),
     pp(.085,.023,.178),pp(0,-.004,.217));
   shield(plate,bronze,pp(.077,.136,.201),[
     pp(0,.022,.223),pp(.084,.048,.184),pp(.17,.09,.098),
     pp(.179,.217,.042),pp(.09,.185,.123),pp(0,.291,.077)],.084);
   shield(obsidian,rim,pp(.07,-.035,.195),[
     pp(0,-.012,.222),pp(.087,.016,.177),pp(.165,.055,.106),
     pp(.129,-.076,.118),pp(.061,-.137,.133),pp(0,-.175,.171)]);
   for(let j=0;j<3;j++){
     const x=.025+.029*j;
     face(abyss,pp(x,-.022+.009*j,.221-.012*j),pp(x+.016,-.014+.009*j,.212-.012*j),
       pp(x-.009,-.102+.015*j,.193-.011*j));
   }
   shield(obsidian,bronze,pp(.146,.119,.141),[
     pp(.079,.059,.188),pp(.153,.282,.087),pp(.188,.108,.047),pp(.166,.074,.12)]);
 }
 shield(plate,bronze,[0,.18,.24],[[0,.409,.118],[.049,.155,.202],[0,.008,.235],[-.049,.155,.202]],.15);
 shield(fire,obsidian,[0,.177,.25],[[0,.222,.238],[.014,.17,.247],[0,.125,.242],[-.014,.17,.247]],.12);
 finish(helm);
 glow(helm,0xff260e,0,.025,.225,.56,.54);

 // Interlocking cuirass, flared pauldrons and folded mantle.
 const shoulders=[],chest=group(bone('spine2'));
 chest.scale.set(.94,torsoLength,.89);
 const lames=Array.from({length:3},()=>{
   const pivot=group(chest,0,-.047,0);
   return {pivot,panels:group(pivot,0,.047,0)};
 });
 for(const s of [-1,1]){
   const p=(x,y,z)=>[s*x,y,z];
   for(let j=0;j<3;j++){
     const y=-.177+j*.077,z=.136+j*.018,w=.18+j*.021;
     shield(plate,bronze,p(.088,y+.049,z+.017),[
       p(0,y-.034,z+.015),p(w,y+.042,.069),p(w,y+.136,.086),p(0,y+.088,z+.024)]);
     finish(lames[j].panels);
   }
   shield(plate,rim,p(.13,.124,.215),[
     p(0,-.04,.2),p(.217,.073,.14),p(.238,.212,.064),p(.146,.26,.095),p(0,.188,.195)]);
   shield(obsidian,bronze,p(.126,.158,.217),[
     p(0,.032,.219),p(.205,.134,.166),p(.235,.241,.101),p(0,.15,.212)],.085);
   finish(chest);
   const socket=group(chest,.19*s,.19,0);
   const pauldron=group(socket,-.19*s,-.19,0);
   shoulders.push({s,socket});
   // Three overlapping plates slope away from the neck to a hooked blade.
   for(let j=0;j<3;j++){
     const y=.023+j*.059,x=.362+j*.031,z=.135+j*.013;
     shield(j===2?plate:obsidian,j===1?rim:bronze,p(.29,y+.095,z+.03),[
       p(.164,y+.103,.102),p(.297,y-.046,z),p(x,y+.033,.063),
       p(x+.041,y+.119,-.04),p(.29,y+.142,-.16),p(.183,y+.125,-.112)],.099);
     face(plate,p(.164,y+.103,.102),p(.183,y+.125,-.112),p(.29,y+.142,-.16),p(.29,y+.095,z+.03));
   }
   horn(s,[[.24,.216,-.014,.061],[.324,.27,-.038,.054],[.346,.282,-.044,.05],
           [.419,.332,-.076,.027],[.493,.416,-.104,.001]],[2]);
   horn(s,[[.315,.18,.059,.04],[.395,.211,.039,.025],[.501,.29,-.013,.001]]);
   finish(pauldron);
 }
 shield(obsidian,bronze,[0,.076,.254],[[0,.196,.222],[.081,.096,.224],[0,-.064,.206],[-.081,.096,.224]],.15);
 shield(fire,bronze,[0,.083,.273],[[0,.156,.248],[.03,.093,.26],[0,.006,.253],[-.03,.093,.26]],.2);
 finish(chest);
 const cloak=group(chest,0,.223,0);
 for(const s of [-1,1]){
   const p=(x,y,z)=>[s*x,y,z];
   // The heavy cape hangs in still, tapered folds behind the arms.
   const hem=[.095,.19,.30,.41,.456,.531,.55];
   for(let i=0;i<6;i++){
     const fold=j=>p(hem[j],-1.267-.052*(j%2)-.045*j,-.275+(j%2)*.106);
     const top=j=>p(.08+j*.055,0,-.139+.013*j);
     face(i%2?dusk:scarlet,top(i),top(i+1),fold(i+1),fold(i));
   }
 }
 finish(cloak);
 const neck=group(bone('neck'));
 neck.scale.set(.70,.66,.73);
 for(let j=0;j<3;j++){
   const wrap=mesh(neck,new T.TorusGeometry(.164+j*.016,.043,8,24),j===1?dusk:scarlet,0,-.019-j*.024,.007);
   wrap.rotation.set(1.52,-.13*j,.13);
 }
 // Split tabard, waist clasp and matching ridged greaves.
 for(const s of [-1,1]){
   const p=(x,y,z)=>[s*x,y,z];
   shield(dusk,scarlet,p(.05,-.136,.238),[
     p(0,.046,.171),p(.119,-.013,.144),p(.141,-.415,.215),
     p(.028,-.348,.245),p(0,-.246,.229)]);
   for(let i=0;i<2;i++){
     const y=-.088+i*.093,z=.224-i*.016;
     shield(plate,bronze,p(.08,y+.005,z),[
       p(0,y-.088,z+.012),p(.175,y+.005,.133),p(.155,y+.083,.112),p(0,y+.039,z)]);
   }
 }
 shield(obsidian,bronze,[0,.034,.255],[[0,.114,.195],[.068,.035,.201],[0,-.079,.24],[-.068,.035,.201]],.18);
 const belt=group(bone('pelvis'));
 belt.scale.set(.86,.78,.83);
 finish(belt);
 for(const side of ['L','R']){
   const forearm=group(bone('forearm_'+side));
   forearm.scale.set(.86,armLength,.89);
   mesh(forearm,cylinder(.079,.094,.16,10),plate,0,.116,0);
   for(const y of [.04,.18])mesh(forearm,cylinder(.091,.097,.019,10),bronze,0,y,0);
   const metals=[plate,obsidian,bronze,rim];
   for(const [material,...indices] of greaveFaces){
     face(metals[material],...indices.map(i=>greavePoints[i]));
   }
   finish(bone('shin_'+side));
 }
 return {helm,shoulders,lames,cloak,windScarf:makeScarf(neck,scarlet,dusk)};
}
function makeFighter(boss){
 const root=group(scene),roll=group(root,0,.86),body=group(roll,0,-.86);
 root.scale.setScalar(boss?1.69:1);
 const model=add(body,cloneRig(knight.scene)),bone=k=>model.getObjectByName(k);
 const skin=bone('body');skin.material=skin.material.clone();
 skin.material.color.set(boss?0x928796:0xd3d0ca);skin.material.metalness=.8;skin.material.roughness=.78;
 model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=o.receiveShadow=true}});
 const clips=(boss?['Idle']:['Idle','Run']).map(name=>knight.animations.find(c=>c.name===name));
 const anim=new T.AnimationMixer(model);
 const acts=(boss?tailorNox(skin,clips):clips).map(clip=>anim.clipAction(clip).play());
 // Keep procedural offsets separate from the mixer's cached animation tracks.
 if(boss){acts[0].paused=true;anim.update(0)}
 const fingers=boss?articulateGloves(skin):null;
 const poseBase=[];
 model.traverse(o=>{if(o.isBone)poseBase.push([o,o.quaternion.clone()])});
 const regalia=boss?dressDemonKing(bone):null;
 if(!boss)for(const s of [-1,1]){
 const arm=bone(s<0?'upperarm_R':'upperarm_L');
 const plate=group(arm,0,.038,0);
 for(let layer=0;layer<2;layer++){
 const size=.136-layer*.012;
 const shell=mesh(plate,new T.SphereGeometry(size,16,8,0,TAU,0,1.46),layer===1?black:steel,0,.042*layer);
 shell.rotation.x=PI;shell.scale.y=.65;
 const lip=mesh(plate,new T.TorusGeometry(size,.009,5,22),gold,0,.042*layer-.012);
 lip.rotation.x=PI/2;
 }

 }
 const cloth=boss?null:mesh(body,new T.PlaneGeometry(1,1,18,25),capeMat);
 if(cloth){cloth.frustumCulled=false;cloth.castShadow=true}
 if(!boss)curlGauntlet(skin,bone('hand_R'));
 const sword=boss?null:equipPlayer(bone('hand_R'));
 body.traverse(o=>{if(o.isMesh&&!o.isSprite)o.castShadow=true});

 const fighter={boss,poseBase,root,roll,body,bone,model,anim,acts,cloth,...regalia,pos:root.position,
  hp:boss?380:100,yaw:0,move:0,hit:0,turn:0};
 if(boss){
   const joints=Object.fromEntries(poseBase.map(([joint])=>[joint.name,joint]));
   fighter.bone=k=>joints[k]||bone(k);
   fighter.fingers=fingers;
   fighter.legRest=['shin_L','shin_R','foot_L','foot_R'].map(k=>[joints[k],joints[k].position.clone()]);
   fighter.motion={};
   fighter.fade=new Map();
   body.traverse(part=>{
     if(!part.material)return;
     const mat=part.material;
     if(!mat.transparent)mat.alphaHash=true;
     fighter.fade.set(mat,mat.opacity);
   });
   return fighter;
 }

 // Short, time-limited ribbon with a bright cutting edge.
 const tint=0xffe2b8;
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
 return {...fighter,...sword,trail,buf,tip:V()};
}
const P=makeFighter(false),B=makeFighter(true);
function pointBone(a,b,offset){
 const start=a.getWorldPosition(V()),d=b.getWorldPosition(V()).sub(start).normalize();
 const q=a.parent.getWorldQuaternion(new T.Quaternion()),iw=q.clone().invert();
 const rot=new T.Quaternion().setFromUnitVectors(d,offset.normalize());
 a.quaternion.premultiply(iw.multiply(rot).multiply(q));a.updateWorldMatrix(false,true);
}
function fabric(f,cloth){
 const attr=cloth.geometry.attributes.position;
 const neck=f.body.worldToLocal(f.bone('neck').getWorldPosition(V()));
 for(let i=0;i<attr.count;i++){
 const u=i%19/18-.5,v=Math.floor(i/19)/25,k=sin(7*u+1.4*sin(v*3.7-time*2.4)),flap=sin(v*9-time*5);
 const rag=.025*sin(i%19*81.1)*v**8;
 attr.setXYZ(i,neck.x*(1-v)+u*(.48+.43*v)+v*v*.24+flap*v*.08,neck.y-.016-v*(1.19-.21*f.move)+rag+v*.044*flap,
   min(neck.z-.184,-.13-.207*ease(v*4))-.063*(1-cos(v*PI))-.39*f.move*v-.046*k-.032*sin(24*u+v*4)+.12*u*u);
 }
 attr.needsUpdate=true;cloth.geometry.computeVertexNormals();
}
function posePlayer(f,dt,swing,pitch,reach,energy,rolling,guard){
 const {body,root,roll,acts,anim,bone,grip}=f;
 root.rotation.y=f.yaw;
 const run=clamp(f.move);
 acts[0].setEffectiveWeight(1-run);acts[1].setEffectiveWeight(run);
 for(const [joint,q] of f.poseBase)joint.quaternion.copy(q);
 const moving=run>.1&&rolling===0;
 const walkAngle=moving?ang(atan2(stickMove.x,stickMove.z)-f.yaw):0;
 const reverse=abs(walkAngle)>PI*.55;
 acts[1].timeScale=reverse?-1.25:1.25;anim.update(dt);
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
 // The ready blade crosses the chest without turning the shoulders away.
 const torsoTurn=mix(sin(-1.04),sin(swing),reach);
 bone('spine2').rotation.y+=.18+.44*torsoTurn+.22*guard;
 bone('spine1').rotation.x+=.27*reach+.44*sin(PI*rolling);
 if(rolling>0){bone('thigh_L').rotation.x+=sin(PI*rolling)*.8;bone('thigh_R').rotation.x+=sin(PI*rolling)*.9}
 body.updateWorldMatrix(true,true);
 const q=body.getWorldQuaternion(new T.Quaternion());
 const arm=bone('upperarm_R'),elbow=bone('forearm_R'),hand=bone('hand_R');
 const local=V(sin(swing)*cos(pitch),sin(pitch),cos(swing)*cos(pitch));
 const armOffset=mix(-.67,-.33,reach);
 pointBone(arm,elbow,V(armOffset+local.x*reach,-.86+reach*(.8+local.y),.14+reach*local.z*.8).applyQuaternion(q));
 alignWrist(arm,elbow,hand,local,q,reach);
 pointBone(bone('upperarm_L'),bone('forearm_L'),V(.32+.48*reach,-.84,.12+guard*.53).applyQuaternion(q));
 pointBone(bone('forearm_L'),bone('hand_L'),V(-.54,.33+guard*.44,.82).applyQuaternion(q));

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
 fabric(f,f.cloth);
}

// A short step out of the throne scene would cross the entire arena in
// .36 seconds. Change poses during the camera move, with both feet down.
const courtScale=.79;
function placeNox(c){
 const sector=c?.sector;
 const inCourt=!!sector&&focus>.5;
 seated=inCourt?0:1;
 const m=B.motion;
 if(!inCourt){
   B.pos.set(-.145,dais-.34,throneZ);
   B.root.scale.setScalar(1.69);
   m.gait=null;B.yaw=B.move=0;
 }else{
   const {origin,walk}=sector;
   B.pos.copy(ground(origin.x,origin.y));
   B.root.scale.setScalar(courtScale);
   if(m.gait?.walk!==walk)m.gait=planFootfalls(walk,m.gait?B.yaw:null);
   B.yaw=m.gait.heading(walk.progress);
   B.move=c.mode==='sectorAim'&&walk.progress<1?1:0;
 }
 const opacity=ease(abs(focus*2-1));
 B.root.visible=opacity>0;
 for(const [mat,alpha] of B.fade)mat.opacity=alpha*opacity;
}

// The low passing foot was posed in Blender. Heel height in millimetres,
// then pitch in milliradians, sampled from toe-off to the next planted sole.
const bootRoll=[[0,0],[6,26],[24,103],[40,137],[48,108],[47,59],[39,0],[28,-42],[15,-61],[3,-25],[0,0]];
function planFootfalls(walk,previous){
 const {legs,total,duration}=walk;
 const facing=leg=>PI-leg.dir*PI/2;
 const initial=previous??facing(legs[0]);
 const turns=[],width=.96/duration;
 let last=initial;
 for(const leg of legs){
   // Step back on a reversal instead of pivoting on a planted boot.
   let change=ang(facing(leg)-last);
   if(abs(change)>2||abs(change)<.01)continue;
   const start=clamp(leg.start/total-width*.5,0,1-width),prev=turns.at(-1);
   // On two tight bends, turn back through neutral instead of spinning.
   if(prev&&start-prev.start<width*.55&&change*prev.change>0)change=-change;
   turns.push({start,width,change});
   last+=change;
 }
 function heading(p){
   let yaw=initial;
   for(const {change,width,start} of turns)yaw+=change*ease((p-start)/width);
   return yaw;
 }
 // The first and last steps take half a stride each.
 const startCount=Math.round(clamp(total*unit/(courtScale*.51)+1,duration*1.78,duration*2.32));
 function layout(count,first){
   let cost=0;
   const footprints=[];
   function track(t){
     const {x,y}=battle.sectorPosition(walk,t/(count-1));
     return ground(x,y);
   }
   for(let i=0;i<count+2;i++){
     const t=clamp(i-1,0,count-1),side=i%2?-first:first;
     const yaw=heading(t/(count-1)),rest=t===0||t===count-1;
     const point=rest?track(t):track(t-.5).lerp(track(t+.5),.5).lerp(track(t),.34);
     const offset=V(side*.17,0,rest?side*.047:0).multiplyScalar(courtScale);
     point.add(offset.applyAxisAngle(chainUp,yaw));
     // Leave enough room for the other boot to pass on the inside of a turn.
     if(i>0){
       const across=V(side,0,0).applyAxisAngle(chainUp,heading(clamp((i-1.5)/(count-1))));
       const other=footprints[i-1].point;
       const gap=across.dot(point.clone().sub(other));
       const shift=max(0,.15-gap);
       cost+=shift*shift;
       // Don't displace the two feet at rest between rounds.
       const share=rest?0:i===2?1:.5;
       point.add(across.clone().multiplyScalar(shift*share));
       other.add(across.multiplyScalar(shift*(share-1)));
     }
     footprints.push({point,yaw});
   }
   return {walk,count,footprints,heading,first,cost};
 }
 // Try either lead foot. Shorten the stride if a corner crowds the boots.
 let best;
 for(let count=startCount;count<=startCount+2;count++){
   const r=layout(count,-1),l=layout(count,1),choice=r.cost<=l.cost?r:l;
   if(!best||choice.cost<best.cost)best=choice;
   if(best.cost<.002)break;
 }
 return best;
}
function walkingPose(gait){
 const {walk,count,footprints,heading,first}=gait,p=walk.progress;
 const t=p*(count-1);
 const stride=t<.5?t*2:t>count-1.5?count-(count-1-t)*2:t+.5;
 const i=clamp(Math.floor(stride),0,count-1),u=clamp(stride-i);
 const swing=i%2?-first:first,phase=ease(u);
 const from=footprints[i],to=footprints[i+2],stance=footprints[i+1];
 const k=phase*10,j=min(9,Math.floor(k));
 const curve=axis=>mix(bootRoll[j][axis],bootRoll[j+1][axis],k-j)*.001;
 const flight={point:from.point.clone().lerp(to.point,phase),
   yaw:mix(from.yaw,to.yaw,phase),lift:curve(0),pitch:curve(1)};
 const pos=battle.sectorPosition(walk,p),yaw=heading(p);
 const passing=V(swing*.155,0,0).multiplyScalar(courtScale).applyAxisAngle(chainUp,yaw);
 flight.point.lerp(ground(pos.x,pos.y).add(passing),.52*sin(PI*u)**2);
 const amplitude=ease(stride)*ease(count-stride);
 const lead=amplitude*(heading(min(1,p+.12/walk.duration))-yaw);
 // Drive the opposite arm from actual foot separation, including backsteps.
 const R=swing<0?flight:stance,L=swing>0?flight:stance;
 const strideZ=(R.point.x-L.point.x)*sin(yaw)+(R.point.z-L.point.z)*cos(yaw);
 return {
   R,L,
   weight:-swing*sin(PI*u)**2,
   beat:Math.tanh(strideZ*3.5)*amplitude,
   drive:amplitude,lead
 };
}
function noxGesture(f,dt){
 const m=f.motion,gait=m.gait?walkingPose(m.gait):null;
 const beat=gait?.beat??0,weight=gait?.weight??0,lead=gait?.lead??0;
 const t=reduced?0:time;
 const breath=t*1.44+.21*sin(.89*t)+.14*sin(.38*t);
 const lungs=d=>reduced?0:sin(breath-d)-.17*sin(2*(breath-d));
 const stir=reduced?0:ease((sin(t*.79-.8)+.55)*.81)*(.76+.24*cos(t*.39));
 const hit=sin(PI*clamp(f.hit/.22));
 // Keep the helmet level over the supporting foot. The shoulders turn
 // slightly before the pelvis. Let the arms trail the change of direction.
 const look=clamp(ang(face(f.pos,P.pos)-f.yaw),-.49,.49)*seated;
 m.gaze=mix(m.gaze||0,look,1-Math.exp(-5*dt));
 m.turn=mix(m.turn||0,m.gaze,1-Math.exp(-3*dt));
 const gaze=m.gaze*seated,turn=m.turn*seated;
 const shift=seated?-.055-.072*max(0,turn)-.015*stir:.029*weight;
 const rise=.005*abs(weight);
 f.body.position.set(shift,-.86+rise,0);
 f.roll.position.set(0,.86+(seated?-.09:.213),0);
 f.roll.rotation.set(0,0,0);
 const {bone}=f;
 const hips=bone('pelvis'),low=bone('spine1'),ribs=bone('spine2'),chest=bone('chest');
 hips.rotation.y+=.12*seated+.08*beat;
 hips.rotation.z+=.035*seated-.014*weight;
 low.rotation.x+=(seated ? .11 : .042)-.017*lungs(0);
 low.rotation.y+=-.07*seated-.08*beat+.06*turn;
 low.rotation.z+=seated*(.164-.018*stir)+.009*weight;
 ribs.rotation.x+=.067*seated-.021*lungs(.32)-.07*hit;
 ribs.rotation.y+=-.065*seated-.076*beat+.11*turn+.05*stir*seated+.22*lead;
 ribs.rotation.z+=.115*seated+.008*lungs(.35);
 chest.rotation.z+=.048*seated;
 chest.rotation.x-=.015*lungs(.55)+.035*hit;
 const neck=bone('neck'),head=bone('head');
 neck.rotation.z-=.17*seated;
 neck.rotation.y+=.28*gaze+.044*beat+.22*lead;
 neck.rotation.x+=.025*seated+.019*lungs(.69);
 head.rotation.y+=.44*gaze+.032*beat+.16*lead;
 head.rotation.x+=.037*seated+.025*lungs(.88)-.09*stir*seated-.09*hit;
 head.rotation.z+=.041*stir*seated;
 f.lames.forEach(({pivot},i)=>{
   const w=(3-i)/3;
   pivot.rotation.set(-w*(.12*seated-.025*lungs(.1)),-w*(.12*turn-.08*beat),-w*.15*seated);
 });
 for(const {s,socket} of f.shoulders){
   const roll=.026*lungs(s<0 ? .57 : .78)+s*beat*.036;
   bone(s<0?'clavicle_R':'clavicle_L').rotation.x+=.66*roll;
   socket.rotation.set(-roll*.83,s*roll*.58,s*roll+.043*seated);
 }
 if(f.hp<=0){
   const drop=ease((age-.08)/.91);
   f.roll.rotation.set(-drop*1.51,0,.22*sin(PI*drop));
   f.roll.position.y=mix(.77,.215,drop);
 }
 return {gait,beat,stir,shift,rise};
}
// Analytic two-link IK in model space. Use the bend pole to choose the
// knee/elbow plane. The contact arm also has a fixed elbow support height.
function poseNox(f,dt){
 const {body,root,bone}=f;
 root.rotation.y=f.yaw;
 for(const [joint,q] of f.poseBase)joint.quaternion.copy(q);
 for(const [joint,p] of f.legRest)joint.position.copy(p);
 const {gait,beat,stir,shift,rise}=noxGesture(f,dt);
 body.updateWorldMatrix(true,true);
 const frame=body.getWorldQuaternion(new T.Quaternion());
 const local=joint=>body.worldToLocal(joint.getWorldPosition(V()));
 function orient(joint,rotation,weight=1){
   const q=joint.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(frame);
   joint.quaternion.slerp(q.multiply(new T.Quaternion().setFromEuler(rotation)),weight);
 }
 function bend(upper,lower,end,target,pole,support=0,soft=0){
   const start=local(upper),axis=target.clone().sub(start);
   const a=lower.position.length(),b=end.position.length();
   // Ease the elbow into extension before it reaches full length.
   const startEase=a+b-soft;
   const distance=axis.length();
   const d=soft&&distance>startEase ? a+b-soft*Math.exp((startEase-distance)/soft)
     : clamp(distance,abs(a-b)+.0001,a+b-.0001);
   axis.normalize();
   const along=(a*a+d*d-b*b)/(2*d),height=sqrt(max(0,a*a-along*along));
   const center=start.clone().addScaledVector(axis,along);
   const radial=pole.sub(start);
   radial.addScaledVector(axis,-radial.dot(axis)).normalize();
   if(support>0){
     const up=V(0,1,0).addScaledVector(axis,-axis.y);
     const y=clamp((1.28-center.y)/max(.0001,height*up.length()),-.999,.999);
     const side=V().crossVectors(axis,up.normalize()).normalize();
     if(side.dot(radial)<0)side.negate();
     radial.lerp(up.multiplyScalar(y).addScaledVector(side,sqrt(1-y*y)),support).normalize();
   }
   const middle=center.addScaledVector(radial,height);
   pointBone(upper,lower,middle.clone().sub(start).applyQuaternion(frame));
   pointBone(lower,end,target.clone().sub(middle).applyQuaternion(frame));
 }
 // Footprints are fixed in world space, even when the torso pivots.
 for(const side of ['R','L']){
   const right=side==='R',s=right?-1:1;
   const thigh=bone('thigh_'+side),shin=bone('shin_'+side),foot=bone('foot_'+side);
   const pole=V(s*.26,.92,.87);
   let point,flex,yaw;
   if(gait){
     const boot=gait[side];
     point=root.worldToLocal(boot.point.clone());
     point.y=-.082-rise+(boot.lift||0);
     point.x-=shift;
     flex=boot.pitch||0;
     yaw=ang(boot.yaw-f.yaw)+s*.075;
     pole.x+=.24*sin(yaw);
     // Soften the last few millimetres of knee extension without sliding
     // the sole or pulling the pelvis down at the end of a long step.
     const length=shin.position.length()+foot.position.length();
     const excess=max(0,point.distanceTo(local(thigh))-length+.02);
     const stretch=1+min(.06,excess*excess/(excess+.02)/length);
     shin.position.multiplyScalar(stretch);
     foot.position.multiplyScalar(stretch);
   }else if(right){
     point=V(.395-shift,.714+.014*stir,.677-.035*stir);
     pole.set(.133,1.131,.452);
     flex=.32+.18*stir;yaw=.62;
   }else{
     point=V((-.084-root.position.x)/1.69-shift,.422,1.126/1.69);
     pole.x=.093;
     flex=0;yaw=-.12;
   }
   bend(thigh,shin,foot,point,pole);
   orient(foot,new T.Euler(1.96+flex,yaw,right&&seated ? .11 : 0,'YXZ'));
   bone('toe_'+side).rotation.x-=gait ? .42*max(0,flex) : right ? .069*stir : 0;
 }

 // The helmet drives the hand target, so breathing and looking towards
 // the player cannot pull the chin off the knuckles.
 const chin=body.worldToLocal(f.helm.localToWorld(V(0,-.175,.171)));
 for(const side of ['R','L']){
   const right=side==='R',s=right?-1:1;
   const upper=bone('upperarm_'+side),lower=bone('forearm_'+side),hand=bone('hand_'+side);
   // Nox stays at rest during volleys. Only the walking stride swings an arm.
   const target=right?V(-.336,.91,.117):V(.347,.916,.138);
   const pole=V(s*.54,1.01,-.13);
   if(seated){
     if(right){
       target.copy(chin).add(V(-.129,-.063,.026));
       pole.set(-.548,1.282,.163);
     }else{
       target.copy(local(bone('shin_R'))).add(V(.122,.128,-.108));
       pole.set(.33,1.18,.052);
     }
   }else{
     target.z+=.135*s*beat;
     target.y+=.029*beat*beat;
   }
   bend(upper,lower,hand,target,pole,right?seated:0,.062);
   hand.rotation.z+=.04*beat;
   if(seated)orient(hand,right?new T.Euler(-.12,.04,-.82,'YXZ'):
     new T.Euler(-.04+.04*stir,.71,1.77,'YXZ'));
   // Spread pronation along the vambrace instead of twisting the wrist seam.
   const twist=new T.Quaternion(0,hand.quaternion.y,0,hand.quaternion.w).normalize();
   twist.slerp(new T.Quaternion(),.32);
   lower.quaternion.multiply(twist);
   hand.quaternion.premultiply(twist.invert());
 }
 for(const {joint,sign,j,angle,thumb,lane} of f.fingers){
   const rest=sign===1 ? .99 : .165+.1*stir+.05*lane;
   const curl=seated?rest:.4+.09*lane;
   const fan=j===0?lane*(1-curl)*.11:0;
   joint.rotation.set(thumb?angle*curl:fan,0,-sign*(thumb ? .28 : angle)*curl);
 }
 f.cloak.scale.y=1-.61*seated;
 f.cloak.rotation.z=-.18*seated-.016*beat;
 f.windScarf(dt,gait?.drive??0);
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
function blocksKnight(x,z){
 return state==='home'&&z>P.pos.z&&abs(x-P.pos.x)<2.1;
}
function weather(dt){
 for(let i=0;i<rainArray.length;i+=6){
 let y=rainArray[i+1]-dt*13.8;
 if(y<0){y+=13;rainArray[i]=rnd(-15,15)}
 const x=rainArray[i]+=dt*2.5;
 rainArray[i+1]=y;rainArray[i+3]=x-.052;rainArray[i+4]=y+.291;rainArray[i+5]=rainArray[i+2];
 }
 rainGeo.attributes.position.needsUpdate=true;
 drift.forEach(({o,x},i)=>o.position.x=x+3.3*sin(time*.19+i));
 let fireCount=0;
 fires.forEach(({x,z,light,flame},i)=>{
 // Near the rim, a brazier can fall between the roaming knight and camera.
 if(blocksKnight(x,z))return;
 const k=sin(i+time*17)*.07+cos(time*9+i*13)*.12;
 if(light)light.intensity=42+72*k;flame.material.opacity=.95+k;
 for(let j=0;j<26;j++){
 const t=(j*.618+time*(1.16+.16*cos(j)))%1,s=j%5===0?.014:.156*(1-t);
 dummy.position.set(x+.274*cos(j*41+i)*(1-t)+t*t*.34,1.48+t*(j%5===0?2.5:.86),z+.205*sin(j*16+i)*(1-t));
 dummy.rotation.z=-t*.44;dummy.scale.set(s,.028+s*2.63,s);dummy.updateMatrix();
 fireMesh.setMatrixAt(fireCount++,dummy.matrix);
 }
 });
 fireMesh.count=fireCount;fireMesh.instanceMatrix.needsUpdate=true;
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
let hurt=0,lastPlayerVisible=true;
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
 if(P.root.visible)floorUniforms.footA.value.copy(P.pos);
 else floorUniforms.footA.value.set(100,0,100);
 floorUniforms.footB.value.copy(B.pos);floorUniforms.clock.value=time;
 cutaway.value.copy(camera.position);
 for(const a of fires)a.flame.visible=camera.position.distanceTo(a.flame.position)>3.55&&
   !blocksKnight(a.x,a.z);
 for(const o of banners)o.visible=camera.position.distanceTo(o.position)>3.7;
 const reflect=quality>.7;
 floorUniforms.wet.value=reflect?1:0;
 r.shadowMap.needsUpdate=reflect||P.root.visible!==lastPlayerVisible||sun.shadow.map===null||r.info.render.frame%4===0;
 lastPlayerVisible=P.root.visible;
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
const chainUp=V(0,1);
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

// One instanced pass for soft reflected light, impact rims and fine trails.
// Geometry lives in the battle plane. Long trails are analytic strokes, so
// the same path works when the display skips a frame or the game is paused.
const ink=new T.InstancedBufferGeometry();
const tile=new T.PlaneGeometry(2,2);
ink.setIndex(tile.index);ink.setAttribute('position',tile.attributes.position);
const inkLimit=2700;
function inkAttribute(name){
 const a=new T.InstancedBufferAttribute(new Float32Array(inkLimit*4),4);
 ink.setAttribute(name,a);a.setUsage(T.DynamicDrawUsage);
 return a;
}
const inkShape=inkAttribute('shape'),inkStyle=inkAttribute('style'),inkColor=inkAttribute('tint');
const floorLight=mesh(scene,ink,new T.ShaderMaterial({
 uniforms:{clipCourt:{value:false}},
 vertexShader:`attribute vec4 shape,style,tint;
 varying vec2 p,floorXY;varying vec3 form;varying vec4 paint;
 void main(){
   vec2 d=shape.zw-shape.xy;
   float l=length(d);
   vec2 a=l>.001?d/l:vec2(1.,0.);
   vec2 b=vec2(-a.y,a.x);
   float r=style.x;
   float padding=style.z<.5?0.:style.y*2.;
   p=position.xy*vec2(l*.5+r+padding,r+padding);
   vec2 xy=(shape.xy+shape.zw)*.5+a*p.x+b*p.y;
   floorXY=xy;
   vec3 world=vec3((xy.x-320.)*${unit},style.w,(xy.y-276.)*${unit}+${centerZ});
   form=vec3(l*.5,style.xy);
   paint=tint;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
 fragmentShader:`uniform bool clipCourt;varying vec2 p,floorXY;varying vec3 form;varying vec4 paint;
 void main(){
   vec2 border=abs(floorXY-vec2(320.,276.))-vec2(240.,78.);
   float clipFade=clipCourt?1.-smoothstep(0.,9.,max(border.x,border.y)):1.;
   float d=length(vec2(max(0.,abs(p.x)-form.x),p.y));
   float falloff;
   if(form.z>0.){
     float ring=abs(d-form.y)/max(form.z,fwidth(d)*.72);
     falloff=exp2(-4.*ring*ring)+.14*exp2(-ring*ring);
   }else{
     float t=d/form.y;
     falloff=pow(max(0.,1.-t*t),2.)*exp2(-4.*t*t);
   }
   gl_FragColor=vec4(paint.rgb,paint.a*falloff*clipFade);
 }`,
 transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide
}));
floorLight.material.forceSinglePass=true;
floorLight.frustumCulled=false;floorLight.renderOrder=5;ink.instanceCount=0;
const fxColor=new T.Color();
function lightStroke(x,y,u,v,radius,color,alpha,h,rim=0){
 if(alpha<.002||radius<=0||ink.instanceCount>=inkLimit)return;
 const i=ink.instanceCount++;
 inkShape.setXYZW(i,x,y,u,v);
 inkStyle.setXYZW(i,radius,rim,rim>0?1:0,h);
 fxColor.set(color);
 inkColor.setXYZW(i,fxColor.r,fxColor.g,fxColor.b,alpha);
}
function fxGlow(x,y,radius,color,alpha){
 lightStroke(x,y,x,y,radius,color,alpha,.044);
}
function fxRing(x,y,radius,color,alpha,width){
 lightStroke(x,y,x,y,radius,color,alpha,.055,width);
}
function fxLine(x,y,u,v,width,color,alpha,height=.08){
 lightStroke(x,y,u,v,width,color,alpha,height);
}
function glint(x,y,size,color,energy,height){
 fxLine(x-size,y,x+size,y,max(.78,size*.049),color,energy,height);
 fxLine(x,y-size*.58,x,y+size*.58,max(.72,size*.044),color,energy*.74,height);
}
function scatter(x,y,t,range,n,color,energy=1,offset=0){
 if(reduced||t<0||t>=1)return;
 for(let i=0;i<n;i++){
   const a=i*2.39996+offset,r=range*(.72+.27*cos(i*16.07))*sqrt(t);
   const u=cos(a)*r,v=sin(a)*r;
   fxLine(x+u,y+v,x+u*(.66+.31*t),y+v*(.66+.31*t),1.45-.6*t,color,
     energy*(1-t)**2*(1.25+.7*sin(i*5)),.12+sin(PI*t)*(.22+.2*sin(i*3)));
 }
}
function syncInk(){
 for(const a of [inkShape,inkStyle,inkColor]){
   a.clearUpdateRanges();a.addUpdateRange(0,ink.instanceCount*4);a.needsUpdate=true;
 }
}

// Cross sections authored in Blender. Rebuild the bevels here so every
// projectile can share one geometry, even in the sixteen-wave finale.
function relief(){
 const positions=[],values=[];
 return {
   triangle(a,b,c,shine){
     positions.push(...a,...b,...c);values.push(shine,shine,shine);
   },
   finish(){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
     g.setAttribute('lustre',new T.Float32BufferAttribute(values,1));
     g.computeVertexNormals();return g;
   }
 };
}
function gemCut(profile,tips){
 const g=relief(),n=tips*2;
 let last;
 for(const [r,w,h,b,bright,dark] of profile){
   const row=[];
   for(let i=0;i<n;i++){
     const a=i*TAU/n,s=i%2?w:r;
     row.push([sin(a)*s,i%2?b:h,-cos(a)*s]);
   }
   if(last)for(let i=0;i<n;i++){
     const j=(i+1)%n;
     g.triangle(last[i],row[i],last[j],i%2?dark:bright);
     g.triangle(last[j],row[i],row[j],i%2?bright:dark);
   }
   last=row;
 }
 for(let i=0;i<n;i++)g.triangle(last[i],[0,.355,0],last[(i+1)%n],i%2?2.8:5);
 return g.finish();
}
const surfaceCuts=[[1,0.472,-0.045,-0.055,0,0],
 [1,0.472,0.02,0.018,0.16,0.09],
 [0.943,0.437,0.093,0.085,2,1],
 [0.82,0.384,0.098,0.082,0.74,0.38],
 [0.726,0.326,0.065,0.053,0.1,0.18],
 [0.59,0.294,0.142,0.112,1.8,0.49],
 [0.257,0.218,0.255,0.231,1.38,0.66],
 [0.164,0.143,0.292,0.308,3.8,1.5]];
const innerCuts=[[1,.52,0,0],[.72,.36,.105,.1,.35,1.31],[.33,.25,.27,.25,2.15,1.15]];
function metalPool(g,capacity){
 const m=new T.ShaderMaterial({
   vertexShader:`attribute float lustre;
   varying vec3 N,base,viewDir;varying float shine;
   void main(){
     vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
     N=normalize(normalMatrix*mat3(instanceMatrix)*normal);
     viewDir=-v.xyz;shine=lustre;base=instanceColor;
     gl_Position=projectionMatrix*v;
   }`,
   fragmentShader:`varying vec3 N,base,viewDir;varying float shine;
   void main(){
     vec3 v=normalize(viewDir),n=normalize(N);
     if(dot(v,n)<0.)n=-n;
     vec3 r=reflect(-v,n);
     float band=pow(max(0.,1.-abs(r.y-.32)*2.),4.);
     float key=pow(max(0.,dot(r,normalize(vec3(-.45,.5,.73)))),15.);
     float rim=pow(1.-max(0.,dot(v,n)),3.);
     float intensity=.6+.32*n.y+.22*n.x+band*.65+key*1.6;
     vec3 col=base*shine*intensity+sqrt(base)*(.13*rim+.33*band+.95*key)*min(1.,shine);
     gl_FragColor=vec4(col,1.);
   }`,
   side:T.DoubleSide
 });
 const obj=new T.InstancedMesh(g,m,capacity);
 obj.setColorAt(0,new T.Color(1,1,1));obj.count=0;
 obj.frustumCulled=false;scene.add(obj);
 return obj;
}
const crowns=metalPool(gemCut(surfaceCuts,5),8);
const stars=metalPool(gemCut(innerCuts,5),384);
const prisms=metalPool(gemCut([[1,.77,0,0],[.73,.6,.12,.16,.52,1.5],[.36,.29,.24,.31,2.2,.8]],4),48);
function stamp(pool,color,power){
 if(pool.count>=pool.instanceMatrix.count)return;
 dummy.updateMatrix();
 pool.setMatrixAt(pool.count,dummy.matrix);
 pool.setColorAt(pool.count++,fxColor.set(color).multiplyScalar(power));
}
function crystal(pool,p,radius,color,angle,power,height=.08){
 dummy.position.set((p.x-320)*unit,height,centerZ+(p.y-276)*unit);
 dummy.rotation.set(0,-angle,0);
 dummy.scale.setScalar(radius*unit);
 stamp(pool,color,power);
}
function drawComets(st){
 for(const a of st.stars){
   const {x,y,size:r,giant,rotation}=a,falling=a.type==='falling';
   const outside=max(0,80-x,x-560,198-y,y-354);
   const gain=(a.alpha??1)*(a.hitApplied?.42:1)*(falling?1:1-ease((outside-r)/48));
   if(gain<.01||x<-r-45||x>640+r+45||y<-r-45||y>415+r)continue;
   const color=giant?0xffc26e:0xafd6ff;
   if(falling){
     // A single rim follows the current collision circle. No landing preview.
     fxRing(x,y,r,color,gain*.62,1.27);
     fxGlow(x,y,r*1.52,color,gain*.58);
     if(!reduced){
       // Streamers taper down the velocity vector. Dust left at the tips
       // retraces the turning crown instead of sliding with the camera.
       for(let i=0;i<5;i++){
         let lastX=x,lastY=y;
         for(let j=0;j<=7;j++){
           const t=j*.043,k=1-j/8,b=rotation+i*TAU/5-a.spin*t;
           const px=x-a.vx*t+sin(b)*r*.93,py=y-a.vy*t-cos(b)*r*.93;
           if(j)fxLine(px,py,lastX,lastY,1.1+3.6*k,color,.18*k,.082);
           lastX=px;lastY=py;
         }
       }
       const ticks=giant?32:12;
       for(let i=0;i<ticks;i++){
         const u=(time*1.8+i*.618)%1,b=i*2.39996;
         const x0=x-a.vx*u*.54+cos(b)*r*.87,y0=y-a.vy*u*.54+sin(b)*r*.87;
         fxLine(x0,y0,x0-a.vx*.021,y0-a.vy*.021,1.16,color,.89*(1-u));
       }
     }
     crystal(crowns,a,r,color,rotation,gain*.98,.12);
     const h=.15+r*unit*.37;
     glint(x,y,r*.39,giant?0xffffdb:0xf4fcff,gain*.95,h);
     for(let i=0;i<5;i++){
       const b=rotation+i*TAU/5,s=sin(b),c=cos(b);
       const glimmer=reduced?.48:.5+.45*cos(b*3+time*2);
       glint(x+s*r,y-c*r,r*.12,color,glimmer,.22);
     }
   }else{
     if(!reduced){
       const t=min(a.age,.055),prev=a.spiral?battle.spiralStarPosition(a.spiral,a.age-t):null;
       fxLine(x,y,prev?prev.x:x-a.vx*t,prev?prev.y:y-a.vy*t,r*.52,color,.38*gain);
     }
     fxGlow(x,y,r*2.15,color,.27*gain);
     crystal(stars,a,r,0xc4dfff,rotation,1.1*gain);
   }
 }
 for(const b of st.burstEffects){
   const {x,y,age,duration,giant,size}=b,p=age/duration,q=1-p;
   const tint=giant?0xffc376:0xb6dbff;
   fxGlow(x,y,size*1.45,tint,q*q*(reduced?.24:1.15));
   if(reduced)continue;
   const radius=size*(.28+1.05*(1-q*q*q));
   fxRing(x,y,radius,tint,q*q*.61,1.25+2*q);
   fxRing(x,y,radius*.91,tint,q*q*.39,1.1);
   glint(x,y,size*q,0xfffcf1,q*q*1.45,.13);
   scatter(x,y,p,size*1.55,giant?48:14,tint,1.8,b.rotation);
   if(giant){
     for(let i=0;i<55;i++){
       const a=i*2.39996,d=radius*(.65+.41*sin(i*4.7)),h=.08+sin(p*PI)*(.69+.56*cos(i*1.84));
       const px=x+cos(a)*d,py=y+sin(a)*d;
       fxLine(px,py,px+cos(a)*q*4,py+sin(a)*q*4,1.5,tint,1.33*q,h);
     }
   }
 }
}

function drawEcho(e){
 const r=battle.ECHO_SHARD_RADIUS;
 for(const shard of e.shards){
   const age=e.elapsed-shard.start;
   if(age<0||e.elapsed>=shard.end)continue;
   const at=t=>battle.echoShardPosition(shard,max(0,t));
   const p=at(age),after=shard.rebound&&age>=shard.rebound.time;
   const color=after?0xff7ebd:0xad7bfd,gain=shard.hitApplied?.33:1;
   const next=at(age+.002),angle=atan2(next.x-p.x,p.y-next.y);
   fxGlow(p.x,p.y,r*2.9,color,.55*gain);
   fxRing(p.x,p.y,r,color,.55*gain,1.22);
   crystal(prisms,p,r,color,angle,1.42*gain);
   if(reduced)continue;
   // Sample the actual folded path so the ribbon turns at the wall even
   // after a frame drop. A reversal lights the contact point just once.
   let last=p,dx=0,dy=0;
   for(let i=1;i<=12;i++){
     const t=age-i*.014;
     if(t<0)break;
     const q=at(t),u=q.x-last.x,v=q.y-last.y,k=1-i/13;
     fxLine(last.x,last.y,q.x,q.y,1+4*k,color,gain*.56*k);
     fxLine(last.x+v,last.y-u,q.x+v,q.y-u,1.08,color,.53*gain*k);
     if(dx*u<0||dy*v<0){
       const a=dx*u<0?(last.x<320?80:560):last.x;
       const b=dy*v<0?(last.y<276?198:354):last.y;
       fxGlow(a,b,27,color,k*.93);
       fxRing(a,b,19*(1-k),color,k*.59,1.5);
       scatter(a,b,1-k,29,9,color,1.9);
     }
     last=q;dx=u;dy=v;
   }
 }
}
function drawVortices(v){
 for(const storm of v.storms){
   const age=v.elapsed-storm.start;
   if(age<0||age>=storm.duration)continue;
   const center=battle.vortexCenter(storm,age);
   const color=storm.direction===1?0x70b8ff:0xff9042;
   const release=storm.enhanced?age-storm.releaseAge:-2;
   if(!reduced){
     // Tapered wisps echo the outer and counter-rotating inner currents.
     // Keep the paths between the bright, damaging cores visible.
     for(let arm=0;arm<6;arm++){
       let x=center.x,y=center.y;
       const inner=arm>=3;
       if(inner&&release>.22)break;
       const spin=(inner?storm.innerPhase-storm.spin*1.25*age:storm.spin*age+storm.phase)+arm*TAU/3;
       const sense=Math.sign(storm.spin)*(inner?-1:1);
       const count=quality<.8?16:24;
       for(let j=1;j<=count;j++){
         const t=j/count,a=spin-sense*(1-t)*(inner?3:3.65);
         const r=(storm.enhanced?50:43+9*sin(3.4*age+storm.phase))*t*(inner?.51:1);
         const u=center.x+cos(a)*r,w=center.y+sin(a)*r;
         const force=(inner?.59:.68)*sin(PI*t)*(inner?clamp(1-release/.22):1);
         fxLine(x,y,u,w,inner?1.4:2.45,color,force*.84,.066);
         if(!inner){
           fxLine(x,y,u,w,6*t,color,.11*force,.07);
           if(j%3===0){
             const air=age*2.15+arm*1.83+j*2.27;
             const r0=r+5*sin(air);
             const px=center.x+cos(a)*r0,py=center.y+sin(a)*r0;
             fxLine(px,py,px+sin(a)*4,py-cos(a)*4,1.3,color,force,.19+.11*cos(air));
           }
         }
         x=u;y=w;
       }
     }
     if(release>=0&&release<.22)for(const p of storm.releases)
       scatter(p.x,p.y,release/.22,25,6,color,1.3);
   }
   for(const orb of storm.particles){
     const {index,radius:r,hitApplied}=orb;
     const p=battle.vortexParticlePosition(storm,index,age,center);
     const {x,y}=p,core=index===battle.VORTEX_ORBITERS;
     if(x<80-r-6||x>560+r+6||y<198-r-6||y>354+r+6)continue;
     const power=hitApplied?.32:1;
     const charging=index>=6&&!core&&release>-.8&&release<0;
     if(!reduced){
       let last=p;
       for(let j=1;j<=8;j++){
         const t=age-j*.013;
         if(t<0)break;
         const q=battle.vortexParticlePosition(storm,index,t,battle.vortexCenter(storm,t));
         const f=1-j/9;
         fxLine(last.x,last.y,q.x,q.y,r*f*.83,color,power*.53*f);
         last=q;
       }
     }
     fxGlow(x,y,r*(core?3.8:2.8),color,power*(core?.73:.45));
     fxRing(x,y,r,color,power*.91,1.5);
     if(charging)fxRing(x,y,r+3+4*(-release),0xfff8e9,.67,1.2);
     crystal(prisms,p,r*.93,color,storm.spin*age+index,power*(core?1.65:1.2));
     if(core)glint(x,y,r*1.3,color,power,.25);
   }
 }
}

function forgedLink(){
 const section=[[0.32,0.083],[0.19,0.28],[-0.21,0.28],[-0.32,0.09],[-0.32,-0.09],[-0.21,-0.28],[0.19,-0.28],[0.32,-0.083]];
 const path=[[0.79,0.59,1,0],
   [0.68416,0.985,0.86603,0.5],
   [0.395,1.27416,0.5,0.86603],
   [0,1.38,0,1],
   [-0.395,1.27416,-0.5,0.86603],
   [-0.68416,0.985,-0.86603,0.5],
   [-0.79,0.59,-1,0],
   [-0.79,-0.59,-1,0],
   [-0.68416,-0.985,-0.86603,-0.5],
   [-0.395,-1.27416,-0.5,-0.86603],
   [0,-1.38,0,-1],
   [0.395,-1.27416,0.5,-0.86603],
   [0.68416,-0.985,0.86603,-0.5],
   [0.79,-0.59,1,0]];
 const g=relief(),values=[1.94,.81,.38,.15,.34,.57,.71,.29];
 const loop=path.map(([x,y,nx,ny])=>section.map(([r,z])=>[x+r*nx,y+r*ny,z]));
 for(let i=0;i<loop.length;i++){
   const a=loop[i],b=loop[(i+1)%loop.length];
   for(let j=0;j<8;j++){
     const k=(j+1)%8;
     g.triangle(a[j],b[j],b[k],values[j]);g.triangle(b[k],a[k],a[j],values[j]);
   }
 }
 return g.finish();
}
function barbedTip(){
 const g=relief(),tip=[0,0,0],crest=[0,-.59,.38],heel=[0,-1,.1];
 for(const s of [-1,1]){
   const flank=[.49*s,-.79,0],notch=[.23*s,-.7,.02];
   g.triangle(tip,flank,crest,s<0?1:2.85);
   g.triangle(crest,flank,notch,.23);g.triangle(crest,notch,heel,1.43);
 }
 return g.finish();
}
const links=metalPool(forgedLink(),1080),hooks=metalPool(barbedTip(),32);
const strikePool=[crowns,stars,prisms,links,hooks];
function tether(x,y,dx,dy,length,size,power,late,fan,recoil=0){
 if(length<1)return;
 const glowColor=late?0xd08cff:0x97f3ef,metal=late?0x965fde:0x879eaf;
 const tipX=x+dx*length,tipY=y+dy*length;
 const head=min(19*size,length),span=max(0,length-head*.78);
 const count=Math.ceil(span/(10.8*size)),pitch=count?span/count:0;
 const z0=fan?.42:.19,z1=.145;
 if(power>.6){
   fxLine(x,y,tipX,tipY,fan?4.6:10,glowColor,fan?.16:.26,.063);
   fxLine(x-dy*size*4,y+dx*size*4,tipX,tipY,1.28,glowColor,.31,.064);
 }
 // Alternate the forged links about the cable axis. A small travelling
 // highlight pulls back from the striking hook as tension releases.
 const turn=-atan2(dy,dx)-PI*.5;
 for(let j=0;j<count;j++){
   const d=span-(j+.5)*pitch,u=d/length;
   const kick=recoil*sin(PI*u)*sin(TAU*(u+recoil))*(fan?4:2);
   const height=mix(z0,z1,u)-.044*sin(PI*u);
   dummy.position.set((x+d*dx-kick*dy-320)*unit,height,centerZ+(y+d*dy+kick*dx-276)*unit);
   dummy.quaternion.setFromAxisAngle(chainUp,turn);
   dummy.rotateX(-PI/2);dummy.rotateY(j%2?1.12:-.37);
   dummy.scale.set(size*.151,pitch*unit/2.2,size*.151);
   const gleam=max(0,1-abs(u-1+recoil*2.3)*6);
   stamp(links,metal,power*(1.05+.32*cos(j*3.08)+.86*gleam));
 }
 dummy.position.copy(ground(tipX,tipY,z1));
 dummy.quaternion.setFromAxisAngle(chainUp,turn);dummy.rotateX(-PI/2);
 dummy.scale.setScalar(head*unit);
 stamp(hooks,glowColor,power*1.06);
 fxGlow(tipX,tipY,size*20,glowColor,.3*power);
}
function drawChains(c){
 for(const a of c.chains){
   const length=a.reachedTipThisFrame?a.maxLength:a.length;
   const dx=cos(a.angle),dy=sin(a.angle);
   const returning=a.age>battle.CHAIN_EXTEND_DURATION&&!a.reachedTipThisFrame;
   const power=returning?.35:1;
   tether(a.x,a.y,dx,dy,length,1,power,a.late,false,returning&&!reduced?1-length/a.maxLength:0);
   if(a.impactAt===undefined||reduced)continue;
   const t=(battle.elapsed-a.impactAt)/battle.CHAIN_SLAM_DURATION;
   if(t<1){
     const x=a.x+dx*a.maxLength,y=a.y+dy*a.maxLength;
     const color=a.late?0xe2b2ff:0xbbfff1;
     scatter(x,y,t,32,10,color,2,a.angle);
     fxRing(x,y,17*sqrt(t),color,1-t,2);
     glint(x,y,23*(1-t),color,1.45*(1-t),.22);
   }
 }
 const s=c.sector;
 if(!s)return;
 const hit=c.mode==='sectorHit',impact=s.impact;
 const recall=impact?.returnAt==null?-1:battle.elapsed-impact.returnAt;
 if(!hit&&(reduced||recall<0||recall>=battle.sectorReturnTime))return;
 const t=hit?clamp((battle.sectorHitTime-c.timer)/battle.CHAIN_EXTEND_DURATION):1;
 const reach=reduced?1:1-(1-t)**2;
 const dirs=hit?s.route[s.step]:impact.dirs;
 const {x,y}=s.origin;
 for(const dir of dirs){
   const a=dir*PI/2;
   battle.forEachSectorChain(dir,hit?battle.sectorWalls(s):impact.walls,(slope,d,side,index)=>{
     const norm=Math.hypot(1,slope),dx=(slope*cos(a)+sin(a))/norm,dy=(slope*sin(a)-cos(a))/norm;
     const pull=hit?0:ease((recall-.045-.009*abs(index))/.204);
     const length=d*norm*reach*(1-pull*pull);
     tether(x,y,dx,dy,length,.65,hit?1.08:.49*(1-pull),false,true,pull);
     if(hit&&t>=1&&!reduced){
       const f=c.timer/(battle.sectorHitTime-battle.CHAIN_EXTEND_DURATION);
       fxGlow(x+dx*length,y+dy*length,13,0xbfffee,f*.58);
     }
   });
 }
}

// Storm ribbons are built from the live hit columns. The discharge runs
// along the floor and up through the air, leaving nearby safe lanes dark.
const drawStorm=(()=>{
 const tints=[0x68f3b1,0xffc458,0xa58aff,0x5bd8ff,0xff7798].map(c=>
   new T.Color(c).lerp(new T.Color(0x65aeff),.64));
 function batch(capacity,vertexShader,fragmentShader,layer){
   const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
   const attr=name=>{
     const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
     geometry.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
     return a;
   };
   const a=attr('source'),b=attr('endpoint'),c=attr('tint');
   const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
     blending:T.AdditiveBlending,vertexShader,fragmentShader});
   const obj=new T.Mesh(geometry,material);
   scene.add(obj);obj.renderOrder=layer;obj.frustumCulled=false;obj.visible=false;
   return {a,b,c,finish(n){
     obj.visible=n>0;
     geometry.instanceCount=n;
     if(n)a.needsUpdate=b.needsUpdate=c.needsUpdate=true;
   }};
 }
 const vary=`attribute vec4 source,endpoint,tint;
   varying vec4 light;
   varying vec3 coord;`;
 const bands=batch(16,vary+`
   void main(){
     light=tint;
     coord=vec3((uv-.5)*source.zw,source.z*.5);
     vec3 p=vec3(source.x+coord.x,.04,source.y-coord.y);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,`varying vec4 light; varying vec3 coord;
   void main(){
     float edge=max(0.,coord.z-abs(coord.x));
     float vein=abs(coord.x)/coord.z;
     float border=1.-smoothstep(.015,.06,edge);
     float leak=.6+.4*sin(21.*coord.y+sin(47.*coord.y));
     float field=.06+.21*exp(-4.*vein)+.34*border*leak;
     gl_FragColor=vec4(light.rgb*field*light.a,1.);
   }`,4);
 // Rounded joins avoid holes between forks. Work in view space so even
 // the side branches retain a bright filament at steep camera angles.
 const arcs=batch(1536,vary+`
   void main(){
     vec3 a=(modelViewMatrix*vec4(source.xyz,1.)).xyz;
     vec3 b=(modelViewMatrix*vec4(endpoint.xyz,1.)).xyz;
     float span=max(.0001,length(b.xy-a.xy));
     vec2 axis=(b.xy-a.xy)/span;
     vec3 p=mix(a,b,uv.x);
     vec2 pad=(uv*2.-1.)*source.w*5.;
     p.xy+=axis*pad.x+vec2(-axis.y,axis.x)*pad.y;
     coord=vec3(uv.x*span+pad.x,pad.y,span)/source.w;
     light=tint;
     gl_Position=projectionMatrix*vec4(p,1.);
   }`,`varying vec4 light; varying vec3 coord;
   void main(){
     float d=length(vec2(max(max(-coord.x,coord.x-coord.z),0.),coord.y));
     float hot=1.-smoothstep(.23,1.05,d);
     float corona=exp(-1.16*d)*(1.-smoothstep(3.,5.,d));
     gl_FragColor=vec4((vec3(.82,.96,1.)*hot+light.rgb*corona)*light.a,1.);
   }`,6);
 let segments=0;
 function emit(x,y,z,X,Y,Z,r,power,tint){
   if(segments>=arcs.a.count)return;
   arcs.a.setXYZW(segments,x,y,z,r);
   arcs.b.setXYZW(segments,X,Y,Z,0);
   arcs.c.setXYZW(segments++,tint.r,tint.g,tint.b,power);
 }
 return (l,arena)=>{
   let lanes=0;
   segments=0;
   if(l&&(l.mode==='strike'||l.mode.endsWith('Strike'))){
     const sweep=l.mode==='sweepStrike',finale=l.mode.startsWith('finale');
     const width=arena.w/(sweep?l.sweepLaneCount:finale?5:16);
     const dense=l.activeStrikes.length>4;
     const lean=touch||quality<.7||reduced;
     for(const strike of l.activeStrikes){
       const id=strike.lane,col=l.reverseColumns?.[id],w=col?.width??width;
       const cx=(col?.left??arena.x+id*width)+w/2;
       const cy=arena.y+arena.h*.5,p=ground(cx,cy);
       const duration=(sweep||col) ? .18 : .16;
       const age=clamp(1-strike.timer/duration);
       const f=reduced ? .58 : age;
       const intensity=(dense ? .74 : 1)*(1.9-1.46*f);
       const tint=tints[(id+l.group+(sweep||finale||col?2:0))%tints.length];
       const half=w*unit*.46;
       bands.a.setXYZW(lanes,p.x,p.z,w*unit,arena.h*unit);
       bands.c.setXYZW(lanes++,tint.r,tint.g,tint.b,.7+intensity*.6);
       // A stable leader gives the strike a readable silhouette. Only
       // the fine branching and corona change during its short lifetime.
       let seed=19311+id*3889+(l.sweepStep??l.reverseStep??l.group)*733;
       const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
       const phase=rand()*TAU+id*2.4;
       const bound=x=>clamp(x,p.x-half,p.x+half);
       const count=lean?24:36;
       const reach=min(half,.96);
       let x=p.x,y=.08,z=p.z;
       for(let i=1;i<=count;i++){
         const t=i/count,H=.08+t*10.6;
         const drift=sin((18+id*1.01)*t+phase)*.35+sin(38*t+phase*.76)*.12+(rand()-.5)*.45;
         const bend=sin(i*3.3+phase+7*f)*.07;
         const X=p.x+reach*(drift+bend)*min(1,t*12)-p.x*H*.014;
         const Z=p.z+(rand()-.5)*.31+sin(t*18+phase)*.12;
         const r=(.03+.016*(1-f))*(1-.42*t);
         emit(x,y,z,X,H,Z,r,intensity*(1.8-t),tint);
         if((i+id*3)%5===3){
           let bx=X,by=H,bz=Z;
           const count=lean?4:7,sign=rand()<.5?-1:1;
           const length=reach*(.44+rand()*.57);
           for(let j=1;j<=count;j++){
             const t=j/count;
             const tilt=p.x*H*.014;
             const nx=bound(X+tilt+sign*length*t+reach*(rand()-.5)*.29)-tilt;
             const ny=H-(.63+.2*rand())*t;
             if(ny<.06)break;
             const nz=Z+sin(t*5+phase)*.14;
             emit(bx,by,bz,nx,ny,nz,.008+.021*(1-t),intensity*(1.1-.85*t),tint);
             bx=nx;by=ny;bz=nz;
           }
         }
         x=X;y=H;z=Z;
       }
       for(const side of [-1,1]){
         let x=p.x,z=p.z;
         const count=lean?9:15;
         for(let j=1;j<=count;j++){
           const t=j/count;
           const X=p.x+reach*((rand()-.5)*.46+.22*sin(9*t+phase+side));
           const Z=p.z+side*arena.h*unit*.5*t;
           emit(x,.065,z,X,.065,Z,.031-.014*t,intensity*(1.09-.5*t),tint);
           if((j+id)%3===2){
             const tip=bound(X+reach*(rand()>.5 ? .61 : -.61));
             emit(X,.065,Z,tip,.075,Z-side*.17,.015,.67*intensity,tint);
           }
           x=X;z=Z;
         }
       }
       // Hot contact, a spray of ionized fragments and a fleeting shock front.
       const radius=min(24,w*.44);
       fxGlow(cx,cy,radius,0x83cfff,min(.83,intensity*.61));
       if(!reduced){
         fxRing(cx,cy,radius*(.3+.7*f),0x97d8ff,.48*(1-f),1.25);
         for(let i=0;i<(lean?5:12);i++){
           const a=rand()*TAU,speed=(.38+rand()*.54)*reach;
           const dx=cos(a)*speed,dz=sin(a)*speed;
           const lift=.6+rand()*1.38,t=.09+f*.91,u=t*.81;
           const altitude=t=>.09+t*(lift-1.45*t);
           if(altitude(t)<.09)continue;
           emit(p.x+dx*u,altitude(u),p.z+dz*u,p.x+dx*t,altitude(t),p.z+dz*t,
             .014+.01*rand(),intensity*1.43,tint);
         }
       }
     }
   }
   bands.finish(lanes);
   arcs.finish(segments);
 };
})();

// Both jaws cut right up to the squared face. The spearhead is raised
// above a full-width steel bed, leaving no false refuge at its corners.
const drawSentinel=(()=>{
 const h=battle.bladeHeight*.5;
 function forgeJaw(){
   const v=[],tone=[];
   function face(c,a,b,d,e){
     v.push(...a,...b,...d);tone.push(c,c,c);
     if(e){v.push(...d,...e,...a);tone.push(c,c,c)}
   }
   function strip(c,x,end,z,t,y){
     face(c,[x,y,z],[end,y,z],[end,y,t],[x,y,t]);
   }
   const len=512;
   strip(.065,0,len,-h,h,1.15);
   for(const s of [-1,1]){
     const p=(x,z,y)=>[x,y,s*z];
     // Rails, rear facets, leading bevel and recessed fuller in that order.
     strip(.25,0,len,s*(h-6),s*h,1.4);
     strip(.83,0,len,s*(h-2),s*h,1.55);
     face(.18,p(0,0,1.7),p(32,h-5,1.6),p(45,30,2.2),p(13,0,2.2));
     face(.92,p(2,0,2),p(48,32,2.5),p(len,32,2.5),p(len,29,3.4));
     face(s<0 ? .62 : .24,p(2,0,2),p(48,29,3.4),p(len,29,3.4),p(len,0,6.4));
     face(s<0 ? .32 : .42,p(2,0,2),p(51,13,6),p(len,13,6),p(len,0,6.4));
     face(.97,p(2,0,2),p(48,32,2.5),p(53,29,3.4));
     face(.065,p(20,0,4),p(47,8,6.3),p(len,5,6.5),p(len,0,6.5));
     face(.48,p(56,4,6.5),p(71,1,6.6),p(len,1,6.6),p(len,2.2,6.6));
     face(.76,p(1,h-8,1.8),p(15,h-14,2),p(10,h-8,2.4),p(15,h-3,2));
   }
   face(1.2,[30,6.4,0],[46,7,-4],[61,6.4,0],[46,7,4]);
   strip(1.45,0,2,-h,h,2.3);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
   geo.setAttribute('tone',new T.Float32BufferAttribute(tone,1));
   return geo;
 }
 const forged=forgeJaw();
 const jaws=Array.from({length:4},()=>{
   const mat=new T.ShaderMaterial({
     transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
     uniforms:{span:{value:0},sweep:{value:0},heat:{value:0}},
     vertexShader:`
       attribute float tone; varying float facet; varying vec2 blade;
       uniform float span;
       void main(){
         facet=tone; blade=position.xz;
         vec3 p=position;
         if(p.x>511.){p.x=max(80.,span);blade.x=p.x;}
         gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       }`,
     fragmentShader:`
       varying float facet; varying vec2 blade;
       uniform float span,sweep,heat;
       void main(){
         if(blade.x>span)discard;
         float x=blade.x,z=blade.y;
         float streak=sin(z*2.7+sin(x*.052))*.05+sin(x*.075+z*.067)*.12;
         float band=abs(x+z*.38-sweep);
         float gleam=.62*exp(-band*.055)+.85*exp(-abs(band-9.)*.53);
         float reflection=.54+streak+.28*cos(x*.031+z*.012)+gleam;
         vec3 metal=vec3(.64,.82,.98)*(facet*facet*1.65*reflection+.012);
         float bevel=smoothstep(.81,.98,facet);
         float edge=exp(-x*.17);
         metal+=vec3(.57,.92,1.)*(.38*bevel+edge*(.29+heat*1.7));
         if(facet>1.)metal=vec3(.98,1.97,1.88)*(1.+heat);
         gl_FragColor=vec4(metal,1.);
       }`
   });
   const m=mesh(scene,forged,mat);m.renderOrder=2;m.visible=false;return m;
 });
 function drawJaws(p,a){
   let i=0;
   for(const pair of [p.short,p.long]){
     const first=pair===p.short;
     const y=a.y+((first===p.top)?h:a.h-h);
     const pulse=p.slam&&((p.slam.y<=0)===first)?1-clamp(p.slam.age/.19):0;
     for(const side of [-1,1]){
       const m=jaws[i++],span=side<0?pair.left:pair.right;
       if(span<=0)continue;
       const tip=a.x+(side<0?span:a.w-span);
       m.visible=true;m.position.copy(ground(tip,y));m.scale.set(side*unit,unit,unit);
       const u=m.material.uniforms;
       u.span.value=span;u.heat.value=pulse;
       u.sweep.value=reduced?-90:((p.time*.8+(first?0:.45))%1)*(span+150)-75;
       fxGlow(tip,y,32,0xa8f5ff,.15+.42*pulse);
       if(pulse>0&&!reduced){
         const t=1-pulse;
         for(let j=0;j<8;j++){
           const travel=min(span,(11+j*5)*t),rise=(j%2?1:-1)*(10+29*t)*(1-.11*(j%4));
           const x=tip+side*travel;
           fxLine(x,y+rise,x-side*min(travel,4+7*pulse),y+rise*.83,.75+pulse,0xd6ffff,pulse,.28+.23*sin(PI*t));
         }
       }
     }
   }
 }

 // Project a lit veil from the floating eye to the near edge of the warning.
 // The clear lane, crossing cuts and stop countdown stay on the floor.
 const signal={value:0},locked={value:0},clock={value:0};
 const uniforms={signal,locked,clock};
 const veil=mesh(scene,new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
     varying vec2 ray;
     void main(){
       ray=uv;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec2 ray;
     uniform float signal,locked,clock;
     void main(){
       float x=ray.x*2.-1., d=ray.y;
       float veil=exp(-abs(abs(x)-.993)*130.)+.09;
       float strand=sin(x*48.+sin(x*33.+clock*1.8)*2.);
       veil+=.14*pow(max(strand,0.),7.)+.11*(1.-abs(x));
       vec3 light=mix(vec3(1.,.57,.18),vec3(1.46,.044,.015),locked);
       gl_FragColor=vec4(light,veil*(.28+.72*d)*signal);
     }`
 }));
 veil.renderOrder=4;veil.visible=false;
 const eye=mesh(scene,new T.PlaneGeometry(3.8,1.72),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`
     varying vec2 p;
     void main(){
       p=uv*2.-1.;
       vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
       gl_Position=projectionMatrix*(center+vec4(position.xy,0.,0.));
     }`,
   fragmentShader:`
     varying vec2 p;
     uniform float signal,locked,clock;
     void main(){
       vec3 light=mix(vec3(1.,.56,.16),vec3(1.6,.054,.028),locked);
       vec2 q=p*vec2(2.21,1.);
       float aperture=.055+.40*signal+.14*locked;
       float lid=abs(q.y)-aperture*(1.-q.x*q.x*.59);
       float edge=abs(lid);
       float halo=exp(-edge*7.)*(1.-smoothstep(1.1,1.7,abs(q.x)));
       float lash=1.-smoothstep(.016,.064,edge);
       float r=length(q);
       float angle=atan(q.y,q.x);
       float filaments=.5+.21*sin(angle*28.+r*9.)+.24*cos(angle*38.-clock*3.);
       float iris=1.-smoothstep(.38,.43,r);
       float core=(1.-smoothstep(.30,.40,length(q*vec2(3.8,1.))));
       float glint=1.-smoothstep(.038,.094,length(q-vec2(-.13,.17)));
       float slit=1.-smoothstep(.018,.075,abs(q.y));
       vec3 color=light*(.05+iris*(1.15+filaments)*(1.-core)+2.*exp(-abs(r-.365)*45.));
       color=mix(color,vec3(.011,.003,.007),core)+vec3(3.)*glint;
       color+=light*(lash*1.9+halo*.32);
       float tail=slit*smoothstep(1.1,1.36,abs(q.x))*(1.-smoothstep(1.35,2.21,abs(q.x)));
       color+=light*tail*1.6;
       float a=max(1.-smoothstep(-.02,.046,lid),max(halo*.75,tail));
       gl_FragColor=vec4(color,a*(.24+.76*signal));
     }`
 }));
 eye.renderOrder=5;eye.visible=false;
 const flare=glow(B.bone('head'),0xff1709,0,.052,.255,2.8,.9);
 flare.visible=false;
 function drawEye(p,a){
   const look=battle.currentLook(p);
   if(!look)return;
   const live=p.time>=look.at;
   const charge=battle.gazeCharge(p,look);
   signal.value=live?1:ease(charge);locked.value=live?1:0;
   clock.value=reduced?0:p.time;
   eye.visible=flare.visible=true;
   eye.position.copy(ground(a.x+a.w*.5,a.y-48,.98));
   flare.material.color.set(live?0xff1709:0xffc880);
   flare.material.opacity=.08+.8*charge**3;
   if(charge>.05){
     veil.visible=true;
     const pos=veil.geometry.attributes.position;
     const spread=(.19+.81*signal.value)*a.w/2;
     for(let i=0;i<4;i++){
       const s=i%2?1:-1;
       if(i<2)pos.setXYZ(i,eye.position.x+s*.34,eye.position.y,eye.position.z);
       else ground(a.x+a.w*.5+s*spread,a.y,.095).toArray(pos.array,i*3);
     }
     pos.needsUpdate=true;
     veil.frustumCulled=false;
   }
 }
 function slash(p,a){
   const attack=p.looks.find(m=>p.time<m.cut+battle.cutDuration);
   if(!attack||p.time<attack.cut)return;
   const age=reduced ? .65 : (p.time-attack.cut)/battle.cutDuration;
   for(const mark of p.looks){
     if(mark.cut>attack.cut)continue;
     for(const side of [-1,1]){
       const at=mark.target+side*p.halfGap;
       const x=a.x+(mark.horizontal?0:at),y=a.y+(mark.horizontal?at:0);
       const dx=mark.horizontal?a.w:0,dy=mark.horizontal?0:a.h;
       fxLine(x,y,x+dx,y+dy,2,0xd9fcff,.82,.064);
       if(!reduced){
         const f=side>0?age:1-age;
         fxGlow(x+dx*f,y+dy*f,18,0xd9fcff,.52*(1-age));
       }
     }
   }
 }
 return (p,a)=>{
   for(const m of jaws)m.visible=false;
   eye.visible=veil.visible=flare.visible=false;
   if(!p)return;
   if(p.blades)drawJaws(p,a);
   else{drawEye(p,a);slash(p,a)}
 };
})();

// Reuse the existing sword light between counters. The source is tied to
// the lead impact so wet stone, armour and the dais pick up the same light.
function reflectedStrike(st,c,k){
 pulse.intensity=0;
 if(reduced||quality<.7)return;
 const burst=st?.burstEffects.find(b=>b.giant);
 if(burst){
   pulse.position.copy(ground(burst.x,burst.y,1.68));
   pulse.color.set(0xffc472);pulse.intensity=32*(1-burst.age/burst.duration)**2;
 }else if(c?.mode==='sectorHit'){
   pulse.position.copy(B.pos);pulse.position.y=1.35;
   pulse.color.set(0x95fff1);pulse.intensity=4*clamp(c.timer/battle.sectorHitTime);
 }else if(k&&!k.blades){
   const look=battle.currentLook(k);
   if(look){
     pulse.position.copy(ground(320,150,1.2));
     pulse.color.set(k.time>=look.at?0xff301c:0xffb66e);
     pulse.intensity=7*battle.gazeCharge(k,look)**2;
   }
 }
}
function battlefield(){
 for(const m of strikePool)m.count=0;
 ink.instanceCount=0;
 const {chainPattern:c,starPattern:st,echoPattern:e,vortexPattern:v,lightning:l,knightPattern:k}=battle.active;
 const arena=battle.arena;
 const dodge=state==='fight'&&['dodge','dodgeIntro','execution'].includes(battle.phase);
 // Only the gem is a target, including the transition into execution.
 P.root.visible=!dodge;
 if(dodge){P.trail.visible=false;counter.visible=false}
 court.visible=groundFx.visible=gem.visible=gemEdge.visible=dodge;
 drawStorm(dodge?l:null,arena);
 drawSentinel(dodge?k:null,arena);
 if(!dodge)return;
 reflectedStrike(st,c,k);
 floorLight.material.uniforms.clipCourt.value=!!(v||e);
 fitCourt(c?.sector?.box??arena);
 gem.position.copy(P.pos);gem.position.y=.066;gemEdge.position.copy(gem.position);
 gem.material.color.set(battle.player.invulnerableUntil>battle.elapsed?0xff594b:0x48ffe6);
 // Only warnings, floor boundaries and cut markers still use the canvas.
 groundFx.visible=!!(c||k||e||v||l?.mode.toLowerCase().endsWith('warning'));
 if(groundFx.visible){battle.drawFloor();paint.needsUpdate=true}
 if(st)drawComets(st);
 if(e)drawEcho(e);
 if(v)drawVortices(v);
 if(c)drawChains(c);
 if(ink.instanceCount)syncInk();
 for(const m of strikePool)if(m.count){
   for(const a of [m.instanceMatrix,m.instanceColor]){
     a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true;
   }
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
   [104,151,0],[133,0,0],[212,0,-139],[235,0,0],[316,-151,0],[345,0,0],
   [443,0,167],[466,0,0]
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
const counter=mesh(scene,new T.TorusGeometry(.82,.047,6,38,PI*.85),basic(0xffe3b3,{transparent:true,blending:T.AdditiveBlending}));
counter.material.color.multiplyScalar(4);
function frameCourt(){
 const aspect=W/H;
 if(state==='home'){
   // Keep the controls screen-relative. The player can turn without rotating the camera.
   const wide=aspect>1.2;
   camera.position.set(follow.x+(wide ? 1.05 : .33),2.42,follow.z+(wide?5.14:5.46));
   camera.fov=wide?43:54;
   camera.updateProjectionMatrix();
   scene.fog.density=.033;
   return V(follow.x-(wide ? .42 : .2),1.36,follow.z-2.45);
 }
 // Fit the near corners first. Widen the lens on vertical screens, not the hitbox.
 const tilt=mix(.966,1.32,focus),halfWidth=mix(8.66,3.42,focus);
 const tangent=max(.155,min(1.12,.156/aspect));
 const distance=max(mix(6.08,4.65,focus)/tangent,
   halfWidth/(tangent*aspect*.92)+cos(tilt)*mix(5.21,3.1,focus),
   mix(12.5,9,focus));
 const target=V(0,0,mix(.04,centerZ,focus));
 const high=target.clone().add(V(0,sin(tilt),cos(tilt)).multiplyScalar(distance));
 const near=V(1.04,2.15,7.64),look=V(0,1.48,-1.1);
 if(aspect<1)near.z+=1.35;
 camera.position.copy(near).lerp(high,board);
 look.lerp(target,board);
 camera.fov=mix(aspect<1?59:43,Math.atan(tangent)*360/PI,board);
 camera.updateProjectionMatrix();
 scene.fog.density=mix(.033,.006,board);
 return look;
}
function resetCourt(n,preview=false){
 release();paused=false;homePanel='';age=0;phase2=n>7;
 practice=practicePhase=0;demo=preview?createDemo():null;
 battle.reset(n,demo?.random);
 P.pos.copy(ground(320,310));P.root.scale.setScalar(1);
 P.hp=playerMemory=100;B.hp=bossMemory=380;
 B.motion={gaze:B.motion.gaze,turn:B.motion.turn};
 P.hit=B.hit=P.move=0;P.yaw=PI;
 slash=-1;combo=heal=board=focus=0;
 placeNox(null);
 fxPool.length=0;hurt=flash=quake=0;previousImpact=null;
 pulse.intensity=0;stickMove.set(0,0,0);
}
function returnHome(){
 resetCourt(1);state='home';follow.copy(P.pos);
 audio?.resume();
}
function begin(n=1,training=false,preview=false){
 resetCourt(n,preview);state='fight';practice=training?n:0;
 startAudio();audio?.resume();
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
     p.items--;p.hp=min(p.maxHp,p.hp+12);heal=.8;sound(310,590,.31,.13);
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
   sound(1000,68,.28,.44,true);sound(186,46,.2,.28);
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
 quake=max(0,quake-dt*5.4);flash=max(0,flash-dt*4.3);
 hurt=max(0,hurt-dt*3);heal=max(0,heal-dt);
 for(const f of [P,B])f.hit=max(0,f.hit-dt);
 pulse.intensity=max(0,pulse.intensity-dt*93);
 if(slash>=0){
   if(slash<.23&&slash+dt>=.23){
     const pos=B.pos.clone().add(V(0,1.8,.4));
     burst(pos,combo===3?62:30);pulse.position.copy(pos);pulse.color.set(0xff8b38);pulse.intensity=25;
   }
   slash+=dt;if(slash>.58)slash=-1;
 }
 if(state!=='fight'&&state!=='home')return;
 const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 const z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
 if(demo)demo.steer();
 else if(x||z)stickMove.set(x,0,z).normalize();
 else stickMove.set(stick.x,0,stick.y);
 if(state==='home'){explore(dt);return}
 const before=battle.phase;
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
 P.root.scale.setScalar(1-board*(.23+.15*focus));
 placeNox(c);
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
 const pitch=mix(.86,.43-spin*.65+(combo===3?.81*(1-spin):0),power);
 posePlayer(P,dt,mix(.68,arc,power),mix(pitch,1.32,sin(PI*heal/.8)),power,spin>.06?power:0,0,0);
 poseNox(B,dt);
 counter.visible=slash>=0&&slash<.27;
 if(counter.visible){
   counter.position.copy(P.pos).lerp(B.pos,clamp(slash/.23));counter.position.y=1.3+slash*3;
   counter.rotation.set(.1,.1,combo===2?-.87:.85);counter.material.opacity=sin(PI*slash/.27);
 }
 battlefield();updateParticles(dt);weather(dt);
}
const ivory='#f3e8cf',goldInk='#e1bd80',soft='#bec6cd';
let controls=[],buttons=[];
const mouse={x:-1,y:-1};
const inside=(x,y,b)=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h;
function drawHUD(){
 let c=pen;
 const small=W<770||H<500,s=min(1.42,max(.7,min(W/1170,H/660))),cx=W/2;
 c.clearRect(0,0,W,H);
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function line(x1,y1,x2,y2,color,width=1){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
 function txt(t,x,y,size,color=ivory,align='center',serif=false){
 c.save();c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
 if(color!=='#191715'){c.shadowBlur=5;c.shadowColor='black';c.shadowOffsetY=1}
 c.font=(serif?'600 ':'500 ')+size*s+'px '+(serif?'"Batang","Noto Serif KR",Georgia,serif':'"Malgun Gothic",sans-serif');c.fillText(t,x,y);c.restore();
 }
 function diamond(x,y,d,color,hollow=false){
 c.save();c.translate(x,y);c.rotate(PI/4);rect(-d/2,-d/2,d,d,color);
 if(hollow)rect(-d*.34,-d*.34,d*.68,d*.68,'#131820');c.restore()
 }
 function fade(y1,y2,a){let g=c.createLinearGradient(0,y1,0,y2);g.addColorStop(0,'rgba(4,6,11,'+a+')');g.addColorStop(1,'rgba(4,6,11,0)');rect(0,y1,W,y2-y1,g)}
 fade(0,H*.195,.57);fade(H,H*.75,.82);
 controls=[];buttons=[];
 const u=clamp(min(W/1090,H/620),.84,1.36),pad=clamp(W*.048,18,82);
 const label=(t,x,y,size,color=ivory,align='center',serif=false)=>txt(t,x,y,size/s,color,align,serif);
 function button(id,title,x,y,w,h,key='',primary=false){
   const over=!touch&&inside(mouse.x,mouse.y,{x,y,w,h});
   const ink=primary?'#191715':over?ivory:goldInk;
   const bg=c.createLinearGradient(x,y,x+w,y);
   bg.addColorStop(0,primary?(over?'#ffedc3':'#e7c891'):over?'#363239f5':'#0a0e16dc');
   bg.addColorStop(1,primary?'#cba770':'#12141dcc');
   rect(x,y,w,h,bg);
   c.strokeStyle=primary||over?'#ffdfa2':'#daba854e';c.lineWidth=1;
   c.strokeRect(x+.5,y+.5,w-1,h-1);
   const size=min(h*.39,16*u);
   if(key&&!touch&&(w>130||id==='home'||key.length<=2)){
     const kw=max(24*u,(key.length*8+16)*u),kx=x+w-kw-11*u;
     c.strokeStyle=primary?'#49381975':'#e7c89166';
     c.strokeRect(kx,y+h*.25,kw,h*.5);
     label(key,kx+kw/2,y+h*.51,min(13*u,h*.33),ink);
     label(title,x+16*u,y+h*.5,size,ink,'left',true);
   }else label(title,x+w/2,y+h*.5,size,ink,'center',true);
   buttons.push({id,x,y,w,h});
 }
 function joystick(){
   const home=state==='home',l=home?min(1,H/385,W/360):min(1,H/415,W/625);
   const x=(home?85:88)*l,y=H-(home?89:87)*l;
   function circle(x,y,r,color){
     c.fillStyle='#1016208a';c.strokeStyle=color;c.lineWidth=1.5;
     c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.stroke();
   }
   circle(x,y,57*l,'#ffffff85');circle(x+stick.x*39*l,y+stick.y*39*l,20*l,ivory);
   controls.push(['stick',x,y,(home?95:100)*l]);
 }
 function drawHome(){
   const compact=W<640||H<460,top=min(58*u,H*.08),left=touch?W-pad-min(166*u,W*.43):pad;
   const bw=touch?min(166*u,W*.43):min(238*u,W*.46);
   const h=touch?clamp(H*.114,38,49):clamp(48*u,34,H*.135);
   const base=H-(compact?17:50*u);
   const fg=c.createLinearGradient(0,0,W*.53,0);
   fg.addColorStop(0,'#060912ba');fg.addColorStop(1,'#06091200');rect(0,0,W,H,fg);
   // A crescent and a small four-pointed star echo the eclipse above the throne.
   c.save();c.translate(pad+11*u,top);c.scale(u,u);
   c.strokeStyle=goldInk;c.lineWidth=1.35;c.beginPath();c.arc(0,0,10,0,TAU);c.stroke();
   c.fillStyle=goldInk;c.beginPath();c.arc(0,0,10,.54*PI,1.54*PI);
   c.quadraticCurveTo(-10,0,-1.25,9.92);c.fill();
   for(const [x,y] of [[0,-16],[0,16],[15,0],[-15,0]])line(x*.72,y*.72,x,y,goldInk);
   c.restore();
   label('N  O  X',pad+35*u,top,14*u,goldInk,'left',true);
   line(pad+109*u,top,pad+156*u,top,'#dbb374aa');
   diamond(pad+160*u,top,4*u,goldInk);
   label('월식의 성채',pad-1,top+(compact?35:50)*u,(compact?28:41)*u,ivory,'left',true);
   if(!compact)label('월식의 기사   ·   녹스',pad+2,top+91*u,15*u,soft,'left',true);
   const spacing=h+6*u;
   button('duel','결투 시작',left,base-h-2*spacing,bw,h,'Enter',true);
   button('practice','패턴 연습',left,base-h-spacing,bw,h,'P');
   button('demo','시범 전투',left,base-h,bw,h,'V');
   const guideWidth=(touch?99:158)*u;
   button('help',touch?'조작법':'단축키',W-pad-guideWidth,top-18*u,guideWidth,max(40,42*u),'Tab');
   if(touch)joystick();
   else if(W>560){
     const x=W-pad,sy=base-6*u;
     const hints=[['WASD   /   방향키','이동'],['1 – 7','패턴 연습'],['Shift + 1 – 7','2페이즈 연습'],['H','홈으로']];
     for(let i=0;i<hints.length;i++){
       const y=sy-(3-i)*29*u;
       label(hints[i][0],x-113*u,y,14*u,goldInk,'right');
       line(x-100*u,y-5*u,x-100*u,y+5*u,'#daba8555');
       label(hints[i][1],x-86*u,y,14*u,ivory,'left');
     }
   }else label('WASD / 방향키 이동',W-pad,base-12,13,ivory,'right');
 }
 function drawPanel(){
   const training=homePanel==='practice',wide=W>=600||(H<430&&W>=480);
   const cols=wide?2:1,rows=training?Math.ceil(battle.patterns.length/cols):12/cols;
   const w=min(W-26,(wide?650:392)*u),x=(W-w)/2;
   const header=training?94:57,footer=training?16:62;
   const gap=clamp((H-26-header-footer)/rows,16,training?60*u:40*u);
   const h=header+gap*rows+footer,y=(H-h)/2;
   rect(0,0,W,H,'#02050ab5');rect(x,y,w,h,'#0b1019f7');
   c.strokeStyle='#e1bd8070';c.strokeRect(x,y,w,h);
   diamond(x+22,y+27,8,goldInk,true);
   label(training?'패턴 연습':touch?'조작법':'단축키',x+39,y+27,19,ivory,'left',true);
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
       line(a+9,b+gap*.48,a+col-9,b+gap*.48,'#c0c8d01c');
       label(name,a+10,b,min(15*u,gap*.55),soft,'left');
       label(key,a+col-10,b,min(15*u,gap*.55),goldInk,'right');
     });
     button('sound',muted?'소리 꺼짐':'소리 켜짐',x+16,y+h-51,(w-32)/2,40,'M');
     button('quality',quality>.7?'고화질':'성능 우선',x+16+(w-26)/2,y+h-51,(w-32)/2,40,'G');
   }
 }
 if(state==='home'){
   if(homePanel)drawPanel();
   else drawHome();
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
   if(sector){
     // Keep the marks clear of the potion count on narrow touch screens.
     const marksY=touch&&W<480?y+3.5*s:by+52*s;
     for(let i=0;i<5;i++)diamond(cx+22*s*(i-2),marksY,12*s,i<sector.marks?'#ff3629':ivory,i>=sector.marks);
   }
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
 if(phase==='execution'){
   battle.drawExecution(t);
   c=$('execution').getContext('2d');
 }
 if(touch&&dodge&&!paused&&!demo)joystick();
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
 txt(touch?'홈을 누르면 현재 전투가 종료됩니다':'H  전투 종료 후 홈으로     R  재도전',cx,H*.64,15,goldInk)
 }
 if(state!=='home'){
   const h=touch?42:max(33,36*u),w=touch?51:104*u;
   const y=W<600?50:12;
   button('home','홈',W-w-10,y,w,h,'H');
   if(touch&&state==='fight'&&!paused)button('pause','Ⅱ',W<600?W-61:W-117,W<600?5:y,51,42);
 }
 hud.style.cursor=buttons.some(b=>inside(mouse.x,mouse.y,b))?'pointer':'default';
}
// Compile material variants while the loading overlay is still interactive.
await yieldFrame();
r.setRenderTarget(rt);
await r.compileAsync(scene,camera);
r.setRenderTarget(null);
await r.compileAsync(screenScene,screenCam);
await yieldFrame();
let pointer=null;
function release(){
 keys.clear();
 if(pointer!==null&&hud.hasPointerCapture(pointer))hud.releasePointerCapture(pointer);
 pointer=null;stick.x=stick.y=0;
}
function pause(value){paused=value;release();if(audio){if(value)audio.suspend();else audio.resume()}drawHUD()}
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
   case 'sound':
     muted=!muted;
     if(master)master.gain.value=muted?0:.34;
     if(!muted){startAudio();audio?.resume()}
     break;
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
 if(k==='KeyM'){command('sound');return}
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
returnHome();
advance(.016);
$('loading').remove();
if(test)window.trial={P,B,begin,act,keys,step,advance,animate,film,drawHUD,resize,scene,camera,r,battle,
 get status(){return {state,phase:battle.phase,turn:battle.turn,board,focus,seated,age,hp:P.hp,boss:B.hp,phase2,paused,homePanel,practicePhase,practice,demo:!!demo}}};
else requestAnimationFrame(loop);
window.done=true;
})().catch(e=>{
 console.error(e.stack);
 document.getElementById('loading').textContent='WebGL 2를 사용할 수 없어요. 브라우저의 그래픽 가속을 확인해 주세요.';
});
