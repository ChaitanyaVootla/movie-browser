/** Thick scales of slate in rings around the picture's own head, fire under them. One scale is one cell of a polar grid. */
export const SLATE_MATERIAL = `
/** A pointed leaf, 1 wide where it is widest: distance in its own width, negative inside. */
float leaf(vec2 d){return length(vec2(abs(d.x)+.526,d.y))-1.086;}
vec3 fire(float h){h=max(h,0.);return vec3(2.1*h,.62*h*h,.13*h*h*h);}
/** How far the scale at c stands open, 0..1. */
float opened(vec2 c,float h){
  float far=length(c-uHead.xy)+(h-.5)*70.;
  float o=uBreath.z*exp(-pow((far-uBreath.x)/uBreath.y,2.))+uDeep.y*smoothstep(uDeep.x+130.,uDeep.x-130.,far);
  for(int i=ZERO;i<3;i++) o+=uRing[i].w*exp(-pow((length(c-uRing[i].xy)-uRing[i].z)/58.,2.));
  return clamp(o+max(0.,-fieldAt(c).x)*.1,0.,1.15);
}
vec3 slateOf(vec2 d,float h,out vec2 slope){
  vec2 tp=d*vec2(74.,112.)+h*vec2(913.,577.);
  vec4 cleft=relief(tp,150.),fine=relief(tp.yx*vec2(1.,2.4)+31.,120.);
  slope=cleft.yz*vec2(3.4,6.5)+fine.yz*1.;
  // Slate splits in leaves: low steps where one layer ends.
  float step1=fract(cleft.x*3.2+d.y*1.1+h*5.),lip=smoothstep(.0,.05,step1)*smoothstep(.2,.05,step1); slope.y+=lip*.42;
  float t=clamp(.4+.7*cleft.x+.22*fine.x+.2*lip,0.,1.);
  return mix(mix(vec3(.0085,.0095,.0105),vec3(.062,.06,.055),t),vec3(.075,.054,.022),.55*smoothstep(.45,.95,cleft.w*.4+t*.75))*(.6+.75*h);
}
vec4 material(Surface s){
  float r=max(length(s.p-uHead.xy),1.),unit=6.2832*r/uHead.w; vec2 q=s.p-uHead.xy;
  vec2 uv=vec2(atan(q.y,-q.x),log(r/uHead.z))*uHead.w/6.2832;
  vec4 grit=relief(s.p,96.),wide=relief(s.p+53.,520.);
  // Rings nearer the head lie on top: the first leaf from there that has this point is the one we see.
  float first=floor((uv.y-1.42)/ROW)+1.,f=9.,near=1e3,over=0.,mine=0.,h=.5,found=0.,glow=0.,dark=1.,wash=0.; vec2 d=vec2(0);
  // Two neighbours in each of five rings. What they add fades out before the next pair takes over: no straight cuts.
  for(int k=ZERO;k<10&&found<.5;k++){
    float j=first+float(k/2),odd=.5*mod(j,2.),i=floor(uv.x-odd+.5); if((k&1)==1) i+=uv.x-odd>i?1.:-1.; vec2 id=vec2(i,j); float a=hash(id+7.),b=hash(id+41.);
    vec2 at=vec2(i+odd+(a-.5)*.1,j*ROW+(b-.5)*.1); float th=at.x*6.2832/uHead.w,rc=uHead.z*exp(at.y*6.2832/uHead.w);
    vec2 c=uHead.xy+rc*vec2(-cos(th),sin(th));
    float out1=mix(c.x-uEdge.x,uEdge.x-c.y,uFlat)+(a-.5)*uEdge.y;
    if(out1>0.) continue;
    float gone=uLost.w*smoothstep(uLost.z,uLost.z*.6,length(c-uLost.xy)+(b-.5)*20.),grown=1.-gone; if(grown<.06) continue;
    float o=opened(c,a),big=(1.+.15*o+(b-.5)*.12)*mix(.5,1.,grown);
    vec2 e=uv-at; e.y+=.3*(1.-grown); float w=(a-.5)*.2+(b-.5)*.1*o; e=vec2(e.x-w*e.y,e.y+w*e.x)/big;
    float g=leaf(e)+(grit.x*.022+wide.x*.03)*smoothstep(-.1,.4,e.y)+.02;
    if(g<0.){f=g;d=e;mine=o;h=a;found=1.;break;}
    float px=g*unit,w1=smoothstep(1.42,1.15,uv.y-j*ROW)*smoothstep(1.,.72,abs(uv.x-odd-i));
    dark*=1.-.88*w1*exp(-px/(7.+uEdge.z*(.1+.34*o)));
    glow+=w1*(.12+o*.95)*exp(-px/(3.5+uEdge.z*(.035+.115*o))); wash+=w1*o*exp(-px/(uEdge.z*.55));
    if(px<near){near=px;over=o;}
  }
  vec2 fine; vec3 stone=slateOf(d,h,fine);
  vec2 er=q/r,et=vec2(-er.y,er.x)*-1.;                       // away from the head; the way the ring counts
  vec2 gf=normalize(vec2((abs(d.x)+.526)*sign(d.x),d.y)+1e-4);
  // A dome with a keel, rings of growth, a thick blunt edge. Open ones turn their point to us and to the light.
  float keel=smoothstep(0.,.05,abs(d.x))*sign(d.x),growth=sin(f*58.+wide.x*5.+h*9.);
  vec2 sl=vec2(-d.x*1.9-keel*.42*smoothstep(1.,.2,d.y),-.12-d.y*.5+mine*1.05)+gf*(growth*.07-2.4*smoothstep(-.085,-.02,f));
  sl+=fine;
  vec2 slope=sl.x*et+sl.y*er;
  float rim=smoothstep(-.085,-.03,f);
  stone=mix(stone,vec3(.2,.145,.07)*(.6+.8*max(0.,grit.x+.3)),rim*.62*smoothstep(-.25,.3,grit.x*.7+wide.x*.5));
  stone*=1.-.35*smoothstep(.6,1.,-growth)*.6;
  // The shadow of the scale above, and the fire that comes out from under it.
  dark*=.55+.45*smoothstep(-.25,.35,d.y);
  float bed=smoothstep(.05,.62,wide.x+.16+.3*(h-.5))*uRest,hot=bed*.5+uHeat*.16;
  float g1=(hot*exp(-near/(3.5+uEdge.z*.06))+min(glow,1.02)*(.25+.75*smoothstep(0.,.3,glow+bed)))*(.8+.45*grit.x);
  float lost=uLost.w*smoothstep(uLost.z*1.25,0.,length(s.p-uLost.xy)+wide.x*26.); g1+=lost*(.55+.7*(1.-f*-1.4))*.75;
  float calm=mix(.3,1.,smoothstep(4.,52.,s.ink))*mix(.3,1.,smoothstep(0.,70.,s.text));
  g1*=calm;
  vec2 bold=slope; vec3 n=normalOf(bold);
  float face=max(0.,dot(n,normalize(vec3(.62,-.52,.6)))); stone*=.3+1.75*face*face;
  vec3 c=lit(stone*1.3,n,.24)*dark;
  c+=stone*uLight*3.4*pow(max(0.,dot(n,normalize(vec3(.72,-.42,.42)))),2.)*dark;       // the gold beside it
  c+=stone*fire(min(wash,1.)*.95+uHeat*.2*exp(-near/(uEdge.z*.4)))*.6*calm;
  c+=fire(g1)+fire(mine*.62*calm)*smoothstep(-.05,-.006,f)*.6;
  // One soft px at every edge: the rim of the one above, the fire behind our own.
  c=mix(vec3(.06,.038,.018)+fire(over*.5*calm)*.5,c,clamp(.5+near*uView.z,0.,1.));
  c=mix(fire((bed*.62+mine*.95+uHeat*.16)*calm),c,clamp(.5-f*unit*uView.z,0.,1.));
  // Between the leaves, where none is: embers.
  if(found<.5) c=fire((.35+.5*wide.x+lost*.6)*calm);
  // The edge towards the picture falls into its dark; the texts lie quiet.
  float off=mix(s.p.x-uEdge.x,uEdge.x-s.p.y,uFlat);
  c*=mix(.36,1.,smoothstep(20.,-uEdge.w,off))*mix(.34,1.,smoothstep(-6.,80.,s.text));
  float foot=smoothstep(uSize.y,uSize.y-110.,s.p.y); c*=foot*foot;
  float cover=found*clamp(.5-f*unit*uView.z,0.,1.);
  if(found<.5) cover=smoothstep(10.,-30.,off+wide.x*40.)*step(.01,uLost.w);
  float shade=.7*smoothstep(1.,0.,near/(10.+26.*over))*step(found,.5)*foot;
  // What broke off and falls.
  for(int i=ZERO;i<3;i++){
    vec4 a=uFall[i]; vec2 v=s.p-a.xy; if(a.w<4.||dot(v,v)>a.w*a.w*1.4) continue;
    float cs=cos(a.z),sn=sin(a.z); vec2 e=vec2(cs*v.x+sn*v.y,-sn*v.x+cs*v.y)/a.w; e.x*=1.+.7*abs(sin(a.z*1.7));
    float g=leaf(e)+grit.x*.03+.03; if(g>0.) continue;
    vec2 ge=normalize(vec2((abs(e.x)+.526)*sign(e.x),e.y)+1e-4),sg=vec2(-e.x*1.2,-.1)-ge*1.9*smoothstep(-.09,-.015,g); sg=vec2(cs*sg.x-sn*sg.y,sn*sg.x+cs*sg.y)+grit.yz*10.;
    vec3 fn=normalOf(sg); float ff=max(0.,dot(fn,normalize(vec3(.62,-.52,.6))));
    c=lit(vec3(.04,.037,.031)*(1.+1.1*grit.x+.5*wide.x)*(.3+1.75*ff*ff),fn,.2)+fire(.8)*max(0.,-dot(fn.xy,vec2(0,-1)))*.5; cover=1.;
  }
  // The title is carried by them: it rises with each breath and takes the heat.
  vec2 mid=uInk.xy+uInk.zw*.5,p=mid+(s.p-mid)/(1.+.022*uLift);
  vec4 logo=logoAt(p); float ink=inkAt(p-vec2(-2.,4.)*(1.+2.*uLift)),a=smoothstep(.1,.85,logo.a);
  c*=mix(1.,mix(.22,1.,smoothstep(-2.,20.+16.*uLift,ink)),1.-a);
  vec3 metal=logo.rgb/max(logo.a,.3); metal=metal*(1.15+.2*grit.x)+metal*fire(uHeat)*.8;
  c=mix(c,metal,a); cover=max(cover,a);
  return vec4(c*step(.001,cover),max(cover,shade*smoothstep(0.,30.,s.people)));
}`.replace(/ROW/g, "0.55");
