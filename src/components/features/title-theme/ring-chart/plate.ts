/** The place and the thing: the still's misty harbour goes on to the left, and in it stands the chart of rings behind the rail and the rigging. */
import { HALF, SHEET } from "./ink";

/** Where the sea ends in the still, share of its height. */
export const HORIZON = 0.527;

export const MATERIAL = `
const vec4 RIM=vec4(.165,.375,.585,.795);
/** The point of the chart under a point of the screen (rings.ts has the same sum). */
vec2 onChart(vec2 p){vec2 d=p-uPose.xy;float c=cos(uLean),k=sin(uLean),n=c-d.y*k/uPose.w;n=abs(n)<1e-4?1e-4:n;float v=d.y/n;return vec2(d.x*(1.+v*k/uPose.w),v)/uPose.z;}
/** 1 on it, 0 beside it, soft over one px. */
float disc(vec2 q){float r=length(q);vec2 g=vec2(q.x,q.y/max(.02,abs(cos(uLean))))/max(r,.001);return clamp(.5-(r-1.)*uPose.z*uView.z/length(g),0.,1.);}
vec4 material(Surface s){
  vec2 p=s.p; vec4 big=relief(p+vec2(40.,90.),520.); vec4 logo=logoAt(p);
  float u=(p.x-uStillAt.x)/uStillAt.z,v=(p.y-uStillAt.y)/uStillAt.w,right=step(0.,u);
  // The harbour: his picture, and left of it the same mist, the sea, two far ships and the rope that comes out of it.
  vec3 real=still(p,0.),mist=still(vec2(uStillAt.x+uStillAt.z*.012,uStillAt.y+uStillAt.w*clamp(v,.03,.86)),uStillAt.w*.1);
  float cloud=fb(p/vec2(230.,80.)+vec2(uSize.x*.01,2.)),away=smoothstep(.02,-.52,u);
  vec3 left=mist*(.82+.36*cloud);
  left*=1.+.13*(nz(vec2(p.x/46.,p.y/3.2))-.5)*smoothstep(${HORIZON},.62,v);
  vec2 m=vec2(u+.145,v),n=vec2(u+.33,v);
  float sails=smoothstep(.011,.004,abs(m.x+.012*sin(v*7.)))*.7+smoothstep(.02,-.02,abs(m.x-.045)-.05*(1.-abs(v-.36)*3.4)+.02*sin(v*21.))*step(.1,v)*.55;
  sails=max(sails,smoothstep(.01,.003,abs(n.x))*.5+smoothstep(.02,-.02,abs(n.x+.035)-.045*(1.-abs(v-.42)*4.)+.015*sin(v*24.+1.))*.4);
  left*=1.-.3*sails*smoothstep(.8,.5,v)*(.5+cloud);
  float rope=abs(v-.585+u*4.03)/length(vec2(4.03/uStillAt.z,1./uStillAt.w)),tied=(1.-smoothstep(.0028,.0048,(rope+1.2*sin(p.y*.55))/uStillAt.z))*step(v,.93);
  left=mix(left,vec3(.008,.012,.011),tied);
  float rail=smoothstep(.908,.918,v+.004*(big.x)),grain=nz(vec2(p.x/70.,p.y/2.4))*.6+nz(vec2(p.x/21.,p.y/1.3))*.4;
  left=mix(left,vec3(.011,.0155,.013)*(.5+grain)+vec3(.035,.05,.043)*smoothstep(.022,.0,abs(v-.925))*grain,rail);
  vec3 b=mix(left,real,smoothstep(-.012,.006,u));
  b*=mix(vec3(1),vec3(.17,.205,.21),away);
  // On a phone the picture stands on top: the sea goes on under it.
  float low=uPhone*smoothstep(.72,1.,v);
  b=mix(b,mix(vec3(.05,.072,.058),vec3(.0035,.0065,.0065),smoothstep(.9,1.9,v))*(.8+.5*nz(vec2(p.x/40.,p.y/3.))),low);
  // What stands before the chart: she, all that is dark in the rigging, the rail.
  float bright=dot(real,vec3(.3,.6,.1)),she=smoothstep(1.2,-1.4,s.people);
  float front=max(she,smoothstep(.085,.03,bright)*right*(1.-smoothstep(.425,.445,u)*uFore))*(1.-low);
  front=max(front,max(tied,rail)*(1.-right)*(1.-low));
  vec2 q=onChart(p); float r=length(q),flat_=abs(cos(uLean)),on=disc(q),side=0.; vec3 c=b;
  float thick=-sin(uLean)*(cos(uLean)<0.?-1.:1.)*uPose.z*.036;
  // Its shadow in the mist, and its thick edge, leaf on leaf.
  float near=(length((p-uPose.xy-vec2(-14.,16.))/vec2(1.,max(.1,flat_)))-uPose.z);
  c*=1.-.42*exp(-max(0.,near)/26.);
  for(int i=ZERO;i<5;i++)side=max(side,disc(onChart(p-vec2(0.,thick*(1.-float(i)*.2)))));
  // Seen from the edge only that is left of it.
  vec2 e=p-uPose.xy-vec2(0.,thick*.5); side=max(side,inside(max(abs(e.x)-uPose.z,abs(e.y)-abs(thick)*.5)));
  float leaf=.5+.5*sin(p.y*2.4+2.*nz(p*.2));
  float round_=sqrt(max(0.,1.-e.x*e.x/(uPose.z*uPose.z)));
  c=mix(c,(vec3(.1,.07,.034)+vec3(.0,.13,.04)*uFlash.x)*(.35+.75*leaf)*(.3+.9*round_),side*(1.-on));
  if(on>.001){
    vec4 st=step(RIM,vec4(r)); float i=st.x+st.y+st.z+st.w;
    float a=mix(mix(mix(mix(uBrass,uRings.x,st.x),uRings.y,st.y),uRings.z,st.z),uRings.w,st.w);
    float hot=mix(mix(mix(mix(uGlow.x,uGlow.x,st.x),uGlow.y,st.y),uGlow.z,st.z),uGlow.w,st.w);
    float ri=dot(st,vec4(.165,.21,.21,.21)),ro=min(1.,ri+mix(.165,.21,st.x));
    float ca=cos(a),sa=sin(a); vec2 w=vec2(ca*q.x+sa*q.y,ca*q.y-sa*q.x);
    // Light from the dusk sky, up on the right.
    vec2 L=normalize(vec2(.62,-.78)*vec2(1.,sign(cos(uLean)))),lw=vec2(ca*L.x+sa*L.y,ca*L.y-sa*L.x),way=q/max(r,.001);
    float facing=dot(way,L);
    vec3 col;
    if(i<.5){
      // Brass, turned on a lathe, with a rose cut into it.
      float t=atan(q.y,q.x)-atan(L.y,L.x),k=r/.165,groove=nz(vec2(r*1500.,3.))*.6+nz(vec2(r*420.,9.))*.4;
      float fan=pow(abs(cos(t)),14.)*.9+pow(abs(cos(t+1.1)),40.)*.35;
      float f=abs(mod(atan(w.y,w.x)+.3927,.7854)-.3927),edge=k*cos(f)+k*sin(f)*2.3-.62;
      float cut=smoothstep(.03,.0,abs(edge))+.35*smoothstep(.02,-.02,edge)*step(0.,sin(atan(w.y,w.x)*8.));
      col=vec3(.34,.215,.075)*(.26+.3*groove+fan*(.75+.5*groove))*(1.-.62*cut);
      col*=1.-.55*smoothstep(.03,.0,abs(k-.74))-.5*smoothstep(.02,.0,abs(k-.8));
      col*=.75+.4*nz(w*36.);
      col+=vec3(.55,.4,.18)*smoothstep(.06,.0,abs(k-.94))*max(0.,facing)*.8;
      float pin=smoothstep(.17,.15,k); vec2 h=q/.165+L*-.06; col=mix(col,vec3(.2,.12,.04)+vec3(.9,.7,.4)*exp(-dot(h,h)*420.)+vec3(.06,.6,.22)*hot*1.4,pin);
      col*=1.-.7*smoothstep(.03,.0,abs(k-.18));
    }else{
      float age=fb(w*3.1+i*7.3),lump=fb(w*3.1+i*7.3+lw*.12)-age,fine=nz(w*95.),fibre=nz(w*vec2(320.,60.)+i);
      col=mix(vec3(.25,.165,.072),vec3(.45,.335,.18),smoothstep(.2,.8,age))*(.78+.2*fine+.2*fibre);
      // Water dried on it: a paler patch with a brown line round it.
      float wet=fb(w*2.2+i*3.7+21.),tide=smoothstep(.022,.0,abs(wet-.57+.02*fine));
      col*=1.-.17*smoothstep(.56,.6,wet)-.36*tide*(.4+.6*fine);
      float worn=min(r-ri,ro-r)+.03*(nz(w*24.)-.5)+.012*(fine-.5);
      col*=mix(vec3(.4,.34,.27),vec3(1),smoothstep(-.012,.045,worn));
      vec2 uv=.5+w*${(HALF / SHEET).toFixed(5)}; float lod=log2(${SHEET}./(2.*uPose.z*uView.z));
      vec3 ink=textureLod(uChart,uv,max(0.,lod-.4)).rgb;
      col*=mix(vec3(1),vec3(.52,.52,.37),ink.b);
      col=mix(col,vec3(.021,.0105,.005),min(1.,ink.r*1.3)*(.76+.24*nz(w*46.)));
      col*=1.+2.6*lump+.1*(fibre-.5);
      // The ring inside lies higher and throws its shadow on this one.
      col*=1.-(.72-.3*facing)*exp(-(r-ri)/.017)-.4*exp(-(r-ri)/.004);
      col+=vec3(.2,.17,.11)*exp(-abs(ro-r-.004)/.0028)*max(0.,.25+facing)*.8;
      // The route: a thin line of green light under the ink, and what it lights up.
      float halo=textureLod(uChart,uv,lod+3.2).g*2.+textureLod(uChart,uv,lod+5.2).g*4.;
      col+=hot*(vec3(.24,1.,.4)*ink.g*1.15+vec3(.018,.32,.11)*halo);
    }
    col*=mix(.6,1.18,smoothstep(-1.05,1.,dot(q,L)))*(.45+.62*flat_)*mix(vec3(1),vec3(.86,1.,.92),.6);
    // Mist lies before it too, most of it low and far from us.
    col=mix(col,mist*mix(vec3(1),vec3(.2,.24,.24),away),.1+.12*smoothstep(-.2,1.,q.y)*(1.-away));
    c=mix(c,col,on);
  }
  float quiet=smoothstep(-14.,120.,s.text+26.*big.x);
  c*=mix(.17,1.,quiet);
  c*=mix(.4,1.,smoothstep(-2.,34.,s.ink));
  c=mix(c,b,front);
  // The green flash: a line of light that runs along where the sea ends.
  float hy=uStillAt.y+uStillAt.w*${HORIZON},far=abs(p.y-hy),head=uFlash.y*(uSize.x+300.)-150.;
  float run=smoothstep(head+130.,head-60.,p.x),line=exp(-far/1.8)*1.1+exp(-far/15.)*.4+exp(-far/(p.y>hy?85.:60.))*.2*(p.y>hy?.6+.8*nz(vec2(p.x/34.,p.y/2.6)):1.);
  float flash=uFlash.x*run*line*mix(1.,mix(.22,1.,smoothstep(.035,.16,bright)),right*(1.-on))*(1.-.86*she)*(1.-.75*on)*quiet;
  c+=vec3(.13,.95,.36)*flash+c*vec3(.0,.5,.16)*uFlash.x*run*exp(-far/150.);
  // The title lies on it like letters of bone.
  float lift=inkAt(p+vec2(1.3,-1.6))-s.ink,t=logo.a;
  vec3 bone=vec3(.8,.765,.67)*(.88+.1*big.x+.13*clamp(lift,-1.,1.)*smoothstep(-5.,-.5,s.ink))+vec3(.02,.42,.15)*uFlash.x*smoothstep(-4.,0.,s.ink);
  c=mix(c,bone,t);
  float a=mix(1.-smoothstep(.46,.66,u),1.,uPhone);
  return vec4(c,max(max(a,t),max(max(on,side)*(1.-front),min(1.,flash*5.))));
}`;
