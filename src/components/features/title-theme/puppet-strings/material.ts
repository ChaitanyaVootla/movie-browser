/** The Godfather Part II: the dark panelling behind him goes on under the title; gilded blocks hang before it (GLSL). */
import type { UniformType } from "../kit/surface/renderer";
import { ALL_ROWS, HIGH, MOST_ROWS, PIECES, WIDE } from "./pieces";

const N = PIECES.length;
const LOW = PIECES.filter((p) => p.line === 0).length;

export const UNIFORMS: Readonly<Record<string, UniformType>> = {
  // left, top, css px a unit, thickness
  uWood: "vec4",
  // Where the strings are held, the ledge, where the wall ends (from, to).
  uRoomAt: "vec4",
  uRow: `vec3[${ALL_ROWS}]`,
  // First row, how many, half its ink.
  uWhich: `vec4[${N}]`,
  uMid: `vec2[${N}]`,
  uAt: `vec4[${N}]`,
  uTurn: `vec4[${N}]`,
  uRope: `vec4[${N * 2}]`,
  uHeld: `vec4[${N * 2}]`,
};

export const MATERIAL = `
const vec3 LAMP=vec3(1.,.70,.36);
/** How far inside the cut-out of a letter: to its left and to its right edge, in units of the picture. */
vec2 cutAt(int i,vec2 u){
  vec2 r=vec2(-9.); int first=int(uWhich[i].x+.5); float many=uWhich[i].y-1.5;
  for(int j=ZERO;j<${MOST_ROWS - 1};j++){
    if(float(j)<many){
      vec3 a=uRow[first+j],b=uRow[first+j+1];
      if(u.y>=a.x&&u.y<b.x){float t=(u.y-a.x)/(b.x-a.x);r=vec2(u.x-mix(a.y,b.y,t),mix(a.z,b.z,t)-u.x);}
    }
  }
  return r;
}
/** The letters' picture: x where it is white, y all of it. */
vec2 inkOf(vec2 u,float blur){vec4 t=textureLod(uLogo,u/vec2(${WIDE}.,${HIGH}.),log2(max(1.,blur*float(textureSize(uLogo,0).x)/${WIDE}.)));vec2 q=step(vec2(-2.),u)*step(u,vec2(${WIDE + 2}.,${HIGH + 2}.));return t.ga*q.x*q.y;}
/** Hero to the letter's own flat face, in units from its middle. */
vec2 ownOf(int i,vec2 p){
  vec2 d=p-uAt[i].xy; vec2 q=vec2(d.x*uAt[i].z+d.y*uAt[i].w,-d.x*uAt[i].w+d.y*uAt[i].z);
  q*=uTurn[i].xy/uWood.z;
  q.y*=1.+clamp(d.x*uTurn[i].z,-40.,40.)*.0011/uWood.z; return q;
}
/** A string: how far from its middle, and how far down it one is. */
vec3 ropeAt(int i,vec2 p){
  vec4 a=uRope[i],b=uHeld[i]; float top=uRoomAt.x;
  float t=clamp((p.y-top)/max(a.z-top,1.),0.,1.);
  float upper=step(p.y,b.y);
  float x=mix(mix(b.x,a.y,clamp((p.y-b.y)/max(a.z-b.y,1.),0.,1.)),mix(a.x,b.x,clamp((p.y-top)/max(b.y-top,1.),0.,1.)),upper);
  float lean=mix((a.y-b.x)/max(a.z-b.y,1.),(b.x-a.x)/max(b.y-top,1.),upper);
  float w=5.+10.*fract(b.z*3.7);
  float amp=a.w*8./w,bag=sin(t*t*3.1416);
  x+=amp*(sin(t*w+b.z)+.35*sin(t*w*2.3+b.z*2.))*bag*1.2;
  lean+=amp*1.2*w/max(a.z-top,1.)*(cos(t*w+b.z)+.8*cos(t*w*2.3+b.z*2.))*bag;
  x+=b.w*sin(t*3.1416);
  float d=abs(p.x-x)/sqrt(1.+lean*lean);
  d=max(d,p.y-a.z);
  return vec3(d,t,p.x-x);
}
vec3 twine(vec3 r,float half_,float glow){
  float turn=sin((r.y*(uRope[0].z-uRoomAt.x)*1.35)/uWood.z+r.z*2.2/uWood.z);
  float across=clamp(r.z/half_,-1.,1.);
  return vec3(.62,.43,.22)*(.55+.45*turn*.6)*(1.-.55*across*across-.25*across)*glow;
}
float par_(float a){return a*a;}
vec4 material(Surface s){
  vec2 p=s.p; float k=uWood.z,px=1./uView.z;
  float right=1.-smoothstep(uRoomAt.z,uRoomAt.w,p.x);
  if(uPhone>.5) right=smoothstep(uRoomAt.z,uRoomAt.w,p.y);
  // The lamp above: a warm pool on the wall behind the title.
  vec2 lamp=vec2(uWood.x+249.5*k,uWood.y+70.*k);
  vec2 near=(p-lamp)/vec2(max(330.*max(k,.62),(1.-uPhone)*(p.x>lamp.x?.8*(uRoomAt.w-lamp.x):0.)),190.*max(k,.62)); float pool=exp(-dot(near,near));
  // Panelling: old walnut, frames, a rail where the wainscot begins.
  vec4 big=relief(p*vec2(1.,.16)+20.,170.),fine=relief(p*vec2(1.,.1)+9.,46.),worn=relief(p+300.,380.);
  float ledge=uRoomAt.y,below=smoothstep(ledge-.5,ledge+.5,p.y);
  float wide=214.*max(k,.7); float cell=abs(fract((p.x-uWood.x+wide*.18)/wide)-.5)*wide,edge=wide*.5-cell-13.*max(k,.7);
  float topRail=p.y-34.*k,lowRail=mix(ledge-22.*k-p.y,p.y-ledge-34.*k,below);
  float frame=min(edge,min(mix(topRail,999.,below),lowRail));
  float groove=smoothstep(3.,0.,abs(frame))-.8*smoothstep(3.,0.,abs(frame-5.*max(k,.7)));
  float raised=smoothstep(0.,5.*max(k,.7),frame);
  vec3 wood=mix(vec3(.021,.0095,.0042),vec3(.050,.0225,.0088),.5+.5*big.x)*(1.+.28*fine.x)*(.82+.25*worn.x)*(1.-.12*raised);
  float dull=mix(1.,.34,below);
  vec3 c=wood*(.10+2.7*pool*LAMP*dull)*(1.+.7*groove*sign(p.y-lamp.y+60.*k));
  c+=LAMP*pow(max(0.,pool),1.6)*.018*(1.+2.*fine.y+big.y*3.)*dull*raised;
  // The shadows of the letters and of the strings.
  float shade=0.;
  vec2 off=vec2(17.,30.)*k;
  float wall=1.-below;
  for(int i=ZERO;i<${N};i++){
    vec2 q=ownOf(i,p-off*(float(i)<${LOW}.-.5?.7:1.)); vec2 half_=uWhich[i].zw+9.;
    if(abs(q.x)<half_.x&&abs(q.y)<half_.y){
      vec2 u=q+uMid[i],r=cutAt(i,clamp(u,uMid[i]-uWhich[i].zw,uMid[i]+uWhich[i].zw)*vec2(0.,1.)+vec2(u.x,0.));
      shade=max(shade,inkOf(u,7.).y*smoothstep(-4.,4.,min(r.x,r.y)));
    }
  }
  float thin=0.;
  for(int i=ZERO;i<${N * 2};i++){vec3 r=ropeAt(i,p-off*.8);thin=max(thin,smoothstep(4.2*k,0.,r.x)*step(p.y-off.y*.8,uRope[i].z));}
  c*=1.-wall*max(.82*shade,.5*thin);
  // The ledge: its upper side catches the lamp, its front is in the dark.
  float deep=9.*k,onTop=smoothstep(ledge-deep,ledge-deep+1.,p.y)*(1.-below),front=below*(1.-smoothstep(ledge+7.*k,ledge+8.*k,p.y));
  c=mix(c,vec3(.085,.043,.018)*(.12+2.5*pool*LAMP)*(1.+.4*big.x)*(1.-.75*shade),onTop);
  c=mix(c,vec3(.05,.024,.010)*(.1+1.3*pool*LAMP)*(1.+1.6*smoothstep(ledge+2.,ledge,p.y)),front);
  c*=1.-.6*below*(1.-front)*smoothstep(ledge+34.*k,ledge+8.*k,p.y);
  // Calm and dark under the texts.
  c*=mix(.42,1.,smoothstep(0.,110.,s.text))*mix(1.,.6,below);
  float a=right;
  float half_=max(1.05*k,.85);
  float up=uPhone>.5?smoothstep(uRoomAt.z-4.,uRoomAt.z+38.,p.y):mix(.45,1.,smoothstep(-20.,90.*k,p.y));
  // First the strings of the lower line: they run behind the upper one.
  for(int i=ZERO;i<${LOW * 2};i++){
    vec3 r=ropeAt(i,p); float on=smoothstep(half_+px*.6,half_-px*.6,r.x)*up;
    c=mix(c,twine(r,half_,.55+.5*pool),on); a=max(a,on);
  }
  float thick=uWood.w/k;
  for(int i=ZERO;i<${N};i++){
    vec2 q=ownOf(i,p); vec2 e=uTurn[i].zw/k*uTurn[i].xy; vec2 room=uWhich[i].zw+vec2(3.)+abs(e);
    if(abs(q.x)<room.x&&abs(q.y)<room.y){
      vec2 u=q+uMid[i];
      vec2 r=cutAt(i,u); float cut=smoothstep(-.4,.4,min(r.x,r.y));
      float blur=px/k; vec2 f=inkOf(u,blur)*cut;
      // Through the block, from its face to its back.
      float side=0.,far=1.;
      for(int j=ZERO;j<9;j++){
        float t=float(j+1)/9.; vec2 v=u-e*t; vec2 w=cutAt(i,v);
        float m=inkOf(v,1.).y*smoothstep(-.4,.4,min(w.x,w.y));
        if(m>.5&&side<.5) far=t;
        side=max(side,smoothstep(.3,.7,m));
      }
      vec2 v=u-e*far; float g=1.4;
      vec2 out_=-vec2(inkOf(v+vec2(g,0.),2.).y-inkOf(v-vec2(g,0.),2.).y,inkOf(v+vec2(0.,g),2.).y-inkOf(v-vec2(0.,g),2.).y);
      float l=length(out_); out_=l>.02?out_/l:vec2(0.,1.);
      vec4 grain=relief(u*vec2(1.,.22)*k+float(i)*37.,60.),chips=relief(u*k+float(i)*61.,84.);
      float under=.20+.9*max(0.,dot(out_,normalize(vec2(-.35,-1.))));
      vec3 flank=mix(vec3(.17,.082,.026),vec3(.30,.165,.055),.5+.5*grain.x)*LAMP*under*mix(1.,.42,far);
      float turnLight=clamp(1.-abs(uTurn[i].z)/uWood.w*.55-uTurn[i].w/uWood.w*.5+uTurn[i].z/uWood.w*-.25,.25,1.5);
      // The face: old gold leaf, thin where hands and time were.
      vec2 slope=vec2(inkOf(u+vec2(1.1,0.),1.6).x-inkOf(u-vec2(1.1,0.),1.6).x,inkOf(u+vec2(0.,1.1),1.6).x-inkOf(u-vec2(0.,1.1),1.6).x);
      float bevel=dot(slope,vec2(.5,1.));
      float down=clamp((q.y+uWhich[i].w)/(2.*uWhich[i].w),0.,1.);
      // Gold leaf mirrors the dark room: bright where it looks up to the lamp, brown below, a streak that wanders when it turns.
      float look_=down+uTurn[i].w/uWood.w*.35+uTurn[i].z/uWood.w*(q.x/uWhich[i].z)*.3+grain.x*.05+chips.x*.05;
      vec3 leaf=mix(vec3(.98,.665,.245),vec3(.42,.19,.040),smoothstep(-.15,1.05,look_));
      leaf+=vec3(.80,.56,.22)*exp(-par_((look_-.24)*6.5))*.62;
      leaf+=vec3(.42,.25,.08)*exp(-par_((look_-.86)*9.))*.5;
      float gone=smoothstep(.52,.80,chips.x+.3*grain.x+.3*down-.1);
      leaf=mix(leaf,vec3(.20,.062,.020),gone*.55);
      leaf*=(1.+.10*grain.x+.45*(grain.y*.7+chips.y))*(1.+.75*bevel);
      leaf*=turnLight*(1.05+.36*pool);
      leaf+=vec3(1.,.84,.55)*.55*pow(max(0.,bevel),1.6);
      if(uTurn[i].x<0.) leaf=mix(flank,leaf*.3,.5);
      // Its string's shadow and the hole.
      vec3 rim=vec3(.055,.024,.009);
      vec3 own=mix(rim,leaf,smoothstep(.3,.75,f.x/max(f.y,.05)));
      vec3 body=mix(flank,own,f.y); float on=max(f.y,side);
      c=mix(c,body,on); a=max(a,on);
    }
    if(i>=${LOW}){
      for(int j=ZERO;j<2;j++){
        int m=i*2+j; vec3 r=ropeAt(m,p); float on=smoothstep(half_+px*.6,half_-px*.6,r.x)*up;
        float knot=length(p-uRope[m].yz)/k; float hole=smoothstep(3.4,2.4,knot);
        vec3 tied=twine(vec3(0.,knot*.3,(p.x-uRope[m].y)*.3),half_,.9)*smoothstep(3.,.4,knot)*1.25;
        c=mix(c,vec3(.03,.013,.005),hole); a=max(a,on);
        c=mix(c,twine(r,half_,.62+.5*pool),on);
        c=mix(c,tied,smoothstep(2.4,1.7,knot));
      }
    }
  }
  return vec4(c,a);
}`;
