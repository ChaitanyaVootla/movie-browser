/** What the building is made of, the ground it stands on (carried on from the still) and the title, which can shrink. */
import { FRAG } from "../ring-mail/gl";
import { groundFrag, solidFrag } from "../pay-phone/solid.glsl";

/** Dark for the title and the texts: one large soft area. */
const VEIL = `
uniform float uPxl; uniform vec4 uKeep;
vec2 page(){return vec2(gl_FragCoord.x,uArea.w*uPxl-gl_FragCoord.y)/uPxl+uArea.xy;}
/** Dark behind letters and words, for a huge building that stands there. */
float veil(vec2 p){float d=1.-smoothstep(uKeep.x,uKeep.y,p.x); return max(d,.8*smoothstep(46.,-14.,roomAt(p).x));}
/** How far the light has fallen, from the picture to the page's left edge: one slow curve, no edge anywhere. */
float fallen(vec2 p){float t=max(0.,uKeep.z-p.x)/uKeep.w; return .90*(1.-exp(-pow(t,1.6)));}
const vec3 DUSK=vec3(.026,.0092,.0030);
`;

export const LOOKS = solidFrag(`${VEIL}
uniform vec4 uLit[12]; uniform float uBig,uTold;
vec3 around(vec3 r,float lod){
  vec2 u=vec2(clamp(.50+.46*r.x-.10*r.z,.01,.99),r.y>0.?.80-.74*pow(r.y,.8):mix(.90,.99,-r.y)); vec3 c=textureLod(uStill,u,2.5+lod).rgb;
  return c*mix(.55,1.15,smoothstep(-.9,.5,r.x-r.z*.4));
}
vec4 T(vec2 u,float size){return relief(u*1000.,size*1000.);}
/** A tiny lit room behind one pane: where the look into it ends, and what stands there. */
vec3 roomIn(vec2 at,vec2 size,vec3 d,float lit,float seed){
  float deep=.085; vec3 t=vec3(((d.x>0.?size.x:0.)-at.x)/d.x,((d.y>0.?size.y:0.)-at.y)/d.y,deep/d.z); float k=min(t.x,min(t.y,t.z)); vec3 h=vec3(at,0.)+d*k;
  float s1=hash(vec2(seed,3.1)),s2=hash(vec2(seed,7.7)),s3=hash(vec2(seed,1.9)); vec3 paint=mix(vec3(.62,.54,.42),mix(vec3(.40,.50,.50),vec3(.62,.36,.22),step(.82,s2)),step(.55,s1)); vec3 c=paint;
  if(k==t.y) c=d.y>0.?vec3(.66,.64,.60)+3.4*step(abs(h.x-size.x*.5),size.x*.30)*step(abs(fract(h.z/.034)-.5),.17):vec3(.16,.11,.08);
  else if(k==t.z){ // back wall: a door, shelves, a picture
    vec2 q=h.xy; if(s3<.45) c=mix(c,vec3(.20,.12,.07),step(abs(q.x-size.x*(.25+.5*s1)),.010)*step(q.y,.043));
    else c=mix(c,mix(vec3(.55,.16,.09),vec3(.10,.22,.28),step(.5,hash(floor(q*vec2(260.,75.))+seed))),step(abs(q.x-size.x*.5),.024)*step(.012,q.y)*step(q.y,.049)*step(.18,fract(q.y*75.)));
  }
  c*=mix(.55,1.,smoothstep(0.,.02,min(min(h.x,size.x-h.x),deep-h.z)+.004));
  // A desk with a screen, a plant.
  float z=.026+.020*s1; vec2 q=at+d.xy*(z/d.z); if(z<k*d.z){
    float dx=q.x-size.x*(.30+.4*s2); float desk=max(step(abs(q.y-.0215),.0016)*step(abs(dx),.021),step(q.y,.021)*step(abs(abs(dx)-.018),.0014)); c=mix(c,vec3(.10,.06,.035),desk);
    float scr=step(abs(dx-.004),.0085)*step(abs(q.y-.030),.0055); c=mix(c,mix(vec3(.02),vec3(.35,.75,1.)*1.3,step(.35,s3)),scr);
    vec2 g=(q-vec2(size.x*(s2<.5?.86:.14),.020))*vec2(1.,.62); float leaf=length(g)-.0075-.0035*sin(atan(g.y,g.x)*7.+seed); c=mix(c,vec3(.035,.10,.03),step(leaf,0.)*step(.4,s1));}
  vec3 lamp=mix(vec3(1.,.70,.36),vec3(.86,.95,1.),step(.74,s3)); float fall=1.-.35*h.z/deep;
  c*=lamp*lit*2.3*fall+vec3(.050,.040,.034);
  // Blinds, some half down.
  float blind=size.y*(1.-.75*s1*step(.55,s2)); if(s2>.55&&at.y>blind){float slat=smoothstep(.2,.5,abs(fract(at.y*420.)-.5));c=mix(c*.35,vec3(.42,.38,.31)*(.16+.75*lit*lamp),.55+.45*slat);}
  return c;
}
void look(inout Look l){
  vec2 u=vUv.xy; vec3 p=vP; int k=l.kind; vec2 s=page(); float inside_=roomAt(s).y;
  l.hold=smoothstep(-1.,1.6,inside_);
  vec2 q=abs(vO.z)>.6?p.xy:abs(vO.x)>.6?p.zy+3.:p.xz+7.;
  vec4 big=T(q,.33),mid=T(q+2.,.095),fine=T(q+5.,.022); float edge=l.edge,up=smoothstep(.6,.95,vO.y),dirt=clamp(.45+.6*big.x+.4*mid.x,0.,1.);
  if(k==1){ // real concrete: pores, boards, streaks under every ledge
    float streak=smoothstep(.05,.75,T(vec2(q.x,q.y*.10)+9.,.05).x+.4*big.x),pore=smoothstep(.50,.72,fine.x+.25*mid.x);
    l.col=mix(vec3(.40,.365,.31),vec3(.23,.205,.17),dirt*.75)*(1.+.22*fine.x); l.col*=1.-.38*streak*(1.-up); l.col*=1.-.55*pore; l.col=mix(l.col,vec3(.50,.45,.37),smoothstep(.0022,.0004,edge+.0012*fine.x)*.55);
    l.rough=.86; l.dent=vec3(fine.yz*.075+mid.yz*.03,0.); l.col=mix(l.col,vec3(.36,.25,.15),up*.45);
  } else if(k==2){
    vec2 size=abs(vO.z)>.6?vec2(.082,.066):vec2(.07867,.066); vec2 cell=floor((u+vUv.zw)/size),at=(u+vUv.zw)-cell*size; vec3 w=vW-uEyeAt,d=vR0*w.x+vR1*w.y+vR2*w.z; d=normalize(d);
    bool face=abs(vO.z)>.6; vec3 r=face?vec3(d.x,d.y,-d.z*sign(vO.z)):vec3(d.z,d.y,-d.x*sign(vO.x)); r.z=max(r.z,.02); r.xy+=step(abs(r.xy),vec2(1e-4))*2e-4;
    int i=int(cell.x+.5)+int(cell.y+.5)*5; float seed=float(i)+(face?0.:71.); i=clamp(i,0,44); float lit=face&&vO.z>0.?uLit[i/4][i%4]:step(.42,hash(vec2(seed,5.3)))*(.75+.25*uLit[i/4][i%4]);
    float jamb=min(min(at.x,size.x-at.x),min(at.y-.022,size.y-.006-at.y)),mid_=abs(at.x-size.x*.5); float frame=max(step(jamb,.0062),step(mid_,.0011));
    l.glow=roomIn(at,size,r,lit,seed)*(1.-frame)*mix(.95,.62,uBig); l.col=mix(vec3(.004),vec3(.055,.050,.045),frame); l.metal=frame*.6; l.rough=mix(.05+.05*dirt,.4,frame);
    float grime=smoothstep(.15,.9,mid.x+.7*big.x+.5*smoothstep(.014,.0,jamb-.004)); l.col+=vec3(.20,.14,.09)*grime*.16*(1.-frame); l.cav=mix(.8,.55,frame); l.dent=vec3((big.yz*.03+mid.yz*.006),0.);
    l.sun=.6;
  } else if(k==3){ // sheet metal: louvres on upright faces
    float lou=vO.y<.5&&vUv.z>.012&&vUv.w>.012&&edge>.004?cos(u.y*900.):0.; l.metal=.75; l.col=mix(vec3(.52,.50,.46),vec3(.30,.25,.20),dirt*.8)*(.72+.28*smoothstep(-.8,.4,lou)); l.rough=.38+.2*dirt; l.dent=vec3(mid.y*.03,lou*.28,0.);
    float r=smoothstep(.55,.85,mid.x+.5*big.x+.3*smoothstep(.004,.0,edge)); l.col=mix(l.col,vec3(.17,.065,.025),r*.7); l.metal*=1.-r*.8;
  } else if(k==4){ // rubber, dusty from the road
    l.col=mix(vec3(.012,.011,.010),vec3(.11,.070,.040),clamp(.25*dirt+.42*smoothstep(.1,.8,fine.x+mid.x)+up*.25,0.,.7)); l.rough=.58; l.dent=vec3(fine.yz*.05,0.);
  } else if(k==5){ // wheel disc: five round openings
    vec2 c=p.xy; float a=atan(c.y,c.x),r=length(c); a=mod(a+.6283,1.2566)-.6283; vec2 o=vec2(cos(a),sin(a))*r-vec2(.0185,0.); float hole=length(o)-.0052,rim=abs(r-.0275);
    l.metal=.85; l.col=mix(vec3(.62,.59,.54),vec3(.34,.27,.20),dirt*.8); l.rough=.34; float in_=smoothstep(.0006,-.0006,hole); l.col=mix(l.col,vec3(.006),in_); l.metal*=1.-in_; l.cav=mix(1.,.35,in_)*(.6+.4*smoothstep(.0,.003,rim));
    l.dent=vec3(c/max(r,.001)*(.5*smoothstep(.0022,.0,abs(hole))+.45*smoothstep(.002,.0,rim)-.4*smoothstep(.003,.0,abs(r-.009))),0.);
  } else if(k==6){l.metal=1.; l.col=vec3(.74,.71,.66)*(1.-.25*dirt); l.rough=.16+.12*dirt+.08*T(vec2(q.x*8.,q.y*.3),.1).x;}
  else if(k==7){ // the tag: card in leather, bars instead of words
    vec2 f=u/vUv.zw; float card=step(abs(f.x),.70)*step(abs(f.y+.1),.62); l.col=mix(vec3(.22,.075,.03)*(1.+.3*fine.x),vec3(.62,.55,.42),card); l.rough=.6; l.col=mix(l.col,vec3(.10),card*step(abs(fract(f.y*4.5)-.5),.16)*step(abs(f.x+.1),.48)); l.col*=1.-.9*step(length(u-vec2(0.,.030)),.0032);
  } else if(k==8){l.col=mix(vec3(.17,.15,.125),vec3(.30,.26,.2),.5+.5*fine.x); l.rough=.95; l.dent=vec3(fine.yz*.1,0.);}
  else { // the tray of the case: hard shell, scuffed at the corners
    float scuff=smoothstep(.55,.8,T(vec2(q.x*.12+q.y*.5,q.y+q.x*.4),.04).x+.3*mid.x+.35*smoothstep(.01,.0,edge)); l.col=mix(vec3(.21,.030,.018),vec3(.34,.20,.13),clamp(scuff+.35*dirt*smoothstep(.02,.0,p.y-.085),0.,1.)*.75); l.rough=.34+.35*dirt; l.dent=vec3(fine.yz*.02,0.);
  }
  // The haze behind it wraps round its edges; its top and right catch the low sun.
  float rim=smoothstep(-.2085,-.2195,p.x)*step(-.5,vO.z)*step(.08,p.y); l.glow+=vec3(1.,.60,.30)*rim*mix(.34,.10,uBig);
  // Seen through golden dust, and dark where words stand on it.
  float v=veil(s); l.dim=mix(1.,.20,max(v*uBig,.72*smoothstep(26.,-8.,roomAt(s).x))*uTold)*mix(1.,.75,uBig); l.haze=vec4(textureLod(uStill,vec2(.17,.55),5.).rgb*pow(DUSK,vec3(fallen(s)))*mix(1.,.4,v*uBig),.07+.06*uBig*(1.-v)+.10*rim);
}`);

export const LAND = groundFrag(`${VEIL}
uniform vec2 uDraw; uniform vec4 uStand; uniform float uBig,uDrift; uniform vec4 uCrumb[3];
/** The long shadow of a thing whose foot stands at \`b\`, \`h\` px to each side: away from the glow between the two, wider and softer the nearer it comes. */
float cast_(vec2 p,vec2 b,float h){
  vec2 sun=uStillAt.xy+uStillAt.zw*vec2(.72,.58); float a=p.y-b.y,x=abs(p.x-b.x-a*(b.x-sun.x)/max(b.y-sun.y,20.)),soft=h*.16+3.+.75*max(a,0.);
  return smoothstep(h+soft*.55,h-soft,x)*smoothstep(-.02*h-1.5,.02*h+2.5,a)*exp(-max(a,0.)/(.085*uStillAt.w+.12*h));
}
/** Where a place on the ground is seen; z: css px of a metre there. */
vec3 footOf(vec2 g){float m=uCam.x/(uEyeAt.z-g.y);return vec3(uCam.w+(g.x-uEyeAt.x)*m,uCam.z+uEyeAt.y*m,m);}
float fold(float x,float top){return top-abs(mod(x,2.*top)-top);}
/** The still's own grit, laid on from its two clean places, piece over piece. */
vec3 grit(float x,float v){
  const float W=.045; float t=x/W,i=floor(t),f=t-i,sum=0.; vec3 c=vec3(0.); v=v>1.?2.-v:v;
  for(int j=ZERO;j<2;j++){
    float k=i-float(j),at=(f+float(j))*W,h=hash(vec2(k,2.7)),two=step(.5,hash(vec2(k,9.1))); at=hash(vec2(k,5.9))>.5?at:.09-at;
vec3 e=textureLod(uStill,vec2(.846+.006*h+at,v),.2).rgb; e=mix(e,textureLod(uStill,vec2(.670+.028*h+at,v),.2).rgb,two*smoothstep(.888,.915,v)); float w=j==0?f:1.-f; w=w*w*(.12+dot(e,vec3(.33)))+1e-5; c+=e*w; sum+=w;
  }
  return c/max(sum,1e-4);
}
/** Far out of focus: a popcorn, lit from behind. rgb and how much of it; \`q\` in its own radius, up is up. */
vec4 pop(vec2 q,float soft,float seed){
  vec4 t=relief(q*100.+seed*170.,420.),u=relief(q*100.+seed*90.,300.); q+=vec2(.26*t.x,.26*u.x);
  float d=9.; for(int i=ZERO;i<6;i++){float a=float(i)*1.257+seed; vec2 c=i==5?vec2(0.,.86):vec2(0.,.95)+vec2(cos(a),sin(a)*.82)*(.55+.24*hash(vec2(float(i),seed))); float e=length(q-c)-(i==5?.70:.30+.26*hash(vec2(seed,float(i)))),h=clamp(.5+.5*(d-e)/.15,0.,1.); d=mix(d,e,h)-.15*h*(1.-h);}
  float in_=max(-d,0.),lit=clamp(.55+.42*q.x+.30*(q.y-.9),.12,1.3),glow=exp(-in_*mix(8.,4.2,clamp(lit,0.,1.))); vec3 c=mix(vec3(.235,.092,.028)*(1.+.25*t.x),vec3(1.55,.95,.45),glow*lit);
  c+=vec3(.95,.42,.05)*exp(-dot(q-vec2(.42,1.18),(q-vec2(.42,1.18)))*7.); return vec4(c,smoothstep(soft,-soft,d));
}
/** Dust in the light, some near and large, some a mere point. */
float motes(vec2 p,float cell,float most){vec2 g=p/cell,i=floor(g),f=(g-i-.5)*cell; float h=hash(i+cell); vec2 c=(vec2(hash(i+3.1),hash(i+7.7))-.5)*cell*.62; float r=mix(.7,most,h*h*h); return step(.45,hash(i+1.3))*smoothstep(r+.8+r*.25,r-.4-r*.25,length(f-c))*mix(1.,.20,h*h);}
void main(){
  vec2 p=page(),q=(p-uStillAt.xy)/uStillAt.zw,room=roomAt(p); vec4 n=relief(p+300.,620.),wide=relief(p+vec2(90.,410.),1500.);
  float l=max(-q.x,0.),up=max(-q.y,0.),line=uCam.z,w=uKeep.w;
  // Air: the still's own haze, read to and fro and ever softer, with patches of light in it.
  vec2 at=vec2(q.x>0.?q.x:.012+fold(l*.55,.17),min(max(q.y,0.)+.02*n.x*min(l*6.,1.),q.x>0.?1.:.80)); vec3 c=textureLod(uStill,at,4.5*min(1.,l*9.)).rgb;
  c=mix(c,mix(textureLod(uStill,vec2(at.x,.09),6.).rgb,textureLod(uStill,vec2(.2,.1),6.5).rgb,smoothstep(0.,.6,up)),smoothstep(0.,.07,up));
  float left=max((1.-smoothstep(.185,.29,q.x))*smoothstep(-1.,2.,room.y),smoothstep(.975,1.,q.y)*(1.-uPhone)),ours=(1.-uPhone)*(1.-smoothstep(.16,.24,q.x))*smoothstep(0.,3.,room.y);
  float v=fallen(p),calm=smoothstep(270.,0.,min(inkAt(p),room.x+30.))*(1.-uPhone);
  float light=.44*exp(-dot((p-vec2(uKeep.z-1.55*w,.02*uSize.y))/vec2(.62*w,.30*uSize.y),(p-vec2(uKeep.z-1.55*w,.02*uSize.y))/vec2(.62*w,.30*uSize.y)))
    +.36*exp(-dot((p-vec2(.02*w,.60*uSize.y))/vec2(.55*w,.24*uSize.y),(p-vec2(.02*w,.60*uSize.y))/vec2(.55*w,.24*uSize.y)))+.20*smoothstep(.36*uSize.y,0.,abs(p.y-line))*smoothstep(.05,.7,v);
  float d=clamp(v*(1.-light*(1.-.55*calm))+.30*calm*(1.-.62*v)+(.16*wide.x+.05*n.x)*(.25+v)*.8,0.,1.);
  float soft=.004*uStillAt.w,floor_=left*smoothstep(line-1.5*soft,line+7.*soft,p.y+1.5*n.x);
  if(floor_>.001){
    vec3 e=grit(q.x+7.,q.y)*(1.+.22*wide.x+.16*n.x),b=footOf(uStand.xy); float size=uStand.z,shade=.82*cast_(p,b.xy,.235*size*b.z);
    for(int i=ZERO;i<4;i++){vec2 o=vec2(float(i&1)*.33-.165,float(i>>1)*.17-.085)*size; vec3 k=footOf(uStand.xy+vec2(.8776*o.x-.4794*o.y,.4794*o.x+.8776*o.y)); vec2 d=(p-k.xy)/(k.z*size*vec2(.052,.020)+vec2(1.,1.5)); shade=max(shade,.97*exp(-dot(d,d)));}
    for(int i=ZERO;i<3;i++){vec4 k=uCrumb[i]; vec3 o=footOf(k.xy); shade=max(shade,.72*cast_(p,o.xy,k.z*o.z*.95));}
    e*=1.-.86*shade; e+=vec3(1.,.55,.20)*.035*uStand.w*exp(-length((p-b.xy-vec2(-.10,.03)*size*b.z)/(size*b.z*vec2(.26,.06))));
    c=mix(c,e,floor_);
  }
  // Popcorn of its own, far, further and very near.
  for(int i=ZERO;i<3;i++){vec4 k=uCrumb[i]; float m=uCam.x/(uEyeAt.z-k.y),r=k.z*m; vec2 b=vec2(uCam.w+(k.x-uEyeAt.x)*m,line+uEyeAt.y*m); vec4 o=pop(vec2(p.x-b.x,b.y-p.y)/r,k.w/r,float(i)*2.3+.8); c=mix(c,mix(o.rgb*pow(DUSK,vec3(-.42*d)),c,i==1?.34:.12),o.a*ours*(i==2?.7:.95));}
  c=c*pow(DUSK,vec3(d*(1.-.48*floor_)));
  float bits=.5*motes(p+uDrift*vec2(-9.,-5.),97.,2.2)+.34*motes(p+uDrift*vec2(-16.,4.)+41.,171.,7.)+.20*motes(p+uDrift*vec2(-5.,3.)+13.,263.,17.); c+=vec3(1.,.66,.36)*bits*ours*(1.-.6*calm)*mix(.75,.20,smoothstep(.1,.8,v));
  c*=mix(1.,.78,uBig)*mix(1.,.25,smoothstep(uSize.y-46.,uSize.y,p.y)*(1.-uPhone));
  float own=1.-smoothstep(uDraw.x,uDraw.y,p.x); own*=mix(1.,smoothstep(-4.,-64.,p.y-uStillAt.y-uStillAt.w),uPhone);
  outColor=show(c,own);
}`);

/** The title, last of all: at its place, or shrunk to a crumb on the ground. */
export const TITLE = `${FRAG}
uniform float uPxl; uniform vec4 uTitle; uniform vec2 uFloor;
void main(){
  vec2 p=vec2(gl_FragCoord.x,uArea.w*uPxl-gl_FragCoord.y)/uPxl+uArea.xy,d=p-uTitle.xy; float a=uTitle.w,k=uTitle.z; vec2 half_=uInk.zw*.5; vec2 q=vec2(cos(a)*d.x+sin(a)*d.y,cos(a)*d.y-sin(a)*d.x)/k+uInk.xy+half_;
  vec4 logo=logoAt(q); float small_=1.-smoothstep(.25,.7,k); vec2 f=(p-vec2(uTitle.x,uFloor.x))/vec2(half_.x*k*1.15,half_.x*k*.16+2.);
  float back=smoothstep(30.,-6.,inkAt(q))*.24*(1.-small_*.6),shade=.75*small_*exp(-dot(f,f)*1.6)*uFloor.y; float w=max(back,shade);
  vec3 c=logo.rgb*(1.+.10*small_)+vec3(.006,.003,.002)*w*(1.-logo.a); float o=logo.a+w*(1.-logo.a); outColor=show(o>0.?c/o:vec3(0.),o);
}`;
