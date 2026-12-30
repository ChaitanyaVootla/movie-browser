import { MOST_LOOSE } from "./plucked";

/**
 * Two coats of feathers: a white one that covers the empty side, and a black one that pushes up through it. Every feather is
 * its own shape: shaft, two vanes of barbs that catch the light differently, frayed edges, a shadow on those below.
 */
export const MATERIAL = `
/** What a pixel sees of one feather: q along and across its shaft (px from the root). x: distance to its edge, y: 0..1 along, z: -1..1 across, w: which barb. */
vec4 vane(vec2 q,float len,float wide,float seed){
  float t=clamp(q.x/len,0.,1.);
  q.y+=(seed-.5)*len*.16*t*t;
  float side=abs(q.y),barb=q.x-side*(.75+.5*t);
  float tuft=floor(barb/(6.*uK)),n=hash(vec2(tuft,seed*91.+step(0.,q.y)*7.));
  float half_=wide*pow(t,.42)*sqrt(max(0.,1.-t*t*t*t))*(q.y>0.?.86:1.08);
  // Here and there the vane is split along a barb.
  float open=fract(barb/(6.*uK));
  half_*=1.-.07*n*open-.42*step(.9,n)*(1.-open)*smoothstep(.2,.5,t);
  float d=max(side-half_,max(-q.x,q.x-len));
  return vec4(d,t,q.y/max(half_,1.),barb);
}
/** Its colour, linear. \`dir\` its shaft on the screen. */
vec3 plume(vec4 f,vec2 dir,float dark,float seed,float lift){
  float s=f.z<0.?-1.:1.,a=abs(f.z);
  vec2 side=vec2(-dir.y,dir.x)*s;
  float line=sin(f.w*6.2832/max(3.1,3.3*uK)+a*2.);
  vec3 barb=normalize(vec3(dir*.8+side*.6,-.35*a+.3*(f.y-.45)+.1*line+lift*.4));
  vec3 h=normalize(uSun+vec3(0,0,1.));
  float along=dot(barb,h),shine=pow(max(0.,1.-along*along),mix(5.,11.,dark));
  vec3 n=normalize(vec3(side*a*.55-dir*(.5-f.y)*.35,1.));
  float sun=max(0.,dot(n,uSun))/uSun.z;
  float shaft=smoothstep(1.5*uK,.4*uK,a*28.*uK)*(1.-f.y*.6);
  vec3 white=vec3(.80,.795,.83)*(.4+.6*sun)*(.955+.045*line)*mix(.72,1.,smoothstep(.1,.75,f.y))*(.86+.2*shine);
  white=mix(white,vec3(.62,.6,.61),shaft*.7);
  vec3 black=vec3(.0035,.0036,.0048)+vec3(.06,.072,.105)*shine*shine*(.6+.4*line)*mix(.2,1.,f.y)*mix(.5,1.,a)+vec3(.012,.015,.024)*pow(sun,4.)*a;
  black=mix(black,vec3(.075,.083,.105),shaft*.55);
  return mix(white,black,dark);
}
/** Which way everything is blown at a place, radians. */
float blown(vec2 r,float n){
  float wave=dot(r,vec2(.0075,.004)/uK)-uGust.x*7.;
  float a=uGust.y*.5*exp(-wave*wave*.6)*(1.+.5*sin(uTime*11.+n*30.));
  return a+uBeat*(.35+.3*n);
}
/** How far the black has come at the tip of a feather, 0..1. */
float depth(vec2 p){return (p.y-uFront.x-max(0.,p.x-uFront.y)*uFront.z)/uK;}
/** How far the finale has turned a feather, 0..1. */
float takenAt(vec2 tip,float n){return smoothstep(0.,.55,uTake.z-length(tip-uTake.xy)/(300.*uK)-n*.35);}
/** Css px from the letters to the shaft between two points. */
float clearOf(vec2 a,vec2 b){return min(min(inkAt(a),inkAt(mix(a,b,.33))),min(inkAt(mix(a,b,.66)),inkAt(b)));}
/** Where the wing ends: beside her on a wide page; on a phone round her neck like a collar, higher at the sides. */
bool beyond(vec2 tip,float m,float fall){
  if(uPhone>.5) return tip.y<uEdge-46.*smoothstep(20.,150.,abs(tip.x-uSize.x*.5))+m*34.;
  return tip.x>uEdge+(m-.5)*110.*uK-max(0.,tip.y-uSize.y*.7)*fall;
}
float marked(vec2 r){
  if(uFieldAt.y<.5||r.x<uMarks.x||r.y<uMarks.y||r.x>uMarks.z||r.y>uMarks.w) return 0.;
  return clamp(-textureLod(uField,r/uFieldAt.x/vec2(textureSize(uField,0)),0.).x*.14,0.,1.);
}
vec2 stroked(vec2 r){
  if(uFieldAt.y<.5||r.x<uMarks.x||r.y<uMarks.y||r.x>uMarks.z||r.y>uMarks.w) return vec2(0);
  return textureLod(uField,r/uFieldAt.x/vec2(textureSize(uField,0)),0.).zw;
}
/** One coat at p. rgb the feather on top, a how much of the pixel; \`shade\` what falls on whatever lies below. */
vec4 coat(vec2 p,vec2 dir,float dark,out float shade){
  vec2 cross_=vec2(-dir.y,dir.x);
  float len=(dark>.5?142.:156.)*uK,wide=(dark>.5?25.:31.)*uK;
  vec2 cell=vec2(43.,(dark>.5?37.:45.))*uK;
  vec2 q=vec2(dot(p,dir),dot(p,cross_));
  float first=floor((q.x-len*1.12)/cell.x);
  shade=1.; vec4 seen=vec4(0);
  for(int i=ZERO;i<6;i++){
    float row=first+float(i),odd=mod(row,2.)*.5,mid=floor(q.y/cell.y-odd+.5);
    for(int j=ZERO;j<3;j++){
      // From the middle outwards, so that neighbours overlap to both sides.
      float col=mid+(j==0?0.:j==1?1.:-1.);
      vec2 id=vec2(row,col)+dark*vec2(57.,31.);
      float n=hash(id),m=hash(id+9.7);
      vec2 r=(vec2(row,col+odd)+vec2(n,m)*.62-.31)*cell;
      vec2 root=dir*r.x+cross_*r.y;
      float l=len*(.82+.36*m);
      float turn=(n-.5)*.46+.3*sin(root.x*.009/uK+root.y*.013/uK),ahead=0.,off=0.;
      if(dark>.5){
        // By itself the black ends in one row of tips below the title: those that would reach over the line stand lower.
        vec2 calm=dir*cos(turn)+cross_*sin(turn),top=root+calm*l;
        float over=n*8.-depth(top);
        if(over>0.){
          if(over<58.) root-=calm*over*uK/max(.5,-calm.y);
          else {
            off=1.;
            // A few single ones come through far above it, well clear of the letters.
            bool wide_=clearOf(top,root)>22.+28.*uK;
            if(n>.89&&over<430.&&wide_) ahead=.45+.35*m;
            if(uQuiet>.5&&!wide_) off=2.;
          }
        }
      }
      turn+=blown(root,n);
      vec2 way=stroked(root+dir*l*.5);
      turn+=clamp(cross_.x*way.x+cross_.y*way.y,-1.,1.)*.6;
      vec2 own=dir*cos(turn)+cross_*sin(turn);
      vec2 tip=root+own*l*.9;
      float g=1.;
      if(beyond(tip,m,dark>.5?-.2:.5)) continue;
      if(dark>.5){
        g=off>.5?max(ahead,takenAt(tip,n)):1.;
        float mark=off>1.5?0.:marked(root+own*l*.62),near=textureLod(uRoom,clamp(tip,vec2(0),uSize)/uSize,0.).r;
        g=g<.5?max(g,mark*(.72+.28*m)):g*(1.-mark*step(60.*uK,near)*step(20.,textureLod(uRoom,clamp(root,vec2(0),uSize)/uSize,0.).r));
        if(g<.04) continue;
      }
      l*=mix(.35,1.,g);
      vec2 f=p-root-own*(1.-g)*len*.25;
      vec4 v=vane(vec2(dot(f,own),dot(f,vec2(-own.y,own.x))),l,wide*(.85+.3*n)*mix(.45,1.,g),m);
      float a=clamp(.5-v.x*uView.z*.8,0.,1.);
      if(a>.003){
        vec3 c=plume(v,own,dark,n,blown(root,n))*shade;
        seen+=vec4(c,1.)*a*(1.-seen.a);
        if(seen.a>.985) return seen;
      }
      shade*=mix(1.,mix(.5,1.,smoothstep(-2.,17.*uK,v.x)),(1.-a)*smoothstep(.0,.3,v.y));
    }
  }
  return seen;
}
vec4 material(Surface s){
  vec4 big=relief(s.p,700.);
  float fallW,fallB;
  vec4 w=coat(s.p,uDirW,0.,fallW),b=coat(s.p,uDirB,1.,fallB);
  // Under the wing the still itself, clear, where the page fades it out; beyond its edge its white goes on.
  float away=uStillAt.x-s.p.x;
  vec3 paper_=still(s.p,1.),beside=still(vec2(uStillAt.x+4.,s.p.y),90.);
  paper_=mix(paper_,beside,smoothstep(-60.,0.,away));
  float paper=uPhone>.5?smoothstep(uEdge-96.,uEdge-40.,s.p.y):1.-smoothstep(uEdge-120.*uK,uEdge+45.*uK,s.p.x);
  paper*=smoothstep(uSize.y,uSize.y-120.,s.p.y);
  // Calm under the title, so that its thin strokes stand clear.
  w.rgb=mix(w.rgb,max(w.rgb,vec3(.6,.6,.63)*w.a),smoothstep(34.*uK,4.*uK,s.ink));
  vec3 c=paper_*fallW*paper; float a=paper;
  c=c*(1.-w.a)+w.rgb; a=a+w.a*(1.-a);
  // Deep in the black there is no white between them.
  float deep=depth(s.p);
  c=mix(c,vec3(.003)*a,max(smoothstep(9.,22.,deep),smoothstep(7.,1.,s.text)*step(2.,deep)));
  c*=mix(1.,fallB,.8);
  c=c*(1.-b.a)+b.rgb*mix(.4,1.,smoothstep(0.,60.,s.text)); a=a+b.a*(1.-a);
  float dark=b.a;
  // Loose ones above all of it.
  for(int i=ZERO;i<${MOST_LOOSE};i++){
    vec3 how=uLooseHow[i]; how.y*=smoothstep(2.,40.,s.text); if(how.y<=0.) continue;
    vec4 at=uLoose[i]; vec2 own=vec2(cos(at.z),sin(at.z)),side=vec2(-own.y,own.x);
    float l=150.*uK*at.w,wd=27.*uK*at.w*how.x;
    vec2 f=s.p-at.xy+own*l*.5,g=f-vec2(8.,20.)*uK;
    float fall=vane(vec2(dot(g,own),dot(g,side)),l,wd,.7).x;
    c*=mix(1.,mix(.55,1.,smoothstep(-6.*uK,22.*uK,fall)),how.y);
    vec4 v=vane(vec2(dot(f,own),dot(f,side)),l,wd,.7);
    float k=clamp(.5-v.x*uView.z*.8,0.,1.)*how.y;
    c=mix(c,plume(v,own,how.z,.4,.1),k); a=mix(a,1.,k); dark=mix(dark,how.z,k);
  }
  // The title is always the other colour of what lies under it.
  float word=inside(s.ink-.35);
  float lum=dot(c/max(a,.01),vec3(.33));
  float her=s.people+uPhone*200.*smoothstep(uEdge-6.,uEdge+4.,s.p.y);
  float free=smoothstep(-1.,3.,her+big.x*2.);
  // Only the clear still may lie on her, and the title, where the page has it there.
  if(uPhone>.5){ c=mix(paper_*paper,c,free); a=mix(paper,a,free); } else { c*=free; a*=free; }
  // Where there is no wing the page is dark: the title stays white there, as the page has it.
  vec3 ink=mix(vec3(.004,.004,.006)+lum*.012,vec3(.86,.86,.89)*(.9+min(.1,lum*2.)),smoothstep(.35,.65,mix(1.,dark,a)));
  // Texts that reach beyond the wing keep a dark ground.
  float veil=.8*smoothstep(26.,0.,s.text)*(1.-a);
  a+=veil;
  c=mix(c,ink,word); a=mix(a,1.,word);
  return vec4(c/max(a,1e-3),a);
}`;
