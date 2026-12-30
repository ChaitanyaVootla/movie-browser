/**
 * What is on the instant photos: six bad, flash-lit pictures of ordinary things at night, all our own, each in three states
 * that differ a little. They are small ray-marched scenes with the flash beside the lens, worked out once each into an atlas.
 */

import { TABLED } from "./own-surface";

/** Kinds of picture, and states of each. */
export const KINDS = 6;
export const STATES = 3;
/** The cell after the drawn ones shows the window side of the still, where nobody is. */
export const ROOM = KINDS * STATES;
/** Px of a cell in the atlas; the atlas is COLS wide. */
export const CELL = 224;
export const COLS = 6;
export const ROWS = Math.ceil((ROOM + 1) / COLS);

export interface Camera {
  /** eye, then what it looks at (y up). */
  eye: readonly [number, number, number];
  at: readonly [number, number, number];
  /** Zoom, lens radius, where it is sharp, how strong the flash is. */
  lens: readonly [zoom: number, open: number, sharp: number, flash: number];
  /** Lies crooked in the hand. */
  roll: number;
}
/** Nobody aimed well: all a little off, most of them out of focus. */
export const CAMERAS: readonly Camera[] = [
  { eye: [0.35, 1.25, 0], at: [0.1, 0.35, 4], lens: [1.25, 0.02, 3.2, 9], roll: 0.09 },
  { eye: [0.75, 1.3, 0.2], at: [0.02, 1.12, 3], lens: [2.35, 0.016, 2.4, 7], roll: -0.06 },
  { eye: [-0.3, 1.15, 0.2], at: [0.1, 0.86, 2.2], lens: [2.35, 0.016, 1.7, 3.6], roll: 0.07 },
  { eye: [0.1, 1.3, 0.1], at: [0.02, 0, 1.25], lens: [1.5, 0.02, 1.4, 2.6], roll: -0.12 },
  { eye: [0.05, 0.62, 0.12], at: [-0.03, 0, 0.62], lens: [2.1, 0.01, 0.76, 0.62], roll: 0.16 },
  { eye: [0.85, 1.5, 0.7], at: [-0.1, 0.66, 3.6], lens: [1.75, 0.024, 2.7, 9], roll: -0.05 },
];

const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uCell;              // left, bottom, size of the cell, px
uniform vec3 uEye, uAt; uniform vec4 uLens; uniform vec3 uShot; // -, state, roll
uniform int uZero; uniform sampler2D uTable;
out vec4 outColor;
#define ZERO uZero
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
${TABLED}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float rod(vec3 p,vec3 a,vec3 b,float r){vec3 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.))-r;}
float ring(vec3 p,float R,float r){return length(vec2(length(p.xz)-R,p.y))-r;}
vec2 turn(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
vec2 near(vec2 a,float d,float id){return d<a.x?vec2(d,id):a;}
`;

/** map: distance and which thing; skin: its colour (rgb) and how wet it is. Two halves, so that each compiles fast. */
const FIRST = `
float road(vec2 p){return .012*fb(p*3.)+.004*nz(p*40.);}
vec2 map(vec3 p){
  vec2 r=vec2(1e3,0.); float st=uShot.y;
  if(KIND<.5){
    float side=smoothstep(1.5,1.9,abs(p.x+.1)); r=vec2((p.y+road(p.xz)-side*(.16*fb(p.xz*5.)+.02))*.8,1.);
    if(st>.5&&st<1.5){vec3 q=p-vec3(.55,.06,3.5); q.xz=turn(q.xz,.5); float d=length(q*vec3(1.,2.6,1.9))-.42-.09*nz(q.xz*7.)+.05*nz(q.xy*13.); r=near(r,d*.42,2.); }
  } else if(KIND<1.5){
    r=vec2(p.y,1.); vec3 q=p-vec3(0.,1.05,3.);
    float hole=box(q,vec3(.47,1.06,.9),.0); r=near(r,max(max(3.-p.z,p.z-3.2),-hole),2.);
    r=near(r,max(box(q-vec3(0.,0.,-.02),vec3(.54,1.12,.05),.012),-box(q,vec3(.455,1.045,.6),0.)),3.);
    r=near(r,6.-p.z,7.);
    vec3 d=q+vec3(.45,0.,.0); d.xz=turn(d.xz,st<.5?0.:st<1.5?-.3:-1.28); d.x-=.45;
    float pan=box(vec3(d.x,abs(d.y)-.5,d.z+.035),vec3(.3,.36,.02),.012)-.0;
    r=near(r,max(box(d,vec3(.445,1.035,.028),.006),-pan),4.);
    r=near(r,length(d-vec3(.38,-.1,-.085))-.042,5.); r=near(r,box(d-vec3(.0,.62,-.03),vec3(.075,.036,.008),.004),6.);
  } else {
    r=vec2(2.55-p.z,1.); r=near(r,box(p-vec3(.1,.28,2.1),vec3(.75,.3,.33),.02),2.);
    vec3 q=p-vec3(.08,.585,2.05); if(st>1.5){q=p-vec3(-.12,.715,1.98); q.xy=turn(q.xy,1.38); }
    float foot=max(length(q*vec3(1.,1.6,1.))-.11,-q.y); r=near(r,foot*.7,3.);
    r=near(r,length((q-vec3(0.,.16,0.))*vec3(1.,.62,1.))-.068,3.); r=near(r,rod(q,vec3(0.,.2,0.),vec3(0.,.46,0.),.011),3.);
    vec3 h=q-vec3(0.,.4,0.); float w=.215-.24*(h.y+.13); float cone=abs(length(h.xz)-w)*.95-.004; r=near(r,max(cone,abs(h.y)-.135),4.);
    r=near(r,rod(p,vec3(.2,.6,2.3),vec3(.62,.6,1.75),.007),5.);
  }
  return r;
}
vec4 skin(float id,vec3 p,inout vec3 n,inout vec3 glow){
  float st=uShot.y; vec4 c=vec4(.3,.3,.3,0.);
  if(KIND<.5){
    float side=smoothstep(1.45,1.8,abs(p.x+.1)+.3*nz(p.xz*4.)); float wet=smoothstep(.35,.6,fb(p.xz*1.7+4.));
    c=vec4(vec3(.055,.055,.06)*(.6+.9*nz(p.xz*70.)),.35+.65*wet);
    float paint=smoothstep(.085,.07,abs(p.x-.62))*step(fract(p.z*.22+.1),.55)*smoothstep(.3,.55,nz(p.xz*vec2(24.,9.))+.18); c=mix(c,vec4(.62,.6,.5,.2),paint);
    c=mix(c,vec4(vec3(.13,.115,.07)*(.4+1.2*nz(p.xz*38.)),0.),side);
    n=normalize(n+vec3(nz(p.xz*45.)-.5,0.,nz(p.xz*45.+9.)-.5)*mix(.7,.12,wet));
    if(id>1.5) c=vec4(vec3(.17,.15,.13)*(.6+.8*fb(p.xz*9.)),.1);
  } else if(KIND<1.5){
    if(id<1.5) c=vec4(vec3(.12,.11,.1)*(.6+.8*fb(p.xz*6.)),.1);
    else if(id<2.5) c=vec4(vec3(.42,.4,.33)*(.55+.6*fb(p.xy*vec2(2.,1.3)))*(.85+.3*nz(p.xy*60.)),0.);
    else if(id<3.5) c=vec4(vec3(.3,.29,.25)*(.7+.5*nz(p.xy*vec2(30.,3.))),.1);
    else if(id<4.5){ float worn=smoothstep(.55,.72,fb(p.xy*vec2(9.,3.)+3.)+.25*smoothstep(.55,.1,p.y)); c=vec4(mix(vec3(.05,.13,.13),vec3(.23,.19,.13),worn)*(.75+.4*nz(p.xy*vec2(50.,6.))),.35); }
    else if(id<5.5) c=vec4(.5,.42,.25,1.);
    else if(id<6.5) c=vec4(vec3(.6,.55,.42)*(.6+.6*nz(p.xy*60.)),.7);
    else c=vec4(.02,.02,.022,0.);
  } else {
    if(id<1.5){ float strip=.5+.5*smoothstep(.2,.8,sin(p.x*38.)*.5+.5); c=vec4(mix(vec3(.28,.24,.17),vec3(.34,.3,.22),strip)*(.6+.6*fb(p.xy*3.)),0.); }
    else if(id<2.5) c=vec4(vec3(.2,.1,.05)*(.55+.8*fb(vec2(p.x*3.,p.z*26.+p.y*20.))),.55);
    else if(id<3.5) c=vec4(.16,.2,.19,.9);
    else if(id<4.5){ c=vec4(vec3(.62,.55,.4)*(.8+.3*nz(p.xy*vec2(80.,8.))),0.); if(st>.5&&st<1.5) glow+=vec3(2.4,1.25,.42)*(.55+.45*smoothstep(.85,1.05,p.y)); }
    else c=vec4(.03,.03,.03,.3);
    if(st>.5&&st<1.5&&id<3.5){ vec3 l=vec3(.08,.98,2.05)-p; float up=smoothstep(.02,.22,abs(l.y)-.32*length(l.xz)); glow+=c.rgb*vec3(1.5,.75,.24)*max(.12,dot(n,normalize(l)))/(dot(l,l)*7.+.1)*up; }
  }
  return c;
}`;

const SECOND = `
float folds(vec2 p){vec2 w=p+vec2(nz(p*5.),nz(p*5.+8.))*.12; float a=1.-abs(2.*nz(w*vec2(9.,5.)+2.)-1.),b=1.-abs(2.*nz(turn(w,1.1)*vec2(17.,8.))-1.); float calm=smoothstep(.1,.42,length((p-vec2(-.02,.6))*vec2(.8,1.3))); return (.05*a*a+.02*b*b)*mix(.13,1.,calm)+.03*nz(p*3.);}
float spot(vec2 p){
  float st=uShot.y,r=length((p-vec2(.03,1.22))*vec2(1.,.8)); float e=.19*(fb(p*7.)-.5)+.07*(nz(p*24.)-.5);
  float d=r+e-(st<.5?.16:.34); if(st>1.5){ vec2 q=turn(p-vec2(-.02,1.25),.45); d=abs(q.y+.05*sin(q.x*5.))-.14+.2*(nz(vec2(q.x*2.,q.y*46.))-.35)+smoothstep(.2,.62,abs(q.x))*.2; }
  return d;}
vec2 map(vec3 p){
  vec2 r=vec2(1e3,0.); float st=uShot.y;
  if(KIND<3.5){
    vec2 t=abs(fract(turn(p.xz,.2)*4.6)-.5); float gap=smoothstep(.47,.495,max(t.x,t.y)); r=vec2(p.y+.007*gap,1.);
    r=near(r,box(turn(p.xz,.2).xyy*vec3(0.,0.,1.)+vec3(0.,p.y-.1,-2.02),vec3(9.,.16,.03),.01),2.);
    vec3 q=p-vec3(-.62,.0,1.5); r=near(r,max(length(q.xz)-.05,p.y-.004),3.);
  } else if(KIND<4.5){
    float dent=st>1.5?.02*smoothstep(.09,.05,length((turn(p.xz-vec2(.02,.6),.5))*vec2(.6,1.2))):0.;
    r=vec2((p.y-folds(p.xz)+dent)*.7,1.);
    vec3 q=p-vec3(.05,.036,.6); q.xz=turn(q.xz,.42); q.xy=turn(q.xy,-.05);
    if(st<1.5){ vec2 a=abs(q.xz); float tag=max(max(a.x*.5+a.y*.95-.062,a.x-.098),abs(q.y)-.0055)-.003; r=near(r,max(tag*.8,.006-length(q.xz-vec2(-.088,0.))),2.);
      r=near(r,length(vec2(length(q.xz-vec2(-.113,.004))-.03,q.y-.004))-.0024,3.);
      if(st<.5){ vec3 k=q-vec3(-.158,.016,.028); k.xy=turn(k.xy,.1); k.xz=turn(k.xz,-.75); float bow=max(length(k.xz*vec2(1.,.85))-.034,abs(k.y)-.002)-.001; bow=max(bow,.008-length(k.xz-vec2(.018,0.)));
        r=near(r,bow,4.); r=near(r,box(k-vec3(-.075,0.,0.),vec3(.05,.0025,.0065),.001),4.); r=near(r,box(k-vec3(-.1,0.,.009+.003*step(.5,fract(k.x*70.))),vec3(.022,.002,.005),.001),4.); } }
  } else {
    r=vec2(p.y+.01*fb(p.xz*4.),1.);
    if(st<1.5){ vec3 q=p-vec3(-.1,0.,3.9); float bx=abs(q.x);
      float body=box(q-vec3(0.,.62,.55),vec3(.86,.27,.95),.09); vec3 c=q-vec3(0.,1.05,1.2); c.z+=c.y*-.55; float cab=box(c,vec3(.68-.12*c.y,.27,.6),.1);
      float trunk=box(q-vec3(0.,.9,-.02),vec3(.72,.42,.35),.03); if(st>.5) body=max(body,-trunk);
      r=near(r,body,2.); r=near(r,cab,3.); r=near(r,box(q-vec3(0.,.46,-.42),vec3(.88,.055,.06),.03),4.);
      r=near(r,box(vec3(bx,q.y,q.z)-vec3(.67,.68,-.395),vec3(.14,.05,.02),.015),5.); r=near(r,box(q-vec3(.02,.62,-.41),vec3(.16,.075,.01),.005),6.);
      vec3 w=vec3(bx-.74,q.y-.3,q.z-.25); r=near(r,max(length(w.yz)-.3,abs(w.x)-.1),7.);
      if(st>.5){ vec3 l=q-vec3(0.,.92,.34); l.yz=turn(l.yz,-1.05); r=near(r,box(l-vec3(0.,.0,-.36),vec3(.68,.025,.37),.02),2.); } }
  }
  return r;
}
vec4 skin(float id,vec3 p,inout vec3 n,inout vec3 glow){
  float st=uShot.y; vec4 c=vec4(.3,.3,.3,0.);
  if(KIND<3.5){
    vec2 g=turn(p.xz,.2)*4.6,t=abs(fract(g)-.5); float gap=smoothstep(.465,.49,max(t.x,t.y)),dirt=fb(p.xz*3.);
    c=vec4(mix(vec3(.5,.52,.43),vec3(.4,.43,.36),hash(floor(g)))*(.55+.7*dirt),.75); c=mix(c,vec4(.09,.085,.06,0.),gap); n=normalize(n+.03*vec3(hash(floor(g))-.5,0.,hash(floor(g)+5.)-.5));
    float d=spot(p.xz); float in_=smoothstep(.012,-.012,d); vec3 dark=mix(vec3(.04,.016,.008),vec3(.011,.006,.005),smoothstep(0.,-.12,d)); c=mix(c,vec4(st>1.5?mix(c.rgb,vec3(.13,.07,.035),.7):dark,st>1.5?.4:1.),in_*(id<1.5?1.:0.));
    if(id>1.5) c=vec4(vec3(.32,.31,.25)*(.6+.6*dirt),.3); if(id>2.5) c=vec4(vec3(.03)+.3*step(.6,fract(length(p.xz-vec2(-.62,1.5))*60.)),.8);
  } else if(KIND<4.5){
    if(id<1.5){ float s=smoothstep(.5,.75,fb(p.xz*4.+2.)); c=vec4(mix(vec3(.6,.57,.47),vec3(.42,.35,.22),s)*(.85+.2*nz(p.xz*vec2(340.,300.))),0.); if(st>1.5){float r=length(p.xz-vec2(-.11,.62)); c.rgb*=mix(vec3(1.),vec3(.55,.33,.17),smoothstep(.012,.0,abs(r-.032))*.8);} }
    else if(id<2.5) c=vec4(vec3(.17,.045,.03)*(.7+.5*nz(p.xz*90.)),.95);
    else c=vec4(vec3(.52,.5,.42)*(.5+.7*nz(p.xz*160.)),1.);
  } else {
    if(id<1.5){ float wet=smoothstep(.4,.62,fb(p.xz*1.4)); c=vec4(vec3(.09,.085,.075)*(.5+nz(p.xz*50.)),.2+.8*wet); n=normalize(n+vec3(nz(p.xz*30.)-.5,0.,nz(p.xz*30.+9.)-.5)*mix(.6,.1,wet));
      if(st>1.5){ vec2 q=turn(p.xz-vec2(-.1,3.),.22); float tr=smoothstep(.13,.1,abs(abs(q.x)-.74)); c=mix(c,vec4(vec3(.022,.02,.018)*(1.+2.*step(.5,fract(q.y*9.+q.x*3.))),1.),tr); } }
    else if(id<2.5) c=vec4(vec3(.2,.22,.2)*(.6+.55*fb(p.xy*5.))*(p.y<.55?.5:1.),.8);
    else if(id<3.5) c=vec4(.01,.012,.014,1.); else if(id<4.5) c=vec4(.35,.35,.34,1.);
    else if(id<5.5){ c=vec4(.35,.012,.01,1.); glow+=vec3(.75,.035,.02)*(.6+.4*step(.35,fract(p.y*60.))); }
    else if(id<6.5){ c=vec4(.5,.5,.44,.3); glow+=vec3(.55,.55,.5)*(.8+.3*nz(p.xy*30.)); } else c=vec4(.015,.015,.015,.2);
  }
  return c;
}`;

const TAIL = `
void main(){
  vec2 at=(gl_FragCoord.xy-uCell.xy)/uCell.z; vec3 sum=vec3(0.);
  vec3 f=normalize(uAt-uEye),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); float k=cos(uShot.z),s=sin(uShot.z); vec3 r2=r*k+u*s,u2=u*k-r*s;
  // The flash sits beside the lens: hard shadows to one side, burnt near, black behind.
  vec3 lamp=uEye+r2*-.2+u2*.17;
  for(int i=ZERO;i<12;i++){
    float a=float(i)*2.4+hash(gl_FragCoord.xy)*6.28,q=sqrt((float(i)+.5)/12.); vec2 lens=vec2(cos(a),sin(a))*q*uLens.y;
    vec2 w=(at+(vec2(hash(vec2(float(i),3.)),hash(vec2(float(i),8.)))-.5)/uCell.z)*2.-1.;
    vec3 aim=normalize(f*uLens.x+r2*w.x+u2*w.y),ro=uEye+r2*lens.x+u2*lens.y,rd=normalize(uEye+aim*(uLens.z/dot(aim,f))-ro);
    // One loop for the way there (0), the four taps of the normal (1) and the way to the lamp (2): the scene is compiled once.
    float t=.12,d=1.,g=.02,lit=1.,state=0.; int tap=0; vec2 h=vec2(1.,0.); vec3 q3=ro+rd*t,p=vec3(0.),n=vec3(0.),l=vec3(0.),e=vec3(0.),c=vec3(0.);
    for(int j=ZERO;j<104;j++){
      vec2 o=map(q3);
      if(state<.5){
        if(o.x<.0012*t){ state=1.; h=o; p=ro+rd*t; e=.5773*vec3(1.,-1.,-1.); q3=p+e*.0016*max(t,.5); }
        else { t+=o.x; q3=ro+rd*t; if(t>24.||j>74) break; }
      } else if(state<1.5){
        n+=e*o.x; tap++; e=.5773*(tap<2?vec3(-1.,-1.,1.):tap<3?vec3(-1.,1.,-1.):vec3(1.)); q3=p+e*.0016*max(t,.5);
        if(tap>3){ state=2.; n=normalize(n); l=lamp-p; d=length(l); l/=d; q3=p+n*.006+l*g; }
      } else { lit=min(lit,o.x*70./max(d,.4)); g+=max(o.x,.014); q3=p+n*.006+l*g; if(lit<.01||g>d-.08) break; }
    }
    if(state>1.5){
      vec3 glow=vec3(0.); vec4 m=skin(h.y,p,n,glow);
      float power=uLens.w/(d*d+.25)*max(lit,0.); vec3 half_=normalize(l-rd);
      c=m.rgb*(power*max(dot(n,l),0.)+.012)+glow+power*m.a*(pow(max(dot(n,half_),0.),mix(20.,240.,m.a))*.55+.03*pow(1.-max(dot(n,-rd),0.),4.));
    }
    if(KIND<.5&&uShot.y>1.5){ // Two lights far off that were not there before, and what the wet road makes of them.
      vec3 to=vec3(-.35,.62,22.)-uEye; vec2 e=vec2(dot(rd,r)/dot(rd,f)-dot(to,r)/dot(to,f),dot(rd,u)/dot(rd,f)-dot(to,u)/dot(to,f)); e.x=abs(e.x)-.034;
      c+=vec3(1.,.93,.75)*(smoothstep(.02,.013,length(e))*2.2+.0011/(dot(e,e)+.0012)*.5+exp(-e.x*e.x*1600.)*exp(e.y*3.2)*step(e.y,0.)*.3*nz(vec2(e.x*30.,e.y*90.))); }
    sum+=min(c,vec3(3.));
  }
  vec3 c=1.-exp(-sum/12.*1.7);
  outColor=vec4(sqrt(clamp(c,0.,1.)),1.);
}`;

/** One small program a kind: they compile side by side, and only the branch of its kind is left in each. */
export const SHOT_FRAGMENTS = Array.from({ length: KINDS }, (_, k) => `${HEAD}const float KIND=${k}.;\n${k < 3 ? FIRST : SECOND}${TAIL}`);

/** The room one stands in: the curtain and the window of the still, a little closer, by night. */
export const ROOM_FRAGMENT = `#version 300 es
precision highp float; uniform vec3 uCell; uniform sampler2D uStill; out vec4 outColor;
void main(){ vec2 q=(gl_FragCoord.xy-uCell.xy)/uCell.z; q.y=1.-q.y;
  vec3 c=textureLod(uStill,vec2(.705+.29*q.x,.01+.475*q.y),1.2).rgb; c*=.62*(1.-.7*dot(q-.5,q-.5)); outColor=vec4(sqrt(clamp(c,0.,1.)),1.); }`;
