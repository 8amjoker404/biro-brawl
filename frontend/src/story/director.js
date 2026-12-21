import * as T from "three";
import {round} from "../game/physics.js";
const {lerp,smoothstep}=T.MathUtils;
const V=T.Vector3;

// Render a depth-aware focus pass only while the film owns the camera.
export function director(renderer,world,cam,pens,sun){
 const screen=new T.Scene(), lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
 let buffer,film,positions;
 const uniforms={image:{value:null},depth:{value:null},focus:{value:0},pixel:{value:new T.Vector2()},strength:{value:1}};
 const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;
 uniform sampler2D image,depth;
 uniform vec2 pixel;
 uniform float focus,strength;
 void main(){
 float z=texture2D(depth,v).x;
 float dist=5000./(5000.-4999.*z);
 float blur=strength*smoothstep(.12,1.,abs(dist-focus)/focus);
 vec3 light=texture2D(image,v).rgb*2.;
 for(int i=0;i<8;i++){
 float a=float(i)*.785398;
 light+=texture2D(image,v+vec2(cos(a),sin(a))*pixel*blur).rgb;
 }
 vec2 uv=v-.5;
 vec3 color=light*.1;
 color*=mix(vec3(1.),vec3(1.11,1.01,.92)*(1.-.76*dot(uv,uv)),strength);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`
 }));
 screen.add(pass);
 const motes=new T.BufferGeometry();
 const points=Array.from({length:270},(_,i)=>new V(Math.sin(i*133.78)*640,12+(i*79)%365,Math.cos(i*88.21)*680));
 motes.setFromPoints(points);
 const dust=new T.Points(motes,new T.PointsMaterial({color:0xffe3af,size:1.35,transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending}));
 dust.visible=false;world.add(dust);
 function render(next,time,mods,reduced){
   if(next!==film){
     film=next;
     positions=round(0,0,film.level,[film.player,film.enemy],0,mods[film.player]).pens.map(p=>[p.position.x-300-p.spec.balance*Math.cos(p.angle),p.position.y-300-p.spec.balance*Math.sin(p.angle),-p.angle]);
   }
   const {cue,t}=film.at(time), shot=cue.shot, u=reduced?.65:smoothstep(t,0,1), a=cam.aspect, mobile=a<.95;
   const [near,far]=positions, mid=new V((near[0]+far[0])/2,8,(near[1]+far[1])/2);
   const yaw=Math.atan2(near[0]-far[0],near[1]-far[1]), range=Math.max(358/a,450,Math.hypot(near[0]-far[0],near[1]-far[1])*1.34+250);
   const onDesk= !["hall","graffiti"].includes(shot);
   const reveal=shot==="ace";
   const slide=shot==="arrival"?1-Math.pow(1-smoothstep(t,.03,.47),2):1;
   pens.forEach((p,i)=>{
     p.visible=onDesk && (reveal?i===2:i<2 && (i===0||shot!=="player"));
     if(!p.visible)return;
     const id=[film.player,film.enemy,film.champion][i];
     p.userData.build(id,i?{}:mods[id]);
     const [x,z,r]=i===2?[0,0,-.29]:positions[i];
     const move=i===1?(1-slide):0;
     p.userData.place(x+move*322,z-move*51,r+move*1.48,move*5);
   });
   let focus=mid, intensity=1;
   const orbit=(at,theta,tilt,r)=>{
     focus=at;
     cam.position.set(Math.sin(theta)*Math.sin(tilt),Math.cos(tilt),Math.cos(theta)*Math.sin(tilt)).multiplyScalar(r).add(at);
   };
   const az=(film.i%2?-.35:.35)+.12*Math.sin(film.i*4);
   const macro=(pos,theta,from,to)=>{
     const pan=(1-u)*30-12;
     orbit(new V(pos[0]+pan,7,pos[1]),theta,.96+.14*u,Math.max(lerp(from,to,u),mobile?238/a:238/a));
   };
   const end=shot==="handoff";
   if(shot==="hall"){
     cam.position.set(490-95*u,310-147*u,820-1180*u);
     focus=new V(60,118,-1890);
   }else if(shot==="graffiti"){
     orbit(new V(lerp(-342,-201,u),0,lerp(43,-114,u)),.44-.72*u,.91,Math.max(285-95*u,124/a));
   }else if(shot==="player")macro(near,az-.52*u,322,182);
   else if(reveal)macro([0,0],-.62+.42*u,247,172);
   else if(shot==="arrival"||shot==="portrait")macro(far,-az+.56*u,339,219);
   else if(shot==="winner"||shot==="salute")macro(positions[film.victor],az+(shot==="winner"?-.6:.45)*u,shot==="winner"?240:325,shot==="winner"?315:205);
   else if(end){
     const rise=smoothstep(t,0,.94);
     const start=film.kind==="opening"?1.04:-az+.55;
     orbit(mid,lerp(start,yaw,rise),lerp(.55,mobile?.93:.79,rise),lerp(Math.max(620,482/a),range,rise));
     intensity=1-rise;
   }else{
     const progress=shot==="logo"?1:u;
     orbit(mid,lerp(-.76,1.04,progress),lerp(.84,.55,progress),lerp(Math.max(520,465/a),Math.max(620,482/a),progress));
   }
   cam.lookAt(focus);
   const width=renderer.domElement.width,height=renderer.domElement.height;
   const ratio=Math.min(1,1440/Math.max(width,height));
   if(!buffer){
      buffer=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
      uniforms.image.value=buffer.texture; uniforms.depth.value=buffer.depthTexture;
   }
   buffer.setSize(Math.floor(width*ratio),Math.floor(height*ratio));
   uniforms.focus.value=cam.position.distanceTo(focus)*(1+.35*(1-u)*intensity);
   uniforms.pixel.value.set(2.55/buffer.width,2.55/buffer.height);
   uniforms.strength.value=intensity;
   dust.visible=!reduced;dust.position.set(time*1.7,Math.sin(time*.44)*8,0);dust.material.opacity=.44*intensity;
   const original=sun.intensity;
   sun.intensity*=1+.16*intensity;
   renderer.setRenderTarget(buffer);
   renderer.render(world,cam);
   renderer.setRenderTarget(null);
   renderer.render(screen,lens);
   sun.intensity=original; dust.visible=false;
 }
 return {render,release(){buffer?.dispose();buffer=null;film=null;uniforms.image.value=uniforms.depth.value=null;},dispose(){this.release();pass.geometry.dispose();pass.material.dispose();}};
}
