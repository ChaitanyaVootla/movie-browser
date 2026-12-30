/** The wall as light sees it: every ray walks from cube to cube until it meets a front or a side. */
import type { UniformType } from "../kit/surface/renderer";

export const UNIFORMS: Readonly<Record<string, UniformType>> = {
  uGrid: "vec4", uMany: "vec2", uEye: "vec3", uReach: "vec2", uFrom: "vec4", uFoot: "vec2",
};

export const MATERIAL = `
/** height (css px), light, colour + how much, 1 letter / -1 nothing / light of the letters on it */
vec4 cube(ivec2 c){
  if(c.x<0||c.x>=int(uMany.x))return vec4(-1e4,0.,0.,-1.);
  return texelFetch(uField,ivec2(c.x,clamp(c.y,0,int(uMany.y)-1)),0);
}
vec3 dyeOf(float d){
  float k=floor(d+.02);
  return k<.5?vec3(.30,.42,1.):k<1.5?vec3(1.,.30,.07):k<2.5?vec3(.05,.85,.36):k<3.5?vec3(.34,.72,1.):vec3(1.,.56,.09);
}
/** What the picture gives a cube: near the picture its own piece of it, farther off one colour, then the colours of the other world. */
vec3 pictureAt(vec2 mid,vec2 q){
  float a=uGrid.z;
  float to=min((mid.x-uFrom.x)/(uFrom.y-uFrom.x),(uFrom.z+a*3.-mid.y)/(uFrom.z-uFrom.w+a*3.));
  vec3 one=still(clamp(mid,uStillAt.xy+a,uStillAt.xy+uStillAt.zw-a),a);
  vec3 own=mix(one,still(q,0.),smoothstep(.15,.6,to));
  // The other world stands at the right of the still.
  vec2 u=uPhone>.5?vec2(.5+.5*sin(mid.x*.011+1.),fract(mid.y/uSize.y)):vec2(.5+.5*sin(mid.x*.0062+.6),mid.y/uSize.y);
  vec3 far=still(uStillAt.xy+uStillAt.zw*vec2(.80+.17*u.x,.10+.62*u.y),uStillAt.z*.022);
  far=max(vec3(0.),mix(vec3(dot(far,vec3(.3,.5,.2))),far,1.7));
  far=vec3(.010,.008,.045)+far*vec3(.20,.13,.36);
  // It is as dark there as the page makes it, and the light of the other world lies on it.
  own*=mix(vec3(.20,.17,.40),vec3(.92),smoothstep(-.1,.75,to));
  return mix(far,own,smoothstep(-.7,.15,to));
}
vec4 trace(vec2 p,float quiet){
  float a=uGrid.z;
  vec2 w=(p-uEye.xy)/(uEye.z*a);
  float top=uReach.x;
  vec2 g=(uEye.xy+(p-uEye.xy)*(1.-top/uEye.z)-uGrid.xy)/a;
  ivec2 c=ivec2(floor(g)),go=ivec2(w.x<0.?-1:1,w.y<0.?-1:1);
  vec2 inv=1./max(abs(w),vec2(1e-6));
  vec2 next=vec2(w.x<0.?g.x-floor(g.x):floor(g.x)+1.-g.x,w.y<0.?g.y-floor(g.y):floor(g.y)+1.-g.y)*inv;
  float s=0.;int axis=0,hit=0;vec4 v=vec4(0.);
  for(int i=ZERO;i<26;i++){
    v=cube(c);
    if(i>0&&v.x>=top-s){hit=2;break;}
    float out_=min(next.x,next.y);
    if(v.x>=top-out_){hit=1;s=top-v.x;break;}
    s=out_;
    if(top-s<uReach.y)break;
    if(next.x<next.y){next.x+=inv.x;c.x+=go.x;axis=0;}else{next.y+=inv.y;c.y+=go.y;axis=1;}
  }
  if(hit==0)return vec4(0.);
  vec2 q=g+w*s;
  vec2 mid=(vec2(c)+.5)*a+uGrid.xy;
  float letter=step(.95,v.w),spill=letter>.5?0.:v.w;
  float much=fract(v.z+.02)*step(.98,v.z);
  vec3 dye=dyeOf(v.z);
  vec3 body=pictureAt(mid,q*a+uGrid.xy)*(.8+.4*hash(vec2(c)));
  vec3 glow=mix(vec3(.80,.90,1.),dye*1.25+.10,much*.62);
  vec3 col;
  if(hit==1){
    vec2 u=q-vec2(c)-.5;
    float rim=(.5-max(abs(u.x),abs(u.y)))*a;
    // Lamps behind frosted glass: brighter in the middle, a bright edge towards the light.
    float core=exp(-dot(u,u)*5.);
    float edge=smoothstep(.22,.46,u.x)*.6+smoothstep(-.22,-.46,u.y)*.55-smoothstep(-.25,-.48,u.x)*.35-smoothstep(.25,.48,u.y)*.35;
    // Neighbours that stand higher take light away; what they shine with falls on it.
    vec4 r=cube(c+ivec2(1,0)),l=cube(c-ivec2(1,0)),d=cube(c+ivec2(0,1)),o=cube(c-ivec2(0,1));
    vec4 higher=clamp((vec4(r.x,l.x,d.x,o.x)-v.x)/a,0.,1.5);
    vec4 by=vec4(.5+u.x,.5-u.x,.5+u.y,.5-u.y);
    float ao=1.-.42*dot(higher,by*by)/1.5;
    float shade=1.;
    for(int i=ZERO;i<5;i++){float f=.55+float(i)*.8;vec4 t=cube(ivec2(floor(q+vec2(.80,-.60)*f)));shade=min(shade,1.-.62*clamp((t.x-v.x)/a-f*.62,0.,.5)*2.);}
    float deep=clamp(-v.x/a,0.,4.);
    float lift=clamp(v.x/a,0.,3.5);
    // Many cubes together have a shape: the side towards the light is brighter.
    vec2 lean=clamp(vec2(r.x-l.x,d.x-o.x)/(2.*a),-1.2,1.2)*step(vec2(-5e3),vec2(min(r.x,l.x),min(d.x,o.x)))*step(.5,much);
    float form=clamp(1.-.62*lean.x+.62*lean.y,.22,1.75);
    body*=1.-.85*much*(1.-letter);
    col=body*(.42+.75*core+.55*edge)*ao*shade*mix(1.,.45,min(1.,deep*.5))*(1.+.55*lift*(1.-letter));
    vec3 lamp=glow*(.88+.42*core+.12*edge);
    col=mix(col,lamp,letter);
    col+=mix(vec3(.16,.30,1.),dye,much)*spill*(.10+.30*core)*ao;
    vec4 near=vec4(r.y,l.y,d.y,o.y);
    col+=dye*dot(near,by*by)*.22;
    col+=(1.-letter)*dye*much*(.34+.62*core+.35*edge)*(.35+.65*ao)*mix(.62,1.,shade)*form;
    col*=mix(mix(.22,.66,letter),1.,smoothstep(.0,1.2,rim));
  }else{
    float z=top-s,down=(v.x-z)/a;
    float along=axis==0?q.y-float(c.y):q.x-float(c.x);
    float face=axis==0?.62:.95;
    // One cube upon the other.
    float joint=min(abs(fract(down+.5)-.5)*a+step(down,.5)*9.,min(along,1.-along)*a);
    float dark=exp(-down*mix(.75,.42,letter));
    col=body*face*(.25+.75*dark);
    col=mix(col,mix(vec3(.10,.16,.95),glow*vec3(.55,.72,1.),dark*dark)*face*(.16+.62*dark),letter);
    col+=(1.-letter)*dye*much*face*(.10+.75*dark);
    col*=mix(.45,1.,smoothstep(.0,1.,joint));
  }
  col+=dye*v.y*(hit==1?.20:.16)*(1.-letter*.6);
  return vec4(col*mix(quiet,1.,letter),1.);
}
vec4 material(Surface s){
  vec4 sum=vec4(0.);
  // Texts lie on a dark wall; the letters keep their light.
  float n=uView.z<1.6?4.:2.,quiet=mix(.34,1.,smoothstep(0.,120.,s.text));
  for(int i=ZERO;i<4;i++){
    if(float(i)>=n)break;
    vec2 o=n>3.?vec2(i==0?-.125:i==1?.375:i==2?-.375:.125,i==0?-.375:i==1?-.125:i==2?.125:.375):vec2(i==0?-.25:.25,i==0?-.25:.25);
    sum+=trace(s.p+o/uView.z,quiet);
  }
  sum/=n;
  vec3 col=sum.rgb/max(sum.a,.001);
  col*=1.-.55*(1.-uPhone)*smoothstep(46.,-10.,s.p.y);
  return vec4(col,sum.a*(1.-smoothstep(uFoot.x,uFoot.y,s.p.y)));
}
`;
