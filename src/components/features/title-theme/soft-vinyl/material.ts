/** Soft white vinyl full of air before the plain red of the picture: tubes that melt into letters, welded round their edge. */
import { LETTERS, PIECES } from "./letters";

export const BAGS = LETTERS.length;

export const UNIFORMS = {
  uTube: `vec4[${PIECES}]`,
  /** How far along its letter each piece begins. */
  uAlong: `float[${PIECES}]`,
  /** Left, top, right, bottom of a letter with its air and shadow. */
  uBox: `vec4[${BAGS}]`,
  /** Half its thickness, first tube, one after the last, how full of air (1 = as it should be). */
  uBag: `vec4[${BAGS}]`,
  uValve: "vec4", uEdge: "vec4", uShade: "float", uSoft: "float", uGlow: "vec3", uBar: "vec3",
} as const;

export const MATERIAL = `
const vec3 RED=vec3(.4287,.00518,.0176);
const vec3 SUN=normalize(vec3(-.42,-.72,.62));
/** One letter at q: how deep inside (1 on its centre line, 0 at its edge, below outside), the slope of that, and a way along the tube. */
vec4 bag(vec2 q,vec4 b){
  vec4 all=vec4(-9.,0.,0.,0.);
  float k=.34,best=-9.;
  for(int i=ZERO+int(b.y);i<int(b.z);i++){
    vec4 t=uTube[i];
    vec2 d=t.zw-t.xy,o=q-t.xy;
    float len=length(d)+1e-3,u=dot(o,d)/(len*len),h=clamp(u,0.,1.);
    vec2 e=o-d*h;
    float f=1.-dot(e,e)/(b.x*b.x);
    vec2 g=-2.*e/(b.x*b.x);
    float m=clamp(.5+.5*(f-all.x)/k,0.,1.);
    if(f>best){best=f;all.w=uAlong[i]+(h*len+(u-h)*len*1.2)+step(0.,o.x*d.y-o.y*d.x)*b.x*3.3;}
    all.xyz=mix(all.xyz,vec3(f,g),m)+vec3(k*m*(1.-m),0.,0.);
  }
  return all;
}
/** Smooth hills with their slope, for folds: one tile is wide css px. */
vec3 hills(vec2 p,float wide){vec4 t=textureLod(uRelief,p,max(1.5,log2(float(textureSize(uRelief,0).x)/(wide*uView.z))+.6));return vec3(t.r-.5,t.gb-.5);}

vec4 material(Surface s){
  vec2 p=s.p;
  // The hand's marks, much softer than they are kept: skin over air has no edges.
  float dent=0.;vec2 ds=vec2(0.);
  if(uFieldAt.y>.5&&p.x>uMarks.x-12.&&p.y>uMarks.y-12.&&p.x<uMarks.z+12.&&p.y<uMarks.w+12.){
    for(int i=ZERO;i<6;i++){float a=float(i)*1.0472;vec2 o=vec2(cos(a),sin(a));float h=fieldAt(p+o*uSoft).x;dent-=h/6.;ds+=o*h/(3.*uSoft);}
    dent=max(0.,dent);
  }
  // Two rounds: the letters themselves, then what of the light they take from the wall behind.
  vec4 top=vec4(-9.,0.,0.,0.),body=vec4(0.);
  float high=-1e3,other=-9.,shadow=0.,close=0.;
  for(int n=ZERO;n<${BAGS};n++){
    vec4 box=uBox[n],b=uBag[n];
    if(p.x<box.x||p.y<box.y||p.x>box.z||p.y>box.w)continue;
    vec4 f=bag(p,b);
    f.x-=min(.6,dent/b.x*.34)*smoothstep(1.,.2,f.x);
    float z=b.x*sqrt(max(0.,f.x));
    if(f.x>-.5&&z+f.x*.01>high){other=max(other,top.x);high=z+f.x*.01;top=f;body=b;}
    else other=max(other,f.x);
    vec4 h=bag(p-vec2(.18,.42)*b.x-vec2(2.,6.),b);
    shadow=1.-(1.-shadow)*(1.-.66*smoothstep(-.85,.8,h.x));
    close=max(close,smoothstep(-.7,.1,f.x));
  }
  float t=smoothstep(uEdge.x,uEdge.y,p.x),low=(1.-smoothstep(uEdge.z,uEdge.w,p.y));
  // The picture's own red goes on for ever, so the figure may stand anywhere in it; where the picture ends below, he fades.
  vec2 at=(p-uStillAt.xy)/uStillAt.zw;
  vec3 base=RED;
  if(at.x>.35&&at.x<1.&&at.y>0.&&at.y<1.)base=mix(still(p,0.),RED*.8,smoothstep(.84,1.,at.y)*uPhone);
  vec3 wall=base*(1.-.62*(1.-uPhone)*smoothstep(52.,-14.,p.y))*(1.+.10*smoothstep(700.,60.,length(p-uGlow.xy))-.10*smoothstep(0.,1.,p.y/uSize.y));
  wall*=mix(uShade,1.,smoothstep(0.,150.,s.text));
  // On a phone it begins in the colour of the bar above the page.
  wall=mix(wall,uBar,uPhone*smoothstep(44.,0.,p.y));
  float ground=(1.-t)*low;
  // Over the picture itself only the shadow lies on it.
  vec3 dark=vec3(.10,0.,.004);
  float a=ground+(1.-ground)*shadow*.75*low;
  vec3 c=mix(wall,wall*vec3(.30,.16,.2),shadow);
  c=mix(dark,c,ground/max(a,1e-3));
  if(top.x>-.5){
    float r=body.x,full=clamp(body.w,0.,1.4),limp=1.-smoothstep(.15,.9,full),f=top.x;
    float g=max(length(top.yz),1e-4),edge=f/g;
    // The welded rim: flat, thin, the red shines through it.
    float weld=max(2.2,r*.075);
    float on=clamp((edge+weld)*uView.z+.5,0.,1.),in_=clamp(edge*uView.z+.5,0.,1.);
    float deep=clamp(f,0.,1.),z=sqrt(deep+.012);
    vec2 slope=.5*top.yz*r*mix(.92,.10,limp)/z*smoothstep(0.,.05,deep);
    vec2 out_=-top.yz/g,along=vec2(-out_.y,out_.x);
    // Puckers where it is welded, folds all over when the air is out.
    vec3 h1=hills(vec2(top.w/(r*3.1),.13),r*3.1),h2=hills(vec2(top.w/(r*1.7),.61),r*1.7);
    float rim=smoothstep(.62,.0,deep)*smoothstep(0.,.05,deep);
    float tight=1.+.8*max(0.,full-1.)*3.;
    slope+=along*(h1.y*1.5+h2.y*1.1)*rim*(.85-.4*limp)*tight;
    vec3 w1=hills(p/(r*4.6)+body.y*.17,r*4.6);
    slope+=w1.yz*.16;
    // Without air it is a skin in big folds with sharp backs.
    if(limp>.01){
      vec2 q=p/r+body.y*3.7;float bend=noise(q*.55)*5.,bend2=noise(q.yx*.8+7.)*4.;
      vec2 d1=vec2(.35,.94),d2=vec2(.92,-.39),d3=vec2(.6,.8);
      float a1=dot(q,d1)*2.6+bend,a2=dot(q,d2)*2.1+bend2,a3=dot(q,d3)*5.2+bend2-bend;
      slope+=(d1*cos(a1)*(.55+.45*sin(a1))+d2*cos(a2)*(.4+.4*sin(a2))*.9+d3*cos(a3)*.22)*limp*.80;
    }
    // The hand: a deep soft hollow, tension runs out from it.
    float pull=length(ds);
    slope+=ds*1.05;
    if(pull>.02){float turn=atan(ds.y,ds.x);float fold=sin(turn*7.+w1.x*5.)*smoothstep(.02,.4,pull);slope+=vec2(-ds.y,ds.x)/pull*fold*.30;}
    vec3 nn=normalize(vec3(-slope,1.));
    float lit_=dot(nn,SUN),wrap=clamp((lit_+.55)/1.55,0.,1.);
    // Soft as a lamp's shade: light goes in and comes out again beside it.
    vec3 col=mix(mix(vec3(.40,.385,.47),vec3(.60,.50,.55),max(limp*.7,min(1.,dent/(r*.5)))),vec3(.985,.985,1.),smoothstep(.20,.98,wrap));
    // The red wall and the red letters' light on the skin that looks away.
    float away=1.-nn.z;
    col=mix(col,col*vec3(1.05,.52,.55),smoothstep(.35,1.,away)*(.55-.45*lit_)*.85);
    // Thin skin lets the light through: at the rim and where the hand presses front on back.
    float thin=max(smoothstep(.16,.0,deep)*.55,max(smoothstep(.12,.75,dent/(r*z+1.))*.46,clamp(full-1.,0.,.5)*(.35+1.1*(1.-deep))));
    col=mix(col,vec3(.98,.50,.46),thin*(1.-.3*limp));
    // Neighbours take light from each other.
    float beside=smoothstep(-.95,.25,other)*(1.-deep*.8);
    col*=mix(vec3(1.),vec3(.56,.40,.45),beside*.8);
    col*=1.-.16*smoothstep(0.,1.,dent/(r*.8));
    // A dull sheen.
    float hv=max(0.,dot(nn,normalize(SUN+vec3(0.,0.,1.))));
    col+=vec3(1.,.98,.97)*(pow(hv,60.)*.16+pow(hv,14.)*.05)*(1.-.5*limp);
    // The seam beside the weld.
    float line=smoothstep(1.3,.2,abs(edge-weld*.55));
    col*=1.-.17*line*in_;
    vec3 flap=mix(vec3(.96,.70,.70),mix(vec3(.80,.42,.43),vec3(.99,.80,.80),smoothstep(-.18,.2,h2.x+h1.x)),smoothstep(17.,34.,r))*mix(.80,1.,step(0.,-out_.y));
    // The valve.
    vec2 v=(p-uValve.xy)/uValve.z;float vd=length(v);
    if(uValve.w>.5&&vd<1.7){
      float ring=smoothstep(.16,.0,abs(vd-1.)),cap=smoothstep(.80,.70,vd);
      col*=1.-.32*smoothstep(1.65,1.05,vd)*smoothstep(-.6,1.,dot(v,vec2(.5,.86)));
      vec3 vn=normalize(vec3(v*(ring*1.2*sign(vd-1.)+cap*.35),1.));
      vec3 vc=mix(vec3(.80,.79,.83),vec3(1.),clamp(dot(vn,SUN)*1.25,0.,1.));
      col=mix(col,vc,smoothstep(1.16,1.08,vd)*(1.-smoothstep(.88,.78,vd)*(1.-cap)));
      col=mix(col,col*.62,smoothstep(.07,.0,abs(vd-.80)));
      float slot=smoothstep(.07,.02,abs(v.y))*step(abs(v.x),.42);
      col*=1.-.22*slot;
    }
    vec3 whole=mix(flap,col,in_);
    float cover=mix(on*.86,1.,in_);
    float under=a*(1.-cover);
    c=(c*under+whole*cover)/max(cover+under,1e-3);
    a=cover+under;
  }
  return vec4(c,a);
}`;
