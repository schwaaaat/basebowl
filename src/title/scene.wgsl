struct Params { size:vec2f, time:f32, pitch:f32, light:vec2f, stir:f32, quality:f32, center:vec2f, radius:f32, roll:f32 }
@group(0) @binding(0) var<uniform> u:Params;
@group(0) @binding(1) var tex:sampler;
@group(0) @binding(2) var atlas:texture_2d<f32>;
@group(0) @binding(3) var cloud:texture_3d<f32>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
  return vec4f(f32(i&1)*4-1,f32(i>>1)*4-1,0,1);
}
const gold=vec3f(1,.76,.46);
const ivory=vec3f(1,.96,.84);
fn rot(t:f32)->mat2x2f{return mat2x2f(cos(t),sin(t),-sin(t),cos(t));}
fn rand(p:vec2f)->f32{
  var q=fract(p.xyx*vec3f(.1031,.117,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
fn noise(p:vec3f)->f32{return textureSampleLevel(cloud,tex,p/64,0).r;}
fn fbm(p:vec3f)->f32{
  var q=p;
  var n=0.;
  var a=.53;
  for(var i=0;i<4+i32(u.quality);i++){
    n+=noise(q)*a;
    q=q.zxy*2.12+3.7;
    a*=.43;
  }
  return n;
}
fn resin(p:vec3f)->vec3f{
  let t=u.time*.055+u.stir;
  let q=p*2.6;
  let w=vec3f(fbm(q+t),fbm(q.yzx-t+7),fbm(q.zxy+t+13));
  let f=fbm(q*1.2+w*3.8);
  let s=fbm(q*1.6+f*4.+w*5.);
  let layer=.5+.5*sin(31.*f+13.*s+q.y);
  let pearl=smoothstep(.31,.76,s+.24*(layer-.5));
  var col=mix(vec3f(.009,.024,.023),vec3f(.13,.43,.35),pearl*pearl);
  col+=vec3f(.49,.59,.48)*pow(pearl,6.)*.82;
  col+=gold*.42*pow(layer,24.)*smoothstep(.46,.68,f);
  return col;
}
fn seam(p:vec3f)->vec2f{
  let uv=vec2f(atan2(p.z,p.x)*.159155,asin(clamp(p.y,-1.,1.))*.31831)+.5;
  let m=textureSampleLevel(atlas,tex,uv,0);
  if(m.a<.95){return vec2f(1);}
  let d=abs(m.b*255.-128.)*.00125;
  let x=fract(atan2(m.g-.498,m.r-.498)*.159155+10.-d*6.)-.5;
  return vec2f(d,max(abs(x)*.076-.012,d-.071));
}
fn drill(p:vec3f,xy:vec2f,r:f32)->f32{
  let axis=normalize(vec3f(xy,1));
  let t=dot(p,axis);
  return max(length(p-axis*t)-r,.48-t);
}
fn holes(p:vec3f)->f32{
  return min(min(drill(p,vec2f(-.19,.31),.098),drill(p,vec2f(.17,.31),.098)),drill(p,vec2f(-.015,-.095),.128));
}
fn field(p:vec3f)->f32{
  let st=seam(normalize(p));
  return length(p)-1.-.013*(1.-smoothstep(-.011,.004,st.y))-.003;
}
fn bank(d:vec2f)->f32{
  let grid=d*vec2f(25,20);
  let cell=length(fract(grid)-.5);
  let mask=1.-smoothstep(.88,1.,max(abs(d.x)*5.,abs(d.y)*13.));
  return mask*(.3+1.2*(1.-smoothstep(.23,.47,cell)))+.32*exp(-dot(d,d)*29.);
}
fn ball(xy:vec2f,bg:vec3f)->vec3f{
  if(dot(xy,xy)>1.04){return bg;}
  let rz=rot(.29+.12*sin(u.time*.29));
  let ry=rot(.22*sin(u.time*.32)-.13);
  let rx=rot(u.roll);
  let coord=rz*xy;
  let ray=rx*vec2f(0,-1);
  let dir=vec3f((ry*vec2f(0,ray.y)).x,ray.x,(ry*vec2f(0,ray.y)).y);
  let yz=rx*vec2f(coord.y,sqrt(max(0.,1.04-dot(xy,xy))));
  let xz=ry*vec2f(coord.x,yz.y);
  var p=vec3f(xz.x,yz.x,xz.y);
  let twist=rot(.785398);
  let axis=mat3x3f(vec3f(twist[0],0),vec3f(twist[1],0),vec3f(0,0,1));
  var b=axis*p;
  let v=axis*dir;
  var h=1.;
  for(var i=0;i<35;i++){
    h=max(field(b),.003-holes(p));
    if(h<.00045 || length(b)>1.021){break;}
    b+=v*h*.87;
    p+=dir*h*.87;
  }
  if(h>.002){return select(bg,vec3f(.004),length(xy)<.94);}
  let st=seam(normalize(b));
  let drillD=holes(p);
  let thread=1.-smoothstep(-.003,.002,st.y);
  var n=normalize(p);
  if(st.y<.006 || drillD<.022){
    let e=vec3f(.002,0,0);
    let g=vec3f(field(b+e)-field(b-e),field(b+e.yxz)-field(b-e.yxz),field(b+e.zyx)-field(b-e.zyx));
    n=normalize(transpose(axis)*g);
    if(drillD<.022){
      let wall=normalize(vec3f(holes(p+e)-holes(p-e),holes(p+e.yxz)-holes(p-e.yxz),holes(p+e.zyx)-holes(p-e.zyx)));
      n=normalize(mix(wall,normalize(p),smoothstep(.003,.022,drillD)));
    }
  }
  let nx=transpose(ry)*n.xz;
  let ny=transpose(rx)*vec2f(n.y,nx.y);
  n=vec3f(transpose(rz)*vec2f(nx.x,ny.x),ny.y);
  let l=normalize(vec3f(-.67+u.light.x,.82+u.light.y,.56));
  let r=reflect(vec3f(0,0,-1),n);
  let fres=pow(1.-saturate(n.z),3.);
  let scratch=pow(noise(vec3f(p.x*420.+p.y*110.,p.y*6.,p.z*38.)),12.);
  var base=resin(p)*(.4+.83*saturate(dot(l,n)));
  base*=.38+.62*smoothstep(0.,.021,st.x);
  base*=.54+.46*smoothstep(0.,.014,st.y);
  base=mix(base,vec3f(.9,.068,.034)*(.45+.67*saturate(dot(l,n))+.1*sin(st.y*1750.)),thread);
  let glint=bank(rot(-.32)*(r.xy-l.xy*.86))*smoothstep(-.2,.38,r.z);
  let strip=bank(rot(1.16)*(r.xy-vec2f(.86,.33)+u.light*.3))*smoothstep(-.6,.1,r.z);
  let oil=.5+.5*cos(vec3f(0,2,4)+p.y*15.+noise(p*7.)*6.);
  var coat=ivory*glint+gold*strip+.11*oil*fres;
  coat+=vec3f(.54,.79,.74)*(.12*exp(-abs(r.y-.51)*8.)+.49*fres)*smoothstep(-.45,.68,n.y);
  coat+=gold*.28*smoothstep(.4,1.,-n.y);
  coat+=ivory*(.065*max(0.,r.y)+scratch*.18);
  let depth=smoothstep(.87,1.01,length(p));
  return (base+coat*(1.-.78*thread))*depth*(.21+.79*smoothstep(.002,.012,drillD))+ivory*.18*depth*exp(-abs(drillD-.013)*310.)+.008;
}

@fragment fn fs(@builtin(position) frag:vec4f)->@location(0) vec4f{
 let uv=vec2f(frag.x/u.size.x,1.-frag.y/u.size.y);
 let p=(uv-u.center)*u.size/u.size.y;
 let wave=max(0.,u.pitch-3.52);
 let delta=length(p+vec2f(0,u.radius))-.84*wave;
 let impact=exp(-abs(delta)*9.)*sin(delta*88.)*smoothstep(0.,.1,wave)*(1.-smoothstep(.6,1.5,wave));
 let deck=park(p,uv+vec2f(0,impact*.04))+gold*.23*impact;
 var col=ball(p/u.radius,deck);
 if(u.pitch>2.35 && u.pitch<4.3){
   let pre=1.-smoothstep(2.35,3.19,u.pitch);
   let post=smoothstep(0.,.78,wave);
   let q=rot(-.48-pre*1.3+post*2.)*(p+vec2f(u.radius+.086+pre*.94-post*2.,pre*.36-post*.6));
   let radius=.024+.071*smoothstep(-.97,-.38,q.x);
   let edge=length(vec2f(max(q.x,0.),q.y));
   if(edge<radius){
     let grain=noise(vec3f(q.x*6.,q.y*310.,1.));
     let maple=vec3f(.91,.62,.33)*(.68+grain*.23+q.y/radius*.48);
     col=maple+ivory*.5*exp(-abs(q.y/radius-.51)*16.);
     if(q.x<-.29 && q.x>-.33){col*=.22;}
   }
 }
 return vec4f(col,1);
}

fn park(p:vec2f,uv:vec2f)->vec3f{
  let horizon=max(.359,u.center.y-.41*u.radius);
  let x=p.x;
  let y=uv.y-horizon;
  var sky=vec3f(.014,.041,.038)+vec3f(.055,.108,.09)*exp(-abs(y)*3.);
  let tier=y-.048*x*x;
  let row=fract(tier*19.);
  if(tier<.172){
    let id=floor(vec2f(x*134.,tier*186.));
    let lamp=rand(id);
    let dotLight=1.-smoothstep(.08,.65,length(fract(vec2f(x*134.,tier*186.))-.5));
    sky*=.52;
    sky+=mix(gold,ivory,lamp)*dotLight*pow(lamp,12.)*.64;
    sky+=vec3f(.27,.082,.035)*smoothstep(.86,.99,row);
  }
  let mast=abs(x+.04)-min(.53,.43*u.size.x/u.size.y);
  let q=rot(-sign(x)*.14)*vec2f(mast,y-.36);
  if(abs(mast)<.004 && y<.34){sky*=.3;}
  sky+=ivory*bank(q*1.86)*1.34+gold*.12*exp(-length(q)*4.);
  sky+=vec3f(.12,.19,.16)*exp(-abs(y)*19.);
  if(y>0.){return sky;}
  let d=-y;
  let z=.45/(d+.02);
  let a=x*z;
  let board=floor(a*4.);
  let grain=noise(vec3f(a*125.+noise(vec3f(a*6.,z*.8,1.))*4.,z*2.,3.));
  let joint=fract(vec2f(a*4.,z*.28+rand(vec2f(board,2))));
  let gaps=smoothstep(0.,.018,min(joint.x,1.-joint.x))*smoothstep(0.,.006,joint.y);
  var wood=vec3f(.69,.39,.18)*(.6+grain*.32+rand(vec2f(board,1))*.2)*(.63+.37*gaps);
  wood+=ivory*(.25+grain*.55)*exp(-abs(mast+.02*grain)*14.)*(.55+.45*noise(vec3f(z*39.,a*3.,2.)));
  wood+=gold*.18*noise(vec3f(a*24.,z*61.,0.));
  let edge=abs(a)-1.53;
  wood*=1.-.82*smoothstep(.0,.03,edge);
  wood+=ivory*.35*exp(-abs(edge)*67.);
  let shadow=vec2f(x*.82,(p.y+u.radius)*4.);
  wood*=.035+.965*smoothstep(.19,1.54,length(shadow)/u.radius);
  let reflected=vec2f(x,p.y+2.*u.radius);
  let blur=noise(vec3f(z*139.,a*17.,3.));
  let mask=1.-smoothstep(.93,1.1,length(reflected)/u.radius+blur*.09);
  wood=mix(wood,vec3f(.025,.064,.052)*(.6+blur)+gold*.07*blur,mask*.84);
  return mix(sky,wood,smoothstep(0.,.12,d));
}
